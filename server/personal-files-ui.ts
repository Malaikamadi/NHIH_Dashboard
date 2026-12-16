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
    <button type="button" class="files-secondary" id="fileRoot" hidden>Back</button>
    <strong id="fileLocation"></strong>
  </div>
  <p id="filesStatus" role="status"></p>
  <div id="filesBrowser">
    <div class="files-list-wrap">
      <div id="filesColumns" hidden><span>Name</span><span>Type</span><span>Size</span><span>Date added</span><span>Actions</span></div>
      <div id="filesList" class="work-list"></div>
    </div>
    <aside id="inlineFilePreview" aria-labelledby="inlineFileTitle" hidden>
      <div class="files-toolbar"><h4 id="inlineFileTitle">File preview</h4><button type="button" class="files-secondary" id="openFullFilePreview" hidden>Open viewer</button></div>
      <nav id="inlineFilePages" class="files-controls" aria-label="Preview controls" hidden></nav>
      <div id="inlineFileContent"></div>
    </aside>
  </div>
  <dialog id="filePreviewDialog" aria-labelledby="filePreviewTitle">
    <div id="fileViewerShell">
      <div class="file-viewer-header">
        <div class="file-viewer-identity"><span id="filePreviewType"></span><h3 id="filePreviewTitle"></h3></div>
        <div class="file-viewer-actions">
          <a id="downloadFilePreview">Download</a>
          <button type="button" id="toggleFileFullscreen" aria-pressed="false">Full screen</button>
          <button type="button" id="closeFilePreview" aria-label="Close preview">Close</button>
        </div>
      </div>
      <div id="filePreviewContent" tabindex="0" role="region" aria-label="File content"></div>
      <div id="fileViewerFooter">
        <nav id="filePreviewNav" class="files-controls" aria-label="Preview pages" hidden></nav>
        <div id="fileZoomControls" class="file-viewer-actions" role="group" aria-label="Image zoom" hidden>
          <button type="button" id="zoomFileOut" aria-label="Zoom out">−</button>
          <button type="button" id="zoomFileFit">Fit</button>
          <button type="button" id="zoomFileIn" aria-label="Zoom in">+</button>
          <span id="fileZoomValue" aria-live="polite"></span>
        </div>
      </div>
    </div>
  </dialog>
  <dialog id="fileDialog" aria-labelledby="fileDialogTitle">
    <h3 id="fileDialogTitle"></h3>
    <form id="folderForm">
      <label for="folderName">Folder name</label>
      <input id="folderName" required maxlength="100">
      <button>Create folder</button>
    </form>
    <form id="fileEditForm" hidden>
      <label id="fileEditNameField">Name<input id="fileEditName" maxlength="255"></label>
      <label id="fileDestinationField">Destination<select id="fileDestination"></select></label>
      <p id="fileDestinationNote" hidden>People with access to the destination folder can open its contents.</p>
      <button id="saveFileEdit">Save</button>
    </form>
    <form id="fileShareForm" hidden>
      <p id="fileShareName"></p>
      <label for="staffSearch">Find a staff member</label>
      <input type="search" id="staffSearch" placeholder="Name or department">
      <label for="fileRecipient">Staff directory</label>
      <select id="fileRecipient" required></select>
      <button id="sendFileShare" disabled>Share</button>
      <h4>Direct shares</h4>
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
let fileView='mine', activeFolder='', fileGroup='', fileData, shareFile, staffDirectory=[], filesLoadId=0;
let fileEdit;
function selectFileView(view) {
  fileView = view;
  activeFolder = '';
  fileEl('searchFiles').value = '';
  resetInlineFile();
  for (const tab of document.querySelectorAll('[data-file-view]')) {
    tab.setAttribute('aria-current',String(tab.dataset.fileView===view));
  }
}
function useFileWorkspace(group) {
  if (fileGroup===group) return;
  fileGroup=group;
  filesLoadId++;
  fileData=undefined;
  selectFileView('mine');
  fileEl('filesList').replaceChildren();
  fileEl('filesCount').textContent='';
  fileEl('fileLocation').textContent='';
  fileEl('fileRoot').hidden=true;
  fileEl('fileCreateActions').hidden=true;
  fileEl('filesColumns').hidden=true;
  fileEl('inlineFilePreview').hidden=true;
  fileEl('filesHeading').textContent=group?'Team files':'Files';
  fileEl('filesStatus').textContent='';
  fileEl('filesList').textContent='Loading files…';
  fileEl('filesList').setAttribute('aria-busy','true');
  fileEl('newFolder').disabled=true;
  fileEl('chooseFiles').disabled=true;
  const mine=document.querySelector('[data-file-view=mine]');
  mine.textContent=group?'Team Files':'My Files';
  document.querySelector('[data-file-view=shared]').hidden=Boolean(group);
}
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
    const data = await fileRequest('list'+(fileGroup?'?group='+encodeURIComponent(fileGroup):''));
    if (attempt !== filesLoadId) return;
    fileData = data;
    fileEl('newFolder').disabled=false;
    fileEl('chooseFiles').disabled=false;
    renderPersonalFiles();
  } catch (error) {
    if (attempt === filesLoadId) {
      fileEl('filesList').replaceChildren();
      fileMessage(error.message);
    }
  } finally {
    if (attempt === filesLoadId) fileEl('filesList').removeAttribute('aria-busy');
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
  fileEl('openFullFilePreview').hidden=true;
  fileEl('openFullFilePreview').onclick=null;
  fileEl('inlineFileTitle').textContent='File preview';
  fileEl('inlineFileContent').replaceChildren(paragraph('Select a file to preview it here.'));
  fileEl('inlineFilePages').hidden=true;
}
async function selectInlineFile(item) {
  resetInlineFile();
  inlineSelection=item.id;
  fileEl('openFullFilePreview').hidden=false;
  fileEl('openFullFilePreview').onclick=()=>openFilePreview(item);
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
  const subject = {...item, folder, group:fileGroup};
  const extras=[];
  if(fileView==='trash') {
    actions.append(fileButton('Restore',()=>changeFile(subject,'restore','Restored.')));
  } else {
    actions.append(fileButton(folder?'Open':'Preview',activate));
    if (!folder) {
      const download=document.createElement('a');
      download.href='/api/account/personal-files/'+encodeURIComponent(item.id)+'/download';
      download.textContent='Download';
      download.setAttribute('aria-label','Download '+item.name);
      extras.push(download);
    }
    if(fileView==='mine') {
      extras.push(
        fileButton('Share',()=>openFileShare(subject)),
        fileButton('Rename',()=>openFileEdit(subject,'rename')),
        fileButton('Move',()=>openFileEdit(subject,'move'))
      );
      if(!folder)extras.push(fileButton('Make a copy',()=>openFileEdit(subject,'copy')));
      extras.push(fileButton('Move to Trash',()=>{
        if(!folder||window.confirm('Move “'+item.name+'” and its contents to Trash?')){
          void changeFile(subject,'trash','Moved to Trash.');
        }
      }));
    }
    if(extras.length) {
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
    }
  }
  row.append(info,type,size,date,actions);
  return row;
}
function folderPath(folder, index) {
  const path=[];
  for(let item=folder;item;item=index.get(item.parent_id))path.unshift(item);
  return path;
}
function renderPersonalFiles() {
  if(!fileData)return;
  const list=fileEl('filesList');
  const search=fileEl('searchFiles').value.trim().toLowerCase();
  const source=fileView==='shared'?fileData.sharedFolders:fileData.folders;
  const index=new Map(source.map(folder=>[folder.id,folder]));
  const hasTrashedAncestor=item=>folderPath(index.get(item.parent_id),index).some(parent=>parent.deleted_at);
  const folder=index.get(activeFolder);
  const path=folderPath(folder,index);
  if(activeFolder&&(!folder||path.some(item=>item.deleted_at)))activeFolder='';
  const root=fileView==='shared'?'Shared with Me':fileGroup?'Team Files':'My Files';
  fileEl('fileLocation').textContent=activeFolder?[root,...path.map(item=>item.name)].join(' / '):'';
  fileEl('fileRoot').hidden=!activeFolder;
  fileEl('fileCreateActions').hidden=fileView!=='mine';
  const split=fileLayout==='preview'&&fileView!=='trash';
  fileEl('filesBrowser').dataset.layout=split?'preview':fileLayout==='grid'?'grid':'list';
  fileEl('inlineFilePreview').hidden=!split;
  const matches=item=>item.name.toLowerCase().includes(search);
  const folders=source.filter(item=>matches(item)&&!hasTrashedAncestor(item)&&
    (fileView==='trash'?Boolean(item.deleted_at):!item.deleted_at&&(item.parent_id||'')===activeFolder));
  const files=(fileView==='shared'?fileData.shared:fileData.files).filter(item=>matches(item)&&
    !hasTrashedAncestor({parent_id:item.folder_id})&&(fileView==='trash'
      ?Boolean(item.deleted_at):!item.deleted_at&&(item.folder_id||'')===activeFolder));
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
    selectFileView(button.dataset.fileView);
    renderPersonalFiles();
    void loadPersonalFiles();
  };
}
fileEl('searchFiles').oninput = renderPersonalFiles;
fileEl('fileRoot').onclick = () => {
  const folders=fileView==='shared'?fileData.sharedFolders:fileData.folders;
  activeFolder=folders.find(folder=>folder.id===activeFolder)?.parent_id||'';
  fileEl('searchFiles').value='';
  resetInlineFile();
  renderPersonalFiles();
};
fileEl('chooseFiles').onclick = () => fileEl('uploadFiles').click();
fileEl('uploadFiles').onchange = async event => {
  const files = [...event.target.files];
  const folder = activeFolder;
  const group = fileGroup;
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
      if (group) body.append('group', group);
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
const fileViewerShell = fileEl('fileViewerShell');
const fileFullscreenButton = fileEl('toggleFileFullscreen');
const viewerContent = fileEl('filePreviewContent');
let previewRequest = 0, viewerImage, fileZoom = 0;
function setViewerExpanded(expanded) {
  previewDialog.classList.toggle('file-viewer-expanded',expanded);
  fileFullscreenButton.textContent = expanded ? 'Exit full screen' : 'Full screen';
  fileFullscreenButton.setAttribute('aria-pressed',String(expanded));
}
function viewerIsFullscreen() {
  return (document.fullscreenElement || document.webkitFullscreenElement) === fileViewerShell;
}
async function exitViewerFullscreen() {
  if (!viewerIsFullscreen()) return;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  try { await exit?.call(document); } catch {}
}
fileFullscreenButton.onclick = async () => {
  if (previewDialog.classList.contains('file-viewer-expanded')) {
    await exitViewerFullscreen();
    setViewerExpanded(false);
    return;
  }
  setViewerExpanded(true);
  const enter = fileViewerShell.requestFullscreen || fileViewerShell.webkitRequestFullscreen;
  try { await enter?.call(fileViewerShell); } catch { /* Keep the viewport-sized viewer. */ }
};
let viewerWasFullscreen = false;
function onViewerFullscreenChange() {
  const active = viewerIsFullscreen();
  if (viewerWasFullscreen && !active) setViewerExpanded(false);
  viewerWasFullscreen = active;
}
document.addEventListener('fullscreenchange',onViewerFullscreenChange);
document.addEventListener('webkitfullscreenchange',onViewerFullscreenChange);
fileEl('closeFilePreview').onclick = async () => {
  await exitViewerFullscreen();
  previewDialog.close();
};
previewDialog.addEventListener('cancel',event => {
  if (!previewDialog.classList.contains('file-viewer-expanded')) return;
  event.preventDefault();
  fileFullscreenButton.click();
});
previewDialog.addEventListener('close', () => {
  ++previewRequest;
  void exitViewerFullscreen();
  setViewerExpanded(false);
  viewerContent.replaceChildren();
  fileEl('filePreviewNav').hidden = true;
  fileEl('fileZoomControls').hidden = true;
  viewerImage = undefined;
});
function updateFileZoom() {
  if (!viewerImage) return;
  const fitted = fileZoom === 0;
  viewerImage.classList.toggle('file-image-zoomed',!fitted);
  viewerImage.style.width = fitted ? '' : fileZoom + '%';
  fileEl('fileZoomValue').textContent = fitted ? 'Fit' : fileZoom + '%';
  fileEl('zoomFileOut').disabled = fitted || fileZoom <= 125;
  fileEl('zoomFileIn').disabled = fileZoom >= 300;
  fileEl('zoomFileFit').disabled = fitted;
}
fileEl('zoomFileIn').onclick = () => { fileZoom = fileZoom ? Math.min(300,fileZoom+25) : 125; updateFileZoom(); };
fileEl('zoomFileOut').onclick = () => { fileZoom = Math.max(125,fileZoom-25); updateFileZoom(); };
fileEl('zoomFileFit').onclick = () => { fileZoom = 0; updateFileZoom(); viewerContent.scrollTo(0,0); };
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
  let firstPage=data.firstPage;
  function display(){
    sheetButtons.forEach((button,index)=>button.setAttribute('aria-pressed',String(index===page-1)));
    status.hidden=!paged;
    status.textContent='Loading '+unit.toLowerCase()+'…';
    retry.hidden=true;
    image.hidden=paged;
    frame.scrollTo(0,0);
    if(paged)image.src=(page===1&&firstPage)||'/api/account/personal-files/'+encodeURIComponent(item.id)+'/preview/page/'+page;
    else image.src=data.pages[page-1];
    if(content===viewerContent) {
      viewerContent.scrollTo(0,0);
      updateFileZoom();
    }
    image.alt=item.name+' · '+unit+' '+page;
    pageNumber.value=String(page);
    pageLabel.textContent='of '+pageCount;
    prev.disabled=page===1;
    next.disabled=page===pageCount;
  }
  image.onload=()=>{image.hidden=false;status.hidden=true;retry.hidden=true;};
  image.onerror=()=>{
    if(page===1&&firstPage){firstPage=undefined;display();return;}
    status.hidden=false;
    status.textContent='Unable to display this '+unit.toLowerCase()+'.';
    retry.hidden=false;
  };
  if(pageCount>1)nav.append(prev,pageNumber,pageLabel,next);
  if(content!==viewerContent)nav.append(zoom);
  nav.hidden=!nav.childElementCount;
  frame.append(image);
  content.append(status,retry,frame);
  if(sheetButtons.length){nav.prepend(sheets);nav.hidden=false;}
  if(content===viewerContent) {
    viewerImage=image;
    fileZoom=0;
    fileEl('fileZoomControls').hidden=false;
  }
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
  const extension = item.name.includes('.') ? item.name.split('.').pop().toUpperCase() : '';
  fileEl('filePreviewType').textContent = extension ? extension + ' preview' : 'File preview';
  fileEl('downloadFilePreview').href = '/api/account/personal-files/'+encodeURIComponent(item.id)+'/download';
  fileEl('fileZoomControls').hidden=true;
  viewerImage = undefined;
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

const itemPath = item => (item.folder?'folders/':'')+item.id;
function itemRequest(item, action, fields) {
  return fileRequest(itemPath(item)+'/'+action,fields===undefined?undefined:{...fields,group:item.group||null});
}
async function changeFile(item, action, message) {
  try {
    await itemRequest(item,action,{});
    if(item.group===fileGroup){
      fileMessage(message);
      await loadPersonalFiles();
    }
  } catch(error) { fileMessage(error.message); }
}
function openFileDialog(mode,title) {
  fileEl('fileDialogTitle').textContent=title;
  fileEl('folderForm').hidden=mode!=='folder';
  fileEl('fileShareForm').hidden=mode!=='share';
  fileEl('fileEditForm').hidden=mode!=='edit';
  fileEl('fileDialogStatus').textContent='';
  fileDialog.showModal();
}
fileEl('closeFileDialog').onclick=()=>fileDialog.close();
fileEl('newFolder').onclick=()=>{
  fileEl('folderName').value='';
  openFileDialog('folder','New folder');
  fileEl('folderName').focus();
};
fileEl('folderForm').onsubmit=async event=>{
  event.preventDefault();
  const button=event.submitter;
  button.disabled=true;
  try {
    await fileRequest('folders',{name:fileEl('folderName').value,folder:activeFolder||null,group:fileGroup||null});
    fileDialog.close();
    fileMessage('Folder created.');
    await loadPersonalFiles();
  } catch(error) { fileEl('fileDialogStatus').textContent=error.message; }
  finally { button.disabled=false; }
};

function openFileEdit(item,action) {
  fileEdit={item,action};
  const title={rename:'Rename',move:'Move',copy:'Make a copy'}[action];
  const name=fileEl('fileEditName');
  const destination=fileEl('fileDestination');
  fileEl('fileEditNameField').hidden=action==='move';
  fileEl('fileDestinationField').hidden=action==='rename';
  fileEl('fileDestinationNote').hidden=action==='rename';
  name.required=action!=='move';
  name.maxLength=item.folder?100:255;
  const extension=item.name.lastIndexOf('.');
  name.value=action==='copy'&&extension>0?item.name.slice(0,extension)+' (copy)'+item.name.slice(extension):item.name;
  const folders=fileData.folders;
  const index=new Map(folders.map(folder=>[folder.id,folder]));
  const options=folders.map(folder=>[folder,folderPath(folder,index)]).filter(([,path])=>
    !path.some(parent=>parent.deleted_at||(item.folder&&parent.id===item.id)));
  setOptions(destination,[['',fileGroup?'Team Files':'My Files'],...options
    .map(([folder,path])=>[folder.id,path.map(parent=>parent.name).join(' / ')])
    .sort((a,b)=>a[1].localeCompare(b[1]))]);
  destination.value=item.parent_id||item.folder_id||'';
  fileEl('saveFileEdit').textContent=action==='copy'?'Create copy':title;
  openFileDialog('edit',title+' '+item.name);
  (action==='move'?destination:name).focus();
}
fileEl('fileEditForm').onsubmit=async event=>{
  event.preventDefault();
  const {item,action}=fileEdit;
  const button=event.submitter;
  button.disabled=true;
  try {
    await itemRequest(item,action,{name:fileEl('fileEditName').value,folder:fileEl('fileDestination').value||null});
    fileDialog.close();
    fileMessage({rename:'Renamed.',move:'Moved.',copy:'Copy created.'}[action]);
    await loadPersonalFiles();
  } catch(error) { fileEl('fileDialogStatus').textContent=error.message; }
  finally { button.disabled=false; }
};

function filterShareStaff() {
  const search=fileEl('staffSearch').value.trim().toLowerCase();
  const matches=staffDirectory.filter(person=>(person.full_name+' '+person.department).toLowerCase().includes(search));
  setOptions(fileEl('fileRecipient'),[['','Choose who can view'],['everyone','Everyone at NHIH Connect'],
    ...matches.map(person=>[person.id,person.full_name+(person.department?' · '+person.department:'')])]);
  fileEl('sendFileShare').disabled=true;
}
fileEl('staffSearch').oninput=filterShareStaff;
fileEl('fileRecipient').onchange=()=>{
  fileEl('sendFileShare').disabled=!fileEl('fileRecipient').value;
};

async function showFileShares(item) {
  const access=await itemRequest(item,'shares');
  if(shareFile!==item||!fileDialog.open||fileEl('fileShareForm').hidden)return;
  const list=fileEl('fileShares');
  const shares=access.everyone?[{id:'everyone',full_name:'Everyone at NHIH Connect'},...access.people]:access.people;
  list.replaceChildren();
  if(!shares.length)list.append(paragraph('No direct shares.'));
  for(const share of shares) {
    const row=document.createElement('div');
    row.className='files-row';
    row.append(paragraph(share.full_name),fileButton('Remove access',async ()=>{
      try {
        await itemRequest(item,'revoke',{recipient:share.id});
        await showFileShares(item);
      } catch(error) { fileEl('fileDialogStatus').textContent=error.message; }
    }));
    list.append(row);
  }
}
async function openFileShare(item) {
  shareFile=item;
  staffDirectory=[];
  const description=item.folder?'Recipients can view and download this folder’s contents, including future uploads.':'Recipients can view and download this file.';
  fileEl('fileShareName').textContent=description+(item.group?' Team members already have access.':'');
  fileEl('staffSearch').value='';
  fileEl('fileShares').replaceChildren();
  filterShareStaff();
  openFileDialog('share','Share '+item.name);
  try {
    const directory=await fileRequest('staff');
    if(shareFile!==item||!fileDialog.open||fileEl('fileShareForm').hidden)return;
    staffDirectory=directory;
    filterShareStaff();
    await showFileShares(item);
  } catch(error) { fileEl('fileDialogStatus').textContent=error.message; }
}
fileEl('fileShareForm').onsubmit=async event=>{
  event.preventDefault();
  const item=shareFile;
  const recipient=fileEl('fileRecipient').value;
  if(!item||!recipient)return;
  if(recipient==='everyone'&&!window.confirm('Share “'+item.name+'” with all active NHIH Connect staff?'))return;
  const button=fileEl('sendFileShare');
  button.disabled=true;
  try {
    await itemRequest(item,'share',{recipient});
    if(shareFile!==item||!fileDialog.open||fileEl('fileShareForm').hidden)return;
    fileEl('fileDialogStatus').textContent='Access granted.';
    await showFileShares(item);
  } catch(error) { fileEl('fileDialogStatus').textContent=error.message; }
  finally { button.disabled=!fileEl('fileRecipient').value; }
};
`
