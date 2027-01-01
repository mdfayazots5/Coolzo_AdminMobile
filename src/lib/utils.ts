import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Every date in the app is shown day first: "13 Jan 2027", "30 Dec 2026, 3:23 pm". No seconds.
const formatWith = (value: Date | string | null | undefined, options: Intl.DateTimeFormatOptions): string => {
  if (!value) return '--';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : new Intl.DateTimeFormat('en-IN', options).format(d);
};

const DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
const TIME: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', hour12: true };

export const formatDate = (value?: Date | string | null) => formatWith(value, DATE);
export const formatDateTime = (value?: Date | string | null) => formatWith(value, { ...DATE, ...TIME });
export const formatTime = (value?: Date | string | null) => formatWith(value, TIME);

// A long zone list shows the first two names and a count.
export const zoneSummary = (zones: string[]) =>
  zones.length > 2 ? `${zones.slice(0, 2).join(', ')} +${zones.length - 2} more` : zones.join(', ');

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function truncateText(text: string, length: number): string {
  if (text.length <= length) return text;
  return text.slice(0, length) + '...';
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}
