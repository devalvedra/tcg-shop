<?php

namespace App\Http\Controllers\Admin;

use App\Concerns\SortableIndex;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateOrderRequest;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Models\User;
use App\Support\UserTimezone;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OrderController extends Controller
{
    use SortableIndex;

    /**
     * The page sizes offered on the order list.
     *
     * @var list<int>
     */
    private const PER_PAGE_OPTIONS = [10, 50, 100, 500];

    /**
     * Show a paginated list of orders.
     */
    public function index(Request $request): Response
    {
        $orders = $this->filteredOrders($request);

        $orders = $this->applySort($request, $orders, [
            'order' => 'order_number',
            'date' => 'created_at',
            'customer' => fn (Builder $query, string $direction) => $query->orderBy(
                User::select('name')->whereColumn('users.id', 'orders.customer_id'),
                $direction,
            ),
            'items' => 'items_count',
            'total' => 'total',
            'down_payment' => 'down_payment',
            'status' => 'status',
            'paid' => 'payment_status',
        ]) ?? $orders->orderByDesc('created_at');

        $orders = $orders->paginate($this->perPage($request))->withQueryString();

        return Inertia::render('admin/orders/index', [
            'orders' => $orders,
            'filters' => $request->only(['search', 'status', 'payment_status', 'customer', 'product', 'from', 'to', 'sort', 'direction']),
            'statuses' => Order::STATUS_LABELS,
            'paymentStatuses' => Order::PAYMENT_STATUS_LABELS,
        ]);
    }

    /**
     * Download the filtered orders as a CSV file.
     */
    public function export(Request $request): StreamedResponse
    {
        $timezone = UserTimezone::resolve($request->user());
        $orders = $this->filteredOrders($request)
            ->orderByDesc('created_at')
            ->get();

        $filename = 'orders-'.now()->format('Y-m-d-His').'.csv';

        return response()->streamDownload(function () use ($orders, $timezone) {
            $stream = fopen('php://output', 'w');

            if (! $stream) {
                return;
            }

            fputcsv($stream, [
                'Order ID',
                'Order Number',
                'Ordered At',
                'Customer Name',
                'Customer Phone',
                'Customer Email',
                'Products',
                'Subtotal',
                'Down Payment',
                'Shipping Fee',
                'Discount',
                'Total',
                'Status',
                'Payment Method',
                'Payment Status',
                'Notes',
            ]);

            foreach ($orders as $order) {
                $orderedAt = $order->created_at;
                fputcsv($stream, [
                    $order->id,
                    $order->order_number,
                    $orderedAt ? (clone $orderedAt)->setTimezone($timezone)->toDateTimeString() : null,
                    $order->customer->name,
                    $order->customer->phone,
                    $order->customer->email,
                    $order->items->pluck('product_name')->implode(' | '),
                    (float) $order->subtotal,
                    (float) $order->down_payment,
                    (float) $order->shipping_fee,
                    (float) $order->discount,
                    (float) $order->total,
                    $order->status,
                    $order->payment_method,
                    $order->payment_status,
                    $order->notes,
                ]);
            }

            fclose($stream);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /**
     * Show the details of a single order.
     */
    public function show(Order $order): Response
    {
        $order->load(['customer', 'items', 'promoCode']);

        return Inertia::render('admin/orders/show', [
            'order' => $order,
            'statuses' => Order::STATUS_LABELS,
            'paymentMethods' => PaymentMethod::options(),
            'paymentStatuses' => Order::PAYMENT_STATUS_LABELS,
        ]);
    }

    /**
     * Update the status of the given order.
     */
    public function update(UpdateOrderRequest $request, Order $order): RedirectResponse
    {
        $order->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('shop.order_updated')]);

        return back();
    }

    /**
     * The page size selected on the order list, limited to the offered
     * options (defaults to 10).
     */
    private function perPage(Request $request): int
    {
        $perPage = (int) $request->input('per_page', 10);

        return in_array($perPage, self::PER_PAGE_OPTIONS, true) ? $perPage : 10;
    }

    /**
     * Apply the supported request filters to an order query.
     *
     * @return Builder<Order>
     */
    private function filteredOrders(Request $request): Builder
    {
        return Order::query()
            ->with(['customer:id,name,phone,email', 'items'])
            ->withCount('items')
            ->when($request->filled('search'), function ($query) use ($request) {
                $terms = preg_split(
                    '/\s+/',
                    trim((string) $request->string('search')),
                    -1,
                    PREG_SPLIT_NO_EMPTY,
                ) ?: [];

                // Every word has to match on its own — order number, the
                // customer's name, phone or email, or a product name — so a
                // partial name in any order still finds the order.
                foreach ($terms as $term) {
                    $query->where(function ($query) use ($term) {
                        $query->where('order_number', 'like', "%{$term}%")
                            ->orWhereHas('customer', function ($query) use ($term) {
                                $query->where('name', 'like', "%{$term}%")
                                    ->orWhere('phone', 'like', "%{$term}%")
                                    ->orWhere('email', 'like', "%{$term}%");
                            })
                            ->orWhereHas('items', function ($query) use ($term) {
                                $query->where('product_name', 'like', "%{$term}%");
                            });
                    });
                }
            })
            ->when($request->filled('customer'), function ($query) use ($request) {
                $customer = trim($request->string('customer'));

                $query->whereHas('customer', function ($query) use ($customer) {
                    $query->where('name', 'like', "%{$customer}%");
                });
            })
            ->when($request->filled('product'), function ($query) use ($request) {
                $product = trim($request->string('product'));

                $query->whereHas('items', function ($query) use ($product) {
                    $query->where('product_name', 'like', "%{$product}%");
                });
            })
            ->when($request->filled('from'), function ($query) use ($request) {
                $query->whereDate('created_at', '>=', $request->input('from'));
            })
            ->when($request->filled('to'), function ($query) use ($request) {
                $query->whereDate('created_at', '<=', $request->input('to'));
            })
            ->when($request->filled('status'), function ($query) use ($request) {
                $query->where('status', $request->input('status'));
            })
            ->when($request->filled('payment_status'), function ($query) use ($request) {
                $query->where('payment_status', $request->input('payment_status'));
            });
    }
}
