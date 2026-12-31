/** Reads a typed number, with a comma or a dot for decimals; null when it is not one. */
export function parseNumber(value: string): number | null {
  const n = Number(value.trim().replace(',', '.'));
  return value.trim() && Number.isFinite(n) ? n : null;
}

/** Message for a number field, or '' when the value can be saved. */
export function numberError(
  value: string,
  { min, max, whole = false }: { min: number; max?: number; whole?: boolean },
): string {
  const n = parseNumber(value);
  if (n === null) return 'Nhập một số.';
  if (whole && !Number.isInteger(n)) return 'Nhập số nguyên, không có phần lẻ.';
  if (max !== undefined && (n < min || n > max)) {
    return `Nhập số từ ${min} đến ${max}.`;
  }
  return n < min ? `Nhập số từ ${min} trở lên.` : '';
}
