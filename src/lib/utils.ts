import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Builds an official WhatsApp click-to-chat URL (https://wa.me/...).
 * Normalizes Libyan phone numbers (e.g., 091..., +21891..., 0021891...) to 218XXXXXXXXX.
 */
export function buildWhatsAppUrl(phone: string, message?: string): string {
  let digits = phone.replace(/[^\d]/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 10) {
    digits = `218${digits.slice(1)}`;
  }
  const base = `https://wa.me/${digits}`;
  if (!message || message.trim().length === 0) {
    return base;
  }
  return `${base}?text=${encodeURIComponent(message.trim())}`;
}

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
] as const;

/**
 * Formats an ISO date string into clear formal Libyan Arabic with Western/tabular numerals
 * (e.g., "14 ديسمبر 2026") so dates align cleanly with IBM Plex Mono tabular-nums.
 */
export function formatArabicDate(iso: string | Date | null | undefined): string {
  if (!iso) return '—';
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '—';
  const day = date.getDate();
  const month = ARABIC_MONTHS[date.getMonth()] ?? '';
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * Extracts a clean 1-2 character Arabic initial monogram from an academic name,
 * stripping common academic prefixes (أ.د., د., أ., م.).
 */
export function getArabicMonogram(fullName: string): string {
  const cleaned = fullName
    .replace(/^(أ\.د\.|د\.|أ\.|م\.)\s*/u, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? 'م';
  return first;
}
