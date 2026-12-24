import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect, useRef } from 'react'
import { useI18n, locales, type Key } from '../i18n'
import { useSession } from '../session'
import { useToast } from './Toast'
import { areasFor } from '../permissions'
import logo from '../assets/logo.webp'
import type { Locale } from '../types'

export function LanguagePicker() {
  const { t, locale, setLocale } = useI18n()
  return (
    <label className="language">
      <span>{t('nav.language')}</span>
      <select value={locale} onChange={(e) => setLocale(e.target.value as Locale)}>
        {locales.map((l) => <option key={l} value={l}>{{ de: 'Deutsch', fr: 'Français', en: 'English' }[l]}</option>)}
      </select>
    </label>
  )
}

export function Layout() {
  const { t, error } = useI18n()
  const { user, signOut } = useSession()
  const toast = useToast()
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className="shell">
      <aside className="side">
        <img className="logo" src={logo} alt="Afroshop Maya Handels-GmbH" width={150} height={200} />
        <nav aria-label={t('nav.label')}>
          {areasFor(user.role).map((area) => <NavLink key={area} to={`/${area}`}>{t(`nav.${area}` as Key)}</NavLink>)}
        </nav>
        <div className="who">
          <p><strong>{user.name}</strong><br />{t(`role.${user.role}`)}</p>
          <LanguagePicker />
          <button className="btn onDark" onClick={() => signOut().catch((e) => toast(error(e), 'problem'))}>{t('nav.signOut')}</button>
        </div>
      </aside>
      <main ref={main} tabIndex={-1}><Outlet /></main>
    </div>
  )
}
