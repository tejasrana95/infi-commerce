// CheckoutSummary Module - Order totals and cart items

'use client';

import React, { useState } from 'react';
import { useCheckout } from '../context';
import styles from './CheckoutSummary.module.scss';
import { useCurrency } from '@/hooks/useCurrency';
import Image from 'next/image';

export interface CheckoutSummaryProps {
    config?: any;
}

export default function CheckoutSummary({ config: propsConfig }: CheckoutSummaryProps) {
    const {
        config: globalConfig,
        orderSummary,
        cartItems,
        couponCode,
        appliedCoupon,
        couponLoading,
        handleApplyCoupon,
        handleRemoveCoupon,
        setCouponCode,
        shippingAddress,
        shippingLoading,
        taxLoading
    } = useCheckout();

    const { formatPriceWithExchange } = useCurrency();

    const config = propsConfig || globalConfig?.summary || {};
    const {
        sticky = false,
        showCoupon = true,
        collapsibleMobile = true,
        showCartItems = true,
        maxVisibleItems = 3,
    } = config;

    const [isExpanded, setIsExpanded] = useState(false);

    return (
        <div className={`${styles.summaryModule} ${sticky ? styles.sticky : ''}`}>
            {/* Mobile Header (Collapsible) */}
            <div className={styles.mobileHeader} onClick={() => collapsibleMobile && setIsExpanded(!isExpanded)}>
                <div className={styles.mobileTotal}>
                    <span>Total</span>
                    <span className={styles.totalValue}>{formatPriceWithExchange(orderSummary.total)}</span>
                </div>
                {collapsibleMobile && (
                    <button type="button" className={`${styles.expandBtn} ${isExpanded ? styles.expanded : ''}`}>
                        {isExpanded ? 'Hide Details' : 'Show Details'}
                    </button>
                )}
            </div>

            <div className={`${styles.summaryContent} ${isExpanded ? styles.expanded : ''}`}>
                <h2 className={styles.title}>Order Summary</h2>

                {/* Cart Items */}
                {showCartItems && cartItems.length > 0 && (
                    <div className={styles.cartItems}>
                        {/* We can limit items if needed */}
                        {cartItems.slice(0, isExpanded ? undefined : maxVisibleItems).map((item: any, index: number) => (
                            <div key={`${item.productId}-${index}`} className={styles.item}>
                                <div className={styles.itemImage}>
                                    {item.image ? (
                                        <Image src={item.image} alt={item.name} width={68} height={68} />
                                    ) : (
                                        <div className={styles.placeholderImg} />
                                    )}
                                    <span className={styles.qtyBadge}>{item.quantity}</span>
                                </div>
                                <div className={styles.itemInfo}>
                                    <p className={styles.itemName}>{item.name}</p>
                                    <p className={styles.itemVariant}>{item.variant}</p>
                                </div>
                                <div className={styles.itemPrice}>
                                    {formatPriceWithExchange((item.salePrice || item.price) * item.quantity)}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Coupon Code */}
                {showCoupon && (
                    <div className={styles.couponSection}>
                        {appliedCoupon ? (
                            <div className={styles.appliedCoupon}>
                                <span>Code: <strong>{appliedCoupon.code}</strong></span>
                                <button type="button" onClick={handleRemoveCoupon} className={styles.removeBtn}>×</button>
                            </div>
                        ) : (
                            <div className={styles.couponInput}>
                                <input
                                    type="text"
                                    placeholder="Discount code"
                                    value={couponCode}
                                    onChange={(e) => setCouponCode(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleApplyCoupon()}
                                />
                                <button
                                    type="button"
                                    onClick={handleApplyCoupon}
                                    disabled={couponLoading || !couponCode.trim()}
                                >
                                    {couponLoading ? '...' : 'Apply'}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Totals */}
                <div className={styles.totals}>
                    <div className={styles.row}>
                        <span>Subtotal</span>
                        <span>{formatPriceWithExchange(orderSummary.subtotal)}</span>
                    </div>

                    <div className={styles.row}>
                        <span>Shipping</span>
                        <span>
                            {shippingLoading && shippingAddress ? (
                                <span className={styles.calculating}>
                                    <span className={styles.miniSpinner} aria-hidden="true" />
                                    Calculating…
                                </span>
                            ) : orderSummary.shipping > 0
                                ? formatPriceWithExchange(orderSummary.shipping)
                                : (shippingAddress ? 'Free' : 'At next step')}
                        </span>
                    </div>

                    {(orderSummary.tax > 0 || taxLoading) && (
                        <div className={styles.row}>
                            <span>Tax</span>
                            <span>
                                {taxLoading ? (
                                    <span className={styles.calculating}>
                                        <span className={styles.miniSpinner} aria-hidden="true" />
                                        Calculating…
                                    </span>
                                ) : (
                                    formatPriceWithExchange(orderSummary.tax)
                                )}
                            </span>
                        </div>
                    )}

                    {orderSummary.discount > 0 && (
                        <div className={`${styles.row} ${styles.discount}`}>
                            <span>Discount</span>
                            <span>-{formatPriceWithExchange(orderSummary.discount)}</span>
                        </div>
                    )}

                    <div className={`${styles.row} ${styles.total}`}>
                        <span>Total</span>
                        <span>{formatPriceWithExchange(orderSummary.total)}</span>
                    </div>
                </div>

                <div className={styles.trustNote}>
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        <path d="m9 12 2 2 4-4" />
                    </svg>
                    Secure checkout · Buyer protection included
                </div>
            </div>
        </div>
    );
}
