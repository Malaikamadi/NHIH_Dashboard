import { staffIcon } from './staff-home-ui'

export const messagesMarkup = `
<article class="tile" id="messagesPanel" hidden>
  <div class="connect-feature-hero"><span class="feature-icon">${staffIcon('messages')}</span><div><h2>Messages</h2><p>Private conversations with your colleagues.</p></div><dl><div><dd id="chatContactsCount">—</dd><dt>Contacts</dt></div><div><dd id="chatActiveCount">—</dd><dt>Active chats</dt></div><div><dd id="chatUnreadCount">—</dd><dt>Unread</dt></div></dl></div>
  <section id="chat" hidden>
    <div class="chatlayout">
      <aside class="chatlist">
        <div class="chat-panel-heading"><h3>Conversations</h3><button type="button" id="newStaffMessage">New message</button></div>
        <input id="searchPeople" type="search" placeholder="Search conversations" aria-label="Search conversations">
        <div class="feature-tabs" aria-label="Message filters"><button type="button" id="chatAll" aria-pressed="true">All</button><button type="button" id="chatUnread" aria-pressed="false">Unread</button></div>
        <div id="people"></div>
      </aside>
      <div class="chatmain">
        <div class="chat-panel-heading"><div class="chat-person"><span class="chat-avatar" id="chatAvatar" aria-hidden="true"></span><div><h3 id="chatName">Select a colleague</h3><span id="chatRole"></span></div></div>
          <button type="button" id="chatDetailsToggle" aria-controls="chatDetails" aria-expanded="false" disabled>Details</button>
        </div>
        <div id="conversation" aria-live="polite"></div>
        <div id="emojirow" class="emojirow" hidden></div>
        <form class="composer" id="staffMessageForm">
          <textarea id="message" aria-label="Message" placeholder="Type a message…" maxlength="4000" rows="2" required></textarea>
          <button type="button" id="emoji" aria-label="Choose emoji">☺</button><button id="send">Send</button>
        </form>
        <p id="chatStatus" role="status"></p>
      </div>
      <aside class="chat-details" id="chatDetails" hidden>
        <div class="chat-panel-heading"><h3>Conversation details</h3><button type="button" id="closeChatDetails">Close</button></div>
        <div class="chat-person"><span id="chatDetailAvatar" class="chat-avatar" aria-hidden="true"></span><div><strong id="chatDetailName"></strong><p id="chatDetailRole"></p></div></div>
        <details open><summary>Shared files</summary><div id="chatSharedFiles"></div></details>
        <details><summary>Members</summary><ul id="chatMembers"></ul></details>
      </aside>
    </div>
  </section>
</article>
`

export const messagesScript = String.raw`
const chatEl=id=>document.getElementById(id);
const chatStatus=chatEl('chatStatus');
let peopleList=[], selectedPeer='', chatFilter='all', chatPolling=false, chatSelection=0;
let chatSignature='', renderedPeopleSignature='';
const chatDrafts=new Map();
const chatTime=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Africa/Freetown'});
const chatDay=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeZone:'Africa/Freetown'});

async function chatRequest(path,body) {
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),10000);
  try {
    const r=await fetch('/api/connect/'+path,{
      method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},cache:'no-store',
      signal:controller.signal,body:body===undefined?undefined:JSON.stringify(body)
    });
    const data=await r.json();
    if(!r.ok)throw Object.assign(Error(data.error||'Messaging request failed'),{status:r.status});
    return data;
  } catch(error){
    if(error.name==='AbortError')throw Error('The request timed out. Check the conversation before retrying.');
    throw error;
  } finally {clearTimeout(timeout);}
}
function chatInitials(name) {
  return name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join('').toUpperCase();
}
function renderPeople() {
  const search=chatEl('searchPeople').value.trim().toLowerCase();
  const active=peopleList.filter(person=>person.last_message_at);
  const unread=peopleList.filter(person=>person.unread>0);
  chatEl('chatContactsCount').textContent=peopleList.length;
  chatEl('chatActiveCount').textContent=active.length;
  chatEl('chatUnreadCount').textContent=unread.reduce((sum,person)=>sum+person.unread,0);
  chatEl('chatAll').textContent='All ('+active.length+')';
  chatEl('chatUnread').textContent='Unread ('+unread.length+')';
  const visible=(chatFilter==='unread'?unread:chatFilter==='contacts'||search?peopleList:active)
    .filter(person=>(person.full_name+' '+person.job_title).toLowerCase().includes(search));
  const signature=JSON.stringify([visible,selectedPeer,chatFilter,search]);
  if(signature===renderedPeopleSignature)return;
  renderedPeopleSignature=signature;
  const list=chatEl('people');
  list.replaceChildren();
  for(const person of visible) {
    const button=document.createElement('button');
    button.type='button';
    button.className='chat-contact'+(selectedPeer===person.id?' selected':'');
    button.setAttribute('aria-pressed',String(selectedPeer===person.id));
    const avatar=document.createElement('span');
    avatar.className='chat-avatar';avatar.textContent=chatInitials(person.full_name);avatar.setAttribute('aria-hidden','true');
    const labels=document.createElement('span');
    const name=document.createElement('strong');name.textContent=person.full_name;
    const excerpt=document.createElement('small');excerpt.textContent=person.excerpt||person.job_title;
    labels.append(name,excerpt);
    const meta=document.createElement('span');meta.className='chat-contact-meta';
    if(person.last_message_at){const time=document.createElement('small');time.textContent=chatTime.format(new Date(person.last_message_at));meta.append(time);}
    if(person.unread){const badge=document.createElement('span');badge.className='staff-badge';badge.textContent=person.unread;badge.setAttribute('aria-label',person.unread+' unread');meta.append(badge);}
    button.append(avatar,labels,meta);
    button.onclick=()=>void selectConversation(person);
    list.append(button);
  }
  if(!visible.length)list.append(paragraph(search?'No matching colleagues.':chatFilter==='unread'?'No unread conversations.':'No conversations yet. Use New message to find a colleague.'));
}
function setChatFilter(filter) {
  chatFilter=filter;
  chatEl('chatAll').setAttribute('aria-pressed',String(filter==='all'));
  chatEl('chatUnread').setAttribute('aria-pressed',String(filter==='unread'));
  renderPeople();
}
chatEl('chatAll').onclick=()=>setChatFilter('all');
chatEl('chatUnread').onclick=()=>setChatFilter('unread');
chatEl('newStaffMessage').onclick=()=>{
  chatEl('searchPeople').placeholder='Search staff';
  setChatFilter('contacts');
  chatEl('searchPeople').focus();
};
chatEl('searchPeople').oninput=renderPeople;

async function loadConversation() {
  const peer=selectedPeer;
  if(!peer)return;
  const rows=await chatRequest('messages/'+peer);
  if(peer!==selectedPeer||chatEl('chat').hidden)return;
  const box=chatEl('conversation');
  const signature=JSON.stringify(rows);
  if(signature!==chatSignature){
    const wasNearBottom=box.scrollHeight-box.scrollTop-box.clientHeight<70;
    const last=box.dataset.latest;
    chatSignature=signature;
    box.replaceChildren();
    if(!rows.length)box.append(paragraph('No messages yet.'));
    let previousDay='';
    for(const message of rows.slice().reverse()){
      const day=chatDay.format(new Date(message.created_at));
      if(day!==previousDay){
        const divider=paragraph(day);divider.className='chat-day';box.append(divider);previousDay=day;
      }
      const mine=message.sender_id===current.id;
      const bubble=document.createElement('p');
      bubble.className='bubble'+(mine?' mine':'');
      bubble.textContent=message.body;
      const stamp=document.createElement('small');
      stamp.textContent=chatTime.format(new Date(message.created_at))+(mine?(message.read_at?' · Read':' · Sent'):'');
      bubble.append(stamp);box.append(bubble);
    }
    box.dataset.latest=String(rows[0]?.id??'');
    if(wasNearBottom||!last)box.scrollTop=box.scrollHeight;
  }
  if(rows.some(message=>message.recipient_id===current.id&&!message.read_at)){
    await chatRequest('read/'+peer,{through:rows[0].id});
    if(peer===selectedPeer){
      peopleList=peopleList.map(person=>person.id===peer?{...person,unread:0}:person);
      renderPeople();void refreshMessageSummary().catch(()=>{});
    }
  }
}
async function refreshSharedChatFiles(peer) {
  const list=chatEl('chatSharedFiles');
  list.replaceChildren(paragraph('Loading shared files…'));
  try{
    const files=await chatRequest('shared-files/'+peer);
    if(peer!==selectedPeer)return;
    list.replaceChildren(...files.map(file=>{
      const link=document.createElement('a');
      link.href='/api/account/personal-files/'+encodeURIComponent(file.id)+'/download';
      link.textContent=file.name;
      return link;
    }));
    if(!files.length)list.append(paragraph('No files shared in this conversation.'));
  }catch(error){if(peer===selectedPeer)list.replaceChildren(paragraph(error.message));}
}
function toggleChatDetails(open){
  chatEl('chatDetails').hidden=!open;
  chatEl('chatDetailsToggle').setAttribute('aria-expanded',String(open));
  if(open&&selectedPeer)void refreshSharedChatFiles(selectedPeer);
}
chatEl('chatDetailsToggle').onclick=()=>toggleChatDetails(chatEl('chatDetails').hidden);
chatEl('closeChatDetails').onclick=()=>toggleChatDetails(false);
async function selectConversation(person){
  if(selectedPeer!==person.id){
    if(selectedPeer)chatDrafts.set(selectedPeer,chatEl('message').value);
    chatEl('message').value=chatDrafts.get(person.id)||'';
  }
  selectedPeer=person.id;
  chatSignature='';
  chatEl('conversation').dataset.latest='';
  chatEl('conversation').replaceChildren();
  chatEl('chatName').textContent=chatEl('chatDetailName').textContent=person.full_name;
  chatEl('chatRole').textContent=chatEl('chatDetailRole').textContent=person.job_title;
  chatEl('chatAvatar').textContent=chatEl('chatDetailAvatar').textContent=chatInitials(person.full_name);
  chatEl('chatMembers').replaceChildren(...[current.full_name,person.full_name].map(name=>{
    const item=document.createElement('li');item.textContent=name;return item;
  }));
  chatEl('chatDetailsToggle').disabled=false;
  chatEl('staffMessageForm').hidden=false;
  chatStatus.textContent='';
  renderPeople();
  if(!chatEl('chatDetails').hidden)void refreshSharedChatFiles(person.id);
  try{await loadConversation();}catch(error){if(selectedPeer===person.id)chatStatus.textContent=error.message;}
}
async function refreshChatDirectory() {
  const list=await chatRequest('directory');
  if(chatEl('chat').hidden)return;
  peopleList=list.slice().sort((a,b)=>(b.last_message_at||'').localeCompare(a.last_message_at||''));
  renderPeople();
}
async function openConversations(account) {
  const generation=++chatSelection;
  chatEl('chat').hidden=false;
  chatEl('staffMessageForm').hidden=!selectedPeer;
  try{
    await refreshChatDirectory();
    if(generation!==chatSelection||chatEl('chat').hidden)return;
    const match=peopleList.find(person=>person.id===(account||selectedPeer))||peopleList.find(person=>person.last_message_at);
    if(match)await selectConversation(match);
  }catch(error){chatStatus.textContent=error.message;}
}
chatEl('staffMessageForm').onsubmit=async event=>{
  event.preventDefault();
  const peer=selectedPeer,input=chatEl('message'),body=input.value.trim();
  if(!peer||!body)return;
  event.submitter.disabled=true;
  try{
    await chatRequest('messages/'+peer,{body});
    if(selectedPeer===peer&&input.value.trim()===body)input.value='';
    if(chatDrafts.get(peer)?.trim()===body)chatDrafts.delete(peer);
    await Promise.all([refreshChatDirectory(),loadConversation()]);
  }catch(error){chatStatus.textContent=error.message;}
  finally{event.submitter.disabled=false;}
};
for(const emoji of ['😀','😂','😊','❤️','👍','👏','🙌','✅']){
  const button=document.createElement('button');
  button.type='button';button.textContent=emoji;
  button.onclick=()=>{
    const input=chatEl('message');
    if(input.value.length-(input.selectionEnd-input.selectionStart)+emoji.length<=4000)
      input.setRangeText(emoji,input.selectionStart,input.selectionEnd,'end');
    input.focus();
  };
  chatEl('emojirow').append(button);
}
chatEl('emoji').onclick=()=>{chatEl('emojirow').hidden=!chatEl('emojirow').hidden;};
setInterval(async()=>{
  if(chatPolling||!current||document.hidden||chatEl('chat').hidden)return;
  chatPolling=true;
  try{await Promise.all([refreshChatDirectory(),loadConversation()]);}
  catch(error){chatStatus.textContent=error.message;}
  finally{chatPolling=false;}
},3000);
`
