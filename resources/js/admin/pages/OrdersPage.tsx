import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { useDebounced, useLoad, usePolling } from '../hooks'
import { useSession } from '../session'
import { Loaded, Pager } from '../components/Feedback'
import { Flags, NextStepButton, StatusBadge } from '../components/orders'
import type { OrderStatus } from '../types'

const order: OrderStatus[] = ['received', 'preparing', 'prepared', 'ready', 'handed_over', 'on_the_way', 'delivery_failed', 'delivered', 'collected', 'pending_payment', 'cancelled']

export function OrdersPage() {
  const { t, money, dateTime } = useI18n()
  const { user } = useSession()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const page = Number(params.get('page')) || 1
  const [q, setQ] = useState(params.get('q') ?? '')
  const search = useDebounced(q.trim())
  const list = useLoad(() => api.orders({ status, q: search, page }), [status, search, page])
  usePolling(list.reload)
  const show = (next: { status?: string; page?: number }) => {
    const p = new URLSearchParams()
    const s = next.status ?? status
    if (s) p.set('status', s)
    if (next.page && next.page > 1) p.set('page', String(next.page))
    setParams(p)
  }
  const counts = list.data?.meta.status_counts ?? {}
  const all = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0)

  return (
    <div className="content">
      <div className="pageHead">
        <h1>{t('nav.orders')}</h1>
        <label className="inline">{t('orders.search')}<input type="search" value={q} placeholder={t('orders.searchHint')} onChange={(e) => { setQ(e.target.value); if (page > 1) show({}) }} /></label>
      </div>
      <div className="filters" role="group" aria-label={t('orders.filter')}>
        <button aria-pressed={!status} onClick={() => show({ status: '' })}>{t('orders.all')} {all}</button>
        {order.filter((s) => counts[s] || s === status).map((s) => (
          <button key={s} aria-pressed={s === status} onClick={() => show({ status: s })}>{t(`status.${s}`)} {counts[s] ?? 0}</button>
        ))}
      </div>
      <Loaded from={list} lines={8}>
        {({ data, meta }) => data.length === 0 ? (
          <div className="notice">
            <p>{status || search ? t('orders.none') : t('orders.empty')}</p>
            {(status || search) && <button className="btn" onClick={() => { setQ(''); show({ status: '' }) }}>{t('orders.showAll')}</button>}
          </div>
        ) : (
          <>
            <table className="table stack">
              <thead><tr><th scope="col">{t('orders.customer')}</th><th scope="col" className="num">{t('orders.amount')}</th><th scope="col">{t('orders.status')}</th><th scope="col">{t('orders.next')}</th></tr></thead>
              <tbody>
                {data.map((o) => (
                  <tr key={o.number}>
                    <th scope="row">
                      <Link to={`/orders/${o.number}`}>{o.customer_name}</Link>
                      <small>{[t('orders.number', { n: o.number }), o.district, dateTime(o.placed_at)].filter(Boolean).join(', ')}</small>
                      <Flags flags={o.flags} />
                    </th>
                    <td className="num" data-l={t('orders.amount')}>{o.total_cents !== undefined && money(o.total_cents)}</td>
                    <td data-l={t('orders.status')}><StatusBadge status={o.status} /></td>
                    <td><NextStepButton order={o} role={user.role} onMoved={list.reload} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager page={meta.current_page} last={meta.last_page} onChange={(p) => show({ page: p })} />
          </>
        )}
      </Loaded>
    </div>
  )
}
