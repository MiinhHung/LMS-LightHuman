const DAY_MS = 86_400_000;

function startOfDay(date: Date): number {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

/** Whole calendar days from today; negative once the date has passed. */
export function daysFromToday(value: string | Date): number {
  return Math.round(
    (startOfDay(new Date(value)) - startOfDay(new Date())) / DAY_MS,
  );
}

/**
 * The same day of another month, or its last day when that month is shorter. `setMonth`
 * rolls over instead: a month after 31 January lands in March.
 */
export function addMonths(date: Date, months: number): Date {
  const year = date.getFullYear();
  const month = date.getMonth() + months;
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(date.getDate(), lastDay));
}

export function formatDate(value: string | Date): string {
  return new Date(value).toLocaleDateString('vi-VN');
}

/** ISO date to yyyy-mm-dd in local time, for <input type="date">. */
export function toDateInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** yyyy-mm-dd to the end of that local day, so the day itself still counts; empty to null. */
export function fromDateInput(value: string): string | null {
  return value ? new Date(`${value}T23:59:59`).toISOString() : null;
}

/** "Hạn 15/1/2027", with the days left once the date is close or gone. */
export function deadlineLabel(value: string | Date): string {
  const days = daysFromToday(value);
  if (days < 0) return `Quá hạn ${-days} ngày`;
  if (days === 0) return 'Hạn hôm nay';
  if (days <= 7) return `Hạn ${formatDate(value)}, còn ${days} ngày`;
  return `Hạn ${formatDate(value)}`;
}
