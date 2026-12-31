'use client';

import React, { useState } from 'react';
import { CalendarBlank } from '@phosphor-icons/react';
import { vi } from 'react-day-picker/locale';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

const FIRST_YEAR = 1940;

/*
 * The shadcn calendar reads --muted as a light surface and --primary as the action colour.
 * In this app --color-muted is a text colour and --primary is still shadcn's default blue,
 * so both are remapped inside the popover only.
 */
const CALENDAR_THEME =
  '[--color-muted:var(--color-subtle)] [--foreground:var(--color-ink)] [--popover-foreground:var(--color-ink)] [--primary:var(--color-ink)] [--primary-foreground:#fff] [--ring:var(--color-navy)]';

/** Reads dd/mm/yyyy (with / . - space or nothing between) and the ISO form autofill sends. */
function parseDate(text: string): Date | null {
  const value = text.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const typed =
    /^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4})$/.exec(value) ??
    /^(\d{2})(\d{2})(\d{4})$/.exec(value);
  const parts = iso ? [iso[3], iso[2], iso[1]] : typed?.slice(1);
  if (!parts) return null;

  const [day, month, year] = parts.map(Number);
  const date = new Date(year, month - 1, day);
  // Date rolls 31/02 over into March; refuse it instead
  const exists = date.getDate() === day && date.getMonth() === month - 1;
  return exists && year >= 1900 ? date : null;
}

const toIso = (date: Date) => date.toLocaleDateString('en-CA');
const toDisplay = (iso: string) => iso.split('-').reverse().join('/');

/**
 * Date field that can be typed (dd/mm/yyyy) or picked from a shadcn calendar.
 * `value` and `onChange` use yyyy-mm-dd; an unfinished or impossible date is ''.
 */
export function DatePicker({
  value,
  onChange,
  max,
  className = '',
  ...inputProps
}: Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'onChange' | 'max'
> & {
  value: string;
  onChange: (iso: string) => void;
  /** last day that can be picked, yyyy-mm-dd */
  max?: string;
}) {
  // What is being typed; null means "show the stored value"
  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const selected = parseDate(value) ?? undefined;
  const lastDay = parseDate(max ?? '') ?? undefined;

  return (
    <div className="relative">
      <input
        {...inputProps}
        type="text"
        inputMode="numeric"
        placeholder="dd/mm/yyyy"
        value={draft ?? toDisplay(value)}
        onChange={(e) => {
          setDraft(e.target.value);
          const date = parseDate(e.target.value);
          onChange(date ? toIso(date) : '');
        }}
        // A finished date is rewritten as dd/mm/yyyy; a wrong one stays to be fixed
        onBlur={() => value && setDraft(null)}
        className={`${className} pr-11`}
      />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          aria-label="Chọn ngày trên lịch"
          title="Chọn ngày trên lịch"
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-muted transition-colors hover:text-ink"
        >
          <CalendarBlank size={18} />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={6}
          className={`w-auto rounded-2xl p-0 motion-reduce:animate-none ${CALENDAR_THEME}`}
        >
          <Calendar
            mode="single"
            captionLayout="dropdown"
            locale={vi}
            autoFocus
            selected={selected}
            defaultMonth={selected}
            startMonth={new Date(FIRST_YEAR, 0)}
            endMonth={lastDay}
            disabled={lastDay ? { after: lastDay } : undefined}
            formatters={{
              formatMonthDropdown: (date) => `Tháng ${date.getMonth() + 1}`,
            }}
            className="[--cell-size:--spacing(9)]"
            onSelect={(date) => {
              if (date) {
                setDraft(null);
                onChange(toIso(date));
              }
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
