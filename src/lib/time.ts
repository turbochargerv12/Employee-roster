// Pure date/time helpers shared by the server and the browser.
// Dates are "YYYY-MM-DD" strings and times are "HH:MM" strings, both in the business's local time.

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const DAY_MS = 86_400_000;

/** Days since 1970-01-01 for a "YYYY-MM-DD" string (timezone-independent). */
export function dayNumber(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
}

export function fromDayNumber(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return fromDayNumber(dayNumber(date) + days);
}

/** Monday of the week containing `date`. */
export function mondayOf(date: string): string {
  const n = dayNumber(date);
  const weekday = (new Date(n * DAY_MS).getUTCDay() + 6) % 7; // Mon=0 … Sun=6
  return fromDayNumber(n - weekday);
}

export function isMonday(date: string): boolean {
  return DATE_RE.test(date) && mondayOf(date) === date;
}

export function weekDates(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Today's date in the browser's/server's local timezone. */
export function today(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export interface ShiftTimes {
  date: string;
  start: string;
  end: string;
}

/** Absolute [start, end) in minutes. A shift whose end is at or before its start runs past midnight. */
export function shiftInterval(s: ShiftTimes): [number, number] {
  const base = dayNumber(s.date) * 1440;
  const start = base + toMinutes(s.start);
  let end = base + toMinutes(s.end);
  if (end <= start) end += 1440;
  return [start, end];
}

export function shiftHours(s: ShiftTimes): number {
  const [a, b] = shiftInterval(s);
  return (b - a) / 60;
}

export function shiftsOverlap(a: ShiftTimes, b: ShiftTimes): boolean {
  const [a1, a2] = shiftInterval(a);
  const [b1, b2] = shiftInterval(b);
  return a1 < b2 && b1 < a2;
}

export function formatHours(h: number): string {
  return `${Math.round(h * 100) / 100}h`;
}
