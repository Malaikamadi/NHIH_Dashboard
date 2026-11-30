import { useState } from 'react'
import { useOps } from '../store/OpsContext'
import type { TeamMember } from '../types'

export function StaffDesk() {
  const { state, saveMember, connected } = useOps()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<TeamMember | null>(null)
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const rows = state.members.filter(member => `${member.name} ${member.role}`.toLowerCase().includes(query.toLowerCase()))
  function clear() { setEditing(null); setName(''); setRole(''); setError('') }
  return <section className="paper" style={{ padding: 20, margin: 16, minWidth: 0 }}>
    <h1>Staff management</h1>
    <p>Manage the team directory used for task assignments, meetings and activities.</p>
    <p>{state.members.length} staff members</p>
    {!connected && <p role="status">Connection unavailable. Reconnect before saving staff changes.</p>}
    <form className="admin-form" onSubmit={async event => {
      event.preventDefault()
      setBusy(true); setError(''); setMessage('')
      try {
        await saveMember({ name: name.trim(), role: role.trim() }, editing?.id)
        setMessage(editing ? 'Staff details updated.' : 'Staff member added. Available for assignments now.')
        clear()
      } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save staff member. Please try again.') }
      finally { setBusy(false) }
    }}>
      <h2>{editing ? 'Edit staff member' : 'Add staff member'}</h2>
      <label>Full name<input required maxLength={150} value={name} disabled={busy} onChange={event => setName(event.target.value)} /></label>
      <label>Role / job title<input required maxLength={150} value={role} disabled={busy} onChange={event => setRole(event.target.value)} /></label>
      <div><button className="primary-btn" disabled={busy || !connected || !name.trim() || !role.trim()}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add staff member'}</button>
      {editing && <button type="button" className="ghost-btn" disabled={busy} onClick={clear}>Cancel editing</button>}</div>
    </form>
    {message && <p role="status">{message}</p>}
    {error && <p role="alert" className="warn-text">{error}</p>}
    <label>Search staff<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search name or role" style={{ width: '100%', boxSizing: 'border-box' }} /></label>
    <div className="admin-list">
      {rows.length === 0 && <p>No staff members match your search.</p>}
      {rows.map(member => <article className="admin-item" key={member.id}>
        <strong>{member.name}</strong><p>{member.role}</p>
        <button type="button" className="ghost-btn" aria-label={`Edit ${member.name}`} disabled={busy} onClick={() => {
          setEditing(member); setName(member.name); setRole(member.role); setMessage(''); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' })
        }}>Edit details</button>
      </article>)}
    </div>
  </section>
}
