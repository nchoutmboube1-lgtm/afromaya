import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

type Kind = 'done' | 'problem'
const Context = createContext<(text: string, kind?: Kind) => void>(() => {})
export const useToast = () => useContext(Context)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; text: string; kind: Kind } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const show = useCallback((text: string, kind: Kind = 'done') => {
    clearTimeout(timer.current)
    setToast({ id: Date.now(), text, kind })
    timer.current = setTimeout(() => setToast(null), kind === 'done' ? 4000 : 8000)
  }, [])
  return (
    <Context.Provider value={show}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toast && <p key={toast.id} className={`toast ${toast.kind}`}>{toast.text}</p>}
      </div>
    </Context.Provider>
  )
}
