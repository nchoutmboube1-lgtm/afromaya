import { useState, type FormEvent } from 'react'
import { api, ApiError } from '../api'
import { useI18n } from '../i18n'
import { LanguagePicker } from '../components/Layout'
import logo from '../assets/logo.webp'
import type { Me } from '../types'

export function LoginPage({ onSignedIn }: { onSignedIn: (u: Me) => void }) {
  const { t, error } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setProblem('')
    try { onSignedIn(await api.login(email, password)) } catch (err) {
      setProblem(err instanceof ApiError && (err.status === 401 || err.status === 422) ? t('login.failed') : error(err))
      setBusy(false)
    }
  }
  const forgot = async () => {
    setSent(false)
    if (!email.trim()) { setProblem(t('login.forgotEmail')); return }
    setBusy(true); setProblem('')
    try { await api.forgotPassword(email.trim()); setSent(true) } catch (err) { setProblem(error(err)) } finally { setBusy(false) }
  }
  return (
    <div className="login">
      <img src={logo} alt="Afroshop Maya Handels-GmbH" width={225} height={300} />
      <form onSubmit={submit}>
        <h1>{t('login.title')}</h1>
        <label className="field">{t('login.email')}<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field">{t('login.password')}<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <button className="btn strong" disabled={busy}>{t('login.submit')}</button>
        {sent ? <p role="status">{t('login.forgotSent')}</p> : <button type="button" className="link" disabled={busy} onClick={forgot}>{t('login.forgot')}</button>}
        <LanguagePicker />
      </form>
    </div>
  )
}
