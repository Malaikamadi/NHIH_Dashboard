import { staffIcon } from './staff-home-ui'
import { liveRoomAudioScript } from './live-room-audio-ui'

export const liveRoomMarkup = `
<style>
#liveRoom{background:#0d2229;color:#eef9f8;padding:clamp(16px,3vw,28px);border-radius:20px;margin:20px 0}
#liveRoom h3,#liveRoom h4{margin:0}
#liveRoom button,#liveRoom input{width:auto;margin:0;max-width:100%}
#liveRoom button{background:#203c45;color:#f1f9f8;border-color:#41616a}
#liveRoom button:hover:enabled{background:#2a4c57}
#liveRoom #liveCreateSubmit,#liveRoom button[aria-pressed="true"]{background:#9df0d6;color:#072922;border-color:transparent}
#liveRoom #liveLeave{color:#ffd5d5;border-color:#81585b}
.live-header,.live-toolbar,.live-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.live-header,.live-toolbar{justify-content:space-between}
.live-header{margin-bottom:12px}
.live-actions{margin-top:12px}
.live-layout{display:grid;grid-template-columns:minmax(0,2.4fr) minmax(0,1fr);gap:16px}
.live-layout aside,.live-presentation{background:#142c34;border:1px solid #31505a;border-radius:15px;padding:14px;min-width:0}
.live-toolbar{padding-bottom:12px}
#liveStage{position:relative;overflow:hidden;width:100%;min-width:0;display:grid;place-items:center;min-height:240px;aspect-ratio:16/9;background:#07171d;border-radius:10px;padding:10px}
#liveStage img{position:absolute;inset:10px;width:calc(100% - 20px);height:calc(100% - 20px);object-fit:contain}
#livePage,#liveAudioStatus,#liveStatus{color:#a9c6cb}
#livePage{margin:8px 0 0}
#livePresentation:fullscreen,#livePresentation.live-expanded{background:#07171d;color:#eef9f8;padding:16px;display:flex;flex-direction:column}
#liveRoom .live-expanded{position:fixed;inset:0;z-index:1000;border-radius:0;overflow:auto}
#livePresentation:fullscreen #liveStage,.live-expanded #liveStage{flex:1;min-height:0;aspect-ratio:auto;overflow:hidden}

#livePeople{padding-left:20px;color:#c9dedf}
#liveComments{max-height:280px;overflow:auto;overflow-wrap:anywhere}
#liveComments>div{border-bottom:1px solid #31505a}
#liveReactions{display:flex;gap:8px;margin-top:10px}
#liveAudio{width:min(100%,280px)}
#liveFile{color:#e4f2f3}
#liveLobby {display:grid;gap:12px}
.live-lobby-forms{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:12px}
.live-lobby-forms form,.live-session-row {background:#142c34;border:1px solid #31505a;border-radius:12px;padding:14px;min-width:0}
#liveRoom .live-lobby-forms input,#liveRoom .live-lobby-forms select {width:100%;color:#102b33;background:#fff}
#liveRoom .live-lobby-forms form>button {margin-top:12px}
#liveSessions {display:grid;gap:8px}
.live-session-row {display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between;align-items:center;overflow-wrap:anywhere}
.live-session-row p {margin:4px 0;color:#c9dedf}
#liveRoom #liveCodeDisplay {background:#e8f4f3;color:#12313c;max-width:100%;width:16ch}
#liveRoom #liveSessionName {overflow-wrap:anywhere}
#liveInvite {padding:12px;border:1px solid #31505a;border-radius:12px;margin-top:12px}
#liveInvite summary {cursor:pointer;font-weight:650}
#liveRoom #liveInviteSearch {width:100%;color:#102b33}
@media(max-width:820px){.live-layout{grid-template-columns:minmax(0,1fr)}}
</style>
<section id="liveRoom" aria-labelledby="liveHeading">
<div class="connect-feature-hero"><span class="feature-icon">${staffIcon('live')}</span><div><h3 id="liveHeading">Live Sessions</h3><p>Create, join and collaborate with your team.</p></div><dl><div><dd id="liveActiveCount">—</dd><dt>Active now</dt></div><div><dd id="liveParticipantCount">—</dd><dt>Participants</dt></div><div><dd id="liveTotalCount">—</dd><dt>Total sessions</dt></div></dl></div>
<div id="liveLobby">
  <div class="live-lobby-column"><section class="live-lobby-card">
  <h4>Start or join a session</h4>
  <div class="feature-tabs" aria-label="Session method"><button type="button" id="liveCreateTab" aria-pressed="true">Create session</button><button type="button" id="liveCodeTab" aria-pressed="false">Join with code</button></div>
  <div class="live-lobby-forms">
    <form id="liveCreateForm">
      <h4>Create a session</h4>
      <label for="liveName">Session name</label><input id="liveName" required maxlength="100" placeholder="e.g. HMIS weekly review">
      <label for="liveVisibility">Who can find it?</label><select id="liveVisibility"><option value="listed">List for all staff</option><option value="code">Join with a code only</option></select>
      <label for="liveSchedule">Schedule for later (optional, local time)</label><input id="liveSchedule" type="datetime-local">
      <button id="liveCreateSubmit">Start session</button>
    </form>
    <form id="liveCodeForm" hidden>
      <h4>Join with a code</h4>
      <label for="liveCodeInput">Session code</label><input id="liveCodeInput" required maxlength="12" minlength="12" autocomplete="off" spellcheck="false">
      <button>Join session</button>
    </form>
  </div>
  </section>
  <section class="live-lobby-card live-current-card"><h4>My active session</h4><div id="liveMySession"></div></section>
  </div>
  <div class="live-lobby-column"><section class="live-lobby-card">
    <div class="live-header"><h4>Available sessions</h4><button type="button" id="liveEndAll" hidden>End all live sessions</button><button type="button" id="liveRefreshList">Refresh</button></div>
    <div id="liveSessions"></div>
  </section>
  <section class="live-lobby-card">
    <div class="live-header"><h4>Recent sessions</h4><button type="button" id="liveHistoryToggle" hidden>View all</button></div>
    <div class="live-history-scroll"><table><thead><tr><th>Session name</th><th>Host</th><th>Date &amp; time</th><th>Participants</th></tr></thead><tbody id="liveHistory"></tbody></table></div>
    <p id="liveHistoryEmpty">No recent sessions.</p>
  </section></div>
</div>
<p id="liveStatus" role="status"></p>
<div id="liveInside" hidden>
<div class="live-header">
  <h4 id="liveSessionName"></h4>
  <div class="live-actions" id="liveHostControls" hidden>
    <input id="liveCodeDisplay" readonly aria-label="Shareable session code">
    <button type="button" id="liveCopyCode">Copy code</button>
    <button type="button" id="liveReclaim" hidden>Take back presenting</button>
  </div>
  <button type="button" id="liveEnd" hidden>End session</button>
</div>
<div class="live-layout"><div>
<div class="live-presentation" id="livePresentation">
<div class="live-toolbar"><h4 id="liveTitle">Shared presentation</h4>
<div class="live-toolbar">
<button type="button" id="liveFullscreen" disabled aria-pressed="false">Full screen</button>
<span id="liveFullscreenControls" hidden><button type="button" id="liveFullscreenPrev">Previous</button> <button type="button" id="liveFullscreenNext">Next</button></span>
</div></div>
<div id="liveStage"></div><video id="liveScreenVideo" autoplay playsinline muted hidden aria-label="Presenter screen"></video>
<p id="livePage" aria-live="polite"></p>
</div>
<div id="liveControls" hidden>
<details id="liveInvite">
  <summary>Invite staff</summary>
  <form id="liveInviteForm">
    <label for="liveInviteSearch">Search staff</label><input type="search" id="liveInviteSearch">
    <label for="liveInviteAccount">Staff member</label><select id="liveInviteAccount" required></select>
    <button>Send invitation</button>
    <p id="liveInviteStatus" role="status"></p>
  </form>
</details>
<label for="liveFile">Present PDF or image</label><input id="liveFile" type="file" accept="application/pdf,image/png,image/jpeg,image/webp">
<div class="live-actions"><button type="button" id="livePrev">Previous</button><button type="button" id="liveNext">Next</button>
<button type="button" id="liveReview">Review comments</button></div>
<label for="liveHandoff">Pass presenting to</label><select id="liveHandoff"></select>
</div></div><aside>
<h4>In this session</h4><ul id="livePeople"></ul>
<h4 id="liveDiscussion">Discussion</h4><div id="liveComments"></div>
<form id="liveCommentForm"><label for="liveNote">Comment on shared page</label><textarea id="liveNote" required maxlength="1000"></textarea><button>Post comment</button></form>
<div id="liveReactions"><button type="button" aria-label="Thumbs up">👍</button><button type="button" aria-label="Applause">👏</button><button type="button" aria-label="Question">❓</button></div>
</aside></div>
<div class="live-actions">
<button type="button" id="liveShareScreen" aria-pressed="false" hidden>Share screen</button><button type="button" id="liveMic" aria-pressed="false" hidden>Turn on microphone</button>
<audio id="liveAudio" controls aria-label="Presenter audio" hidden></audio>
<button type="button" id="liveLeave">Leave session</button>
</div><p id="liveAudioStatus" role="status"></p>
</div></section>
`

export const liveRoomScript = String.raw`
const liveEl = id => document.getElementById(id);
let liveGroup = '', liveState, liveTimer, liveBusy = false, liveStageKey = '', liveDiscussionKey = '';
const lobbyPath = action => 'live/' + action;
const livePath = (session, action) => lobbyPath('session/' + session + '/' + action);
const liveStatus = message => { liveEl('liveStatus').textContent = message; };
async function refreshLive() {
  if (!liveGroup || liveBusy) return;
  liveBusy = true;
  const group = liveGroup;
  try {
    const state = await request(livePath(group,'state'), {});
    if (group !== liveGroup) return;
    liveState = state;
    liveStatus('');
    liveEl('liveSessionName').textContent = state.session_name;
    liveEl('liveHostControls').hidden = !state.host;
    liveEl('liveEnd').hidden = !state.can_end;
    liveEl('liveReclaim').hidden = state.controls;
    liveEl('liveCodeDisplay').value = state.code || '';
    liveEl('liveTitle').textContent = state.name || 'Shared presentation';
    liveEl('liveControls').hidden = !state.controls;
    liveEl('livePrev').disabled = !state.document || state.page <= 1;
    liveEl('liveNext').disabled = !state.document || state.page >= state.pages;
    liveEl('liveFullscreen').disabled = !state.document && !state.screen_sharing && !presentationExpanded();
    liveEl('liveFullscreenPrev').disabled = liveEl('livePrev').disabled;
    liveEl('liveFullscreenNext').disabled = liveEl('liveNext').disabled;
    updateFullscreen();
    void syncLiveAudio(state, group);
    liveEl('liveReview').disabled = !state.document;
    liveEl('liveReview').textContent = state.reviewing ? 'Resume presentation' : 'Review comments';
    liveEl('livePage').textContent = state.document ? 'Page ' + state.page + ' of ' + state.pages : 'Waiting for the presenter to share a file.';
    const stageKey = [group,state.document,state.page].join('/');
    if (stageKey !== liveStageKey) {
      liveStageKey = stageKey;
      liveEl('liveStage').replaceChildren();
      if (state.document) {
        const img = document.createElement('img');
        img.alt = state.name + ' — page ' + state.page;
        img.src = '/api/account/' + livePath(group,'page/' + state.document + '/' + state.page);
        img.onerror = () => { liveStageKey = ''; };
        liveEl('liveStage').append(img);
      }
    }
    liveEl('livePeople').replaceChildren(...state.people.map(person => {
      const li = document.createElement('li');
      li.textContent = person.full_name + (person.account === state.presenter ? ' · Presenting' : '');
      return li;
    }));
    const handoff = liveEl('liveHandoff');
    const candidates = state.people.filter(person => person.account !== state.presenter);
    const options = [['','Select a participant'], ...candidates.map(person => [person.account,person.full_name])];
    if (JSON.stringify(options) !== handoff.dataset.options) {
      setOptions(handoff, options);
      handoff.dataset.options = JSON.stringify(options);
    }
    liveEl('liveDiscussion').textContent = state.reviewing ? 'Review comments' : 'Page discussion';
    const discussionKey = JSON.stringify([stageKey,state.reviewing,state.controls,state.comments]);
    if (discussionKey !== liveDiscussionKey) {
      liveDiscussionKey = discussionKey;
      const comments = state.reviewing ? state.comments : state.comments.filter(item => item.document === state.document && item.page === state.page);
      liveEl('liveComments').replaceChildren(...comments.map(item => {
        const row = document.createElement('div');
        row.append(paragraph(item.name + ' · Page ' + item.page + ' · ' + item.full_name), paragraph(item.body));
        if (state.reviewing && state.controls) {
          const jump = document.createElement('button');
          jump.textContent = 'Show page for everyone';
          jump.onclick = () => liveAction('stage',{document:item.document,page:item.page,reviewing:true});
          row.append(jump);
        }
        return row;
      }));
    }
    liveEl('liveCommentForm').hidden = liveEl('liveReactions').hidden = !state.document;
  } catch (error) {
    if (group === liveGroup) {
      if ([401,403,404,409].includes(error.status)) await leaveLive();
      liveStatus(error.message);
    }
  } finally { liveBusy = false; }
}
async function liveAction(action, body) {
  if (!liveGroup) return false;
  try {
    await request(livePath(liveGroup,action),body);
    await refreshLive();
    return true;
  } catch (error) {
    liveStatus(error.message);
    return false;
  }
}
async function leaveLive() {
  const session = liveGroup;
  liveGroup = '';
  liveState = null;
  exitPresentation();
  stopLiveScreen(false);
  stopLiveAudio();
  clearInterval(liveTimer);
  liveEl('liveInside').hidden = true;
  liveEl('liveLobby').hidden = false;
  liveStatus('');
  if (session) await request(livePath(session,'leave'),{}).catch(() => {});
  void loadLiveSessions();
}

let joiningSession = false, lobbyLoad = 0;
async function joinLive(session, code) {
  if (liveGroup || joiningSession) return;
  joiningSession = true;
  try {
    await request(livePath(session,'join'),code ? {code} : {});
    if (liveEl('liveSessionsPanel').hidden) {
      await request(livePath(session,'leave'),{});
      return;
    }
    liveGroup = session;
    liveEl('liveControls').hidden = true;
    liveEl('liveInvite').open = false;
    inviteStaff = [];
    liveEl('liveInviteStatus').textContent = '';
    liveEl('liveHostControls').hidden = true;
    liveEl('liveEnd').hidden = true;
    liveEl('liveSessionName').textContent = '';
    liveEl('liveFullscreen').disabled = true;
    liveEl('liveStage').replaceChildren();
    liveEl('livePeople').replaceChildren();
    liveEl('liveComments').replaceChildren();
    liveEl('liveNote').value = '';
    liveStageKey = liveDiscussionKey = '';
    liveEl('liveInside').hidden = false;
    liveEl('liveLobby').hidden = true;
    liveTimer = setInterval(refreshLive, 1500);
    await refreshLive();
  } catch (error) { liveStatus(error.message); }
  finally { joiningSession = false; }
}

const liveCalendar = new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Freetown'});
let liveHistory=[], showFullHistory=false, liveLobbySignature='';
function renderLiveHistory(){
  const rows=showFullHistory?liveHistory:liveHistory.slice(0,3);
  liveEl('liveHistory').replaceChildren(...rows.map(item=>{
    const row=document.createElement('tr');
    for(const value of [item.session_name,item.host_name,liveCalendar.format(new Date(item.started_at)),item.participants]){
      const cell=document.createElement('td');cell.textContent=value;row.append(cell);
    }
    return row;
  }));
  liveEl('liveHistoryEmpty').hidden=rows.length>0;
  liveEl('liveHistoryToggle').hidden=liveHistory.length<=3;
  liveEl('liveHistoryToggle').textContent=showFullHistory?'Show fewer':'View all';
}
liveEl('liveHistoryToggle').onclick=()=>{showFullHistory=!showFullHistory;renderLiveHistory();};
function liveLobbyRow(session, own=false) {
  const row=document.createElement('div');
  row.className='live-session-row';
  const meta=document.createElement('div');
  const title=document.createElement('strong');
  title.textContent=session.session_name;
  const badge=document.createElement('span');
  badge.className='live-session-badge';
  badge.textContent=session.started_at?'Live':'Scheduled';
  const timing=session.started_at?'Started '+liveCalendar.format(new Date(session.started_at)):
    liveCalendar.format(new Date(session.scheduled_for));
  meta.append(title,badge,paragraph('Hosted by '+session.host_name+(session.invited?' · You’re invited':'')+
    (session.code?' · Code: '+session.code:'')),paragraph((session.started_at?
    session.participants+' '+(session.participants===1?'participant':'participants')+' · ':'')+timing));
  row.append(meta);
  const actions=document.createElement('div');
  actions.className='live-toolbar';
  if((session.started_at&&session.can_join)||(!session.started_at&&session.host)){
    const button=document.createElement('button');
    button.type='button';
    button.textContent=session.started_at?(own?'Open session':'Join'):'Go live';
    button.setAttribute('aria-label',button.textContent+' '+session.session_name);
    button.onclick=async()=>{
      button.disabled=true;
      try{
        if(!session.started_at) await request(livePath(session.id,'start'),{});
        await joinLive(session.id);
      }catch(error){liveStatus(error.message);}
      finally{button.disabled=false;}
    };
    actions.append(button);
  }
  if(session.can_end){
    const button=document.createElement('button');
    button.type='button';
    button.textContent='End session';
    button.setAttribute('aria-label','End session: '+session.session_name);
    button.onclick=()=>endLiveSession(session.id,session.session_name,button);
    actions.append(button);
  }
  if(actions.childElementCount)row.append(actions);
  return row;
}
async function loadLiveSessions() {
  const generation=++lobbyLoad;
  if(liveGroup||liveEl('liveSessionsPanel').hidden)return;
  try {
    const [sessions,history]=await Promise.all([request(lobbyPath('sessions')),request(lobbyPath('history'))]);
    if(generation!==lobbyLoad||liveGroup||liveEl('liveSessionsPanel').hidden)return;
    const signature=JSON.stringify([sessions,history]);
    if(signature===liveLobbySignature)return;
    liveLobbySignature=signature;
    const active=sessions.filter(session=>session.started_at);
    liveEl('liveEndAll').hidden=!active.some(session=>session.can_end_all);
    liveEl('liveActiveCount').textContent=active.length;
    liveEl('liveParticipantCount').textContent=active.reduce((sum,session)=>sum+session.participants,0);
    liveEl('liveTotalCount').textContent=history.total;
    const list=liveEl('liveSessions');
    list.replaceChildren(...sessions.map(session=>liveLobbyRow(session)));
    if(!sessions.length)list.append(paragraph('No live or scheduled sessions available.'));
    const mine=active.find(session=>session.host||session.joined);
    liveEl('liveMySession').replaceChildren(mine?liveLobbyRow(mine,true):paragraph('No active session.'));
    liveHistory=history.recent;
    renderLiveHistory();
  } catch(error){if(generation===lobbyLoad)liveStatus(error.message);}
}
for(const [button,create] of [['liveCreateTab',true],['liveCodeTab',false]]){
  liveEl(button).onclick=()=>{
    liveEl('liveCreateForm').hidden=!create;
    liveEl('liveCodeForm').hidden=create;
    liveEl('liveCreateTab').setAttribute('aria-pressed',String(create));
    liveEl('liveCodeTab').setAttribute('aria-pressed',String(!create));
  };
}
liveEl('liveRefreshList').onclick = loadLiveSessions;
liveEl('liveSchedule').onchange = event => {
  liveEl('liveCreateSubmit').textContent = event.target.value ? 'Schedule session' : 'Start session';
};
liveEl('liveCreateForm').onsubmit = async event => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  try {
    const when = liveEl('liveSchedule').value;
    const session = await request(lobbyPath('sessions'),{
      name:liveEl('liveName').value,listed:liveEl('liveVisibility').value === 'listed',
      scheduledFor:when ? new Date(when).toISOString() : null
    });
    if (liveEl('liveSessionsPanel').hidden) return;
    event.target.reset();
    liveEl('liveCreateSubmit').textContent = 'Start session';
    if (session.started_at) await joinLive(session.id);
    else {
      liveStatus('Session scheduled. Share this code: ' + session.code);
      await loadLiveSessions();
    }
  } catch (error) { liveStatus(error.message); }
  finally { button.disabled = false; }
};
liveEl('liveCodeForm').onsubmit = async event => {
  event.preventDefault();
  const code = liveEl('liveCodeInput').value.trim().toUpperCase();
  event.submitter.disabled = true;
  try {
    const session = await request(lobbyPath('code'),{code});
    await joinLive(session.id,code);
  } catch (error) { liveStatus(error.message); }
  finally { event.submitter.disabled = false; }
};
liveEl('liveReclaim').onclick = () => liveAction('reclaim',{});
async function endLiveSession(session, name, button) {
  if (button.disabled || !window.confirm('End “' + name + '” for everyone?')) return;
  button.disabled = true;
  try {
    await request(livePath(session,'end'),{});
    if (liveGroup === session) await leaveLive();
    else await loadLiveSessions();
    liveStatus('Session ended.');
  } catch (error) { liveStatus(error.message); }
  finally { button.disabled = false; }
}
liveEl('liveEnd').onclick = event => {
  if (liveGroup && liveState?.can_end) {
    void endLiveSession(liveGroup,liveState.session_name,event.currentTarget);
  }
};
liveEl('liveEndAll').onclick = async event => {
  const button=event.currentTarget;
  if (button.disabled || !window.confirm('End every live session for all participants?')) return;
  button.disabled=true;
  try {
    const result=await request(lobbyPath('sessions/end-all'),{});
    await loadLiveSessions();
    liveStatus(result.ended+' '+(result.ended===1?'session ended.':'sessions ended.'));
  } catch(error){liveStatus(error.message);}
  finally{button.disabled=false;}
};
liveEl('liveCopyCode').onclick = async () => {
  const field = liveEl('liveCodeDisplay');
  try {
    await navigator.clipboard.writeText(field.value);
    liveStatus('Session code copied.');
  } catch {
    field.focus();
    field.select();
  }
};
liveEl('liveLeave').onclick = leaveLive;
liveEl('openLiveSessions').onclick = () => document.querySelector('[data-panel=liveSessionsPanel]').click();
let inviteStaff = [];
function filterLiveInvitees() {
  const search = liveEl('liveInviteSearch').value.trim().toLowerCase();
  setOptions(liveEl('liveInviteAccount'),[['','Choose a staff member'],...inviteStaff
    .filter(staff => [staff.full_name,staff.department].join(' ').toLowerCase().includes(search))
    .map(staff => [staff.id,staff.full_name + (staff.department ? ' · ' + staff.department : '')])]);
}
liveEl('liveInviteSearch').oninput = filterLiveInvitees;
liveEl('liveInvite').addEventListener('toggle', async event => {
  const room = liveGroup;
  if (!event.target.open || !liveState?.controls || !room) return;
  inviteStaff = [];
  filterLiveInvitees();
  try {
    const staff = await request(livePath(room,'invitees'));
    if (room !== liveGroup || !liveState?.controls) return;
    inviteStaff = staff;
    filterLiveInvitees();
  } catch (error) {
    if (room === liveGroup) liveEl('liveInviteStatus').textContent = error.message;
  }
});
liveEl('liveInviteForm').onsubmit = async event => {
  event.preventDefault();
  const room = liveGroup;
  const account = liveEl('liveInviteAccount').value;
  if (!room || !liveState?.controls || !account) return;
  event.submitter.disabled = true;
  try {
    await request(livePath(room,'invitees'),{account});
    if (room !== liveGroup) return;
    inviteStaff = inviteStaff.filter(staff => staff.id !== account);
    filterLiveInvitees();
    liveEl('liveInviteStatus').textContent = 'Invitation sent. The session will appear in their Live Sessions list.';
  } catch (error) {
    if (room === liveGroup) liveEl('liveInviteStatus').textContent = error.message;
  } finally { event.submitter.disabled = false; }
};
for (const button of workspaceButtons) {
  if (button.dataset.panel !== 'liveSessionsPanel') button.addEventListener('click', leaveLive);
}
setInterval(loadLiveSessions,15000);
for (const [control,change] of [['livePrev',-1],['liveNext',1],['liveReview',0]]) {
  liveEl(control).onclick = () => {
    const {document,page,reviewing} = liveState;
    return liveAction('stage',{document,page:page+change,reviewing:change ? reviewing : !reviewing});
  };
}
const presentation = liveEl('livePresentation');
const fullscreenButton = liveEl('liveFullscreen');
const presentationExpanded = () => document.fullscreenElement === presentation || presentation.classList.contains('live-expanded');
function updateFullscreen() {
  const expanded = presentationExpanded();
  fullscreenButton.textContent = expanded ? 'Exit full screen' : 'Full screen';
  fullscreenButton.setAttribute('aria-pressed', String(expanded));
  fullscreenButton.disabled = !expanded && !liveState?.document && !liveState?.screen_sharing;
  liveEl('liveFullscreenControls').hidden = !expanded || !liveState?.controls;
}
function exitPresentation() {
  if (document.fullscreenElement === presentation) document.exitFullscreen().catch(() => {});
  presentation.classList.remove('live-expanded');
  updateFullscreen();
}
fullscreenButton.onclick = async () => {
  if (presentationExpanded()) return exitPresentation();
  try {
    if (!presentation.requestFullscreen) throw Error();
    await presentation.requestFullscreen();
    if (!liveGroup) exitPresentation();
  } catch {
    if (liveGroup) presentation.classList.add('live-expanded');
  }
  updateFullscreen();
};
document.addEventListener('fullscreenchange', updateFullscreen);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && presentation.classList.contains('live-expanded')) exitPresentation();
});
liveEl('liveFullscreenPrev').onclick = () => liveEl('livePrev').click();
liveEl('liveFullscreenNext').onclick = () => liveEl('liveNext').click();
liveEl('liveHandoff').onchange = event => {
  if (event.target.value) liveAction('handoff',{account:event.target.value});
};
liveEl('liveFile').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  const group = liveGroup;
  if (!file || !group) return;
  try {
    if (file.size > 10 * 1024 * 1024) throw Error('Choose a file under 10 MB.');
    liveStatus('Preparing presentation…');
    const form = new FormData();
    form.append('file',file);
    const response = await fetch('/api/account/' + livePath(group,'present'),{method:'POST',body:form});
    if (!response.ok) throw Error((await response.json()).error || 'Could not present file');
    await refreshLive();
  } catch (error) { liveStatus(error.message); }
};
liveEl('liveCommentForm').onsubmit = async event => {
  event.preventDefault();
  const note = liveEl('liveNote');
  const {document,page} = liveState;
  if (await liveAction('comment',{document,page,body:note.value})) note.value = '';
};
for (const button of liveEl('liveReactions').querySelectorAll('button')) {
  button.onclick = () => {
    const {document,page} = liveState;
    return liveAction('comment',{document,page,body:button.textContent});
  };
}
` + liveRoomAudioScript
