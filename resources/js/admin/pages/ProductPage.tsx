import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError } from '../api'
import { useI18n, locales } from '../i18n'
import { useLoad } from '../hooks'
import { useToast } from '../components/Toast'
import { Loaded } from '../components/Feedback'
import { Confirm } from '../components/Dialog'
import { formatCm, formatPrice, parseCm, parseCount, parsePercent, parsePrice } from '../numbers'
import type { Category, Locale, Product, ProductInput, Storage } from '../types'

const none = { de: '', fr: '', en: '' }
const blank: Product = {
  id: 0, sku: null, name: none, description: none, ingredients: none, allergens: none, storage_instructions: none,
  format: null, content_amount: null, content_unit: null, deposit_cents: null, alcohol_percent: null, producer: null, origin: null, category_id: null,
  price_cents: null, stock: null, low_stock_threshold: 5, weight_g: null, length_mm: null, width_mm: null, height_mm: null,
  storage: 'ambient', min_age: null, contains_alcohol: false, available: true, published: false, images: [],
}
/** The API sets the same age when none is sent. */
const DEFAULT_ALCOHOL_AGE = 18

export function ProductPage() {
  const { id = 'new' } = useParams()
  const { t } = useI18n()
  const load = useLoad(async () => {
    const [product, categories] = await Promise.all([id === 'new' ? blank : api.product(id), api.categories()])
    return { product, categories }
  }, [id])
  return (
    <div className="content narrow">
      <Link className="back" to="/products">{t('nav.products')}</Link>
      <Loaded from={load} lines={10}>{({ product, categories }) => <ProductForm key={product.id} product={product} categories={categories} />}</Loaded>
    </div>
  )
}

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return <label className="field">{label}{children}{error ? <span className="problem" role="alert">{error}</span> : hint && <span className="hint">{hint}</span>}</label>
}

function ProductForm({ product, categories }: { product: Product; categories: Category[] }) {
  const { t, text, money, locale, error: explain } = useI18n()
  const toast = useToast()
  const navigate = useNavigate()
  const separator = locale === 'en' ? '.' : ','
  const [lang, setLang] = useState<Locale>(locales.find((l) => product.name[l]) ?? 'de')
  const [name, setName] = useState(product.name)
  const [texts, setTexts] = useState({
    description: product.description, ingredients: product.ingredients, allergens: product.allergens, storage_instructions: product.storage_instructions,
  })
  const [unit, setUnit] = useState<'g' | 'ml'>(product.content_unit ?? 'g')
  const [raw, setRaw] = useState({
    price: formatPrice(product.price_cents, separator), sku: product.sku ?? '', stock: String(product.stock ?? ''), threshold: String(product.low_stock_threshold ?? ''),
    weight: String(product.weight_g ?? ''), length: formatCm(product.length_mm, separator), width: formatCm(product.width_mm, separator), height: formatCm(product.height_mm, separator),
    format: product.format ?? '', content: String(product.content_amount ?? ''), deposit: formatPrice(product.deposit_cents, separator),
    alcohol: String(product.alcohol_percent ?? '').replace('.', separator), producer: product.producer ?? '', origin: product.origin ?? '',
  })
  const [category, setCategory] = useState(product.category_id)
  const [storage, setStorage] = useState<Storage>(product.storage)
  const [minAge, setMinAge] = useState(product.min_age)
  const [alcoholic, setAlcoholic] = useState(product.contains_alcohol)
  const [available, setAvailable] = useState(product.available)
  const [published, setPublished] = useState(product.published)
  const [images, setImages] = useState(product.images)
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [server, setServer] = useState<Record<string, string[]>>({})
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)

  const values = {
    price: parsePrice(raw.price), stock: parseCount(raw.stock), threshold: parseCount(raw.threshold), weight: parseCount(raw.weight),
    length: parseCm(raw.length), width: parseCm(raw.width), height: parseCm(raw.height),
    content: parseCount(raw.content), deposit: parsePrice(raw.deposit), alcohol: parsePercent(raw.alcohol),
  }
  // Imported products have a French name only, and must stay editable until they are translated.
  const named = locales.some((l) => name[l].trim())
  const problems: Record<string, string | undefined> = {
    name: named ? undefined : t('product.nameMissing'),
    price: values.price === undefined ? t('product.priceInvalid') : undefined,
    deposit: values.deposit === undefined ? t('product.priceInvalid') : undefined,
    alcohol: values.alcohol === undefined ? t('product.alcoholInvalid') : undefined,
  }
  for (const k of ['stock', 'threshold', 'content', 'weight', 'length', 'width', 'height'] as const) problems[k] = values[k] === undefined ? t('product.numberInvalid') : undefined
  const serverKey: Record<string, string> = { price: 'price_cents', threshold: 'low_stock_threshold', weight: 'weight_g', length: 'length_mm', width: 'width_mm', height: 'height_mm', content: 'content_amount', deposit: 'deposit_cents', alcohol: 'alcohol_percent' }
  const shown = (k: string) => (checked[k] ? problems[k] : undefined) ?? server[serverKey[k] ?? k]?.[0]
  const missing = [
    !named && t('product.name'), values.price == null && t('products.price'), category === null && t('products.category'),
  ].filter(Boolean)
  // Saving another field must not take a product off the shop.
  const canPublish = missing.length === 0 || product.published
  const unitPrice = values.price && values.content
    ? t('product.unitPrice', { price: money(Math.round(values.price * 1000 / values.content)), unit: unit === 'g' ? 'kg' : 'l' }) : undefined
  const isPublished = published && canPublish

  const bind = (k: keyof typeof raw) => ({
    value: raw[k],
    onChange: (e: { target: { value: string } }) => { setRaw((r) => ({ ...r, [k]: e.target.value })); setServer((s) => ({ ...s, [serverKey[k] ?? k]: [] })) },
    onBlur: () => setChecked((c) => ({ ...c, [k]: true })),
    'aria-invalid': Boolean(shown(k)),
  })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (Object.values(problems).some(Boolean)) {
      setChecked(Object.fromEntries(Object.keys(problems).map((k) => [k, true])))
      const form = e.currentTarget
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid=true]')?.focus())
      return
    }
    const input: ProductInput = {
      sku: raw.sku.trim() || null, name, ...texts, category_id: category, price_cents: values.price ?? null, stock: values.stock ?? null,
      low_stock_threshold: values.threshold ?? null, weight_g: values.weight ?? null, length_mm: values.length ?? null, width_mm: values.width ?? null,
      height_mm: values.height ?? null, format: raw.format.trim() || null, content_amount: values.content || null, content_unit: values.content ? unit : null,
      deposit_cents: values.deposit ?? null, alcohol_percent: values.alcohol ?? null, producer: raw.producer.trim() || null, origin: raw.origin.trim() || null, storage, min_age: minAge, contains_alcohol: alcoholic, available, published: isPublished,
    }
    setBusy(true); setServer({})
    try {
      const saved = await api.saveProduct(product.id || null, input)
      toast(t('product.saved'))
      if (!product.id) navigate(`/products/${saved.id}`, { replace: true })
    } catch (err) {
      if (err instanceof ApiError) setServer(err.fields)
      toast(explain(err), 'problem')
    } finally { setBusy(false) }
  }

  const change = async (action: () => Promise<void>) => { setBusy(true); try { await action() } catch (e) { toast(explain(e), 'problem') } finally { setBusy(false) } }
  const upload = (files: FileList | null) => change(async () => { for (const f of Array.from(files ?? [])) setImages((await api.addProductImage(product.id, f)).images) })
  const makeMain = (id: number) => change(async () => {
    const next = [...images].sort((a, b) => Number(b.id === id) - Number(a.id === id))
    await api.orderProductImages(product.id, next.map((i) => i.id)); setImages(next)
  })
  const removeImage = (id: number) => change(async () => { await api.deleteProductImage(product.id, id); setImages((l) => l.filter((i) => i.id !== id)) })
  const remove = () => change(async () => { await api.deleteProduct(product.id); navigate('/products', { replace: true }) })

  return (
    <form onSubmit={submit} noValidate>
      <div className="pageHead"><h1>{product.id ? text(product.name) : t('product.newTitle')}</h1></div>
      <fieldset>
        <legend>{t('product.texts')}</legend>
        <div className="langs" role="group" aria-label={t('nav.language')}>
          {locales.map((l) => <button type="button" key={l} aria-pressed={l === lang} onClick={() => setLang(l)}>{t(`common.lang.${l}`)}{!name[l].trim() && <i aria-label={t('fix.no_translation')} />}</button>)}
        </div>
        <Field label={`${t('product.name')} (${t(`common.lang.${lang}`)})`} error={shown('name')}>
          <input lang={lang} value={name[lang]} aria-invalid={Boolean(shown('name'))} onBlur={() => setChecked((c) => ({ ...c, name: true }))} onChange={(e) => setName({ ...name, [lang]: e.target.value })} />
        </Field>
        {([['description', 'product.description', 5], ['ingredients', 'product.ingredients', 3], ['allergens', 'product.allergens', 2], ['storage_instructions', 'product.storageText', 2]] as const).map(([key, label, rows]) => (
          <Field key={key} label={`${t(label)} (${t(`common.lang.${lang}`)})`} error={server[`${key}.${lang}`]?.[0]}>
            <textarea lang={lang} rows={rows} value={texts[key][lang]} onChange={(e) => setTexts({ ...texts, [key]: { ...texts[key], [lang]: e.target.value } })} />
          </Field>
        ))}
      </fieldset>
      <fieldset>
        <legend>{t('product.sale')}</legend>
        <div className="grid">
          <Field label={t('product.price')} error={shown('price')}><input inputMode="decimal" {...bind('price')} /></Field>
          <Field label={t('products.category')}>
            <select value={category ?? ''} onChange={(e) => setCategory(e.target.value ? Number(e.target.value) : null)}>
              <option value="">{t('fix.no_category')}</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{text(c.name)}</option>)}
            </select>
          </Field>
          <Field label={t('product.stock')} error={shown('stock')}><input inputMode="numeric" {...bind('stock')} /></Field>
          <Field label={t('product.threshold')} error={shown('threshold')}><input inputMode="numeric" {...bind('threshold')} /></Field>
          <Field label={t('product.format')} error={shown('format')}><input {...bind('format')} /></Field>
          <Field label={t('product.content')} error={shown('content')} hint={unitPrice}><input inputMode="numeric" {...bind('content')} /></Field>
          <Field label={t('product.unit')}>
            <select value={unit} onChange={(e) => setUnit(e.target.value as 'g' | 'ml')}><option value="g">{t('product.unit.g')}</option><option value="ml">{t('product.unit.ml')}</option></select>
          </Field>
          <Field label={t('product.deposit')} error={shown('deposit')}><input inputMode="decimal" {...bind('deposit')} /></Field>
          <Field label={t('product.alcohol')} error={shown('alcohol')}><input inputMode="decimal" {...bind('alcohol')} /></Field>
          <Field label={t('product.sku')} error={shown('sku')}><input {...bind('sku')} aria-invalid={Boolean(shown('sku'))} /></Field>
          <Field label={t('product.minAge')}>
            <select value={minAge ?? ''} onChange={(e) => setMinAge(e.target.value ? Number(e.target.value) : null)}>
              <option value="" disabled={alcoholic}>{t('product.minAgeNone')}</option><option value="16">16</option><option value="18">18</option>
            </select>
          </Field>
        </div>
        <label className="check"><input type="checkbox" checked={alcoholic} onChange={(e) => { setAlcoholic(e.target.checked); if (e.target.checked) setMinAge((age) => age ?? DEFAULT_ALCOHOL_AGE) }} />{t('product.containsAlcohol')}</label>
      </fieldset>
      <fieldset>
        <legend>{t('product.shipping')}</legend>
        <div className="grid">
          <Field label={t('product.storage')}>
            <select value={storage} onChange={(e) => setStorage(e.target.value as Storage)}>
              {(['ambient', 'fresh', 'frozen'] as const).map((s) => <option key={s} value={s}>{t(`storage.${s}`)}</option>)}
            </select>
          </Field>
          <Field label={t('product.weight')} error={shown('weight')}><input inputMode="numeric" {...bind('weight')} /></Field>
          <Field label={t('product.length')} error={shown('length')}><input inputMode="decimal" {...bind('length')} /></Field>
          <Field label={t('product.width')} error={shown('width')}><input inputMode="decimal" {...bind('width')} /></Field>
          <Field label={t('product.height')} error={shown('height')}><input inputMode="decimal" {...bind('height')} /></Field>
        </div>
      </fieldset>
      <fieldset>
        <legend>{t('product.legal')}</legend>
        <Field label={t('product.producer')} error={shown('producer')}><input {...bind('producer')} /></Field>
        <Field label={t('product.origin')} error={shown('origin')}><input {...bind('origin')} /></Field>
      </fieldset>
      <fieldset>
        <legend>{t('product.images')}</legend>
        {!product.id ? <p>{t('product.imagesAfterSave')}</p> : (
          <>
            <ul className="photos">
              {images.map((i, n) => (
                <li key={i.id}>
                  <img src={i.url} alt="" />
                  {n === 0 ? <span>{t('product.mainImage')}</span> : <button type="button" className="link" disabled={busy} onClick={() => makeMain(i.id)}>{t('product.makeMain')}</button>}
                  <button type="button" className="link" disabled={busy} onClick={() => removeImage(i.id)}>{t('product.removeImage')}</button>
                </li>
              ))}
            </ul>
            <label className="btn quiet upload">{t('product.addImage')}<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={(e) => { void upload(e.target.files); e.target.value = '' }} /></label>
          </>
        )}
      </fieldset>
      <label className="check"><input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} />{t('product.available')}</label>
      <label className="check"><input type="checkbox" checked={isPublished} disabled={!canPublish} onChange={(e) => setPublished(e.target.checked)} />{t('product.published')}</label>
      {!canPublish && <p className="hint">{t('product.needsForPublish', { fields: missing.join(', ') })}</p>}
      <div className="actions sticky">
        <button className="btn strong" disabled={busy}>{t('product.save')}</button>
        {product.id > 0 && <button type="button" className="btn quiet" onClick={() => setAsking(true)}>{t('product.delete')}</button>}
      </div>
      {asking && <Confirm title={t('product.delete')} text={t('product.deleteConfirm', { name: text(product.name) })} action={t('product.delete')} busy={busy} onConfirm={remove} onClose={() => setAsking(false)} />}
    </form>
  )
}
