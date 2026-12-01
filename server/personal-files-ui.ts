export const personalFilesMarkup = `
<section aria-labelledby="personalFilesTitle">
<h3 id="personalFilesTitle">My Documents</h3>
<form id="personalFolderForm">
<label for="personalFolderName">New folder name</label>
<input id="personalFolderName" required maxlength="120">
<button type="submit">Create folder</button>
</form>
<label for="personalFolderSelect">Folder</label>
<select id="personalFolderSelect"></select>
<form id="personalUploadForm" hidden>
<label for="personalUpload">Upload PDF, Word or Excel · up to 10 MB</label>
<input id="personalUpload" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx" required>
<button type="submit">Upload document</button>
</form>
<p id="personalFileStatus" role="status"></p>
<div id="personalFileList" class="work-list"></div>
</section>
`

export const personalFilesScript = String.raw`
const folderSelect = document.getElementById('personalFolderSelect');
const folderForm = document.getElementById('personalFolderForm');
const uploadForm = document.getElementById('personalUploadForm');
const fileStatus = document.getElementById('personalFileStatus');
const fileList = document.getElementById('personalFileList');
let personalDocuments = [];

function drawPersonalFiles() {
  uploadForm.hidden = !folderSelect.value;
  fileList.replaceChildren();
  const files = personalDocuments.filter(file => file.folder === folderSelect.value);
  if (!files.length) fileList.append(paragraph(folderSelect.value ? 'No documents in this folder.' : 'Create a folder to store documents.'));
  for (const file of files) {
    const row = document.createElement('div');
    const link = document.createElement('a');
    link.href = '/api/account/files/download/' + file.id;
    link.textContent = file.name;
    row.append(link, paragraph(Math.ceil(file.size / 1024) + ' KB · ' + new Date(file.uploaded_at).toLocaleDateString()));
    fileList.append(row);
  }
}

async function loadPersonalFiles(preferred = folderSelect.value) {
  const data = await request('files');
  personalDocuments = data.files;
  setOptions(folderSelect, data.folders.map(folder => [folder.id, folder.name]));
  if (data.folders.some(folder => folder.id === preferred)) folderSelect.value = preferred;
  drawPersonalFiles();
}

folderSelect.onchange = drawPersonalFiles;
function personalFileAction(form, action) {
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    fileStatus.textContent = '';
    try { await action(); }
    catch (error) { fileStatus.textContent = error.message; }
    finally { button.disabled = false; }
  };
}
personalFileAction(folderForm, async () => {
  const name = document.getElementById('personalFolderName');
  const folder = await request('files/folders', { name:name.value });
  folderForm.reset();
  await loadPersonalFiles(folder.id);
  fileStatus.textContent = 'Folder created.';
});
personalFileAction(uploadForm, async () => {
  const form = new FormData();
  form.append('file', document.getElementById('personalUpload').files[0]);
  const response = await fetch('/api/account/files/' + folderSelect.value, {method:'POST',body:form});
  if (!response.ok) throw Error((await response.json()).error || 'Upload failed');
  uploadForm.reset();
  await loadPersonalFiles();
  fileStatus.textContent = 'Document uploaded.';
});
`
