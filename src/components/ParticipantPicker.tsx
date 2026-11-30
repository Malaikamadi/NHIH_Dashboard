import { useEffect, useRef, useState } from 'react'
import type { TeamMember } from '../types'
import { memberLabel } from '../utils/metrics'

export function ParticipantPicker({
  members,
  name = 'participants',
  selectedIds,
  defaultAll = false,
  legend = 'Participants',
}: {
  members: TeamMember[]
  name?: string
  selectedIds?: string[]
  defaultAll?: boolean
  legend?: string
}) {
  members = members.filter(m=>m.active!==false || selectedIds?.includes(m.id))
  const rootRef = useRef<HTMLFieldSetElement>(null)
  const [ids, setIds] = useState<string[]>(() =>
    selectedIds ?? (defaultAll ? members.map((member) => member.id) : []),
  )
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const allOn = members.length > 0 && members.every((member) => ids.includes(member.id))
  const memberKey = members.map((member) => member.id).join(',')
  const selectedKey = selectedIds?.join(',') ?? ''
  const visible = members.filter((member) =>
    memberLabel(member).toLowerCase().includes(query.trim().toLowerCase()),
  )

  useEffect(() => {
    if (selectedIds) {
      setIds(selectedIds)
      return
    }
    if (defaultAll) setIds(members.map((member) => member.id))
  }, [selectedKey, defaultAll, memberKey])

  useEffect(() => {
    const form = rootRef.current?.closest('form')
    if (!form) return
    const onReset = () => {
      setIds(selectedIds ?? (defaultAll ? members.map((member) => member.id) : []))
      setQuery('')
    }
    form.addEventListener('reset', onReset)
    return () => form.removeEventListener('reset', onReset)
  }, [defaultAll, members, selectedKey])

  return (
    <fieldset ref={rootRef} className="participant-picks desk-picker">
      <legend>{legend}</legend>
      <div className="office-picker-summary"><span><strong>{ids.length}</strong> of {members.length} selected</span><button type="button" className="desk-picker-all" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded ? "Done" : "Manage selection"}</button></div>
      {members.filter(m=>ids.includes(m.id)).map(m=><input key={m.id} type="hidden" name={name} value={m.id}/>)}
      <div hidden={!expanded} className="office-picker-content">
      <div className="desk-picker-tools">
        <input
          className="desk-picker-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search team member…"
          aria-label="Search team members"
        />
        <button type="button" className="desk-picker-all" onClick={() => setIds(allOn ? [] : members.filter(m=>m.active!==false).map((m) => m.id))}>
          {allOn ? 'Clear all' : 'Select all'}
        </button>
      </div>
      {ids.length > 0 && !allOn && (
        <div className="desk-selected">
          {members.filter((m) => ids.includes(m.id)).map((member) => (
            <button key={member.id} type="button" onClick={() => setIds((current) => current.filter((id) => id !== member.id))}>
              {member.name} <span>×</span>
            </button>
          ))}
        </div>
      )}
      <div className="desk-picker-grid">
        {visible.map((member) => {
          const on = ids.includes(member.id)
          return (
            <label key={member.id} className={`desk-person ${on ? 'is-selected' : ''}`}>
              <input
                type="checkbox"
                value={member.id}
                checked={on}
                disabled={member.active===false && !on}
                onChange={() =>
                  setIds((current) =>
                    on ? current.filter((id) => id !== member.id) : [...current, member.id],
                  )
                }
              />
              <span className="desk-person-avatar">{member.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span>
              <span><strong>{member.name}</strong><small>{member.role}</small></span>
            </label>
          )
        })}
      </div>
      </div>
    </fieldset>
  )
}
