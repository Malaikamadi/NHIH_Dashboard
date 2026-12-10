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
      <nav id="inlineFilePages" class="files-controls" aria-label="Preview controls" hidden></nav>
      <div id="inlineFileContent"></div>
    </aside>
  </div>
  <dialog id="filePreviewDialog" aria-labelledby="filePreviewTitle">
    <div class="files-toolbar"><h3 id="filePreviewTitle"></h3><button type="button" id="closeFilePreview">Close preview</button></div>
    <nav id="filePreviewNav" class="files-controls" aria-label="Preview controls" hidden></nav>
    <div id="filePreviewContent"></div>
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
  if(data.kind==='txt'){
    const text=document.createElement('pre');
    text.textContent=data.text;
    content.append(text);
    return;
  }
  if(data.kind==='csv'){
    renderCsvPreview(data.text,content,nav);
    return;
  }
  const frame=document.createElement('div');
  frame.className='file-viewer-page';
  const image=document.createElement('img');
  const status=paragraph('');
  status.setAttribute('role','status');
  status.hidden=true;
  const retry=fileButton('Retry page',()=>display());
  retry.hidden=true;
  const pageLabel=document.createElement('span');
  pageLabel.setAttribute('aria-live','polite');
  const paged=data.kind==='document';
  const pageCount=paged?data.pageCount:data.pages.length;
  const extension=item.name.split('.').pop().toLowerCase();
  const unit=['ppt','pptx'].includes(extension)?'Slide':['xls','xlsx'].includes(extension)?'Sheet':'Page';
  let page=1;
  const pageNumber=document.createElement('input');
  pageNumber.type='number';
  pageNumber.min='1';
  pageNumber.max=String(pageCount);
  pageNumber.setAttribute('aria-label',unit+' number');
  pageNumber.onchange=()=>{
    const nextPage=pageNumber.valueAsNumber;
    if(Number.isInteger(nextPage)&&nextPage>=1&&nextPage<=pageCount)page=nextPage;
    display();
  };
  const prev=fileButton('Previous',()=>{page--;display();});
  const next=fileButton('Next',()=>{page++;display();});
  const zoom=fileButton('Actual size',()=>{
    const expanded=frame.classList.toggle('actual-size');
    zoom.textContent=expanded?'Fit to width':'Actual size';
    zoom.setAttribute('aria-pressed',String(expanded));
  });
  zoom.setAttribute('aria-pressed','false');
  const sheets=document.createElement('div');
  sheets.className='file-preview-sheets';
  sheets.setAttribute('role','group');
  sheets.setAttribute('aria-label','Workbook sheets');
  const sheetButtons=(data.sheetNames||[]).map((name,index)=>fileButton(name,()=>{
    page=index+1;
    display();
  }));
  sheets.append(...sheetButtons);
  function display(){
    sheetButtons.forEach((button,index)=>button.setAttribute('aria-pressed',String(index===page-1)));
    status.hidden=!paged;
    status.textContent='Loading '+unit.toLowerCase()+'…';
    retry.hidden=true;
    image.hidden=paged;
    frame.scrollTo(0,0);
    image.src=paged?'/api/account/personal-files/'+encodeURIComponent(item.id)+'/preview/page/'+page:data.pages[page-1];
    image.alt=item.name+' · '+unit+' '+page;
    pageNumber.value=String(page);
    pageLabel.textContent='of '+pageCount;
    prev.disabled=page===1;
    next.disabled=page===pageCount;
  }
  image.onload=()=>{image.hidden=false;status.hidden=true;retry.hidden=true;};
  image.onerror=()=>{status.hidden=false;status.textContent='Unable to display this '+unit.toLowerCase()+'.';retry.hidden=false;};
  if(pageCount>1)nav.append(prev,pageNumber,pageLabel,next);
  nav.append(zoom);
  nav.hidden=false;
  frame.append(image);
  content.append(status,retry,frame);
  if(sheetButtons.length)content.append(sheets);
  display();
}
function renderCsvPreview(text,content,nav) {
  const grid=document.createElement('div');
  grid.className='file-viewer-page';
  const table=document.createElement('table');
  table.className='file-preview-table';
  table.setAttribute('aria-label','CSV data');
  const rows=table.createTBody();
  grid.append(table);
  content.append(grid);
  const offsets=[0];
  let page=0;
  const label=document.createElement('span');
  label.setAttribute('aria-live','polite');
  const previous=fileButton('Previous rows',()=>{page--;display();});
  const next=fileButton('Next rows',()=>{page++;display();});
  function display(){
    let position=offsets[page];
    rows.replaceChildren();
    // Read fields sequentially so quoted commas, quotes and line breaks stay in their cells.
    const fields=/"((?:[^"]|"")*)"(?=,|\r|\n|$)|([^,\r\n]*)/y;
    for(let count=0;count<50&&position<text.length;count++){
      const row=rows.insertRow();
      const number=document.createElement('th');
      number.scope='row';
      number.textContent=String(page*50+count+1);
      row.append(number);
      do {
        fields.lastIndex=position;
        const match=fields.exec(text);
        row.insertCell().textContent=match[1]===undefined?match[2]:match[1].replace(/""/g,'"');
        position=fields.lastIndex;
        if(text[position]!==',')break;
        position++;
      } while(position<=text.length);
      if(text.charCodeAt(position)===13)position++;
      if(text.charCodeAt(position)===10)position++;
    }
    offsets[page+1]=position;
    previous.disabled=page===0;
    next.disabled=position>=text.length;
    label.textContent=rows.rows.length?'Rows '+(page*50+1)+'–'+(page*50+rows.rows.length):'Empty spreadsheet';
    grid.scrollTo(0,0);
  }
  nav.append(previous,label,next);
  nav.hidden=false;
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
