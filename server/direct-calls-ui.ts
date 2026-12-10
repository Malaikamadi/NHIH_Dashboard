export const directCallsMarkup = `
<aside id="directCallAlert" aria-label="Voice call" hidden>
  <strong id="directCallTitle">Voice call</strong>
  <p id="directCallStatus" role="status" aria-live="polite"></p>
  <div class="files-controls">
    <button type="button" id="answerDirectCall" hidden>Accept</button>
    <button type="button" id="declineDirectCall" hidden>Decline</button>
    <button type="button" id="muteDirectCall" aria-pressed="false" hidden>Mute</button>
    <button type="button" id="playDirectCall" hidden>Play audio</button>
    <button type="button" id="endDirectCall" hidden>End call</button>
    <button type="button" id="dismissDirectCall" hidden>Dismiss</button>
  </div>
  <audio id="directCallAudio" autoplay playsinline></audio>
</aside>
`

export const directCallsStyles = `
#directCallAlert {position:fixed;z-index:45;top:80px;right:16px;width:min(380px,calc(100vw - 32px));padding:16px;background:var(--connect-paper);color:var(--connect-ink);border:1px solid var(--connect-line);border-radius:14px;box-shadow:0 8px 26px #10232632;}
#directCallAlert button,#directCallStart {width:auto;margin:0;min-height:42px;}
#directCallAlert p {margin:8px 0;}
#endDirectCall {background:#952d38;color:#fff;}
`

export const directCallsScript = String.raw`
const callEl = id => document.getElementById(id);
const callAlert = callEl('directCallAlert');
const callAudio = callEl('directCallAudio');
const callStart = callEl('directCallStart');
const callRequest = (path, body) => request('direct-calls/' + path,body);
let callConfig, callConnection, callMicrophone, selectedCall, callOfferApplied=false;
let callPolling=false, callWorking=false, callNotice, latestMissed, callDisconnectTimer, callConnectTimer;
const closedCallStates = ['declined','ended','missed'];

function callFeedback(message) {
  callEl('directCallStatus').textContent = message;
  callAlert.hidden = false;
}
function callRender() {
  callStart.hidden = !callConfig?.enabled;
  callEl('directCallHistory').hidden = !callConfig?.enabled;
  callStart.disabled = !selectedPeer || !!selectedCall || callWorking;
  const startLabel = selectedPeer ? 'Start a voice call with ' + callEl('chatName').textContent : 'Start voice call';
  callStart.setAttribute('aria-label',startLabel);
  callStart.title = startLabel;
  callAlert.hidden = !selectedCall && !callNotice;
  const incoming = selectedCall?.state==='ringing' && selectedCall.recipient===current.id;
  const active = selectedCall?.state==='active' && !!callConnection;
  callEl('answerDirectCall').hidden = callEl('declineDirectCall').hidden = !incoming;
  callEl('answerDirectCall').disabled = callEl('declineDirectCall').disabled = callWorking;
  callEl('endDirectCall').hidden = !selectedCall || incoming;
  callEl('endDirectCall').disabled = callWorking;
  callEl('muteDirectCall').hidden = !active;
  callEl('dismissDirectCall').hidden = !!selectedCall;
  if (!active) callEl('playDirectCall').hidden = true;
  callEl('directCallTitle').textContent = selectedCall?.peer_name || 'Voice call';
}
function callRelease() {
  clearTimeout(callDisconnectTimer);
  clearTimeout(callConnectTimer);
  if (callConnection) callConnection.close();
  callConnection=undefined;
  callMicrophone?.getTracks().forEach(track=>track.stop());
  callMicrophone=undefined;
  callAudio.srcObject=null;
  callOfferApplied=false;
  callEl('muteDirectCall').textContent='Mute';
  callEl('muteDirectCall').setAttribute('aria-pressed','false');
}
async function callPeerConnection() {
  const stream = await navigator.mediaDevices.getUserMedia({audio:true,video:false});
  callMicrophone = stream;
  const pc = new RTCPeerConnection({iceServers:callConfig.iceServers});
  callConnection=pc;
  for (const track of stream.getAudioTracks()) pc.addTrack(track,stream);
  pc.ontrack = event => {
    callAudio.srcObject=event.streams[0] || new MediaStream([event.track]);
    void callAudio.play().catch(()=>{if (callConnection===pc) callEl('playDirectCall').hidden=false;});
  };
  pc.onconnectionstatechange = () => {
    if (callConnection!==pc) return;
    clearTimeout(callDisconnectTimer);
    if (pc.connectionState==='connected') {
      clearTimeout(callConnectTimer);
      callFeedback('Connected');
    }
    if (pc.connectionState==='failed' && selectedCall?.state==='active') callAudioFailed();
    if (pc.connectionState==='disconnected') callDisconnectTimer=setTimeout(()=>{
      if (callConnection===pc && pc.connectionState==='disconnected') void finishCall('end','Connection lost.');
    },8000);
  };
  return pc;
}
function callAudioFailed() {
  const relayConfigured=callConfig.iceServers.some(server=>[server.urls].flat().some(url=>/^turns?:/i.test(url)));
  const message=relayConfigured
    ? 'Audio could not connect. Try calling again.'
    : 'Audio could not connect directly. Try again on the same Wi-Fi, or ask ICT to set up a call relay.';
  void finishCall('end',message);
}
function callAwaitAudio(pc) {
  clearTimeout(callConnectTimer);
  if (pc.connectionState==='connected') {
    callFeedback('Connected');
    return;
  }
  if (pc.connectionState==='failed') {
    callAudioFailed();
    return;
  }
  callFeedback('Connecting audio…');
  callConnectTimer=setTimeout(()=>{
    if (callConnection===pc && pc.connectionState!=='connected') callAudioFailed();
  },20000);
}
async function callDescription(pc, description) {
  await pc.setLocalDescription(description);
  if (pc.iceGatheringState!=='complete') await new Promise(resolve=>{
    const finished=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',onChange);resolve();};
    const onChange=()=>{if(pc.iceGatheringState==='complete')finished();};
    const timer=setTimeout(finished,12000);
    pc.addEventListener('icegatheringstatechange',onChange);onChange();
  });
  const sdp=pc.localDescription?.sdp;
  if (!sdp || !sdp.includes('a=candidate:')) throw Error('No audio connection was found. Check your network and try again.');
  return sdp;
}
async function finishCall(action, notice) {
  const id=selectedCall?.id;
  callRelease();
  selectedCall=undefined;
  callNotice=notice;
  callRender();
  if (notice) callFeedback(notice);
  if (id) {
    try { await callRequest('session/'+id,{action}); }
    catch (error) { if (error.status!==409 && !selectedCall) { callNotice=error.message;callRender();callFeedback(error.message); } }
  }
}
callStart.onclick=async()=>{
  if (!selectedPeer || selectedCall || callWorking) return;
  const peer=selectedPeer, peerName=callEl('chatName').textContent;
  callWorking=true;callRender();
  try {
    const pc=await callPeerConnection();
    const offer=await callDescription(pc,await pc.createOffer());
    const {id}=await callRequest('start',{peer,offer});
    selectedCall={id,caller:current.id,recipient:peer,state:'ringing',peer_name:peerName};
    callRender();callFeedback('Calling…');
  } catch(error) { callRelease();callNotice=error.message;callRender();callFeedback(error.message); }
  finally { callWorking=false;callRender(); }
};
callEl('answerDirectCall').onclick=async()=>{
  if (!selectedCall || callWorking) return;
  const id=selectedCall.id;
  callWorking=true;callRender();
  try {
    const call=await callRequest('session/'+id);
    if (!call.offer) throw Error('This call is no longer available.');
    const pc=await callPeerConnection();
    await pc.setRemoteDescription({type:'offer',sdp:call.offer});
    const answer=await callDescription(pc,await pc.createAnswer());
    await callRequest('session/'+id,{action:'accept',answer});
    selectedCall.state='active';
    callAwaitAudio(pc);
  } catch(error) { await finishCall('decline',error.message); }
  finally { callWorking=false;callRender(); }
};
callEl('declineDirectCall').onclick=()=>finishCall('decline','');
callEl('endDirectCall').onclick=()=>finishCall('end','Call ended.');
callEl('dismissDirectCall').onclick=()=>{callNotice='';callRender();};
callEl('playDirectCall').onclick=async()=>{
  try {await callAudio.play();callEl('playDirectCall').hidden=true;} catch {callFeedback('Audio could not start.');}
};
callEl('muteDirectCall').onclick=event=>{
  const muted=event.currentTarget.getAttribute('aria-pressed')!=='true';
  callMicrophone?.getAudioTracks().forEach(track=>{track.enabled=!muted;});
  event.currentTarget.setAttribute('aria-pressed',String(muted));
  event.currentTarget.textContent=muted?'Unmute':'Mute';
};
async function refreshDirectCalls() {
  if (!current || callPolling || callWorking || callConfig?.enabled===false) return;
  callPolling=true;
  try {
    callConfig ??= await callRequest('config');
    if (!callConfig.enabled) return;
    const calls=await callRequest('inbox');
    if (callWorking) return;
    const history=callEl('directCallHistoryList');
    const recent=calls.filter(call=>closedCallStates.includes(call.state));
    history.replaceChildren(...recent.map(call=>paragraph(
      (call.state==='missed'?'Missed call':call.state==='declined'?'Declined call':'Ended call')+' · '+call.peer_name+' · '+new Date(call.created_at).toLocaleString()
    )));
    if (!recent.length) history.append(paragraph('No recent calls.'));
    if (!selectedCall) {
      const incoming=calls.find(call=>call.state==='ringing'&&call.recipient===current.id);
      if (incoming) {selectedCall=incoming;callFeedback('Incoming voice call');}
      else {
        const missed=recent.find(call=>call.state==='missed'&&call.recipient===current.id&&Date.now()-Date.parse(call.created_at)<86400000);
        if (missed && missed.id!==latestMissed) {
          latestMissed=missed.id;callNotice='Missed call from '+missed.peer_name;callFeedback(callNotice);
        }
      }
    } else {
      const row=calls.find(call=>call.id===selectedCall.id);
      if (!row || closedCallStates.includes(row.state) || Date.parse(row.expires_at)<=Date.now()) {
        callRelease();selectedCall=undefined;
        callNotice=row?.state==='declined'?'Call declined.':row?.state==='missed'?'No answer.':'Call ended.';
        callFeedback(callNotice);
      } else {
        const justAccepted=row.state==='active'&&selectedCall.state==='ringing';
        selectedCall=row;
        if (justAccepted && callConnection) callAwaitAudio(callConnection);
        if (row.state==='active'&&row.caller===current.id&&callConnection&&!callOfferApplied) {
          const pc=callConnection;
          const signal=await callRequest('session/'+row.id);
          if (pc===callConnection && signal.answer) {
            try {
              await pc.setRemoteDescription({type:'answer',sdp:signal.answer});
              if (pc===callConnection) callOfferApplied=true;
            } catch {
              if (pc===callConnection) await finishCall('end','The audio connection could not be set up. Try calling again.');
            }
          }
        }
      }
    }
    callRender();
  } catch(error) {
    if (error.status===401) {callRelease();selectedCall=undefined;callNotice='';callRender();}
  } finally {callPolling=false;}
}
setInterval(refreshDirectCalls,3500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshDirectCalls();});
window.addEventListener('pagehide',()=>{
  const call=selectedCall;
  callRelease();
  selectedCall=undefined;
  if (!call || (call.state==='ringing'&&call.recipient===current?.id)) return;
  void fetch('/api/account/direct-calls/session/'+encodeURIComponent(call.id),{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'end'}),keepalive:true
  }).catch(()=>{});
});
`
