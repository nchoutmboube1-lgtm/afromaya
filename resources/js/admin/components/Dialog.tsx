import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useI18n } from '../i18n'

/** The native dialog traps focus, closes with Escape and gives focus back. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <h2 id={id}>{title}</h2>
      {children}
    </dialog>
  )
}

export function Confirm({ title, text, action, busy, onConfirm, onClose }: {
  title: string; text: string; action: string; busy?: boolean; onConfirm: () => void; onClose: () => void
}) {
  const { t } = useI18n()
  return (
    <Dialog title={title} onClose={onClose}>
      <p>{text}</p>
      <div className="actions">
        <button className="btn quiet" onClick={onClose} autoFocus>{t('common.keep')}</button>
        <button className="btn danger" onClick={onConfirm} disabled={busy}>{action}</button>
      </div>
    </Dialog>
  )
}
