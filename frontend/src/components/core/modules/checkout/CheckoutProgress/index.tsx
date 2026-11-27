// CheckoutProgress Module - Horizontal stepper showing checkout steps

'use client';

import React from 'react';
import styles from './CheckoutProgress.module.scss';

interface CheckoutProgressProps {
    config?: {
        style?: 'numbered' | 'icons';
        showLabels?: boolean;
        steps?: string[];
    };
    currentStep: number;
    onStepClick?: (step: number) => void;
    canGoToStep?: (step: number) => boolean;
}

const DEFAULT_STEPS = ['Address', 'Shipping', 'Payment', 'Review'];

export default function CheckoutProgress({
    config,
    currentStep,
    onStepClick,
    canGoToStep = () => true,
}: CheckoutProgressProps) {
    const {
        style = 'numbered',
        showLabels = true,
        steps: configuredSteps,
    } = config || {};

    // The checkout flow always has four phases (address, shipping, payment, review).
    // Only honour a custom step list when it matches that shape — otherwise a
    // partial/stale config would leave the stepper with missing steps.
    const steps = Array.isArray(configuredSteps) && configuredSteps.length === DEFAULT_STEPS.length
        ? configuredSteps
        : DEFAULT_STEPS;
    const totalSteps = steps.length;
    const safeCurrentStep = Math.min(Math.max(currentStep, 1), totalSteps);
    const activeLabel = steps[safeCurrentStep - 1] || '';
    const progressScale = totalSteps > 1
        ? (safeCurrentStep - 1) / (totalSteps - 1)
        : 1;

    const handleStepClick = (stepNum: number, isClickable: boolean) => {
        if (isClickable && stepNum !== safeCurrentStep && onStepClick) {
            onStepClick(stepNum);
        }
    };

    return (
        <nav aria-label="Checkout progress" className={styles.progressContainer}>
            {/* Mobile summary header so step context is never lost on narrow screens */}
            <div className={styles.mobileHeader}>
                <span className={styles.mobileStepCount}>
                    Step {safeCurrentStep} of {totalSteps}
                </span>
                {showLabels && activeLabel && (
                    <span className={styles.mobileStepLabel}>{activeLabel}</span>
                )}
            </div>

            <div
                className={styles.mobileBar}
                role="progressbar"
                aria-valuemin={1}
                aria-valuemax={totalSteps}
                aria-valuenow={safeCurrentStep}
                aria-valuetext={activeLabel ? `Step ${safeCurrentStep} of ${totalSteps}: ${activeLabel}` : undefined}
            >
                <div
                    className={styles.mobileBarFill}
                    style={{ '--progress-scale': progressScale } as React.CSSProperties}
                />
            </div>

            <ol className={styles.progressBar}>
                {steps.map((step, index) => {
                    const stepNum = index + 1;
                    const isActive = safeCurrentStep === stepNum;
                    const isCompleted = safeCurrentStep > stepNum;
                    const isClickable = isCompleted || (canGoToStep(stepNum) && !isActive);
                    const hasNext = index < totalSteps - 1;
                    const statusText = isCompleted
                        ? 'completed'
                        : isActive
                            ? 'current step'
                            : 'upcoming';

                    return (
                        <li
                            key={`${step}-${stepNum}`}
                            className={`
                                ${styles.stepItem}
                                ${isActive ? styles.active : ''}
                                ${isCompleted ? styles.completed : ''}
                                ${!isActive && !isCompleted ? styles.upcoming : ''}
                            `}
                        >
                            {hasNext && (
                                <span
                                    aria-hidden="true"
                                    className={`${styles.connector} ${isCompleted ? styles.connectorCompleted : ''}`}
                                />
                            )}

                            <button
                                type="button"
                                className={`${styles.stepButton} ${isClickable ? styles.clickable : ''}`}
                                onClick={() => handleStepClick(stepNum, isClickable)}
                                disabled={!isClickable && !isActive}
                                aria-current={isActive ? 'step' : undefined}
                            >
                                <span className={styles.stepCircle} aria-hidden="true">
                                    {isCompleted ? (
                                        <svg
                                            className={styles.checkIcon}
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2.75"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        >
                                            <polyline points="20 6 9 17 4 12" />
                                        </svg>
                                    ) : style === 'icons' ? (
                                        <StepIcon step={step} fallbackNumber={stepNum} />
                                    ) : (
                                        <span>{stepNum}</span>
                                    )}
                                </span>

                                {showLabels ? (
                                    <span className={styles.stepLabel}>{step}</span>
                                ) : (
                                    <span className={styles.visuallyHidden}>{step}</span>
                                )}

                                <span className={styles.visuallyHidden}> ({statusText})</span>
                            </button>
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}

// Helper component for step icons
function StepIcon({ step, fallbackNumber }: { step: string; fallbackNumber: number }) {
    const key = step.trim().toLowerCase();
    const iconMap: Record<string, React.ReactNode> = {
        address: (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
            </svg>
        ),
        shipping: (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                <rect x="1" y="3" width="15" height="13" rx="1" />
                <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                <circle cx="5.5" cy="18.5" r="2.5" />
                <circle cx="18.5" cy="18.5" r="2.5" />
            </svg>
        ),
        payment: (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                <line x1="1" y1="10" x2="23" y2="10" />
            </svg>
        ),
        review: (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
        ),
    };

    return <>{iconMap[key] || fallbackNumber}</>;
}
