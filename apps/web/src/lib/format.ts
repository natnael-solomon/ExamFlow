import type { QuestionType } from '@exam/contracts';

export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return ' - ';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return ' - ';
  }
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return ' - ';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return ' - ';
  }
  return date.toLocaleDateString(undefined, { dateStyle: 'medium' });
}

export function formatTime(value: string | null | undefined): string {
  if (!value) {
    return ' - ';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return ' - ';
  }
  return date.toLocaleTimeString(undefined, { timeStyle: 'short' });
}

/** Human relative time such as "in 3 hours", "in 2 days" or "5 minutes ago". */
export function formatRelative(value: string | null | undefined, nowMs: number = Date.now()): string {
  if (!value) {
    return ' - ';
  }
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) {
    return ' - ';
  }
  const diffSeconds = (time - nowMs) / 1000;
  const abs = Math.abs(diffSeconds);
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  if (abs < 45) {
    return 'just now';
  }
  if (abs < 3600) {
    return formatter.format(Math.round(diffSeconds / 60), 'minute');
  }
  if (abs < 86_400) {
    return formatter.format(Math.round(diffSeconds / 3600), 'hour');
  }
  if (abs < 604_800) {
    return formatter.format(Math.round(diffSeconds / 86_400), 'day');
  }
  return formatDate(value);
}

/** Formats a duration in seconds as mm:ss (or h:mm:ss when an hour or more remains). */
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Trims trailing float noise (e.g. 7.50 -> "7.5", 8 -> "8"). */
export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return ' - ';
  }
  return String(Number(value.toFixed(digits)));
}

/** Converts an ISO timestamp to the `datetime-local` input format in the browser's timezone. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}`;
}

/** Converts a `datetime-local` input value to an ISO-8601 UTC string (or null when empty/invalid). */
export function fromLocalInput(value: string): string | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function localInputFromDate(date: Date): string {
  return toLocalInput(date.toISOString());
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return ' - ';
  }
  return `${Number(value.toFixed(digits))}%`;
}

export function questionTypeLabel(type: QuestionType): string {
  switch (type) {
    case 'MCQ_SINGLE':
      return 'Single answer';
    case 'MCQ_MULTI':
      return 'Multiple answers';
    case 'TRUE_FALSE':
      return 'True / False';
    case 'NUMERIC':
      return 'Numeric';
    default:
      return type;
  }
}

/** Formats an ISO date/time for compact meta rows; returns 'Open anytime' for a null window start. */
export function formatWindow(windowStart: string | null, windowEnd: string): string {
  return windowStart
    ? `${formatDateTime(windowStart)} → ${formatDateTime(windowEnd)}`
    : `Until ${formatDateTime(windowEnd)}`;
}

/** Reads a positive numeric query param (e.g. `?new=1`). */
export function greetingFor(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 18) {
    return 'Good afternoon';
  }
  return 'Good evening';
}
