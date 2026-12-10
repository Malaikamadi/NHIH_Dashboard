import { useEffect,useRef,useState } from 'react'
import { getOperatorCode } from '../access'
import './StaffDesk.css'
const labels:Record<string,string>={at_hub:'At hub',field_assignment:'Field assignment',external_meeting:'External meeting',remote:'Remote',leave:'On leave',checked_out:'Checked out',unavailable:'Unavailable',not_checked_in:'Not checked in'}
const blank={full_name:'',job_title:'',username:'',staff_number:'',department:'',phone:'',joined_on:'',active:true,email:'',notifications_enabled:false}
type Profile=typeof blank
type Staff=Profile & {member_id:string;status:string|null;recorded_at:string|null;destination:string;purpose:string;expected_return_at:string|null;email:string;notifications_enabled:boolean;open_tasks:number;about:string;has_avatar:boolean;updated_at:string}
type History={id:string;full_name:string;status:string;destination:string;purpose:string;recorded_at:string}
type Data={staff:Staff[];history:History[];tasks:{id:string;title:string}[]}
const movement={status:'at_hub',destination:'',purpose:'',task_id:'',expected_return_at:''}
async function request(path='',method='GET',body?:unknown){const res=await fetch('/api/staff'+path,{method,headers:{'Content-Type':'application/json','X-Operator-Code':getOperatorCode()},body:body===undefined?undefined:JSON.stringify(body)});const data=await res.json();if(!res.ok)throw new Error(data.error||'Request failed');return data}
function StaffAvatar({ staff }: { staff: Staff }) {
 const [src, setSrc] = useState('')
 useEffect(() => {
  setSrc('')
  if (!staff.has_avatar) return
  const controller = new AbortController()
  let url = ''
  void fetch('/api/staff/' + encodeURIComponent(staff.member_id) + '/avatar', {
   headers: { 'X-Operator-Code': getOperatorCode() }, signal: controller.signal,
  }).then(async response => {
   if (!response.ok) return
   const image = await response.blob()
   if (controller.signal.aborted) return
   url = URL.createObjectURL(image)
   setSrc(url)
  }).catch(() => {})
  return () => {
   controller.abort()
   if (url) URL.revokeObjectURL(url)
  }
 }, [staff.member_id,staff.has_avatar,staff.updated_at])
 const initials = staff.full_name.split(/\s+/).slice(0,2).map(name=>name[0]).join('').toUpperCase()
 return src ? <img className="staff-avatar" src={src} alt="" /> : <span className="staff-avatar" aria-hidden="true">{initials}</span>
}
function current(s:Staff){if(!s.active)return 'unavailable';if(!s.status)return 'not_checked_in';if(['at_hub','remote','checked_out'].includes(s.status)&&s.recorded_at?.slice(0,10)!==new Date().toISOString().slice(0,10))return 'not_checked_in';return s.status}
function isDeployed(staff: Staff) {
 return ['field_assignment', 'external_meeting'].includes(current(staff))
}

function isReturnOverdue(staff: Staff) {
 return isDeployed(staff) && Boolean(staff.expected_return_at && Date.parse(staff.expected_return_at) < Date.now())
}

const presenceFilters = [
 {label: 'Active staff', matches: (staff: Staff) => staff.active},
 {label: 'At hub', matches: (staff: Staff) => current(staff) === 'at_hub'},
 {label: 'Not checked in', matches: (staff: Staff) => current(staff) === 'not_checked_in'},
 {label: 'On leave', matches: (staff: Staff) => current(staff) === 'leave'},
 {label: 'Deployed', matches: isDeployed},
 {label: 'Return overdue', matches: isReturnOverdue},
]

export function StaffDesk(){
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[tab,setTab]=useState('Directory'),[search,setSearch]=useState(''),[department,setDepartment]=useState(''),[employment,setEmployment]=useState('all'),[page,setPage]=useState(1),[notice,setNotice]=useState(''),[edit,setEdit]=useState<string|null>(null),[form,setForm]=useState<Profile>(blank),[person,setPerson]=useState(''),[event,setEvent]=useState(movement)
 const [presenceFilter, setPresenceFilter] = useState<(typeof presenceFilters)[number] | null>(null)
 const presenceDialog = useRef<HTMLDialogElement>(null)
 useEffect(() => {
  const dialog = presenceDialog.current
  if (person && !dialog?.open) dialog?.showModal()
  if (!person && dialog?.open) dialog.close()
 }, [person])
 async function refresh(){try{setData(await request())}catch(e){setError(String(e))}}
 useEffect(()=>{void refresh();const t=setInterval(()=>void refresh(),15000);return()=>clearInterval(t)},[])
 async function save(path: string, method: string, body: unknown) {
  if (busy) return
  setBusy(true)
  setError('')
  setNotice('')
  try {
   await request(path, method, body)
   if (!path.endsWith('/presence')) setEdit(null)
   setNotice('Record saved successfully.')
   await refresh()
   setPerson('')
  } catch (error) {
   setError(String(error))
  } finally {
   setBusy(false)
  }
 }
 const staff=data?.staff??[],active=staff.filter(s=>s.active),filtered=staff.filter(s=>(s.full_name+' '+s.job_title+' '+s.department+' '+(s.staff_number??'')+' '+(s.username??'')).toLowerCase().includes(search.toLowerCase())&&(!department||s.department===department)&&(employment==='all'||s.active===(employment==='active'))), visible=filtered.filter(s=>(tab==='Directory'||s.active)&&(!presenceFilter||presenceFilter.matches(s))), pages=Math.max(1,Math.ceil(visible.length/10)), currentPage=Math.min(page,pages)
 return <section className="staff-desk"><header><small>HUB MANAGEMENT / WORKFORCE</small><h1>Staff management</h1><p>Personnel directory and recorded operational availability.</p><button className="primary-btn" onClick={()=>{setTab('Directory');setForm(blank);setEdit('new');setPerson('')}}>+ Register staff</button></header>
 {notice&&<p role="status" className="staff-notice">{notice}</p>}{error&&!person&&<p role="alert" className="warn-text">{error}</p>}
 {!data&&!error&&<p>Loading workforce…</p>}
 <div className="staff-kpis">
  {presenceFilters.map(filter => <button
   key={filter.label}
   type="button"
   aria-pressed={presenceFilter === filter}
   onClick={() => {
    if (tab === 'History') setTab('Presence')
    setPresenceFilter(presenceFilter === filter ? null : filter)
    setPage(1)
    setEmployment('all')
   }}
  >
   <small>{filter.label}</small>
   <strong>{active.filter(filter.matches).length}</strong>
  </button>)}
 </div>
 <nav>{['Directory','Presence','History'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);setEdit(null);setPerson('');setPage(1);setEmployment('all');setPresenceFilter(null)}}>{t}</button>)}</nav>
 {tab==='Directory'&&edit!==null&&<form className="staff-form staff-editor" onSubmit={e=>{e.preventDefault();if(edit!=='new'&&!form.active&&staff.find(s=>s.member_id===edit)?.active&&!window.confirm('Deactivate this staff member? Historical records will be retained and notifications disabled.'))return;void save(edit==='new'?'':'/'+encodeURIComponent(edit),edit==='new'?'POST':'PATCH',form)}}><h2>{edit==='new'?'Register staff':'Edit staff'}</h2>{(['full_name','job_title','username','staff_number','department','phone','joined_on','email'] as const).map(k=><label key={k}>{k.replaceAll('_',' ')}<input type={k==='joined_on'?'date':k==='email'?'email':k==='phone'?'tel':'text'} required={k==='full_name'||k==='job_title'} value={form[k]??''} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}<label><input type="checkbox" checked={form.active} onChange={e=>setForm({...form,active:e.target.checked,notifications_enabled:e.target.checked&&form.notifications_enabled})}/> Active employment</label><label><input type="checkbox" disabled={!form.active} checked={form.active&&form.notifications_enabled} onChange={e=>setForm({...form,notifications_enabled:e.target.checked})}/> Enable email notifications</label><button className="primary-btn" disabled={busy}>Save profile</button><button type="button" onClick={()=>setEdit(null)}>Cancel</button></form>}
 <dialog
  ref={presenceDialog}
  className="staff-presence-dialog"
  aria-labelledby="staff-presence-title"
  onCancel={e => {
   e.preventDefault()
   if (!busy) setPerson('')
  }}
 >
  {person && <form className="staff-form" onSubmit={e => {
   e.preventDefault()
   if (busy) return
   void save('/' + encodeURIComponent(person) + '/presence', 'POST', {
    ...event,
    expected_return_at: event.expected_return_at ? new Date(event.expected_return_at).toISOString() : '',
   })
  }}>
   <h2 id="staff-presence-title">Record presence</h2>
   <p className="staff-presence-name">{staff.find(s => s.member_id === person)?.full_name}</p>
   <label>Status
    <select autoFocus value={event.status} onChange={e => setEvent({...event, status: e.target.value})}>
     {Object.entries(labels).filter(([key]) => key !== 'not_checked_in').map(([key, label]) =>
      <option key={key} value={key}>{label}</option>
     )}
    </select>
   </label>
   <details>
    <summary>Additional details</summary>
    <div className="staff-presence-details">
     <label>Destination<input value={event.destination} onChange={e => setEvent({...event, destination: e.target.value})}/></label>
     <label>Purpose / remarks<textarea value={event.purpose} onChange={e => setEvent({...event, purpose: e.target.value})}/></label>
     <label>Linked task<select value={event.task_id} onChange={e => setEvent({...event, task_id: e.target.value})}>
      <option value="">None</option>
      {data?.tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
     </select></label>
     <label>Expected return (local time)<input type="datetime-local" value={event.expected_return_at} onChange={e => setEvent({...event, expected_return_at: e.target.value})}/></label>
    </div>
   </details>
   {error && <p role="alert" className="warn-text">{error}</p>}
   <div className="staff-presence-actions">
    <button type="button" disabled={busy} onClick={() => setPerson('')}>Cancel</button>
    <button className="primary-btn" disabled={busy}>{busy ? 'Saving…' : 'Record status'}</button>
   </div>
  </form>}
 </dialog>
 {tab==='History'?<div className="staff-list">{data?.history.map(h=><article key={h.id}><strong>{h.full_name}</strong><span>{labels[h.status]} · {new Date(h.recorded_at).toLocaleString()}</span><small>{h.destination} {h.purpose}</small></article>)}{!data?.history.length&&<p>No movement records yet.</p>}</div>:<><div className="staff-filters"><input className="staff-search" placeholder="Search name, role, department or staff ID" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/><select aria-label="Department" value={department} onChange={e=>{setDepartment(e.target.value);setPage(1)}}><option value="">All departments</option>{Array.from(new Set(staff.map(s=>s.department).filter(Boolean))).sort().map(d=><option key={d}>{d}</option>)}</select>{tab==='Directory'&&<select aria-label="Employment status" value={employment} onChange={e=>{setEmployment(e.target.value);setPage(1)}}><option value="all">All staff</option><option value="active">Active</option><option value="inactive">Inactive</option></select>}</div><div className="staff-list">{visible.slice((currentPage-1)*10,currentPage*10).map(s=>{
  const status = current(s)
  const quickStatus = status === 'at_hub' ? 'checked_out' : 'at_hub'
  const quickLabel = status === 'at_hub' ? 'Check out' : 'Check in'
  return <article key={s.member_id}><div className="staff-identity"><StaffAvatar staff={s}/><div><strong>{s.full_name}</strong><small>{s.job_title} · {s.department||'Department not set'}</small>{s.about&&<small className="staff-about">{s.about}</small>}</div></div><div><span className={'staff-status status-'+status}>{s.active?labels[status]:'Inactive'}</span>{isReturnOverdue(s)&&<span className="staff-status staff-return-overdue">Overdue return</span>}<small>{s.destination} {s.expected_return_at?' · Return '+new Date(s.expected_return_at).toLocaleString():''}</small><small>{s.open_tasks} open tasks · {s.notifications_enabled?'Email enabled':'Email disabled'}</small></div><div><button onClick={()=>{setTab('Directory');setEdit(s.member_id);setPerson('');setForm({full_name:s.full_name,job_title:s.job_title,username:s.username??'',staff_number:s.staff_number??'',department:s.department,phone:s.phone,joined_on:s.joined_on?.slice(0,10)??'',active:s.active,email:s.email,notifications_enabled:s.notifications_enabled})}}>Edit</button>{['at_hub','not_checked_in','checked_out'].includes(status) && <button
  type="button"
  disabled={busy}
  aria-label={quickLabel + ' ' + s.full_name}
  onClick={() => void save('/' + encodeURIComponent(s.member_id) + '/presence', 'POST', {...movement, status: quickStatus})}
 >{quickLabel}</button>}<button disabled={!s.active||busy} aria-haspopup="dialog" onClick={()=>{setError('');setEvent(movement);setPerson(s.member_id)}}>Record presence</button></div></article>
 })}</div>{!visible.length&&<p>No matching staff.</p>}<div className="staff-pagination"><small>{visible.length} staff · Page {currentPage} of {pages}</small><button disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)}>Previous</button><button disabled={currentPage>=pages} onClick={()=>setPage(currentPage+1)}>Next</button></div></>}
 </section>
}
