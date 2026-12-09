import { staffProfileMarkup, staffProfileScript } from './staff-profile-ui'
import { staffHomeMarkup, staffHomeScript, staffIcon } from './staff-home-ui'
import { personalFilesMarkup, personalFilesScript } from './personal-files-ui'
import { connectStyles } from './connect-layout'
import { liveRoomMarkup, liveRoomScript } from "./live-room-ui"
export function accountPage(activate:boolean, workspacePage=false) {
return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>NHIH Staff Access</title><style>
*{box-sizing:border-box}body{margin:0;background:#f3f4f0;color:#203540;font:16px system-ui,sans-serif}main{max-width:460px;margin:8vh auto;padding:28px;background:white;border:1px solid #dce2df;border-radius:16px}header{border-bottom:1px solid #ddd;padding-bottom:20px}small{letter-spacing:1.5px;color:#536b65}h1{font:32px Georgia;margin:12px 0}label{display:block;margin:18px 0 6px;font-weight:600}input,button{width:100%;padding:13px;border:1px solid #bcc9c4;border-radius:8px;font:inherit}button{background:#164b42;color:white;margin-top:22px;cursor:pointer}button:disabled{opacity:.6}body.workspace main{max-width:1080px} .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}.tile{border:1px solid #dce2df;border-radius:12px;padding:18px;background:#f7f8f5}.tile h3{margin:0 0 10px}.tile p{font-size:14px}.tile button{margin-top:8px}#conversation{max-height:300px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}select,textarea{width:100%;font:inherit;padding:12px;border:1px solid #bcc9c4;border-radius:8px}p{line-height:1.5}a{color:#164b42}@media(max-width:500px){main{margin:20px 12px;padding:22px}}#chat{margin-top:24px;border:1px solid #dce2df;border-radius:14px;overflow:hidden;background:#eef3ef}#chat>h2{margin:0;padding:18px;background:#164b42;color:white}.chatlayout{display:grid;grid-template-columns:230px minmax(0,1fr)}.chatlist{padding:14px;background:white;border-right:1px solid #dce2df}.chatmain{padding:16px;min-width:0}.chatlist button{background:#edf3ef;color:#203540;text-align:left;margin:5px 0;font-size:14px}.chatlist button.selected{background:#164b42;color:white}.bubble{padding:10px 14px;background:white;border-radius:12px 12px 12px 3px;max-width:85%;width:fit-content;margin:8px 0}.bubble.mine{margin-left:auto;background:#d4e9db;border-radius:12px 12px 3px 12px}.bubble small{display:block;letter-spacing:0;font-size:11px;margin-top:5px}.composer{display:flex;gap:8px;align-items:center}.composer button,.emojirow button{width:auto;margin:0;padding:10px}.composer textarea{flex:1;min-width:0}.emojirow{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0}.emojirow button{background:white;color:#203540;border:1px solid #dce2df}#conversation{min-height:260px;max-height:420px}.chatlist input{font-size:14px}@media(max-width:650px){.chatlayout{grid-template-columns:1fr}.chatlist{border-right:0;border-bottom:1px solid #dce2df}.chatlist #people{max-height:150px;overflow:auto}}[hidden]{display:none!important}
${connectStyles}
</style></head><body${workspacePage?' class="workspace"':' class="staff-auth"'}><button type="button" id="authTheme" class="staff-theme" data-staff-theme${workspacePage?' hidden':''}><span class="theme-icon" aria-hidden="true"></span><span class="theme-label"></span></button><main><header${workspacePage?' hidden':''}><img class="staff-login-logo" src="/desk-logo.jpg" alt="Ministry of Health emblem"><small>MINISTRY OF HEALTH · SIERRA LEONE</small><h1 id="productName">NHIH Staff Access</h1><p>National Health Information Hub</p></header><h2 id="accessHeading"${workspacePage?' hidden':''}>${activate?'Activate your account':'Sign in'}</h2><p id="accessIntro"${workspacePage?' hidden':''}>${workspacePage?'':activate?'Choose your own username and a password of at least 12 characters.':'Use your individual staff credentials.'}</p><form id="form"${workspacePage?' hidden':''}><label for="username">${activate?'Username':'Username or Email'}</label><input id="username" autocomplete="username" required minlength="3" maxlength="${activate?100:254}" placeholder="${activate?'Choose a username':'Enter your username or email'}"><label for="password">Password</label><div class="staff-password-field"><input id="password" type="password" autocomplete="${activate?'new-password':'current-password'}" required minlength="${activate?12:1}" maxlength="1024" placeholder="Enter your password"><button type="button" id="revealPassword" aria-pressed="false">Show</button></div>${activate?'<label for="confirm">Confirm password</label><input id="confirm" type="password" autocomplete="new-password" required>':'<div class="staff-login-options"><label><input type="checkbox" id="rememberLogin"> Remember username or email</label><button type="button" id="forgotPassword">Forgot password?</button></div>'}<button id="submit">${activate?'Activate account':'Sign in'}</button></form><details id="staffLoginHelp"${workspacePage?' hidden':''}><summary>Need help accessing your account?</summary><p>Contact your NHIH system administrator to request help with your Staff Access account.</p></details><p id="status" role="status" aria-live="polite"></p><section id="profile" hidden><header class="connect-identity">
  <div class="staff-brand">
    <button type="button" id="sidebarToggle" aria-label="Toggle navigation" aria-expanded="false" aria-controls="staffSidebar">${staffIcon('menu')}</button>
    <img class="workspace-emblem" src="/desk-logo.jpg" alt=""><div class="connect-brand"><p>Ministry of Health · Sierra Leone</p><strong>NHIH Connect</strong><span class="workspace-brand-name">National Health Information Hub</span></div>
  </div>
  <div class="staff-header-actions"><button type="button" class="staff-theme" data-staff-theme><span class="theme-icon" aria-hidden="true"></span><span class="theme-label"></span></button>
    <details id="staffNotifications" class="staff-dropdown">
      <summary aria-label="Notifications">${staffIcon('bell')}<span id="headerUnread" class="staff-badge" hidden></span></summary>
      <div class="staff-dropdown-menu"><strong>Notifications</strong><p id="notificationText">No unread messages.</p><button id="openUnreadMessages" type="button">Open messages</button></div>
    </details>
    <details id="staffProfileMenu" class="staff-dropdown">
      <summary aria-label="Staff profile and settings"><span id="staffInitials" class="nhih-avatar" aria-label="Default NHIH avatar"><small>NHIH</small></span><img id="staffHeaderImage" alt="" hidden><span class="staff-header-name"><strong id="name"></strong><span id="role"></span></span><span aria-hidden="true">⌄</span></summary>
      <div class="staff-dropdown-menu"><div class="staff-mobile-identity"><strong id="mobileStaffName"></strong><p id="mobileStaffRole"></p></div><button id="profileMenuLink" type="button">Profile information</button><button id="settingsMenuLink" type="button">Account settings</button><button id="menuLogout" type="button">Sign out</button></div>
    </details>
  </div>
</header><aside id="staffSidebar"><nav class="workspace-nav" aria-label="Staff workspace"><span class="connect-nav-label">Workspace</span><button type="button" data-panel="personal" aria-current="true">${staffIcon('workspace')}My Workspace</button><button type="button" data-panel="teamPanel">${staffIcon('team')}Team Workspace</button><button type="button" data-panel="liveSessionsPanel">${staffIcon('live')}Live Sessions</button><button type="button" data-panel="messagesPanel">${staffIcon('messages')}Messages<span id="messagesBadge" class="staff-badge" hidden></span></button><button type="button" data-panel="filesPanel">${staffIcon('files')}Files</button><span class="connect-nav-label connect-account-label">Account</span><button type="button" data-panel="staffProfile">${staffIcon('settings')}Settings</button><button type="button" data-panel="groupManagement" hidden>${staffIcon('team')}Group Management</button><button type="button" data-panel="admin" hidden>${staffIcon('settings')}Hub Management</button></nav><button id="logout" type="button">${staffIcon('logout')}Sign out</button></aside><div class="connect-content"><div class="tiles workspace-panels"><article class="tile" id="personal">
<div class="workspace-breadcrumb">Workspace <span aria-hidden="true">/</span> <strong>Overview</strong></div>
<div class="workspace-welcome">
  <div><h2 id="workspaceWelcome">My Workspace</h2><p>Manage your tasks, team work, sessions and files.</p></div>
  <div class="workspace-group-box">${staffIcon('team')}<span>Functional groups</span><div id="workspaceGroups"></div></div>
</div>
<section class="workspace-card">
  <div class="workspace-card-heading"><h3>${staffIcon('workspace')} My Tasks</h3><button type="button" id="showAllAssignedTasks" class="workspace-text-button" hidden>View all →</button></div>
  <div class="workspace-task-head" hidden id="workspaceTaskHead"><span>Task</span><span>Status</span><span>Last recorded</span></div>
  <div id="operationsTasks" class="work-list" aria-live="polite"></div>
</section>
<section class="workspace-card">
  <div class="workspace-card-heading"><h3>${staffIcon('team')} Team Workspace assignments</h3></div>
  <div id="personalTasks" class="work-list workspace-team-tasks" aria-live="polite"></div>
</section>
<section class="workspace-card" id="workspaceFilesSlot">${personalFilesMarkup}</section>
${staffHomeMarkup}</article>
<article class="tile" id="filesPanel" hidden><h2>Files</h2><div id="dedicatedFilesSlot"></div></article><article class="tile" id="staffProfile" hidden>${staffProfileMarkup}</article><article class="tile" id="teamPanel" hidden><h2>Team Workspace</h2><p id="team"></p><label for="teamGroup">Functional group</label><select id="teamGroup"></select>
<button type="button" id="openLiveSessions">Open Live Sessions</button><p id="teamStatus" role="status"></p><p id="teamOverview"></p>
<section id="workingSession" hidden><h3 id="sessionTitle">Working session</h3><p id="sessionPurpose"></p>
<div id="sessionTools" class="team-actions"></div><p id="sessionFilter" role="status"></p></section>
<details id="teamRoster" open hidden><summary id="rosterTitle">Team roster</summary><div id="rosterMembers" class="work-list"></div></details>
<div class="team-actions"><button id="showTask" hidden>New task</button><button id="showDocument" hidden>Share document</button></div>
<form id="teamTaskForm" hidden><label for="taskTitle">Deliverable</label><input id="taskTitle" maxlength="200" required><label for="taskOwner">Assignee</label><select id="taskOwner" required></select><label for="taskDue">Due date</label><input id="taskDue" type="date" required><button>Create task</button></form>
<form id="teamDocumentForm" hidden><label for="documentTitle">Document title</label><input id="documentTitle" maxlength="200" required><label for="documentUrl">HTTPS document link</label><input id="documentUrl" type="url" maxlength="2048" required><label for="documentTask">Related task</label><select id="documentTask"></select><button>Share link</button></form>
<h3>Shared tasks</h3><div id="teamTasks" class="work-list"></div>
<h3>Documents</h3><div id="teamDocuments" class="work-list"></div></article><article class="tile" id="liveSessionsPanel" hidden>${liveRoomMarkup}</article><article class="tile" id="groupManagement" hidden><h2>Functional group membership</h2><p>Import enabled staff accounts into All NHIH Staff so that tasks can be assigned before organizing functional groups.</p><button id="importStaffRoster" type="button">Import NHIH staff roster</button><h3>Staff roster</h3><label for="departmentFilter">Department group</label><select id="departmentFilter"><option value="">All departments</option></select><div class="connect-table" role="region" aria-label="Staff roster" tabindex="0"><table><thead><tr><th scope="col">Staff member</th><th scope="col">Department</th><th scope="col">Suggested group</th><th scope="col">Staff Access</th></tr></thead><tbody id="staffDepartmentRoster"></tbody></table></div><form id="groupMembershipForm"><label for="membershipGroup">Functional group</label><select id="membershipGroup" required></select><label for="membershipStaff">Staff account</label><select id="membershipStaff" required></select><button id="addGroupMember" disabled>Add to group</button></form><p id="membershipStatus" role="status"></p><h3>Group members</h3><ul id="membershipRoster"></ul></article><article class="tile" id="admin" hidden><h2>Hub Management</h2><p>Staff onboarding and account administration.</p><button id="openInvite" type="button">Invite Staff</button><form id="inviteForm" hidden><label for="inviteMember">Staff member</label><select id="inviteMember" required></select><label for="inviteEmail">Email</label><input id="inviteEmail" type="email" maxlength="254" required><label for="inviteGroup">Functional group</label><input id="inviteGroup" maxlength="100" required><button id="createInvite">Generate invitation link</button><label for="inviteLink" id="inviteLinkLabel" hidden>Copy and share this link privately</label><input id="inviteLink" readonly hidden><p id="inviteStatus" role="status"></p></form></article><article class="tile" id="messagesPanel" hidden><h2>Messages</h2><p>Private conversations with active colleagues.</p><button id="connect">Open messages</button></article></div><section id="chat" hidden><h2>Conversations</h2><div class="chatlayout"><aside class="chatlist"><h3>Chats</h3><input id="searchPeople" placeholder="Search colleagues" aria-label="Search colleagues"><select id="peer" hidden></select><div id="people"></div></aside><div class="chatmain"><h3 id="chatName">Select a colleague</h3><button id="refresh">Refresh conversation</button><div id="conversation" aria-live="polite"></div><div id="emojirow" class="emojirow" hidden></div><div class="composer"><button id="emoji" aria-label="Choose emoji">😊</button><textarea id="message" aria-label="Message" placeholder="Type a message…" maxlength="4000" rows="2"></textarea><button id="send">Send</button></div><p id="chatStatus" role="status"></p></div></div></section></div></section></main><script>
const activation=${activate};const isWorkspace=${workspacePage};const token=location.hash.slice(1);history.replaceState(null,'',location.pathname);const form=document.getElementById('form'),status=document.getElementById('status'),submit=document.getElementById('submit'),profile=document.getElementById('profile');async function request(path,body){const r=await fetch('/api/account/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Object.assign(Error(r.status===500?'Service unavailable':data.error||'Request failed'),{status:r.status});return data}let current;function show(data){if(!isWorkspace){location.replace('/staff/workspace');return}current=data;document.querySelector('[data-panel=groupManagement]').hidden=!data.roles.includes('operations_manager');document.body.classList.add('workspace');document.getElementById('productName').textContent='NHIH Connect';document.getElementById('accessHeading').hidden=true;document.getElementById('accessIntro').hidden=true;document.getElementById('team').textContent=data.groups.join(', ');document.querySelector('[data-panel=admin]').hidden=!data.roles.includes('super_admin');document.getElementById('personalGroups').textContent=data.groups.join(', ')||'No group assigned';document.getElementById('team').textContent=data.groups.length?'Your functional groups: '+data.groups.join(', '):'No team assigned.';form.hidden=true;profile.hidden=false;document.getElementById('name').textContent=data.full_name;document.getElementById('role').textContent=data.job_title;document.getElementById('mobileStaffName').textContent=data.full_name;document.getElementById('mobileStaffRole').textContent=data.job_title;document.getElementById('workspaceWelcome').textContent='Welcome back, '+data.full_name;const groupList=document.getElementById('workspaceGroups');groupList.replaceChildren(...(data.groups.length?data.groups:['No group assigned']).map(group=>{const chip=document.createElement('span');chip.textContent=group;return chip}));document.getElementById('newAnnouncement').hidden=!data.roles.some(role=>['operations_manager','super_admin'].includes(role));status.textContent='';loadWorkspace();void loadStaffProfile()}if(activation&&!/^[A-Za-z0-9_-]{43}$/.test(token)){submit.disabled=true;status.textContent='Open a valid invitation link.'}form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{const username=document.getElementById('username').value.trim(),password=document.getElementById('password').value;if(activation){if(password!==document.getElementById('confirm').value)throw Error('Passwords do not match');await request('activate',{token,username,password});form.reset();form.hidden=true;status.textContent='Account activated. ';const a=document.createElement('a');a.href='/api/account/sign-in';a.textContent='Continue to sign in';status.append(a)}else{const account=await request('login',{username,password});try{const remember=document.getElementById('rememberLogin');if(remember?.checked)localStorage.setItem('nhih-staff-login',username);else localStorage.removeItem('nhih-staff-login')}catch{} show(account);form.reset()}}catch(e){status.textContent=e.message}finally{submit.disabled=false}};document.getElementById('logout').onclick=async()=>{try{await request('logout',{});location.replace('/api/account/sign-in')}catch(e){status.textContent=e.message}};

let pendingStaffPeer;
const workspaceButtons = [...document.querySelectorAll('.workspace-nav button')];
for (const button of workspaceButtons) {
  button.onclick = () => {
    document.getElementById('staffProfileMenu').open = false;
    document.getElementById('staffNotifications').open = false;
    document.getElementById('staffSidebar').classList.remove('mobile-open');
    document.getElementById('sidebarToggle').setAttribute('aria-expanded','false');
    for (const item of workspaceButtons) {
      const selected = item === button;
      document.getElementById(item.dataset.panel).hidden = !selected;
      item.setAttribute('aria-current', String(selected));
    }
    if (['personal','filesPanel'].includes(button.dataset.panel)) {
      document.getElementById(button.dataset.panel==='personal'?'workspaceFilesSlot':'dedicatedFilesSlot')
        .append(document.getElementById('personalFiles'));
    }
    if (button.dataset.panel === 'personal') {
      loadOperationsTasks();
      loadPersonalFiles();
      loadStaffHome();
    }
    if (button.dataset.panel === 'staffProfile') void loadStaffProfile();
    if (button.dataset.panel === 'filesPanel') loadPersonalFiles();
    if (button.dataset.panel === 'teamPanel') loadTeam();
    if (button.dataset.panel === 'liveSessionsPanel') loadLiveSessions();
    if (button.dataset.panel === 'groupManagement') loadMemberships();
    if (button.dataset.panel === 'messagesPanel') {
      void openConversations(pendingStaffPeer);
      pendingStaffPeer = undefined;
    } else document.getElementById('chat').hidden = true;
    if (button.dataset.panel !== 'admin') {
      document.getElementById('inviteLink').value = '';
      document.getElementById('inviteLink').hidden = true;
      document.getElementById('inviteLinkLabel').hidden = true;
    }
  };
}

const teamGroup = document.getElementById('teamGroup');
const teamStatus = document.getElementById('teamStatus');
const teamTaskForm = document.getElementById('teamTaskForm');
const teamDocumentForm = document.getElementById('teamDocumentForm');
const addTask = document.getElementById('showTask');
const addDocument = document.getElementById('showDocument');
let canAssign = false;
let teamLoad = 0;

function renderWorkingSession(data, tasks) {
  const panel = document.getElementById('workingSession');
  const tools = document.getElementById('sessionTools');
  const label = document.getElementById('sessionFilter');
  const today = new Date().toLocaleDateString('en-CA', {timeZone:'Africa/Freetown'});
  const open = task => task.status !== 'Done';
  const blocked = task => task.status === 'Blocked';
  const due = task => open(task) && task.due_on <= today;
  const mine = task => open(task) && task.owner_id === current.id;
  const linked = task => data.documents.some(doc => doc.task_id === task.id);
  const role = current.job_title.toLowerCase();
  let name = 'Team working session';
  let purpose = 'Review open work, record progress, and resolve blockers.';
  let actions = [['My open work', mine], ['Blockers', blocked]];
  if (/engineer|\\bict\\b|digital health/.test(role)) {
    name = 'Technical working session';
    purpose = 'Review active technical work, resolve blockers, and open supporting files.';
    actions = [['In progress', task => task.status === 'In progress'], ['Technical blockers', blocked], ['Tasks with files', linked]];
  } else if (/analyst|scientist|m&e|public health/.test(role)) {
    name = 'Analysis and review session';
    purpose = 'Review active analysis and find tasks with linked workbooks or reports.';
    actions = [['Analysis in progress', task => task.status === 'In progress'], ['Supporting files', linked], ['Blockers', blocked]];
  } else if (/operations|program lead/.test(role)) {
    name = 'Delivery working session';
    purpose = 'Review deadlines and blockers before coordinating the next round of work.';
    actions = [['Due or overdue', due], ['Escalations', blocked], ['My open work', mine]];
  }
  document.getElementById('sessionTitle').textContent = name;
  document.getElementById('sessionPurpose').textContent = purpose;
  tools.replaceChildren();
  for (const [title, filter] of [['All tasks', () => true], ...actions]) {
    const button = document.createElement('button');
    button.type = 'button';
    const matching = data.tasks.filter(filter);
    button.textContent = title + ' (' + matching.length + ')';
    button.setAttribute('aria-pressed', String(title === 'All tasks'));
    button.onclick = () => {
      for (const control of tools.children) control.setAttribute('aria-pressed', String(control === button));
      label.textContent = title + ' · ' + matching.length + ' shown';
      renderTasks(tasks, matching);
    };
    tools.append(button);
  }
  label.textContent = '';
  panel.hidden = false;
}

function renderTeamRoster(members) {
  const roster = document.getElementById('teamRoster');
  const list = document.getElementById('rosterMembers');
  document.getElementById('rosterTitle').textContent = 'Team roster (' + members.length + ')';
  list.replaceChildren();
  for (const member of members) {
    const row = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = member.full_name;
    row.append(name, paragraph(member.job_title + ' · ' + member.account_status));
    list.append(row);
  }
  if (!members.length) list.append(paragraph('No team members recorded.'));
  roster.hidden = false;
}

function setOptions(select, options) {
  select.replaceChildren(...options.map(([value, label]) => new Option(label, value)));
}

function paragraph(text) {
  const item = document.createElement('p');
  item.textContent = text;
  return item;
}

function renderTasks(container, tasks) {
  container.replaceChildren();
  if (!tasks.length) container.append(paragraph('No tasks yet.'));
  for (const task of tasks) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const today = new Intl.DateTimeFormat('en-CA', {timeZone:'Africa/Freetown'}).format(new Date());
    const overdue = container.id === 'personalTasks' && task.status !== 'Done' && task.due_on < today;
    details.classList.toggle('task-overdue', overdue);
    summary.textContent = task.title + ' · ' + (overdue ? 'Overdue' : task.status);
    details.append(summary, paragraph(task.owner + ' · Due ' + task.due_on));
    const form = document.createElement('form');
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Task status');
    setOptions(select, ['To do', 'In progress', 'Blocked', 'Done'].map(value => [value, value]));
    select.value = task.status;
    const note = document.createElement('textarea');
    note.setAttribute('aria-label', 'Progress note');
    note.placeholder = 'Add a progress note';
    note.maxLength = 2000;
    note.required = true;
    const submit = document.createElement('button');
    submit.textContent = 'Post update';
    const result = paragraph('');
    result.setAttribute('role', 'status');
    const tool = document.createElement('select');
    tool.setAttribute('aria-label', 'Progress update template');
    const role = current.job_title.toLowerCase();
    const templates = /engineer|ict|digital health/.test(role)
      ? [['Validation check', 'Dataset or system checked:\\nValidation result:\\nExceptions and next action:'],
         ['Technical handoff', 'Change completed:\\nHow to verify:\\nOpen issues:']]
      : /analyst|scientist|m&e|public health/.test(role)
        ? [['Evidence review', 'Source and reporting period:\\nFinding:\\nLimitations and follow-up:']]
        : [['Delivery review', 'Decision or progress:\\nNext action and owner:\\nDeadline or escalation:']];
    setOptions(tool, [['', 'Choose an update template'], ...templates.map(([label, value]) => [value, label])]);
    tool.onchange = () => {
      if (!tool.value) return;
      note.value = [note.value.trim(), tool.value].filter(Boolean).join('\\n\\n');
      tool.value = '';
      note.focus();
    };
    form.append(select, tool, note, submit, result);
    form.onsubmit = async event => {
      event.preventDefault();
      submit.disabled = true;
      try {
        await request('workspace/tasks/' + task.id + '/update', {status: select.value, note: note.value});
        await loadWorkspace();
      } catch (error) {
        result.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    };
    details.append(form);
    for (const update of task.updates) {
      details.append(paragraph(update.full_name + ' · ' + update.status + ' · ' +
        new Date(update.created_at).toLocaleString() + ' — ' + update.note));
    }
    container.append(details);
  }
}

let operationsTasksLoading = false;
let operationsTasksVersion, allTasks=false;
function updateTaskVisibility() {
  const rows=[...document.querySelectorAll('#operationsTasks details')];
  rows.forEach((row,index)=>{row.hidden=!allTasks&&index>=5;});
  const toggle=document.getElementById('showAllAssignedTasks');
  toggle.hidden=rows.length<=5;
  toggle.textContent=allTasks?'Show fewer ↑':'View all →';
  toggle.setAttribute('aria-expanded',String(allTasks));
}
document.getElementById('showAllAssignedTasks').onclick=()=>{allTasks=!allTasks;updateTaskVisibility();};
async function loadOperationsTasks() {
  if (!current || document.hidden || document.getElementById('personal').hidden || operationsTasksLoading) return;
  operationsTasksLoading = true;
  const list = document.getElementById('operationsTasks');
  try {
    const tasks = await request('workspace/operations-tasks');
    const version = JSON.stringify(tasks);
    if (version === operationsTasksVersion) return;
    const statuses = {
      not_started: 'Not started',
      in_progress: 'In progress',
      under_review: 'Under review',
      overdue: 'Overdue',
      completed: 'Completed'
    };
    const dueDate = new Intl.DateTimeFormat('en-GB', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Freetown'
    });
    const expanded = new Set([...list.querySelectorAll('details[open]')].map(item => item.dataset.taskId));
    list.replaceChildren();
    document.getElementById('workspaceTaskHead').hidden=!tasks.length;
    if (!tasks.length) list.append(paragraph('No Dashboard or Command Desk tasks assigned to you.'));
    for (const task of tasks) {
      const details = document.createElement('details');
      details.dataset.taskId = task.id;
      details.open = expanded.has(task.id);
      details.classList.toggle('task-overdue', task.status === 'overdue');
      const title = document.createElement('summary');
      const name = document.createElement('span');
      name.textContent = task.title;
      const taskStatus = document.createElement('span');
      taskStatus.className = 'connect-task-status ' + task.status;
      taskStatus.textContent = statuses[task.status] || task.status;
      const recorded=document.createElement('time');
      recorded.className='workspace-task-date';
      if (task.recordedAt) {
        recorded.dateTime=task.recordedAt;
        recorded.textContent=dueDate.format(new Date(task.recordedAt));
      } else recorded.textContent='—';
      title.append(name, taskStatus, recorded);
      details.append(title);
      if (task.description) details.append(paragraph(task.description));
      details.append(paragraph(
        'Due ' + dueDate.format(new Date(task.dueDate)) + ' · ' +
        task.priority + ' priority · ' + task.progress + '% complete'
      ));
      list.append(details);
    }
    updateTaskVisibility();
    operationsTasksVersion = version;
  } catch (error) {
    operationsTasksVersion = undefined;
    list.replaceChildren(paragraph(error.message));
  } finally {
    operationsTasksLoading = false;
  }
}
setInterval(loadOperationsTasks, 30000);
document.addEventListener('visibilitychange', loadOperationsTasks);

async function loadWorkspace() {
  void loadOperationsTasks();
  void loadPersonalFiles();
  void loadStaffHome();
  const personal = document.getElementById('personalTasks');
  try {
    const data = await request('workspace');
    const previous = teamGroup.value;
    setOptions(teamGroup, data.groups.map(group => [group.id, group.name]));
    if (data.groups.some(group => group.id === previous)) teamGroup.value = previous;
    canAssign = data.canAssign;
    renderTasks(personal, data.tasks);
    if (!document.getElementById('teamPanel').hidden) await loadTeam();
  } catch (error) {
    personal.replaceChildren(paragraph(error.message));
  }
}

async function loadTeam() {
  const generation = ++teamLoad;
  const group = teamGroup.value;
  const docs = document.getElementById('teamDocuments');
  const tasks = document.getElementById('teamTasks');
  const overview = document.getElementById('teamOverview');
  addTask.hidden = addDocument.hidden = true;
  teamTaskForm.hidden = teamDocumentForm.hidden = true;
  document.getElementById('teamRoster').hidden = true;
  document.getElementById('workingSession').hidden = true;
  docs.replaceChildren();
  tasks.replaceChildren();
  overview.textContent = '';
  teamStatus.textContent = group ? 'Loading team workspace…' : 'No functional group assigned.';
  if (!group) return;
  try {
    const data = await request('workspace/' + group);
    if (generation !== teamLoad) return;
    teamStatus.textContent = '';
    overview.textContent = data.tasks.filter(task => task.status !== 'Done').length + ' open · ' +
      data.tasks.filter(task => task.status === 'Blocked').length + ' blocked · ' +
      data.documents.length + ' documents';
    const assignees = data.members.filter(member => member.assignable);
    addTask.hidden = !canAssign || !assignees.length;
    addDocument.hidden = false;
    setOptions(document.getElementById('taskOwner'), assignees.map(member => [member.id, member.full_name]));
    setOptions(document.getElementById('documentTask'), [['', 'No related task'], ...data.tasks.map(task => [task.id, task.title])]);
    renderTeamRoster(data.members);
    renderWorkingSession(data, tasks);
    renderTasks(tasks, data.tasks);
    if (!data.documents.length) docs.append(paragraph('No documents shared yet.'));
    for (const doc of data.documents) {
      const row = document.createElement('div');
      const link = document.createElement('a');
      link.textContent = doc.title;
      link.href = doc.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const task = data.tasks.find(candidate => candidate.id === doc.task_id);
      row.append(link, paragraph(doc.full_name + ' · ' + new Date(doc.created_at).toLocaleDateString() +
        (task ? ' · ' + task.title : '')));
      docs.append(row);
    }
  } catch (error) {
    if (generation === teamLoad) teamStatus.textContent = error.message;
  }
}

teamGroup.onchange = () => {
  teamTaskForm.reset();
  teamDocumentForm.reset();
  loadTeam();
};
addTask.onclick = () => { teamTaskForm.hidden = !teamTaskForm.hidden; };
addDocument.onclick = () => { teamDocumentForm.hidden = !teamDocumentForm.hidden; };
function bindTeamForm(form, route, payload) {
  form.onsubmit = async event => {
    event.preventDefault();
    const group = teamGroup.value;
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      await request('workspace/' + group + '/' + route, payload());
      form.reset();
      await loadWorkspace();
    } catch (error) {
      if (teamGroup.value === group) teamStatus.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
}
bindTeamForm(teamTaskForm, 'tasks', () => ({
  title: document.getElementById('taskTitle').value,
  owner: document.getElementById('taskOwner').value,
  due: document.getElementById('taskDue').value,
}));
bindTeamForm(teamDocumentForm, 'documents', () => ({
  title: document.getElementById('documentTitle').value,
  url: document.getElementById('documentUrl').value,
  task: document.getElementById('documentTask').value || null,
}));

const membershipGroup = document.getElementById('membershipGroup');
const departmentFilter = document.getElementById('departmentFilter');
const membershipStaff = document.getElementById('membershipStaff');
const membershipRoster = document.getElementById('membershipRoster');
const membershipStatus = document.getElementById('membershipStatus');
const addGroupMember = document.getElementById('addGroupMember');
const importStaffRoster = document.getElementById('importStaffRoster');
let groupDirectory;

function renderMemberships() {
  const memberIds = new Set(groupDirectory.memberships
    .filter(entry => entry.group_id === membershipGroup.value)
    .map(entry => entry.account_id));
  membershipRoster.replaceChildren();
  for (const member of groupDirectory.staff.filter(person => memberIds.has(person.id))) {
    const row = document.createElement('li');
    row.textContent = member.full_name + ' · ' + member.job_title;
    membershipRoster.append(row);
  }
  const selected = groupDirectory.groups.find(group => group.id === membershipGroup.value);
  const available = groupDirectory.staff.filter(person => person.assignable && !memberIds.has(person.id));
  available.sort((a, b) => Number(b.departmentGroup === selected?.name) - Number(a.departmentGroup === selected?.name));
  setOptions(membershipStaff, available.map(person => [person.id, person.full_name + ' · ' + (person.department || 'No department recorded')]));
  addGroupMember.disabled = !membershipGroup.value || !available.length;
}

function renderDepartmentRoster() {
  const roster = document.getElementById('staffDepartmentRoster');
  roster.replaceChildren();
  for (const person of groupDirectory.staff) {
    const department = person.departmentGroup || 'Needs department review';
    if (departmentFilter.value && departmentFilter.value !== department) continue;
    const row = document.createElement('tr');
    for (const value of [person.full_name, person.department || 'No department recorded', department, person.status]) {
      const cell = document.createElement('td');
      cell.textContent = value;
      row.append(cell);
    }
    roster.append(row);
  }
}
departmentFilter.onchange = () => {
  if (groupDirectory) renderDepartmentRoster();
};

async function loadMemberships(preferredGroup) {
  addGroupMember.disabled = true;
  membershipStatus.textContent = '';
  try {
    const previous = preferredGroup || membershipGroup.value;
    groupDirectory = await request('group-memberships');
    setOptions(membershipGroup, groupDirectory.groups.map(group => [group.id, group.name]));
    if (groupDirectory.groups.some(group => group.id === previous)) membershipGroup.value = previous;
    renderMemberships();
    const previousDepartment = departmentFilter.value;
    const departments = [...new Set(groupDirectory.staff.map(person => person.departmentGroup || 'Needs department review'))].sort();
    setOptions(departmentFilter, [['', 'All departments'], ...departments.map(name => [name, name])]);
    if (departments.includes(previousDepartment)) departmentFilter.value = previousDepartment;
    renderDepartmentRoster();
    return true;
  } catch (error) {
    groupDirectory = undefined;
    membershipRoster.replaceChildren();
    document.getElementById('staffDepartmentRoster').replaceChildren();
    membershipStatus.textContent = error.message;
  }
}

importStaffRoster.onclick = async () => {
  importStaffRoster.disabled = true;
  membershipStatus.textContent = 'Importing staff roster…';
  try {
    const result = await request('group-memberships/import-staff', {});
    const refreshed = await loadMemberships(result.id);
    show(await request('me'));
    if (refreshed) membershipStatus.textContent = result.added
      ? result.added + ' staff account(s) added to All NHIH Staff.'
      : 'All enabled staff accounts are already in All NHIH Staff.';
  } catch (error) {
    membershipStatus.textContent = error.message;
  } finally {
    importStaffRoster.disabled = false;
  }
};

membershipGroup.onchange = () => {
  if (groupDirectory) renderMemberships();
};
document.getElementById('groupMembershipForm').onsubmit = async event => {
  event.preventDefault();
  addGroupMember.disabled = true;
  try {
    const result = await request('group-memberships', {group: membershipGroup.value, account: membershipStaff.value});
    await loadMemberships(result.groupId);
    show(await request('me'));
    membershipStatus.textContent = result.added ? 'Staff account added to the group.' : 'Staff account already belongs to this group.';
  } catch (error) {
    membershipStatus.textContent = error.message;
    if (groupDirectory) renderMemberships();
  }
};

const inviteForm = document.getElementById('inviteForm');
const inviteMember = document.getElementById('inviteMember');
const inviteStatus = document.getElementById('inviteStatus');
const inviteLink = document.getElementById('inviteLink');
const inviteLinkLabel = document.getElementById('inviteLinkLabel');
const createInvite = document.getElementById('createInvite');
document.getElementById('openInvite').onclick = async () => {
  inviteForm.hidden = false;
  createInvite.disabled = true;
  inviteStatus.textContent = 'Loading staff profiles…';
  try {
    const staff = await request('invitations');
    inviteMember.replaceChildren();
    for (const person of staff) {
      const option = document.createElement('option');
      option.value = person.member_id;
      option.textContent = person.full_name + ' · ' + person.job_title;
      inviteMember.append(option);
    }
    inviteStatus.textContent = staff.length ? '' : 'All active staff already have accounts.';
    createInvite.disabled = !staff.length;
  } catch (error) {
    inviteStatus.textContent = error.message;
  }
};
inviteForm.onsubmit = async event => {
  event.preventDefault();
  createInvite.disabled = true;
  inviteLink.hidden = inviteLinkLabel.hidden = true;
  inviteLink.value = '';
  inviteStatus.textContent = '';
  try {
    const result = await request('invitations', {
      memberId: inviteMember.value,
      email: document.getElementById('inviteEmail').value.trim(),
      group: document.getElementById('inviteGroup').value.trim()
    });
    inviteLink.value = new URL(result.path, location.origin).href;
    inviteLink.hidden = inviteLinkLabel.hidden = false;
    inviteLink.select();
    inviteStatus.textContent = 'Link expires ' + new Date(result.expiresAt).toLocaleString() + '.';
  } catch (error) {
    inviteStatus.textContent = error.message;
  } finally {
    createInvite.disabled = false;
  }
};

const peer=document.getElementById('peer'),chatStatus=document.getElementById('chatStatus');async function chatRequest(path,body){const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),10000);try{const r=await fetch('/api/connect/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal:controller.signal,body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)throw Error(r.status===401?'Session expired. Sign in again.':r.status===403?'Messaging access rejected (403).': 'Messaging request failed ('+r.status+').');return await r.json()}catch(e){if(e.name==='AbortError')throw Error('Connection timed out. Delivery may be uncertain; refresh before retrying.');throw e}finally{clearTimeout(timeout)}}async function loadConversation(){const id=peer.value;if(!id)return;const rows=await chatRequest('messages/'+id);if(peer.value!==id||document.getElementById('chat').hidden)return;const box=document.getElementById('conversation');const oldScroll=box.scrollTop;box.replaceChildren();for(const m of rows.slice().reverse()){const p=document.createElement('p');p.className='bubble'+(m.sender_id===current.id?' mine':'');p.textContent=m.body;const stamp=document.createElement('small');stamp.textContent=new Date(m.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+(m.sender_id===current.id?(m.read_at?' · Read':' · Sent'):'');p.append(stamp);box.append(p)}if(rows.some(m=>m.recipient_id===current.id&&!m.read_at)){await chatRequest('read/'+id,{through:rows[0].id});if(peer.value===id){peopleList=peopleList.map(p=>p.id===id?{...p,unread:0}:p);renderPeople();void refreshMessageSummary().catch(()=>{})}}box.scrollTop=oldScroll;if(box.dataset.latest!==String(rows[0]?.id??'')){box.scrollTop=box.scrollHeight;box.dataset.latest=String(rows[0]?.id??'')}}async function safe(fn){try{chatStatus.textContent='';await fn()}catch(e){chatStatus.textContent=e.message}}function openConversations(account){return safe(async()=>{document.getElementById('chat').hidden=false;const list=await chatRequest('directory');if(document.getElementById('chat').hidden)return;peer.replaceChildren();for(const person of list){const o=document.createElement('option');o.value=person.id;o.textContent=person.full_name+' · '+person.job_title;peer.append(o)}peopleList=list;renderPeople();if(!list.length)chatStatus.textContent='No other active staff accounts yet.';else {if(list.some(person=>person.id===account))peer.value=account;document.getElementById('chatName').textContent=peer.selectedOptions[0].textContent;renderPeople();await loadConversation()}})}document.getElementById('connect').onclick=()=>openConversations();peer.onchange=()=>safe(loadConversation);document.getElementById('refresh').onclick=()=>safe(loadConversation);document.getElementById('send').onclick=()=>safe(async()=>{const button=document.getElementById('send'),input=document.getElementById('message');if(!peer.value)throw Error('Select a colleague before sending.');if(!input.value.trim())throw Error('Enter a message before sending.');button.disabled=true;chatStatus.textContent='Sending…';try{await chatRequest('messages/'+peer.value,{body:input.value.trim()});input.value='';chatStatus.textContent='Sent';await loadConversation()}finally{button.disabled=false}});
let peopleList=[];function renderPeople(){const box=document.getElementById('people');box.replaceChildren();const q=document.getElementById('searchPeople').value.toLowerCase();for(const person of peopleList.filter(p=>(p.full_name+' '+p.job_title).toLowerCase().includes(q))){const b=document.createElement('button');b.textContent=person.full_name+(person.unread?' · '+person.unread+' unread':'');b.className=peer.value===person.id?'selected':'';b.onclick=()=>safe(async()=>{peer.value=person.id;document.getElementById('chatName').textContent=person.full_name+' · '+person.job_title;renderPeople();await loadConversation()});box.append(b)}}document.getElementById('searchPeople').oninput=renderPeople;const emojirow=document.getElementById('emojirow');for(const emoji of ['😀','😂','😊','❤️','👍','👏','🙌','🔥','🎉','🙏','💯','✅','👀','💪','🤝','🚀']){const b=document.createElement('button');b.textContent=emoji;b.onclick=()=>{const input=document.getElementById('message');const start=input.selectionStart,end=input.selectionEnd;if(input.value.length-(end-start)+emoji.length<=4000){input.setRangeText(emoji,start,end,'end');input.focus()}};emojirow.append(b)}document.getElementById('emoji').onclick=()=>{emojirow.hidden=!emojirow.hidden;emojirow.style.display=emojirow.hidden?'none':'flex'};emojirow.style.display='none';
let polling=false;setInterval(async()=>{if(polling||!current||document.hidden||document.getElementById('chat').hidden)return;polling=true;try{const list=await chatRequest('directory');const selected=peer.value;peopleList=list;peer.replaceChildren();for(const person of list){const o=document.createElement('option');o.value=person.id;o.textContent=person.full_name+' · '+person.job_title;peer.append(o)}peer.value=list.some(p=>p.id===selected)?selected:(list[0]?.id??'');renderPeople();if(peer.value)await loadConversation();else{document.getElementById('chatName').textContent='Select a colleague';document.getElementById('conversation').replaceChildren()}}catch(e){chatStatus.textContent=e.message+' Automatic updates will retry.'}finally{polling=false}},3000);
${liveRoomScript}
${personalFilesScript}
${staffProfileScript}
${staffHomeScript}
document.getElementById('revealPassword').onclick = event => {
  const input=document.getElementById('password');
  const reveal=input.type==='password';
  input.type=reveal?'text':'password';
  event.currentTarget.textContent=reveal?'Hide':'Show';
  event.currentTarget.setAttribute('aria-pressed',String(reveal));
};
const forgotPassword=document.getElementById('forgotPassword');
if(forgotPassword) forgotPassword.onclick=()=>{
  const help=document.getElementById('staffLoginHelp');
  help.open=true;
  help.querySelector('summary').focus();
};
if(!isWorkspace&&!activation) {
  try{
    const remembered=localStorage.getItem('nhih-staff-login')||'';
    document.getElementById('username').value=remembered;
    document.getElementById('rememberLogin').checked=Boolean(remembered);
  }catch{}
}
if (!activation) request('me').then(show).catch(error => {
  if (isWorkspace && error.status===401) location.replace('/api/account/sign-in');
  else if (isWorkspace) status.textContent=error.message;
});
</script></body></html>`
}
