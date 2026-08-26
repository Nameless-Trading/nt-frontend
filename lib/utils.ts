import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// The backend serializes timestamps like "2026-08-20 00:00:00.000000-04:00":
// a space separator (not "T") and 6-digit microseconds. V8/Chrome tolerate this,
// but Safari/iOS (and other stricter engines) return Invalid Date, which then
// renders as "Invalid Date" in the chart axis/tooltip. Normalize to valid
// ISO 8601 (T separator, millisecond precision) before parsing.
export function parseTimestamp(ts: string): Date {
  const iso = ts.replace(" ", "T").replace(/(\.\d{3})\d+/, "$1")
  return new Date(iso)
}
