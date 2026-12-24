import { useState } from 'react'
import { api } from '../api'
import { useI18n, type Key } from '../i18n'
import { useToast } from './Toast'
import type { OrderRow, OrderStatus, Role } from '../types'

const icons: Record<OrderStatus, string> = {
  pending_payment: 'M10 5v5h4', received: 'M10 9.990v.02', preparing: 'M7 10h6', prepared: 'M6.500 10l2.500 2.500 4.500-5',
  ready: 'M6.500 10l2.500 2.500 4.500-5', handed_over: 'M6 10h7M10.500 7l3 3-3 3', on_the_way: 'M6 10h7M10.500 7l3 3-3 3',
  delivered: 'M6.500 10l2.500 2.500 4.500-5', collected: 'M6.500 10l2.500 2.500 4.500-5',
  delivery_failed: 'M7.500 7.500l5 5M12.500 7.500l-5 5', cancelled: 'M7.500 7.500l5 5M12.500 7.500l-5 5',
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useI18n()
  return (
    <span className={`status ${status}`}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.500" /><path d={icons[status]} /></svg>
      {t(`status.${status}`)}
    </span>
  )
}

export function Flags({ flags }: { flags: string[] }) {
  const { t } = useI18n()
  return <>{flags.map((f) => <span key={f} className={`flag ${f}`}>{t(`flag.${f}` as Key)}</span>)}</>
}

export const proofLabel = (type: string | null): Key => (type === 'picture' || type === 'signature' ? `proof.${type}` : 'proof.other')

type Step = { to: OrderStatus | 'book'; label: Key }

/** The one step that usually comes next. The courier's own reports move the rest. */
export function nextStep(order: Pick<OrderRow, 'status' | 'carrier' | 'booked'>, role: Role): Step | null {
  const pickup = order.carrier === 'pickup'
  switch (order.status) {
    case 'received': return { to: 'preparing', label: 'move.preparing' }
    case 'preparing': return pickup ? { to: 'ready', label: 'move.ready' } : { to: 'prepared', label: 'move.prepared' }
    case 'prepared': return order.booked === false ? { to: 'book', label: 'move.book' } : { to: 'handed_over', label: 'move.handed_over' }
    case 'ready': return { to: 'collected', label: 'move.collected' }
    case 'delivery_failed': return { to: 'prepared', label: 'move.retry' }
    case 'handed_over':
    case 'on_the_way': return role === 'preparer' ? null : { to: 'delivered', label: 'move.delivered' }
    default: return null
  }
}

export function NextStepButton({ order, role, onMoved, className = 'btn quiet' }: {
  order: OrderRow & { next_statuses?: OrderStatus[] }; role: Role; onMoved: (to: Step['to']) => void; className?: string
}) {
  const { t, error } = useI18n()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const step = nextStep(order, role)
  if (!step || (step.to !== 'book' && order.next_statuses && !order.next_statuses.includes(step.to))) return null
  const go = async () => {
    setBusy(true)
    try {
      if (step.to === 'book') await api.bookDelivery(order.number)
      else await api.moveOrder(order.number, step.to)
      toast(`${t('order.title', { n: order.number })}: ${t(step.to === 'book' ? 'move.booked' : `status.${step.to}`)}`)
      onMoved(step.to)
    } catch (e) { toast(error(e), 'problem') } finally { setBusy(false) }
  }
  return <button className={className} onClick={go} disabled={busy}>{t(step.label)}<span className="sr"> ({order.number})</span></button>
}
