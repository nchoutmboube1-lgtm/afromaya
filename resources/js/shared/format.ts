import type { Locale } from './api';

const LANGUAGE_TAGS: Record<Locale, string> = { de: 'de-DE', fr: 'fr-FR', en: 'en-GB' };

export function formatCents(cents: number, locale: Locale): string {
    return new Intl.NumberFormat(LANGUAGE_TAGS[locale], { style: 'currency', currency: 'EUR' }).format(cents / 100);
}

/** Dates arrive in UTC and are always shown in the shop's time zone. */
export function formatDateTime(iso: string, locale: Locale, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' }): string {
    return new Intl.DateTimeFormat(LANGUAGE_TAGS[locale], { timeZone: 'Europe/Berlin', ...options }).format(new Date(iso));
}
