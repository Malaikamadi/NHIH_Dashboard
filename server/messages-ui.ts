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
        <div id="conversation" aria-live="polite"></div>
        <div class="reply-preview" id="messageReplyPreview" hidden><span id="messageReplyText"></span><button type="button" id="cancelMessageReply">Cancel reply</button></div>
        <div id="emojirow" class="emojirow" hidden></div>
        <div id="chatAttachmentDraft" class="chat-attachment-draft" aria-label="Attachments to send" hidden></div>
        <form class="composer" id="staffMessageForm">
          <input type="file" id="chatAttachmentPicker" multiple hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.png,.jpg,.jpeg,.webp,.gif,.heic,.heif">
          <button type="button" id="chatAttach" aria-label="Attach files" title="Attach files"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m20.7 11.5-8.8 8.8a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.6 3.6 0 0 1 5.1 5.1l-9 9a1.7 1.7 0 0 1-2.4-2.4l8.2-8.2"/></svg></button>
          <textarea id="message" aria-label="Message" placeholder="Type a message…" maxlength="4000" rows="2"></textarea>
          <button type="button" id="emoji" aria-label="Choose emoji">☺</button><button id="send">Send</button>
        </form>
        <details id="directCallHistory" hidden><summary>Recent calls</summary><div id="directCallHistoryList"></div></details>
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
  <dialog id="forwardMessageDialog" aria-labelledby="forwardMessageTitle"><form id="forwardMessageForm">
    <h3 id="forwardMessageTitle">Forward messages</h3><label for="forwardRecipient">Send to</label><select id="forwardRecipient" required></select>
    <p id="forwardMessageStatus" role="status"></p><div class="files-controls"><button type="button" id="cancelForwardMessage">Cancel</button><button>Forward</button></div>
  </form></dialog>
</article>
`

export const messagesScript = String.raw`
const chatEl=id=>document.getElementById(id);
const chatStatus=chatEl('chatStatus');
let peopleList=[], selectedPeer='', chatFilter='all', chatPolling=false, chatSelection=0;
let currentMessages=[], replyMessage, selectingMessages=false, selectedMessages=new Set(), forwardIds=[];
let chatSignature='', renderedPeopleSignature='';
const chatDrafts=new Map(), chatAttachmentDrafts=new Map();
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

function chatActionButton(label,action) {
  const button=document.createElement('button');
  button.type='button';button.textContent=label;button.onclick=action;return button;
}
function setMessageReply(message){
  replyMessage=message;
  chatEl('messageReplyPreview').hidden=!message;
  chatEl('messageReplyText').textContent=message?'Replying to: '+(message.body||message.attachments?.[0]?.name||'Attachment').slice(0,160):'';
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
  if(!peer)return;
  const rows=await chatRequest('messages/'+peer);
  if(peer!==selectedPeer||chatEl('chat').hidden)return;
  const box=chatEl('conversation');
  currentMessages=rows;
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
      const row=document.createElement('div');
      row.className='message-row'+(mine?' outgoing':'');
      row.dataset.messageId=message.id;
      const check=document.createElement('input');
      check.type='checkbox';
      check.setAttribute('aria-label','Select message: '+(message.body||message.attachments?.[0]?.name||'Attachment').slice(0,50));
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
        quote.textContent=message.reply_excerpt;
        bubble.append(quote);
      }
      if(message.body)bubble.append(document.createTextNode(message.body));
      for(const file of message.attachments||[])bubble.append(chatAttachmentLink(message.id,file));
      const stamp=document.createElement('small');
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
  if(open&&selectedPeer)void refreshSharedChatFiles(selectedPeer);
}
chatEl('chatDetailsToggle').onclick=()=>toggleChatDetails(chatEl('chatDetails').hidden);
chatEl('closeChatDetails').onclick=()=>toggleChatDetails(false);
async function selectConversation(person){
  if(selectedPeer!==person.id){
    clearSelection();
    setMessageReply(undefined);
    if(selectedPeer)chatDrafts.set(selectedPeer,chatEl('message').value);
    chatEl('message').value=chatDrafts.get(person.id)||'';
  }
  selectedPeer=person.id;
  renderChatAttachmentDraft();
  callRender();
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
function chatAttachmentLink(message,file){
  const link=document.createElement('a');
  link.className='chat-attachment-link';
  link.href='/api/connect/attachments/'+encodeURIComponent(message)+'/'+encodeURIComponent(file.id);
  link.textContent=file.name+' · '+chatFileSizes.format(file.size/1024)+' KB';
  link.setAttribute('aria-label','Download '+file.name);
  return link;
}
function renderChatAttachmentDraft(){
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
    chip.append(document.createTextNode(file.name+' '),remove);
    return chip;
  }));
}
chatEl('chatAttach').onclick=()=>chatEl('chatAttachmentPicker').click();
chatEl('chatAttachmentPicker').onchange=event=>{
  const files=[...(chatAttachmentDrafts.get(selectedPeer)||[]),...event.target.files];
  event.target.value='';
  if(!selectedPeer||!files.length)return;
  if(files.length>5||files.reduce((total,file)=>total+file.size,0)>15*1024*1024){
    chatStatus.textContent='Choose up to five files totalling 15 MB per message.';
    return;
  }
  if(files.some(file=>!file.size||!/\.(pdf|docx?|xlsx?|pptx?|csv|txt|png|jpe?g|webp|gif|heic|heif)$/i.test(file.name))){
    chatStatus.textContent='Choose non-empty images, PDFs, Office documents, CSV or text files.';
    return;
  }
  chatAttachmentDrafts.set(selectedPeer,files);
  chatStatus.textContent='';
  renderChatAttachmentDraft();
};
chatEl('staffMessageForm').onsubmit=async event=>{
  event.preventDefault();
  const peer=selectedPeer,input=chatEl('message'),body=input.value.trim();
  const files=chatAttachmentDrafts.get(peer);
  if(!peer||(!body&&!files?.length)||chatEl('send').disabled)return;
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
chatEl('emoji').onclick=()=>{chatEl('emojirow').hidden=!chatEl('emojirow').hidden;};
setInterval(async()=>{
  if(chatPolling||!current||document.hidden||chatEl('chat').hidden)return;
  chatPolling=true;
  try{await Promise.all([refreshChatDirectory(),loadConversation()]);}
  catch(error){chatStatus.textContent=error.message;}
  finally{chatPolling=false;}
},3000);
`
