// CheckoutContent Module - Wrapper for full checkout functionality
// Used by ModuleRenderer when checkout-content is placed in layout

'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import { useCart } from '@/providers/CartProvider';
import { useCurrency } from '@/hooks/useCurrency';
import * as checkoutService from '@/services/checkout.service';
import type { Address, PaymentMethod, TaxBreakdown } from '@/services/checkout.service';
import EmptyCheckout from '@/app/checkout/components/EmptyCheckout';
import styles from './CheckoutContent.module.scss';

// Import context
import {
    CheckoutContext,
    CheckoutContextType,
    CheckoutContentConfig,
    OrderSummary,
    AppliedCoupon
} from '../context';
import { CartItem } from '@/types/cart';

// Import individual checkout components
import CheckoutProgress from '@/components/core/modules/checkout/CheckoutProgress';
import CheckoutAddress from '@/components/core/modules/checkout/CheckoutAddress';
import CheckoutShipping from '@/components/core/modules/checkout/CheckoutShipping';
import CheckoutPayment from '@/components/core/modules/checkout/CheckoutPayment';
import CheckoutReview from '@/components/core/modules/checkout/CheckoutReview';
import CheckoutSummary from '@/components/core/modules/checkout/CheckoutSummary';
import CheckoutOnePage from '@/components/core/modules/checkout/CheckoutOnePage';
import CheckoutLoader, { InlineSpinner } from '@/components/core/modules/checkout/CheckoutLoader';

interface CheckoutContentProps {
    config?: CheckoutContentConfig | Record<string, unknown>;
}

const DEFAULT_ORDER_SUMMARY: OrderSummary = {
    subtotal: 0,
    shipping: 0,
    tax: 0,
    discount: 0,
    total: 0,
};

const VISIBILITY_SYNC_THROTTLE_MS = 10_000;

function computeOrderTotal(summary: Omit<OrderSummary, 'total'>, extraCharge = 0): number {
    return Math.max(0, summary.subtotal + summary.shipping + summary.tax - summary.discount + extraCharge);
}

function computeCartSignature(items: CartItem[], subtotal: number): string {
    const normalized = items.map((item) => {
        const pid = typeof item.productId === 'object' ? item.productId._id : item.productId;
        return `${pid}:${item.variantId || ''}:${item.quantity}:${item.price}`;
    });
    return `${subtotal}|${normalized.join(',')}`;
}

function CheckoutHeader() {
    return (
        <header className={styles.pageHeader}>
            <div className={styles.headerMain}>
                <span className={styles.eyebrow}>
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="11" width="18" height="11" rx="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    Secure Checkout
                </span>
                <h1 className={styles.pageTitle}>Complete your order</h1>
                <p className={styles.pageSubtitle}>Review your details and finish in just a few steps.</p>
            </div>
            <div className={styles.secureBadge}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <path d="m9 12 2 2 4-4" />
                </svg>
                <span>256-bit SSL encrypted</span>
            </div>
        </header>
    );
}

export default function CheckoutContent({ config: propsConfig }: CheckoutContentProps) {
    const config = (propsConfig || {}) as CheckoutContentConfig;
    const router = useRouter();
    const { customer, isLoading: authLoading } = useAuth();
    const toast = useToast();
    const { clearCart } = useCart();
    const currency = useCurrency();
    const currencyCode = typeof currency === 'string'
        ? currency
        : (currency.currentCurrency?.code || 'USD');
    const customerId = customer?._id ?? null;

    const getErrorMessage = (err: unknown) => {
        if (!err) return 'Unknown error';
        if (typeof err === 'string') return err;
        if (typeof err === 'object' && err !== null && 'response' in err) {
            // @ts-ignore
            return (err as any).response?.data?.message || JSON.stringify(err);
        }
        return JSON.stringify(err);
    };

    // Step management
    const [currentStep, setCurrentStep] = useState(1);
    const checkoutMode = config?.mode || 'stepper';
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [showEmptyState, setShowEmptyState] = useState(false);

    // Cart state
    const [cartItems, setCartItems] = useState<CartItem[]>([]);

    // Customer state
    const [guestEmail, setGuestEmail] = useState('');

    // Address state
    const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
    const [shippingAddress, setShippingAddress] = useState<Address | null>(null);
    const [billingAddress, setBillingAddress] = useState<Address | null>(null);
    const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
    const [sameAsShipping, setSameAsShipping] = useState(true);

    // Shipping state
    const [shippingCost, setShippingCost] = useState(0);
    const [shippingDetails, setShippingDetails] = useState<Record<string, unknown> | null>(null);
    const [shippingLoading, setShippingLoading] = useState(false);
    const [storeConfig, setStoreConfig] = useState<Record<string, unknown> | null>(null);
    const [restrictedItems, setRestrictedItems] = useState<string[]>([]);

    // Payment state
    const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
    const [selectedPayment, setSelectedPayment] = useState<PaymentMethod | null>(null);
    const [paymentsLoading, setPaymentsLoading] = useState<boolean>(false);

    // Tax state
    const [taxBreakdown, setTaxBreakdown] = useState<TaxBreakdown[]>([]);
    const [taxLoading, setTaxLoading] = useState(false);

    // Coupon state
    const [couponCode, setCouponCode] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
    const [couponLoading, setCouponLoading] = useState(false);

    // Order summary
    const [orderSummary, setOrderSummary] = useState<OrderSummary>(DEFAULT_ORDER_SUMMARY);

    // Additional
    const [customerNote, setCustomerNote] = useState('');
    const [saveAddress, setSaveAddress] = useState(true);

    // Refs to prevent redundant full-page reloads & stale closure loops
    const hasInitializedRef = useRef(false);
    const lastCustomerIdRef = useRef<string | null | undefined>(undefined);
    const lastSyncAtRef = useRef<number>(0);
    const cartSignatureRef = useRef<string>('');
    const selectedPaymentRef = useRef<PaymentMethod | null>(null);
    const lastPaymentCountryRef = useRef<string | undefined>(undefined);
    const stepPanelRef = useRef<HTMLDivElement>(null);
    const progressRef = useRef<HTMLDivElement>(null);
    const lastProgressStepRef = useRef(currentStep);

    useEffect(() => {
        selectedPaymentRef.current = selectedPayment;
    }, [selectedPayment]);

    // Initialize checkout once when auth settles or customer identity changes
    const initializeCheckout = useCallback(async () => {
        try {
            setLoading(true);
            const validation = await checkoutService.validateCheckout();

            if (!validation || !validation.valid) {
                setShowEmptyState(true);
                setLoading(false);
                return;
            }

            const items = validation.cart?.items || [];
            const subtotal = validation.cart?.subtotal || 0;
            cartSignatureRef.current = computeCartSignature(items, subtotal);
            lastSyncAtRef.current = Date.now();

            setShowEmptyState(false);
            setCartItems(items);
            setStoreConfig(validation.storeConfig || {});
            setOrderSummary({
                subtotal,
                shipping: 0,
                tax: 0,
                discount: 0,
                total: subtotal,
            });

            if (customerId) {
                try {
                    const { addresses } = await checkoutService.getAddresses();
                    setSavedAddresses(addresses || []);
                    const defaultAddr = addresses.find((a: Address) => a.isDefault);
                    if (defaultAddr) {
                        setShippingAddress(defaultAddr);
                        setSelectedAddressId(defaultAddr._id || null);
                    }
                } catch (error: unknown) {
                    console.error('Failed to load addresses:', getErrorMessage(error));
                }
            }

            hasInitializedRef.current = true;
            setLoading(false);
        } catch (error: unknown) {
            console.error('Failed to initialize checkout:', getErrorMessage(error));
            setShowEmptyState(true);
            setLoading(false);
        }
    }, [customerId]);

    useEffect(() => {
        if (authLoading) return;

        if (!hasInitializedRef.current || lastCustomerIdRef.current !== customerId) {
            lastCustomerIdRef.current = customerId;
            initializeCheckout();
        }
    }, [authLoading, customerId, initializeCheckout]);

    // Silent background cart sync when returning to tab (never shows full-page loader or resets user progress)
    useEffect(() => {
        const handleVisibilityChange = async () => {
            if (
                document.visibilityState !== 'visible' ||
                authLoading ||
                !hasInitializedRef.current ||
                submitting
            ) {
                return;
            }

            const now = Date.now();
            if (now - lastSyncAtRef.current < VISIBILITY_SYNC_THROTTLE_MS) {
                return;
            }
            lastSyncAtRef.current = now;

            try {
                const validation = await checkoutService.validateCheckout();

                if (!validation || !validation.valid) {
                    setShowEmptyState(true);
                    return;
                }

                const items = validation.cart?.items || [];
                const subtotal = validation.cart?.subtotal || 0;
                const nextSignature = computeCartSignature(items, subtotal);

                if (nextSignature !== cartSignatureRef.current) {
                    cartSignatureRef.current = nextSignature;
                    setCartItems(items);
                    setStoreConfig(validation.storeConfig || {});
                    const extraCharge = selectedPaymentRef.current?.extraCharge || 0;
                    setOrderSummary((prev) => ({
                        ...prev,
                        subtotal,
                        total: computeOrderTotal(
                            { ...prev, subtotal },
                            extraCharge
                        ),
                    }));
                }
            } catch (error: unknown) {
                console.error('Background checkout sync failed:', getErrorMessage(error));
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [authLoading, submitting]);

    // Load shipping when address, store config, or cart items change
    useEffect(() => {
        let cancelled = false;

        const loadShipping = async () => {
            if (!shippingAddress || !Boolean((storeConfig as any)?.shippingEnabled) || !cartItems.length) {
                setShippingLoading(false);
                return;
            }
            try {
                setShippingLoading(true);
                const result = await checkoutService.getShippingMethods(shippingAddress, cartItems);
                if (cancelled) return;

                if (result.success === false && result.restrictedItems) {
                    setRestrictedItems(result.restrictedItems);
                    setShippingCost(0);
                    setShippingDetails(null);
                } else {
                    setRestrictedItems([]);
                    setShippingCost(result.shippingCost);
                    setShippingDetails({
                        name: result.name || 'Standard Shipping',
                        description: result.description,
                        cost: result.shippingCost,
                        estimatedDays: (result as any).estimatedDays
                    });
                    const extraCharge = selectedPaymentRef.current?.extraCharge || 0;
                    setOrderSummary(prev => ({
                        ...prev,
                        shipping: result.shippingCost,
                        total: computeOrderTotal(
                            { ...prev, shipping: result.shippingCost },
                            extraCharge
                        ),
                    }));
                }
            } catch (error: unknown) {
                if (cancelled) return;
                const msg = getErrorMessage(error);
                console.error('Failed to calculate shipping:', msg);
                setShippingDetails(null);
                toast.error(msg || 'Failed to calculate shipping');
            } finally {
                if (!cancelled) setShippingLoading(false);
            }
        };

        loadShipping();
        return () => {
            cancelled = true;
        };
    }, [shippingAddress, storeConfig, cartItems, toast]);

    // Load tax
    useEffect(() => {
        let cancelled = false;

        const loadTax = async () => {
            if (!shippingAddress) {
                setTaxLoading(false);
                return;
            }
            try {
                setTaxLoading(true);
                const taxData = await checkoutService.calculateTax(shippingAddress, shippingCost);
                if (cancelled) return;

                setTaxBreakdown(taxData.taxBreakdown);
                const extraCharge = selectedPaymentRef.current?.extraCharge || 0;
                setOrderSummary(prev => ({
                    ...prev,
                    tax: taxData.totalTax,
                    total: computeOrderTotal(
                        { ...prev, tax: taxData.totalTax },
                        extraCharge
                    ),
                }));
            } catch (error: unknown) {
                if (!cancelled) {
                    console.error('Failed to calculate tax:', getErrorMessage(error));
                }
            } finally {
                if (!cancelled) setTaxLoading(false);
            }
        };

        loadTax();
        return () => {
            cancelled = true;
        };
    }, [shippingAddress, shippingCost, cartItems]);

    // Load payment methods (without depending on selectedPayment or total extraCharge to avoid re-fetch loops)
    const payableSubtotal = Math.max(
        0,
        orderSummary.subtotal + orderSummary.shipping + orderSummary.tax - orderSummary.discount
    );
    const shippingCountry = shippingAddress?.country;

    useEffect(() => {
        if (!shippingCountry) return;
        if (currentStep < 3 && checkoutMode !== 'one-page') return;

        let cancelled = false;

        const loadPayments = async () => {
            const countryChanged = lastPaymentCountryRef.current !== shippingCountry;
            const shouldShowLoader = countryChanged || paymentMethods.length === 0;
            lastPaymentCountryRef.current = shippingCountry;

            try {
                if (shouldShowLoader) {
                    setPaymentsLoading(true);
                }
                const { methods } = await checkoutService.getPaymentMethods(
                    shippingCountry,
                    payableSubtotal,
                    currencyCode
                );
                if (cancelled) return;

                setPaymentMethods(methods);
                const currentSelected = selectedPaymentRef.current;
                const stillAvailable = currentSelected
                    ? methods.find((m) => m.id === currentSelected.id)
                    : undefined;

                if (stillAvailable) {
                    setSelectedPayment(stillAvailable);
                } else if (methods.length > 0) {
                    setSelectedPayment(methods[0]);
                }
            } catch (error) {
                if (!cancelled) {
                    console.error('Failed to load payment methods:', error);
                }
            } finally {
                if (!cancelled) {
                    setPaymentsLoading(false);
                }
            }
        };

        loadPayments();
        return () => {
            cancelled = true;
        };
    }, [shippingCountry, currentStep, payableSubtotal, currencyCode, checkoutMode, paymentMethods.length]);

    const focusStepPanel = useCallback(() => {
        requestAnimationFrame(() => {
            // Keep keyboard focus without triggering a competing scroll
            stepPanelRef.current?.focus({ preventScroll: true });
        });
    }, []);

    // Whenever the active step changes, bring the progress bar back into view so
    // the customer can immediately see where they are and the next form.
    useEffect(() => {
        if (!progressRef.current) return;
        if (lastProgressStepRef.current === currentStep) return;
        lastProgressStepRef.current = currentStep;

        const prefersReducedMotion = typeof window !== 'undefined'
            && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

        progressRef.current.scrollIntoView({
            behavior: prefersReducedMotion ? 'auto' : 'smooth',
            block: 'start',
        });
    }, [currentStep]);

    // Step navigation
    const canProceedToStep = useCallback((step: number): boolean => {
        // Always allow returning to Step 1 so customers can fix restricted addresses
        if (step === 1) return true;

        // Block progress beyond Step 1 if there are restricted items
        if (restrictedItems.length > 0) return false;

        switch (step) {
            case 2: return !!shippingAddress;
            case 3: return !!shippingAddress && (Boolean((storeConfig as any)?.shippingEnabled) ? shippingCost >= 0 : true);
            case 4: return !!shippingAddress && !!selectedPayment && (sameAsShipping || !!billingAddress);
            default: return true;
        }
    }, [shippingAddress, storeConfig, shippingCost, selectedPayment, sameAsShipping, billingAddress, restrictedItems]);

    const handleNextStep = useCallback(() => {
        if (canProceedToStep(currentStep + 1)) {
            setCurrentStep(currentStep + 1);
            focusStepPanel();
        } else {
            toast.error('Please complete the current step');
        }
    }, [currentStep, canProceedToStep, toast, focusStepPanel]);

    const handlePreviousStep = useCallback(() => {
        if (currentStep > 1) {
            setCurrentStep(currentStep - 1);
            focusStepPanel();
        }
    }, [currentStep, focusStepPanel]);

    const goToStep = useCallback((step: number) => {
        if (step >= 1 && step <= 4 && canProceedToStep(step)) {
            setCurrentStep(step);
            focusStepPanel();
        }
    }, [canProceedToStep, focusStepPanel]);

    // Address handlers
    const handleAddressSelect = useCallback((addressId: string) => {
        const address = savedAddresses.find(addr => addr._id === addressId);
        if (address) {
            setSelectedAddressId(addressId);
            setShippingAddress(address);
        }
    }, [savedAddresses]);

    const handleAddressSubmit = useCallback(async (address: Omit<Address, '_id'>) => {
        try {
            if (customer) {
                const result = await checkoutService.addAddress(address);
                setSavedAddresses(prev => [...prev, result.address]);
                setShippingAddress(result.address);
                setSelectedAddressId(result.address._id || null);
                toast.success('Address saved');
            } else {
                setShippingAddress(address as Address);
            }
        } catch (error: unknown) {
            toast.error(getErrorMessage(error) || 'Failed to save address');
        }
    }, [customer, toast]);

    // Billing address Handlers
    const handleBillingAddressSelect = useCallback((addressId: string) => {
        const address = savedAddresses.find(addr => addr._id === addressId);
        if (address) {
            setBillingAddress(address);
        }
    }, [savedAddresses]);

    const handleBillingAddressSubmit = useCallback(async (address: Omit<Address, '_id'>) => {
        setBillingAddress(address as Address);
    }, []);

    // Payment handlers
    const handlePaymentSelect = useCallback((method: PaymentMethod) => {
        setSelectedPayment(method);
        const extraCharge = method.extraCharge || 0;
        setOrderSummary(prev => ({
            ...prev,
            total: computeOrderTotal(prev, extraCharge),
        }));
    }, []);

    // Coupon handlers
    const handleApplyCoupon = useCallback(async () => {
        if (!couponCode.trim()) {
            toast.error('Please enter a coupon code');
            return;
        }
        try {
            setCouponLoading(true);
            const result = await checkoutService.applyCoupon(couponCode.trim());
            setAppliedCoupon(result.coupon);
            const extraCharge = selectedPaymentRef.current?.extraCharge || 0;
            setOrderSummary(prev => ({
                ...prev,
                discount: result.coupon.discountAmount,
                total: computeOrderTotal(
                    { ...prev, discount: result.coupon.discountAmount },
                    extraCharge
                ),
            }));
            toast.success('Coupon applied');
            setCouponCode('');
        } catch (error: unknown) {
            toast.error('Coupon is no longer valid');
        } finally {
            setCouponLoading(false);
        }
    }, [couponCode, toast]);

    const handleRemoveCoupon = useCallback(async () => {
        try {
            await checkoutService.removeCoupon();
            setAppliedCoupon(null);
            const extraCharge = selectedPaymentRef.current?.extraCharge || 0;
            setOrderSummary(prev => ({
                ...prev,
                discount: 0,
                total: computeOrderTotal({ ...prev, discount: 0 }, extraCharge),
            }));
            toast.success('Coupon removed');
        } catch (error) {
            toast.error('Failed to remove coupon');
        }
    }, [toast]);

    // Place order
    const handlePlaceOrder = useCallback(async () => {
        if (restrictedItems.length > 0) {
            toast.error('Please remove restricted items');
            return;
        }
        if (!shippingAddress || (!billingAddress && !sameAsShipping) || !selectedPayment) {
            toast.error('Please complete all required fields');
            return;
        }
        if (Boolean((storeConfig as any)?.shippingEnabled) && !shippingDetails) {
            toast.error('Please select a valid shipping method');
            return;
        }
        if (!customer && !guestEmail) {
            toast.error('Please enter your email');
            return;
        }
        try {
            setSubmitting(true);
            const orderData = {
                shippingAddress,
                billingAddress: (sameAsShipping ? shippingAddress : billingAddress) as Address,
                paymentMethod: selectedPayment.id,
                currency: currencyCode,
                customerNote,
                guestEmail: !customer ? guestEmail : undefined,
                saveAddress: customer ? saveAddress : false,
            };
            const result = await checkoutService.createOrder(orderData);

            // Clear cart after successful order creation
            await clearCart();

            const redirectParams = new URLSearchParams();
            if (!customer && guestEmail) {
                redirectParams.append('guestEmail', guestEmail);
            }
            const queryString = redirectParams.toString() ? `?${redirectParams.toString()}` : '';
            if (result.order.paymentRequired) {
                router.push(`/orders/${result.order.orderId}/payment${queryString}`);
            } else {
                toast.success('Order placed successfully!');
                router.push(`/orders/${result.order.orderId}/confirmation${queryString}`);
            }
        } catch (error: unknown) {
            console.error('Order creation error:', getErrorMessage(error));
            toast.error(getErrorMessage(error) || 'Failed to create order');
            // Only release the blocking overlay if we are not navigating away.
            setSubmitting(false);
        }
    }, [shippingAddress, billingAddress, sameAsShipping, selectedPayment, customer, guestEmail, currencyCode, customerNote, saveAddress, router, toast, clearCart, restrictedItems, storeConfig, shippingDetails]);

    // Empty state
    if (showEmptyState) {
        return <EmptyCheckout />;
    }

    // Loading state
    if (loading) {
        return (
            <div className={styles.loading}>
                <div className={styles.spinner}></div>
                <p>Preparing checkout...</p>
            </div>
        );
    }

    // Build context
    const contextValue: CheckoutContextType = {
        config,
        currentStep, checkoutMode, loading, submitting, cartItems, customer, isLoggedIn: !!customer, guestEmail,
        savedAddresses, shippingAddress, billingAddress, selectedAddressId, sameAsShipping,
        shippingCost, shippingDetails, shippingLoading, taxLoading, paymentMethods, selectedPayment, paymentsLoading, taxBreakdown, couponCode, appliedCoupon,
        couponLoading, orderSummary, customerNote, saveAddress, storeConfig, restrictedItems,
        handleNextStep, handlePreviousStep, goToStep, canProceedToStep, handleAddressSelect,
        handleAddressSubmit, handleBillingAddressSelect, handleBillingAddressSubmit,
        setSameAsShipping, handlePaymentSelect, handleApplyCoupon,
        handleRemoveCoupon, setCouponCode, handlePlaceOrder, setGuestEmail, setCustomerNote, setSaveAddress,
    };

    // Render based on mode
    if (checkoutMode === 'one-page') {
        return (
            <CheckoutContext.Provider value={contextValue}>
                <div className={styles.checkoutContainer}>
                    <CheckoutHeader />
                    <div className={styles.checkoutBody}>
                        <div className={styles.mainContent}>
                            {restrictedItems.length > 0 && (
                                <div className={styles.restrictionBanner}>
                                    <div className={styles.restrictionIcon}>
                                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                                            <line x1="12" y1="9" x2="12" y2="13" />
                                            <line x1="12" y1="17" x2="12.01" y2="17" />
                                        </svg>
                                    </div>
                                    <div>
                                        <h3>Shipping restrictions</h3>
                                        <p>{`The following item${restrictedItems.length > 1 ? 's' : ''} cannot be shipped to your selected location:`}</p>
                                        <ul>
                                            {restrictedItems.map((item, index) => (
                                                <li key={index}>{item}</li>
                                            ))}
                                        </ul>
                                        <p>Please remove these items or choose a different shipping address.</p>
                                    </div>
                                </div>
                            )}
                            <CheckoutOnePage
                                config={config.onePage}
                                completedSections={{
                                    address: !!shippingAddress && restrictedItems.length === 0,
                                    shipping: shippingCost >= 0 && !!shippingDetails,
                                    payment: !!selectedPayment,
                                }}
                            >
                                {{
                                    address: <CheckoutAddress />,
                                    shipping: <CheckoutShipping />,
                                    payment: <CheckoutPayment />,
                                    review: <CheckoutReview />,
                                }}
                            </CheckoutOnePage>
                        </div>
                        <aside className={styles.sidebar}>
                            <CheckoutSummary />
                        </aside>
                    </div>
                </div>
                <CheckoutLoader
                    open={submitting}
                    title="Placing your order"
                    message="Please keep this window open. You'll be redirected to the secure payment step."
                />
            </CheckoutContext.Provider>
        );
    }

    // Stepper mode
    return (
        <CheckoutContext.Provider value={contextValue}>
            <div className={styles.checkoutContainer}>
                <CheckoutHeader />
                <div ref={progressRef} className={styles.progressWrap}>
                    <CheckoutProgress
                        config={config.progress}
                        currentStep={currentStep}
                        onStepClick={goToStep}
                        canGoToStep={canProceedToStep}
                    />
                </div>

                <div className={styles.checkoutBody}>
                    <main className={styles.mainContent}>
                        <div ref={stepPanelRef} tabIndex={-1} className={styles.stepPanel}>
                            {currentStep === 1 && <CheckoutAddress />}
                            {currentStep === 2 && <CheckoutShipping />}
                            {currentStep === 3 && <CheckoutPayment />}
                            {currentStep === 4 && <CheckoutReview />}
                        </div>

                        {restrictedItems.length > 0 && (
                            <div className={styles.restrictionBanner}>
                                <div className={styles.restrictionIcon}>
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                                        <line x1="12" y1="9" x2="12" y2="13" />
                                        <line x1="12" y1="17" x2="12.01" y2="17" />
                                    </svg>
                                </div>
                                <div>
                                    <h3>Shipping restrictions</h3>
                                    <p>{`The following item${restrictedItems.length > 1 ? 's' : ''} cannot be shipped to your selected location:`}</p>
                                    <ul>
                                        {restrictedItems.map((item, index) => (
                                            <li key={index}>{item}</li>
                                        ))}
                                    </ul>
                                    <p>Please remove these items or choose a different shipping address.</p>
                                </div>
                            </div>
                        )}

                        <div className={styles.stepActions}>
                            {currentStep > 1 && (
                                <button
                                    type="button"
                                    className={styles.backButton}
                                    onClick={handlePreviousStep}
                                >
                                    Back
                                </button>
                            )}

                            {currentStep < 4 ? (
                                (currentStep !== 1 || shippingAddress) ? (
                                    <button
                                        type="button"
                                        className={styles.nextButton}
                                        onClick={handleNextStep}
                                        disabled={!canProceedToStep(currentStep + 1)}
                                    >
                                        Continue
                                    </button>
                                ) : null
                            ) : (
                                <button
                                    type="button"
                                    className={styles.placeOrderButton}
                                    onClick={handlePlaceOrder}
                                    disabled={submitting || restrictedItems.length > 0 || (Boolean((storeConfig as any)?.shippingEnabled) && !shippingDetails)}
                                >
                                    {submitting ? (
                                        <>
                                            <InlineSpinner />
                                            Placing order…
                                        </>
                                    ) : (
                                        'Place Order'
                                    )}
                                </button>
                            )}
                        </div>
                    </main>

                    <aside className={styles.sidebar}>
                        <CheckoutSummary />
                    </aside>
                </div>
            </div>
            <CheckoutLoader
                open={submitting}
                title="Placing your order"
                message="Please keep this window open. You'll be redirected to the secure payment step."
            />
        </CheckoutContext.Provider>
    );
}
