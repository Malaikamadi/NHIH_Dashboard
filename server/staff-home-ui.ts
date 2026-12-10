const iconPaths = {
  phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2A18 18 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 2.8a2 2 0 0 1-.5 2.1L7.8 9.9a14 14 0 0 0 6.3 6.3l1.3-1.3a2 2 0 0 1 2.1-.5l2.8.5a2 2 0 0 1 1.7 2Z"/>',
  more:'<circle cx="12" cy="5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="19" r="1" fill="currentColor"/>',
  workspace:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  team:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/>',
  live:'<rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 10 6-4v12l-6-4"/>',
  messages:'<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.7-4.2A8.5 8.5 0 1 1 21 11.5Z"/>',
  files:'<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 5-2 6-2 8h16c0-2-2-3-2-8m-8 12a2 2 0 0 0 4 0"/>',
  menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
  logout:'<path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5m4-5 4-4-4-4m-6 4h10"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M4 7h2l2-2V3h8v2l2 2h2v10h-2l-2 2v2H8v-2l-2-2H4Z"/>',
}
export function staffIcon(name: keyof typeof iconPaths) {
  return '<svg class="staff-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + iconPaths[name] + '</svg>'
}

export const staffHomeMarkup = `
<div class="staff-feed-grid">
  <section class="staff-feed"><div class="files-toolbar"><h3>Upcoming Live Sessions</h3><button type="button" id="homeOpenSessions">View sessions</button></div><div id="homeSessions" class="work-list"></div></section>
  <section class="staff-feed"><div class="files-toolbar"><h3>Recent Messages</h3><button type="button" id="homeOpenMessages">View messages</button></div><div id="homeMessages" class="work-list"></div></section>
</div>
<section class="staff-feed" id="homeAnnouncements">
  <div class="files-toolbar"><h3>Announcements</h3><button type="button" id="newAnnouncement" hidden>New announcement</button></div>
  <form id="announcementForm" hidden>
    <label for="announcementTitle">Title</label><input id="announcementTitle" maxlength="120" required>
    <label for="announcementBody">Announcement</label><textarea id="announcementBody" maxlength="2000" required></textarea>
    <button>Publish announcement</button><p id="announcementStatus" role="status"></p>
  </form>
  <div id="announcementsList" class="work-list"></div>
</section>
`

export const staffHomeScript = String.raw`
const staffEl = id => document.getElementById(id);
const staffPanel = panel => document.querySelector('[data-panel="' + panel + '"]').click();
const staffDate = new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Freetown'});
let staffHomeBusy = false, staffNoticesVersion = '', staffSessionsVersion = '', messageOverviewVersion = '', staffUnread = 0;
function staffBadge(id,count) {
  const badge=staffEl(id);
  badge.hidden=count===0;
  badge.textContent=count>99?'99+':String(count);
}
function showStaffUnread(count) {
  staffUnread=count;
  staffBadge('messagesBadge',count);
  staffBadge('headerUnread',staffEl('showHeaderBadge').checked ? count : 0);
  staffEl('notificationText').textContent=count ? count+' unread '+(count===1?'message':'messages') : 'No unread messages.';
}
function staffFeedButton(label,detail,action) {
  const button=document.createElement('button');
  button.type='button';
  button.className='staff-feed-item';
  const title=document.createElement('strong');
  title.textContent=label;
  const sub=document.createElement('span');
  sub.textContent=detail;
  button.append(title,sub);
  button.onclick=action;
  return button;
}
async function refreshMessageSummary() {
  const data=await chatRequest('overview');
  showStaffUnread(data.unread);
  const signature=JSON.stringify(data.recent);
  if (signature===messageOverviewVersion) return;
  messageOverviewVersion=signature;
  const list=staffEl('homeMessages');
  list.replaceChildren(...data.recent.map(message => staffFeedButton(message.full_name,
    message.excerpt+' · '+staffDate.format(new Date(message.created_at)),() => showStaffMessages(message.peer))));
  if (!list.childElementCount) list.append(paragraph('No messages yet.'));
}
async function refreshHomeSessions() {
  const sessions=await request('live/sessions');
  const list=staffEl('homeSessions');
  const available=sessions.filter(session => !session.started_at).slice(0,4);
  const signature=JSON.stringify(available);
  if(signature===staffSessionsVersion) return;
  staffSessionsVersion=signature;
  list.replaceChildren(...available.map(session => staffFeedButton(session.session_name,
    staffDate.format(new Date(session.scheduled_for))+' · '+session.host_name+(session.invited?' · You’re invited':''),
    () => staffPanel('liveSessionsPanel'))));
  if (!list.childElementCount) list.append(paragraph('No upcoming sessions.'));
}
async function refreshAnnouncements() {
  const records=await request('announcements');
  const signature=JSON.stringify(records);
  if (signature===staffNoticesVersion) return;
  staffNoticesVersion=signature;
  const list=staffEl('announcementsList');
  list.replaceChildren(...records.map(item => {
    const card=document.createElement('details'), title=document.createElement('summary');
    title.textContent=item.title;
    card.append(title,paragraph(item.author+' · '+staffDate.format(new Date(item.published_at))),paragraph(item.body));
    return card;
  }));
  if (!list.childElementCount) list.append(paragraph('No announcements yet.'));
}
async function loadStaffHome() {
  if (!current || document.hidden || staffHomeBusy) return;
  staffHomeBusy=true;
  const first=!staffEl('homeMessages').childElementCount;
  const jobs=[['homeMessages',refreshMessageSummary]];
  if (!staffEl('personal').hidden) jobs.push(['homeSessions',refreshHomeSessions],['announcementsList',refreshAnnouncements]);
  try {
    await Promise.all(jobs.map(async ([target,load]) => {
      try { await load(); }
      catch (error) {
        if (error.status===401) location.replace('/api/account/sign-in');
        if (first || !staffEl(target).childElementCount) staffEl(target).replaceChildren(paragraph(error.message));
      }
    }));
  } finally { staffHomeBusy=false; }
}
function showStaffMessages(account) {
  pendingStaffPeer=account;
  staffPanel('messagesPanel');
}
staffEl('homeOpenSessions').onclick=() => staffPanel('liveSessionsPanel');
staffEl('homeOpenMessages').onclick=() => showStaffMessages();
staffEl('openUnreadMessages').onclick=() => showStaffMessages();
staffEl('profileMenuLink').onclick=() => {staffPanel('staffProfile');showProfileSection('profileDetails');};
staffEl('settingsMenuLink').onclick=() => {staffPanel('staffProfile');showProfileSection('profileSecurity');};
staffEl('menuLogout').onclick=() => staffEl('logout').click();
staffEl('sidebarToggle').onclick=() => {
  const next=staffEl('sidebarToggle').getAttribute('aria-expanded')!=='true';
  staffEl('sidebarToggle').setAttribute('aria-expanded',String(next));
  staffEl('staffSidebar').classList.toggle('mobile-open',next);
};
const desktopSidebarToggle=staffEl('desktopSidebarToggle');
function setDesktopSidebar(collapsed) {
  document.body.classList.toggle('sidebar-collapsed',collapsed);
  desktopSidebarToggle.textContent=collapsed?'›':'‹';
  desktopSidebarToggle.setAttribute('aria-expanded',String(!collapsed));
  const label=collapsed?'Expand sidebar':'Collapse sidebar';
  desktopSidebarToggle.title=label;
  desktopSidebarToggle.setAttribute('aria-label',label);
  staffEl('staffSidebar').querySelector('.workspace-nav').inert=collapsed && matchMedia('(min-width:761px)').matches;
}
try {setDesktopSidebar(localStorage.getItem('nhih-sidebar-collapsed')==='true');}catch {}
desktopSidebarToggle.onclick=()=>{
  const collapse=!document.body.classList.contains('sidebar-collapsed');
  setDesktopSidebar(collapse);
  try {localStorage.setItem('nhih-sidebar-collapsed',String(collapse));}catch {}
};
matchMedia('(min-width:761px)').addEventListener('change',()=>setDesktopSidebar(document.body.classList.contains('sidebar-collapsed')));
for (const menu of [staffEl('staffProfileMenu'),staffEl('staffNotifications')]) {
  document.addEventListener('click',event => {
    if (!menu.contains(event.target)) menu.open=false;
  });
  menu.addEventListener('keydown',event => {
    if (event.key==='Escape') {menu.open=false;menu.querySelector('summary').focus();}
  });
}
try { staffEl('showHeaderBadge').checked=localStorage.getItem('nhih-header-badge')!=='off'; } catch {}
staffEl('showHeaderBadge').onchange=() => {
  try { localStorage.setItem('nhih-header-badge',staffEl('showHeaderBadge').checked?'on':'off'); } catch {}
  showStaffUnread(staffUnread);
};
staffEl('newAnnouncement').onclick=() => {staffEl('announcementForm').hidden=!staffEl('announcementForm').hidden;};
staffEl('announcementForm').onsubmit=async event => {
  event.preventDefault();
  event.submitter.disabled=true;
  try {
    await request('announcements',{title:staffEl('announcementTitle').value,body:staffEl('announcementBody').value});
    event.target.reset();
    await refreshAnnouncements();
    staffEl('announcementForm').hidden=true;
  } catch(error) {staffEl('announcementStatus').textContent=error.message;}
  finally {event.submitter.disabled=false;}
};
setInterval(loadStaffHome,30000);
document.addEventListener('visibilitychange',loadStaffHome);
`
