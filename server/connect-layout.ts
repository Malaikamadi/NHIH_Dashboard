export const connectStyles = `
:root {
  color-scheme: light;
  --connect-ink: #102b33;
  --connect-muted: #4d646a;
  --connect-line: #dbe6e7;
  --connect-paper: #fff;
  --connect-accent: #087b6a;
}
body { background: #edf4f4; color: var(--connect-ink); }
main { border-color: var(--connect-line); box-shadow: 0 16px 50px #102b3310; }
main > header { border-color: var(--connect-line); }
main > header small { font-size: .71rem; font-weight: 750; color: var(--connect-muted); }
main > header h1 { font: 750 clamp(26px, 4vw, 36px)/1.12 system-ui,sans-serif; letter-spacing: -.045em; }
:where(button,input,select,textarea,summary,a):focus-visible { outline: 3px solid #229e89; outline-offset: 3px; }
button { font-weight: 650; border-radius: 10px; }
button:hover:enabled { filter: brightness(.92); }
input,select,textarea { border-color: #bacdd0; background: white; color: var(--connect-ink); }
body.workspace main { max-width: 1420px; margin: 24px auto; padding: 0 clamp(14px,3vw,34px) 30px; border: 0; background: none; box-shadow: none; }
body.workspace main > header {
  background: #0d272e;
  color: white;
  padding: 22px clamp(18px,3vw,32px);
  border-radius: 18px 18px 0 0;
  border: 0;
}
body.workspace main > header small,body.workspace main > header p { color: #b7d6d8; }
body.workspace main > header h1 { margin: 8px 0; }
body.workspace main > header p { margin: 0; font-size: .9rem; }
#profile:not([hidden]) {
  display: grid;
  grid-template-columns: minmax(180px,218px) minmax(0,1fr);
  grid-template-areas: "identity identity" "nav content" "logout content";
  grid-template-rows: auto auto 1fr;
  gap: 16px;
  align-items: start;
}
.connect-identity {
  grid-area: identity;
  background: var(--connect-paper);
  padding: 16px clamp(18px,3vw,32px);
  border: 1px solid var(--connect-line);
  border-radius: 0 0 16px 16px;
  display: flex;
  gap: 8px 20px;
  align-items: baseline;
  flex-wrap: wrap;
}
.connect-identity h2,.connect-identity p { margin: 0; }
.connect-identity h2 { font-size: 1.1rem; }
.connect-identity p { font-size: .85rem; color: var(--connect-muted); }
#status:empty,#liveStatus:empty,#liveAudioStatus:empty { display: none; }
.workspace-nav {
  grid-area: nav;
  display: grid;
  gap: 5px;
  margin: 0;
  padding: 9px;
  background: white;
  border: 1px solid var(--connect-line);
  border-radius: 14px;
}
.workspace-nav button {
  width: 100%;
  margin: 0;
  padding: 11px 12px;
  text-align: left;
  background: white;
  color: var(--connect-muted);
  border: 0;
  font-size: .9rem;
}
.workspace-nav button[aria-current="true"] { background: #d9f2ea; color: #07594c; }
.connect-content { grid-area: content; min-width: 0; display: grid; gap: 16px; }
#logout { grid-area: logout; width: auto; margin: 0; justify-self: start; color: var(--connect-ink); background: white; }
.workspace-panels { display: block; min-width: 0; }
.workspace-panels .tile { padding: clamp(16px,3vw,30px); background: white; border-color: var(--connect-line); border-radius: 18px; }
.workspace-panels h2 { margin: 0 0 14px; font-size: clamp(23px,3vw,31px); letter-spacing: -.04em; }
.workspace-panels .tile h3 { margin: 24px 0 10px; font-size: 1.06rem; }
.workspace-panels .tile #liveHeading { margin: 0; }
.workspace-panels dl { display: grid; grid-template-columns: repeat(auto-fit,minmax(130px,1fr)); gap: 12px; margin: 16px 0; }
.workspace-panels dl > div { background: #f2f7f7; padding: 14px; border-radius: 12px; }
.workspace-panels dt { font-size: .8rem; color: var(--connect-muted); }
.workspace-panels dd { margin: 4px 0 0; font-weight: 650; overflow-wrap: anywhere; }
#teamGroup,#departmentFilter { max-width: 380px; }
#inviteForm,#teamPanel form,#personal form { max-width: 620px; }
#connect,#openInvite,.team-actions button { width: auto; }
.team-actions { display:flex; gap:10px; flex-wrap:wrap; }
.work-list { display:grid; gap:10px; margin:10px 0; }
.work-list details,.work-list>div { background:#f7fafb; border:1px solid var(--connect-line); padding:14px; border-radius:11px; }
.work-list summary { cursor:pointer; font-weight:650; overflow-wrap:anywhere; }
.work-list p { margin:8px 0 0; overflow-wrap:anywhere; }
#operationsTasks details { border-inline-start:3px solid var(--connect-accent); }
.connect-table { overflow:auto; }
.connect-table table { width:100%; border-collapse:collapse; font-size:.9rem; }
.connect-table th,.connect-table td { padding:10px; text-align:left; border-bottom:1px solid var(--connect-line); vertical-align:top; }
#chat { margin:0; border-color:var(--connect-line); background:#f4f8f9; }
#chat > h2 { background:#0d272e; }
.chatlist { border-color:var(--connect-line); }
#workingSession { background:#f2f7f7; padding:1px 16px 12px; border-radius:12px; margin-block:16px; }
#personal .work-list .task-overdue {
  background: #fff1f1;
  border-color: #df9b9b;
  border-inline-start: 3px solid #b32632;
  color: #851b27;
}
#personalFiles { margin-top: 26px; border-top: 1px solid var(--connect-line); min-width: 0; }
.files-toolbar,.files-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.files-toolbar { justify-content: space-between; margin-block: 14px; }
#personalFiles .files-toolbar h3 { margin: 0; font-size: 1.2rem; }
.files-toolbar input { width: min(230px,100%); }
.files-controls button,.files-toolbar button,.files-row button,#fileDialog button {
  width: auto; margin: 0; padding: 8px 12px; min-height: 44px;
}
.files-controls a { display: inline-flex; align-items: center; min-height: 44px; padding-inline: 8px; }
.files-views { border-bottom: 1px solid var(--connect-line); padding-bottom: 10px; }
.files-secondary,.files-views button { background: white; color: #07594c; }
.files-views button[aria-current=true] { background: #d9f2ea; border-color: transparent; }
.files-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; overflow-wrap: anywhere; }
.files-row > div { min-width: 0; max-width: 100%; }
#personalFiles .files-row p { margin: 0; }
#filesStatus:empty,#fileDialogStatus:empty { display: none; }
#fileDialog { width: min(460px,calc(100% - 24px)); border: 1px solid #bacdd0; border-radius: 16px; padding: clamp(14px,4vw,24px); color: var(--connect-ink); }
#fileDialog::backdrop { background: #102b3377; }
#fileDialog h3 { margin: 0 0 12px; }
#fileDialog form > button,#closeFileDialog { margin-top: 12px; }
#filePreviewDialog {
  width:min(1320px,calc(100% - 32px));height:min(900px,calc(100% - 32px));max-width:none;max-height:none;
  border:1px solid var(--connect-line);border-radius:16px;padding:0;overflow:hidden;
  color:var(--connect-ink);background:var(--connect-paper);box-shadow:0 24px 100px #10232660;
}
#filePreviewDialog::backdrop {background:#102b3399;}
#filePreviewDialog.file-viewer-expanded {width:100%;height:100%;margin:0;border:0;border-radius:0;}
#fileViewerShell {display:grid;grid-template-rows:auto minmax(0,1fr) auto;height:100%;background:var(--connect-paper);color:var(--connect-ink);}
#fileViewerShell:fullscreen {width:100%;height:100%;}
.file-viewer-header,.file-viewer-actions,#fileViewerFooter {display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.file-viewer-header {justify-content:space-between;padding:12px 16px;border-bottom:1px solid var(--connect-line);}
.file-viewer-identity {flex:1 1 180px;min-width:0;}
.file-viewer-identity span {font-size:.78rem;color:var(--connect-muted);}
#filePreviewDialog h3 {margin:0;font-size:1.05rem;overflow-wrap:anywhere;}
#filePreviewDialog :is(button,#downloadFilePreview) {width:auto;min-height:42px;margin:0;padding:8px 12px;}
#filePreviewDialog #downloadFilePreview {display:inline-flex;align-items:center;text-decoration:none;border:1px solid var(--connect-line);border-radius:8px;color:var(--connect-ink);}
#filePreviewDialog #closeFilePreview {background:var(--connect-paper);color:var(--connect-ink);border-color:var(--connect-line);}
#filePreviewContent {min-width:0;min-height:0;overflow:auto;background:var(--connect-bg,#eef4f3);padding:clamp(8px,2vw,20px);}
#filePreviewContent img {display:block;max-width:100%;max-height:100%;margin:auto;object-fit:contain;}
#filePreviewContent img.file-image-zoomed {max-width:none;max-height:none;margin:0;}
#filePreviewContent p {margin:0 0 8px;}
#fileViewerFooter {justify-content:space-between;padding:8px 16px;border-top:1px solid var(--connect-line);}
#fileViewerFooter:not(:has(nav:not([hidden]),#fileZoomControls:not([hidden]))) {display:none;}
#fileZoomControls {margin-inline-start:auto;}
#fileZoomValue {min-width:3ch;font-size:.85rem;color:var(--connect-muted);}
#inlineFileContent .file-viewer-page {max-width:100%;overflow:auto;}
.file-viewer-page.actual-size img {width:auto;max-width:none;max-height:none;}
#inlineFileContent .file-viewer-page img {background:#fff;}
.file-preview-sheets {display:flex;gap:6px;flex-wrap:wrap;align-items:center;}
.file-preview-table {border-collapse:collapse;min-width:100%;color:var(--connect-ink);background:var(--connect-paper);}
.file-preview-table :is(td,th) {padding:6px 10px;border:1px solid var(--connect-line);white-space:pre-wrap;vertical-align:top;}
.file-preview-table th {background:var(--connect-bg);text-align:right;}
#filePreviewNav input,#inlineFilePages input {width:5.2em;margin:0;padding:6px;}
#filePreviewNav .file-preview-sheets {width:100%;}

@media(max-width:620px) {
  #filePreviewDialog {width:calc(100% - 12px);height:calc(100% - 12px);border-radius:10px;}
  .file-viewer-header,#fileViewerFooter {padding:8px;}
  .file-viewer-actions {gap:5px;}
  #filePreviewDialog :is(button,#downloadFilePreview) {padding:6px 9px;}
}
#filePreviewContent pre {padding:12px;background:var(--connect-paper);color:var(--connect-ink);white-space:pre-wrap;overflow-wrap:anywhere;}
#filePreviewNav { margin-top:10px; justify-content:center; }
@media(max-width:420px) {
  .files-toolbar input { width: 100%; }
  .files-row > div:first-child { flex-basis: 100%; }
}
@media(max-width:760px) {
  body.workspace main { margin:12px auto; }
  #profile:not([hidden]) {
    grid-template-columns:minmax(0,1fr);
    grid-template-areas:"identity" "nav" "content" "logout";
    grid-template-rows:auto;
    gap:12px;
  }
  .workspace-nav { display:flex; flex-wrap:wrap; }
  .workspace-nav button { width:auto; min-height:44px; }
}

/* Signed-in workspace chrome. */
body.workspace {
  color-scheme: dark;
  --connect-ink:#f1f3f3;
  --connect-muted:#b9c4c5;
  --connect-line:#30393b;
  --connect-paper:#101517;
  --connect-accent:#79d5c4;
  background:#090b0c;
  color:var(--connect-ink);
}
body.workspace main {max-width:1540px;min-height:100dvh;margin:0 auto;padding:0;}
body.workspace main > header {display:none;}
body.workspace #status:not(:empty) {padding-inline:20px;}
.workspace #profile:not([hidden]) {
  grid-template-columns:minmax(205px,25%) minmax(0,1fr);
  grid-template-areas:"identity identity" "nav content" "logout content";
  gap:0;grid-template-rows:auto 1fr auto;
}
.workspace .connect-identity {
  background:#103039;border:0;border-radius:0;color:#f1f8f9;
  padding:18px clamp(16px,3vw,32px);justify-content:space-between;align-items:center;gap:12px 20px;
}
.connect-brand strong {font-size:clamp(20px,2.2vw,28px);}
.workspace .connect-identity p,.workspace #role {color:#b9d6da;font-size:.88rem;}
.workspace #openStaffProfile {
  display:flex;align-items:center;gap:12px;text-align:left;width:auto;max-width:100%;
  color:inherit;background:transparent;border:0;padding:4px;margin:0;
}
#openStaffProfile strong,#role {display:block;overflow-wrap:anywhere;}
#staffInitials {
  display:grid;place-items:center;width:42px;height:42px;flex:0 0 42px;
  border-radius:50%;background:#d3eee7;color:#154944;
}
.workspace .workspace-nav {background:none;border:0;padding:16px 12px;border-radius:0;}
.connect-nav-label {
  color:var(--connect-muted);font-size:.72rem;text-transform:uppercase;letter-spacing:.08em;padding:8px 12px;
}
.connect-account-label {border-top:1px solid var(--connect-line);margin-top:9px;padding-top:14px;}
.workspace .workspace-nav button {background:transparent;color:var(--connect-ink);font-size:.94rem;min-height:44px;}
.workspace .workspace-nav button[aria-current=true] {background:#d3eee7;color:#12574a;}
.workspace #logout {margin:12px;color:var(--connect-ink);background:transparent;border-color:var(--connect-line);}
.workspace .connect-content {
  display:block;align-self:stretch;min-height:0;overflow:auto;overscroll-behavior-y:contain;
  border-inline-start:1px solid var(--connect-line);
}
.workspace .workspace-panels .tile {background:none;border:0;border-radius:0;padding:clamp(14px,2.3vw,32px);}
.workspace .workspace-panels dl > div,.workspace .work-list details,.workspace .work-list > div,
.workspace #workingSession,.workspace #chat,.workspace .chatlist,.workspace #filePreviewContent pre {
  background:var(--connect-paper);color:var(--connect-ink);border-color:var(--connect-line);
}
.workspace .workspace-panels .connect-stats {grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;}
.workspace .connect-stats > div {border:1px solid var(--connect-line);padding:clamp(8px,2vw,18px);}
.connect-stats dd {font-size:clamp(22px,3vw,38px);color:var(--connect-accent);}
.connect-stats #taskPending {color:#f3bc6b;}
.workspace input,.workspace select,.workspace textarea,.workspace dialog {background:#161d20;color:var(--connect-ink);border-color:#4b5e61;}
.workspace a {color:#97e4d5;}
.workspace .files-secondary,.workspace .files-views button {background:#151f21;color:#a8e6db;border-color:#425457;}
.workspace .files-views button[aria-current=true] {background:#d3eee7;color:#12574a;}
.workspace #chat {margin:0 clamp(14px,2.3vw,32px) 22px;}
.workspace .chatlist button,.workspace .bubble,.workspace .emojirow button {background:#213235;color:#e5f2f2;}
.workspace .bubble.mine,.workspace .chatlist button.selected {background:#284d46;color:#eafff7;}
.workspace #personal .work-list .task-overdue {background:#2c191c;border-color:#8d484d;color:#ffd7da;}
.workspace #operationsTasks details {border-inline-start-width:1px;}
#operationsTasks summary {display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;list-style:none;}
#operationsTasks summary::-webkit-details-marker {display:none;}
#operationsTasks summary > span:first-child {display:flex;align-items:baseline;gap:8px;overflow-wrap:anywhere;min-width:0;}
#operationsTasks summary > span:first-child::before {content:"▸";color:var(--connect-accent);}
#operationsTasks details[open] summary > span:first-child::before {content:"▾";}
.connect-task-status {color:var(--connect-muted);font-weight:550;font-size:.86rem;}
.connect-task-status.completed {color:#84e5ac;}
.connect-task-status.in_progress {color:#8ec9f2;}
.connect-task-status.under_review {color:#edbb75;}
.connect-task-status.overdue {color:#ff9da4;}
.connect-recent {border-top:1px solid var(--connect-line);margin-top:24px;padding-top:4px;}
#personal .connect-recent h3 {margin:0;}
#recentFiles > button {width:auto;text-align:left;margin:0;overflow-wrap:anywhere;}
#filesPanel #personalFiles {margin-top:0;border-top:0;}
.workspace #liveRoom {margin-top:0;}
@media(max-width:760px) {
  .workspace #profile:not([hidden]) {grid-template-columns:minmax(0,1fr);grid-template-areas:"identity" "nav" "content" "logout";grid-template-rows:auto auto 1fr auto;}
  .workspace .connect-content {border-inline-start:0;}
  .workspace .workspace-nav {padding:9px;gap:5px;flex-wrap:wrap;border-bottom:1px solid var(--connect-line);}
  .workspace .workspace-nav button {width:auto;padding:8px;font-size:.8rem;}
  .connect-nav-label {display:none;}
}

/* Persistent signed-in navigation and workspace activity. */
.workspace #profile:not([hidden]) {
  --staff-header-height:64px;
  height:100dvh;
  grid-template-columns:minmax(208px,240px) minmax(0,1fr);
  grid-template-areas:"identity identity" "nav content";
  grid-template-rows:var(--staff-header-height) minmax(0,1fr);
}
.workspace .connect-identity {
  position:relative;z-index:10;min-height:var(--staff-header-height);
  padding:7px clamp(12px,2.5vw,28px);flex-wrap:nowrap;
}
.staff-brand,.staff-header-actions,.staff-dropdown summary {display:flex;gap:10px;align-items:center;min-width:0;}
.connect-brand strong {font-size:clamp(17px,2vw,22px);}
.workspace .connect-identity .connect-brand p {font-size:.74rem;line-height:1.2;}
.staff-header-name {min-width:0;max-width:180px;font-size:.85rem;}
.staff-header-name strong,.staff-header-name #role {display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#staffInitials {width:34px;height:34px;flex-basis:34px;font-size:.8rem;}
.staff-icon {width:19px;height:19px;flex:0 0 19px;}
.staff-dropdown {position:relative;}
.staff-mobile-identity {display:none;}
.staff-dropdown summary {cursor:pointer;list-style:none;min-height:40px;position:relative;}
.staff-dropdown summary::-webkit-details-marker {display:none;}
#staffNotifications summary {padding-inline:8px;}
.staff-dropdown-menu {
  position:absolute;right:0;top:calc(100% + 8px);min-width:200px;max-width:calc(100vw - 24px);
  padding:10px;background:#172326;color:var(--connect-ink);border:1px solid #3a5053;border-radius:12px;
  box-shadow:0 10px 25px #0008;
}
.staff-dropdown-menu p {margin:6px 0;color:var(--connect-muted);}
.staff-dropdown-menu button {display:block;text-align:left;margin:3px 0;padding:8px 10px;background:#203336;border-color:#3a5053;}
.staff-badge {
  display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 4px;
  border-radius:99px;background:#a8e4d7;color:#102e28;font-size:.68rem;font-weight:750;
}
#headerUnread {position:absolute;right:0;top:0;}
#messagesBadge {margin-inline-start:auto;}
#sidebarToggle {display:none;}
#staffSidebar {
  grid-area:nav;align-self:stretch;min-height:0;
  display:flex;flex-direction:column;min-width:0;
}
.workspace #staffSidebar .workspace-nav {display:grid;overflow-y:auto;overscroll-behavior:contain;min-height:0;}
.workspace .workspace-nav button,.workspace #logout {display:flex;align-items:center;gap:9px;}
.workspace #logout {margin-top:auto;flex:none;margin-inline:12px;margin-bottom:12px;justify-self:auto;}
.staff-feed-grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;}
.staff-feed {border-top:1px solid var(--connect-line);margin-top:20px;min-width:0;}
.workspace .staff-feed h3 {margin:0;}
.workspace .staff-feed-item {display:grid;gap:3px;min-width:0;margin:0;text-align:left;background:var(--connect-paper);border-color:var(--connect-line);color:var(--connect-ink);}
.staff-feed-item span,.staff-feed details p {font-weight:400;color:var(--connect-muted);overflow-wrap:anywhere;}
.staff-preference {display:flex;gap:10px;align-items:center;}
.staff-preference input {width:auto;}
#announcementsList details p {white-space:pre-wrap;}
@media(max-width:760px) {
  .workspace #profile:not([hidden]) {grid-template-columns:minmax(0,1fr);grid-template-areas:"identity" "content";grid-template-rows:var(--staff-header-height) minmax(0,1fr);}
  .workspace #sidebarToggle {display:grid;place-items:center;flex:none;width:36px;height:38px;margin:0;padding:0;background:#1d434a;border-color:#3a555a;}
  #staffSidebar {
    display:none;position:fixed;inset:var(--staff-header-height) auto 0 0;z-index:9;
    width:min(85vw,290px);background:#11191b;border-inline-end:1px solid var(--connect-line);
    box-shadow:10px 0 24px #0008;
  }
  #staffSidebar.mobile-open {display:flex;}
  .workspace .workspace-nav button {width:100%;font-size:.9rem;}
  .connect-nav-label {display:block;}
  .staff-feed-grid {grid-template-columns:minmax(0,1fr);gap:0;}
}
@media(max-width:420px) {
  .connect-brand p {display:none;}
  .staff-header-name {display:none;}
  .staff-mobile-identity {display:block;padding:4px 4px 6px;}
  .staff-header-actions,.staff-dropdown summary {gap:5px;}
}

.staff-theme {display:inline-flex;align-items:center;gap:6px;width:auto;min-height:36px;margin:0;padding:6px 9px;border:1px solid #58777c;border-radius:8px;background:#183e46;color:#e2f5ef;white-space:nowrap;font-size:.8rem;}
.theme-icon {font-size:1.1rem;line-height:1;}
#staffHeaderImage {width:34px;height:34px;flex:0 0 34px;border-radius:50%;object-fit:cover;}
#staffInitials small,.nhih-avatar small {letter-spacing:.08em;font-weight:750;color:inherit;}
#staffInitials small {font-size:.56rem;}
#staffInitials,.nhih-avatar {background:radial-gradient(ellipse at 35% 15%,#2e8074,#153e46 74%);color:#e7fff9;border:1px solid #4e9f91;}
.profile-layout {display:grid;grid-template-columns:minmax(140px,195px) minmax(0,1fr);gap:14px;align-items:start;}
.profile-nav,.profile-content {background:var(--connect-paper);border:1px solid var(--connect-line);border-radius:14px;min-width:0;}
.profile-nav {padding:8px;display:grid;gap:5px;}
.profile-nav button {margin:0;text-align:left;padding:10px 9px;background:transparent;border:0;color:var(--connect-ink);font-size:.87rem;}
.profile-nav button[aria-current=true] {background:#d3eee7;color:#12574a;}
.profile-section-head,.profile-photo-row,.profile-form-footer {display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px 18px;}
.profile-section-head,.profile-photo-row {border-bottom:1px solid var(--connect-line);}
.workspace .profile-section-head h3 {margin:0;}
.profile-section-head button,.profile-form-footer button {width:auto;margin:0;}
.profile-photo-row {justify-content:flex-start;}
.profile-photo-row p,.profile-form-footer p {margin:3px 0;color:var(--connect-muted);}
.profile-photo-row > div:nth-of-type(2) {flex:1;min-width:130px;}
.profile-photo-row .nhih-avatar,#profileAvatarImage {width:68px;height:68px;flex:0 0 68px;border-radius:50%;object-fit:cover;}
.profile-photo-row .nhih-avatar {display:grid;place-content:center;text-align:center;gap:1px;}
.profile-photo-row .nhih-avatar span {font-size:24px;line-height:1;}
.profile-fields {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 15px;padding:14px 18px;}
.profile-fields label {margin:0;display:grid;gap:5px;}
.profile-fields .profile-wide {grid-column:1/-1;}
.profile-fields :is(input,textarea):read-only {background:var(--connect-paper);border-color:var(--connect-line);}
.profile-form-footer {border-top:1px solid var(--connect-line);}
.profile-padded {padding:12px 18px;}
.profile-padded h4 {margin-bottom:8px;}
.profile-padded form > button {width:auto;}
@media(max-width:820px) {
  .profile-layout {grid-template-columns:minmax(0,1fr);}
  .profile-nav {display:flex;flex-wrap:wrap;}
  .profile-nav button {width:auto;}
}
@media(max-width:480px) {
  .profile-fields {grid-template-columns:minmax(0,1fr);}
  .staff-header-actions .theme-label {display:none;}
}

body.staff-auth {min-height:100dvh;background:radial-gradient(ellipse at top left,#c7e3db 0%,transparent 34%),radial-gradient(ellipse at bottom right,#cee6e1,transparent 39%),#edf5f6;padding:55px 14px 25px;}
.staff-auth #authTheme {position:absolute;top:12px;right:clamp(12px,3vw,34px);}
.staff-auth main {max-width:560px;margin:0 auto;padding:clamp(20px,4vw,38px);border:1px solid #dae7e7;border-radius:20px;background:#fff;box-shadow:0 20px 50px #14383c1c;}
.staff-auth main > header {text-align:center;padding-bottom:16px;margin-bottom:16px;}
.staff-login-logo {height:clamp(86px,16vw,132px);width:clamp(86px,16vw,132px);object-fit:contain;border-radius:50%;display:block;margin:0 auto 10px;}
.staff-auth main > header h1 {color:#113d35;margin:7px 0;font-size:clamp(25px,5vw,37px);}
.staff-auth main > header p {margin:0;color:#4d646a;font-size:1rem;}
.staff-auth #accessHeading {margin:0;font-size:1.5rem;}
.staff-auth #accessIntro {margin:4px 0 14px;color:#4d646a;}
.staff-auth form label {margin-top:13px;}
.staff-auth form input {padding:11px 12px;}
.staff-password-field {position:relative;}
.staff-auth .staff-password-field input {padding-inline-end:65px;}
.staff-auth .staff-password-field button {position:absolute;right:6px;top:50%;transform:translateY(-50%);width:auto;margin:0;padding:5px 7px;background:transparent;color:#176557;border:0;}
.staff-login-options {display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px;}
.staff-auth .staff-login-options label {display:flex;align-items:center;gap:7px;margin:0;font-size:.83rem;font-weight:500;}
.staff-auth .staff-login-options input {width:auto;}
.staff-auth #forgotPassword {width:auto;margin:0;padding:5px 0;color:#176557;background:none;border:0;text-decoration:underline;font-size:.85rem;}
.staff-auth #submit {background:#11614c;border-color:#11614c;margin-top:15px;}
.staff-auth #staffLoginHelp {border-top:1px solid #dbe6e7;margin-top:16px;padding-top:12px;color:#3e6267;font-size:.86rem;}
#staffLoginHelp summary {cursor:pointer;font-weight:650;}
@media(max-width:380px) {.staff-auth .staff-login-options {align-items:flex-start;flex-direction:column;}}

:root[data-theme=dark] body.staff-auth {color-scheme:dark;background:radial-gradient(ellipse at top left,#193833,transparent 44%),#0b1419;color:#eef5f5;}
[data-theme=dark] .staff-auth main {background:#132027;border-color:#2a4148;}
[data-theme=dark] .staff-auth :is(#accessIntro,#staffLoginHelp,header p,header small) {color:#b5cdd1;}
[data-theme=dark] .staff-auth main > header h1 {color:#eef5f5;}
[data-theme=dark] .staff-auth input {background:#0e191f;border-color:#4e6269;color:#eef5f5;}
[data-theme=dark] .staff-auth :is(#forgotPassword,#revealPassword) {color:#a5e7d8;}

[data-theme=light] body.workspace {
  color-scheme:light;--connect-ink:#102b33;--connect-muted:#4d646a;--connect-line:#cbdcde;--connect-paper:#fff;--connect-accent:#117365;
  background:#f0f6f6;color:var(--connect-ink);
}
[data-theme=light] .workspace .connect-identity {background:#dcefed;color:#163e42;}
[data-theme=light] .workspace .connect-brand p,[data-theme=light] .workspace #role {color:#43656a;}
[data-theme=light] .workspace :is(#staffSidebar,.staff-dropdown-menu) {background:#f4f9f8;border-color:var(--connect-line);}
[data-theme=light] .workspace :is(.staff-theme,.staff-dropdown-menu button,#sidebarToggle) {background:#fff;color:#15584f;border-color:#a7c5c4;}
[data-theme=light] .workspace :is(input,select,textarea,dialog) {background:#fff;color:var(--connect-ink);border-color:#9fbabc;}
[data-theme=light] .workspace .connect-stats #taskPending {color:#92580e;}
[data-theme=light] .workspace a {color:#155e52;}
[data-theme=light] .workspace :is(.files-secondary,.files-views button,.chatlist button,.bubble,.emojirow button) {background:#e7f2f0;color:#17493f;border-color:#b3cbca;}
[data-theme=light] .workspace :is(.files-views button[aria-current=true],.chatlist button.selected,.bubble.mine) {background:#d0ebe4;color:#144b42;}
[data-theme=light] .workspace #personal .work-list .task-overdue {background:#fff1f1;border-color:#df9b9b;color:#851b27;}
[data-theme=light] .workspace .connect-task-status.completed {color:#22623d;}
[data-theme=light] .workspace .connect-task-status.in_progress {color:#1d5f8b;}
[data-theme=light] .workspace .connect-task-status.under_review {color:#885614;}
[data-theme=light] .workspace .connect-task-status.overdue {color:#9b202c;}
[data-theme=light] .workspace #liveRoom {background:#e1efef;color:#10353c;}
[data-theme=light] .workspace #liveRoom :is(.live-lobby-forms form,.live-session-row,.live-presentation,.live-layout aside) {background:#f6fbfb;border-color:#b8d0d3;}
[data-theme=light] .workspace #liveRoom :is(#liveStatus,#liveAudioStatus,.live-session-row p,#livePeople,#livePage) {color:#36575d;}

.workspace-emblem {width:42px;height:42px;border-radius:50%;object-fit:contain;flex:none;}
.workspace .connect-brand strong {display:inline-block;}
.workspace-brand-name {color:#b9d6da;margin-inline-start:10px;padding-inline-start:10px;border-inline-start:1px solid #789095;font-size:.82rem;}
.workspace-breadcrumb {display:flex;gap:7px;color:var(--connect-muted);font-size:.83rem;margin-bottom:18px;}
.workspace-breadcrumb strong {color:var(--connect-accent);}
.workspace-welcome {display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;margin-bottom:20px;}
.workspace #personal .workspace-welcome h2 {margin:0;}
.workspace-welcome p {margin:5px 0 0;color:var(--connect-muted);}
.workspace-group-box,#workspaceGroups {display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.workspace-group-box {background:var(--connect-paper);padding:12px;border:1px solid var(--connect-line);border-radius:12px;font-size:.83rem;}
.workspace-group-box .staff-icon,.workspace-card-heading .staff-icon {color:var(--connect-accent);}
#workspaceGroups span {background:#255149;color:#d6f5ed;padding:4px 9px;border-radius:99px;overflow-wrap:anywhere;}
.workspace-card {min-width:0;background:var(--connect-paper);border:1px solid var(--connect-line);border-radius:15px;margin-bottom:14px;padding:14px 16px;}
.workspace-card-heading {display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;}
.workspace #personal .workspace-card h3 {display:flex;align-items:center;gap:8px;margin:0;}
.workspace-card-heading .workspace-text-button {width:auto;margin:0;padding:5px;background:none;color:var(--connect-accent);border:0;}
.workspace-task-head,#operationsTasks summary {display:grid;grid-template-columns:minmax(0,2.2fr) minmax(95px,1fr) minmax(120px,1fr);gap:10px;align-items:center;padding:8px 10px;}
.workspace-task-head {background:#1c2b31;color:#d3e2e5;border-radius:7px;font-size:.81rem;font-weight:650;}
.workspace #operationsTasks {gap:0;margin:0;}
.workspace #operationsTasks details {border:0;border-bottom:1px solid var(--connect-line);border-radius:0;padding:0;background:none;}
.workspace #operationsTasks details:last-child {border-bottom:0;}
.workspace #operationsTasks details[open] > p {padding:0 10px 8px;}
#operationsTasks summary > span:first-child::before {align-self:baseline;}
#operationsTasks .connect-task-status {justify-self:start;background:#27363a;border-radius:99px;padding:4px 8px;font-size:.78rem;white-space:normal;}
#operationsTasks .connect-task-status.completed {background:#173a2c;color:#a1e7bd;}
#operationsTasks .connect-task-status.overdue {background:#482629;color:#ffadb3;}
.workspace-task-date {color:var(--connect-muted);font-size:.8rem;}
.workspace-team-tasks > p:only-child {padding:14px;text-align:center;background:#19262b;border-radius:8px;margin:0;}
#workspaceFilesSlot #personalFiles {border:0;margin:0;}
#workspaceFilesSlot #personalFiles > .files-toolbar:first-child {margin-top:0;}
.workspace .workspace-files-empty {text-align:center;border-style:dashed;padding:24px;background:#141d21;color:var(--connect-muted);}
[data-theme=light] .workspace .workspace-brand-name {color:#43656a;}
[data-theme=light] .workspace #workspaceGroups span {background:#dceee6;color:#174b40;}
[data-theme=light] .workspace .workspace-task-head,[data-theme=light] .workspace .workspace-team-tasks > p:only-child,[data-theme=light] .workspace .workspace-files-empty {background:#eef4f5;color:#29444d;}
[data-theme=light] .workspace #operationsTasks .connect-task-status {background:#e7edf0;}
[data-theme=light] .workspace #operationsTasks .connect-task-status.completed {background:#d8f2e3;color:#185739;}
[data-theme=light] .workspace #operationsTasks .connect-task-status.overdue {background:#ffe1e4;color:#8b2230;}
@media(max-width:900px) {.workspace-brand-name {display:none;}}
@media(max-width:620px) {
 .workspace-card {padding:12px;}
 #workspaceTaskHead {display:none!important;}
 #operationsTasks summary {grid-template-columns:minmax(0,1fr) auto;gap:5px 8px;padding:9px 4px;}
 .workspace-task-date {grid-column:1/-1;padding-inline-start:14px;}
}
@media(max-width:420px) {
 .workspace-emblem,.workspace .connect-identity .connect-brand p {display:none;}
 .workspace .connect-identity {gap:6px;padding-inline:8px;}
 .workspace .staff-brand {gap:6px;flex:1;}
 .workspace .connect-brand {min-width:0;}
 .workspace .connect-brand strong {display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:16px;}
 .workspace .staff-header-actions {flex:none;}
}

.connect-feature-hero {
 display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:18px;margin-bottom:16px;
 border-radius:14px;color:#f2fffb;background:linear-gradient(110deg,#116451,#092f30);
}
.workspace .connect-feature-hero :is(h2,h3) {margin:0;font-size:clamp(22px,3vw,30px);letter-spacing:-.03em;color:#fff;}
.connect-feature-hero p {margin:4px 0 0;color:#cfebe5;}
.feature-icon {display:grid;place-items:center;border-radius:11px;background:#3a9274;color:#eefff9;width:46px;height:46px;flex:0 0 46px;}
.feature-icon .staff-icon {width:26px;height:26px;}
.workspace .connect-feature-hero dl {display:flex;gap:7px;flex-wrap:wrap;margin:0 0 0 auto;}
.workspace .connect-feature-hero dl > div {min-width:87px;padding:7px 10px;border:1px solid #73a99a;border-radius:10px;background:#ffffff10;display:flex;flex-direction:column-reverse;}
.workspace .connect-feature-hero dt {color:#d8ede8;font-size:.73rem;}
.workspace .connect-feature-hero dd {color:#fff;font-size:1.2rem;margin:0;}
.feature-tabs {display:flex;gap:4px;flex-wrap:wrap;}
.workspace .feature-tabs button,.workspace #liveRoom .feature-tabs button {flex:1;min-width:0;width:auto;margin:0;padding:8px;border-color:var(--connect-line);background:transparent;color:var(--connect-ink);font-size:.81rem;}
.workspace .feature-tabs button[aria-pressed=true],.workspace #liveRoom .feature-tabs button[aria-pressed=true] {background:#d1ece1;color:#135341;border-color:#96caba;}

.workspace #liveRoom:has(#liveInside[hidden]) {background:none;color:var(--connect-ink);padding:0;margin:0;}
.workspace #liveLobby {display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);gap:14px;}
.live-lobby-column {display:grid;gap:14px;align-content:start;min-width:0;}
.live-lobby-card {padding:14px;background:var(--connect-paper);border:1px solid var(--connect-line);border-radius:14px;min-width:0;}
.workspace #liveRoom .live-lobby-card h4 {margin:0 0 10px;font-size:1rem;}
.workspace #liveRoom .live-lobby-card .live-header h4 {margin:0;}
.workspace #liveRoom .live-lobby-forms {display:block;}
.workspace #liveRoom .live-lobby-forms form {background:none;border:0;border-radius:0;padding:0;}
.workspace #liveRoom .live-lobby-forms form h4 {display:none;}
.workspace #liveRoom .live-lobby-forms :is(input,select) {background:var(--connect-paper);color:var(--connect-ink);border-color:var(--connect-line);}
.workspace #liveRoom #liveCreateSubmit,.workspace #liveRoom #liveCodeForm button {width:100%;background:#17604c;border-color:#17604c;color:white;}
.workspace #liveRoom .live-session-row {background:var(--connect-paper);color:var(--connect-ink);border-color:var(--connect-line);margin-top:6px;}
.workspace #liveRoom :is(.live-session-row p,#liveHistoryEmpty) {color:var(--connect-muted);}
.workspace #liveRoom .live-session-row > button {background:#17604c;border-color:#17604c;color:#fff;}
.live-session-badge {display:inline-block;margin-inline-start:7px;padding:2px 8px;border-radius:99px;background:#d7efe4;color:#165a44;font-size:.72rem;font-weight:700;}
.live-history-scroll {overflow:auto;}
.live-history-scroll table {border-collapse:collapse;width:100%;font-size:.83rem;text-align:left;}
.live-history-scroll :is(th,td) {padding:8px;border-bottom:1px solid var(--connect-line);}
.live-history-scroll th {color:var(--connect-muted);}
[data-theme=light] .workspace #liveRoom .live-current-card {background:#edf8f2;border-color:#c7e1d3;}

.workspace #messagesPanel #chat {margin:0;border:0;background:none;overflow:visible;border-radius:0;}
.workspace #messagesPanel .chatlayout {display:grid;grid-template-columns:minmax(180px,.75fr) minmax(0,1.5fr);gap:10px;}
.workspace #messagesPanel .chatlayout:has(#chatDetails:not([hidden])) {grid-template-columns:minmax(170px,.75fr) minmax(0,1.5fr) minmax(170px,.7fr);}
.workspace #messagesPanel :is(.chatlist,.chatmain,.chat-details) {min-width:0;padding:12px;background:var(--connect-paper);border:1px solid var(--connect-line);border-radius:14px;}
.chat-panel-heading {display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;}
.workspace #messagesPanel .chat-panel-heading h3 {margin:0;font-size:.96rem;}
.workspace #messagesPanel button {width:auto;margin:0;padding:8px 10px;}
.chatlist .feature-tabs {margin:9px 0;}
.chat-person {display:flex;align-items:center;gap:8px;min-width:0;overflow-wrap:anywhere;}
.chat-person :is(p,span:not(.chat-avatar)) {margin:0;color:var(--connect-muted);font-size:.8rem;}
.chat-avatar {display:grid;place-items:center;width:34px;height:34px;flex:0 0 34px;border-radius:50%;background:#d3eee5;color:#175546;font-size:.8rem;font-weight:750;}
.workspace #messagesPanel .chat-contact {display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:8px;width:100%;margin:3px 0;background:transparent;color:var(--connect-ink);border:1px solid transparent;}
.workspace #messagesPanel .chat-contact.selected {background:#d1ece1;color:#143e36;border-color:#9bcab8;}
.chat-contact :is(strong,small) {display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:0;}
.chat-contact-meta {display:grid;justify-items:end;gap:3px;}
.chat-contact-meta small {font-size:.65rem;}
.workspace #messagesPanel #conversation {height:clamp(220px,44vh,490px);max-height:none;min-height:0;overflow:auto;border-block:1px solid var(--connect-line);padding-block:8px;}
.chat-day {text-align:center;color:var(--connect-muted);font-size:.74rem;}
.workspace #messagesPanel .composer {margin-top:10px;align-items:end;gap:6px;}
.workspace #chatAttach {display:grid;place-items:center;flex:none;width:44px;height:44px;padding:0;}
.chat-attachment-draft {display:flex;flex-wrap:wrap;gap:6px;padding-top:8px;}
.chat-attachment-draft > div {padding:3px 6px;border:1px solid var(--connect-line);border-radius:8px;overflow-wrap:anywhere;}
.workspace #messagesPanel .chat-attachment-draft button {margin:0;padding:2px 7px;}
.chat-attachment-link {display:block;overflow-wrap:anywhere;padding:6px 0;text-decoration:underline;}
.chat-compose-area {position:relative;min-width:0;}
.workspace #messagesPanel :is(#chatAttach,#chatVoice,#emoji) {height:44px;min-width:38px;padding:0;flex:none;}
.workspace #messagesPanel #chatAttach {font-size:1.55rem;}
.chat-compose-popover {position:absolute;bottom:calc(100% + 8px);left:0;z-index:8;width:min(350px,100%);max-height:min(42vh,350px);overflow:auto;padding:12px;background:var(--connect-paper);color:var(--connect-ink);border:1px solid var(--connect-line);border-radius:13px;box-shadow:0 10px 24px #0004;}
#chatAttachMenu {display:grid;gap:5px;width:min(245px,100%);}
.workspace #messagesPanel #chatAttachMenu button {display:flex;align-items:center;gap:10px;width:100%;text-align:left;margin:0;}
#chatAttachMenu button > span {display:grid;place-items:center;width:26px;height:26px;border-radius:8px;background:#d3eee5;color:#17483b;font-size:1rem;font-weight:800;}
#chatAttachMenu #chatPickDocument > span {background:#dce9ff;color:#244774;}
#chatAttachMenu #chatPickAudio > span {background:#fae4ba;color:#6a461e;}
.chat-expression-tabs {display:flex;gap:6px;}
.workspace #messagesPanel .chat-expression-tabs button {flex:1;margin:0;}
.workspace #messagesPanel .chat-expression-tabs button[aria-pressed=true] {outline:2px solid var(--connect-accent);outline-offset:-2px;}
#chatStickerSearchLabel {margin:10px 0 6px;}
#chatStickerSearchLabel input {margin-top:4px;}
#chatStickerGrid {display:grid;grid-template-columns:repeat(auto-fit,minmax(76px,1fr));gap:5px;}
.workspace #messagesPanel #chatStickerGrid button {width:100%;margin:0;padding:2px;background:transparent;border:1px solid transparent;}
.workspace #messagesPanel #chatStickerGrid button:hover {border-color:var(--connect-accent);}
.nhih-chat-sticker {display:grid;justify-items:center;gap:2px;width:max-content;max-width:100%;min-width:76px;padding:9px 8px;background:#c5f2df;color:#143f37;border:2px solid #fff;border-radius:22px 13px 20px 12px;transform:rotate(-3deg);box-shadow:2px 3px 0 #16373238;line-height:1.1;text-align:center;}
.nhih-chat-sticker.sticker-blue {background:#d6e8ff;color:#153c67;}
.nhih-chat-sticker.sticker-gold {background:#ffedab;color:#634214;}
.nhih-chat-sticker.sticker-rose {background:#ffdae2;color:#742e4b;}
.nhih-sticker-art {font-size:1.45rem;font-weight:900;}
.nhih-chat-sticker strong {font-size:.76rem;}
.nhih-chat-sticker small {margin:0!important;font-size:.52rem!important;font-weight:800;}
.bubble .nhih-chat-sticker {min-width:112px;padding:12px;}
.bubble .nhih-chat-sticker strong {font-size:.95rem;}
.chat-voice-controls {display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 0;}
.workspace #messagesPanel .chat-voice-controls button {margin:0;}
.chat-attachment-draft > div {display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px;align-items:center;max-width:min(100%,220px);}
.chat-attachment-draft :is(img,video,audio) {grid-column:1/-1;width:100%;max-height:108px;object-fit:contain;}
.chat-media-card {max-width:min(100%,420px);margin-top:4px;}
.chat-media-card :is(img,video) {display:block;max-width:100%;max-height:320px;margin-inline:auto;object-fit:contain;border-radius:8px;}
.chat-media-card audio {display:block;width:min(280px,100%);}
.chat-photo-sticker img {max-width:135px;max-height:135px;}
.workspace #messagesPanel .chat-media-open {display:block;padding:0;margin:0;border:0;background:transparent;}
#chatMediaDialog {width:min(850px,calc(100% - 24px));max-height:calc(100% - 24px);background:var(--connect-paper);color:var(--connect-ink);border:1px solid var(--connect-line);border-radius:14px;}
#chatMediaDialog::backdrop {background:#061814bb;}
.chat-media-heading {display:flex;align-items:center;justify-content:space-between;gap:10px;}
#chatMediaContent img {display:block;max-width:100%;max-height:72vh;margin:auto;object-fit:contain;}
.workspace #messagesPanel .composer textarea {min-width:0;}
.workspace #messagesPanel .emojirow {display:flex;gap:5px;flex-wrap:wrap;}
.workspace #messagesPanel .chat-details .chat-person {padding:10px 0;}
.chat-details details {border-top:1px solid var(--connect-line);padding:9px 0;}
.chat-details summary {cursor:pointer;font-weight:650;}
#chatSharedFiles a {display:block;overflow-wrap:anywhere;margin:6px 0;}
#chatStatus:empty {display:none;}
@media(max-width:1050px){
 .workspace #messagesPanel .chatlayout:has(#chatDetails:not([hidden])) {grid-template-columns:minmax(170px,.75fr) minmax(0,1.5fr);}
 .workspace #messagesPanel .chat-details {grid-column:1/-1;}
}
@media(max-width:760px){
 .workspace #liveLobby,.workspace #messagesPanel .chatlayout,.workspace #messagesPanel .chatlayout:has(#chatDetails:not([hidden])) {grid-template-columns:minmax(0,1fr);}
 .workspace .connect-feature-hero dl {margin-inline-start:0;}
 .workspace #messagesPanel .chatlist #people {max-height:240px;overflow:auto;}
}
@media(max-width:430px){
 .workspace .connect-feature-hero {padding:12px;}
 .workspace .connect-feature-hero dl {width:100%;flex-wrap:nowrap;}
 .workspace .connect-feature-hero dl > div {min-width:0;flex:1;padding:6px;}
}

#desktopSidebarToggle{display:none;}
@media(min-width:761px){
 .workspace #staffSidebar {padding-top:4px;}
 .workspace #desktopSidebarToggle {display:grid;place-items:center;align-self:flex-end;flex:none;width:31px;height:31px;margin:5px 8px 0;padding:0;background:var(--connect-paper);color:var(--connect-ink);border:1px solid var(--connect-line);border-radius:9px;font-size:1.28rem;line-height:1;}
 .workspace #desktopSidebarToggle:hover {background:#bde6d9;color:#104c3e;}
 .workspace.sidebar-collapsed #profile:not([hidden]) {grid-template-columns:46px minmax(0,1fr);}
 .workspace.sidebar-collapsed #staffSidebar :is(.workspace-nav,#logout){visibility:hidden;}
 .workspace.sidebar-collapsed #desktopSidebarToggle{margin-inline:7px;}
}
.workspace .workspace-panels:has(> #messagesPanel:not([hidden])) {height:100%;}
.workspace #messagesPanel:not([hidden]) {
 display:flex;flex-direction:column;box-sizing:border-box;
 height:100%;min-height:530px;
}
.workspace #messagesPanel #chat:not([hidden]),.workspace #messagesPanel .chatlayout {flex:1;min-height:0;display:grid;}
.workspace #messagesPanel .chatlayout {height:100%;grid-template-rows:minmax(0,1fr);}
.workspace #messagesPanel .chatmain,.workspace #messagesPanel .chatlist {display:flex;flex-direction:column;min-height:0;}
.workspace #messagesPanel #conversation {flex:1;min-height:85px;height:auto;overscroll-behavior:contain;}
.workspace #messagesPanel #people {overflow:auto;min-height:0;max-height:none;}
.workspace #messagesPanel .chat-details {overflow:auto;}
.message-row {display:flex;align-items:flex-start;gap:6px;margin-block:6px;min-width:0;}
.message-row.outgoing {justify-content:flex-end;}
.message-row .bubble {margin:0;white-space:pre-wrap;min-width:0;}
.message-row input[type=checkbox]{width:18px;height:18px;flex:none;margin:11px 0 0;}
.message-row.message-selected {background:#46b79825;border-radius:10px;}
.message-row .bubble blockquote {margin:0 0 6px;padding:5px 8px;border-inline-start:3px solid var(--connect-accent);background:#0001;font-size:.8rem;}
.message-forwarded {margin:0 0 4px;font-size:.75rem;font-style:italic;color:var(--connect-muted);}
.message-reactions {display:block;width:max-content;margin-top:4px;border-radius:99px;padding:2px 6px;background:var(--connect-paper);border:1px solid var(--connect-line);font-size:.8rem;}
.message-actions{position:relative;flex:none;}
.message-actions > summary{list-style:none;cursor:pointer;border:1px solid var(--connect-line);border-radius:7px;padding:3px 7px;color:var(--connect-muted);}
.message-actions > summary::-webkit-details-marker{display:none;}
@media(hover:hover){.message-actions:not([open]) > summary {opacity:.16;}.message-row:hover .message-actions > summary,.message-actions:focus-within > summary {opacity:1;}}
.message-action-menu {display:grid;gap:4px;background:var(--connect-paper);border:1px solid var(--connect-line);padding:6px;border-radius:9px;margin-top:4px;}
.workspace #messagesPanel .message-action-menu button {text-align:left;background:transparent;color:var(--connect-ink);border-color:var(--connect-line);padding:4px 7px;}
.message-reaction-picker {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px;}
.message-selection,.reply-preview {display:flex;gap:5px;align-items:center;flex-wrap:wrap;padding-block:5px;}
.reply-preview span {overflow-wrap:anywhere;flex:1;min-width:0;}
#forwardMessageDialog{width:min(430px,calc(100% - 22px));border:1px solid var(--connect-line);border-radius:12px;}
#forwardMessageDialog::backdrop{background:#0007;}
#liveScreenVideo {display:block;width:100%;max-height:67vh;object-fit:contain;background:#07171d;border-radius:10px;}
.live-presentation:has(#liveScreenVideo:not([hidden])) #liveStage {display:none;}
#livePresentation:fullscreen #liveScreenVideo,.live-expanded #liveScreenVideo {flex:1;min-height:0;max-height:none;}
@media(max-width:1050px){
 .workspace #messagesPanel .chatlayout:has(#chatDetails:not([hidden])) {grid-template-rows:minmax(0,1fr) minmax(0,155px);}
}
#chatBack,.chat-send-arrow {display:none;}
#chatListStatus:empty,#chatLoadStatus:empty,#chatDesktopCalls:empty,#chatPhoneCalls:empty {display:none;}
#chatListStatus,#chatLoadStatus {margin:4px 0;font-size:.8rem;color:var(--connect-muted);}
@media(max-width:760px){
 .workspace .connect-content:has(#messagesPanel:not([hidden])) {overflow:hidden;}
 .workspace #messagesPanel:not([hidden]) {min-height:0;padding:0;}
 .workspace #messagesPanel > .connect-feature-hero {display:none;}
 .workspace #messagesPanel #chat {min-height:0;margin:0;padding:0;border:0;border-radius:0;}
 .workspace #messagesPanel .chatlayout,.workspace #messagesPanel .chatlayout:has(#chatDetails:not([hidden])) {
   grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);gap:0;
 }
 .workspace #messagesPanel .chatlayout :is(.chatlist,.chatmain,.chat-details) {border:0;border-radius:0;min-height:0;padding:10px 12px;}
 .workspace #messagesPanel #chat[data-phone-view=list] :is(.chatmain,.chat-details),
 .workspace #messagesPanel #chat[data-phone-view=thread] :is(.chatlist,.chat-details),
 .workspace #messagesPanel #chat[data-phone-view=details] :is(.chatlist,.chatmain) {display:none;}
 .workspace #messagesPanel #people {max-height:none;flex:1;overscroll-behavior:contain;}
 .workspace #messagesPanel #conversation {min-height:32px;padding-inline:2px;}
 .workspace #messagesPanel .chatmain {padding-bottom:max(8px,env(safe-area-inset-bottom));}
 .workspace #messagesPanel .chatmain > .chat-panel-heading {
   flex-wrap:nowrap;gap:6px;margin:0 0 6px;justify-content:initial;
 }
 .workspace #messagesPanel .chatmain .chat-person {flex:1;min-width:0;}
 .workspace #messagesPanel .chatmain .chat-person > div {min-width:0;}
 .workspace #messagesPanel .chatmain :is(#chatName,#chatRole) {display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
 .workspace #messagesPanel .chat-header-actions {flex:none;}
 .workspace #messagesPanel #chatBack {display:grid;place-items:center;width:40px;height:44px;flex:none;margin:0;padding:0;font-size:1.65rem;}
 .workspace #messagesPanel #chatLoadStatus {flex:none;}
 .workspace #messagesPanel .composer {margin-top:6px;gap:4px;align-items:center;}
 .workspace #messagesPanel .composer textarea {font-size:16px;height:44px;min-height:44px;padding:10px 7px;resize:none;}
 .workspace #messagesPanel .composer :is(#chatAttach,#chatVoice,#emoji,#send) {width:40px;min-width:40px;height:44px;padding:0;}
 .workspace #messagesPanel #send {display:grid;place-items:center;}
 .chat-send-text {display:none;}
 .chat-send-arrow {display:inline;font-size:1.1rem;}
 .workspace #messagesPanel #chatStatus {font-size:.76rem;margin:4px 0 0;}
 .workspace #messagesPanel .chat-attachment-draft {flex-wrap:nowrap;overflow:auto;flex:none;max-height:106px;}
 .workspace #messagesPanel .chat-attachment-draft > div {flex:0 0 auto;max-width:155px;}
 .workspace #messagesPanel .chat-attachment-draft :is(img,video) {max-height:56px;}
 .workspace #messagesPanel #chatPhoneCalls {margin-top:10px;}
}


.workspace #personalFiles .files-heading-bar h2 {margin:0;font-size:1.2rem;}
.workspace #filesPanel .files-heading-bar h2 {font-size:clamp(1.45rem,3vw,1.85rem);}
#filesPanel .files-heading-bar {margin-top:0;}
#personalFiles .files-views {gap:6px;padding-bottom:0;}
#personalFiles .files-views button {background:transparent;border:0;border-radius:0;box-shadow:inset 0 -2px transparent;}
#personalFiles .files-views button[aria-current=true] {background:transparent;color:var(--connect-ink);box-shadow:inset 0 -2px var(--connect-accent);}
.files-browser-bar {display:grid;grid-template-columns:minmax(140px,1fr) auto auto;align-items:center;gap:12px;margin-block:12px;padding:10px;border:1px solid var(--connect-line);border-radius:12px;background:var(--connect-paper);}
#personalFiles #searchFiles {width:100%;min-width:0;margin:0;min-height:44px;}
.files-sort {display:flex;align-items:center;gap:8px;margin:0;color:var(--connect-muted);white-space:nowrap;}
#personalFiles #sortFiles {width:auto;min-height:44px;margin:0;padding:6px;border:1px solid var(--connect-line);border-radius:8px;background:var(--connect-paper);color:var(--connect-ink);font:inherit;}
.files-layout-options {flex-wrap:nowrap;gap:2px;padding:3px;border:1px solid var(--connect-line);border-radius:10px;}
#personalFiles .files-layout-options button {flex:1;min-height:44px;padding-inline:10px;background:transparent;color:var(--connect-ink);border:1px solid transparent;border-radius:7px;}
#personalFiles .files-layout-options button:hover {border-color:var(--connect-line);}
#personalFiles :is(.files-views button,.files-layout-options button,#searchFiles,#sortFiles):focus-visible {outline:2px solid var(--connect-accent);outline-offset:2px;}
#personalFiles .files-layout-options button[aria-pressed=true] {background:#d3eee7;border-color:#a6cec4;color:#14594e;}
.files-folder-location {display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;overflow-wrap:anywhere;}
.files-folder-location:not(:has(#fileRoot:not([hidden]))) {display:none;}
.files-title {display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
#personalFiles #filesCount {margin:0;border:1px solid var(--connect-line);border-radius:999px;padding:2px 9px;color:var(--connect-muted);font-size:.78rem;}
#filesCount:empty {display:none;}
.files-list-wrap,#inlineFilePreview {min-width:0;}
#filesColumns,#filesBrowser .files-row {display:grid;grid-template-columns:minmax(0,2fr) minmax(50px,.55fr) minmax(65px,.6fr) minmax(85px,.75fr) minmax(145px,1.2fr);gap:8px;align-items:center;}
#filesColumns {background:var(--connect-paper);border:1px solid var(--connect-line);border-radius:7px;padding:8px 10px;color:var(--connect-muted);font-weight:650;font-size:.76rem;}
#filesBrowser .files-row {padding:8px 10px;gap:6px;}
#filesBrowser .files-row.file-selected {border-color:#60a797;background:#21413c;}
[data-theme=light] #filesBrowser .files-row.file-selected {background:#e0f1eb;}
#filesBrowser .file-browser-name {display:flex;align-items:center;gap:7px;text-align:left;min-width:0;padding:0;background:none;color:var(--connect-ink);border:0;border-radius:5px;font-weight:600;}
.file-browser-name strong {min-width:0;overflow-wrap:anywhere;}
.file-type-badge {display:grid;place-items:center;flex:none;min-width:34px;border-radius:5px;padding:5px;background:#dceeea;color:#215b50;font-size:.67rem;}
.file-type-folder {background:#d8efe4;color:#1b624e;}
.file-type-pdf {background:#fae7e1;color:#8c3e34;}
.file-type-xlsx {background:#e1f2e5;color:#236443;}
.file-type-docx {background:#e5eefb;color:#315b8b;}
.file-type-png,.file-type-jpg {background:#daedec;color:#255963;}
#filesBrowser .file-detail {font-size:.75rem;color:var(--connect-muted);}
#filesBrowser .file-row-actions {gap:4px;}
#filesBrowser .file-row-actions :is(button,a) {min-height:32px;padding:4px 6px;font-size:.72rem;}
#filesBrowser[data-layout=grid] #filesList {grid-template-columns:repeat(auto-fill,minmax(min(100%,185px),1fr));gap:14px;}
#filesBrowser[data-layout=grid] .files-row {grid-template-columns:minmax(0,1fr);align-content:start;align-items:start;padding:10px;gap:8px;border-radius:14px;}
#filesBrowser[data-layout=grid] .files-row:is(:hover,:focus-within) {border-color:var(--connect-accent);}
#filesBrowser[data-layout=grid] .file-browser-name {display:grid;gap:6px;width:100%;}
#filesBrowser[data-layout=grid] .file-type-badge {min-height:88px;border-radius:9px;font-size:.72rem;align-content:center;gap:6px;}
#filesBrowser[data-layout=grid] .file-type-badge::before {content:"";width:20px;height:24px;border:2px solid currentColor;border-radius:3px;background:linear-gradient(currentColor,currentColor) center 60% / 50% 1px no-repeat,linear-gradient(currentColor,currentColor) center 78% / 50% 1px no-repeat;}
#filesBrowser[data-layout=grid] .file-type-folder::before {width:26px;height:18px;background:none;border-radius:4px;}
#filesBrowser[data-layout=grid] .file-browser-name strong {line-height:1.35;font-size:.9rem;}
#filesBrowser[data-layout=grid] .file-row-actions {justify-content:space-between;flex-wrap:nowrap;padding-top:5px;border-top:1px solid var(--connect-line);}
#filesBrowser[data-layout=grid] .file-row-actions > button {min-height:40px;}
#filesBrowser .file-more {position:relative;min-width:0;margin:0;padding:0;border:0;background:transparent;}
#filesBrowser .file-more summary {display:grid;place-items:center;min-width:40px;min-height:40px;border-radius:8px;border:1px solid var(--connect-line);list-style:none;line-height:1;font-size:1.15rem;}
#filesBrowser .file-more summary::-webkit-details-marker {display:none;}
#filesBrowser .file-more summary:hover {border-color:var(--connect-accent);}
#filesBrowser .file-more-actions {position:absolute;right:0;top:calc(100% + 4px);z-index:3;display:grid;gap:3px;min-width:120px;padding:5px;border:1px solid var(--connect-line);border-radius:9px;background:var(--connect-paper);box-shadow:0 6px 18px #0002;}
#filesBrowser .file-more-actions :is(button,a) {justify-content:start;text-align:left;min-height:36px;color:var(--connect-ink);background:transparent;border:1px solid transparent;border-radius:6px;text-decoration:none;}
#filesBrowser .file-more-actions :is(button,a):hover {border-color:var(--connect-line);}
#filesBrowser[data-layout=grid] .workspace-files-empty {grid-column:1/-1;}
#filesBrowser[data-layout=grid] :is(.file-kind,.file-date) {display:none;}
#filesBrowser[data-layout=preview] {display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr);gap:10px;align-items:start;}
#filesBrowser[data-layout=preview] :is(#filesColumns,.files-row) {grid-template-columns:minmax(0,1fr) minmax(115px,.7fr);}
#filesBrowser[data-layout=preview] :is(.file-detail,#filesColumns > :nth-child(2),#filesColumns > :nth-child(3),#filesColumns > :nth-child(4)) {display:none;}
#inlineFilePreview {border:1px solid var(--connect-line);border-radius:11px;padding:12px;background:var(--connect-paper);overflow-wrap:anywhere;}
#inlineFileTitle {margin:0 0 8px;}
#inlineFileContent img {display:block;max-width:100%;max-height:65vh;margin:auto;object-fit:contain;}
#inlineFileContent pre {white-space:pre-wrap;overflow-wrap:anywhere;}
#inlineFilePages {margin-top:8px;}
@media(max-width:1000px) {
 #filesColumns,#filesBrowser[data-layout=list] .files-row {grid-template-columns:minmax(0,1.5fr) minmax(65px,.7fr) minmax(130px,1fr);}
 #filesBrowser[data-layout=list] :is(.file-kind,.file-date,#filesColumns>:nth-child(2),#filesColumns>:nth-child(4)) {display:none;}
}
@media(max-width:800px) {#filesBrowser[data-layout=preview] {grid-template-columns:minmax(0,1fr);}}
@media(max-width:950px) {
 .files-browser-bar {grid-template-columns:minmax(0,1fr) auto;}
 #personalFiles #searchFiles {grid-column:1/-1;}
 .files-layout-options {justify-self:end;}
}
@media(max-width:580px) {
 .files-browser-bar {grid-template-columns:minmax(0,1fr);}
 .files-layout-options {justify-self:stretch;}
}
@media(max-width:500px) {
 #filesBrowser[data-layout=list] :is(#filesColumns,.files-row) {grid-template-columns:minmax(0,1.25fr) minmax(90px,.75fr);}
 #filesBrowser[data-layout=list] :is(.file-size,#filesColumns>:nth-child(3)) {display:none;}
 #filesBrowser[data-layout=grid] #filesList {grid-template-columns:repeat(2,minmax(0,1fr));}
}

.team-page-heading {display:flex;justify-content:space-between;align-items:end;gap:14px;flex-wrap:wrap;}
.team-page-heading > div:first-child {flex:1 1 230px;max-width:380px;}
#teamPanel .team-page-heading h2 {margin:0;font-size:clamp(1.7rem,3vw,2.25rem);}
#teamPanel .team-page-heading label {margin:8px 0 5px;}
#teamPanel .team-actions button,#teamQueue button,#teamSession button {margin:0;width:auto;}
#teamPanel :is(#showTask,#showDocument,#sessionTools button,#teamQueue button) {
  background:var(--connect-paper);color:var(--connect-ink);border-color:var(--connect-line);
}
#teamPanel #sessionTools button[aria-pressed=true] {background:#164b42;color:white;border-color:#164b42;}
#teamPanel #workingSession,.team-resources > *,#teamSession {
  border:1px solid var(--connect-line);border-radius:14px;background:var(--connect-paper);padding:clamp(12px,2vw,22px);
}
#teamPanel #workingSession h3,.team-resources h3 {margin:0;font-size:1.1rem;}
#sessionPurpose,#sessionFilter,#teamOverview,.team-queue-note {color:var(--connect-muted);}
#sessionFilter {font-size:.875rem;margin:12px 0;}
#workingSession th {background:var(--connect-bg,var(--connect-paper));}
#workingSession table {min-width:570px;}
#workingSession :is(td,th) {vertical-align:middle;}
#teamQueue td:first-child {width:36%;overflow-wrap:anywhere;}
#teamQueue p {margin:4px 0 0;font-size:.84rem;}
#teamQueue button {white-space:nowrap;font-size:.88rem;padding:7px 10px;}
.team-task-badge {display:inline-block;padding:4px 9px;border-radius:99px;background:#e5eef5;color:#174969;white-space:nowrap;}
.team-task-badge[data-status="Blocked"] {background:#fbe5e6;color:#9a2030;}
.team-task-badge[data-status="Done"] {background:#d9efe6;color:#155640;}
.team-resources {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:14px;align-items:start;}
.team-resources summary {font-weight:700;cursor:pointer;}
#teamSession {margin-top:14px;}
#teamSession .live-session-row {margin:0;}

#inviteForm {background:var(--connect-paper);border:1px solid var(--connect-line);border-radius:14px;padding:clamp(16px,3vw,26px);margin-top:16px;}
#inviteForm .invite-actions {justify-content:flex-end;margin-top:16px;}
#inviteForm .invite-actions button,#copyInvite {width:auto;min-height:44px;margin:0;}
#inviteResult {display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;margin-top:16px;border:1px solid var(--connect-line);border-radius:10px;}
#copyInvite {background:var(--connect-paper);color:var(--connect-ink);border-color:var(--connect-line);}

.chat-header-actions {display:flex;align-items:center;gap:8px;flex:none;}
#chat .chat-header-actions button {display:grid;place-items:center;width:44px;height:44px;margin:0;padding:0;}
#chat .chat-header-actions .staff-icon {width:20px;height:20px;}
#chat #chatDetailsToggle {color:var(--connect-ink);background:var(--connect-paper);border-color:var(--connect-line);}
#chat #chatDetailsToggle[aria-expanded=true] {color:var(--connect-accent);background:var(--connect-bg,var(--connect-paper));}



body {--credential-error-ink:#a72528;--credential-error-line:#be373a;}
[data-theme=dark] body {--credential-error-ink:#ffaaaa;--credential-error-line:#ff8589;}
body :is(#form,#staffPasswordForm) input[aria-invalid=true] {
  border-color:var(--credential-error-line);
  box-shadow:0 0 0 1px var(--credential-error-line);
}
body :is(#form,#staffPasswordForm) input[aria-invalid=true]:focus-visible {
  outline:2px solid var(--credential-error-line);
  outline-offset:2px;
}
body :is(#form,#staffPasswordForm) .credential-field-error {
  margin:6px 0 8px;
  color:var(--credential-error-ink);
  font-size:.88rem;
  font-weight:600;
}
body :is(#status,#staffPasswordStatus).credential-error-status {color:var(--credential-error-ink);}
`
