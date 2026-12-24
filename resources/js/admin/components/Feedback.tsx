import type { ReactNode } from 'react'
import { useI18n } from '../i18n'

interface Loadable<T> { data: T | null; error: unknown; reload: () => void }

/** Shows a skeleton on first load, an error with a way out, or the content. */
export function Loaded<T>({ from, children, lines = 4 }: { from: Loadable<T>; children: (data: T) => ReactNode; lines?: number }) {
  const { t, error } = useI18n()
  if (from.data !== null) return children(from.data)
  if (from.error) {
    return (
      <div className="notice" role="alert">
        <p>{error(from.error)}</p>
        <button className="btn" onClick={from.reload}>{t('common.retry')}</button>
      </div>
    )
  }
  return <div className="skeleton" role="status" aria-label={t('common.loading')}>{Array.from({ length: lines }, (_, i) => <span key={i} />)}</div>
}

export function Pager({ page, last, onChange }: { page: number; last: number; onChange: (p: number) => void }) {
  const { t } = useI18n()
  if (last < 2) return null
  return (
    <div className="pager">
      <button className="btn quiet" disabled={page <= 1} onClick={() => onChange(page - 1)}>{t('common.previous')}</button>
      <span>{t('common.page', { page, last })}</span>
      <button className="btn quiet" disabled={page >= last} onClick={() => onChange(page + 1)}>{t('common.next')}</button>
    </div>
  )
}
