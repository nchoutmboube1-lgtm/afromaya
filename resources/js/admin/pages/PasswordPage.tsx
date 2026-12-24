import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { useI18n } from '../i18n'
import { LanguagePicker } from '../components/Layout'
import logo from '../assets/logo.webp'

export function PasswordPage() {
  const { t, error } = useI18n()
  const [link] = useState(() => new URLSearchParams(window.location.search))
  const token = link.get('token')
  const email = link.get('email')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [problem, setProblem] = useState('')
  const [state, setState] = useState<'edit' | 'busy' | 'done'>('edit')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (password.length < 10) return setProblem(t('password.rule'))
    if (password !== repeat) return setProblem(t('password.differs'))
    setState('busy'); setProblem('')
    try {
      await api.resetPassword({ token: token!, email: email!, password, password_confirmation: repeat })
      setState('done')
    } catch (err) { setProblem(error(err)); setState('edit') }
  }
  return (
    <div className="login">
      <img src={logo} alt="Afroshop Maya Handels-GmbH" width={225} height={300} />
      <form onSubmit={submit} noValidate>
        <h1>{t('password.title')}</h1>
        {!token || !email ? <p role="alert">{t('password.badLink')}</p> : state === 'done' ? (
          <>
            <p role="status">{t('password.saved')}</p>
            <a className="btn strong spaced" href="/admin">{t('login.submit')}</a>
          </>
        ) : (
          <>
            <input type="hidden" autoComplete="username" value={email} readOnly />
            <label className="field">{t('password.new')}<input type="password" autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.target.value); setProblem('') }} /><span className="hint">{t('password.rule')}</span></label>
            <label className="field">{t('password.repeat')}<input type="password" autoComplete="new-password" value={repeat} onChange={(e) => { setRepeat(e.target.value); setProblem('') }} /></label>
            {problem && <p className="problem" role="alert">{problem}</p>}
            <button className="btn strong" disabled={state === 'busy'}>{t('password.save')}</button>
          </>
        )}
        <LanguagePicker />
      </form>
    </div>
  )
}
