// CheckoutLoader - A blocking progress overlay plus a small inline spinner
// used while an order/payment request is in flight.

'use client';

import React from 'react';
import styles from './CheckoutLoader.module.scss';

export function InlineSpinner({ className }: { className?: string }) {
    return (
        <span
            className={`${styles.inlineSpinner} ${className || ''}`}
            role="status"
            aria-label="Loading"
        />
    );
}

interface CheckoutLoaderProps {
    open: boolean;
    title?: string;
    message?: string;
}

export default function CheckoutLoader({
    open,
    title = 'Processing…',
    message,
}: CheckoutLoaderProps) {
    if (!open) return null;

    return (
        <div className={styles.overlay} role="status" aria-live="polite" aria-busy="true">
            <div className={styles.panel}>
                <div className={styles.ringWrap} aria-hidden="true">
                    <span className={styles.ring} />
                    <span className={styles.ringInner} />
                </div>
                <h3 className={styles.title}>{title}</h3>
                {message && <p className={styles.message}>{message}</p>}
                <span className={styles.progressTrack} aria-hidden="true">
                    <span className={styles.progressBar} />
                </span>
            </div>
        </div>
    );
}
