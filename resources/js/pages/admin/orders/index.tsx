import { Form, Head, Link, router } from '@inertiajs/react';
import { Download, Eye, Search, ShoppingCart } from 'lucide-react';
import OrderController from '@/actions/App/Http/Controllers/Admin/OrderController';
import { SortableTh } from '@/components/sortable-th';
import type { SortDirection } from '@/components/sortable-th';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatCurrency } from '@/lib/currency';
import { formatDateTime } from '@/lib/datetime';
import { t } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import {
    exportMethod,
    index as ordersIndex,
    show as showOrder,
    update as updateOrder,
} from '@/routes/admin/orders';
import type { Order, OrderStatus, PaginatedData, PaymentStatus } from '@/types';

type Filters = {
    search?: string;
    status?: string;
    payment_status?: string;
    from?: string;
    to?: string;
    sort?: string;
    direction?: SortDirection;
};

type Props = {
    orders: PaginatedData<Order>;
    filters: Filters;
    statuses: Record<string, string>;
    paymentStatuses: Record<string, string>;
};

const nativeSelectClasses =
    'h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]';

const inlineSelectClasses =
    'h-8 rounded-md border border-input bg-background px-2 text-xs shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]';

/**
 * The page sizes offered at the bottom of the list.
 */
const perPageOptions = [10, 50, 100, 500] as const;

/**
 * The tinted dropdown styles used in the list, matched to the badge colors
 * used on the order detail page.
 */
const paymentStatusSelectStyles: Record<PaymentStatus, string> = {
    unpaid: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300',
    dp: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300',
    paid: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300',
};

const orderStatusSelectStyles: Record<OrderStatus, string> = {
    pending:
        'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300',
    confirmed:
        'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-300',
    processing:
        'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-300',
    shipped:
        'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/50 dark:bg-violet-950/30 dark:text-violet-300',
    completed:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300',
    cancelled:
        'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300',
};

export default function OrdersIndex({
    orders,
    filters,
    statuses,
    paymentStatuses,
}: Props) {
    const activeFilters = {
        ...(filters.search ? { search: filters.search } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.payment_status
            ? { payment_status: filters.payment_status }
            : {}),
        ...(filters.from ? { from: filters.from } : {}),
        ...(filters.to ? { to: filters.to } : {}),
    };

    const hasFilters = Object.keys(activeFilters).length > 0;

    const direction: SortDirection =
        filters.direction === 'desc' ? 'desc' : 'asc';

    const sortQuery = {
        ...activeFilters,
        ...(orders.per_page !== 10 ? { per_page: orders.per_page } : {}),
        ...(filters.sort ? { sort: filters.sort } : {}),
        ...(filters.sort && filters.direction
            ? { direction: filters.direction }
            : {}),
    };

    const sortHref = (sortKey: string, sortDirection: SortDirection) =>
        ordersIndex.url({
            query: {
                ...activeFilters,
                sort: sortKey,
                direction: sortDirection,
            },
        });

    const changeStatus = (order: Order, status: OrderStatus) => {
        router.put(
            updateOrder.url({ order: order.order_number }),
            { status },
            { preserveScroll: true },
        );
    };

    const changePaymentStatus = (
        order: Order,
        paymentStatus: PaymentStatus,
    ) => {
        router.put(
            updateOrder.url({ order: order.order_number }),
            { payment_status: paymentStatus },
            { preserveScroll: true },
        );
    };

    return (
        <>
            <Head title={t('Orders')} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {t('Orders')}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {t(
                                'Track, fulfill, and review every order from your storefront',
                            )}
                        </p>
                    </div>
                    <Button asChild variant="outline">
                        <a href={exportMethod.url({ query: activeFilters })}>
                            <Download className="size-4" />
                            {t('Export CSV')}
                        </a>
                    </Button>
                </div>

                <Card className="gap-0 overflow-hidden py-0">
                    <CardContent className="p-0">
                        <div className="border-b p-4">
                            <Form
                                {...OrderController.index.form()}
                                className="flex flex-col gap-2 lg:flex-row lg:items-center"
                            >
                                <div className="relative flex-1">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        name="search"
                                        defaultValue={filters.search}
                                        className="pl-9"
                                        placeholder={t(
                                            'Search order, customer, or product...',
                                        )}
                                    />
                                </div>
                                <Input
                                    name="from"
                                    type="date"
                                    defaultValue={filters.from}
                                    aria-label={t('From date')}
                                    className="lg:max-w-40"
                                />
                                <Input
                                    name="to"
                                    type="date"
                                    defaultValue={filters.to}
                                    aria-label={t('To date')}
                                    className="lg:max-w-40"
                                />
                                <select
                                    name="payment_status"
                                    defaultValue={filters.payment_status}
                                    className={nativeSelectClasses}
                                    aria-label={t('Payment')}
                                >
                                    <option value="">
                                        {t('All payments')}
                                    </option>
                                    {Object.entries(paymentStatuses).map(
                                        ([value, label]) => (
                                            <option key={value} value={value}>
                                                {t(label)}
                                            </option>
                                        ),
                                    )}
                                </select>
                                <select
                                    name="status"
                                    defaultValue={filters.status}
                                    className={nativeSelectClasses}
                                >
                                    <option value="">
                                        {t('All statuses')}
                                    </option>
                                    {Object.entries(statuses).map(
                                        ([value, label]) => (
                                            <option key={value} value={value}>
                                                {t(label)}
                                            </option>
                                        ),
                                    )}
                                </select>
                                {filters.sort && (
                                    <input
                                        type="hidden"
                                        name="sort"
                                        value={filters.sort}
                                    />
                                )}
                                {filters.direction && (
                                    <input
                                        type="hidden"
                                        name="direction"
                                        value={filters.direction}
                                    />
                                )}
                                {orders.per_page !== 10 && (
                                    <input
                                        type="hidden"
                                        name="per_page"
                                        value={orders.per_page}
                                    />
                                )}
                                <Button type="submit" variant="outline">
                                    {t('Search')}
                                </Button>
                            </Form>
                        </div>

                        {orders.data.length > 0 ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs text-muted-foreground">
                                            <SortableTh
                                                label={t('Order')}
                                                sortKey="order"
                                                sort={filters.sort}
                                                direction={direction}
                                                getHref={sortHref}
                                            />
                                            <SortableTh
                                                label={t('Date')}
                                                sortKey="date"
                                                sort={filters.sort}
                                                direction={direction}
                                                getHref={sortHref}
                                            />
                                            <SortableTh
                                                label={t('Customer')}
                                                sortKey="customer"
                                                sort={filters.sort}
                                                direction={direction}
                                                getHref={sortHref}
                                            />
                                            <SortableTh
                                                label={t('Items')}
                                                sortKey="items"
                                                sort={filters.sort}
                                                direction={direction}
                                                getHref={sortHref}
                                            />
                                            <SortableTh
                                                label={t('Total')}
                                                sortKey="total"
                                                sort={filters.sort}
                                                direction={direction}
                                                getHref={sortHref}
                                            />
                                            <SortableTh
                                                label={t('Down payment')}
                                                sortKey="down_payment"
                                                sort={filters.sort}
                                                direction={direction}
                                                getHref={sortHref}
                                            />
                                            <SortableTh
                                                label={t('Paid')}
                                                sortKey="paid"
                                                sort={filters.sort}
                                                direction={direction}
                                                getHref={sortHref}
                                            />
                                            <SortableTh
                                                label={t('Status')}
                                                sortKey="status"
                                                sort={filters.sort}
                                                direction={direction}
                                                getHref={sortHref}
                                            />
                                            <th className="px-4 py-3 text-right font-medium">
                                                {t('Actions')}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {orders.data.map((order) => (
                                            <tr
                                                key={order.id}
                                                className="hover:bg-muted/50"
                                            >
                                                <td className="px-4 py-3">
                                                    <Link
                                                        href={showOrder({
                                                            order: order.order_number,
                                                        })}
                                                        className="font-medium text-foreground hover:underline"
                                                    >
                                                        {order.order_number}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    {formatDateTime(
                                                        order.created_at,
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className="truncate font-medium">
                                                        {order.customer.name}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {order.customer.phone}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    {order.items.length}
                                                </td>
                                                <td className="px-4 py-3 font-medium">
                                                    {formatCurrency(
                                                        order.total,
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    {Number(
                                                        order.down_payment,
                                                    ) > 0 ? (
                                                        <span className="font-medium">
                                                            {formatCurrency(
                                                                order.down_payment,
                                                            )}
                                                        </span>
                                                    ) : (
                                                        <span className="text-muted-foreground">
                                                            —
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <select
                                                        value={
                                                            order.payment_status
                                                        }
                                                        onChange={(e) =>
                                                            changePaymentStatus(
                                                                order,
                                                                e.target
                                                                    .value as PaymentStatus,
                                                            )
                                                        }
                                                        className={cn(
                                                            inlineSelectClasses,
                                                            'font-medium',
                                                            paymentStatusSelectStyles[
                                                                order
                                                                    .payment_status
                                                            ],
                                                        )}
                                                        aria-label={t(
                                                            'Payment status of {number}',
                                                            {
                                                                number: order.order_number,
                                                            },
                                                        )}
                                                    >
                                                        {Object.entries(
                                                            paymentStatuses,
                                                        ).map(
                                                            ([
                                                                value,
                                                                label,
                                                            ]) => (
                                                                <option
                                                                    key={value}
                                                                    value={
                                                                        value
                                                                    }
                                                                >
                                                                    {t(label)}
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <select
                                                        value={order.status}
                                                        onChange={(e) =>
                                                            changeStatus(
                                                                order,
                                                                e.target
                                                                    .value as OrderStatus,
                                                            )
                                                        }
                                                        className={cn(
                                                            inlineSelectClasses,
                                                            'font-medium',
                                                            orderStatusSelectStyles[
                                                                order.status
                                                            ],
                                                        )}
                                                        aria-label={t(
                                                            'Status of {number}',
                                                            {
                                                                number: order.order_number,
                                                            },
                                                        )}
                                                    >
                                                        {Object.entries(
                                                            statuses,
                                                        ).map(
                                                            ([
                                                                value,
                                                                label,
                                                            ]) => (
                                                                <option
                                                                    key={value}
                                                                    value={
                                                                        value
                                                                    }
                                                                >
                                                                    {t(label)}
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center justify-end gap-1">
                                                        <Button
                                                            asChild
                                                            variant="ghost"
                                                            size="icon"
                                                        >
                                                            <Link
                                                                href={showOrder(
                                                                    {
                                                                        order: order.order_number,
                                                                    },
                                                                )}
                                                            >
                                                                <Eye className="size-4" />
                                                                <span className="sr-only">
                                                                    {t(
                                                                        'View {name}',
                                                                        {
                                                                            name: order.order_number,
                                                                        },
                                                                    )}
                                                                </span>
                                                            </Link>
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-3 py-16 text-center">
                                <div className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white shadow-lg shadow-fuchsia-500/30">
                                    <ShoppingCart className="size-7" />
                                </div>
                                <h2 className="text-lg font-semibold">
                                    {t('No orders found')}
                                </h2>
                                <p className="max-w-sm text-sm text-muted-foreground">
                                    {hasFilters
                                        ? t('Try a different search term.')
                                        : t(
                                              'Orders placed from your storefront will appear here.',
                                          )}
                                </p>
                            </div>
                        )}

                        {orders.data.length > 0 && (
                            <div className="flex flex-col gap-3 border-t p-4 lg:flex-row lg:items-center lg:justify-between">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-muted-foreground">
                                        {t('Rows per page')}
                                    </span>
                                    <div className="flex items-center gap-1">
                                        {perPageOptions.map((option) => (
                                            <Button
                                                key={option}
                                                asChild
                                                variant={
                                                    orders.per_page === option
                                                        ? 'default'
                                                        : 'ghost'
                                                }
                                                size="sm"
                                                className="h-8 min-w-8 px-2 text-xs"
                                            >
                                                <Link
                                                    href={ordersIndex.url({
                                                        query: {
                                                            ...sortQuery,
                                                            per_page: option,
                                                        },
                                                    })}
                                                    preserveScroll
                                                >
                                                    {option}
                                                </Link>
                                            </Button>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                                    <p className="text-sm text-muted-foreground">
                                        {t(
                                            'Showing {from} to {to} of {total}',
                                            {
                                                from: orders.from as number,
                                                to: orders.to as number,
                                                total: orders.total,
                                            },
                                        )}
                                    </p>
                                    {orders.last_page > 1 && (
                                        <div className="flex items-center gap-1">
                                            {Array.from(
                                                { length: orders.last_page },
                                                (_, i) => i + 1,
                                            ).map((page) => {
                                                const isActive =
                                                    page ===
                                                    orders.current_page;

                                                return (
                                                    <Button
                                                        key={page}
                                                        asChild
                                                        variant={
                                                            isActive
                                                                ? 'default'
                                                                : 'ghost'
                                                        }
                                                        size="sm"
                                                        className="size-8 px-0"
                                                    >
                                                        <Link
                                                            href={ordersIndex.url(
                                                                {
                                                                    query: {
                                                                        page,
                                                                        ...sortQuery,
                                                                    },
                                                                },
                                                            )}
                                                            preserveScroll
                                                        >
                                                            {page}
                                                        </Link>
                                                    </Button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

OrdersIndex.layout = {
    breadcrumbs: [
        {
            title: 'Orders',
            href: ordersIndex(),
        },
    ],
};
