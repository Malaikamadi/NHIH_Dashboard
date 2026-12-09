export const personalFilesMarkup = `
<section id="personalFiles" aria-labelledby="filesHeading">
  <div class="files-toolbar files-heading-bar">
    <div class="files-title"><h2 id="filesHeading">Files</h2><p id="filesCount" aria-live="polite"></p></div>
    <div class="files-controls" id="fileCreateActions">
      <button type="button" class="files-secondary" id="newFolder">New folder</button>
      <button type="button" id="chooseFiles">Upload files</button>
      <input id="uploadFiles" type="file" multiple hidden
        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.heic">
    </div>
  </div>
  <nav class="files-controls files-views" aria-label="File sections">
    <button type="button" data-file-view="mine" aria-current="true">My Files</button>
    <button type="button" data-file-view="shared">Shared with Me</button>
    <button type="button" data-file-view="trash">Trash</button>
  </nav>
  <div class="files-browser-bar">
    <input id="searchFiles" type="search" placeholder="Search files" aria-label="Search files">
    <label class="files-sort" for="sortFiles">
      <span>Sort by</span>
      <select id="sortFiles"><option value="name">Name</option><option value="date">Date added</option><option value="size">Size</option></select>
    </label>
    <div class="files-controls files-layout-options" role="group" aria-label="File display">
      <button type="button" data-file-layout="grid" aria-pressed="false">Grid</button>
      <button type="button" data-file-layout="list" aria-pressed="true">List</button>
      <button type="button" data-file-layout="preview" aria-pressed="false">Preview</button>
    </div>
  </div>
  <div class="files-controls files-folder-location">
    <button type="button" class="files-secondary" id="fileRoot" hidden>Back to My Files</button>
    <strong id="fileLocation"></strong>
  </div>
  <p id="filesStatus" role="status"></p>
  <div id="filesBrowser">
    <div class="files-list-wrap">
      <div id="filesColumns" hidden><span>Name</span><span>Type</span><span>Size</span><span>Date added</span><span>Actions</span></div>
      <div id="filesList" class="work-list"></div>
    </div>
    <aside id="inlineFilePreview" aria-labelledby="inlineFileTitle" hidden>
      <h4 id="inlineFileTitle">File preview</h4>
      <div id="inlineFileContent"></div>
      <nav id="inlineFilePages" class="files-controls" aria-label="Preview pages" hidden></nav>
    </aside>
  </div>
  <dialog id="filePreviewDialog" aria-labelledby="filePreviewTitle">
    <div class="files-toolbar"><h3 id="filePreviewTitle"></h3><button type="button" id="closeFilePreview">Close preview</button></div>
    <div id="filePreviewContent"></div>
    <nav id="filePreviewNav" class="files-controls" aria-label="Preview pages" hidden>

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
let fileLayout='list', fileLayoutOwner='', inlineSelection='', inlineRequest=0;
const fileLayouts=['grid','list','preview'];
function loadFileLayoutPreference() {
  if(!current||fileLayoutOwner===current.id)return;
  fileLayoutOwner=current.id;
  try {
    const mode=localStorage.getItem('nhih-files-layout:'+current.id);
    if(fileLayouts.includes(mode))fileLayout=mode;
  }catch{}
}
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
  loadFileLayoutPreference();
  const attempt = ++filesLoadId;
  try {
    const data = await fileRequest('list');
    if (attempt !== filesLoadId) return;
    fileData = data;
    renderPersonalFiles();
  } catch (error) {
    if (attempt === filesLoadId) fileMessage(error.message);
  }
}

const fileSize=new Intl.NumberFormat('en',{maximumFractionDigits:1});
const fileDate=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeZone:'Africa/Freetown'});
function makeFileLabel(item,folder) {
  const name=document.createElement('button');
  name.type='button';
  name.className='file-browser-name';
  const badge=document.createElement('span');
  const ext=folder?'folder':item.name.includes('.')?item.name.split('.').pop().toLowerCase():'file';
  badge.className='file-type-badge file-type-'+(['folder','pdf','xlsx','docx','png','jpg'].includes(ext)?ext:'generic');
  badge.textContent=folder?'Folder':ext.slice(0,8).toUpperCase();
  badge.setAttribute('aria-hidden','true');
  const text=document.createElement('strong');
  text.textContent=item.name;
  name.append(badge,text);
  return name;
}
function resetInlineFile() {
  inlineSelection='';
  inlineRequest++;
  fileEl('inlineFileTitle').textContent='File preview';
  fileEl('inlineFileContent').replaceChildren(paragraph('Select a file to preview it here.'));
  fileEl('inlineFilePages').hidden=true;
}
async function selectInlineFile(item) {
  resetInlineFile();
  inlineSelection=item.id;
  const attempt=inlineRequest;
  renderPersonalFiles();
  const content=fileEl('inlineFileContent');
  fileEl('inlineFileTitle').textContent=item.name;
  content.replaceChildren(paragraph('Loading preview…'));
  try {
    const data=await fileRequest(item.id+'/preview');
    if(attempt!==inlineRequest)return;
    renderFilePreview(item,data,content,fileEl('inlineFilePages'));
  } catch(error) {
    if(attempt===inlineRequest)content.replaceChildren(paragraph(error.message));
  }
  if(attempt===inlineRequest && matchMedia('(max-width:800px)').matches) {
    fileEl('inlineFilePreview').scrollIntoView({block:'nearest'});
  }
}
function fileRow(item,folder) {
  const row=document.createElement('div');
  row.className='files-row'+(inlineSelection===item.id?' file-selected':'');
  const name=makeFileLabel(item,folder);
  const activate=folder?()=>{
    activeFolder=item.id;
    fileEl('searchFiles').value='';
    resetInlineFile();
    renderPersonalFiles();
  }:()=>fileLayout==='preview'?selectInlineFile(item):openFilePreview(item);
  name.disabled=fileView==='trash';
  if(!name.disabled)name.onclick=activate;
  if(!folder&&fileLayout==='preview'&&fileView!=='trash')name.setAttribute('aria-pressed',String(inlineSelection===item.id));
  const info=document.createElement('div');
  info.className='file-name-cell';
  info.append(name);
  if(item.owner)info.append(paragraph('Shared by '+item.owner));
  const type=paragraph(folder?'Folder':item.name.includes('.')?item.name.split('.').pop().toUpperCase():'File');
  const size=paragraph(folder?'—':fileSize.format(item.size/1024)+' KB');
  const date=paragraph(item.uploaded_at?fileDate.format(new Date(item.uploaded_at)):'—');
  type.className='file-detail file-kind';
  size.className='file-detail file-size';
  date.className='file-detail file-date';
  const actions=document.createElement('div');
  actions.className='files-controls file-row-actions';
  if(folder)actions.append(fileButton('Open',activate));
  else if(fileView==='trash')actions.append(fileButton('Restore',()=>changeFile(item,'restore','File restored.')));
  else {
    const download=document.createElement('a');
    download.href='/api/account/personal-files/'+encodeURIComponent(item.id)+'/download';
    download.textContent='Download';
    download.setAttribute('aria-label','Download '+item.name);
    const preview=fileButton('Preview',activate);
    const extras=[download];
    if(fileView==='mine')extras.push(
      fileButton('Share',()=>openFileShare(item)),
      fileButton('Delete',()=>changeFile(item,'trash','File moved to Trash.'))
    );
    actions.append(preview);
    if(fileLayout==='grid'){
      const more=document.createElement('details');
      more.className='file-more';
      const toggle=document.createElement('summary');
      toggle.textContent='···';
      toggle.setAttribute('aria-label','More actions for '+item.name);
      const menu=document.createElement('div');
      menu.className='file-more-actions';
      menu.append(...extras);
      more.append(toggle,menu);
      more.addEventListener('focusout',event=>{
        if(!more.contains(event.relatedTarget))more.open=false;
      });
      more.addEventListener('keydown',event=>{
        if(event.key==='Escape'&&more.open){
          event.preventDefault();
          more.open=false;
          toggle.focus();
        }
      });
      menu.addEventListener('click',()=>{
        more.open=false;
        if(document.activeElement===document.body)toggle.focus();
      });
      actions.append(more);
    } else actions.append(...extras);
  }
  row.append(info,type,size,date,actions);
  return row;
}
function renderPersonalFiles() {
  if(!fileData)return;
  const list=fileEl('filesList');
  const search=fileEl('searchFiles').value.trim().toLowerCase();
  const folder=fileData.folders.find(item=>item.id===activeFolder);
  fileEl('fileLocation').textContent=fileView==='mine'&&folder?'My Files / '+folder.name:'';
  fileEl('fileRoot').hidden=fileView!=='mine'||!folder;
  fileEl('fileCreateActions').hidden=fileView!=='mine';
  fileEl('newFolder').hidden=Boolean(folder);
  const split=fileLayout==='preview'&&fileView!=='trash';
  fileEl('filesBrowser').dataset.layout=split?'preview':fileLayout==='grid'?'grid':'list';
  fileEl('inlineFilePreview').hidden=!split;
  const matches=item=>item.name.toLowerCase().includes(search);
  const folders=fileView==='mine'&&!folder?fileData.folders.filter(matches):[];
  const files=(fileView==='shared'?fileData.shared:fileData.files.filter(item=>fileView==='trash'
    ?Boolean(item.deleted_at):!item.deleted_at&&(item.folder_id||'')===activeFolder)).filter(matches);
  const order=fileEl('sortFiles').value;
  const byName=(a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'});
  folders.sort(byName);
  files.sort((a,b)=>(order==='size'?b.size-a.size:order==='date'
    ? new Date(b.uploaded_at)-new Date(a.uploaded_at):0)||byName(a,b));
  if(!split||!files.some(item=>item.id===inlineSelection)){
    if(inlineSelection||!fileEl('inlineFileContent').childElementCount)resetInlineFile();
  }
  list.replaceChildren(...folders.map(item=>fileRow(item,true)),...files.map(item=>fileRow(item,false)));
  const count=folders.length+files.length;
  fileEl('filesColumns').hidden=!count||fileLayout==='grid';
  fileEl('filesCount').textContent=count+' '+(count===1?'item':'items');
  for(const button of document.querySelectorAll('[data-file-layout]'))button.setAttribute('aria-pressed',String(button.dataset.fileLayout===fileLayout));
  if(!count){
    const empty=document.createElement('div');
    empty.className='workspace-files-empty';
    const heading=document.createElement('strong');
    heading.textContent=search?'No matching files.':fileView==='mine'?'No files yet.':fileView==='shared'?'No files shared with you yet.':'Trash is empty.';
    empty.append(heading);
    if(!search&&fileView==='mine')empty.append(paragraph('Upload files or create a new folder to get started.'));
    list.append(empty);
  }
}
for(const button of document.querySelectorAll('[data-file-layout]')){
  button.onclick=()=>{
    fileLayout=button.dataset.fileLayout;
    try{if(current)localStorage.setItem('nhih-files-layout:'+current.id,fileLayout);}catch{}
    renderPersonalFiles();
  };
}
fileEl('sortFiles').onchange=renderPersonalFiles;

for (const button of document.querySelectorAll('[data-file-view]')) {
  button.onclick = () => {
    fileView = button.dataset.fileView;
    activeFolder = '';
    resetInlineFile();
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
function renderFilePreview(item,data,content,nav) {
  content.replaceChildren();
  nav.replaceChildren();
  nav.hidden=true;
  if(data.kind==='text'){
    const text=document.createElement('pre');
    text.textContent=data.text;
    if(data.office)content.append(paragraph('Text and cell values preview. Download to see the original layout.'));
    content.append(text);
    if(data.truncated)content.append(paragraph('Preview truncated. Download to see the full file.'));
    return;
  }
  const image=document.createElement('img');
  const pageLabel=document.createElement('span');
  pageLabel.setAttribute('aria-live','polite');
  let page=0;
  const prev=fileButton('Previous',()=>{if(page>0){page--;display();}});
  const next=fileButton('Next',()=>{if(page<data.pages.length-1){page++;display();}});
  function display(){
    image.src=data.pages[page];
    image.alt=item.name+' · Page '+(page+1);
    pageLabel.textContent='Page '+(page+1)+' of '+data.pages.length;
    prev.disabled=page===0;
    next.disabled=page===data.pages.length-1;
  }
  nav.append(prev,pageLabel,next);
  nav.hidden=data.pages.length<2;
  content.append(image);
  display();
}
async function openFilePreview(item) {
  const current=++previewRequest;
  const content=fileEl('filePreviewContent');
  const nav=fileEl('filePreviewNav');
  fileEl('filePreviewTitle').textContent=item.name;
  content.replaceChildren(paragraph('Loading preview…'));
  nav.hidden=true;
  previewDialog.showModal();
  try {
    const data=await fileRequest(item.id+'/preview');
    if(previewDialog.open&&current===previewRequest)renderFilePreview(item,data,content,nav);
  } catch(error) {
    if(previewDialog.open&&current===previewRequest)content.replaceChildren(paragraph(error.message));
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
