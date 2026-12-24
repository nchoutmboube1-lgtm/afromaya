import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { useLoad } from '../hooks'
import { Loaded, Pager } from '../components/Feedback'

export function WithdrawalsPage() {
  const { t, dateTime } = useI18n()
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page')) || 1
  const list = useLoad(() => api.withdrawals(page), [page])
  return (
    <div className="content">
      <div className="pageHead"><h1>{t('nav.withdrawals')}</h1></div>
      <p className="count">{t('withdrawals.help')}</p>
      <Loaded from={list} lines={6}>
        {({ data, meta }) => data.length === 0 ? <p className="notice">{t('withdrawals.none')}</p> : (
          <>
            <table className="table stack">
              <thead><tr><th scope="col">{t('orders.customer')}</th><th scope="col">{t('withdrawals.order')}</th><th scope="col">{t('withdrawals.date')}</th><th scope="col">{t('withdrawals.comment')}</th></tr></thead>
              <tbody>
                {data.map((w) => (
                  <tr key={w.id}>
                    <th scope="row">{w.name}<small><a href={`mailto:${w.email}`}>{w.email}</a></small></th>
                    {/* The customer types the number, so it can be wrong. */}
                    <td data-l={t('withdrawals.order')}>{w.order_id ? <Link to={`/orders/${w.order_number}`}>{w.order_number}</Link> : <em className="missing">{t('withdrawals.unknown', { n: w.order_number })}</em>}</td>
                    <td data-l={t('withdrawals.date')}>{dateTime(w.created_at)}</td>
                    <td data-l={w.comment ? t('withdrawals.comment') : undefined}>{w.comment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager page={meta.current_page} last={meta.last_page} onChange={(p) => setParams({ page: String(p) })} />
          </>
        )}
      </Loaded>
    </div>
  )
}
