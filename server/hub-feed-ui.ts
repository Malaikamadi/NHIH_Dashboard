export const hubFeedMarkup = `
<section class="staff-feed" id="hubFeed">
  <div class="files-toolbar"><h3>What’s happening at the Hub</h3><div class="files-controls"><button type="button" id="hubRefresh" class="files-secondary">Refresh</button><button type="button" id="hubCompose" aria-expanded="false" aria-controls="hubPostForm">Share an update</button></div></div>
  <form id="hubPostForm" hidden>
    <label for="hubKind">Post type</label><select id="hubKind"><option value="poll">Quick poll</option><option value="shoutout">Team shout-out</option><option value="intro">Staff introduction</option></select>
    <label for="hubAudience">Audience</label><select id="hubAudience"><option value="">All NHIH staff</option></select>
    <div id="hubTitleField"><label for="hubTitle">Question</label><input id="hubTitle" maxlength="150"></div>
    <div id="hubPollFields">
      <label for="hubOptions">Choices (one per line, 2–6)</label><textarea id="hubOptions" maxlength="605" rows="3"></textarea>
      <label for="hubCloses">Voting closes (Freetown time)</label><input id="hubCloses" type="datetime-local">
    </div>
    <div id="hubBodyField" hidden><label for="hubBody">Message</label><textarea id="hubBody" maxlength="1000" rows="3"></textarea></div>
    <button>Publish post</button>
  </form>
  <p id="hubFeedStatus" role="status"></p>
  <div id="hubPosts" class="hub-posts"></div>
</section>
`

export const hubFeedStyles = `
#hubFeed {margin-bottom:16px;}
#hubFeed .files-toolbar h3 {font-size:clamp(1.2rem,2vw,1.6rem);}
.hub-posts {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,285px),1fr));gap:14px;align-items:start;}
.hub-posts article {background:var(--connect-paper);border:1px solid var(--connect-line);border-radius:12px;padding:16px;min-width:0;}
.hub-posts article :is(h4,p) {margin:0 0 10px;white-space:pre-wrap;overflow-wrap:anywhere;}
.hub-posts .hub-meta {font-size:.88rem;color:var(--connect-muted);}
.hub-posts label {display:flex;align-items:center;gap:9px;border:1px solid var(--connect-line);border-radius:8px;margin:8px 0;padding:9px;}
.hub-posts input[type=radio] {width:auto;margin:0;}
#hubFeed .hub-actions {display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:10px;}
#hubFeed button {width:auto;}
#hubFeed .hub-actions button {margin:0;}
#hubFeed form {padding-bottom:10px;}
#hubFeed dialog {width:min(420px,90vw);padding:22px;border:1px solid var(--connect-line);border-radius:12px;}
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
  hubEl('hubTitleField').hidden = kind === 'intro';
  hubEl('hubTitleField').querySelector('label').textContent = kind === 'poll' ? 'Question' : 'Who are you thanking?';
  hubEl('hubTitle').required = kind !== 'intro';
  hubEl('hubPollFields').hidden = kind !== 'poll';
  hubEl('hubOptions').required = hubEl('hubCloses').required = kind === 'poll';
  hubEl('hubBodyField').hidden = kind === 'poll';
  hubEl('hubBody').required = kind !== 'poll';
}
hubKind.onchange = hubFields;
hubEl('hubCompose').onclick = () => {
  hubForm.hidden = !hubForm.hidden;
  hubEl('hubCompose').setAttribute('aria-expanded',String(!hubForm.hidden));
  if (!hubForm.hidden) { hubFields(); hubKind.focus(); }
};
hubForm.onsubmit = async event => {
  event.preventDefault();
  const kind = hubKind.value, button = hubForm.querySelector('button');
  const payload = {kind,audience:hubEl('hubAudience').value || null};
  if (kind !== 'intro') payload.title = hubEl('hubTitle').value;
  if (kind === 'poll') {
    payload.options = hubEl('hubOptions').value.split('\n').map(value => value.trim()).filter(Boolean);
    payload.closes = new Date(hubEl('hubCloses').value + 'Z').toISOString();
  } else payload.body = hubEl('hubBody').value;
  button.disabled = true;
  hubStatus.textContent = '';
  try {
    await request('hub-feed',payload);
    hubForm.reset();
    hubEl('hubCompose').click();
    await loadHubFeed();
    hubStatus.textContent = 'Update published.';
  } catch (error) { hubStatus.textContent = error.message; }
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
  const react = hubButton((post.reacted ? 'Reacted' : 'React') + ' · ' + post.reactions,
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
function hubProfile(post) {
  const dialog = document.createElement('dialog');
  const title = hubHeading(post.full_name);
  title.id = 'hub-profile-title';
  dialog.setAttribute('aria-labelledby',title.id);
  dialog.append(title,paragraph(post.job_title),hubButton('Close',() => dialog.close()));
  dialog.addEventListener('close',() => dialog.remove(),{once:true});
  hubEl('hubFeed').append(dialog);
  dialog.showModal();
}
function hubCard(post) {
  const card = document.createElement('article'), actions = document.createElement('div');
  const type = {poll:'Quick poll',shoutout:'Team shout-out',intro:'Staff introduction'}[post.kind];
  const meta = paragraph(type + ' · ' + (post.audience || 'All NHIH staff') + ' · ' + post.full_name);
  meta.className = 'hub-meta'; actions.className = 'hub-actions';
  card.append(meta,hubHeading(post.title));
  if (post.kind === 'poll') {
    card.append(paragraph((post.closed?'Voting closed · ':'Voting closes · ') + staffDate.format(new Date(post.closes_at))));
    hubPoll(post,card);
  } else {
    if (post.kind === 'intro') card.append(paragraph(post.job_title));
    card.append(paragraph(post.body));
    if (post.kind === 'shoutout') hubShoutout(post,card,actions);
    if (post.kind === 'intro') {
      if (post.can_message && post.author !== current.id) actions.append(hubButton('Say hello',() => showStaffMessages(post.author)));
      actions.append(hubButton('View profile',() => hubProfile(post),true));
    }
    card.append(actions);
  }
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
  const audience = hubEl('hubAudience'), selected = audience.value;
  setOptions(audience,[['','All NHIH staff'],...data.groups.map(group => [group.id,group.name])]);
  if (data.groups.some(group => group.id === selected)) audience.value = selected;
  hubEl('hubPosts').replaceChildren(...(data.posts.length ? data.posts.map(hubCard) : [paragraph('No posts yet. Share an update to start the conversation.')]));
}
`
