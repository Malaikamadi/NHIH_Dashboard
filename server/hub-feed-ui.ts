export const hubFeedMarkup = `
<section class="staff-feed" id="hubFeed">
  <div class="files-toolbar"><h3>What’s happening at the Hub</h3><div class="files-controls"><button type="button" id="hubRefresh" class="files-secondary">Refresh</button><button type="button" id="hubCompose" aria-haspopup="dialog" aria-controls="hubComposeDialog">Share an update</button></div></div>
  <dialog id="hubComposeDialog" class="hub-dialog" aria-labelledby="hubComposeTitle">
    <header class="hub-dialog-header"><h4 id="hubComposeTitle">Share an update</h4><button type="button" id="hubComposeClose" class="files-secondary" aria-label="Close update form">×</button></header>
    <form id="hubPostForm" class="hub-dialog-body">
    <label for="hubKind">Post type</label><select id="hubKind"><option value="poll">Quick poll</option><option value="shoutout">Team shout-out</option><option value="intro">Staff introduction</option></select>
    <label for="hubAudience">Audience</label><select id="hubAudience"><option value="">All NHIH staff</option></select>
    <div id="hubTitleField"><label for="hubTitle">Question</label><input id="hubTitle" maxlength="150"></div>
    <div id="hubPollFields">
      <label for="hubOptions">Choices (one per line, 2–6)</label><textarea id="hubOptions" maxlength="605" rows="3"></textarea>
      <label for="hubCloses">Voting closes (Freetown time)</label><input id="hubCloses" type="datetime-local">
    </div>
    <div id="hubBodyField" hidden><label for="hubBody">Message</label><textarea id="hubBody" maxlength="1000" rows="3"></textarea></div>
    <div id="hubIntroPreview" hidden class="hub-post"></div>
      <p id="hubComposeStatus" role="status"></p>
      <div class="hub-actions"><button type="button" id="hubPreviewIntro" class="files-secondary" hidden>Preview</button><button type="button" id="hubComposeCancel" class="files-secondary">Cancel</button><button type="submit">Publish post</button></div>
    </form>
  </dialog>
  <aside id="hubIntroductionPrompt" class="hub-post" hidden>
    <div><h4>Introduce yourself</h4><p class="hub-meta">Tell the team what you do and what they can come to you for.</p></div>
    <div class="hub-actions"><button type="button" id="hubWriteIntroduction">Write my introduction</button><button type="button" id="hubIntroLater" class="files-secondary">Later</button></div>
  </aside>
  <p id="hubFeedStatus" role="status"></p>
  <div id="hubPosts" class="hub-posts"></div>
</section>
`

export const hubFeedStyles = `
#hubFeed {margin-bottom:16px;}
#hubFeed .files-toolbar h3 {font-size:clamp(1.2rem,2vw,1.6rem);}
.hub-posts {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,285px),1fr));gap:14px;align-items:start;}
#hubFeed .hub-post {border:1px solid var(--connect-line);background:var(--connect-paper);border-radius:16px;padding:clamp(14px,2vw,22px);min-width:0;display:grid;gap:14px;}
#hubFeed :is(.hub-post,.hub-dialog) :is(h4,p) {margin:0;overflow-wrap:anywhere;}
#hubFeed [hidden] {display:none!important;}
#hubIntroductionPrompt {margin-bottom:12px;}
.hub-completion-task {font-weight:650;}
.hub-post-header,.hub-profile-summary {display:flex;gap:14px;align-items:center;min-width:0;}
.hub-post-copy {min-width:0;display:grid;gap:4px;}
.hub-post-copy h4 {font-size:clamp(1.05rem,2vw,1.28rem);line-height:1.25;}
.hub-post .hub-type,.hub-dialog .hub-type {font-size:.78rem;font-weight:700;color:var(--connect-accent);}
#hubFeed .hub-meta {font-size:.86rem;color:var(--connect-muted);}
.hub-avatar {display:grid;place-items:center;flex:none;width:48px;height:48px;border-radius:14px;font-size:.94rem;font-weight:750;color:var(--connect-accent);background:color-mix(in srgb,var(--connect-accent) 12%,var(--connect-paper));}
.hub-message {white-space:pre-wrap;line-height:1.55;}
.hub-post .hub-message {display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;}
.hub-post .hub-message[data-expanded] {display:block;}
#hubFeed .hub-post-footer {display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;padding-top:12px;border-top:1px solid var(--connect-line);}
#hubFeed .hub-actions {display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-start;}
#hubFeed button {width:auto;}
#hubFeed :is(.hub-actions,.hub-dialog-header) button {min-height:42px;margin:0;}
.hub-post label {display:flex;align-items:center;gap:9px;border:1px solid var(--connect-line);border-radius:10px;margin:8px 0;padding:10px;}
.hub-post input[type=radio] {width:auto;margin:0;flex:none;}
#hubFeed .hub-dialog {box-sizing:border-box;width:min(480px,calc(100% - 24px));max-height:calc(100dvh - 32px);padding:0;overflow:auto;color:var(--connect-ink);background:var(--connect-paper);border:1px solid var(--connect-line);border-radius:18px;box-shadow:0 24px 72px #0005;}
.hub-dialog::backdrop {background:#091b22a8;}
.hub-dialog-header {display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid var(--connect-line);}
.hub-dialog-header button {min-width:42px;font-size:1.25rem;}
#hubFeed .hub-dialog-body {display:grid;gap:14px;padding:18px;}
.hub-dialog-body :is(input,select,textarea) {box-sizing:border-box;max-width:100%;}
#hubComposeStatus:empty {display:none;}
@media(max-width:540px) {
  #hubFeed .hub-dialog {margin:auto 0 0;width:100%;max-height:calc(100dvh - 24px);border-radius:18px 18px 0 0;padding-bottom:env(safe-area-inset-bottom,0px);}
  #hubFeed .hub-post-footer {align-items:flex-start;flex-direction:column;}
  #hubFeed .hub-post-header {gap:10px;}
}
`

export const hubFeedScript = String.raw`
const hubEl = id => document.getElementById(id);
const hubForm = hubEl('hubPostForm'), hubStatus = hubEl('hubFeedStatus');
const hubKind = hubEl('hubKind');
let hubLoad = 0;
function hubButton(label, action, secondary=false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  if (secondary) button.className = 'files-secondary';
  button.onclick = action;
  return button;
}
function hubHeading(text) {
  const heading = document.createElement('h4');
  heading.textContent = text;
  return heading;
}
function hubFields() {
  const kind = hubKind.value;
  hubEl('hubIntroPreview').hidden = true;
  hubEl('hubPreviewIntro').hidden = kind !== 'intro';
  hubEl('hubTitleField').hidden = kind === 'intro';
  hubEl('hubTitleField').querySelector('label').textContent = kind === 'poll' ? 'Question' : 'Who are you thanking?';
  hubEl('hubTitle').required = kind !== 'intro';
  hubEl('hubPollFields').hidden = kind !== 'poll';
  hubEl('hubOptions').required = hubEl('hubCloses').required = kind === 'poll';
  hubEl('hubBodyField').hidden = kind === 'poll';
  hubEl('hubBody').required = kind !== 'poll';
}
hubKind.onchange = hubFields;
const hubComposeDialog = hubEl('hubComposeDialog'), hubComposeStatus = hubEl('hubComposeStatus');
hubEl('hubCompose').onclick = () => {
  hubComposeStatus.textContent = '';
  hubFields();
  hubComposeDialog.showModal();
  hubKind.focus();
};
let hubIntroDeferred = false;
hubEl('hubIntroLater').onclick = () => {
  hubIntroDeferred = true;
  hubEl('hubIntroductionPrompt').hidden = true;
};
hubEl('hubWriteIntroduction').onclick = () => {
  hubKind.value = 'intro';
  hubEl('hubCompose').click();
  hubEl('hubBody').focus();
};
hubEl('hubPreviewIntro').onclick = () => {
  const input = hubEl('hubBody');
  if (!input.reportValidity() || !input.value.trim()) {input.focus();return;}
  const preview = hubEl('hubIntroPreview');
  const message = paragraph(input.value.trim()); message.className = 'hub-message';
  message.setAttribute('data-expanded','');
  preview.replaceChildren(hubIdentity(current,current.full_name,current.job_title),message);
  preview.hidden = false;
};
hubEl('hubBody').oninput = () => {hubEl('hubIntroPreview').hidden = true;};
hubEl('hubComposeClose').onclick = hubEl('hubComposeCancel').onclick = () => hubComposeDialog.close();
hubForm.onsubmit = async event => {
  event.preventDefault();
  const kind = hubKind.value, button = hubForm.querySelector('[type=submit]');
  const payload = {kind,audience:hubEl('hubAudience').value || null};
  if (kind !== 'intro') payload.title = hubEl('hubTitle').value;
  if (kind === 'poll') {
    payload.options = hubEl('hubOptions').value.split('\n').map(value => value.trim()).filter(Boolean);
    payload.closes = new Date(hubEl('hubCloses').value + 'Z').toISOString();
  } else payload.body = hubEl('hubBody').value;
  button.disabled = true;
  hubComposeStatus.textContent = '';
  try {
    await request('hub-feed',payload);
    hubForm.reset();
    hubComposeDialog.close();
    refreshHubFeed();
  } catch (error) { hubComposeStatus.textContent = error.message; }
  finally { button.disabled = false; }
};
async function hubAction(post, button, payload) {
  button.disabled = true;
  hubStatus.textContent = '';
  try { await request('hub-feed/' + post.id + '/action',payload); await loadHubFeed(); }
  catch (error) { hubStatus.textContent = error.message; }
  finally { button.disabled = false; }
}
function hubPoll(post, card) {
  if (post.closed) {
    post.options.forEach((option,index) => card.append(paragraph(option + ' · ' + (post.totals?.[index+1] || 0) + ' votes')));
    return;
  }
  const form = document.createElement('form');
  for (const [index,option] of post.options.entries()) {
    const label = document.createElement('label'), radio = document.createElement('input');
    radio.type = 'radio'; radio.name = 'choice'; radio.value = index+1;
    radio.checked = post.choice === index+1; radio.required = true;
    label.append(radio,document.createTextNode(option));
    form.append(label);
  }
  const button = document.createElement('button'), actions = document.createElement('div');
  actions.className = 'hub-actions';
  button.textContent = post.choice ? 'Update vote' : 'Submit vote';
  actions.append(button); form.append(actions);
  form.onsubmit = event => {
    event.preventDefault();
    void hubAction(post,button,{kind:'vote',choice:Number(new FormData(form).get('choice'))});
  };
  card.append(form);
}
function hubShoutout(post, card, actions) {
  const label = post.presentation === 'completion' ? (post.reacted ? '👏 Applauded' : '👏 Applaud')
    : post.presentation === 'welcome' ? (post.reacted ? 'Welcomed' : 'Welcome')
    : (post.reacted ? 'Reacted' : 'React');
  const react = hubButton(label + (post.reactions ? ' · ' + post.reactions : ''),
    () => hubAction(post,react,{kind:'react',active:!post.reacted}),true);
  react.setAttribute('aria-pressed',String(post.reacted));
  const discussion = document.createElement('details'), heading = document.createElement('summary');
  heading.textContent = 'Comments (' + post.comments.length + (post.comments.length===20?'+':'') + ')';
  discussion.open = post.id === hubOpenDiscussion;
  discussion.ontoggle = () => {
    if (discussion.open) hubOpenDiscussion = post.id;
    else if (hubOpenDiscussion === post.id) hubOpenDiscussion = undefined;
  };
  discussion.append(heading);
  for (const comment of post.comments) discussion.append(paragraph(comment.full_name + ' · ' + comment.body));
  const form = document.createElement('form'), input = document.createElement('textarea'), submit = document.createElement('button');
  input.required = true; input.maxLength = 1000; input.rows = 2;
  input.setAttribute('aria-label','Comment'); input.placeholder = 'Write a comment';
  submit.textContent = 'Post comment'; form.append(input,submit);
  form.onsubmit = event => { event.preventDefault(); void hubAction(post,submit,{kind:'comment',body:input.value}); };
  discussion.append(form); card.append(discussion); actions.append(react);
}
let hubOpenDiscussion;
function hubIdentity(post, title, subtitle) {
  const copy = document.createElement('div');
  copy.className = 'hub-post-copy';
  const heading = hubHeading(title);
  copy.append(heading);
  if (subtitle) {
    const role = paragraph(subtitle); role.className = 'hub-meta';
    copy.append(role);
  }
  const avatar = document.createElement('span');
  avatar.className = 'hub-avatar'; avatar.setAttribute('aria-hidden','true');
  avatar.textContent = post.presentation === 'completion' ? '✓' : post.full_name.trim().split(/\s+/u).filter(Boolean).slice(0,2).map(word => Array.from(word)[0]).join('').toLocaleUpperCase();
  const identity = document.createElement('div'); identity.className = 'hub-post-header';
  identity.append(avatar,copy);
  return identity;
}
function hubProfile(post) {
  const dialog = document.createElement('dialog');
  dialog.className = 'hub-dialog'; dialog.setAttribute('aria-labelledby','hub-profile-title');
  const header = document.createElement('header'); header.className = 'hub-dialog-header';
  const title = hubHeading('Staff introduction'); title.id = 'hub-profile-title';
  const close = hubButton('×',() => dialog.close(),true); close.setAttribute('aria-label','Close staff introduction');
  header.append(title,close);
  const body = document.createElement('div'); body.className = 'hub-dialog-body';
  body.append(hubIdentity(post,post.full_name,post.job_title));
  const message = paragraph(post.body); message.className = 'hub-message';
  body.append(message);
  if (post.can_message && post.author !== current.id) {
    const actions = document.createElement('div'); actions.className = 'hub-actions';
    actions.append(hubButton('Say hello',() => {dialog.close();showStaffMessages(post.author);}));
    body.append(actions);
  }
  dialog.append(header,body);
  dialog.addEventListener('close',() => dialog.remove(),{once:true});
  hubEl('hubFeed').append(dialog);
  dialog.showModal();
}
function hubCard(post) {
  const card = document.createElement('article'); card.className = 'hub-post';
  const footer = document.createElement('footer'); footer.className = 'hub-post-footer';
  const actions = document.createElement('div'); actions.className = 'hub-actions';
  const type = paragraph(post.presentation === 'completion' ? 'Task completed' : post.presentation === 'welcome' ? 'Staff welcome' : {poll:'Quick poll',shoutout:'Team shout-out',intro:'Staff introduction'}[post.kind]);
  type.className = 'hub-type';
  const intro = post.kind === 'intro';
  const identity = hubIdentity(post,intro ? post.full_name : post.title,
    intro || post.presentation === 'welcome' ? post.job_title : post.full_name);
  identity.querySelector('.hub-post-copy').prepend(type);
  card.append(identity);
  if (post.kind === 'poll') {
    const deadline = paragraph((post.closed?'Voting closed · ':'Voting closes · ') + staffDate.format(new Date(post.closes_at)));
    deadline.className = 'hub-meta';
    card.append(deadline);
    hubPoll(post,card);
  } else {
    const message = paragraph(post.body); message.className = 'hub-message';
    card.append(message);
    if (post.presentation === 'completion') {
      message.classList.add('hub-completion-task');
      card.append(paragraph('Thank you for seeing this through and keeping the work moving.'));
      const signature = paragraph('— Operations Manager'); signature.className = 'hub-meta';
      card.append(signature);
    }
    if (post.kind === 'shoutout') {
      message.setAttribute('data-expanded','');
      hubShoutout(post,card,actions);
    }
    if (intro) actions.append(hubButton('View introduction',() => hubProfile(post),true));
  }
  const audience = paragraph(post.audience || 'All NHIH staff'); audience.className = 'hub-meta';
  footer.append(audience);
  if (actions.childElementCount) footer.append(actions);
  card.append(footer);
  return card;
}
hubEl('hubRefresh').onclick = refreshHubFeed;
function refreshHubFeed() {
  hubStatus.textContent = '';
  void loadHubFeed().catch(error => { hubStatus.textContent = error.message; });
}
async function loadHubFeed() {
  const version = ++hubLoad;
  const data = await request('hub-feed');
  if (version !== hubLoad) return;
  hubEl('hubIntroductionPrompt').hidden = !data.introductionPending || hubIntroDeferred;
  const audience = hubEl('hubAudience'), selected = audience.value;
  setOptions(audience,[['','All NHIH staff'],...data.groups.map(group => [group.id,group.name])]);
  if (data.groups.some(group => group.id === selected)) audience.value = selected;
  hubEl('hubPosts').replaceChildren(...(data.posts.length ? data.posts.map(hubCard) : [paragraph('No posts yet. Share an update to start the conversation.')]));
}
`
