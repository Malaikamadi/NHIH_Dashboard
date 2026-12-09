export const googleWorkspaceMarkup = `
<div class="files-controls files-views google-workspace-tabs" role="group" aria-label="My Workspace files and Google apps">
  <button type="button" data-google-view="files" aria-current="true">Files</button>
  <button type="button" data-google-view="gmail" aria-current="false">Gmail</button>
  <button type="button" data-google-view="drive" aria-current="false">Google Drive</button>
</div>
<section id="workspaceGoogle" class="workspace-card" hidden>
  <div class="files-toolbar">
    <h3 id="googleWorkspaceHeading">Gmail</h3>
    <div class="files-controls">
      <button type="button" id="googleConnect" hidden>Connect Gmail</button>
      <button type="button" id="googleDisconnect" class="files-secondary" hidden>Disconnect</button>
      <button type="button" id="googleRefresh" class="files-secondary" hidden>Refresh</button>
      <a id="googleOpen" class="google-link" href="https://mail.google.com/" target="_blank" rel="noopener noreferrer">Open in Gmail</a>
    </div>
  </div>
  <p id="googleWorkspaceStatus" role="status"></p>
  <div id="googleRows" class="work-list"></div>
  <article id="googleMessage" hidden><h4 id="googleSubject"></h4><pre id="googleBody"></pre></article>
</section>`

export const googleWorkspaceStyles = `
.google-workspace-tabs {margin-bottom:12px;}
#workspaceGoogle .files-toolbar {align-items:center;gap:10px;}
#workspaceGoogle .files-controls {margin-inline-start:auto;justify-content:flex-end;}
#workspaceGoogle :is(.files-controls button,.google-link) {display:inline-flex;align-items:center;min-height:42px;width:auto;margin:0;padding:8px 12px;}
.workspace #workspaceGoogle .google-link {border-radius:8px;background:#164b42;color:white;text-decoration:none;font-weight:650;}
#googleRows button {width:auto;margin:0;text-align:start;}
#googleMessage {padding-top:12px;border-top:1px solid var(--connect-line);}
#googleBody {white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;}
`

export const googleWorkspaceScript = String.raw`
const googleEl = id => document.getElementById(id);
const googleViews = [...document.querySelectorAll('[data-google-view]')];
const googleScopes = {
  gmail: 'https://www.googleapis.com/auth/gmail.readonly',
  drive: 'https://www.googleapis.com/auth/drive.file'
};
const googleTokens = new Map();
const googleDriveFiles = new Map();
let googleView = 'files', googleVersion = 0, identityLibrary;
const googleStatus = googleEl('googleWorkspaceStatus');

function googleScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(Error('Google could not be loaded.')); };
    document.head.append(script);
  });
}

function googleToken(view) {
  const record = googleTokens.get(view);
  return record && record.until > Date.now() ? record.value : undefined;
}

function googleUpdateControls() {
  const active = googleView !== 'files';
  const gmail = googleView === 'gmail';
  const connected = active && !!googleToken(googleView);
  googleEl('workspaceGoogle').hidden = !active;
  googleEl('workspaceFilesSlot').hidden = active;
  googleEl('googleWorkspaceHeading').textContent = gmail ? 'Gmail' : 'Google Drive';
  googleEl('googleOpen').href = gmail ? 'https://mail.google.com/' : 'https://drive.google.com/';
  googleEl('googleOpen').textContent = gmail ? 'Open in Gmail' : 'Open Google Drive';
  googleEl('googleConnect').hidden = !active || !googleConfig.clientId || (!gmail && (!googleConfig.pickerKey || !googleConfig.projectNumber)) || (gmail && connected);
  googleEl('googleConnect').textContent = gmail ? 'Connect Gmail' : connected ? 'Add from Drive' : 'Connect Google Drive';
  googleEl('googleRefresh').hidden = !connected || !gmail;
  googleEl('googleDisconnect').hidden = !connected;
}

function googleShow(view) {
  googleView = view;
  ++googleVersion;
  for (const button of googleViews) button.setAttribute('aria-current', String(button.dataset.googleView === view));
  googleEl('googleRows').replaceChildren();
  googleEl('googleMessage').hidden = true;
  googleEl('googleBody').textContent = '';
  googleStatus.textContent = '';
  googleUpdateControls();
  if (view === 'files') return;
  if (!googleConfig.clientId) {
    googleStatus.textContent = 'Open your Google account in a new tab.';
  } else if (view === 'gmail' && googleToken(view)) void googleInbox();
  else {
    googleStatus.textContent = view === 'gmail' ? 'Connect to read your inbox here.' : 'Choose a file to open in Google Drive.';
    if (view === 'drive') renderGoogleDriveFiles();
  }
}
for (const button of googleViews) button.onclick = () => googleShow(button.dataset.googleView);

async function gmailRequest(path, token) {
  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/' + path, {
    headers:{Authorization:'Bearer ' + token}, cache:'no-store'
  });
  if (response.status === 401) throw Error('Your Gmail session expired. Disconnect and reconnect Gmail.');
  if (!response.ok) throw Error('Gmail could not load this request.');
  return response.json();
}
const gmailHeader = (message, name) => message.payload?.headers?.find(header => header.name.toLowerCase() === name)?.value;
function gmailPlainText(part) {
  if (!part || part.filename) return '';
  if (part.mimeType === 'text/plain' && part.body?.data) {
    const data = part.body.data.replace(/-/g, '+').replace(/_/g, '/');
    return new TextDecoder().decode(Uint8Array.from(atob(data), char => char.charCodeAt(0)));
  }
  return (part.parts || []).map(gmailPlainText).filter(Boolean).join('\n\n');
}
let gmailSelection = 0;
async function googleInbox() {
  const viewVersion = ++googleVersion;
  const token = googleToken('gmail');
  googleEl('googleRows').replaceChildren();
  googleEl('googleMessage').hidden = true;
  if (!token) { googleShow('gmail'); return; }
  googleStatus.textContent = 'Loading inbox…';
  try {
    const data = await gmailRequest('messages?labelIds=INBOX&maxResults=12', token);
    const messages = await Promise.all((data.messages || []).map(item =>
      gmailRequest('messages/' + encodeURIComponent(item.id) + '?format=metadata&metadataHeaders=Subject&metadataHeaders=From', token)));
    if (viewVersion !== googleVersion) return;
    googleStatus.textContent = messages.length ? 'Recent inbox messages' : 'Your inbox is empty.';
    for (const message of messages) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'files-secondary';
      button.textContent = (gmailHeader(message,'from') || 'Unknown sender') + ' · ' + (gmailHeader(message,'subject') || '(No subject)');
      button.onclick = async () => {
        const selection = ++gmailSelection;
        googleEl('googleMessage').hidden = true;
        googleStatus.textContent = 'Loading message…';
        try {
          const full = await gmailRequest('messages/' + encodeURIComponent(message.id) + '?format=full', token);
          if (viewVersion !== googleVersion || selection !== gmailSelection) return;
          googleEl('googleSubject').textContent = gmailHeader(full,'subject') || '(No subject)';
          googleEl('googleBody').textContent = gmailPlainText(full.payload) || 'Open this message in Gmail to view its formatted content or attachments.';
          googleEl('googleMessage').hidden = false;
          googleStatus.textContent = 'Read-only inbox';
        } catch (error) {
          if (viewVersion === googleVersion && selection === gmailSelection) googleStatus.textContent = error.message;
        }
      };
      googleEl('googleRows').append(button);
    }
  } catch (error) {
    if (viewVersion === googleVersion) googleStatus.textContent = error.message;
  }
}
googleEl('googleRefresh').onclick = googleInbox;

function renderGoogleDriveFiles() {
  googleEl('googleRows').replaceChildren();
  for (const file of googleDriveFiles.values()) {
    const link = document.createElement('a');
    link.href = 'https://drive.google.com/open?id=' + encodeURIComponent(file.id);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Open in Drive · ' + file.name;
    const row = document.createElement('div');
    row.append(link);
    googleEl('googleRows').append(row);
  }
}
let pickerLibrary;
async function googleDrivePicker(token, version) {
  if (!googleConfig.pickerKey || !googleConfig.projectNumber) throw Error('Google Drive Picker setup is incomplete.');
  pickerLibrary ||= googleScript('https://apis.google.com/js/api.js').then(() =>
    new Promise((resolve, reject) => gapi.load('picker', {callback:resolve, onerror:reject, timeout:10000, ontimeout:reject})))
    .catch(error => { pickerLibrary = undefined; throw error; });
  await pickerLibrary;
  if (version !== googleVersion) return;
  const picker = google.picker;
  new picker.PickerBuilder().addView(picker.ViewId.DOCS).setOAuthToken(token)
    .setDeveloperKey(googleConfig.pickerKey).setAppId(googleConfig.projectNumber)
    .setOrigin(location.origin).setCallback(result => {
      if (version !== googleVersion || result.action !== picker.Action.PICKED) return;
      const file = result.docs[0];
      googleDriveFiles.set(file.id, {id:file.id, name:file.name});
      renderGoogleDriveFiles();
    }).build().setVisible(true);
}

googleEl('googleConnect').onclick = async () => {
  const view = googleView, version = googleVersion;
  try {
    const existing = googleToken(view);
    if (view === 'drive' && existing) { await googleDrivePicker(existing, version); return; }
    identityLibrary ||= googleScript('https://accounts.google.com/gsi/client')
      .catch(error => { identityLibrary = undefined; throw error; });
    await identityLibrary;
    if (version !== googleVersion) return;
    google.accounts.oauth2.initTokenClient({
      client_id:googleConfig.clientId, scope:googleScopes[view], include_granted_scopes:false,
      error_callback:() => { if (version === googleVersion) googleStatus.textContent = 'Google connection was interrupted. Try again.'; },
      callback:async response => {
        if (version !== googleVersion) return;
        if (!response.access_token || !google.accounts.oauth2.hasGrantedAllScopes(response, googleScopes[view])) {
          googleStatus.textContent = 'Google access was not granted.';
          return;
        }
        googleTokens.set(view, {value:response.access_token, until:Date.now() + Number(response.expires_in) * 1000});
        googleUpdateControls();
        if (view === 'gmail') void googleInbox();
        else {
          try { await googleDrivePicker(response.access_token, version); }
          catch (error) { if (version === googleVersion) googleStatus.textContent = error.message || 'Drive Picker could not be opened.'; }
        }
      }
    }).requestAccessToken({prompt:'select_account'});
  } catch (error) {
    if (version === googleVersion) googleStatus.textContent = error.message || 'Google could not be opened.';
  }
};
googleEl('googleDisconnect').onclick = () => {
  const token = googleToken(googleView);
  googleTokens.clear();
  googleDriveFiles.clear();
  googleShow(googleView);
  if (token) google.accounts.oauth2.revoke(token, () => {});
};
`
