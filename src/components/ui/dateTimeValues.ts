import { format } from "date-fns";

// Value helpers shared by the date and time pickers and by screens that show their values.
// Dates are "YYYY-MM-DD" strings and times are 24-hour "HH:mm" strings, the same as native
// <input type="date"> / <input type="time"> values, so form state and API payloads are unchanged.

// ---- Dates ----
// Read as local dates, so a date never shifts by a day because of the time zone.

const DATE_VALUE = /^(\d{4})-(\d{2})-(\d{2})/;

export function parseDateValue(value?: string | null): Date | undefined {
  const match = value ? DATE_VALUE.exec(value) : null;
  if (!match) return undefined;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export const toDateValue = (date: Date) => format(date, "yyyy-MM-dd");

/** "2026-12-25" -> "25 Dec 2026" */
export const formatDateValue = (value?: string | null) => {
  const date = parseDateValue(value);
  return date ? format(date, "dd MMM yyyy") : "";
};

// ---- Times ----

export type Period = "AM" | "PM";
export type TimeParts = { hour: number; minute: number; period: Period };

const TIME_VALUE = /^(\d{1,2}):(\d{2})/;
export const HOURS = Array.from({ length: 12 }, (_, index) => index + 1);
export const pad = (value: number) => String(value).padStart(2, "0");

export function parseTimeValue(value?: string | null): TimeParts | null {
  const match = value ? TIME_VALUE.exec(value) : null;
  if (!match) return null;
  const hours24 = Number(match[1]);
  const minute = Number(match[2]);
  if (hours24 > 23 || minute > 59) return null;
  return { hour: hours24 % 12 || 12, minute, period: hours24 >= 12 ? "PM" : "AM" };
}

export function toTimeValue({ hour, minute, period }: TimeParts) {
  const hours24 = (hour % 12) + (period === "PM" ? 12 : 0);
  return `${pad(hours24)}:${pad(minute)}`;
}

/** "14:05" -> "02:05 PM" */
export const formatTimeValue = (value?: string | null) => {
  const parts = parseTimeValue(value);
  return parts ? `${pad(parts.hour)}:${pad(parts.minute)} ${parts.period}` : "";
};
