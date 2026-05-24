// ── QR token client-side refresh hook ─────────────────────────────────────────
import { useEffect, useState } from 'react';

const QR_WINDOW_SECONDS = 15;

/**
 * Returns a countdown (1–15) that resets every 15 seconds.
 * Use to poll a new QR token from the API before the window closes.
 *
 * @example
 * const secondsLeft = useQRCountdown();
 * // when secondsLeft <= 2, fetch a fresh QR token
 */
export function useQRCountdown(): number {
  const [secondsLeft, setSecondsLeft] = useState<number>(
    QR_WINDOW_SECONDS - (Math.floor(Date.now() / 1000) % QR_WINDOW_SECONDS),
  );

  useEffect(() => {
    const tick = () => {
      const remaining = QR_WINDOW_SECONDS - (Math.floor(Date.now() / 1000) % QR_WINDOW_SECONDS);
      setSecondsLeft(remaining);
    };
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return secondsLeft;
}

// ── Currency formatting ────────────────────────────────────────────────────────
export function formatCurrency(
  amount: number,
  currency: string = 'INR',
  locale: string = 'en-IN',
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

// ── Date utilities ─────────────────────────────────────────────────────────────
export function formatDate(dateStr: string, locale: string = 'en-IN'): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(dateStr));
}

export function daysUntil(dateStr: string): number {
  const target = new Date(dateStr);
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function isExpired(dateStr: string): boolean {
  return new Date(dateStr) < new Date();
}

// ── Pagination ─────────────────────────────────────────────────────────────────
export function buildPaginationParams(page: number, pageSize: number = 20): URLSearchParams {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('page_size', String(pageSize));
  return params;
}

// ── String utilities ───────────────────────────────────────────────────────────
export function initials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase();
}

export function truncate(str: string, maxLength: number): string {
  return str.length > maxLength ? `${str.slice(0, maxLength)}…` : str;
}

// ── Phone formatting ───────────────────────────────────────────────────────────
export function formatIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  return phone;
}

export * from './constants';
