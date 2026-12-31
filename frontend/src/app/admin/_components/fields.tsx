'use client';

import React, { useId } from 'react';
import { FieldError, inputCls } from './ui';

/**
 * Form fields of the admin editors: label above, hint and error below, both read out together
 * with the control. A form focuses its first wrong field through `[aria-invalid="true"]`.
 */
export interface FieldProps {
  label: string;
  /** adds "(không bắt buộc)" to the label */
  optional?: boolean;
  hint?: React.ReactNode;
  error?: string;
  className?: string;
}

export const LABEL_CLS = 'mb-1.5 block text-[14px] font-medium text-ink';

export function FormField({
  label,
  optional = false,
  hint,
  error = '',
  className = '',
  children,
}: FieldProps & {
  children: (control: {
    id: string;
    'aria-invalid': boolean;
    'aria-describedby': string | undefined;
  }) => React.ReactNode;
}) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={className}>
      <label htmlFor={id} className={LABEL_CLS}>
        {label}
        {optional && <OptionalMark />}
      </label>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': describedBy || undefined,
      })}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-[14px] text-muted">
          {hint}
        </p>
      )}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

export function OptionalMark() {
  return <span className="font-normal text-muted"> (không bắt buộc)</span>;
}

export function TextField({
  value,
  onChange,
  type = 'text',
  inputMode,
  placeholder,
  ...field
}: FieldProps & {
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'url' | 'date' | 'time';
  /** 'numeric' or 'decimal' for numbers, which stay text so a half-typed one is not lost */
  inputMode?: 'numeric' | 'decimal';
  placeholder?: string;
}) {
  return (
    <FormField {...field}>
      {(control) => (
        <input
          {...control}
          type={type}
          inputMode={inputMode}
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputCls} ${inputMode || type === 'date' || type === 'time' ? 'tabular-nums' : ''}`}
        />
      )}
    </FormField>
  );
}

/** Grows with its text where the browser can; `rows` is the height it starts from. */
export function TextArea({
  value,
  onChange,
  rows = 3,
  ...field
}: FieldProps & {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <FormField {...field}>
      {(control) => (
        <textarea
          {...control}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputCls} field-sizing-content`}
          style={{ minHeight: `${rows * 1.6 + 1.1}em` }}
        />
      )}
    </FormField>
  );
}

export function SelectField<T extends string>({
  value,
  onChange,
  options,
  ...field
}: FieldProps & {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; disabled?: boolean }[];
}) {
  return (
    <FormField {...field}>
      {(control) => (
        <select
          {...control}
          value={value}
          onChange={(e) => onChange(e.target.value as T)}
          className={inputCls}
        >
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              disabled={option.disabled}
            >
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FormField>
  );
}

/** The whole row is the click target; the hint says what ticking the box changes. */
export function CheckField({
  label,
  hint,
  checked,
  onChange,
  invalid = false,
  disabled = false,
}: {
  label: string;
  hint?: React.ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** for a group of boxes with a shared error, so the form can focus one of them */
  invalid?: boolean;
  /** say why in `hint` */
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <label className="flex min-h-10 cursor-pointer gap-3 py-2 has-disabled:cursor-default">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        aria-labelledby={`${id}-label`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        aria-invalid={invalid}
        className="mt-0.5 h-5 w-5 shrink-0"
      />
      <span className="min-w-0">
        <span id={`${id}-label`} className="block text-[15px] text-ink">
          {label}
        </span>
        {hint && (
          <span id={`${id}-hint`} className="block text-[14px] text-muted">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}

/** One titled block of a long form; blocks are separated by a rule, not by more cards. */
export function FieldGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="space-y-4 border-b border-line px-5 py-5 last-of-type:border-b-0 sm:px-6">
      <legend className="float-left mb-4 w-full text-[16px] font-semibold text-ink">
        {title}
      </legend>
      <div className="clear-left space-y-4">{children}</div>
    </fieldset>
  );
}

/** A few options side by side, one of them chosen. */
export function ChoiceField<T extends string>({
  legend,
  value,
  onChange,
  options,
}: {
  legend: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className={LABEL_CLS}>{legend}</legend>
      <div className="flex flex-wrap gap-3">
        {options.map((option) => (
          <label
            key={option.value}
            className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-4 text-[15px] transition-colors has-focus-visible:ring-2 has-focus-visible:ring-navy has-focus-visible:ring-offset-2 max-sm:flex-1 ${
              option.value === value
                ? 'border-navy bg-subtle font-medium text-ink'
                : 'border-line-strong text-body hover:bg-wash'
            }`}
          >
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="h-4 w-4 shrink-0 outline-none"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type Choice = { value: string; label: string };

/**
 * A select whose value is not among its choices shows the first one instead, so the saved
 * choice is added while the list is still loading, or once it has left the list.
 */
export function withSaved(options: Choice[], saved: Choice | null): Choice[] {
  return !saved || options.some((o) => o.value === saved.value)
    ? options
    : [...options, saved];
}
