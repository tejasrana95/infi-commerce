// CheckoutPayment Module - Payment method selection

'use client';

import React from 'react';
import { useCheckout } from '../context';
import styles from './CheckoutPayment.module.scss';
import { useCurrency } from '@/hooks/useCurrency';

export interface CheckoutPaymentProps {
    config?: any;
}

export default function CheckoutPayment({ config: propsConfig }: CheckoutPaymentProps) {
    const {
        config: globalConfig,
        paymentMethods,
        selectedPayment,
        handlePaymentSelect,
        paymentsLoading,
    } = useCheckout();

    const { formatPriceWithExchange } = useCurrency();

    const config = propsConfig || globalConfig?.payment || {};
    const {
        showIcons = true,
        layout = 'list',
        showExtraCharges = true,
    } = config;

    return (
        <div className={styles.paymentModule}>
            <h2 className={styles.title}>Payment method</h2>
            <p className={styles.subtitle}>All transactions are encrypted and processed securely.</p>

            {paymentsLoading ? (
                <div className={`${styles.methodsContainer} ${layout === 'grid' ? styles.gridLayout : ''}`} aria-hidden="true">
                    {[0, 1].map((key) => (
                        <div key={key} className={styles.skeletonCard}>
                            <div className={styles.skeletonRadio} />
                            <div className={styles.skeletonInfo}>
                                <div className={styles.skeletonTitle} />
                                <div className={styles.skeletonDesc} />
                            </div>
                        </div>
                    ))}
                </div>
            ) : paymentMethods.length === 0 ? (
                <div className={styles.noMethods}>
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="12" />
                        <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    <p>No payment methods are available for your region.</p>
                </div>
            ) : (
                <div
                    className={`${styles.methodsContainer} ${layout === 'grid' ? styles.gridLayout : ''}`}
                    role="radiogroup"
                    aria-label="Payment methods"
                >
                    {paymentMethods.map((method) => {
                        const isSelected = selectedPayment?.id === method.id;
                        return (
                            <button
                                type="button"
                                key={method.id}
                                role="radio"
                                aria-checked={isSelected}
                                className={`${styles.methodCard} ${isSelected ? styles.selected : ''}`}
                                onClick={() => handlePaymentSelect(method)}
                            >
                                <span className={styles.radio} aria-hidden="true">
                                    <span className={styles.radioDot} />
                                </span>

                                {showIcons && method.icon && (
                                    <span className={styles.methodIcon}>
                                        <img src={method.icon} alt="" />
                                    </span>
                                )}

                                <span className={styles.methodInfo}>
                                    <span className={styles.methodName}>{method.name}</span>
                                    {method.description && (
                                        <span className={styles.methodDesc}>{method.description}</span>
                                    )}
                                    {showExtraCharges && !!method.extraCharge && method.extraCharge > 0 && (
                                        <span className={styles.extraCharge}>
                                            + {formatPriceWithExchange(method.extraCharge)}
                                        </span>
                                    )}
                                </span>

                                <span className={styles.checkmark} aria-hidden="true">
                                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}

            {!paymentsLoading && paymentMethods.length > 0 && (
                <div className={styles.secureNote}>
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="11" width="18" height="11" rx="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    Your payment details are protected with industry-standard encryption.
                </div>
            )}
        </div>
    );
}
