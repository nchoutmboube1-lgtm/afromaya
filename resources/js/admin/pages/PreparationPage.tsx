import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { useLoad, usePolling } from '../hooks'
import { useSession } from '../session'
import { useToast } from '../components/Toast'
import { Loaded } from '../components/Feedback'
import { Flags, NextStepButton, StatusBadge } from '../components/orders'
import type { OrderRow } from '../types'

async function everyOrder(status: string) {
  const first = await api.orders({ status })
  const rest = await Promise.all(Array.from({ length: first.meta.last_page - 1 }, (_, i) => api.orders({ status, page: i + 2 })))
  return [first, ...rest].flatMap((p) => p.data)
}

export function PreparationPage() {
  const { t, error } = useI18n()
  const { user } = useSession()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const load = useLoad(async () => {
    const [received, preparing, failed, prepared, ready, handed, way] = await Promise.all(
      ['received', 'preparing', 'delivery_failed', 'prepared', 'ready', 'handed_over', 'on_the_way'].map(everyOrder))
    return { todo: [...preparing, ...received, ...failed], ready: [...prepared, ...ready], gone: [...handed, ...way] }
  }, [])
  const { reload } = load
  usePolling(reload)

  const forAll = useCallback(async (orders: OrderRow[], act: (number: string) => Promise<unknown>, message: 'deliveries.handed' | 'prep.bookedCount') => {
    setBusy(true)
    let done = 0
    let failure: unknown = null
    // One at a time, so that a courier or the database never gets a burst of requests.
    for (const order of orders) {
      try { await act(order.number); done++ } catch (e) { failure ??= e }
    }
    if (failure) toast(`${t(message, { n: done })}. ${error(failure)}`, 'problem')
    else toast(t(message, { n: done }))
    setBusy(false)
    reload()
  }, [error, reload, t, toast])

  return (
    <div className="content">
      <Loaded from={load} lines={8}>
        {({ todo, ready, gone }) => {
          const forCourier = ready.filter((o) => o.status === 'prepared')
          const toBook = forCourier.filter((o) => o.booked === false)
          const toHand = forCourier.filter((o) => o.booked !== false)
          return (
            <>
              <div className="pageHead"><h1>{todo.length === 0 ? t('prep.done') : todo.length === 1 ? t('prep.headline.one') : t('prep.headline', { n: todo.length })}</h1></div>
              <div className="lanes">
                <Lane name="todo" title={t('prep.todo')} orders={todo} empty={t('prep.noneTodo')} role={user.role} reload={reload} />
                <Lane name="ready" title={t('prep.ready')} orders={ready} empty={t('prep.noneReady')} role={user.role} reload={reload}
                  action={<>
                    {toBook.length > 1 && <button className="btn strong" disabled={busy} onClick={() => forAll(toBook, api.bookDelivery, 'prep.bookedCount')}>{t('prep.bookAll')} ({toBook.length})</button>}
                    {toHand.length > 1 && <button className="btn strong" disabled={busy} onClick={() => forAll(toHand, (n) => api.moveOrder(n, 'handed_over'), 'deliveries.handed')}>{t('prep.handAll')} ({toHand.length})</button>}
                  </>} />
                <Lane name="gone" title={t('prep.gone')} orders={gone} empty={t('prep.noneGone')} role={user.role} reload={reload} />
              </div>
            </>
          )
        }}
      </Loaded>
    </div>
  )
}

function Lane({ name, title, orders, empty, role, reload, action }: {
  name: string; title: string; orders: OrderRow[]; empty: string; role: Parameters<typeof NextStepButton>[0]['role']; reload: () => void; action?: React.ReactNode
}) {
  const { t } = useI18n()
  return (
    <section className={`lane ${name}`}>
      <h2>{title} <span>{orders.length}</span></h2>
      {action}
      {orders.length === 0 && <p>{empty}</p>}
      <ul>
        {orders.map((o) => (
          <li key={o.number} className="parcel">
            <div className="row"><Link to={`/preparation/${o.number}`}>{o.customer_name}</Link><span>{t('orders.number', { n: o.number })}</span></div>
            <p>{[t('orders.items', { n: o.items_count }), o.district, t(`carrier.${o.carrier}`), o.pickup_slot && t(`deliveries.${o.pickup_slot}`)].filter(Boolean).join(', ')}</p>
            <Flags flags={o.flags} />
            <StatusBadge status={o.status} />
            <NextStepButton order={o} role={role} onMoved={reload} className="btn" />
          </li>
        ))}
      </ul>
    </section>
  )
}
