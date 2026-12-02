export function isSessionFull(
  confirmedCount: number,
  capacity: number,
): boolean {
  return confirmedCount >= capacity;
}
