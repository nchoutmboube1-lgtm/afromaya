import { useCallback, useEffect, useRef, useState } from 'react'

/** Loads data and reloads when a dependency changes. The previous data stays on screen meanwhile. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data: T | null; error: unknown; loading: boolean }>({ data: null, error: null, loading: true })
  const latest = useRef(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    const turn = ++latest.current
    setState((s) => ({ ...s, error: null, loading: true }))
    try {
      const data = await load()
      if (turn === latest.current) setState({ data, error: null, loading: false })
    } catch (error) {
      if (turn === latest.current) setState((s) => ({ ...s, error, loading: false }))
    }
  }, deps)
  useEffect(() => {
    void reload()
    return () => { latest.current++ }
  }, [reload])
  const setData = useCallback((change: (d: T) => T) => setState((s) => (s.data === null ? s : { ...s, data: change(s.data) })), [])
  return { ...state, reload, setData }
}

export function useDebounced<T>(value: T, ms = 300) {
  const [settled, set] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => set(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return settled
}

/** Orders change while the page is open, so refresh when the tab is visible. */
export function usePolling(refresh: () => void, ms = 30_000) {
  useEffect(() => {
    const tick = () => { if (!document.hidden) refresh() }
    const timer = setInterval(tick, ms)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick) }
  }, [refresh, ms])
}
