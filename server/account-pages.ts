export function accountPage(activate:boolean) {
return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>NHIH Staff Access</title><style>
*{box-sizing:border-box}body{margin:0;background:#f3f4f0;color:#203540;font:16px system-ui,sans-serif}main{max-width:460px;margin:8vh auto;padding:28px;background:white;border:1px solid #dce2df;border-radius:16px}header{border-bottom:1px solid #ddd;padding-bottom:20px}small{letter-spacing:1.5px;color:#536b65}h1{font:32px Georgia;margin:12px 0}label{display:block;margin:18px 0 6px;font-weight:600}input,button{width:100%;padding:13px;border:1px solid #bcc9c4;border-radius:8px;font:inherit}button{background:#164b42;color:white;margin-top:22px;cursor:pointer}button:disabled{opacity:.6}body.workspace main{max-width:1080px} .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}.tile{border:1px solid #dce2df;border-radius:12px;padding:18px;background:#f7f8f5}.tile h3{margin:0 0 10px}.tile p{font-size:14px}.tile button{margin-top:8px}#conversation{max-height:300px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}select,textarea{width:100%;font:inherit;padding:12px;border:1px solid #bcc9c4;border-radius:8px}p{line-height:1.5}a{color:#164b42}@media(max-width:500px){main{margin:20px 12px;padding:22px}}#chat{margin-top:24px;border:1px solid #dce2df;border-radius:14px;overflow:hidden;background:#eef3ef}#chat>h2{margin:0;padding:18px;background:#164b42;color:white}.chatlayout{display:grid;grid-template-columns:230px minmax(0,1fr)}.chatlist{padding:14px;background:white;border-right:1px solid #dce2df}.chatmain{padding:16px;min-width:0}.chatlist button{background:#edf3ef;color:#203540;text-align:left;margin:5px 0;font-size:14px}.chatlist button.selected{background:#164b42;color:white}.bubble{padding:10px 14px;background:white;border-radius:12px 12px 12px 3px;max-width:85%;width:fit-content;margin:8px 0}.bubble.mine{margin-left:auto;background:#d4e9db;border-radius:12px 12px 3px 12px}.bubble small{display:block;letter-spacing:0;font-size:11px;margin-top:5px}.composer{display:flex;gap:8px;align-items:center}.composer button,.emojirow button{width:auto;margin:0;padding:10px}.composer textarea{flex:1;min-width:0}.emojirow{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0}.emojirow button{background:white;color:#203540;border:1px solid #dce2df}#conversation{min-height:260px;max-height:420px}.chatlist input{font-size:14px}@media(max-width:650px){.chatlayout{grid-template-columns:1fr}.chatlist{border-right:0;border-bottom:1px solid #dce2df}.chatlist #people{max-height:150px;overflow:auto}}[hidden]{display:none!important}
body.workspace main{margin:24px auto;max-width:1120px}
.workspace-nav{display:flex;gap:8px;flex-wrap:wrap;margin:22px 0}
.workspace-nav button{width:auto;margin:0;background:#eef3ef;color:#164b42}
.workspace-nav button[aria-current="true"]{background:#164b42;color:white}
.tiles.workspace-panels{display:block}
.workspace-panels .tile{padding:24px;background:#f7f9f7}
.workspace-panels h2{margin:0 0 12px}
.workspace-panels dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:16px;margin:20px 0 0}
.workspace-panels dt{font-size:13px;color:#536b65}
.workspace-panels dd{margin:4px 0 0;font-weight:600;overflow-wrap:anywhere}
#inviteForm{max-width:560px}
#connect,#openInvite,#logout{width:auto}
@media(max-width:1150px){body.workspace main{margin:16px 12px}}
@media(max-width:500px){.workspace-nav{display:grid;grid-template-columns:1fr 1fr}.workspace-nav button{width:100%;padding:10px}.workspace-panels .tile{padding:16px}}
</style></head><body><main><header><small>MINISTRY OF HEALTH · SIERRA LEONE</small><h1>NHIH Staff Access</h1><p>National Health Information Hub</p></header><h2>${activate?'Activate your account':'Sign in'}</h2><p>${activate?'Choose your own username and a password of at least 12 characters.':'Use your individual staff credentials.'}</p><form id="form"><label for="username">Username</label><input id="username" autocomplete="username" required minlength="3" maxlength="100"><label for="password">Password</label><input id="password" type="password" autocomplete="${activate?'new-password':'current-password'}" required minlength="${activate?12:1}" maxlength="1024">${activate?'<label for="confirm">Confirm password</label><input id="confirm" type="password" autocomplete="new-password" required>':''}<button id="submit">${activate?'Activate account':'Sign in'}</button></form><p id="status" role="status" aria-live="polite"></p><section id="profile" hidden><h2 id="name"></h2><p id="role"></p><p id="groups"></p><p id="permissions"></p><nav class="workspace-nav" aria-label="Staff workspace"><button type="button" data-panel="personal" aria-current="true">My Workspace</button><button type="button" data-panel="teamPanel">Team Workspace</button><button type="button" data-panel="messagesPanel">Messages</button><button type="button" data-panel="admin" hidden>Hub Management</button></nav><div class="tiles workspace-panels"><article class="tile" id="personal"><h2>My Workspace</h2><dl><div><dt>Staff member</dt><dd id="personalName"></dd></div><div><dt>Designation</dt><dd id="personalTitle"></dd></div><div><dt>Functional groups</dt><dd id="personalGroups"></dd></div></dl></article><article class="tile" id="teamPanel" hidden><h2>Team Workspace</h2><p id="team"></p></article><article class="tile" id="admin" hidden><h2>Hub Management</h2><p>Staff onboarding and account administration.</p><button id="openInvite" type="button">Invite Staff</button><form id="inviteForm" hidden><label for="inviteMember">Staff member</label><select id="inviteMember" required></select><label for="inviteEmail">Email</label><input id="inviteEmail" type="email" maxlength="254" required><label for="inviteGroup">Functional group</label><input id="inviteGroup" maxlength="100" required><button id="createInvite">Generate invitation link</button><label for="inviteLink" id="inviteLinkLabel" hidden>Copy and share this link privately</label><input id="inviteLink" readonly hidden><p id="inviteStatus" role="status"></p></form></article><article class="tile" id="messagesPanel" hidden><h2>NHIH Connect</h2><p>Private conversations with active colleagues.</p><button id="connect">Open messages</button></article></div><section id="chat" hidden><h2>NHIH Connect</h2><div class="chatlayout"><aside class="chatlist"><h3>Chats</h3><input id="searchPeople" placeholder="Search colleagues" aria-label="Search colleagues"><select id="peer" hidden></select><div id="people"></div></aside><div class="chatmain"><h3 id="chatName">Select a colleague</h3><button id="refresh">Refresh conversation</button><div id="conversation" aria-live="polite"></div><div id="emojirow" class="emojirow" hidden></div><div class="composer"><button id="emoji" aria-label="Choose emoji">😊</button><textarea id="message" aria-label="Message" placeholder="Type a message…" maxlength="4000" rows="2"></textarea><button id="send">Send</button></div><p id="chatStatus" role="status"></p><small>Documents and stickers: planned</small></div></div></section><button id="logout">Sign out</button></section></main><script>
const activation=${activate};const token=location.hash.slice(1);history.replaceState(null,'',location.pathname);const form=document.getElementById('form'),status=document.getElementById('status'),submit=document.getElementById('submit'),profile=document.getElementById('profile');async function request(path,body){const r=await fetch('/api/account/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(r.status===500?'Service unavailable':data.error||'Request failed');return data}let current;function show(data){current=data;document.body.classList.add('workspace');document.getElementById('permissions').textContent='Access: '+data.roles.join(' · ');document.getElementById('team').textContent=data.groups.join(', ');document.querySelector('[data-panel=admin]').hidden=!data.roles.includes('super_admin');document.getElementById('personalName').textContent=data.full_name;document.getElementById('personalTitle').textContent=data.job_title;document.getElementById('personalGroups').textContent=data.groups.join(', ')||'No group assigned';document.getElementById('team').textContent=data.groups.length?'Your functional groups: '+data.groups.join(', '):'No team assigned.';form.hidden=true;profile.hidden=false;document.getElementById('name').textContent=data.full_name;document.getElementById('role').textContent=data.job_title;document.getElementById('groups').textContent=data.groups.join(', ');status.textContent='Signed in successfully.'}if(activation&&!/^[A-Za-z0-9_-]{43}$/.test(token)){submit.disabled=true;status.textContent='Open a valid invitation link.'}if(!activation)request('me').then(show).catch(()=>{});form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{const username=document.getElementById('username').value.trim(),password=document.getElementById('password').value;if(activation){if(password!==document.getElementById('confirm').value)throw Error('Passwords do not match');await request('activate',{token,username,password});form.reset();form.hidden=true;status.textContent='Account activated. ';const a=document.createElement('a');a.href='/api/account/sign-in';a.textContent='Continue to sign in';status.append(a)}else{show(await request('login',{username,password}));form.reset()}}catch(e){status.textContent=e.message}finally{submit.disabled=false}};document.getElementById('logout').onclick=async()=>{try{await request('logout',{});location.reload()}catch(e){status.textContent=e.message}};

const workspaceButtons = [...document.querySelectorAll('.workspace-nav button')];
for (const button of workspaceButtons) {
  button.onclick = () => {
    for (const item of workspaceButtons) {
      const selected = item === button;
      document.getElementById(item.dataset.panel).hidden = !selected;
      item.setAttribute('aria-current', String(selected));
    }
    if (button.dataset.panel !== 'messagesPanel') document.getElementById('chat').hidden = true;
    if (button.dataset.panel !== 'admin') {
      document.getElementById('inviteLink').value = '';
      document.getElementById('inviteLink').hidden = true;
      document.getElementById('inviteLinkLabel').hidden = true;
    }
  };
}
const inviteForm = document.getElementById('inviteForm');
const inviteMember = document.getElementById('inviteMember');
const inviteStatus = document.getElementById('inviteStatus');
const inviteLink = document.getElementById('inviteLink');
const inviteLinkLabel = document.getElementById('inviteLinkLabel');
const createInvite = document.getElementById('createInvite');
document.getElementById('openInvite').onclick = async () => {
  inviteForm.hidden = false;
  createInvite.disabled = true;
  inviteStatus.textContent = 'Loading staff profiles…';
  try {
    const staff = await request('invitations');
    inviteMember.replaceChildren();
    for (const person of staff) {
      const option = document.createElement('option');
      option.value = person.member_id;
      option.textContent = person.full_name + ' · ' + person.job_title;
      inviteMember.append(option);
    }
    inviteStatus.textContent = staff.length ? '' : 'All active staff already have accounts.';
    createInvite.disabled = !staff.length;
  } catch (error) {
    inviteStatus.textContent = error.message;
  }
};
inviteForm.onsubmit = async event => {
  event.preventDefault();
  createInvite.disabled = true;
  inviteLink.hidden = inviteLinkLabel.hidden = true;
  inviteLink.value = '';
  inviteStatus.textContent = '';
  try {
    const result = await request('invitations', {
      memberId: inviteMember.value,
      email: document.getElementById('inviteEmail').value.trim(),
      group: document.getElementById('inviteGroup').value.trim()
    });
    inviteLink.value = new URL(result.path, location.origin).href;
    inviteLink.hidden = inviteLinkLabel.hidden = false;
    inviteLink.select();
    inviteStatus.textContent = 'Link expires ' + new Date(result.expiresAt).toLocaleString() + '.';
  } catch (error) {
    inviteStatus.textContent = error.message;
  } finally {
    createInvite.disabled = false;
  }
};

const peer=document.getElementById('peer'),chatStatus=document.getElementById('chatStatus');async function chatRequest(path,body){const r=await fetch('/api/connect/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)throw Error('Messaging request failed');return r.json()}async function loadConversation(){const id=peer.value;if(!id)return;const rows=await chatRequest('messages/'+id);if(peer.value!==id)return;const box=document.getElementById('conversation');const oldScroll=box.scrollTop;box.replaceChildren();for(const m of rows.slice().reverse()){const p=document.createElement('p');p.className='bubble'+(m.sender_id===current.id?' mine':'');p.textContent=m.body;const stamp=document.createElement('small');stamp.textContent=new Date(m.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+(m.sender_id===current.id?(m.read_at?' · Read':' · Sent'):'');p.append(stamp);box.append(p)}if(rows.some(m=>m.recipient_id===current.id&&!m.read_at)){await chatRequest('read/'+id,{through:rows[0].id});if(peer.value===id){peopleList=peopleList.map(p=>p.id===id?{...p,unread:0}:p);renderPeople()}}box.scrollTop=oldScroll;if(box.dataset.latest!==String(rows[0]?.id??'')){box.scrollTop=box.scrollHeight;box.dataset.latest=String(rows[0]?.id??'')}}async function safe(fn){try{chatStatus.textContent='';await fn()}catch(e){chatStatus.textContent=e.message}}document.getElementById('connect').onclick=()=>safe(async()=>{document.getElementById('chat').hidden=false;const list=await chatRequest('directory');peer.replaceChildren();for(const person of list){const o=document.createElement('option');o.value=person.id;o.textContent=person.full_name+' · '+person.job_title;peer.append(o)}peopleList=list;renderPeople();if(!list.length)chatStatus.textContent='No other active staff accounts yet.';else {document.getElementById('chatName').textContent=peer.selectedOptions[0].textContent;await loadConversation()}});peer.onchange=()=>safe(loadConversation);document.getElementById('refresh').onclick=()=>safe(loadConversation);document.getElementById('send').onclick=()=>safe(async()=>{const button=document.getElementById('send'),input=document.getElementById('message');if(!peer.value||!input.value.trim())return;button.disabled=true;try{await chatRequest('messages/'+peer.value,{body:input.value.trim()});input.value='';await loadConversation()}finally{button.disabled=false}});
let peopleList=[];function renderPeople(){const box=document.getElementById('people');box.replaceChildren();const q=document.getElementById('searchPeople').value.toLowerCase();for(const person of peopleList.filter(p=>(p.full_name+' '+p.job_title).toLowerCase().includes(q))){const b=document.createElement('button');b.textContent=person.full_name+(person.unread?' · '+person.unread+' unread':'');b.className=peer.value===person.id?'selected':'';b.onclick=()=>safe(async()=>{peer.value=person.id;document.getElementById('chatName').textContent=person.full_name+' · '+person.job_title;renderPeople();await loadConversation()});box.append(b)}}document.getElementById('searchPeople').oninput=renderPeople;const emojirow=document.getElementById('emojirow');for(const emoji of ['😀','😂','😊','❤️','👍','👏','🙌','🔥','🎉','🙏','💯','✅','👀','💪','🤝','🚀']){const b=document.createElement('button');b.textContent=emoji;b.onclick=()=>{const input=document.getElementById('message');const start=input.selectionStart,end=input.selectionEnd;if(input.value.length-(end-start)+emoji.length<=4000){input.setRangeText(emoji,start,end,'end');input.focus()}};emojirow.append(b)}document.getElementById('emoji').onclick=()=>{emojirow.hidden=!emojirow.hidden;emojirow.style.display=emojirow.hidden?'none':'flex'};emojirow.style.display='none';
let polling=false;setInterval(async()=>{if(polling||!current||document.hidden||document.getElementById('chat').hidden)return;polling=true;try{const list=await chatRequest('directory');const selected=peer.value;peopleList=list;peer.replaceChildren();for(const person of list){const o=document.createElement('option');o.value=person.id;o.textContent=person.full_name+' · '+person.job_title;peer.append(o)}peer.value=list.some(p=>p.id===selected)?selected:'';renderPeople();if(peer.value)await loadConversation();else{document.getElementById('chatName').textContent='Select a colleague';document.getElementById('conversation').replaceChildren()}}catch(e){chatStatus.textContent='Automatic update unavailable. Use Refresh conversation.'}finally{polling=false}},3000);
</script></body></html>`
}
