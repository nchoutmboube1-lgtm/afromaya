import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { useI18n } from '../i18n'
import { useLoad } from '../hooks'
import { useSession } from '../session'
import { useToast } from '../components/Toast'
import { Loaded } from '../components/Feedback'
import { Dialog } from '../components/Dialog'
import type { Role, User } from '../types'

const roles: Role[] = ['admin', 'manager', 'catalog', 'preparer']

export function TeamPage() {
  const { t } = useI18n()
  const { user: me } = useSession()
  const toast = useToast()
  const list = useLoad(api.users, [])
  const [editing, setEditing] = useState<User | 'new' | null>(null)
  return (
    <div className="content">
      <div className="pageHead"><h1>{t('nav.team')}</h1><button className="btn strong" onClick={() => setEditing('new')}>{t('team.new')}</button></div>
      <Loaded from={list}>
        {(users) => (
          <ul className="team">
            {users.map((u) => (
              <li key={u.id}>
                <div><strong>{u.name}</strong>{u.email === me.email && ` (${t('team.you')})`}<br />{u.email}</div>
                <div>{t(`role.${u.role}`)}{!u.active && <><br /><em className="missing">{t('team.inactive')}</em></>}</div>
                <button className="btn quiet" onClick={() => setEditing(u)}>{t('team.edit')}<span className="sr"> {u.name}</span></button>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
      {editing && <Editor person={editing === 'new' ? null : editing} self={editing !== 'new' && editing.email === me.email} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); toast(t('team.saved')); list.reload() }} />}
    </div>
  )
}

function Editor({ person, self, onClose, onSaved }: { person: User | null; self: boolean; onClose: () => void; onSaved: () => void }) {
  const { t, error } = useI18n()
  const [form, setForm] = useState({ name: person?.name ?? '', email: person?.email ?? '', role: person?.role ?? ('catalog' as Role), active: person?.active ?? true })
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setProblem('')
    try { await api.saveUser(person?.id ?? null, form); onSaved() } catch (err) { setProblem(error(err)); setBusy(false) }
  }
  return (
    <Dialog title={person ? person.name : t('team.new')} onClose={onClose}>
      <form onSubmit={save}>
        <label className="field">{t('team.name')}<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="field">{t('login.email')}<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        {/* Nobody can lock themselves out by changing their own role or access. */}
        <fieldset className="roles" disabled={self}>
          <legend>{t('team.role')}</legend>
          {roles.map((r) => (
            <label key={r} className="check"><input type="radio" name="role" checked={form.role === r} onChange={() => setForm({ ...form, role: r })} /><span><strong>{t(`role.${r}`)}</strong><br />{t(`role.${r}.help`)}</span></label>
          ))}
          <label className="check"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />{t('team.active')}</label>
        </fieldset>
        {!person && <p className="hint">{t('team.invite')}</p>}
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="actions"><button className="btn strong" disabled={busy}>{t('team.save')}</button><button type="button" className="btn quiet" onClick={onClose}>{t('common.cancel')}</button></div>
      </form>
    </Dialog>
  )
}
