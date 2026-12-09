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
#filePreviewDialog { width:min(900px,calc(100% - 24px)); max-height:calc(100% - 24px); box-sizing:border-box; border:1px solid #bacdd0; border-radius:16px; padding:16px; color:var(--connect-ink); }
#filePreviewDialog::backdrop { background:#102b3377; }
#filePreviewDialog .files-toolbar { margin-top:0; }
#filePreviewDialog h3 { margin:0; overflow-wrap:anywhere; min-width:0; }
#filePreviewContent img { display:block; max-width:100%; max-height:68vh; margin:auto; object-fit:contain; }
#filePreviewContent pre { padding:12px; background:#f2f7f7; white-space:pre-wrap; overflow-wrap:anywhere; }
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
  min-height:100dvh;grid-template-columns:minmax(205px,25%) minmax(0,1fr);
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
.workspace .connect-content {border-inline-start:1px solid var(--connect-line);min-height:100%;}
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
  grid-template-columns:minmax(208px,240px) minmax(0,1fr);
  grid-template-areas:"identity identity" "nav content";
  grid-template-rows:var(--staff-header-height) 1fr;
}
.workspace .connect-identity {
  position:sticky;top:0;z-index:10;min-height:var(--staff-header-height);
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
  grid-area:nav;position:sticky;top:var(--staff-header-height);height:calc(100dvh - var(--staff-header-height));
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
  .workspace #profile:not([hidden]) {grid-template-columns:minmax(0,1fr);grid-template-areas:"identity" "content";grid-template-rows:var(--staff-header-height) 1fr;}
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
`
