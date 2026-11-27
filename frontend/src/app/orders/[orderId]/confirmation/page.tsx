'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useToast } from '@/providers/ToastProvider';
import { useDialog } from '@/providers/DialogProvider';
import { useInterest } from '@/providers/InterestProvider';
import styles from './page.module.scss';
import { apiClient } from '@/services/api-client';
import { useCurrency } from '@/hooks/useCurrency';
import Image from 'next/image';
import { Box, CreditCard, Mail, Truck } from 'lucide-react';
import CheckoutLoader, { InlineSpinner } from '@/components/core/modules/checkout/CheckoutLoader';

interface OrderDetails {
    _id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    paymentMethod: string;
    items: Array<{
        name: string;
        sku: string;
        price: number;
        quantity: number;
        image?: string;
    }>;
    shippingAddress: {
        firstName: string;
        lastName: string;
        address1: string;
        address2?: string;
        city: string;
        state: string;
        country: string;
        postalCode: string;
        phone: string;
    };
    subtotal: number;
    shippingCost: number;
    tax: number;
    taxBreakdown?: Array<{
        name: string;
        rate: number;
        amount: number;
    }>;
    discount: number;
    couponCode?: string;
    total: number;
    currency: string;
    exchangeRate: number;
    customerNote?: string;
    createdAt: string;
    guestEmail?: string;
}

type OrderStatusView = 'success' | 'pending' | 'failed' | 'cancelled' | 'refunded';

// Derive a single visual state from both the order status and payment status so
// the header reflects reality (e.g. a pending order must not look "confirmed").
function getOrderStatusView(order: OrderDetails): OrderStatusView {
    const status = (order.status || '').toLowerCase();
    const payment = (order.paymentStatus || '').toLowerCase();
    const method = (order.paymentMethod || '').toLowerCase();

    if (status === 'cancelled' || status === 'canceled') return 'cancelled';
    if (status === 'refunded' || status === 'returned') return 'refunded';
    if (payment === 'failed') return 'failed';
    // Cash on delivery orders don't require an online payment, so they are
    // considered confirmed rather than pending payment.
    if (['cod', 'cash', 'cash_on_delivery', 'cashondelivery'].includes(method)) return 'success';
    if (payment === 'pending' || status === 'pending') return 'pending';
    return 'success';
}

function OrderStatusIcon({ view }: { view: OrderStatusView }) {
    switch (view) {
        case 'pending':
            return (
                <svg viewBox="0 0 52 52" fill="none" aria-hidden="true">
                    <circle cx="26" cy="26" r="25" stroke="currentColor" strokeWidth="2" />
                    <path d="M26 14v13l8 4.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            );
        case 'failed':
            return (
                <svg viewBox="0 0 52 52" fill="none" aria-hidden="true">
                    <circle cx="26" cy="26" r="25" stroke="currentColor" strokeWidth="2" />
                    <path d="M26 14v15" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                    <circle cx="26" cy="36.5" r="1.9" fill="currentColor" />
                </svg>
            );
        case 'cancelled':
            return (
                <svg viewBox="0 0 52 52" fill="none" aria-hidden="true">
                    <circle cx="26" cy="26" r="25" stroke="currentColor" strokeWidth="2" />
                    <path d="M17.5 17.5l17 17M34.5 17.5l-17 17" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
            );
        case 'refunded':
            return (
                <svg viewBox="0 0 52 52" fill="none" aria-hidden="true">
                    <circle cx="26" cy="26" r="25" stroke="currentColor" strokeWidth="2" />
                    <path d="M33.5 20a10 10 0 1 0 2 8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                    <path d="M34 13v7.5h-7.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            );
        default:
            return (
                <svg viewBox="0 0 52 52" fill="none" aria-hidden="true">
                    <circle cx="26" cy="26" r="25" stroke="currentColor" strokeWidth="2" />
                    <path d="M14.1 27.2l7.1 7.2 16.7-16.8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            );
    }
}

export default function OrderConfirmationPage() {
    const params = useParams();
    const searchParams = useSearchParams();
    const router = useRouter();
    const toast = useToast();
    const { showConfirm } = useDialog();
    const { trackPurchase } = useInterest();
    const { convertAndFormat } = useCurrency();
    const orderId = params.orderId as string;

    const [loading, setLoading] = useState(true);
    const [order, setOrder] = useState<OrderDetails | null>(null);
    const [paying, setPaying] = useState(false);
    const trackedRef = useRef(false);

    useEffect(() => {
        if (orderId) {
            loadOrderDetails();
        }
    }, [orderId]);

    // Track purchase for personalized recommendations (only once per page load)
    useEffect(() => {
        if (order && order.paymentStatus === 'paid' && !trackedRef.current) {
            trackedRef.current = true;
            const products = order.items.map(item => {
                const itemAny = item as any;
                // productId can be a string ID or a populated object
                const productId = itemAny.productId?._id || itemAny.productId || itemAny._id || '';
                // categoryIds might be available if productId was populated
                const categoryIds = itemAny.productId?.categoryIds || itemAny.categoryIds || [];

                return {
                    productId: typeof productId === 'string' ? productId : productId.toString(),
                    categoryIds: categoryIds.map((id: any) => typeof id === 'string' ? id : id.toString()),
                };
            }).filter(p => p.productId);

            if (products.length > 0) {
                trackPurchase(products);
            }
        }
    }, [order, trackPurchase]);

    const loadOrderDetails = async () => {
        try {
            setLoading(true);
            const guestEmail = searchParams.get('guestEmail');
            const query = guestEmail ? `?guestEmail=${encodeURIComponent(guestEmail)}` : '';
            const response = await apiClient.get(`/orders/${orderId}${query}`);
            setOrder(response.data);
        } catch (error: any) {
            console.error('Failed to load order:', error);
            toast.error('Failed to load order details');
            // Redirect to home after 3 seconds
            setTimeout(() => router.push('/'), 3000);
        } finally {
            setLoading(false);
        }
    };

    const handleCancelOrder = async () => {
        const confirmed = await showConfirm({
            title: 'Cancel Order',
            message: 'Are you sure you want to cancel this order? This action cannot be undone.',
            confirmText: 'Yes, Cancel Order',
            cancelText: 'No, Keep Order',
            type: 'warning',
            isDanger: true,
        });

        if (!confirmed) {
            return;
        }

        try {
            const guestEmail = searchParams.get('guestEmail');
            const query = guestEmail ? `?guestEmail=${encodeURIComponent(guestEmail)}` : '';
            await apiClient.post(`/orders/${orderId}/cancel${query}`);
            toast.success('Order cancelled successfully');
            loadOrderDetails(); // Reload to show updated status
        } catch (error: any) {
            console.error('Failed to cancel order:', error);
            toast.error(error.response?.data?.message || 'Failed to cancel order');
        }
    };

    const handlePayNow = () => {
        if (paying) return;
        setPaying(true);
        const guestEmail = searchParams.get('guestEmail');
        const query = guestEmail ? `?guestEmail=${encodeURIComponent(guestEmail)}` : '';
        router.push(`/orders/${orderId}/payment${query}`);
    };

    const handleDownloadInvoice = async () => {
        try {
            const guestEmail = searchParams.get('guestEmail');
            const query = guestEmail ? `?guestEmail=${encodeURIComponent(guestEmail)}` : '';

            // Use getBlob which handles binary response correctly
            const blob = await apiClient.getBlob(`orders/${orderId}/invoice${query}`);

            // Create blob link to download
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `invoice-${order?.orderNumber}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);

            toast.success('Invoice downloaded successfully');
        } catch (error) {
            console.error('Download error:', error);
            toast.error('Failed to download invoice');
        }
    };

    if (loading) {
        return (
            <div className={styles.loading}>
                <div className={styles.spinner}></div>
                <p>Loading order details...</p>
            </div>
        );
    }

    if (!order) {
        return (
            <div className={styles.error}>
                <h2>Order Not Found</h2>
                <p>We couldn't find the order you're looking for.</p>
                <button onClick={() => router.push('/')}>Return to Home</button>
            </div>
        );
    }

    const statusView = getOrderStatusView(order);
    const isCancelled = statusView === 'cancelled' || statusView === 'refunded';

    const statusClass = {
        success: styles.statusSuccess,
        pending: styles.statusPending,
        failed: styles.statusFailed,
        cancelled: styles.statusCancelled,
        refunded: styles.statusRefunded,
    }[statusView];

    const statusContent = {
        success: {
            title: 'Order Confirmed!',
            message: (
                <>
                    Thank you for your order. We&apos;ve sent a confirmation email to{' '}
                    <strong>{order.guestEmail || 'your email'}</strong>
                </>
            ),
        },
        pending: {
            title: 'Order Pending',
            message: 'Your order has been received and is awaiting payment. Complete the payment to start processing.',
        },
        failed: {
            title: 'Payment Failed',
            message: 'We could not process your payment. You can retry the payment using the button below.',
        },
        cancelled: {
            title: 'Order Cancelled',
            message: 'This order has been cancelled. If this was unexpected, please contact our support team.',
        },
        refunded: {
            title: 'Order Refunded',
            message: 'This order has been refunded. Refunds typically take 5–7 business days to appear.',
        },
    }[statusView];

    return (
        <div className={styles.confirmationPage}>
            <div className={styles.container}>
                <div className={`${styles.statusHeader} ${statusClass}`}>
                    <div className={styles.statusIcon}>
                        <OrderStatusIcon view={statusView} />
                    </div>
                    <h1>{statusContent.title}</h1>
                    <p className={styles.orderNumber}>Order #{order.orderNumber}</p>
                    <p className={styles.statusMessage}>{statusContent.message}</p>
                </div>

                <div className={styles.contentGrid}>
                    {/* Order Details */}
                    <div className={styles.mainContent}>
                        {/* Order Items */}
                        <div className={styles.section}>
                            <h2>Order Items</h2>
                            <div className={styles.itemsList}>
                                {order.items.map((item, index) => (
                                    <div key={index} className={styles.orderItem}>
                                        {item.image && (
                                            <div className={styles.itemImage}>
                                                <Image src={item.image} alt={item.name} width={100} height={100} />
                                            </div>
                                        )}
                                        <div className={styles.itemDetails}>
                                            <h3>{item.name}</h3>
                                            <p className={styles.sku}>SKU: {item.sku}</p>
                                            <p className={styles.quantity}>Quantity: {item.quantity}</p>
                                        </div>
                                        <div className={styles.itemPrice}>
                                            {convertAndFormat(item.price * item.quantity, order.currency, order.exchangeRate)}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Shipping Address */}
                        <div className={styles.section}>
                            <h2>Shipping Address</h2>
                            <div className={styles.address}>
                                <p><strong>{order.shippingAddress.firstName} {order.shippingAddress.lastName}</strong></p>
                                <p>{order.shippingAddress.address1}</p>
                                {order.shippingAddress.address2 && <p>{order.shippingAddress.address2}</p>}
                                <p>{order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}</p>
                                <p>{order.shippingAddress.country}</p>
                                <p>Phone: {order.shippingAddress.phone}</p>
                            </div>
                        </div>

                        {/* Payment Method */}
                        <div className={styles.section}>
                            <h2>Payment Method</h2>
                            <div className={styles.paymentInfo}>
                                <p className={styles.paymentMethod}>
                                    {order.paymentMethod.toUpperCase()}
                                </p>
                                <p className={`${styles.paymentStatus} ${styles[order.paymentStatus]}`}>
                                    Status: {order.paymentStatus.charAt(0).toUpperCase() + order.paymentStatus.slice(1)}
                                </p>
                            </div>
                        </div>

                        {order.customerNote && (
                            <div className={styles.section}>
                                <h2>Order Notes</h2>
                                <p className={styles.note}>{order.customerNote}</p>
                            </div>
                        )}
                    </div>

                    {/* Order Summary Sidebar */}
                    <div className={styles.sidebar}>
                        <div className={styles.orderSummary}>
                            <h2>Order Summary</h2>

                            <div className={styles.summaryItems}>
                                <div className={styles.summaryRow}>
                                    <span>Subtotal</span>
                                    <span>{convertAndFormat(order.subtotal, order.currency, order.exchangeRate)}</span>
                                </div>

                                {order.shippingCost > 0 && (
                                    <div className={styles.summaryRow}>
                                        <span>Shipping</span>
                                        <span>{convertAndFormat(order.shippingCost, order.currency, order.exchangeRate)}</span>
                                    </div>
                                )}

                                <div className={styles.summaryRow}>
                                    <span>Tax</span>
                                    <span>{convertAndFormat(order.tax, order.currency, order.exchangeRate)}</span>
                                </div>

                                {order.taxBreakdown && order.taxBreakdown.length > 0 && (
                                    <div className={styles.taxBreakdown}>
                                        {order.taxBreakdown.map((tax, index) => (
                                            <div key={index} className={styles.taxRow}>
                                                <span>{tax.name} ({tax.rate}%)</span>
                                                <span>{convertAndFormat(tax.amount, order.currency, order.exchangeRate)}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {order.discount > 0 && (
                                    <div className={`${styles.summaryRow} ${styles.discount}`}>
                                        <span>Discount {order.couponCode && `(${order.couponCode})`}</span>
                                        <span>-{convertAndFormat(order.discount, order.currency, order.exchangeRate)}</span>
                                    </div>
                                )}

                                <div className={`${styles.summaryRow} ${styles.total}`}>
                                    <strong>Total</strong>
                                    <strong>{convertAndFormat(order.total, order.currency, order.exchangeRate)}</strong>
                                </div>
                            </div>

                            <div className={styles.orderInfo}>
                                <p><strong>Order Date:</strong></p>
                                <p>{new Date(order.createdAt).toLocaleDateString('en-US', {
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                })}</p>
                            </div>

                            <div className={styles.actions}>
                                {/* Payment action is only relevant for pending/failed payments */}
                                {(statusView === 'pending' || statusView === 'failed') && (
                                    <button
                                        className={styles.btnPrimary}
                                        onClick={handlePayNow}
                                        disabled={paying}
                                        aria-busy={paying}
                                    >
                                        {paying ? (
                                            <>
                                                <InlineSpinner />
                                                Redirecting…
                                            </>
                                        ) : (
                                            statusView === 'failed' ? 'Retry Payment' : 'Pay Now'
                                        )}
                                    </button>
                                )}

                                {/* Cancel Order button - only show if order is still active */}
                                {!['shipped', 'delivered', 'completed', 'cancelled', 'canceled', 'refunded', 'returned'].includes(order.status) && (
                                    <button
                                        className={styles.btnDanger}
                                        onClick={handleCancelOrder}
                                    >
                                        Cancel Order
                                    </button>
                                )}

                                <button
                                    className={styles.btnPrimary}
                                    onClick={() => router.push('/')}
                                >
                                    Continue Shopping
                                </button>
                                <button
                                    className={styles.btnSecondary}
                                    onClick={handleDownloadInvoice}
                                >
                                    Download Invoice
                                </button>
                            </div>
                        </div>

                        {/* What's Next */}
                        {/* What's Next */}
                        {!isCancelled && (
                            <div className={styles.nextSteps}>
                                <h3>What&apos;s Next?</h3>
                                <ul>
                                    {statusView === 'pending' || statusView === 'failed' ? (
                                        <li>
                                            <span className={styles.stepIcon}><CreditCard /></span>
                                            <span>
                                                {statusView === 'failed'
                                                    ? 'Retry the payment above to continue with your order'
                                                    : 'Complete your payment to start processing your order'}
                                            </span>
                                        </li>
                                    ) : (
                                        <li>
                                            <span className={styles.stepIcon}><Mail /></span>
                                            <span>You&apos;ll receive an email confirmation shortly</span>
                                        </li>
                                    )}
                                    <li>
                                        <span className={styles.stepIcon}><Box /></span>
                                        <span>We&apos;ll notify you when your order ships</span>
                                    </li>
                                    <li>
                                        <span className={styles.stepIcon}><Truck /></span>
                                        <span>Track your order status in your account</span>
                                    </li>
                                </ul>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <CheckoutLoader
                open={paying}
                title="Opening payment"
                message="Taking you to the secure payment page…"
            />
        </div>
    );
}
