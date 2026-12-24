import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError, whenSignedOut } from './api'
import { hasStoredLocale, useI18n } from './i18n'
import type { User } from './types'

interface Session { user: User; signOut: () => Promise<void> }
const Context = createContext<Session | null>(null)
export function useSession() {
  const s = useContext(Context)
  if (!s) throw new Error('useSession needs SessionProvider')
  return s
}

export function SessionProvider({ children, login }: { children: ReactNode; login: (done: (u: User) => void) => ReactNode }) {
  const { setLocale, t, error: explain } = useI18n()
  const [user, setUser] = useState<User | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [problem, setProblem] = useState<unknown>(null)

  const enter = useCallback((u: User) => {
    if (!hasStoredLocale()) setLocale(u.locale)
    setUser(u)
  }, [setLocale])

  const check = useCallback(() => {
    setState('loading')
    api.me().then((u) => { enter(u); setState('ready') }).catch((e) => {
      if (e instanceof ApiError && e.status === 401) setState('ready')
      else { setProblem(e); setState('failed') }
    })
    // Runs once at start; a language change must not sign in again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(check, [check])
  useEffect(() => whenSignedOut(() => setUser(null)), [])

  const session = useMemo(() => user && ({
    user,
    signOut: async () => { await api.logout(); setUser(null) },
  }), [user])

  if (state === 'loading') return <p className="boot" role="status">{t('common.loading')}</p>
  if (state === 'failed') return <div className="boot"><p>{explain(problem)}</p><button className="btn" onClick={check}>{t('common.retry')}</button></div>
  if (!session) return login(enter)
  return <Context.Provider value={session}>{children}</Context.Provider>
}
