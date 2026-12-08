export const operationsSupportMarkup = `
<article class="tile" id="supportSettings" hidden>
  <h2>Operations Settings</h2>
  <h3>ICT Help Desk and Equipment Register</h3>
  <p>Enable these tools for NHIH staff. Existing records are kept when access is disabled.</p>
  <button type="button" id="toggleSupport" aria-pressed="false" disabled>Load feature status</button>
  <p id="supportSettingsStatus" role="status"></p>
  <h3>ICT Support access</h3>
  <form id="technicianForm">
    <label for="technicianAccount">Staff member</label><select id="technicianAccount" required></select>
    <button>Grant ICT Support access</button>
  </form>
  <div id="technicianList" class="work-list"></div>
</article>
<article class="tile" id="helpDesk" hidden>
  <div class="files-toolbar"><h2>ICT Help Desk</h2><button type="button" id="reportIssue">Report an issue</button></div>
  <p id="helpDeskStatus" role="status"></p>
  <form id="issueForm" hidden>
    <label for="issueTitle">Issue title</label><input id="issueTitle" required maxlength="140">
    <label for="issueDescription">Describe the issue</label><textarea id="issueDescription" required maxlength="3000"></textarea>
    <label for="issuePriority">Priority</label><select id="issuePriority"><option>Normal</option><option>High</option><option>Urgent</option></select>
    <label for="issueEquipment">Related equipment</label><select id="issueEquipment"></select>
    <button>Submit ticket</button>
  </form>
  <h3 id="ticketListTitle">My tickets</h3>
  <label for="ticketSearch">Search tickets</label><input type="search" id="ticketSearch">
  <div id="ticketsList" class="work-list"></div>
</article>
<article class="tile" id="equipmentRegister" hidden>
  <div class="files-toolbar"><h2>Equipment Register</h2><button type="button" id="addEquipment">Add equipment</button></div>
  <p id="equipmentStatus" role="status"></p>
  <form id="equipmentForm" hidden>
    <label for="assetTag">Asset tag</label><input id="assetTag" required maxlength="140">
    <label for="assetLabel">Equipment name</label><input id="assetLabel" required maxlength="140">
    <label for="assetKind">Type</label><input id="assetKind" required maxlength="140">
    <label for="assetLocation">Location</label><input id="assetLocation" required maxlength="140">
    <label for="assetHolder">Assigned to</label><select id="assetHolder"></select>
    <button>Save equipment</button>
  </form>
  <label for="equipmentSearch">Search equipment</label><input type="search" id="equipmentSearch">
  <div id="equipmentList" class="work-list"></div>
</article>
`

export const operationsSupportScript = String.raw`
const supportEl = id => document.getElementById(id);
const supportRequest = (path, body) => request('operations-support/' + path, body);
let supportAccess, supportData, supportVersion, supportLoading = false;

function supportTaskNumber(ticket) {
  return 'ICT-' + String(ticket.ticket_number).padStart(4,'0');
}
function supportButton(label, click) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.onclick = click;
  return button;
}
function supportFormField(label, input) {
  const field = document.createElement('label');
  field.textContent = label;
  input.setAttribute('aria-label', label);
  field.append(input);
  return field;
}
function supportShow(name) {
  const tab = document.querySelector('[data-panel="' + name + '"]');
  if (!tab.hidden) tab.click();
}
function supportNav(name, visible) {
  const button = document.querySelector('[data-panel="' + name + '"]');
  const active = button.getAttribute('aria-current') === 'true';
  button.hidden = !visible;
  if (!visible && active) supportShow('personal');
}

async function loadSupportAccess() {
  if (!current || document.hidden || supportLoading) return;
  supportLoading = true;
  try {
    const next = await supportRequest('access');
    const version = JSON.stringify(next);
    const changedAccess = supportAccess?.support !== next.support;
    supportAccess = next;
    supportNav('supportSettings', next.manager);
    supportNav('helpDesk',next.enabled);
    supportNav('equipmentRegister',next.enabled && next.support);
    if (version === supportVersion) return;
    supportVersion = version;
    if (next.manager) renderSupportSettings();
    if (!next.enabled || changedAccess) {
      supportData = null;
      supportEl('ticketsList').replaceChildren();
      supportEl('equipmentList').replaceChildren();
      supportEl('issueForm').hidden = supportEl('equipmentForm').hidden = true;
      if (next.enabled && !supportEl('helpDesk').hidden) void loadSupportWorkspace();
    }
  } catch (error) {
    const manager = current.roles.includes('operations_manager');
    supportNav('supportSettings',manager);
    supportNav('helpDesk',false);
    supportNav('equipmentRegister',false);
    supportData = null;
    if (manager) supportEl('supportSettingsStatus').textContent = error.message;
  } finally { supportLoading = false; }
}

function renderSupportSettings() {
  const button = supportEl('toggleSupport');
  button.disabled = false;
  button.textContent = supportAccess.enabled ? 'Disable Help Desk and Equipment Register' : 'Enable Help Desk and Equipment Register';
  button.setAttribute('aria-pressed', String(supportAccess.enabled));
  const granted = new Set(supportAccess.technicians.map(person => person.id));
  setOptions(supportEl('technicianAccount'), [['','Select a staff member'],...supportAccess.staff
    .filter(person => !granted.has(person.id)).map(person => [person.id,person.full_name + (person.department ? ' · ' + person.department : '')])]);
  const list = supportEl('technicianList');
  list.replaceChildren();
  if (!supportAccess.technicians.length) list.append(paragraph('No additional ICT Support accounts assigned.'));
  for (const person of supportAccess.technicians) {
    const row = document.createElement('div');
    row.className = 'files-row';
    row.append(paragraph(person.full_name),supportButton('Remove access', () => changeTechnician(person.id,false)));
    list.append(row);
  }
}

supportEl('toggleSupport').onclick = async () => {
  if (!supportAccess?.manager) return;
  const button = supportEl('toggleSupport');
  const status = supportEl('supportSettingsStatus');
  button.disabled = true;
  try {
    const result = await supportRequest('settings',{enabled:!supportAccess.enabled});
    status.textContent = result.enabled ? 'Help Desk and Equipment Register enabled.' : 'Help Desk and Equipment Register disabled.';
    await loadSupportAccess();
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
};
async function changeTechnician(account, grant) {
  const status = supportEl('supportSettingsStatus');
  try {
    await supportRequest('technicians',{account,grant});
    status.textContent = grant ? 'ICT Support access granted.' : 'ICT Support access removed.';
    await loadSupportAccess();
  } catch (error) { status.textContent = error.message; }
}
supportEl('technicianForm').onsubmit = event => {
  event.preventDefault();
  void changeTechnician(supportEl('technicianAccount').value,true);
};

async function loadSupportWorkspace() {
  const status = document.querySelector('[data-panel=equipmentRegister]').getAttribute('aria-current') === 'true'
    ? supportEl('equipmentStatus') : supportEl('helpDeskStatus');
  try {
    const support = supportAccess?.support;
    const data = await supportRequest('workspace');
    if (!supportAccess?.enabled || supportAccess.support !== support) return;
    supportData = data;
    const holder = supportEl('assetHolder').value;
    const equipment = supportEl('issueEquipment').value;
    setOptions(supportEl('issueEquipment'), [['','No equipment linked'],...data.equipment.map(a => [a.id,a.asset_tag + ' · ' + a.label])]);
    setOptions(supportEl('assetHolder'), [['','Unassigned'],...data.staff.map(person => [person.id,person.full_name])]);
    if (data.equipment.some(item => item.id === equipment)) supportEl('issueEquipment').value = equipment;
    if (data.staff.some(person => person.id === holder)) supportEl('assetHolder').value = holder;
    renderSupportTickets();
    renderEquipment();
  } catch (error) {
    status.textContent = error.message;
    if ([403,404].includes(error.status)) void loadSupportAccess();
  }
}
function supportEvent(event) {
  const info = document.createElement('div');
  info.className = 'submission-history';
  info.append(paragraph(event.status + ' · ' + event.full_name +
    (event.technician_name ? ' · Assigned to ' + event.technician_name : '') +
    ' · ' + new Date(event.created_at).toLocaleString('en-GB',{timeZone:'Africa/Freetown'})),
    paragraph(event.note));
  return info;
}
function renderSupportTickets() {
  const list = supportEl('ticketsList');
  const open = new Set([...list.querySelectorAll('details[open]')].map(item => item.dataset.ticket));
  const search = supportEl('ticketSearch').value.trim().toLowerCase();
  list.replaceChildren();
  supportEl('ticketListTitle').textContent = supportAccess?.support ? 'Support queue' : 'My tickets';
  const rows = supportData?.tickets.filter(t => [supportTaskNumber(t),t.title,t.reporter_name,t.status,t.asset_tag]
    .join(' ').toLowerCase().includes(search)) ?? [];
  if (!rows.length) list.append(paragraph(search ? 'No matching tickets.' : 'No support tickets yet.'));
  for (const ticket of rows) {
    const details = document.createElement('details');
    details.dataset.ticket = ticket.id;
    details.open = open.has(ticket.id);
    const summary = document.createElement('summary');
    summary.textContent = supportTaskNumber(ticket) + ' · ' + ticket.title + ' · ' + ticket.status;
    details.append(summary,paragraph(ticket.description),
      paragraph(ticket.priority + ' priority · Reported by ' + ticket.reporter_name +
        (ticket.asset_tag ? ' · ' + ticket.asset_tag : '') + ' · ' + (ticket.technician_name || 'Unassigned')));
    for (const event of ticket.events) details.append(supportEvent(event));
    if (supportAccess.support) details.append(ticketUpdateForm(ticket));
    list.append(details);
  }
}
function ticketUpdateForm(ticket) {
  const form = document.createElement('form');
  const technician = document.createElement('select');
  setOptions(technician,[['','Unassigned'],...supportData.technicians.map(person => [person.id,person.full_name])]);
  technician.value = supportData.technicians.some(person => person.id === ticket.technician) ? ticket.technician : '';
  const state = document.createElement('select');
  setOptions(state,['Open','In progress','Resolved'].map(value => [value,value]));
  state.value = ticket.status;
  const note = document.createElement('textarea');
  note.required = true;
  note.maxLength = 3000;
  const submit = document.createElement('button');
  submit.textContent = 'Save update';
  const result = paragraph('');
  result.setAttribute('role','status');
  form.append(supportFormField('Assigned technician',technician),supportFormField('Ticket status',state),
    supportFormField('Update or resolution note',note),submit,result);
  form.onsubmit = async event => {
    event.preventDefault();
    submit.disabled = true;
    try {
      await supportRequest('tickets/' + ticket.id + '/update',{status:state.value,technician:technician.value || null,note:note.value});
      supportEl('helpDeskStatus').textContent = 'Ticket updated.';
      await loadSupportWorkspace();
    } catch (error) { result.textContent = error.message; }
    finally { submit.disabled = false; }
  };
  return form;
}
function renderEquipment() {
  const list = supportEl('equipmentList');
  const search = supportEl('equipmentSearch').value.trim().toLowerCase();
  const open = new Set([...list.querySelectorAll('details[open]')].map(item => item.dataset.asset));
  list.replaceChildren();
  const rows = supportData?.equipment.filter(item => [item.asset_tag,item.label,item.holder_name,item.kind,item.location]
    .join(' ').toLowerCase().includes(search)) ?? [];
  if (!rows.length) list.append(paragraph(search ? 'No matching equipment.' : 'No equipment registered yet.'));
  for (const asset of rows) {
    const details = document.createElement('details');
    details.dataset.asset = asset.id;
    details.open = open.has(asset.id);
    const summary = document.createElement('summary');
    summary.textContent = asset.asset_tag + ' · ' + asset.label;
    details.append(summary,paragraph(asset.kind + ' · ' + asset.location + ' · ' + (asset.holder_name || 'Unassigned')));
    const history = supportData.tickets.filter(ticket => ticket.equipment === asset.id);
    if (!history.length) details.append(paragraph('No linked tickets yet.'));
    for (const ticket of history) {
      const entry = document.createElement('section');
      const heading = document.createElement('h4');
      heading.textContent = supportTaskNumber(ticket) + ' · ' + ticket.title + ' · ' + ticket.status;
      entry.append(heading);
      for (const event of ticket.events) entry.append(supportEvent(event));
      details.append(entry);
    }
    list.append(details);
  }
}
supportEl('ticketSearch').oninput = renderSupportTickets;
supportEl('equipmentSearch').oninput = renderEquipment;
supportEl('reportIssue').onclick = () => {
  supportEl('issueForm').hidden = !supportEl('issueForm').hidden;
  if (!supportEl('issueForm').hidden) supportEl('issueTitle').focus();
};
supportEl('addEquipment').onclick = () => {
  supportEl('equipmentForm').hidden = !supportEl('equipmentForm').hidden;
  if (!supportEl('equipmentForm').hidden) supportEl('assetTag').focus();
};
for (const [form,route,message,status,fields] of [
  ['issueForm','tickets','Ticket submitted.','helpDeskStatus',
    {title:'issueTitle',description:'issueDescription',priority:'issuePriority',equipment:'issueEquipment'}],
  ['equipmentForm','equipment','Equipment added.','equipmentStatus',
    {assetTag:'assetTag',label:'assetLabel',kind:'assetKind',location:'assetLocation',holder:'assetHolder'}]
]) {
  supportEl(form).onsubmit = async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    try {
      const body = Object.fromEntries(Object.entries(fields).map(([key,id]) => [key,supportEl(id).value || null]));
      await supportRequest(route,body);
      supportEl(form).reset();
      supportEl(form).hidden = true;
      supportEl(status).textContent = message;
      await loadSupportWorkspace();
    } catch (error) { supportEl(status).textContent = error.message; }
    finally { button.disabled = false; }
  };
}
setInterval(loadSupportAccess,30000);
document.addEventListener('visibilitychange',loadSupportAccess);
`
