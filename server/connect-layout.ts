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
#helpDesk form,#equipmentRegister form,#supportSettings form { max-width:620px; }
#helpDesk .submission-history,#equipmentRegister .submission-history { border-top:1px solid var(--connect-line); padding:8px 0; overflow-wrap:anywhere; }
#helpDesk .files-toolbar h2,#equipmentRegister .files-toolbar h2 { margin:0; }
#supportSettings .files-row button { width:auto; margin:0; }
.task-submit { display:grid; gap:12px; margin-top:14px; color:var(--connect-ink); }
.task-submit section { background:white; border:1px solid var(--connect-line); border-radius:12px; padding:14px; }
.task-submit h4 { margin:0 0 8px; }
.task-submit .submission-history { border-bottom:1px solid var(--connect-line); padding:10px 0; }
.task-submit label,.task-submit select,.task-submit input,.task-submit textarea { min-width:0; max-width:100%; }
#reviewQueue summary { margin-bottom:8px; }
#reviewQueue form .files-controls { margin-top:8px; }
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
`
