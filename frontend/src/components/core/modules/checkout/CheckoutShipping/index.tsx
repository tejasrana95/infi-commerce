// CheckoutShipping Module - Shipping method selection

'use client';

import React from 'react';
import { useCheckout } from '../context';
import styles from './CheckoutShipping.module.scss';
import { useCurrency } from '@/hooks/useCurrency';

export interface CheckoutShippingProps {
    config?: any;
}

export default function CheckoutShipping({ config: propsConfig }: CheckoutShippingProps) {
    const {
        config: globalConfig,
        shippingAddress,
        shippingCost,
        shippingDetails,
        shippingLoading,
        storeConfig,
        restrictedItems
    } = useCheckout();
    // Re-check context... I did not expose storeConfig or shippingMethods list.
    // In CheckoutContent, I have `getShippingMethods` which returns `shippingCost`.
    // It seems simple shipping for now.

    // Let's use currency hook for formatting
    const {formatPriceWithExchange} = useCurrency();

    const config = propsConfig || globalConfig?.shipping || {};
    const {
        showEstimatedDates = true,
    } = config;

    if (!shippingAddress) {
        return <div className={styles.placeholder}>Please select a shipping address first.</div>;
    }

    if (restrictedItems && restrictedItems.length > 0) {
        return (
            <div className={styles.shippingModule}>
                <h2 className={styles.title}>Shipping Method</h2>
                <div className={styles.errorContainer}>
                    <h3>Shipping restrictions</h3>
                    <p>{`The following item${restrictedItems.length > 1 ? 's' : ''} cannot be shipped to your selected location:`}</p>
                    <ul>
                        {restrictedItems.map((item, index) => (
                            <li key={index}>{item}</li>
                        ))}
                    </ul>
                    <p>Please remove these items or select a different shipping address.</p>
                </div>
            </div>
        );
    }

    if (shippingLoading) {
        return (
            <div className={styles.shippingModule}>
                <h2 className={styles.title}>Shipping Method</h2>
                <div className={styles.loadingCard} role="status" aria-live="polite">
                    <div className={styles.loadingSpinner} aria-hidden="true" />
                    <div className={styles.loadingText}>
                        <strong>Calculating shipping rates…</strong>
                        <span>Finding the best delivery options for your address.</span>
                    </div>
                </div>
            </div>
        );
    }

    // Default shipping method display
    return (
        <div className={styles.shippingModule}>
            <h2 className={styles.title}>Shipping Method</h2>

            <div className={styles.methodCard}>
                <div className={styles.methodHeader}>
                    <span className={styles.methodIcon} aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="1" y="3" width="15" height="13" rx="1" />
                            <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                            <circle cx="5.5" cy="18.5" r="2.5" />
                            <circle cx="18.5" cy="18.5" r="2.5" />
                        </svg>
                    </span>
                    <div className={styles.methodInfo}>
                        <div className={styles.methodName}>{shippingDetails?.name || 'Standard Shipping'}</div>
                        {showEstimatedDates && (
                            <div className={styles.estDate}>
                                {shippingDetails?.estimatedDays || shippingDetails?.description || 'Delivery in 3-7 business days'}
                            </div>
                        )}
                    </div>
                    <div className={styles.price}>
                        {shippingCost === 0 ? 'FREE' : formatPriceWithExchange(shippingCost)}
                    </div>
                </div>
            </div>
        </div>
    );
}
