import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { useLoad } from '../hooks'
import { useSession } from '../session'
import { useToast } from '../components/Toast'
import { Loaded } from '../components/Feedback'
import { Confirm } from '../components/Dialog'
import { Flags, NextStepButton, StatusBadge } from '../components/orders'
import type { OrderDetail, OrderStatus } from '../types'

const cancellable: OrderStatus[] = ['pending_payment', 'received', 'preparing', 'prepared', 'ready', 'delivery_failed']

export function OrderPage({ back }: { back: string }) {
  const { number = '' } = useParams()
  const { t } = useI18n()
  const order = useLoad(() => api.order(number), [number])
  return (
    <div className="content">
      <Link className="back" to={back}>{t('order.back')}</Link>
      <Loaded from={order} lines={8}>{(o) => <Order order={o} reload={order.reload} back={back} />}</Loaded>
    </div>
  )
}

function Order({ order: o, reload, back }: { order: OrderDetail; reload: () => void; back: string }) {
  const { t, text, money, dateTime, error } = useI18n()
  const { user } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const [packed, setPacked] = useState<number[]>([])
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const packing = o.status === 'received' || o.status === 'preparing'
  const cancel = async () => {
    setBusy(true)
    try { await api.moveOrder(o.number, 'cancelled'); setAsking(false); reload() } catch (e) { toast(error(e), 'problem') } finally { setBusy(false) }
  }
  return (
    <>
      <div className="pageHead">
        <h1>{t('order.title', { n: o.number })}</h1>
        <StatusBadge status={o.status} />
        <NextStepButton className="btn strong" order={o} role={user.role} onMoved={() => (o.status === 'prepared' ? navigate(back) : reload())} />
      </div>
      <div className="twoCols">
        <section>
          <h2>{t('order.pack')}</h2>
          {packing && <p aria-live="polite">{t('order.packed', { done: packed.length, total: o.items.length })}</p>}
          <ul className="pack">
            {o.items.map((i) => (
              <li key={i.id}>
                <label>
                  {packing && <input type="checkbox" checked={packed.includes(i.id)} onChange={() => setPacked((p) => (p.includes(i.id) ? p.filter((x) => x !== i.id) : [...p, i.id]))} />}
                  <strong className="qty">{i.quantity} ×</strong>
                  <span>{text(i.name)}</span>
                  <Flags flags={[...(i.storage !== 'ambient' ? [i.storage] : []), ...(i.min_age ? ['alcohol'] : [])]} />
                </label>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>{t('order.delivery')}</h2>
          <p><strong>{t(`carrier.${o.carrier}`)}</strong>{o.pickup_slot && <>, {t(`deliveries.${o.pickup_slot}`)}</>}</p>
          <address>
            {o.customer_name}
            {o.address && <><br />{o.address.street}<br />{o.address.postal_code} {o.address.city}</>}
            {o.phone && <><br /><a href={`tel:${o.phone}`}>{o.phone}</a></>}
          </address>
          {o.total_cents !== undefined && <p>{t('orders.amount')}: <strong>{money(o.total_cents)}</strong></p>}
          {o.delivery_proof && <p>{t('order.proof', { text: o.delivery_proof })}</p>}
          <h2 className="spaced">{t('order.history')}</h2>
          <ol className="history">{o.timeline.map((s) => <li key={s.status + s.at}><span>{t(`status.${s.status}`)}</span><time dateTime={s.at}>{dateTime(s.at)}</time></li>)}</ol>
          {user.role !== 'preparer' && cancellable.includes(o.status) && <button className="btn quiet spaced" onClick={() => setAsking(true)}>{t('order.cancel')}</button>}
        </section>
      </div>
      {asking && <Confirm title={t('order.cancel')} text={t('order.cancelConfirm', { n: o.number })} action={t('order.cancel')} busy={busy} onConfirm={cancel} onClose={() => setAsking(false)} />}
    </>
  )
}
