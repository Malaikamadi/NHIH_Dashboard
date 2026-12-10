import { staffIcon } from './staff-home-ui'

export const messagesMarkup = `
<article class="tile" id="messagesPanel" hidden>
  <div class="connect-feature-hero"><span class="feature-icon">${staffIcon('messages')}</span><div><h2>Messages</h2><p>Private conversations with your colleagues.</p></div><dl><div><dd id="chatContactsCount">—</dd><dt>Contacts</dt></div><div><dd id="chatActiveCount">—</dd><dt>Active chats</dt></div><div><dd id="chatUnreadCount">—</dd><dt>Unread</dt></div></dl></div>
  <section id="chat" data-phone-view="list" hidden>
    <div class="chatlayout">
      <aside class="chatlist">
        <div class="chat-panel-heading"><h3>Conversations</h3><button type="button" id="newStaffMessage">New message</button></div>
        <input id="searchPeople" type="search" placeholder="Search conversations" aria-label="Search conversations">
        <div class="feature-tabs" aria-label="Message filters"><button type="button" id="chatAll" aria-pressed="true">All</button><button type="button" id="chatUnread" aria-pressed="false">Unread</button></div>
        <p id="chatListStatus" role="status"></p>
        <div id="people"></div>
      </aside>
      <div class="chatmain">
        <div class="chat-panel-heading"><button type="button" id="chatBack" aria-label="Back to conversations" title="Back to conversations">‹</button><div class="chat-person"><span class="chat-avatar" id="chatAvatar" aria-hidden="true"></span><div><h3 id="chatName">Select a colleague</h3><span id="chatRole"></span></div></div>
          <div class="chat-header-actions">
            <button type="button" id="directCallStart" aria-label="Start voice call" title="Start voice call" hidden disabled>${staffIcon('phone')}</button>
            <button type="button" id="chatDetailsToggle" aria-label="Conversation details" title="Conversation details" aria-controls="chatDetails" aria-expanded="false" disabled>${staffIcon('more')}</button>
          </div>
        </div>
        <div id="messageSelection" class="message-selection" hidden>
          <strong id="messageSelectedCount"></strong><button type="button" id="copySelectedMessages">Copy</button>
          <button type="button" id="forwardSelectedMessages">Forward</button><button type="button" id="deleteSelectedMessages">Delete for me</button>
          <button type="button" id="cancelMessageSelection">Cancel</button>
        </div>
        <p id="chatLoadStatus" role="status"></p>
        <div id="conversation" aria-live="polite"></div>
        <div class="reply-preview" id="messageReplyPreview" hidden><span id="messageReplyText"></span><button type="button" id="cancelMessageReply">Cancel reply</button></div>
        <div id="chatAttachmentDraft" class="chat-attachment-draft" aria-label="Attachments to send" hidden></div>
        <div class="chat-compose-area">
          <div id="chatAttachMenu" class="chat-compose-popover" aria-label="Attachment options" hidden>
            <button type="button" id="chatPickMedia"><span aria-hidden="true">▧</span>Photos, video &amp; GIFs</button>
            <button type="button" id="chatPickDocument"><span aria-hidden="true">▤</span>Documents</button>
            <button type="button" id="chatPickAudio"><span aria-hidden="true">♫</span>Audio files</button>
          </div>
          <div id="chatExpressionPicker" class="chat-compose-popover" aria-label="Emoji and stickers" hidden>
            <div class="chat-expression-tabs"><button type="button" id="chatEmojiTab" aria-pressed="false">Emoji</button><button type="button" id="chatStickerTab" aria-pressed="true">NHIH stickers</button></div>
            <div id="emojirow" class="emojirow" hidden></div>
            <label id="chatStickerSearchLabel"><span>Search stickers</span><input type="search" id="chatStickerSearch" placeholder="Try “Well done”"></label>
            <div id="chatStickerGrid"></div>
            <button type="button" id="chatCreateSticker">Make a sticker from a photo</button>
            <input type="file" id="chatStickerPhoto" accept="image/png,image/jpeg,image/webp" hidden>
          </div>
          <div id="chatVoiceControls" class="chat-voice-controls" hidden><span id="chatVoiceState" role="status"></span><button type="button" id="chatVoiceCancel">Cancel</button><button type="button" id="chatVoiceKeep">Stop &amp; preview</button></div>
          <form class="composer" id="staffMessageForm">
            <input type="file" id="chatAttachmentPicker" multiple hidden>
            <button type="button" id="chatAttach" aria-label="Attach files" aria-expanded="false" title="Attach files">+</button>
            <textarea id="message" aria-label="Message" placeholder="Type a message…" maxlength="4000" rows="2"></textarea>
            <button type="button" id="emoji" aria-label="Emoji and stickers" aria-expanded="false" title="Emoji and stickers">☺</button>
            <button type="button" id="chatVoice" aria-label="Record a voice note" title="Record a voice note"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3"/></svg></button>
            <button id="send" aria-label="Send"><span class="chat-send-text">Send</span><span class="chat-send-arrow" aria-hidden="true">➤</span></button>
          </form>
        </div>
        <div id="chatDesktopCalls"><details id="directCallHistory" hidden><summary>Recent calls</summary><div id="directCallHistoryList"></div></details></div>
        <p id="chatStatus" role="status"></p>
      </div>
      <aside class="chat-details" id="chatDetails" hidden>
        <div class="chat-panel-heading"><h3>Conversation details</h3><button type="button" id="closeChatDetails">Close</button></div>
        <div class="chat-person"><span id="chatDetailAvatar" class="chat-avatar" aria-hidden="true"></span><div><strong id="chatDetailName"></strong><p id="chatDetailRole"></p></div></div>
        <details open><summary>Shared files</summary><div id="chatSharedFiles"></div></details>
        <details><summary>Members</summary><ul id="chatMembers"></ul></details><div id="chatPhoneCalls"></div>
      </aside>
    </div>
  </section>
  <dialog id="chatMediaDialog" aria-labelledby="chatMediaTitle">
    <div class="chat-media-heading"><h3 id="chatMediaTitle"></h3><button type="button" id="chatMediaClose">Close</button></div>
    <div id="chatMediaContent"></div>
  </dialog>
  <dialog id="forwardMessageDialog" aria-labelledby="forwardMessageTitle"><form id="forwardMessageForm">
    <h3 id="forwardMessageTitle">Forward messages</h3><label for="forwardRecipient">Send to</label><select id="forwardRecipient" required></select>
    <p id="forwardMessageStatus" role="status"></p><div class="files-controls"><button type="button" id="cancelForwardMessage">Cancel</button><button>Forward</button></div>
  </form></dialog>
</article>
`

export const messagesScript = String.raw`
const chatEl=id=>document.getElementById(id);
const chatStatus=chatEl('chatStatus');
const chatPhone=matchMedia('(max-width:760px)');
const phoneView=()=>chatEl('chat').dataset.phoneView;
function showChatPhoneView(view){
  chatEl('chat').dataset.phoneView=view;
}
function placeChatCallHistory(){
  chatEl(chatPhone.matches?'chatPhoneCalls':'chatDesktopCalls').append(chatEl('directCallHistory'));
}
chatPhone.addEventListener('change',placeChatCallHistory);
placeChatCallHistory();
let peopleList=[], selectedPeer='', chatFilter='all', chatPolling=false, chatSelection=0;
let currentMessages=[], replyMessage, selectingMessages=false, selectedMessages=new Set(), forwardIds=[];
let chatSignature='', renderedPeopleSignature='';
const chatDrafts=new Map(), chatAttachmentDrafts=new Map();
const chatStickers=[
  ['well-done','Well done','✦','mint'],['noted','Noted','✓','blue'],['on-it','On it','↗','gold'],
  ['thank-you','Thank you','♥','rose'],['team-nhih','Team NHIH','✚','mint'],['good-morning','Good morning','☀','gold'],
  ['data-ready','Data ready','▥','blue'],['hub-live','Hub live','●','rose'],
];
const stickerPrefix='[NHIH sticker] ';
const chatStickerByLabel=new Map(chatStickers.map(sticker=>[stickerPrefix+sticker[1],sticker]));
function chatExcerpt(body){
  const sticker=chatStickerByLabel.get(body);
  return sticker?'Sticker · '+sticker[1]:body;
}
const chatFileSizes=new Intl.NumberFormat(undefined,{maximumFractionDigits:1});
const chatTime=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Africa/Freetown'});
const chatDay=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeZone:'Africa/Freetown'});

async function chatRequest(path,body) {
  const controller=new AbortController();
  const multipart=body instanceof FormData;
  const timeout=setTimeout(()=>controller.abort(),multipart?90000:10000);
  try {
    const r=await fetch('/api/connect/'+path,{
      method:body===undefined?'GET':'POST',headers:multipart?undefined:{'Content-Type':'application/json'},cache:'no-store',
      signal:controller.signal,body:multipart||body===undefined?body:JSON.stringify(body)
    });
    if(!r.ok){
      const data=await r.json().catch(()=>({}));
      throw Object.assign(Error(data.error||'Messaging request failed'),{status:r.status});
    }
    return await r.json();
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
    const excerpt=document.createElement('small');excerpt.textContent=chatExcerpt(person.excerpt)||person.job_title;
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

function chatActionButton(label,action) {
  const button=document.createElement('button');
  button.type='button';button.textContent=label;button.onclick=action;return button;
}
function setMessageReply(message){
  replyMessage=message;
  chatEl('messageReplyPreview').hidden=!message;
  chatEl('messageReplyText').textContent=message?'Replying to: '+(chatExcerpt(message.body)||message.attachments?.[0]?.name||'Attachment').slice(0,160):'';
  if(message)chatEl('message').focus();
}
chatEl('cancelMessageReply').onclick=()=>setMessageReply(undefined);
function showSelection(){
  chatEl('messageSelection').hidden=!selectingMessages;
  chatEl('messageSelectedCount').textContent=selectedMessages.size+' selected';
  for(const id of ['copySelectedMessages','forwardSelectedMessages','deleteSelectedMessages'])chatEl(id).disabled=!selectedMessages.size;
  for(const row of chatEl('conversation').querySelectorAll('[data-message-id]')){
    const check=row.querySelector('input[type=checkbox]');
    const chosen=selectedMessages.has(row.dataset.messageId);
    check.hidden=!selectingMessages;
    check.checked=chosen;
    row.classList.toggle('message-selected',chosen);
  }
}
function clearSelection(){
  selectingMessages=false;
  selectedMessages.clear();
  showSelection();
}
chatEl('cancelMessageSelection').onclick=clearSelection;
chatEl('copySelectedMessages').onclick=async()=>{
  const copy=currentMessages.slice().reverse().filter(item=>selectedMessages.has(item.id)).map(item=>item.body).join('\n\n');
  try{await navigator.clipboard.writeText(copy);chatStatus.textContent='Messages copied.';clearSelection();}
  catch{chatStatus.textContent='Clipboard access is unavailable in this browser.';}
};
chatEl('deleteSelectedMessages').onclick=async()=>{
  const ids=[...selectedMessages];
  if(!ids.length||!window.confirm('Delete '+ids.length+' selected message(s) from your view?'))return;
  try{
    await chatRequest('message-actions/delete',{ids});
    if(replyMessage&&ids.includes(replyMessage.id))setMessageReply(undefined);
    clearSelection();
    await Promise.all([loadConversation(),refreshChatDirectory(),refreshMessageSummary()]);
  }catch(error){chatStatus.textContent=error.message;}
};
function openForward(ids){
  if(!ids.length)return;
  forwardIds=ids;
  setOptions(chatEl('forwardRecipient'),[['','Choose a colleague'],...peopleList.map(person=>[person.id,person.full_name])]);
  chatEl('forwardMessageStatus').textContent='';
  chatEl('forwardMessageDialog').showModal();
}
chatEl('forwardSelectedMessages').onclick=()=>openForward([...selectedMessages]);
chatEl('cancelForwardMessage').onclick=()=>chatEl('forwardMessageDialog').close();
chatEl('forwardMessageForm').onsubmit=async event=>{
  event.preventDefault();
  event.submitter.disabled=true;
  chatEl('cancelForwardMessage').disabled=true;
  try{
    await chatRequest('message-actions/forward',{peer:chatEl('forwardRecipient').value,ids:forwardIds});
    chatEl('forwardMessageDialog').close();
    clearSelection();
    chatStatus.textContent='Messages forwarded.';
    await Promise.all([loadConversation(),refreshChatDirectory()]);
  }catch(error){chatEl('forwardMessageStatus').textContent=error.message;}
  finally{event.submitter.disabled=false;chatEl('cancelForwardMessage').disabled=false;}
};
function messageActions(message){
  const menu=document.createElement('details');
  menu.className='message-actions';
  const trigger=document.createElement('summary');
  trigger.textContent='⋯';
  trigger.setAttribute('aria-label','Message actions');
  const actions=document.createElement('div');
  actions.className='message-action-menu';
  const reactionRow=document.createElement('div');
  reactionRow.className='message-reaction-picker';
  reactionRow.hidden=true;
  actions.append(
    chatActionButton('Reply',()=>{menu.open=false;setMessageReply(message);}),
    chatActionButton('React',()=>{reactionRow.hidden=!reactionRow.hidden;}),
    chatActionButton('Forward',()=>{menu.open=false;openForward([message.id]);}),
    chatActionButton('Select',()=>{menu.open=false;selectingMessages=true;selectedMessages.add(message.id);showSelection();})
  );
  const reactions=message.reactions||[];
  for(const emoji of ['👍','❤️','😂','😮','😢','🙏']){
    const button=chatActionButton(emoji,async()=>{
      menu.open=false;
      try{
        const own=reactions.find(r=>r.account===current.id);
        await chatRequest('message-actions/react',{id:message.id,emoji:own?.emoji===emoji?null:emoji});
        await loadConversation();
      }catch(error){chatStatus.textContent=error.message;}
    });
    button.setAttribute('aria-pressed',String(reactions.some(r=>r.account===current.id&&r.emoji===emoji)));
    reactionRow.append(button);
  }
  actions.append(reactionRow);
  menu.append(trigger,actions);
  return menu;
}
document.addEventListener('click',event=>{
  for(const menu of document.querySelectorAll('.message-actions[open]')){
    if(!menu.contains(event.target))menu.open=false;
  }
});

async function loadConversation() {
  const peer=selectedPeer;
  if(!peer||(chatPhone.matches&&phoneView()==='list'))return;
  const rows=await chatRequest('messages/'+peer);
  if(peer!==selectedPeer||chatEl('chat').hidden||(chatPhone.matches&&phoneView()==='list'))return;
  chatEl('chatLoadStatus').textContent='';
  const box=chatEl('conversation');
  currentMessages=rows;
  const signature=JSON.stringify(rows.map(({read_at,...message})=>message));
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
      const row=document.createElement('div');
      row.className='message-row'+(mine?' outgoing':'');
      row.dataset.messageId=message.id;
      const check=document.createElement('input');
      check.type='checkbox';
      check.setAttribute('aria-label','Select message: '+(chatExcerpt(message.body)||message.attachments?.[0]?.name||'Attachment').slice(0,50));
      check.onchange=()=>{
        if(check.checked)selectedMessages.add(message.id);else selectedMessages.delete(message.id);
        showSelection();
      };
      const bubble=document.createElement('div');
      bubble.className='bubble'+(mine?' mine':'');
      if(message.forwarded){
        const marker=paragraph('Forwarded');
        marker.className='message-forwarded';
        bubble.append(marker);
      }
      if(message.reply_excerpt){
        const quote=document.createElement('blockquote');
        quote.textContent=chatExcerpt(message.reply_excerpt);
        bubble.append(quote);
      }
      const sticker=chatStickerByLabel.get(message.body);
      if(sticker)bubble.append(chatStickerFace(sticker));
      else if(message.body)bubble.append(document.createTextNode(message.body));
      for(const file of message.attachments||[])bubble.append(chatAttachmentCard(message.id,file));
      const stamp=document.createElement('small');
      stamp.className='chat-message-stamp';
      stamp.textContent=chatTime.format(new Date(message.created_at))+(mine?(message.read_at?' · Read':' · Sent'):'');
      bubble.append(stamp);
      if(message.reactions?.length){
        const reactions=document.createElement('span');
        reactions.className='message-reactions';
        const counts=new Map();
        for(const reaction of message.reactions)counts.set(reaction.emoji,(counts.get(reaction.emoji)||0)+1);
        reactions.textContent=[...counts].map(([emoji,count])=>emoji+(count>1?' '+count:'')).join(' ');
        bubble.append(reactions);
      }
      row.append(check,bubble,messageActions(message));
      box.append(row);
    }
    showSelection();
    box.dataset.latest=String(rows[0]?.id??'');
    if(wasNearBottom||!last)box.scrollTop=box.scrollHeight;
  }
  for(const message of rows){
    if(message.sender_id!==current.id)continue;
    const stamp=box.querySelector('[data-message-id="'+message.id+'"] .chat-message-stamp');
    const text=chatTime.format(new Date(message.created_at))+(message.read_at?' · Read':' · Sent');
    if(stamp&&stamp.textContent!==text)stamp.textContent=text;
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
    const [files,attachments]=await Promise.all([chatRequest('shared-files/'+peer),chatRequest('attachments/'+peer)]);
    if(peer!==selectedPeer)return;
    list.replaceChildren(...files.map(file=>{
      const link=document.createElement('a');
      link.href='/api/account/personal-files/'+encodeURIComponent(file.id)+'/download';
      link.textContent=file.name;
      return link;
    }),...attachments.map(file=>chatAttachmentLink(file.message_id,file)));
    if(!files.length&&!attachments.length)list.append(paragraph('No files shared in this conversation.'));
  }catch(error){if(peer===selectedPeer)list.replaceChildren(paragraph(error.message));}
}
function toggleChatDetails(open){
  chatEl('chatDetails').hidden=!open;
  chatEl('chatDetailsToggle').setAttribute('aria-expanded',String(open));
  showChatPhoneView(open?'details':'thread');
  if(open&&selectedPeer)void refreshSharedChatFiles(selectedPeer);
  if(chatPhone.matches)chatEl(open?'closeChatDetails':'chatDetailsToggle').focus();
}
chatEl('chatDetailsToggle').onclick=()=>toggleChatDetails(chatEl('chatDetails').hidden);
chatEl('closeChatDetails').onclick=()=>toggleChatDetails(false);
chatEl('chatBack').onclick=()=>{
  closeChatPopovers();
  stopChatVoice(false);
  toggleChatDetails(false);
  showChatPhoneView('list');
  const active=chatEl('people').querySelector('.selected');
  (active||chatEl('newStaffMessage')).focus();
};
async function selectConversation(person){
  if(selectedPeer!==person.id){
    closeChatPopovers();
    stopChatVoice(false);
    clearSelection();
    setMessageReply(undefined);
    if(selectedPeer)chatDrafts.set(selectedPeer,chatEl('message').value);
    chatEl('message').value=chatDrafts.get(person.id)||'';
  }
  selectedPeer=person.id;
  if(chatPhone.matches){
    toggleChatDetails(false);
    showChatPhoneView('thread');
    chatEl('chatBack').focus();
  }
  currentMessages=[];
  chatEl('chatLoadStatus').textContent='';
  renderChatAttachmentDraft();
  chatSignature='';
  chatEl('conversation').dataset.latest='';
  chatEl('conversation').replaceChildren();
  chatEl('chatName').textContent=chatEl('chatDetailName').textContent=person.full_name;
  callRender();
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
  try{await loadConversation();}catch(error){if(selectedPeer===person.id)chatEl('chatLoadStatus').textContent='Could not load messages. Reconnecting…';}
}
async function refreshChatDirectory() {
  const list=await chatRequest('directory');
  if(chatEl('chat').hidden)return;
  chatEl('chatListStatus').textContent='';
  peopleList=list.slice().sort((a,b)=>(b.last_message_at||'').localeCompare(a.last_message_at||''));
  renderPeople();
}
async function openConversations(account) {
  const generation=++chatSelection;
  chatEl('chat').hidden=false;
  chatEl('staffMessageForm').hidden=!selectedPeer;
  if(chatPhone.matches&&!account){
    toggleChatDetails(false);
    showChatPhoneView('list');
  }
  try{
    await refreshChatDirectory();
    if(generation!==chatSelection||chatEl('chat').hidden)return;
    if(chatPhone.matches&&!account)return;
    const match=peopleList.find(person=>person.id===(account||selectedPeer))||
      (!chatPhone.matches&&peopleList.find(person=>person.last_message_at));
    if(match)await selectConversation(match);
  }catch(error){chatEl('chatListStatus').textContent='Could not load conversations. Reconnecting…';}
}
function chatAttachmentLink(message,file){
  const link=document.createElement('a');
  link.className='chat-attachment-link';
  link.href='/api/connect/attachments/'+encodeURIComponent(message)+'/'+encodeURIComponent(file.id);
  link.textContent=file.name+' · '+chatFileSizes.format(file.size/1024)+' KB';
  link.setAttribute('aria-label','Download '+file.name);
  return link;
}
const chatMediaDialog=chatEl('chatMediaDialog');
chatEl('chatMediaClose').onclick=()=>chatMediaDialog.close();
chatMediaDialog.addEventListener('close',()=>chatEl('chatMediaContent').replaceChildren());
function chatMediaKind(name){
  if(/\.(png|jpe?g|webp|gif|heic|heif)$/i.test(name))return 'img';
  if(/\.(mp3|m4a|ogg|wav)$/i.test(name)||/^Voice note-.*\.webm$/i.test(name))return 'audio';
  if(/\.(mp4|mov|webm)$/i.test(name))return 'video';
  return '';
}
function chatMediaElement(kind,source,name){
  const media=document.createElement(kind);
  if(kind==='img'){
    media.alt=name;
    media.loading='lazy';
  }else{
    media.controls=true;
    media.preload='metadata';
    if(kind==='video')media.playsInline=true;
    media.setAttribute('aria-label',name);
  }
  media.src=source;
  return media;
}
function chatAttachmentCard(message,file){
  const link=chatAttachmentLink(message,file);
  const kind=chatMediaKind(file.name);
  if(!kind)return link;
  const card=document.createElement('div');
  card.className='chat-media-card'+(/^Sticker-.*\.webp$/i.test(file.name)?' chat-photo-sticker':'');
  const source=link.href+'?view=inline';
  const media=chatMediaElement(kind,source,file.name);
  media.addEventListener('error',()=>{media.parentElement.hidden=true;},{once:true});
  if(kind==='img'){
    const open=document.createElement('button');
    open.type='button';
    open.className='chat-media-open';
    open.setAttribute('aria-label','Open '+file.name);
    open.append(media);
    open.onclick=()=>{
      chatEl('chatMediaTitle').textContent=file.name;
      chatEl('chatMediaContent').replaceChildren(chatMediaElement('img',source,file.name),chatAttachmentLink(message,file));
      chatMediaDialog.showModal();
    };
    card.append(open);
  }else{
    const player=document.createElement('div');
    player.append(media);
    card.append(player);
  }
  card.append(link);
  return card;
}
let chatDraftUrls=[];
function renderChatAttachmentDraft(){
  for(const url of chatDraftUrls)URL.revokeObjectURL(url);
  chatDraftUrls=[];
  const draft=chatEl('chatAttachmentDraft');
  const files=chatAttachmentDrafts.get(selectedPeer)||[];
  draft.hidden=!files.length;
  draft.replaceChildren(...files.map((file,index)=>{
    const chip=document.createElement('div');
    const remove=document.createElement('button');
    remove.type='button';
    remove.textContent='×';
    remove.setAttribute('aria-label','Remove '+file.name);
    remove.onclick=()=>{
      if(chatEl('send').disabled)return;
      const remaining=files.filter((_,position)=>position!==index);
      if(remaining.length)chatAttachmentDrafts.set(selectedPeer,remaining);
      else chatAttachmentDrafts.delete(selectedPeer);
      renderChatAttachmentDraft();
    };
    const kind=chatMediaKind(file.name);
    if(kind){
      const url=URL.createObjectURL(file);
      chatDraftUrls.push(url);
      chip.append(chatMediaElement(kind,url,file.name));
    }
    const label=document.createElement('span');
    label.textContent=file.name;
    chip.append(label,remove);
    return chip;
  }));
}
function closeChatPopovers(){
  chatEl('chatAttachMenu').hidden=true;
  chatEl('chatExpressionPicker').hidden=true;
  chatEl('chatAttach').setAttribute('aria-expanded','false');
  chatEl('emoji').setAttribute('aria-expanded','false');
}
function toggleChatPopover(panel,button){
  const visible=chatEl(panel).hidden;
  closeChatPopovers();
  chatEl(panel).hidden=!visible;
  chatEl(button).setAttribute('aria-expanded',String(visible));
  if(visible)chatEl(panel).querySelector('button').focus();
}
chatEl('chatAttach').onclick=()=>toggleChatPopover('chatAttachMenu','chatAttach');
chatEl('emoji').onclick=()=>toggleChatPopover('chatExpressionPicker','emoji');
document.addEventListener('click',event=>{
  if(!event.target.closest('.chat-compose-area'))closeChatPopovers();
});
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const trigger=!chatEl('chatAttachMenu').hidden?'chatAttach':!chatEl('chatExpressionPicker').hidden?'emoji':null;
  if(trigger){
    closeChatPopovers();
    chatEl(trigger).focus();
  }
});
const chatPicker=chatEl('chatAttachmentPicker');
for(const [button,accept] of [
  ['chatPickMedia','.png,.jpg,.jpeg,.webp,.gif,.heic,.heif,.mp4,.mov,.webm'],
  ['chatPickDocument','.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt'],
  ['chatPickAudio','.mp3,.m4a,.ogg,.wav,.webm'],
]){
  chatEl(button).onclick=()=>{
    closeChatPopovers();
    chatPicker.accept=accept;
    chatPicker.click();
  };
}
function queueChatFiles(incoming){
  if(!selectedPeer||!incoming.length||chatEl('send').disabled)return;
  const files=[...(chatAttachmentDrafts.get(selectedPeer)||[]),...incoming];
  if(files.length>5||files.reduce((total,file)=>total+file.size,0)>15*1024*1024){
    chatStatus.textContent='Choose up to five files totalling 15 MB per message.';
    return;
  }
  if(files.some(file=>!file.size||!/\.(pdf|docx?|xlsx?|pptx?|csv|txt|png|jpe?g|webp|gif|heic|heif|mp4|mov|webm|mp3|m4a|ogg|wav)$/i.test(file.name))){
    chatStatus.textContent='Choose supported photos, videos, audio or documents.';
    return;
  }
  chatAttachmentDrafts.set(selectedPeer,files);
  chatStatus.textContent='';
  renderChatAttachmentDraft();
}
chatPicker.onchange=event=>{
  queueChatFiles([...event.target.files]);
  event.target.value='';
};
chatEl('message').addEventListener('paste',event=>{
  const files=[...event.clipboardData.files];
  if(files.length){
    event.preventDefault();
    queueChatFiles(files);
  }
});
const chatComposer=chatEl('staffMessageForm');
chatComposer.addEventListener('dragover',event=>{
  if(event.dataTransfer.types.includes('Files'))event.preventDefault();
});
chatComposer.addEventListener('drop',event=>{
  const files=[...event.dataTransfer.files];
  if(!files.length)return;
  event.preventDefault();
  queueChatFiles(files);
});

let chatRecording;
function stopChatVoice(keep){
  const recording=chatRecording;
  chatRecording=undefined;
  if(!recording)return;
  clearTimeout(recording.timer);
  recording.keep=keep;
  if(recording.recorder?.state==='recording')recording.recorder.stop();
  recording.stream?.getTracks().forEach(track=>track.stop());
  chatEl('chatVoiceControls').hidden=true;
  chatEl('chatVoice').disabled=false;
}
chatEl('chatVoiceCancel').onclick=()=>stopChatVoice(false);
chatEl('chatVoiceKeep').onclick=()=>stopChatVoice(true);
chatEl('chatVoice').onclick=async()=>{
  if(!selectedPeer||chatRecording||chatEl('send').disabled)return;
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
    chatStatus.textContent='Voice recording is unavailable in this browser. You can attach an audio file.';
    return;
  }
  closeChatPopovers();
  chatStatus.textContent='';
  const recording={peer:selectedPeer};
  chatRecording=recording;
  chatEl('chatVoice').disabled=true;
  chatEl('chatVoiceControls').hidden=false;
  chatEl('chatVoiceKeep').disabled=true;
  chatEl('chatVoiceState').textContent='Waiting for microphone…';
  try{
    recording.stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if(chatRecording!==recording){
      recording.stream.getTracks().forEach(track=>track.stop());
      return;
    }
    const preferred=['audio/mp4','audio/webm;codecs=opus','audio/ogg;codecs=opus']
      .find(type=>MediaRecorder.isTypeSupported(type));
    const recorder=new MediaRecorder(recording.stream,preferred?{mimeType:preferred}:{});
    recording.recorder=recorder;
    const parts=[];
    recorder.ondataavailable=event=>{if(event.data.size)parts.push(event.data);};
    recorder.onstop=()=>{
      if(!recording.keep||selectedPeer!==recording.peer||!parts.length)return;
      const type=recorder.mimeType||parts[0].type;
      const extension=type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm';
      queueChatFiles([new File(parts,'Voice note-'+Date.now()+'.'+extension,{type})]);
    };
    recorder.onerror=()=>{
      if(chatRecording!==recording)return;
      stopChatVoice(false);
      chatStatus.textContent='Could not record the voice note.';
    };
    recorder.start(1000);
    recording.timer=setTimeout(()=>stopChatVoice(true),180000);
    chatEl('chatVoiceKeep').disabled=false;
    chatEl('chatVoiceState').textContent='Recording voice note…';
  }catch(error){
    if(chatRecording!==recording)return;
    stopChatVoice(false);
    chatStatus.textContent='Microphone access could not be opened.';
  }
};
document.querySelectorAll('[data-panel]:not([data-panel=messagesPanel])').forEach(button=>
  button.addEventListener('click',()=>stopChatVoice(false)));
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)stopChatVoice(false);
});

chatEl('staffMessageForm').onsubmit=async event=>{
  event.preventDefault();
  const peer=selectedPeer,input=chatEl('message'),body=input.value.trim();
  const files=chatAttachmentDrafts.get(peer);
  if(!peer||(!body&&!files?.length)||chatEl('send').disabled||chatRecording)return;
  const replyTo=replyMessage?.id;
  chatEl('send').disabled=true;
  chatEl('chatAttach').disabled=true;
  try{
    if(files?.length){
      const form=new FormData();
      form.set('body',body);
      if(replyTo)form.set('replyTo',replyTo);
      for(const file of files)form.append('file',file);
      chatStatus.textContent='Sending attachments…';
      await chatRequest('messages/'+peer+'/attachments',form);
      const draft=chatAttachmentDrafts.get(peer);
      if(draft===files)chatAttachmentDrafts.delete(peer);
      if(selectedPeer===peer){
        chatStatus.textContent='';
        renderChatAttachmentDraft();
        if(!chatEl('chatDetails').hidden)void refreshSharedChatFiles(peer);
      }
    }else await chatRequest('messages/'+peer,{body,replyTo});
    if(selectedPeer===peer)setMessageReply(undefined);
    if(selectedPeer===peer&&input.value.trim()===body)input.value='';
    if(chatDrafts.get(peer)?.trim()===body)chatDrafts.delete(peer);
    await Promise.all([refreshChatDirectory(),loadConversation()]);
  }catch(error){chatStatus.textContent=error.message;}
  finally{chatEl('send').disabled=false;chatEl('chatAttach').disabled=false;}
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
function chatStickerFace(sticker){
  const graphic=document.createElement('span');
  graphic.className='nhih-chat-sticker sticker-'+sticker[3];
  const art=document.createElement('span');
  art.className='nhih-sticker-art';
  art.textContent=sticker[2];
  art.setAttribute('aria-hidden','true');
  const title=document.createElement('strong');
  title.textContent=sticker[1];
  const brand=document.createElement('small');
  brand.textContent='NHIH';
  graphic.append(art,title,brand);
  return graphic;
}
function renderChatStickers(){
  const search=chatEl('chatStickerSearch').value.trim().toLowerCase();
  const items=chatStickers.filter(sticker=>sticker[1].toLowerCase().includes(search));
  chatEl('chatStickerGrid').replaceChildren(...items.map(sticker=>{
    const button=document.createElement('button');
    button.type='button';
    button.setAttribute('aria-label','Send '+sticker[1]+' sticker');
    button.append(chatStickerFace(sticker));
    button.onclick=async()=>{
      const peer=selectedPeer;
      if(!peer||chatEl('send').disabled||button.disabled||chatRecording)return;
      button.disabled=true;
      try{
        await chatRequest('messages/'+peer,{body:stickerPrefix+sticker[1],replyTo:replyMessage?.id});
        if(selectedPeer===peer){
          setMessageReply(undefined);
          closeChatPopovers();
          chatEl('message').focus();
        }
        await Promise.all([loadConversation(),refreshChatDirectory()]);
      }catch(error){chatStatus.textContent=error.message;}
      finally{button.disabled=false;}
    };
    return button;
  }));
  if(!items.length)chatEl('chatStickerGrid').append(paragraph('No matching stickers.'));
}
function chatExpressionMode(stickers){
  chatEl('chatStickerTab').setAttribute('aria-pressed',String(stickers));
  chatEl('chatEmojiTab').setAttribute('aria-pressed',String(!stickers));
  chatEl('emojirow').hidden=stickers;
  chatEl('chatStickerSearchLabel').hidden=!stickers;
  chatEl('chatStickerGrid').hidden=!stickers;
  chatEl('chatCreateSticker').hidden=!stickers;
}
chatEl('chatEmojiTab').onclick=()=>chatExpressionMode(false);
chatEl('chatStickerTab').onclick=()=>chatExpressionMode(true);
chatEl('chatStickerSearch').oninput=renderChatStickers;
chatEl('chatCreateSticker').onclick=()=>chatEl('chatStickerPhoto').click();
chatEl('chatStickerPhoto').onchange=async event=>{
  const file=event.target.files[0],peer=selectedPeer;
  event.target.value='';
  if(!peer||!file)return;
  if(file.size>15*1024*1024){
    chatStatus.textContent='Choose an image up to 15 MB.';
    return;
  }
  const url=URL.createObjectURL(file);
  try{
    const image=new Image();
    image.src=url;
    await image.decode();
    const scale=Math.min(1,320/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.width*scale));
    canvas.height=Math.max(1,Math.round(image.height*scale));
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    const sticker=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.88));
    if(sticker?.type!=='image/webp')throw Error('This browser could not create a sticker.');
    if(selectedPeer===peer){
      queueChatFiles([new File([sticker],'Sticker-'+Date.now()+'.webp',{type:sticker.type})]);
      closeChatPopovers();
    }
  }catch(error){chatStatus.textContent=error.message||'Could not create a sticker from this photo.';}
  finally{URL.revokeObjectURL(url);}
};
renderChatStickers();
setInterval(async()=>{
  if(chatPolling||!current||document.hidden||chatEl('chat').hidden)return;
  chatPolling=true;
  try{
    await Promise.allSettled([
      refreshChatDirectory().catch(()=>{
        if(!peopleList.length)chatEl('chatListStatus').textContent='Could not load conversations. Reconnecting…';
      }),
      loadConversation().catch(()=>{
        if(!currentMessages.length)chatEl('chatLoadStatus').textContent='Could not load messages. Reconnecting…';
      }),
    ]);
  }finally{chatPolling=false;}
},3000);
`
