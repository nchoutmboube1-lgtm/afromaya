import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useI18n, type I18n } from '../i18n'
import { useLoad, usePolling } from '../hooks'
import { useToast } from '../components/Toast'
import { Loaded } from '../components/Feedback'
import { Vase } from '../components/Vase'
import { proofLabel } from '../components/orders'
import type { Period, ProductIssue, SalesStats, SlotSummary } from '../types'

const periods: Period[] = ['day', 'week', 'month']
const goalStep: Record<Period, number> = { day: 50_00, week: 100_00, month: 500_00 }

/** Keys from the API: hour ("9"), ISO weekday ("1" to "7") or first and last day ("1-7"). */
function bucketLabel(period: Period, key: string, i18n: I18n) {
  if (period === 'week') return i18n.weekday(Number(key) - 1)
  if (period === 'day') return i18n.locale === 'fr' ? `${key} h` : i18n.locale === 'de' ? `${key} Uhr` : `${key}:00`
  return key.replace('-', '–')
}

export function SalesPage() {
  const i18n = useI18n()
  const { t } = i18n
  const [period, setPeriod] = useState<Period>('week')
  const sales = useLoad(() => api.sales(period).then((stats) => ({ period, stats })), [period])
  const deliveries = useLoad(api.deliveries, [])
  const issues = useLoad(api.productIssues, [])
  usePolling(deliveries.reload)

  return (
    <>
      <section className="hero">
        <Loaded from={sales} lines={6}>
          {({ period: shown, stats }) => (
            <Hero period={shown} stats={stats} onPeriod={setPeriod} onGoal={(goal_cents) => sales.setData((d) => ({ ...d, stats: { ...d.stats, goal_cents } }))} />
          )}
        </Loaded>
      </section>
      <div className="content twoCols">
        <section>
          <h2>{t('sales.byCategory')}</h2>
          <Loaded from={sales}>{({ stats }) => <Categories stats={stats} />}</Loaded>
          <h2 className="spaced">{t('fix.title')}</h2>
          <Loaded from={issues}>
            {(counts) => (
              <ul className="issues">
                {(Object.keys(counts) as ProductIssue[]).filter((k) => counts[k] > 0).map((k) => (
                  <li key={k}><Link to={`/products?issue=${k}`}><strong>{counts[k]}</strong> {t(`fix.${k}`)}</Link></li>
                ))}
              </ul>
            )}
          </Loaded>
        </section>
        <section>
          <h2>{t('deliveries.title')}</h2>
          <Loaded from={deliveries}>
            {(d) => (
              <>
                <div className="slots">
                  <Slot title={t('deliveries.morning')} s={d.morning} />
                  <Slot title={t('deliveries.evening')} s={d.evening} />
                </div>
                <h3>{t('deliveries.proofs')}</h3>
                {d.proofs.length === 0 && <p>{t('deliveries.noProofs')}</p>}
                <ul className="proofs">
                  {d.proofs.map((p) => (
                    <li key={p.number}><Link to={`/orders/${p.number}`}>{p.customer_name}</Link><span>{i18n.time(p.at)}, <a href={p.url} target="_blank" rel="noreferrer">{t(proofLabel(p.type))}</a></span></li>
                  ))}
                </ul>
              </>
            )}
          </Loaded>
        </section>
      </div>
    </>
  )
}

/** The shop is closed at night, so those hours show only if something sold. */
const openHours = (buckets: SalesStats['buckets']) => buckets.filter((b) => (Number(b.key) >= 8 && Number(b.key) <= 21) || b.current_cents > 0 || b.previous_cents > 0)

function Hero({ period, stats: all, onPeriod, onGoal }: { period: Period; stats: SalesStats; onPeriod: (p: Period) => void; onGoal: (cents: number | null) => void }) {
  const i18n = useI18n()
  const { t, money, percent, error } = i18n
  const toast = useToast()
  const [picked, setPicked] = useState<number | null>(null)
  const stats = period === 'day' ? { ...all, buckets: openHours(all.buckets) } : all
  const total = stats.buckets.reduce((sum, b) => sum + b.current_cents, 0)
  const max = Math.max(1, ...stats.buckets.flatMap((b) => [b.current_cents, b.previous_cents]))
  const best = stats.buckets.reduce((top, b, i) => (b.current_cents > stats.buckets[top].current_cents ? i : top), 0)
  const index = picked !== null && picked < stats.buckets.length ? picked : best
  const bucket = stats.buckets[index]
  const ratio = stats.goal_cents ? total / stats.goal_cents : 0
  const describe = (b: SalesStats['buckets'][number]) =>
    t('sales.compare', { label: bucketLabel(period, b.key, i18n), current: money(b.current_cents), previous: money(b.previous_cents) })

  const changeGoal = async (delta: number) => {
    const before = stats.goal_cents
    const goal = Math.max(goalStep[period], (before ?? 0) + delta)
    onGoal(goal)
    try { await api.setGoal(period, goal) } catch (e) { onGoal(before); toast(error(e), 'problem') }
  }

  return (
    <>
      <div className="heroHead">
        <h1>{t(`sales.headline.${period}`, { amount: money(total, true) })}</h1>
        <div className="segments" role="group" aria-label={t('period.label')}>
          {periods.map((p) => <button key={p} aria-pressed={p === period} onClick={() => { setPicked(null); onPeriod(p) }}>{t(`period.${p}`)}</button>)}
        </div>
      </div>
      <div className="heroBody">
        <div className="goal">
          <Vase ratio={ratio} label={t('sales.vase')} />
          <div className="goalRow">
            <button className="round" onClick={() => changeGoal(-goalStep[period])} aria-label={t('sales.goalLess')}>−</button>
            <p>{stats.goal_cents ? <><strong>{t('sales.goal', { percent: percent(ratio) })}</strong><br />{t('sales.goalSet', { amount: money(stats.goal_cents, true) })}</> : t('sales.goalNone')}</p>
            <button className="round" onClick={() => changeGoal(goalStep[period])} aria-label={t('sales.goalMore')}>+</button>
          </div>
        </div>
        <div className="chart">
          <div className="chartHead">
            <p aria-live="polite">{bucket && describe(bucket)}</p>
            <p className="legend"><span className="now">{t(`sales.current.${period}`)}</span><span className="then">{t(`sales.previous.${period}`)}</span></p>
          </div>
          <div className="bars">
            {stats.buckets.map((b, i) => (
              <button key={`${period}${b.key}`} aria-label={describe(b)} className={i === index ? 'on' : ''}
                onMouseEnter={() => setPicked(i)} onFocus={() => setPicked(i)} onClick={() => setPicked(i)}>
                <span className="pair" aria-hidden="true">
                  <i className="then" style={{ height: `${(b.previous_cents / max) * 100}%` }} />
                  <i className="now" style={{ height: `${(b.current_cents / max) * 100}%` }} />
                </span>
                <span className="tick">{period === 'day' ? b.key : bucketLabel(period, b.key, i18n)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}

function Categories({ stats }: { stats: SalesStats }) {
  const { t, text, money } = useI18n()
  const rows = stats.by_category.filter((c) => c.total_cents > 0)
  const max = Math.max(1, ...rows.map((c) => c.total_cents))
  if (!rows.length) return <p>{t('sales.none')}</p>
  return (
    <ul className="hbars">
      {rows.map((c) => (
        <li key={c.name ? text(c.name) : ''}><span>{c.name ? text(c.name) : t('fix.no_category')}</span><i style={{ width: `${(c.total_cents / max) * 100}%` }} /><strong>{money(c.total_cents, true)}</strong></li>
      ))}
    </ul>
  )
}

function Slot({ title, s }: { title: string; s: SlotSummary }) {
  const { t } = useI18n()
  const sent = s.handed_over + s.delivered + s.failed
  return (
    <div className="slot">
      <h3>{title}</h3>
      <p>{t('deliveries.handed', { n: sent })}</p>
      {sent > 0 && (
        <>
          <div className="meter" aria-hidden="true"><i style={{ width: `${(s.delivered / sent) * 100}%` }} /></div>
          <p><strong>{t('deliveries.progress', { done: s.delivered, total: sent })}</strong></p>
        </>
      )}
      {s.failed > 0 && <p className="problem">{t('deliveries.failed', { n: s.failed })}</p>}
      {s.waiting > 0 && <p>{t('deliveries.waiting', { n: s.waiting })}</p>}
    </div>
  )
}
