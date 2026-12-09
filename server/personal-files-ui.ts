export const personalFilesMarkup = `
<section id="personalFiles" aria-labelledby="filesHeading">
  <div class="files-toolbar">
    <h3 id="filesHeading">File library</h3>
    <div class="files-controls" id="fileCreateActions">
      <button type="button" class="files-secondary" id="newFolder">New folder</button>
      <button type="button" id="chooseFiles">Upload files</button>
      <input id="uploadFiles" type="file" multiple hidden
        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.heic">
    </div>
  </div>
  <nav class="files-controls files-views" aria-label="File views">
    <button type="button" data-file-view="mine" aria-current="true">My Files</button>
    <button type="button" data-file-view="shared">Shared with Me</button>
    <button type="button" data-file-view="trash">Trash</button>
  </nav>
  <div class="files-toolbar">
    <button type="button" class="files-secondary" id="fileRoot" hidden>Back to My Files</button>
    <strong id="fileLocation"></strong>
    <input id="searchFiles" type="search" placeholder="Search files" aria-label="Search files">
  </div>
  <p id="filesStatus" role="status"></p>
  <div id="filesList" class="work-list"></div>
  <dialog id="filePreviewDialog" aria-labelledby="filePreviewTitle">
    <div class="files-toolbar"><h3 id="filePreviewTitle"></h3><button type="button" id="closeFilePreview">Close preview</button></div>
    <div id="filePreviewContent"></div>
    <nav id="filePreviewNav" class="files-controls" aria-label="Preview pages" hidden>
      <button type="button" id="filePreviewPrev">Previous</button><span id="filePreviewPage" aria-live="polite"></span><button type="button" id="filePreviewNext">Next</button>
    </nav>
  </dialog>
  <dialog id="fileDialog" aria-labelledby="fileDialogTitle">
    <h3 id="fileDialogTitle"></h3>
    <form id="folderForm">
      <label for="folderName">Folder name</label>
      <input id="folderName" required maxlength="100">
      <button>Create folder</button>
    </form>
    <form id="fileShareForm" hidden>
      <p id="fileShareName"></p>
      <label for="staffSearch">Find a team member</label>
      <input type="search" id="staffSearch" placeholder="Name or department">
      <label for="fileRecipient">Staff directory</label>
      <select id="fileRecipient" required></select>
      <button id="sendFileShare" disabled>Share document</button>
      <h4>People with access</h4>
      <div id="fileShares"></div>
    </form>
    <p id="fileDialogStatus" role="status"></p>
    <button type="button" class="files-secondary" id="closeFileDialog">Close</button>
  </dialog>
</section>
`

export const personalFilesScript = String.raw`
const fileEl = id => document.getElementById(id);
const fileRequest = (path, body) => request('personal-files/' + path, body);
let fileView = 'mine', activeFolder = '', fileData, shareFile, staffDirectory = [], filesLoadId = 0;
const fileDialog = fileEl('fileDialog');
const fileMessage = message => { fileEl('filesStatus').textContent = message; };

function fileButton(label, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'files-secondary';
  button.textContent = label;
  button.onclick = action;
  return button;
}

async function loadPersonalFiles() {
  const attempt = ++filesLoadId;
  try {
    const data = await fileRequest('list');
    if (attempt !== filesLoadId) return;
    fileData = data;
    renderPersonalFiles();
    const recent = fileEl('recentFiles');
    if (!recent) return;
    const files = [...data.files.filter(file => !file.deleted_at),...data.shared]
      .sort((a,b) => new Date(b.uploaded_at) - new Date(a.uploaded_at)).slice(0,4);
    recent.replaceChildren(...files.map(file => fileButton(file.name, () => {
      document.querySelector('[data-panel=filesPanel]').click();
      void openFilePreview(file);
    })));
    if (!files.length) recent.append(paragraph('Your recent documents appear here.'));
  } catch (error) {
    if (attempt === filesLoadId) fileMessage(error.message);
  }
}

function renderPersonalFiles() {
  if (!fileData) return;
  const list = fileEl('filesList');
  const search = fileEl('searchFiles').value.trim().toLowerCase();
  const folder = fileData.folders.find(item => item.id === activeFolder);
  fileEl('fileLocation').textContent = fileView === 'mine' && folder ? folder.name : '';
  fileEl('fileRoot').hidden = fileView !== 'mine' || !folder;
  fileEl('fileCreateActions').hidden = fileView !== 'mine';
  fileEl('newFolder').hidden = Boolean(folder);
  list.replaceChildren();
  const matches = item => item.name.toLowerCase().includes(search);
  if (fileView === 'mine' && !folder) {
    for (const item of fileData.folders.filter(matches)) {
      const row = document.createElement('div');
      row.className = 'files-row';
      row.append(paragraph(item.name + ' · Folder'), fileButton('Open', () => {
        activeFolder = item.id;
        fileEl('searchFiles').value = '';
        renderPersonalFiles();
      }));
      list.append(row);
    }
  }
  const files = fileView === 'shared' ? fileData.shared :
    fileData.files.filter(item => fileView === 'trash' ? Boolean(item.deleted_at) :
      !item.deleted_at && (item.folder_id || '') === activeFolder);
  for (const item of files.filter(matches)) {
    const row = document.createElement('div');
    row.className = 'files-row';
    const info = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = item.name;
    info.append(title, paragraph((item.owner ? 'Shared by ' + item.owner + ' · ' : '') +
      new Intl.NumberFormat('en', {maximumFractionDigits:1}).format(item.size / 1024) + ' KB'));
    const actions = document.createElement('div');
    actions.className = 'files-controls';
    if (fileView === 'trash') {
      actions.append(fileButton('Restore', () => changeFile(item, 'restore', 'File restored.')));
    } else {
      const download = document.createElement('a');
      download.href = '/api/account/personal-files/' + item.id + '/download';
      download.textContent = 'Download';
      download.setAttribute('aria-label', 'Download ' + item.name);
      actions.append(fileButton('Preview', () => openFilePreview(item)), download);
      if (fileView === 'mine') actions.append(
        fileButton('Share', () => openFileShare(item)),
        fileButton('Delete', () => changeFile(item, 'trash', 'File moved to Trash.'))
      );
    }
    row.append(info, actions);
    list.append(row);
  }
  if (!list.childElementCount) list.append(paragraph(search ? 'No matching files.' : 'No files here yet.'));
}

for (const button of document.querySelectorAll('[data-file-view]')) {
  button.onclick = () => {
    fileView = button.dataset.fileView;
    activeFolder = '';
    fileEl('searchFiles').value = '';
    for (const tab of document.querySelectorAll('[data-file-view]')) tab.setAttribute('aria-current', String(tab === button));
    renderPersonalFiles();
    void loadPersonalFiles();
  };
}
fileEl('searchFiles').oninput = renderPersonalFiles;
fileEl('fileRoot').onclick = () => { activeFolder = ''; fileEl('searchFiles').value = ''; renderPersonalFiles(); };
fileEl('chooseFiles').onclick = () => fileEl('uploadFiles').click();
fileEl('uploadFiles').onchange = async event => {
  const files = [...event.target.files];
  const folder = activeFolder;
  event.target.value = '';
  if (!files.length) return;
  fileEl('chooseFiles').disabled = true;
  const errors = [];
  fileMessage('Uploading files…');
  for (const file of files) {
    try {
      const body = new FormData();
      body.append('file', file);
      if (folder) body.append('folder', folder);
      const response = await fetch('/api/account/personal-files/upload', {method:'POST',body});
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw Error(error.error || (response.status === 413 ? 'Maximum file size is 15 MB.' : 'Upload failed.'));
      }
    } catch (error) {
      errors.push(file.name + ': ' + error.message);
    }
  }
  fileEl('chooseFiles').disabled = false;
  fileMessage(errors.length ? errors.join(' ') : 'Upload complete.');
  await loadPersonalFiles();
};

const previewDialog = fileEl('filePreviewDialog');
let previewRequest = 0;
fileEl('closeFilePreview').onclick = () => previewDialog.close();
previewDialog.addEventListener('close', () => {
  ++previewRequest;
  fileEl('filePreviewContent').replaceChildren();
  fileEl('filePreviewNav').hidden = true;
});
async function openFilePreview(item) {
  const current = ++previewRequest;
  const content = fileEl('filePreviewContent');
  const nav = fileEl('filePreviewNav');
  fileEl('filePreviewTitle').textContent = item.name;
  content.replaceChildren(paragraph('Loading preview…'));
  nav.hidden = true;
  previewDialog.showModal();
  try {
    const data = await fileRequest(item.id + '/preview');
    if (!previewDialog.open || current !== previewRequest) return;
    content.replaceChildren();
    if (data.kind === 'text') {
      const text = document.createElement('pre');
      text.textContent = data.text;
      if (data.office) content.append(paragraph('Text and cell values preview. Download to see the original layout.'));
      content.append(text);
      if (data.truncated) content.append(paragraph('Preview truncated. Download to see the full file.'));
    } else {
      const image = document.createElement('img');
      let page = 0;
      const display = () => {
        image.src = data.pages[page];
        image.alt = item.name + ' · Page ' + (page+1);
        fileEl('filePreviewPage').textContent = 'Page ' + (page+1) + ' of ' + data.pages.length;
        fileEl('filePreviewPrev').disabled = page === 0;
        fileEl('filePreviewNext').disabled = page === data.pages.length-1;
      };
      fileEl('filePreviewPrev').onclick = () => { if (page>0) { page--; display(); } };
      fileEl('filePreviewNext').onclick = () => { if (page<data.pages.length-1) { page++; display(); } };
      nav.hidden = data.pages.length < 2;
      content.append(image);
      display();
    }
  } catch (error) {
    if (previewDialog.open && current === previewRequest) content.replaceChildren(paragraph(error.message));
  }
}

async function changeFile(file, action, message) {
  try {
    await fileRequest(file.id + '/' + action, {});
    fileMessage(message);
    await loadPersonalFiles();
  } catch (error) { fileMessage(error.message); }
}
function openFileDialog(sharing) {
  fileEl('fileDialogTitle').textContent = sharing ? 'Share document' : 'New folder';
  fileEl('folderForm').hidden = sharing;
  fileEl('fileShareForm').hidden = !sharing;
  fileEl('fileDialogStatus').textContent = '';
  fileDialog.showModal();
}
fileEl('closeFileDialog').onclick = () => fileDialog.close();
fileEl('newFolder').onclick = () => {
  fileEl('folderName').value = '';
  openFileDialog(false);
  fileEl('folderName').focus();
};
fileEl('folderForm').onsubmit = async event => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  try {
    await fileRequest('folders', {name:fileEl('folderName').value});
    fileDialog.close();
    fileMessage('Folder created.');
    await loadPersonalFiles();
  } catch (error) { fileEl('fileDialogStatus').textContent = error.message; }
  finally { button.disabled = false; }
};
function filterShareStaff() {
  const search = fileEl('staffSearch').value.trim().toLowerCase();
  const matches = staffDirectory.filter(person => (person.full_name + ' ' + person.department).toLowerCase().includes(search));
  setOptions(fileEl('fileRecipient'), [['', 'Choose a team member'], ...matches.map(person =>
    [person.id, person.full_name + (person.department ? ' · ' + person.department : '')])]);
  fileEl('sendFileShare').disabled = true;
}
fileEl('staffSearch').oninput = filterShareStaff;
fileEl('fileRecipient').onchange = () => { fileEl('sendFileShare').disabled = !fileEl('fileRecipient').value; };

async function showFileShares(item) {
  const shares = await fileRequest(item.id + '/shares');
  if (shareFile !== item || !fileDialog.open || fileEl('fileShareForm').hidden) return;
  const list = fileEl('fileShares');
  list.replaceChildren();
  if (!shares.length) list.append(paragraph('Only you have access.'));
  for (const share of shares) {
    const row = document.createElement('div');
    row.className = 'files-row';
    row.append(paragraph(share.full_name), fileButton('Remove access', async () => {
      try {
        await fileRequest(item.id + '/revoke', {recipient:share.id});
        await showFileShares(item);
      } catch (error) { fileEl('fileDialogStatus').textContent = error.message; }
    }));
    list.append(row);
  }
}
async function openFileShare(item) {
  shareFile = item;
  staffDirectory = [];
  fileEl('fileShareName').textContent = item.name;
  fileEl('staffSearch').value = '';
  fileEl('fileShares').replaceChildren();
  filterShareStaff();
  openFileDialog(true);
  try {
    const directory = await fileRequest('staff');
    if (shareFile !== item || !fileDialog.open || fileEl('fileShareForm').hidden) return;
    staffDirectory = directory;
    filterShareStaff();
    await showFileShares(item);
  } catch (error) { fileEl('fileDialogStatus').textContent = error.message; }
}
fileEl('fileShareForm').onsubmit = async event => {
  event.preventDefault();
  const item = shareFile;
  const recipient = fileEl('fileRecipient').value;
  if (!item || !recipient) return;
  const button = fileEl('sendFileShare');
  button.disabled = true;
  try {
    await fileRequest(item.id + '/share', {recipient});
    if (shareFile !== item || !fileDialog.open || fileEl('fileShareForm').hidden) return;
    fileEl('fileDialogStatus').textContent = 'Document shared.';
    await showFileShares(item);
  } catch (error) { fileEl('fileDialogStatus').textContent = error.message; }
  finally { button.disabled = !fileEl('fileRecipient').value; }
};
`
