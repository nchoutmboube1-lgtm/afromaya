import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ApiError } from './api'
import { de } from './locales/de'
import { fr } from './locales/fr'
import { en } from './locales/en'
import type { Locale, Localized } from './types'

export type Key = keyof typeof de
const messages: Record<Locale, Record<Key, string>> = { de, fr, en }
const tags: Record<Locale, string> = { de: 'de-DE', fr: 'fr-FR', en: 'en-GB' }
export const locales: Locale[] = ['de', 'fr', 'en']
const STORE = 'afromaya.admin.locale'

function stored(): Locale | null {
  try {
    const v = localStorage.getItem(STORE)
    return locales.includes(v as Locale) ? (v as Locale) : null
  } catch { return null }
}

function build(locale: Locale, setLocale: (l: Locale) => void) {
  const tag = tags[locale]
  const t = (key: Key, values: Record<string, string | number> = {}) =>
    messages[locale][key].replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''))
  return {
    locale, setLocale, t,
    /** German is the main language, so it stands in for a missing translation. */
    text: (value: Localized) => value[locale] || value.de || value.fr || value.en,
    money: (cents: number, whole = false) =>
      new Intl.NumberFormat(tag, { style: 'currency', currency: 'EUR', maximumFractionDigits: whole ? 0 : 2, minimumFractionDigits: whole ? 0 : 2 }).format(cents / 100),
    percent: (ratio: number) => new Intl.NumberFormat(tag, { style: 'percent' }).format(ratio),
    dateTime: (iso: string) => new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }).format(new Date(iso)),
    time: (iso: string) => new Intl.DateTimeFormat(tag, { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }).format(new Date(iso)),
    weekday: (index: number) => new Intl.DateTimeFormat(tag, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + index))),
    error: (e: unknown) => e instanceof ApiError
      ? (Object.values(e.fields)[0]?.[0] ?? (e.status === 403 ? t('error.forbidden') : e.status === 404 ? t('error.missing') : e.message && e.status < 500 ? e.message : t('error.server')))
      : t('error.network'),
  }
}

export type I18n = ReturnType<typeof build>
const Context = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, set] = useState<Locale>(() => stored() ?? 'de')
  useEffect(() => { document.documentElement.lang = locale }, [locale])
  const value = useMemo(() => build(locale, (l) => {
    try { localStorage.setItem(STORE, l) } catch { /* the choice then lasts for this visit only */ }
    set(l)
  }), [locale])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useI18n() {
  const value = useContext(Context)
  if (!value) throw new Error('useI18n needs I18nProvider')
  return value
}
export const hasStoredLocale = () => stored() !== null
