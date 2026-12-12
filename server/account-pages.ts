import { onboardingAdminMarkup, onboardingMarkup, onboardingScript, onboardingStyles } from './staff-onboarding-ui'
import { directCallsMarkup, directCallsStyles, directCallsScript } from './direct-calls-ui'
import { hubFeedMarkup, hubFeedStyles, hubFeedScript } from './hub-feed-ui'
import { googleWorkspaceMarkup, googleWorkspaceStyles, googleWorkspaceScript } from './google-workspace-ui'
import { messagesMarkup, messagesScript } from './messages-ui'
import { staffProfileMarkup, staffProfileScript } from './staff-profile-ui'
import { staffHomeMarkup, staffHomeScript, staffIcon } from './staff-home-ui'
import { personalFilesMarkup, personalFilesScript } from './personal-files-ui'
import { connectStyles } from './connect-layout'
import { liveRoomMarkup, liveRoomScript } from "./live-room-ui"
export function accountPage(activate:boolean, workspacePage=false, googleConfig={clientId:'', pickerKey:'', projectNumber:''}) {
return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,interactive-widget=resizes-content"><meta name="referrer" content="no-referrer"><title>NHIH Staff Access</title><style>
*{box-sizing:border-box}body{margin:0;background:#f3f4f0;color:#203540;font:16px system-ui,sans-serif}main{max-width:460px;margin:8vh auto;padding:28px;background:white;border:1px solid #dce2df;border-radius:16px}header{border-bottom:1px solid #ddd;padding-bottom:20px}small{letter-spacing:1.5px;color:#536b65}h1{font:32px Georgia;margin:12px 0}label{display:block;margin:18px 0 6px;font-weight:600}input,button{width:100%;padding:13px;border:1px solid #bcc9c4;border-radius:8px;font:inherit}button{background:#164b42;color:white;margin-top:22px;cursor:pointer}button:disabled{opacity:.6}body.workspace main{max-width:1080px} .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}.tile{border:1px solid #dce2df;border-radius:12px;padding:18px;background:#f7f8f5}.tile h3{margin:0 0 10px}.tile p{font-size:14px}.tile button{margin-top:8px}#conversation{max-height:300px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}select,textarea{width:100%;font:inherit;padding:12px;border:1px solid #bcc9c4;border-radius:8px}p{line-height:1.5}a{color:#164b42}@media(max-width:500px){main{margin:20px 12px;padding:22px}}#chat{margin-top:24px;border:1px solid #dce2df;border-radius:14px;overflow:hidden;background:#eef3ef}#chat>h2{margin:0;padding:18px;background:#164b42;color:white}.chatlayout{display:grid;grid-template-columns:230px minmax(0,1fr)}.chatlist{padding:14px;background:white;border-right:1px solid #dce2df}.chatmain{padding:16px;min-width:0}.chatlist button{background:#edf3ef;color:#203540;text-align:left;margin:5px 0;font-size:14px}.chatlist button.selected{background:#164b42;color:white}.bubble{padding:10px 14px;background:white;border-radius:12px 12px 12px 3px;max-width:85%;width:fit-content;margin:8px 0}.bubble.mine{margin-left:auto;background:#d4e9db;border-radius:12px 12px 3px 12px}.bubble small{display:block;letter-spacing:0;font-size:11px;margin-top:5px}.composer{display:flex;gap:8px;align-items:center}.composer button,.emojirow button{width:auto;margin:0;padding:10px}.composer textarea{flex:1;min-width:0}.emojirow{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0}.emojirow button{background:white;color:#203540;border:1px solid #dce2df}#conversation{min-height:260px;max-height:420px}.chatlist input{font-size:14px}@media(max-width:650px){.chatlayout{grid-template-columns:1fr}.chatlist{border-right:0;border-bottom:1px solid #dce2df}.chatlist #people{max-height:150px;overflow:auto}}[hidden]{display:none!important}
${connectStyles}
${directCallsStyles}
${hubFeedStyles}
${googleWorkspaceStyles}
${onboardingStyles}</style></head><body${workspacePage?' class="workspace"':' class="staff-auth"'}><button type="button" id="authTheme" class="staff-theme" data-staff-theme${workspacePage?' hidden':''}><span class="theme-icon" aria-hidden="true"></span><span class="theme-label"></span></button><main><header${workspacePage?' hidden':''}><img class="staff-login-logo" src="/desk-logo.jpg" alt="Ministry of Health emblem"><small>MINISTRY OF HEALTH · SIERRA LEONE</small><h1 id="productName">NHIH Staff Access</h1><p>National Health Information Hub</p></header><h2 id="accessHeading"${workspacePage?' hidden':''}>${activate?'Activate your account':'Sign in'}</h2><p id="accessIntro"${workspacePage?' hidden':''}>${workspacePage?'':activate?'Choose your own username and a password of at least 12 characters.':'Use your individual staff credentials.'}</p><form id="form" novalidate${workspacePage?' hidden':''}><label for="username">${activate?'Username':'Username or Email'}</label><input id="username" autocomplete="username" required minlength="3" maxlength="${activate?100:254}" placeholder="${activate?'Choose a username':'Enter your username or email'}"><p id="usernameError" class="credential-field-error" hidden></p><label for="password">Password</label><div class="staff-password-field"><input id="password" type="password" autocomplete="${activate?'new-password':'current-password'}" required minlength="${activate?12:1}" maxlength="1024" placeholder="Enter your password"><button type="button" id="revealPassword" aria-pressed="false">Show</button></div><p id="passwordError" class="credential-field-error" hidden></p>${activate?'<label for="confirm">Confirm password</label><input id="confirm" type="password" autocomplete="new-password" maxlength="1024" required><p id="confirmError" class="credential-field-error" hidden></p>':'<div class="staff-login-options"><label><input type="checkbox" id="rememberLogin"> Remember username or email</label><button type="button" id="forgotPassword">Forgot password?</button></div>'}<button id="submit">${activate?'Activate account':'Sign in'}</button></form><details id="staffLoginHelp"${workspacePage?' hidden':''}><summary>Need help accessing your account?</summary><p>Contact your NHIH system administrator to request help with your Staff Access account.</p></details><p id="status" role="status" aria-live="polite"></p><section id="profile" hidden><header class="connect-identity">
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
</header><aside id="staffSidebar"><button type="button" id="desktopSidebarToggle" aria-expanded="true" aria-label="Collapse sidebar" aria-controls="staffSidebar" title="Collapse sidebar">‹</button><nav class="workspace-nav" aria-label="Staff workspace"><span class="connect-nav-label">Workspace</span><button type="button" data-panel="personal" aria-current="true">${staffIcon('workspace')}My Workspace</button><button type="button" data-panel="teamPanel">${staffIcon('team')}Team Workspace</button><button type="button" data-panel="liveSessionsPanel">${staffIcon('live')}Live Sessions</button><button type="button" data-panel="messagesPanel">${staffIcon('messages')}Messages<span id="messagesBadge" class="staff-badge" hidden></span></button><button type="button" data-panel="filesPanel">${staffIcon('files')}Files</button><span class="connect-nav-label connect-account-label">Account</span><button type="button" data-panel="staffProfile">${staffIcon('settings')}Settings</button><button type="button" data-panel="groupManagement" hidden>${staffIcon('team')}Group Management</button><button type="button" data-panel="admin" hidden>${staffIcon('settings')}Hub Management</button></nav><button id="logout" type="button">${staffIcon('logout')}Sign out</button></aside><div class="connect-content" id="workspaceContent" role="region" aria-label="Workspace content" tabindex="0"><div class="tiles workspace-panels"><article class="tile" id="personal">
<div class="workspace-breadcrumb">Workspace <span aria-hidden="true">/</span> <strong>Overview</strong></div>
<div class="workspace-welcome">
  <div><h2 id="workspaceWelcome">My Workspace</h2><p>Manage your tasks, team work, sessions and files.</p></div>
  <div class="workspace-group-box">${staffIcon('team')}<span>Functional groups</span><div id="workspaceGroups"></div></div>
</div>
<section class="workspace-card onboarding-plan" aria-labelledby="actionInboxTitle">
  <h3 id="actionInboxTitle">Action inbox</h3>
  <p id="actionInboxStatus" role="status">Loading your open tasks…</p>
  <ul id="actionInboxItems"></ul>
  <div><button type="button" id="actionInboxMessages">Open messages</button></div>
</section>
${hubFeedMarkup}
${onboardingMarkup}
<section class="workspace-card">
  <div class="workspace-card-heading"><h3>${staffIcon('workspace')} My Tasks</h3><button type="button" id="showAllAssignedTasks" class="workspace-text-button" hidden>View all →</button></div>
  <div class="workspace-task-head" hidden id="workspaceTaskHead"><span>Task</span><span>Status</span><span>Last recorded</span></div>
  <div id="operationsTasks" class="work-list" aria-live="polite"></div>
</section>
<section class="workspace-card">
  <div class="workspace-card-heading"><h3>${staffIcon('team')} Team Workspace assignments</h3></div>
  <div id="personalTasks" class="work-list workspace-team-tasks" aria-live="polite"></div>
</section>
${googleWorkspaceMarkup}
<section class="workspace-card" id="workspaceFilesSlot">${personalFilesMarkup}</section>
${staffHomeMarkup}</article>
<article class="tile" id="filesPanel" hidden><div id="dedicatedFilesSlot"></div></article><article class="tile" id="staffProfile" hidden>${staffProfileMarkup}</article><article class="tile" id="teamPanel" hidden><div class="team-page-heading"><div><h2>Team Workspace</h2><label for="teamGroup">Functional group</label><select id="teamGroup"></select></div>
<div class="team-actions"><button id="showTask" type="button" hidden>New task</button><button id="showDocument" type="button" hidden>Share document link</button><button type="button" id="openLiveSessions">Live sessions</button></div></div>
<p id="team" hidden></p><p id="teamStatus" role="status"></p><p id="teamOverview"></p><section id="teamSession" aria-label="Upcoming or active live session" hidden></section>
<form id="teamTaskForm" hidden><label for="taskTitle">Deliverable</label><input id="taskTitle" maxlength="200" required><label for="taskOwner">Assignee</label><select id="taskOwner" required></select><label for="taskDue">Due date</label><input id="taskDue" type="date" required><button>Create task</button></form>
<form id="teamDocumentForm" hidden><label for="documentTitle">Document title</label><input id="documentTitle" maxlength="200" required><label for="documentUrl">HTTPS document link</label><input id="documentUrl" type="url" maxlength="2048" required><label for="documentTask">Related task</label><select id="documentTask"></select><button>Share link</button></form>
<section id="workingSession" hidden><h3 id="sessionTitle">Working session</h3><p id="sessionPurpose"></p>
<div id="sessionTools" class="team-actions" aria-label="Task filters"></div><p id="sessionFilter" role="status"></p>
<div class="connect-table" role="region" aria-label="Team task queue" tabindex="0" hidden><table><thead><tr><th scope="col">Task</th><th scope="col">Owner</th><th scope="col">Due date</th><th scope="col">Status</th><th scope="col">Next action</th></tr></thead><tbody id="teamQueue"></tbody></table></div>
<p id="teamQueueEmpty" hidden>No tasks match this filter.</p><div id="teamTasks" class="work-list"></div></section>
<div id="teamResources" class="team-resources" hidden>
<details id="teamRoster" open hidden><summary id="rosterTitle">Team roster</summary><div id="rosterMembers" class="work-list"></div></details>
<section><h3>Shared document links</h3><div id="teamDocuments" class="work-list"></div></section></div><div id="teamFilesSlot" hidden></div></article><article class="tile" id="liveSessionsPanel" hidden>${liveRoomMarkup}</article><article class="tile" id="groupManagement" hidden><h2>Functional group membership</h2><p>Import enabled staff accounts into All NHIH Staff so that tasks can be assigned before organizing functional groups.</p><button id="importStaffRoster" type="button">Import NHIH staff roster</button><h3>Staff roster</h3><label for="departmentFilter">Department group</label><select id="departmentFilter"><option value="">All departments</option></select><div class="connect-table" role="region" aria-label="Staff roster" tabindex="0"><table><thead><tr><th scope="col">Staff member</th><th scope="col">Department</th><th scope="col">Suggested group</th><th scope="col">Staff Access</th></tr></thead><tbody id="staffDepartmentRoster"></tbody></table></div><form id="groupMembershipForm"><label for="membershipGroup">Functional group</label><select id="membershipGroup" required></select><label for="membershipStaff">Staff account</label><select id="membershipStaff" required></select><button id="addGroupMember" disabled>Add to group</button></form><p id="membershipStatus" role="status"></p><h3>Group members</h3><ul id="membershipRoster"></ul></article><article class="tile" id="admin" hidden><h2>Hub Management</h2><p>Staff onboarding and account administration.</p>${onboardingAdminMarkup}<button id="openInvite" type="button">Invite Staff</button><form id="inviteForm" hidden><label for="inviteMember">Staff member</label><select id="inviteMember" required></select><label for="inviteEmail">Email</label><input id="inviteEmail" type="email" maxlength="254" required><label for="inviteGroup">Functional group</label><input id="inviteGroup" maxlength="100" required><div class="team-actions invite-actions"><button id="createInvite" type="submit" value="link">Generate link</button><button id="emailInvite" type="submit" value="email">Send invitation email</button></div><div id="inviteResult" hidden><strong>Invitation link ready</strong><button type="button" id="copyInvite">Copy link</button></div><p id="inviteStatus" role="status"></p></form></article>${messagesMarkup}${directCallsMarkup}</div></div></section></main><script>
const activation=${activate};const isWorkspace=${workspacePage};const token=location.hash.slice(1);history.replaceState(null,'',location.pathname);const form=document.getElementById('form'),status=document.getElementById('status'),submit=document.getElementById('submit'),profile=document.getElementById('profile');async function request(path,body){const r=await fetch('/api/account/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Object.assign(Error(r.status===500?'Service unavailable':data.error||'Request failed'),{status:r.status});return data}let current;function show(data){if(!isWorkspace){location.replace('/staff/workspace');return}current=data;document.querySelector('[data-panel=groupManagement]').hidden=!data.roles.includes('operations_manager');document.body.classList.add('workspace');document.getElementById('productName').textContent='NHIH Connect';document.getElementById('accessHeading').hidden=true;document.getElementById('accessIntro').hidden=true;document.getElementById('team').textContent=data.groups.join(', ');document.querySelector('[data-panel=admin]').hidden=!data.roles.includes('super_admin');document.getElementById('personalGroups').textContent=data.groups.join(', ')||'No group assigned';document.getElementById('team').textContent=data.groups.length?'Your functional groups: '+data.groups.join(', '):'No team assigned.';form.hidden=true;profile.hidden=false;document.getElementById('name').textContent=data.full_name;document.getElementById('role').textContent=data.job_title;document.getElementById('mobileStaffName').textContent=data.full_name;document.getElementById('mobileStaffRole').textContent=data.job_title;document.getElementById('workspaceWelcome').textContent='Welcome back, '+data.full_name;const groupList=document.getElementById('workspaceGroups');groupList.replaceChildren(...(data.groups.length?data.groups:['No group assigned']).map(group=>{const chip=document.createElement('span');chip.textContent=group;return chip}));document.getElementById('newAnnouncement').hidden=!data.roles.some(role=>['operations_manager','super_admin'].includes(role));status.textContent='';refreshHubFeed();void loadOnboarding();loadWorkspace();void loadStaffProfile()}
function credentialFeedback(ids,output) {
  const fields=ids.map(id=>document.getElementById(id));
  function fieldError(field,message) {
    const hint=document.getElementById(field.id+'Error');
    hint.textContent=message;
    hint.hidden=!message;
    if(message){
      field.setAttribute('aria-invalid','true');
      field.setAttribute('aria-describedby',hint.id);
    }else{
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
  }
  function showErrors(errors) {
    for(const field of fields)fieldError(field,errors[field.id]||'');
    fields.find(field=>errors[field.id])?.focus();
  }
  function setStatus(message,error=false) {
    output.classList.toggle('credential-error-status',error);
    output.textContent=message;
  }
  for(const field of fields)field.addEventListener('input',()=>{
    fieldError(field,'');
    if(output.classList.contains('credential-error-status'))setStatus('');
  });
  function clearMatchingError(id,message) {
    const field=fields.find(field=>field.id===id);
    if(field&&document.getElementById(id+'Error').textContent===message)fieldError(field,'');
  }
  return {showErrors,setStatus,clearMatchingError};
}
const credentialBytes=value=>new TextEncoder().encode(value).length;
const loginUser=document.getElementById('username');
const loginPassword=document.getElementById('password');
const activationConfirmation=document.getElementById('confirm');
const loginFeedback=credentialFeedback(activation?['username','password','confirm']:['username','password'],status);
const loginCredentialError='Incorrect username, email, or password.';
loginUser.addEventListener('input',()=>loginFeedback.clearMatchingError('password',loginCredentialError));
if(activation)loginPassword.addEventListener('input',()=>loginFeedback.clearMatchingError('confirm','Passwords do not match.'));
if(activation&&!/^[A-Za-z0-9_-]{43}$/.test(token)){
  submit.disabled=true;
  loginFeedback.setStatus('Open a valid invitation link.',true);
}
form.onsubmit=async event=>{
  event.preventDefault();
  if(submit.disabled)return;
  const username=loginUser.value.trim(),password=loginPassword.value;
  const errors={};
  if(!username)errors.username=activation?'Enter a username.':'Enter your username or email.';
  else if(activation&&!/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,99}$/.test(username))
    errors.username='Use 3 to 100 letters, numbers, dots, underscores or hyphens, starting with a letter or number.';
  else if(!activation&&(username.length<3||username.length>254))errors.username='Enter a valid username or email.';
  if(!password)errors.password='Enter your password.';
  else if(activation&&password.length<12)errors.password='Use at least 12 characters.';
  else if(credentialBytes(password)>1024)errors.password='Enter a shorter password.';
  if(activation){
    if(!activationConfirmation.value)errors.confirm='Confirm your password.';
    else if(password!==activationConfirmation.value)errors.confirm='Passwords do not match.';
  }
  loginFeedback.setStatus('');
  loginFeedback.showErrors(errors);
  if(Object.keys(errors).length)return;
  submit.disabled=true;
  try{
    if(activation){
      await request('activate',{token,username,password});
      form.reset();
      form.hidden=true;
      loginFeedback.setStatus('Account activated. ');
      const link=document.createElement('a');
      link.href='/api/account/sign-in';
      link.textContent='Continue to sign in';
      status.append(link);
    }else{
      const account=await request('login',{username,password});
      try{
        if(document.getElementById('rememberLogin')?.checked)localStorage.setItem('nhih-staff-login',username);
        else localStorage.removeItem('nhih-staff-login');
      }catch{}
      show(account);
      form.reset();
    }
  }catch(error){
    if(!activation&&error.status===401){
      if(loginUser.value.trim()===username&&loginPassword.value===password)loginFeedback.showErrors({password:loginCredentialError});
      else loginFeedback.setStatus(loginCredentialError,true);
    }else loginFeedback.setStatus(error.message,true);
  }finally{submit.disabled=false;}
};
document.getElementById('logout').onclick=async()=>{try{await request('logout',{});location.replace('/api/account/sign-in')}catch(e){status.textContent=e.message}};

let pendingStaffPeer;
${onboardingScript}
const workspaceButtons = [...document.querySelectorAll('.workspace-nav button')];
for (const button of workspaceButtons) {
  button.onclick = () => {
    const changedPanel = button.getAttribute('aria-current') !== 'true';
    document.getElementById('staffProfileMenu').open = false;
    document.getElementById('staffNotifications').open = false;
    document.getElementById('staffSidebar').classList.remove('mobile-open');
    document.getElementById('sidebarToggle').setAttribute('aria-expanded','false');
    for (const item of workspaceButtons) {
      const selected = item === button;
      document.getElementById(item.dataset.panel).hidden = !selected;
      item.setAttribute('aria-current', String(selected));
    }
    if (changedPanel) document.getElementById('workspaceContent').scrollTop = 0;
    if (button.dataset.panel === 'admin') void loadOnboardingAdmin();
    if (['personal','filesPanel'].includes(button.dataset.panel)) {
      document.getElementById(button.dataset.panel==='personal'?'workspaceFilesSlot':'dedicatedFilesSlot')
        .append(document.getElementById('personalFiles'));
      useFileWorkspace('');
    }
    if (button.dataset.panel === 'personal') {
      loadOperationsTasks();
      loadPersonalFiles();
      loadStaffHome();
      refreshHubFeed();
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
      clearInvitationLink();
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
let selectedTeamFilter = 'All tasks';

function renderTeamQueue(container, tasks, today) {
  const queue = document.getElementById('teamQueue');
  const empty = document.getElementById('teamQueueEmpty');
  queue.closest('.connect-table').hidden = !tasks.length;
  empty.hidden = Boolean(tasks.length);
  container.replaceChildren();
  queue.replaceChildren();
  const dateFormat = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'short', timeZone:'UTC'});
  for (const task of [...tasks].sort((first, second) => first.due_on.localeCompare(second.due_on))) {
    const row = queue.insertRow();
    const title = document.createElement('strong');
    title.textContent = task.title;
    const titleCell = row.insertCell();
    titleCell.append(title);
    const latestUpdate = task.updates[0];
    if (latestUpdate?.note) {
      const note = paragraph(latestUpdate.note);
      note.className = 'team-queue-note';
      titleCell.append(note);
    }
    row.insertCell().textContent = task.owner;
    const due = document.createElement('time');
    due.dateTime = task.due_on;
    due.textContent = dateFormat.format(new Date(task.due_on));
    row.insertCell().append(due);
    const badge = document.createElement('span');
    badge.className = 'team-task-badge';
    badge.dataset.status = task.status;
    badge.textContent = task.status;
    const statusCell = row.insertCell();
    statusCell.append(badge);
    if (task.status !== 'Done' && task.due_on < today) statusCell.append(paragraph('Overdue'));
    const action = document.createElement('button');
    action.type = 'button';
    action.textContent = task.status === 'Blocked' ? 'Record action' : 'Open task';
    action.onclick = () => {
      renderTasks(container, [task]);
      const details = container.querySelector('details');
      details.open = true;
      details.querySelector('summary').focus();
      details.scrollIntoView({block:'nearest'});
    };
    row.insertCell().append(action);
  }
}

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
  const filters = [['All tasks', () => true], ...actions];
  if (!filters.some(([title]) => title === selectedTeamFilter)) selectedTeamFilter = 'All tasks';
  for (const [title, filter] of filters) {
    const button = document.createElement('button');
    button.type = 'button';
    const matching = data.tasks.filter(filter);
    button.textContent = title + ' (' + matching.length + ')';
    button.setAttribute('aria-pressed', String(title === selectedTeamFilter));
    button.onclick = () => {
      for (const control of tools.children) control.setAttribute('aria-pressed', String(control === button));
      selectedTeamFilter = title;
      label.textContent = matching.length + ' tasks shown';
      renderTeamQueue(tasks, matching, today);
    };
    tools.append(button);
  }
  tools.querySelector('[aria-pressed=true]').click();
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
    details.dataset.taskId = String(task.id);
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

const inboxSources = new Map();
const inboxList = document.getElementById('actionInboxItems');
function updateActionInbox(source, tasks) {
  inboxSources.set(source, tasks);
  const items = [...inboxSources.values()].flat().sort((a,b) => a.due.localeCompare(b.due));
  const status = document.getElementById('actionInboxStatus');
  status.textContent = items.length ? items.length + ' open tasks · Earliest deadlines first' :
    inboxSources.size === 2 ? 'You have no open tasks.' : 'Loading your open tasks…';
  inboxList.replaceChildren();
  for (const task of items.slice(0,8)) {
    const item = document.createElement('li');
    const link = document.createElement('button');
    link.type = 'button';
    link.textContent = task.title + ' · ' + task.label;
    link.onclick = () => {
      if (task.container === 'operationsTasks') {
        allTasks = true;
        updateTaskVisibility();
      }
      const row = [...document.getElementById(task.container).querySelectorAll('details')]
        .find(detail => detail.dataset.taskId === String(task.id));
      if (row) {
        row.open = true;
        row.querySelector('summary').focus();
      }
    };
    item.append(link);
    inboxList.append(item);
  }
}
document.getElementById('actionInboxMessages')?.addEventListener('click', () => {
  document.querySelector('[data-panel="messagesPanel"]').click();
});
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
    updateActionInbox('operations', tasks.filter(task => task.status !== 'completed').map(task => ({
      id:task.id, title:task.title, due:task.dueDate || '', label:'Operations', container:'operationsTasks'
    })));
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
    updateActionInbox('team', data.tasks.filter(task => task.status !== 'Done').map(task => ({
      id:task.id, title:task.title, due:task.due_on || '', label:'Team Workspace', container:'personalTasks'
    })));
    if (!document.getElementById('teamPanel').hidden) await loadTeam();
  } catch (error) {
    personal.replaceChildren(paragraph(error.message));
  }
}

async function loadTeamSession(generation) {
  const panel = document.getElementById('teamSession');
  try {
    const sessions = await request('live/sessions');
    if (generation !== teamLoad) return;
    const session = sessions.find(item => item.started_at) || sessions.find(item => item.scheduled_for);
    if (!session) return;
    const row = liveLobbyRow(session);
    const button = row.querySelector('button') || document.createElement('button');
    if (!button.parentNode) {
      button.type = 'button';
      button.textContent = 'Open live sessions';
      row.append(button);
    }
    const open = button.onclick;
    button.onclick = () => {
      document.getElementById('openLiveSessions').click();
      if (open) void open();
    };
    panel.replaceChildren(row);
    panel.hidden = false;
  } catch {
    if (generation === teamLoad) panel.hidden = true;
  }
}

async function loadTeam() {
  const generation = ++teamLoad;
  const group = teamGroup.value;
  const filesSlot = document.getElementById('teamFilesSlot');
  filesSlot.hidden = true;
  document.getElementById('teamSession').hidden = true;
  const docs = document.getElementById('teamDocuments');
  const tasks = document.getElementById('teamTasks');
  const overview = document.getElementById('teamOverview');
  addTask.hidden = addDocument.hidden = true;
  teamTaskForm.hidden = teamDocumentForm.hidden = true;
  document.getElementById('teamRoster').hidden = true;
  document.getElementById('teamResources').hidden = true;
  document.getElementById('workingSession').hidden = true;
  docs.replaceChildren();
  tasks.replaceChildren();
  overview.textContent = '';
  teamStatus.textContent = group ? 'Loading team workspace…' : 'No functional group assigned.';
  if (!group) return;
  void loadTeamSession(generation);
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
    document.getElementById('teamResources').hidden = false;
    if (!document.getElementById('teamPanel').hidden) {
      filesSlot.append(document.getElementById('personalFiles'));
      filesSlot.hidden = false;
      useFileWorkspace(group);
      void loadPersonalFiles();
    }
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
  selectedTeamFilter = 'All tasks';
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
const inviteResult = document.getElementById('inviteResult');
const emailInvite = document.getElementById('emailInvite');
const copyInvite = document.getElementById('copyInvite');
let inviteLink = '';
let inviteVersion = 0;
function clearInvitationLink() {
  ++inviteVersion;
  inviteLink = '';
  inviteResult.hidden = true;
}
copyInvite.onclick = async () => {
  if (!inviteLink) return;
  const version = inviteVersion;
  try {
    await navigator.clipboard.writeText(inviteLink);
    if (version === inviteVersion) inviteStatus.textContent = 'Invitation link copied.';
  } catch {
    if (version === inviteVersion) inviteStatus.textContent = 'Clipboard unavailable. Allow clipboard access and try again.';
  }
};
const createInvite = document.getElementById('createInvite');
document.getElementById('openInvite').onclick = async () => {
  inviteForm.hidden = false;
  createInvite.disabled = emailInvite.disabled = true;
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
    createInvite.disabled = emailInvite.disabled = !staff.length;
  } catch (error) {
    inviteStatus.textContent = error.message;
  }
};
inviteForm.onsubmit = async event => {
  event.preventDefault();
  createInvite.disabled = emailInvite.disabled = true;
  clearInvitationLink();
  const version = inviteVersion;
  const emailInvitation = event.submitter === emailInvite;
  const email = document.getElementById('inviteEmail').value.trim();
  inviteStatus.textContent = '';
  try {
    const result = await request('invitations', {
      memberId: inviteMember.value,
      email,
      emailInvitation,
      group: document.getElementById('inviteGroup').value.trim()
    });
    if (version !== inviteVersion) return;
    inviteLink = new URL(result.path, location.origin).href;
    inviteResult.hidden = false;
    const delivery = emailInvitation
      ? (result.emailSubmitted ? 'Invitation submitted to Gmail for ' + email + '. ' : 'Email submission could not be confirmed. You can copy the link to share it privately. ')
      : '';
    inviteStatus.textContent = delivery + 'Link expires ' + new Date(result.expiresAt).toLocaleString() + '.';
  } catch (error) {
    inviteStatus.textContent = error.message;
  } finally {
    createInvite.disabled = emailInvite.disabled = false;
  }
};

${messagesScript}
${liveRoomScript}
${personalFilesScript}
const googleConfig = ${JSON.stringify(googleConfig).replaceAll('<','\\u003c')};
${googleWorkspaceScript}
${staffProfileScript}
${staffHomeScript}
${directCallsScript}
${hubFeedScript}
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
