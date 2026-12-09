export const liveRoomAudioScript = String.raw`
const liveMic = liveEl('liveMic');
const liveAudio = liveEl('liveAudio');
const liveScreenVideo=liveEl('liveScreenVideo');
const liveShareScreen=liveEl('liveShareScreen');
let liveScreen, screenPending=false, screenGeneration=0;
function showLiveScreen(stream) {
  liveScreenVideo.srcObject=stream;
  liveScreenVideo.hidden=!stream;
  if(stream)void liveScreenVideo.play().catch(()=>{});
}
function disconnectPresenterPeers(){
  for(const [account,peer] of audioPeers)if(!peer.listening)closeAudioPeer(account);
}
function stopLiveScreen(notify=true) {
  screenGeneration++;
  const stream=liveScreen;
  liveScreen=null;
  stream?.getTracks().forEach(track=>track.stop());
  showLiveScreen(null);
  liveShareScreen.textContent='Share screen';
  liveShareScreen.setAttribute('aria-pressed','false');
  disconnectPresenterPeers();
  if(notify&&liveGroup&&liveState?.controls){
    const group=liveGroup;
    void request(livePath(group,'screen-share'),{sharing:false})
      .then(()=>refreshLive()).catch(error=>{if(group===liveGroup)liveAudioStatus(error.message);});
  }
}
liveShareScreen.onclick=async()=>{
  if(liveScreen)return stopLiveScreen();
  const group=liveGroup;
  if(!group||!liveState?.controls||screenPending)return;
  if(!navigator.mediaDevices?.getDisplayMedia){
    liveAudioStatus('Screen sharing requires a supported desktop browser.');
    return;
  }
  const generation=++screenGeneration;
  screenPending=true;
  liveShareScreen.disabled=true;
  let stream;
  try {
    stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
    if(generation!==screenGeneration||group!==liveGroup||!liveState?.controls){
      stream.getTracks().forEach(track=>track.stop());
      return;
    }
    await request(livePath(group,'screen-share'),{sharing:true});
    if(generation!==screenGeneration||group!==liveGroup||!liveState?.controls){
      stream.getTracks().forEach(track=>track.stop());
      return;
    }
    const track=stream.getVideoTracks()[0];
    if(!track || track.readyState==='ended'){
      stream.getTracks().forEach(item=>item.stop());
      stopLiveScreen();
      return;
    }
    liveScreen=stream;
    track.addEventListener('ended',()=>{if(liveScreen===stream)stopLiveScreen();});
    liveShareScreen.textContent='Stop sharing';
    liveShareScreen.setAttribute('aria-pressed','true');
    showLiveScreen(stream);
    disconnectPresenterPeers();
    await refreshLive();
    if(group===liveGroup&&liveState)void syncLiveAudio(liveState,group);
  } catch(error){
    stream?.getTracks().forEach(track=>track.stop());
    if(group===liveGroup&&error.name!=='NotAllowedError')liveAudioStatus(error.message);
  } finally {screenPending=false;liveShareScreen.disabled=false;}
};
const liveAudioStatus = message => { liveEl('liveAudioStatus').textContent = message; };
const audioPeers = new Map();
let microphone, microphonePending = false, audioConfig, audioBusy = false, microphoneGeneration = 0;

function closeAudioPeer(account) {
  const peer = audioPeers.get(account);
  if (!peer) return;
  audioPeers.delete(account);
  peer.pc.close();
  if (peer.listening) {liveAudio.srcObject=null;showLiveScreen(null);}
}

function stopLiveAudio() {
  microphoneGeneration++;
  const stream = microphone;
  microphone = null;
  stream?.getTracks().forEach(track => track.stop());
  disconnectPresenterPeers();
  if(!liveGroup)for (const account of audioPeers.keys()) closeAudioPeer(account);
  liveMic.textContent = 'Turn on microphone';
  liveMic.setAttribute('aria-pressed', 'false');
  liveAudioStatus('');
}

function waitForIce(pc) {
  return new Promise(resolve => {
    if (pc.iceGatheringState === 'complete') return resolve();
    const finish = () => {
      clearTimeout(timer);
      pc.removeEventListener('icegatheringstatechange', change);
      pc.removeEventListener('signalingstatechange', change);
      resolve();
    };
    const change = () => {
      if (pc.iceGatheringState === 'complete' || pc.signalingState === 'closed') finish();
    };
    const timer = setTimeout(finish, 7000);
    pc.addEventListener('icegatheringstatechange', change);
    pc.addEventListener('signalingstatechange', change);
  });
}

async function makeAudioPeer(group, account, connection, listening) {
  const config = await (audioConfig ??= request(livePath(group, 'audio-config')).catch(error => {
    audioConfig = null;
    throw error;
  }));
  if (group !== liveGroup || (listening ? liveState?.presenter !== account : !microphone && !liveScreen)) return;
  closeAudioPeer(account);
  const pc = new RTCPeerConnection(config);
  const peer = { pc, connection, listening, disconnectedAt: 0, startedAt: Date.now() };
  audioPeers.set(account, peer);
  pc.onconnectionstatechange = () => {
    if (audioPeers.get(account) !== peer) return;
    peer.disconnectedAt = pc.connectionState === 'disconnected' ? Date.now() : 0;
    if (listening && ['failed', 'disconnected'].includes(pc.connectionState)) {
      liveAudioStatus('Presenter audio disconnected. Reconnecting…');
    }
  };
  if (listening) {
    pc.ontrack = event => {
      if (audioPeers.get(account) !== peer) return;
      if(event.track.kind==='video'){
        showLiveScreen(new MediaStream([event.track]));
        event.track.addEventListener('ended',()=>{if(audioPeers.get(account)===peer)showLiveScreen(null);});
        return;
      }
      liveAudio.srcObject = new MediaStream([event.track]);
      liveAudio.play().then(() => liveAudioStatus(''), () => liveAudioStatus('Press play to hear the presenter.'));
    };
  }
  return peer;
}

async function sendAudioDescription(group, account, peer, description) {
  await peer.pc.setLocalDescription(description);
  await waitForIce(peer.pc);
  if (group !== liveGroup || audioPeers.get(account) !== peer) return;
  const { type, sdp } = peer.pc.localDescription;
  await request(livePath(group, 'audio-signal'), { peer: account, connection: peer.connection, type, sdp });
}

async function syncLiveAudio(state, group) {
  liveMic.hidden = !state.controls || typeof RTCPeerConnection === 'undefined';
  liveAudio.hidden = state.controls || typeof RTCPeerConnection === 'undefined';
  liveShareScreen.hidden=!state.controls || typeof RTCPeerConnection==='undefined';
  if (!state.controls && liveScreen) stopLiveScreen(false);
  if (!state.controls && microphone) stopLiveAudio();
  if (!state.controls && !state.screen_sharing && !liveScreenVideo.hidden) showLiveScreen(null);
  const participants = new Set(state.people.map(person => person.account));
  for (const [account, peer] of audioPeers) {
    if (!participants.has(account) || (peer.listening && account !== state.presenter)) closeAudioPeer(account);
    else if (!peer.listening && (
      peer.pc.connectionState === 'failed' ||
      (peer.disconnectedAt && Date.now() - peer.disconnectedAt > 5000) ||
      (['new','connecting'].includes(peer.pc.connectionState) && Date.now() - peer.startedAt > 30000)
    )) closeAudioPeer(account);
  }
  if (audioBusy || typeof RTCPeerConnection === 'undefined') return;
  audioBusy = true;
  try {
    const signals = state.signals ?? [];
    if (state.controls && (microphone || liveScreen)) {
      for (const signal of signals) {
        const peer = audioPeers.get(signal.sender);
        if (signal.type === 'answer' && peer?.connection === signal.connection &&
            peer.pc.signalingState === 'have-local-offer') {
          await peer.pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp }).catch(() => closeAudioPeer(signal.sender));
        }
      }
      await Promise.allSettled([...participants].filter(account => account !== current.id && !audioPeers.has(account))
        .map(async account => {
          const peer = await makeAudioPeer(group, account, crypto.randomUUID(), false);
          if (!peer) return;
          try {
            if(microphone)for(const track of microphone.getAudioTracks())peer.pc.addTrack(track,microphone);
            if(liveScreen)for(const track of liveScreen.getVideoTracks())peer.pc.addTrack(track,liveScreen);
            await sendAudioDescription(group, account, peer, await peer.pc.createOffer());
          } catch {
            if (audioPeers.get(account) === peer) closeAudioPeer(account);
            if (group === liveGroup && (microphone || liveScreen)) liveAudioStatus('Could not connect presenter audio. Retrying…');
          }
        }));
    } else if (!state.controls) {
      const offer = signals.find(signal => signal.type === 'offer' && signal.sender === state.presenter);
      if (offer && audioPeers.get(offer.sender)?.connection !== offer.connection) {
        const peer = await makeAudioPeer(group, offer.sender, offer.connection, true);
        if (!peer) return;
        try {
          await peer.pc.setRemoteDescription({ type: 'offer', sdp: offer.sdp });
          await sendAudioDescription(group, offer.sender, peer, await peer.pc.createAnswer());
        } catch {
          if (audioPeers.get(offer.sender) === peer) closeAudioPeer(offer.sender);
          if (group === liveGroup) liveAudioStatus('Could not connect to presenter audio. Retrying…');
        }
      }
    }
  } catch (error) {
    if (group === liveGroup) liveAudioStatus(error.message);
  } finally {
    audioBusy = false;
  }
}

liveMic.onclick = async () => {
  if (microphone) return stopLiveAudio();
  const group = liveGroup;
  if (!group || !liveState?.controls || microphonePending) return;
  const generation = ++microphoneGeneration;
  microphonePending = true;
  liveMic.disabled = true;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Error('Microphone access requires a supported browser and HTTPS.');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (generation !== microphoneGeneration || group !== liveGroup || !liveState?.controls) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    microphone = stream;
    disconnectPresenterPeers();
    stream.getAudioTracks().forEach(track => track.addEventListener('ended', () => {
      if (microphone === stream) stopLiveAudio();
    }));
    liveMic.textContent = 'Turn off microphone';
    liveMic.setAttribute('aria-pressed', 'true');
    liveAudioStatus('Microphone is on');
    void syncLiveAudio(liveState, group);
  } catch (error) {
    if (group === liveGroup) liveAudioStatus(error.name === 'NotAllowedError' ?
      'Allow microphone access in your browser to speak.' : error.message);
  } finally {
    microphonePending = false;
    liveMic.disabled = false;
  }
};
window.addEventListener('pagehide',()=>{stopLiveScreen(false);stopLiveAudio();});
`
