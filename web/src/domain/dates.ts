/**
 * Pure local date/time formatting helpers.
 * Plan dates are local `yyyy-MM-dd` and times are `HH:mm`.
 * Never build them with `toISOString()`.
 */

export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatLocalTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/** Convert internal `yyyy-MM-dd` to user-facing `dd-MM-yyyy`. */
export function formatDisplayDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

/** Convert internal `HH:mm` (or `HH:mm:ss`) to 12-hour `h:mm AM/PM`. */
export function formatDisplayTime(timeStr: string): string {
  const parts = timeStr.split(':');
  if (parts.length < 2) return timeStr;
  const hours24 = Number(parts[0]);
  const minutes = parts[1].slice(0, 2);
  if (!Number.isFinite(hours24)) return timeStr;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${minutes} ${period}`;
}
