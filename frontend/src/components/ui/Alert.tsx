'use client';

import React from 'react';
import { CheckCircle, WarningCircle, X } from '@phosphor-icons/react';
import type { Feedback } from '@/lib/use-feedback';

const STYLES: Record<Feedback['kind'], string> = {
  success: 'border-success-line bg-success-soft text-success',
  error: 'border-danger-line bg-danger-soft text-danger',
};

/**
 * Result banner for one action (ported from MKT-LightHuman's common/Alert).
 * Colour and icon follow `feedback.kind`.
 */
export function Alert({
  feedback,
  onDismiss,
  className = '',
}: {
  feedback: Feedback | null;
  onDismiss?: () => void;
  className?: string;
}) {
  if (!feedback) return null;
  const Icon = feedback.kind === 'success' ? CheckCircle : WarningCircle;

  return (
    <div
      role={feedback.kind === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px] ${STYLES[feedback.kind]} ${className}`}
    >
      <Icon size={18} weight="fill" className="mt-px shrink-0" />
      <span className="flex-1">{feedback.text}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng thông báo"
          className="shrink-0 opacity-60 transition-opacity hover:opacity-100"
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}
