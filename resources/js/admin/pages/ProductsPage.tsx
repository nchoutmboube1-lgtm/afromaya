import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, type AgeFilter } from '../api'
import { useI18n } from '../i18n'
import { useDebounced, useLoad } from '../hooks'
import { Loaded, Pager } from '../components/Feedback'
import type { ProductIssue } from '../types'

const issues: ProductIssue[] = ['no_price', 'out_of_stock', 'no_category', 'no_weight', 'no_translation']
const ages: AgeFilter[] = ['none', '16', '18']
/** Slug of the drinks category in the imported catalogue. */
const DRINKS = 'boissons'

export function ProductsPage() {
  const { t, text, money } = useI18n()
  const [params, setParams] = useSearchParams()
  const issue = issues.find((i) => i === params.get('issue')) ?? ''
  const category = params.get('category') ?? ''
  const age = ages.find((a) => a === params.get('age')) ?? ''
  const page = Number(params.get('page')) || 1
  const [q, setQ] = useState('')
  const search = useDebounced(q.trim())
  const categories = useLoad(api.categories, [])
  const counts = useLoad(api.productIssues, [])
  const list = useLoad(() => api.products({ q: search, category_id: category, issue, min_age: age, page }), [search, category, issue, age, page])
  const drinks = categories.data?.find((c) => c.slug === DRINKS)?.id
  const unchecked = useLoad(async () => (drinks ? (await api.products({ category_id: String(drinks), min_age: 'none' })).meta.total : 0), [drinks])
  const set = (key: string, value: string) => {
    const p = new URLSearchParams(params)
    if (key !== 'page') p.delete('page')
    if (value) p.set(key, value); else p.delete(key)
    setParams(p)
  }
  const names = new Map(categories.data?.map((c) => [c.id, text(c.name)]))
  const filtered = Boolean(issue || age || category || search)

  return (
    <div className="content">
      <div className="pageHead">
        <h1>{t('nav.products')}</h1>
        <Link className="btn strong" to="/products/new">{t('products.new')}</Link>
      </div>
      <div className="tools">
        <label className="field">{t('products.search')}<input type="search" value={q} placeholder={t('products.searchHint')} onChange={(e) => { setQ(e.target.value); if (page > 1) set('page', '') }} /></label>
        <label className="field">{t('products.category')}
          <select value={category} onChange={(e) => set('category', e.target.value)}>
            <option value="">{t('products.allCategories')}</option>
            {categories.data?.map((c) => <option key={c.id} value={c.id}>{text(c.name)}</option>)}
          </select>
        </label>
        <label className="field">{t('products.issue')}
          <select value={issue} onChange={(e) => set('issue', e.target.value)}>
            <option value="">{t('products.allIssues')}</option>
            {issues.map((i) => <option key={i} value={i}>{t(`fix.${i}`)}{counts.data ? ` (${counts.data[i]})` : ''}</option>)}
          </select>
        </label>
        <label className="field">{t('products.age')}
          <select value={age} onChange={(e) => set('age', e.target.value)}>
            <option value="">{t('products.allAges')}</option>
            {ages.map((a) => <option key={a} value={a}>{a === 'none' ? t('products.ageNone') : t('products.ageFrom', { n: a })}</option>)}
          </select>
        </label>
      </div>
      {Boolean(unchecked.data) && !(category === String(drinks) && age === 'none') && (
        <p><Link to={`/products?category=${drinks}&age=none`}>{t('products.checkDrinks', { n: unchecked.data ?? 0 })}</Link></p>
      )}
      <Loaded from={list} lines={8}>
        {({ data, meta }) => data.length === 0 ? (
          <div className="notice">
            <p>{t('products.none')}</p>
            {filtered && <button className="btn" onClick={() => { setQ(''); setParams({}) }}>{t('orders.showAll')}</button>}
          </div>
        ) : (
          <>
            <p className="count">{t('products.count', { n: meta.total })}</p>
            <table className="table stack">
              <thead><tr><th scope="col">{t('products.name')}</th><th scope="col">{t('products.category')}</th><th scope="col" className="num">{t('products.price')}</th><th scope="col" className="num">{t('products.stock')}</th><th scope="col">{t('products.state')}</th></tr></thead>
              <tbody>
                {data.map((p) => {
                  const low = p.stock !== null && p.stock <= (p.low_stock_threshold ?? 0)
                  return (
                    <tr key={p.id}>
                      <th scope="row"><Link className="withThumb" to={`/products/${p.id}`}>
                        {p.images[0] ? <img src={p.images[0].thumbnail_url} alt="" width={48} height={48} loading="lazy" /> : <span className="noThumb" />}
                        <span>{text(p.name)}{p.min_age && <small>{t('products.ageFrom', { n: p.min_age })}</small>}</span>
                      </Link></th>
                      <td data-l={t('products.category')}>{p.category_id !== null ? names.get(p.category_id) : <em className="missing">{t('fix.no_category')}</em>}</td>
                      <td className="num" data-l={t('products.price')}>{p.price_cents !== null ? money(p.price_cents) : <em className="missing">{t('products.noPrice')}</em>}</td>
                      <td className="num" data-l={t('products.stock')}>{p.stock === null ? (p.available ? t('products.untracked') : <em className="missing">{t('products.unavailable')}</em>) : p.stock === 0 ? <em className="missing">{t('fix.out_of_stock')}</em> : low ? <strong className="low">{p.stock}</strong> : p.stock}</td>
                      <td data-l={t('products.state')}>{t(p.published ? 'products.published' : 'products.draft')}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <Pager page={meta.current_page} last={meta.last_page} onChange={(p) => set('page', String(p))} />
          </>
        )}
      </Loaded>
    </div>
  )
}
