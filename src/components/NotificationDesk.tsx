import { useEffect, useState } from 'react'
import './NotificationIntelligence.css'
import { getOperatorCode } from '../access'
type Member = { id: string; name: string; role: string; email: string; enabled: boolean }
type History = { week_start: string; member_id: string; name: string | null; status: string; task_count: number; acknowledgement_enabled: boolean; acknowledged_at: string | null; ack_expires_at: string | null }
type Cycle = {generation:string;paused:boolean;manual_requested_at:string|null;task_id:string;member_id:string;active:boolean;sequence:number;next_at:string;title:string|null;name:string|null;task_status:string|null;eligible:boolean}
type TaskHistory = {generation:string;sequence:number;task_id:string;member_id:string;status:string;updated_at:string;title:string|null;name:string|null}
type Directory = { members: Member[]; history: History[]; cycles:Cycle[];taskHistory:TaskHistory[];counts:{active:number;assignments:number;reminders:number;exceptions:number}|null }
const date = (v:string) => new Date(v).toLocaleString('en-GB',{timeZone:'UTC'})+' GMT'
async function request(path = '', body?: {email: string; enabled: boolean}): Promise<Directory> {
  const res = await fetch('/api/team-notifications' + path, {
    method: body ? 'PATCH' : 'GET', cache: 'no-store',
    headers: {'Content-Type': 'application/json', 'X-Operator-Code': getOperatorCode()},
    ...(body ? {body: JSON.stringify(body)} : {}),
  })
  if (!res.ok) throw new Error('Notification request failed (' + res.status + ')')
  return res.json()
}
export function NotificationDesk() {
  const [data,setData] = useState<Directory | null>(null)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [saved,setSaved] = useState('')
  useEffect(() => { request().then(setData).catch(e => setError(String(e))) }, [])
  const [tab,setTab] = useState('Overview')
  const [search,setSearch] = useState('')
  const [filter,setFilter] = useState('all')
  const [page,setPage] = useState(1)
  const [now,setNow] = useState(Date.now())
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return ()=>clearInterval(timer)},[])
  const refresh = () => request().then(result=>setData(old=>old ? {...result,members:old.members} : result)).catch(e=>setError(String(e)))
  useEffect(()=>{const timer=setInterval(refresh,30000);return ()=>clearInterval(timer)},[])
  const matches = (v:string) => v.toLowerCase().includes(search.toLowerCase())
  const cycles = (data?.cycles ?? []).filter(c=>matches((c.name??'')+' '+(c.title??c.task_id)) && (filter==='all'||filter===(c.active?(c.paused?'paused':c.eligible?'active':'disabled'):'cancelled')))
  const records = (data?.taskHistory ?? []).filter(h=>matches((h.name??'')+' '+(h.title??h.task_id)) && (filter==='all'||filter===h.status))
  const members = (data?.members ?? []).filter(m=>matches(m.name+' '+m.email))
  const weekly = (data?.history ?? []).filter(h=>matches(h.name??h.member_id))
  const length = tab==='Schedules'?cycles.length:tab==='History'?records.length:tab==='Staff'?members.length:weekly.length
  const pages=Math.max(1,Math.ceil(length/10)), current=Math.min(page,pages)
  const slice = <T,>(items:T[]) => items.slice((current-1)*10,current*10)
  async function control(c:Cycle,action:'pause'|'resume'|'send_now') {
    if (!window.confirm(action==='send_now'?'Queue a reminder for '+(c.name??c.member_id)+'?':action+' reminders for this assignment?')) return
    setBusy(true);setError('');setSaved('')
    try {
      const response=await fetch('/api/team-notifications/cycles/'+encodeURIComponent(c.generation)+'/control',{method:'POST',headers:{'Content-Type':'application/json','X-Operator-Code':getOperatorCode()},body:JSON.stringify({action})})
      if(!response.ok) throw new Error((await response.json()).error??'Control request failed')
      setSaved(action==='send_now'?'Reminder requested; delivery is not yet confirmed.':'Reminder policy updated.')
      await refresh()
    } catch(e){setError(String(e))} finally{setBusy(false)}
  }
  function edit(id: string, patch: Partial<Member>) {
    setData(old => old && ({...old, members: old.members.map(m => m.id === id ? {...m,...patch} : m)}))
    setSaved('')
  }
  return <section className="paper notification-intelligence" style={{padding: '1rem', maxWidth: 1200, margin: '1rem auto'}}>
    <header className="ni-header" style={{background:'#202e3b',color:'#fff',padding:'1.5rem',borderRadius:12}}><small style={{color:'#e5d5b9'}}>NHIH / OPERATIONS OFFICE</small><h2 style={{color:'#fff',margin:'.5rem 0'}}>Notification Intelligence Centre</h2><p>Communications, accountability and automated follow-ups</p></header>
    <nav className="ni-tabs" aria-label="Notification sections" style={{display:'flex',flexWrap:'wrap',gap:8,margin:'1rem 0'}}>{['Overview','History','Schedules','Staff','Weekly','Policies'].map(t=><button key={t} type="button" className={tab===t?'primary-btn':''} aria-pressed={tab===t} onClick={()=>{setTab(t);setPage(1);setSearch('');setFilter('all')}}>{t}</button>)}<button onClick={refresh}>Refresh</button></nav>
    <small className="ni-note">History refreshes every 30 seconds. Submitted means accepted by Gmail, not confirmed inbox delivery.</small>
    {error && <p role="alert" className="warn-text">{error}</p>}
    {saved && <p role="status">{saved}</p>}
    {!data && !error && <p>Loading directory…</p>}
    {data && <>{!data.counts && <p className="ni-empty" role="status">Task intelligence is unavailable from the connected API. Weekly history and staff preferences remain available.</p>}{tab==='Overview' && <><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(145px,1fr))',gap:12,margin:'1rem 0'}}>{[['Assignment records',data.counts?.assignments],['Active cycles',data.counts?.active],['Reminder records',data.counts?.reminders],['Unresolved submissions',data.counts?.exceptions]].map(([label,value])=><div key={label} className="ni-kpi" style={{border:'1px solid #8885',padding:16,borderRadius:10}}><small>{label}</small><h2>{value??'Unavailable'}</h2></div>)}</div><h3>Upcoming reminders</h3>{(data.cycles??[]).filter(c=>c.active&&c.eligible&&!c.paused).slice(0,5).map(c=><p key={c.task_id+c.member_id}><strong>{c.name??c.member_id}</strong> · {c.title??c.task_id}<br/>{date(c.next_at)} · {Math.max(0,Math.ceil((Date.parse(c.next_at)-now)/60000))} min remaining</p>)}<p>Counts are per task-recipient record, not individual emails.</p></>}{['History','Schedules','Staff','Weekly'].includes(tab)&&<div style={{display:'flex',flexWrap:'wrap',gap:8,margin:'1rem 0'}}><input aria-label="Search notifications" placeholder="Search staff or task" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/>{['History','Schedules'].includes(tab)&&<select aria-label="Filter status" value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}>{(tab==='History'?['all','submitted','sending','uncertain']:['all','active','paused','disabled','cancelled']).map(v=><option key={v}>{v}</option>)}</select>}</div>}{tab==='History'&&<><h3>Task notification history</h3>{!records.length&&data.counts&&<p className="ni-empty">No notification records match your filters.</p>}{slice(records).map(h=><p key={h.generation+':'+h.sequence} className="ni-record"><strong>{h.name??h.member_id}</strong> · {h.sequence===0?'Assignment':'Reminder '+h.sequence} · {h.status}<br/>{h.title??'Deleted or unavailable task'} · {date(h.updated_at)}</p>)}</>}{tab==='Schedules'&&<><h3>Reminder cycles</h3>{!cycles.length&&data.counts&&<p className="ni-empty">No reminder cycles match your filters.</p>}{slice(cycles).map(c=><p key={c.task_id+c.member_id} className="ni-record"><strong>{c.name??c.member_id}</strong> · {c.active?(c.paused?'Paused':c.eligible?'Active':'Notifications disabled'):'Cancelled'}<br/>{c.title??'Deleted or unavailable task'}<br/>{c.active&&c.eligible?date(c.next_at):'Not scheduled for delivery'}{c.active&&c.generation&&<span style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:8}}><button disabled={busy} onClick={()=>control(c,c.paused?'resume':'pause')}>{c.paused?'Resume':'Pause'}</button><button disabled={busy||c.paused||!c.eligible||c.sequence===0||!!c.manual_requested_at} onClick={()=>control(c,'send_now')}>{c.manual_requested_at?'Requested':'Send now'}</button></span>}</p>)}</>}{tab==='Policies'&&<><h3>Configured notification policies</h3><p>Assignments: automatic, minute polling.</p><p>Reminders: every six hours, consolidated when due together.</p><p>Weekly briefing: Monday 08:00 GMT.</p><p>Completion or deletion cancels the reminder cycle. These policies are informational, not editable here.</p></>}{tab==='Staff'&&<><p>{data.members.length} members · {data.members.filter(m => m.enabled).length} enabled</p>
    {slice(members).map(m => <form key={m.id} className="admin-form" style={{borderBottom:'1px solid #8885',padding:'1rem 0'}} onSubmit={async e => {
      e.preventDefault(); setBusy(true); setError(''); setSaved('')
      try {
        const result = await request('/'+encodeURIComponent(m.id), {email:m.email.trim(),enabled:m.enabled})
        setData(old => old && ({...result,members:old.members.map(row => row.id === m.id ? (result.members.find(x => x.id === m.id) ?? row) : row)}))
        setSaved(m.name + ' saved')
      } catch(e) {setError(String(e))} finally {setBusy(false)}
    }}>
      <strong>{m.name}</strong><span>{m.role}</span>
      <label>Email<input type="email" value={m.email} maxLength={254} required={m.enabled} disabled={busy} onChange={e => edit(m.id,{email:e.target.value,enabled:false})}/></label>
      <label><input type="checkbox" checked={m.enabled} disabled={busy || !m.email.trim()} onChange={e => edit(m.id,{enabled:e.target.checked})}/> I have verified this address; enable staff notifications</label>
      <button className="primary-btn" disabled={busy} type="submit">Save preferences</button>
    </form>)}
    </>}{tab==='Weekly'&&<><h3>Weekly acknowledgement intelligence</h3>
    <button type="button" onClick={() => refresh()}>Refresh history</button>
    <p>Recent trackable submissions: {data.history.filter(h => h.acknowledgement_enabled && h.status === 'submitted').length} · Acknowledged: {data.history.filter(h => h.acknowledgement_enabled && h.status === 'submitted' && h.acknowledged_at).length} · Awaiting: {data.history.filter(h => h.acknowledgement_enabled && h.status === 'submitted' && !h.acknowledged_at && h.ack_expires_at && Date.parse(h.ack_expires_at)>Date.now()).length}</p>
    <h3>Delivery history</h3>
    {!data.history.length && <p>No notifications submitted yet.</p>}
    {slice(weekly).map(h => <p key={h.week_start+h.member_id}>{h.week_start.slice(0,10)} · {h.name ?? h.member_id} · {h.task_count} tasks · {h.status} · {h.acknowledged_at ? 'Acknowledged '+new Date(h.acknowledged_at).toLocaleString('en-GB',{timeZone:'UTC'})+' GMT' : !h.acknowledgement_enabled ? 'Not tracked' : h.ack_expires_at && Date.parse(h.ack_expires_at)<=Date.now() ? 'Link expired' : 'Awaiting acknowledgement'}</p>)}
    </>}{['History','Schedules','Staff','Weekly'].includes(tab)&&<div style={{display:'flex',alignItems:'center',gap:12,marginTop:16}}><button disabled={current<=1} onClick={()=>setPage(current-1)}>Previous</button><span>{!data.counts&&['History','Schedules'].includes(tab)?'Records unavailable':`Page ${current} of ${pages} · ${length} records`}</span><button disabled={current>=pages} onClick={()=>setPage(current+1)}>Next</button></div>}{['History','Schedules'].includes(tab)&&<small>Showing up to 500 latest records. Weekly history is limited to 100.</small>}</>}
  </section>
}
