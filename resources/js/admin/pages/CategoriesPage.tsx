import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useI18n, locales } from '../i18n'
import { useLoad } from '../hooks'
import { useToast } from '../components/Toast'
import { Loaded } from '../components/Feedback'
import { Confirm, Dialog } from '../components/Dialog'
import type { Category } from '../types'

export function CategoriesPage() {
  const { t, text, error } = useI18n()
  const toast = useToast()
  const list = useLoad(api.categories, [])
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)
  const [busy, setBusy] = useState(false)

  const move = async (rows: Category[], from: number, to: number) => {
    const next = [...rows]
    next.splice(to, 0, ...next.splice(from, 1))
    list.setData(() => next)
    try { await api.orderCategories(next.map((c) => c.id)) } catch (e) { toast(error(e), 'problem'); list.reload() }
  }
  const remove = async () => {
    setBusy(true)
    try { await api.deleteCategory(deleting!.id); setDeleting(null); list.reload() } catch (e) { toast(error(e), 'problem') } finally { setBusy(false) }
  }
  return (
    <div className="content">
      <div className="pageHead">
        <h1>{t('nav.categories')}</h1>
        <button className="btn strong" onClick={() => setEditing('new')}>{t('categories.new')}</button>
      </div>
      <Loaded from={list} lines={8}>
        {(rows) => rows.length === 0 ? <p className="notice">{t('categories.none')}</p> : (
          <ul className="cats">
            {rows.map((c, i) => (
              <li key={c.id}>
                {c.image_url ? <img src={c.image_url} alt="" width={64} height={64} /> : <span className="noThumb" />}
                <div><strong>{text(c.name)}</strong><br /><Link to={`/products?category=${c.id}`}>{t('categories.count', { n: c.products_count })}</Link></div>
                <div className="actions">
                  <button className="round dark" disabled={i === 0} aria-label={`${t('categories.up')}: ${text(c.name)}`} onClick={() => move(rows, i, i - 1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 12l5-5 5 5" /></svg></button>
                  <button className="round dark" disabled={i === rows.length - 1} aria-label={`${t('categories.down')}: ${text(c.name)}`} onClick={() => move(rows, i, i + 1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8l5 5 5-5" /></svg></button>
                  <button className="btn quiet" onClick={() => setEditing(c)}>{t('categories.edit')}<span className="sr"> {text(c.name)}</span></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
      {editing && <Editor category={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); toast(t('categories.saved')); list.reload() }}
        onDelete={(c) => { setEditing(null); setDeleting(c) }} />}
      {deleting && <Confirm title={t('categories.delete')} text={t('categories.deleteConfirm', { name: text(deleting.name) })} action={t('categories.delete')} busy={busy} onConfirm={remove} onClose={() => setDeleting(null)} />}
    </div>
  )
}

function Editor({ category, onClose, onSaved, onDelete }: { category: Category | null; onClose: () => void; onSaved: () => void; onDelete: (c: Category) => void }) {
  const { t, error } = useI18n()
  const [name, setName] = useState(category?.name ?? { de: '', fr: '', en: '' })
  const [image, setImage] = useState<File | null>(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  // A category whose image failed is already saved, so a second try must not create it twice.
  const [id, setId] = useState(category?.id ?? null)
  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!locales.some((l) => name[l].trim())) { setProblem(t('product.nameMissing')); return }
    setBusy(true); setProblem('')
    try {
      const saved = await api.saveCategory(id, name)
      setId(saved.id)
      if (image) await api.setCategoryImage(saved.id, image)
      onSaved()
    } catch (err) { setProblem(error(err)); setBusy(false) }
  }
  return (
    <Dialog title={category ? t('categories.edit') : t('categories.new')} onClose={onClose}>
      <form onSubmit={save} noValidate>
        {locales.map((l) => <label className="field" key={l}>{t('product.name')} ({t(`common.lang.${l}`)})<input lang={l} value={name[l]} onChange={(e) => { setName({ ...name, [l]: e.target.value }); setProblem('') }} /></label>)}
        <label className="field">{t('categories.image')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setImage(e.target.files?.[0] ?? null)} /></label>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="actions">
          <button className="btn strong" disabled={busy}>{t('categories.save')}</button>
          <button type="button" className="btn quiet" onClick={onClose}>{t('common.cancel')}</button>
          {category && <button type="button" className="link" onClick={() => onDelete(category)}>{t('categories.delete')}</button>}
        </div>
      </form>
    </Dialog>
  )
}
