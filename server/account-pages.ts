import { personalFilesMarkup, personalFilesScript } from "./personal-files-ui"
import { liveRoomMarkup, liveRoomScript } from "./live-room-ui"
export function accountPage(activate:boolean) {
return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>NHIH Staff Access</title><style>
*{box-sizing:border-box}body{margin:0;background:#f3f4f0;color:#203540;font:16px system-ui,sans-serif}main{max-width:460px;margin:8vh auto;padding:28px;background:white;border:1px solid #dce2df;border-radius:16px}header{border-bottom:1px solid #ddd;padding-bottom:20px}small{letter-spacing:1.5px;color:#536b65}h1{font:32px Georgia;margin:12px 0}label{display:block;margin:18px 0 6px;font-weight:600}input,button{width:100%;padding:13px;border:1px solid #bcc9c4;border-radius:8px;font:inherit}button{background:#164b42;color:white;margin-top:22px;cursor:pointer}button:disabled{opacity:.6}body.workspace main{max-width:1080px} .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}.tile{border:1px solid #dce2df;border-radius:12px;padding:18px;background:#f7f8f5}.tile h3{margin:0 0 10px}.tile p{font-size:14px}.tile button{margin-top:8px}#conversation{max-height:300px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}select,textarea{width:100%;font:inherit;padding:12px;border:1px solid #bcc9c4;border-radius:8px}p{line-height:1.5}a{color:#164b42}@media(max-width:500px){main{margin:20px 12px;padding:22px}}#chat{margin-top:24px;border:1px solid #dce2df;border-radius:14px;overflow:hidden;background:#eef3ef}#chat>h2{margin:0;padding:18px;background:#164b42;color:white}.chatlayout{display:grid;grid-template-columns:230px minmax(0,1fr)}.chatlist{padding:14px;background:white;border-right:1px solid #dce2df}.chatmain{padding:16px;min-width:0}.chatlist button{background:#edf3ef;color:#203540;text-align:left;margin:5px 0;font-size:14px}.chatlist button.selected{background:#164b42;color:white}.bubble{padding:10px 14px;background:white;border-radius:12px 12px 12px 3px;max-width:85%;width:fit-content;margin:8px 0}.bubble.mine{margin-left:auto;background:#d4e9db;border-radius:12px 12px 3px 12px}.bubble small{display:block;letter-spacing:0;font-size:11px;margin-top:5px}.composer{display:flex;gap:8px;align-items:center}.composer button,.emojirow button{width:auto;margin:0;padding:10px}.composer textarea{flex:1;min-width:0}.emojirow{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0}.emojirow button{background:white;color:#203540;border:1px solid #dce2df}#conversation{min-height:260px;max-height:420px}.chatlist input{font-size:14px}@media(max-width:650px){.chatlayout{grid-template-columns:1fr}.chatlist{border-right:0;border-bottom:1px solid #dce2df}.chatlist #people{max-height:150px;overflow:auto}}[hidden]{display:none!important}
body.workspace main{margin:24px auto;max-width:1120px}
.workspace-nav{display:flex;gap:8px;flex-wrap:wrap;margin:22px 0}
.workspace-nav button{width:auto;margin:0;background:#eef3ef;color:#164b42}
.workspace-nav button[aria-current="true"]{background:#164b42;color:white}
.tiles.workspace-panels{display:block}
.workspace-panels .tile{padding:24px;background:#f7f9f7}
.workspace-panels h2{margin:0 0 12px}
.workspace-panels dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:16px;margin:20px 0 0}
.workspace-panels dt{font-size:13px;color:#536b65}
.workspace-panels dd{margin:4px 0 0;font-weight:600;overflow-wrap:anywhere}
#inviteForm{max-width:560px}
#connect,#openInvite,#logout{width:auto}
@media(max-width:1150px){body.workspace main{margin:16px 12px}}
@media(max-width:500px){.workspace-nav{display:grid;grid-template-columns:1fr 1fr}.workspace-nav button{width:100%;padding:10px}.workspace-panels .tile{padding:16px}}

.work-list{display:grid;gap:10px;margin-top:14px}
.work-list details,.work-list>div{background:white;border:1px solid #dce2df;padding:14px;border-radius:8px}
.work-list summary{cursor:pointer;font-weight:650}
.work-list p{margin:8px 0}
#teamPanel form,#personal form{max-width:620px}
.team-actions{display:flex;gap:12px;flex-wrap:wrap}
.team-actions button{width:auto}

:root{color-scheme:light;--ink:#162924;--forest:#143c33;--line:#dce7e1;--surface:#f1f6f3}
body{background:var(--surface);color:var(--ink);font-family:system-ui,sans-serif}
main{border:1px solid var(--line);box-shadow:0 16px 48px #143c3310}
.connect-brand{display:flex;align-items:center;gap:14px;border:0;margin:0;padding:0 0 20px}
.connect-brand h1{font:750 25px system-ui;letter-spacing:-.04em;margin:0}
.connect-brand p,.connect-account p{margin:4px 0 0;color:#536b65;font-size:.88rem}
.brand-mark{display:grid;place-items:center;width:44px;height:44px;flex:none;border-radius:14px;background:#216453;color:white;font-weight:800}
.auth-intro h2{margin-bottom:4px}
body.workspace .auth-intro,body.workspace #status:empty{display:none}
body.workspace main{max-width:1340px;padding:0;overflow:hidden}
body.workspace .connect-brand{background:var(--forest);color:white;padding:18px 28px}
body.workspace .connect-brand p{color:#c7ddd3}
body.workspace #status{margin:0}
body.workspace #status:not(:empty){padding:8px 28px;color:#49615a}
#profile{padding:24px 28px 32px}
.connect-account{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;min-width:0}
.connect-account h2{margin:0;font-size:clamp(19px,3vw,26px);letter-spacing:-.035em}
.connect-account details{background:#f4f8f6;border:1px solid var(--line);padding:8px 12px;border-radius:10px;max-width:48%;overflow-wrap:anywhere}
.connect-account summary{cursor:pointer;font-weight:650}
.workspace-nav{border-bottom:1px solid var(--line);padding-bottom:10px;gap:6px}
.workspace-nav button{border:0;background:transparent;font-weight:650}
.workspace-nav button:hover{background:#edf5ef}
.workspace-nav button[aria-current="true"]{background:var(--forest)}
.workspace-panels .tile{background:white;border-color:var(--line);border-radius:16px}
.workspace-panels h2{letter-spacing:-.035em;font-size:clamp(23px,3.5vw,32px)}
.workspace-panels dl{background:#f2f7f4;border-radius:12px;padding:16px}
.work-list details,.work-list>div{border-color:var(--line);border-radius:12px}
button:focus-visible,a:focus-visible,summary:focus-visible{outline:3px solid #4d9d82;outline-offset:3px}
@media(max-width:600px){body.workspace main{margin:0;border:0;border-radius:0;min-height:100vh}body.workspace .connect-brand{padding:14px 16px}#profile{padding:16px}.workspace-nav button{width:100%}.workspace-nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}}

.workspace-nav button{ text-align:left; min-height:44px }
.workspace-nav button[aria-current="true"]:hover{background:#205644}
.personal-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;margin-top:20px}
.personal-grid>section{border:1px solid var(--line);border-radius:14px;padding:18px;min-width:0}
.personal-grid h3{margin:0 0 14px;font-size:18px}
#personalFileList a{overflow-wrap:anywhere}
#personalFolderForm button,#personalUploadForm button{width:auto;margin-top:10px}
#personalUpload{max-width:100%}
@media(min-width:900px){
 #profile{display:grid;grid-template-columns:205px minmax(0,1fr);column-gap:26px}
 .connect-account{grid-column:1/-1;padding-bottom:18px;border-bottom:1px solid var(--line);margin-bottom:22px}
 .workspace-nav{grid-column:1;grid-row:2/4;display:flex;flex-direction:column;align-items:stretch;align-self:start;margin:0;padding:8px;background:#f1f6f3;border:0;border-radius:14px}
 .workspace-nav button{width:100%}
 .workspace-panels,#chat{grid-column:2}
}
@media(max-width:800px){.personal-grid{grid-template-columns:1fr}}

.section-nav{display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid var(--line);margin:18px 0;padding-bottom:8px}
.section-nav button{width:auto;margin:0;background:#edf4ef;color:#204438;border:0;min-height:44px;font-weight:650}
.section-nav button[aria-current="true"]{background:var(--forest);color:white}
.personal-grid{display:block;margin-top:0}
.team-context{display:flex;justify-content:space-between;align-items:end;gap:14px;flex-wrap:wrap}
.team-context>div{min-width:min(100%,210px)}
.team-context label{margin:0 0 5px;font-size:.85rem}
#teamOverview:not(:empty){background:#edf5ef;padding:12px 14px;border-radius:10px;font-weight:600}
#personalFilesTitle{margin:0 0 12px}
#personalFolderForm,#personalUploadForm{background:#f3f7f4;padding:14px;border-radius:10px;margin-bottom:12px}
#personalFolderForm label,#personalUploadForm label{margin-top:0}
#chat{margin:0;background:#f3f7f5}#chat .chatlayout{grid-template-columns:minmax(185px,32%) minmax(0,1fr)}.conversation-header{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.conversation-header h3{flex:1;margin:0}.conversation-header button{width:auto;margin:0;min-height:44px}#chatBack{display:none}#conversation{max-height:52vh}.composer textarea{background:white}.chatlist #people{max-height:54vh;overflow:auto}.chatmain .composer,.chatmain #refresh{visibility:hidden}.conversation-open .chatmain .composer,.conversation-open .chatmain #refresh{visibility:visible}@media(max-width:700px){#chat .chatlayout{display:block}#chat .chatmain{display:none}#chat.conversation-open .chatmain{display:block}#chat.conversation-open .chatlist{display:none}#chatBack{display:inline-block}.conversation-header h3{flex-basis:100%;order:1}#chat .chatlist{border:0}#conversation{min-height:34vh}}</style></head><body><main><header class="connect-brand"><span class="brand-mark" aria-hidden="true">N</span><div><h1>NHIH Connect</h1><p>National Health Information Hub</p></div></header><div class="auth-intro"><h2>${activate?'Activate your account':'Sign in'}</h2><p>${activate?'Choose your own username and a password of at least 12 characters.':'Use your individual staff credentials.'}</p></div><form id="form"><label for="username">Username</label><input id="username" autocomplete="username" required minlength="3" maxlength="100"><label for="password">Password</label><input id="password" type="password" autocomplete="${activate?'new-password':'current-password'}" required minlength="${activate?12:1}" maxlength="1024">${activate?'<label for="confirm">Confirm password</label><input id="confirm" type="password" autocomplete="new-password" required>':''}<button id="submit">${activate?'Activate account':'Sign in'}</button></form><p id="status" role="status" aria-live="polite"></p><section id="profile" hidden><div class="connect-account"><div><h2 id="name"></h2><p id="role"></p></div><details><summary>Account</summary><p id="groups"></p><p id="permissions"></p><button id="logout">Sign out</button></details></div><nav class="workspace-nav" aria-label="Staff workspace"><button type="button" data-panel="personal" aria-current="true">My Workspace</button><button type="button" data-panel="teamPanel">Team Workspace</button><button type="button" data-panel="messagesPanel">Messages</button><button type="button" data-panel="admin" hidden>Hub Management</button></nav><div class="tiles workspace-panels"><article class="tile" id="personal"><h2>My Workspace</h2><dl><div><dt>Staff member</dt><dd id="personalName"></dd></div><div><dt>Designation</dt><dd id="personalTitle"></dd></div><div><dt>Functional groups</dt><dd id="personalGroups"></dd></div></dl><nav class="section-nav" aria-label="My Workspace views"><button type="button" data-view="assignments" aria-current="true">Assignments</button><button type="button" data-view="documents">My Documents</button></nav><div class="personal-grid"><section class="assignment-pane" data-view-panel="assignments"><h3>My assignments</h3><div id="personalTasks" class="work-list" aria-live="polite"></div></section><div data-view-panel="documents" hidden>${personalFilesMarkup}</div></div></article><article class="tile" id="teamPanel" hidden><h2>Team Workspace</h2><div class="team-context"><p id="team"></p><div><label for="teamGroup">Functional group</label><select id="teamGroup"></select></div></div>
<p id="teamStatus" role="status"></p><p id="teamOverview"></p><nav class="section-nav" aria-label="Team Workspace views"><button type="button" data-view="shared" aria-current="true">Shared Tasks</button><button type="button" data-view="files">Documents</button><button type="button" data-view="live">Live Room</button></nav><div data-view-panel="live" hidden>${liveRoomMarkup}</div><div data-view-panel="shared">
<section id="workingSession" hidden><h3 id="sessionTitle">Working session</h3><p id="sessionPurpose"></p>
<div id="sessionTools" class="team-actions"></div><p id="sessionFilter" role="status"></p></section>
<details id="teamRoster" open hidden><summary id="rosterTitle">Team roster</summary><div id="rosterMembers" class="work-list"></div></details>
<div class="team-actions"><button id="showTask" hidden>New task</button></div>
<form id="teamTaskForm" hidden><label for="taskTitle">Deliverable</label><input id="taskTitle" maxlength="200" required><label for="taskOwner">Assignee</label><select id="taskOwner" required></select><label for="taskDue">Due date</label><input id="taskDue" type="date" required><button>Create task</button></form>
<h3>Shared tasks</h3><div id="teamTasks" class="work-list"></div></div><div data-view-panel="files" hidden><h3>Shared documents</h3><button id="showDocument" hidden>Share document</button><form id="teamDocumentForm" hidden><label for="documentTitle">Document title</label><input id="documentTitle" maxlength="200" required><label for="documentUrl">HTTPS document link</label><input id="documentUrl" type="url" maxlength="2048" required><label for="documentTask">Related task</label><select id="documentTask"></select><button>Share link</button></form>
<div id="teamDocuments" class="work-list"></div></div></article><article class="tile" id="admin" hidden><h2>Hub Management</h2><p>Staff onboarding and account administration.</p><button id="openInvite" type="button">Invite Staff</button><form id="inviteForm" hidden><label for="inviteMember">Staff member</label><select id="inviteMember" required></select><label for="inviteEmail">Email</label><input id="inviteEmail" type="email" maxlength="254" required><label for="inviteGroup">Functional group</label><input id="inviteGroup" maxlength="100" required><button id="createInvite">Generate invitation link</button><label for="inviteLink" id="inviteLinkLabel" hidden>Copy and share this link privately</label><input id="inviteLink" readonly hidden><p id="inviteStatus" role="status"></p></form></article><article id="messagesPanel" hidden><section id="chat" hidden><h2>Messages</h2><div class="chatlayout"><aside class="chatlist"><h3>Conversations</h3><input id="searchPeople" placeholder="Search colleagues" aria-label="Search colleagues"><select id="peer" hidden></select><div id="people"></div></aside><div class="chatmain"><div class="conversation-header"><button id="chatBack" type="button">Back to conversations</button><h3 id="chatName">Select a colleague</h3><button id="refresh" type="button">Refresh</button></div><div id="conversation" aria-live="polite"></div><div id="emojirow" class="emojirow" hidden></div><div class="composer"><button id="emoji" aria-label="Choose emoji">😊</button><textarea id="message" aria-label="Message" placeholder="Type a message…" maxlength="4000" rows="2"></textarea><button id="send">Send</button></div><p id="chatStatus" role="status"></p></div></div></section></article></div></section></main><script>
const activation=${activate};const token=location.hash.slice(1);history.replaceState(null,'',location.pathname);const form=document.getElementById('form'),status=document.getElementById('status'),submit=document.getElementById('submit'),profile=document.getElementById('profile');async function request(path,body){const r=await fetch('/api/account/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(r.status===500?'Service unavailable':data.error||'Request failed');return data}let current;function show(data){current=data;document.body.classList.add('workspace');document.getElementById('permissions').textContent='Access: '+data.roles.join(' · ');document.getElementById('team').textContent=data.groups.join(', ');document.querySelector('[data-panel=admin]').hidden=!data.roles.includes('super_admin');document.getElementById('personalName').textContent=data.full_name;document.getElementById('personalTitle').textContent=data.job_title;document.getElementById('personalGroups').textContent=data.groups.join(', ')||'No group assigned';document.getElementById('team').textContent=data.groups.length?'Your functional groups: '+data.groups.join(', '):'No team assigned.';form.hidden=true;profile.hidden=false;document.getElementById('name').textContent=data.full_name;document.getElementById('role').textContent=data.job_title;document.getElementById('groups').textContent=data.groups.join(', ');status.textContent='';loadWorkspace();loadPersonalFiles().catch(error=>{fileStatus.textContent=error.message})}if(activation&&!/^[A-Za-z0-9_-]{43}$/.test(token)){submit.disabled=true;status.textContent='Open a valid invitation link.'}form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{const username=document.getElementById('username').value.trim(),password=document.getElementById('password').value;if(activation){if(password!==document.getElementById('confirm').value)throw Error('Passwords do not match');await request('activate',{token,username,password});form.reset();form.hidden=true;status.textContent='Account activated. ';const a=document.createElement('a');a.href='/api/account/sign-in';a.textContent='Continue to sign in';status.append(a)}else{show(await request('login',{username,password}));form.reset()}}catch(e){status.textContent=e.message}finally{submit.disabled=false}};document.getElementById('logout').onclick=async()=>{try{await request('logout',{});location.reload()}catch(e){status.textContent=e.message}};

for (const nav of document.querySelectorAll('.section-nav')) {
  const panels = [...nav.parentElement.querySelectorAll('[data-view-panel]')];
  const buttons = [...nav.querySelectorAll('button')];
  for (const button of buttons) {
    button.onclick = () => {
      for (const item of buttons) {
        if (item === button) item.setAttribute('aria-current', 'true');
        else item.removeAttribute('aria-current');
      }
      for (const panel of panels) panel.hidden = panel.dataset.viewPanel !== button.dataset.view;
    };
  }
}
const workspaceButtons = [...document.querySelectorAll('.workspace-nav button')];
for (const button of workspaceButtons) {
  button.onclick = () => {
    for (const item of workspaceButtons) {
      const selected = item === button;
      document.getElementById(item.dataset.panel).hidden = !selected;
      item.setAttribute('aria-current', String(selected));
    }
    if (button.dataset.panel === 'teamPanel') loadTeam();
    if (button.dataset.panel === 'messagesPanel') openMessages();
    else document.getElementById('chat').hidden = true;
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
    summary.textContent = task.title + ' · ' + task.status;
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

async function loadWorkspace() {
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

const peer=document.getElementById('peer'),chatStatus=document.getElementById('chatStatus');async function chatRequest(path,body){const r=await fetch('/api/connect/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)throw Error('Messaging request failed');return r.json()}async function loadConversation(){const id=peer.value;if(!id)return;const rows=await chatRequest('messages/'+id);if(peer.value!==id)return;const box=document.getElementById('conversation');const oldScroll=box.scrollTop;box.replaceChildren();for(const m of rows.slice().reverse()){const p=document.createElement('p');p.className='bubble'+(m.sender_id===current.id?' mine':'');p.textContent=m.body;const stamp=document.createElement('small');stamp.textContent=new Date(m.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+(m.sender_id===current.id?(m.read_at?' · Read':' · Sent'):'');p.append(stamp);box.append(p)}if(rows.some(m=>m.recipient_id===current.id&&!m.read_at)){await chatRequest('read/'+id,{through:rows[0].id});if(peer.value===id){peopleList=peopleList.map(p=>p.id===id?{...p,unread:0}:p);renderPeople()}}box.scrollTop=oldScroll;if(box.dataset.latest!==String(rows[0]?.id??'')){box.scrollTop=box.scrollHeight;box.dataset.latest=String(rows[0]?.id??'')}}async function safe(fn){try{chatStatus.textContent='';await fn()}catch(e){chatStatus.textContent=e.message}}const openMessages=()=>safe(async()=>{document.getElementById('message').value='';document.getElementById('chat').hidden=false;const list=await chatRequest('directory');peer.replaceChildren();for(const person of list){const o=document.createElement('option');o.value=person.id;o.textContent=person.full_name+' · '+person.job_title;peer.append(o)}peopleList=list;renderPeople();peer.value='';document.getElementById('chat').classList.remove('conversation-open');document.getElementById('chatName').textContent='Select a colleague';document.getElementById('conversation').replaceChildren();renderPeople();if(!list.length)chatStatus.textContent='No other active staff accounts yet.';});peer.onchange=()=>safe(loadConversation);document.getElementById('refresh').onclick=()=>safe(loadConversation);document.getElementById('send').onclick=()=>safe(async()=>{const button=document.getElementById('send'),input=document.getElementById('message');if(!peer.value||!input.value.trim())return;button.disabled=true;try{await chatRequest('messages/'+peer.value,{body:input.value.trim()});input.value='';await loadConversation()}finally{button.disabled=false}});
let peopleList=[];function renderPeople(){const box=document.getElementById('people');box.replaceChildren();const q=document.getElementById('searchPeople').value.toLowerCase();for(const person of peopleList.filter(p=>(p.full_name+' '+p.job_title).toLowerCase().includes(q))){const b=document.createElement('button');b.textContent=person.full_name+(person.unread?' · '+person.unread+' unread':'');b.className=peer.value===person.id?'selected':'';b.onclick=()=>safe(async()=>{if(peer.value!==person.id)document.getElementById('message').value='';peer.value=person.id;document.getElementById('chat').classList.add('conversation-open');document.getElementById('chatBack').focus();document.getElementById('chatName').textContent=person.full_name+' · '+person.job_title;renderPeople();await loadConversation()});box.append(b)}}document.getElementById('searchPeople').oninput=renderPeople;const emojirow=document.getElementById('emojirow');for(const emoji of ['😀','😂','😊','❤️','👍','👏','🙌','🔥','🎉','🙏','💯','✅','👀','💪','🤝','🚀']){const b=document.createElement('button');b.textContent=emoji;b.onclick=()=>{const input=document.getElementById('message');const start=input.selectionStart,end=input.selectionEnd;if(input.value.length-(end-start)+emoji.length<=4000){input.setRangeText(emoji,start,end,'end');input.focus()}};emojirow.append(b)}document.getElementById('emoji').onclick=()=>{emojirow.hidden=!emojirow.hidden;emojirow.style.display=emojirow.hidden?'none':'flex'};emojirow.style.display='none';
document.getElementById('chatBack').onclick=()=>{document.getElementById('message').value='';peer.value='';document.getElementById('chat').classList.remove('conversation-open');document.getElementById('conversation').replaceChildren();document.getElementById('chatName').textContent='Select a colleague';renderPeople();document.getElementById('searchPeople').focus()};
let polling=false;setInterval(async()=>{if(polling||!current||document.hidden||document.getElementById('chat').hidden)return;polling=true;try{const list=await chatRequest('directory');const selected=peer.value;peopleList=list;peer.replaceChildren();for(const person of list){const o=document.createElement('option');o.value=person.id;o.textContent=person.full_name+' · '+person.job_title;peer.append(o)}peer.value=list.some(p=>p.id===selected)?selected:'';renderPeople();if(peer.value)await loadConversation();else{document.getElementById('chatName').textContent='Select a colleague';document.getElementById('conversation').replaceChildren()}}catch(e){chatStatus.textContent='Automatic update unavailable. Use Refresh conversation.'}finally{polling=false}},3000);
${liveRoomScript}
${personalFilesScript}
if (!activation) request('me').then(show).catch(() => {});
</script></body></html>`
}
