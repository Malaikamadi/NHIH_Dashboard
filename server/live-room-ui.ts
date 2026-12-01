export const liveRoomMarkup = `
<style>
#liveRoom{background:#14231f;color:#eff8f3;padding:16px;border-radius:14px;margin:16px 0}
#liveRoom button,#liveRoom input{width:auto;margin:4px}
#liveStage{display:grid;place-items:center;min-height:220px;background:#09130f;border-radius:8px;padding:12px}
#liveStage img{display:block;max-width:100%;max-height:65vh;object-fit:contain}
.live-layout{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:16px}
#liveComments{max-height:300px;overflow:auto;overflow-wrap:anywhere}
@media(max-width:700px){.live-layout{grid-template-columns:1fr}}
</style>
<section id="liveRoom">
<h3>Live working room</h3><button type="button" id="liveJoin">Join session</button>
<p id="liveStatus" role="status"></p>
<div id="liveInside" hidden>
<div class="live-layout"><div>
<h4 id="liveTitle">Shared presentation</h4>
<div id="liveStage"></div>
<p id="livePage" aria-live="polite"></p>
<div id="liveControls" hidden>
<label for="liveFile">Present PDF or image</label><input id="liveFile" type="file" accept="application/pdf,image/png,image/jpeg,image/webp">
<button type="button" id="livePrev">Previous</button><button type="button" id="liveNext">Next</button>
<button type="button" id="liveReview">Review comments</button>
<label for="liveHandoff">Pass presenting to</label><select id="liveHandoff"></select>
</div></div><aside>
<h4>In this session</h4><ul id="livePeople"></ul>
<h4 id="liveDiscussion">Discussion</h4><div id="liveComments"></div>
<form id="liveCommentForm"><label for="liveNote">Comment on shared page</label><textarea id="liveNote" required maxlength="1000"></textarea><button>Post comment</button></form>
<div id="liveReactions"><button type="button" aria-label="Thumbs up">👍</button><button type="button" aria-label="Applause">👏</button><button type="button" aria-label="Question">❓</button></div>
</aside></div>
<button type="button" id="liveLeave">Leave session</button>
</div></section>
`

export const liveRoomScript = String.raw`
const liveEl = id => document.getElementById(id);
let liveGroup = '', liveState, liveTimer, liveBusy = false, liveStageKey = '', liveDiscussionKey = '';
const livePath = (group, action) => 'workspace/' + group + '/live/' + action;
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
    liveEl('liveTitle').textContent = state.name || 'Shared presentation';
    liveEl('liveControls').hidden = !state.controls;
    liveEl('livePrev').disabled = !state.document || state.page <= 1;
    liveEl('liveNext').disabled = !state.document || state.page >= state.pages;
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
    if (group === liveGroup) liveStatus(error.message);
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
  const group = liveGroup;
  liveGroup = '';
  liveState = null;
  clearInterval(liveTimer);
  liveEl('liveInside').hidden = true;
  liveEl('liveJoin').hidden = false;
  liveStatus('');
  if (group) await request(livePath(group,'leave'),{}).catch(() => {});
}
liveEl('liveJoin').onclick = async () => {
  const group = teamGroup.value;
  if (!group || liveGroup) return;
  liveEl('liveJoin').disabled = true;
  try {
    await request(livePath(group,'join'),{});
    if (group !== teamGroup.value || liveEl('teamPanel').hidden) {
      await request(livePath(group,'leave'),{});
      return;
    }
    liveGroup = group;
    liveEl('liveInside').hidden = false;
    liveEl('liveJoin').hidden = true;
    liveTimer = setInterval(refreshLive, 1500);
    await refreshLive();
  } catch (error) { liveStatus(error.message); }
  finally { liveEl('liveJoin').disabled = false; }
};
liveEl('liveLeave').onclick = leaveLive;
teamGroup.addEventListener('change', leaveLive);
for (const button of workspaceButtons) {
  if (button.dataset.panel !== 'teamPanel') button.addEventListener('click', leaveLive);
}
for (const [control,change] of [['livePrev',-1],['liveNext',1],['liveReview',0]]) {
  liveEl(control).onclick = () => {
    const {document,page,reviewing} = liveState;
    return liveAction('stage',{document,page:page+change,reviewing:change ? reviewing : !reviewing});
  };
}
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
`
