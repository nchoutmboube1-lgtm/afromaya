import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { useLoad } from '../hooks'
import { useSession } from '../session'
import { useToast } from '../components/Toast'
import { Loaded } from '../components/Feedback'
import { Confirm } from '../components/Dialog'
import { Flags, NextStepButton, proofLabel, StatusBadge } from '../components/orders'
import type { OrderDetail } from '../types'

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
  const { t, money, dateTime, error } = useI18n()
  const { user } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const [packed, setPacked] = useState<number[]>([])
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const paid = o.payment_status === 'paid'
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
        <Flags flags={o.flags} />
        <NextStepButton className="btn strong" order={o} role={user.role} onMoved={(to) => (to === 'handed_over' || to === 'collected' ? navigate(back) : reload())} />
      </div>
      <div className="twoCols">
        <section>
          <h2>{t('order.pack')}</h2>
          {packing && <p aria-live="polite">{t('order.packed', { done: packed.length, total: o.items.length })}</p>}
          <ul className="pack">
            {o.items.map((i, n) => (
              <li key={n}>
                <label>
                  {packing && <input type="checkbox" checked={packed.includes(n)} onChange={() => setPacked((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]))} />}
                  <strong className="qty">{i.quantity} ×</strong>
                  {i.image_url && <img src={i.image_url} alt="" width={44} height={44} loading="lazy" />}
                  <span>{i.name}{(i.format || i.sku) && <small>{[i.format, i.sku].filter(Boolean).join(', ')}</small>}</span>
                  {i.storage && i.storage !== 'ambient' && <Flags flags={[i.storage]} />}
                </label>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>{t('order.delivery')}</h2>
          <p><strong>{t(`carrier.${o.carrier}`)}</strong>{o.pickup_slot && <>, {t(`deliveries.${o.pickup_slot}`)}</>}</p>
          {o.collection_at && <p>{t('order.collection', { at: dateTime(o.collection_at) })}</p>}
          {o.delivery?.tracking_number && <p>{t('order.booked', { n: o.delivery.tracking_number })}</p>}
          {(o.delivery?.label_url || o.delivery?.tracking_url) && (
            <p className="links">
              {o.delivery.label_url && <a href={o.delivery.label_url} target="_blank" rel="noreferrer">{t('order.label')}</a>}
              {o.delivery.tracking_url && <a href={o.delivery.tracking_url} target="_blank" rel="noreferrer">{t('order.track')}</a>}
            </p>
          )}
          <address>
            {o.customer_name}
            {o.address && <><br />{o.address.street}<br />{o.address.postal_code} {o.address.city}</>}
            {o.phone && <><br /><a href={`tel:${o.phone}`}>{o.phone}</a></>}
          </address>
          {o.total_cents !== undefined && <p>{t('orders.amount')}: <strong>{money(o.total_cents)}</strong>{o.payment_status === 'refunded' && ` (${t('order.refunded')})`}</p>}
          {o.note && <><h2 className="spaced">{t('order.note')}</h2><p>{o.note}</p></>}
          {o.delivery_proof && (
            <>
              <h2 className="spaced">{t('deliveries.proofs')}</h2>
              <a href={o.delivery_proof.url} target="_blank" rel="noreferrer"><img className="proof" src={o.delivery_proof.url} alt={t(proofLabel(o.delivery_proof.type))} /></a>
              <p>{[o.delivery_proof.signer_name && t('order.signedBy', { name: o.delivery_proof.signer_name }), o.delivery_proof.age_verified && t('order.ageVerified')].filter(Boolean).join(', ')}</p>
            </>
          )}
          {o.feedback && <><h2 className="spaced">{t('order.feedback')}</h2><p><strong>{t('order.rating', { n: o.feedback.rating })}</strong>{o.feedback.issue && <><br />{o.feedback.issue}</>}{o.feedback.comment && <><br />{o.feedback.comment}</>}</p></>}
          <h2 className="spaced">{t('order.history')}</h2>
          <ol className="history">{o.timeline.map((s) => <li key={s.status + s.at}><span>{t(`status.${s.status}`)}{s.note && <small>{s.note}</small>}</span><time dateTime={s.at}>{dateTime(s.at)}</time></li>)}</ol>
          {o.next_statuses.includes('cancelled') && <button className="btn quiet spaced" onClick={() => setAsking(true)}>{t('order.cancel')}</button>}
        </section>
      </div>
      {asking && <Confirm title={t('order.cancel')} text={paid ? t('order.cancelRefund', { n: o.number, amount: money(o.total_cents ?? 0) }) : t('order.cancelConfirm', { n: o.number })} action={t(paid ? 'order.cancelAndRefund' : 'order.cancel')} busy={busy} onConfirm={cancel} onClose={() => setAsking(false)} />}
    </>
  )
}
