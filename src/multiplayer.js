export function createMultiplayer({ scene, THREE, player, isActive, getProfile, onJoined = () => {} }) {
  const peers = new Map();
  let socket = null, selfId = null, roomCode = null, localStream = null;
  let friendSession = false, connectResolve = null, connectReject = null;
  let micEnabled = false, lastStateAt = 0, connected = false, onlineMode = false, roomCount = 0;
  const css = [
    '#online-card{cursor:pointer}',
    '#online-password{width:100%;box-sizing:border-box;padding:13px;background:#0d171c;border:1px solid #718087;color:#fff;font-size:16px;margin:12px 0}',
    '#online-hud{position:fixed;z-index:80;top:76px;right:18px;display:none;align-items:center;gap:8px;padding:9px;background:#101a20ef;border:1px solid #c99a55;color:#f0eee7;font:12px Arial;box-shadow:0 8px 28px #0008}',
    '#online-hud button{border:1px solid #c99a55;background:#d6a35f;color:#172128;padding:9px 11px;font-weight:700;cursor:pointer}',
    '#online-hud #online-hud-leave{background:#1b2b32;color:#e8c28c;border-color:#637177}',
    '@media(max-width:600px){#online-hud{top:auto;bottom:18px;left:12px;right:12px;justify-content:center;flex-wrap:wrap}}',
    '#online-overlay{position:fixed;z-index:60;inset:0;display:none;place-items:center;background:#050b10b8;padding:18px}',
    '#online-box{width:min(480px,100%);max-height:90vh;overflow:auto;background:linear-gradient(145deg,#17272f,#101a20);border:1px solid #c99a55;padding:22px;color:#eef3f4;box-shadow:0 20px 70px #000b;font-family:Arial,sans-serif}',
    '#online-box h2{margin:0 0 7px;font-size:23px}#online-box p{color:#aab8bc;font-size:13px;line-height:1.55}',
    '#online-box input{width:100%;padding:12px;background:#0d171c;border:1px solid #52636a;color:#fff;font-size:15px;margin:6px 0 10px;box-sizing:border-box}',
    '#online-box button{border:1px solid #c99a55;background:#d6a35f;color:#172128;padding:11px 14px;font-weight:700;cursor:pointer}',
    '#online-box button.secondary{background:#1b2b32;color:#e8c28c;border-color:#637177}',
    '#online-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '#online-status{margin:12px 0;padding:10px;background:#0d171c;border-left:2px solid #d6a35f;color:#d9e2e3;font-size:12px;line-height:1.5;white-space:pre-line}',
    '#online-roster{font-size:12px;color:#c7d2d3;margin:10px 0;line-height:1.8}',
    '#online-close{float:right}@media(max-width:520px){#online-box{padding:17px}}'
  ].join('');
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const overlay = document.createElement('div'); overlay.id = 'online-overlay';
  overlay.innerHTML = '<section id="online-box"><button id="online-close" class="secondary" type="button">ЗАКРЫТЬ</button><small style="color:#d9ae70;letter-spacing:2px">RESIN OPERATOR ACADEMY · ONLINE</small><h2>Приватный онлайн-цех</h2><p>Комната закрыта паролем. После успешного входа ты сразу появишься в цеху вместе с другими игроками.</p><label for="online-password" style="display:block;color:#d9ae70;font-size:11px;letter-spacing:1px">ПАРОЛЬ КОМНАТЫ</label><input id="online-password" type="password" autocomplete="off" placeholder="Введи пароль"><div id="online-status" role="status">Ожидается пароль.</div><button id="online-join-global" type="button" style="width:100%">ВОЙТИ В ОНЛАЙН-ЦЕХ</button><p style="font-size:10px;color:#84969b;margin-bottom:0">Микрофон включается уже внутри цеха. Браузер запросит разрешение на доступ.</p></section>';
  document.body.appendChild(overlay);
  const hud=document.createElement('div');hud.id='online-hud';hud.innerHTML='<strong id="online-hud-count">ОНЛАЙН: 0 / 6</strong><button id="online-hud-voice" type="button">МИКРОФОН: ВЫКЛ.</button><button id="online-hud-leave" type="button">ВЫЙТИ ИЗ ОНЛАЙНА</button>';document.body.appendChild(hud);
  const $ = id => document.getElementById(id);
  const status = value => { const node=$('online-status');if(node)node.textContent=value; };
  const cleanName = () => getProfile()?.fullName || 'Оператор';
  const wsUrl = () => {
    const desktop = new URLSearchParams(location.search).get('desktop') === '1';
    if (desktop && location.protocol === 'http:') return 'ws://' + location.host + '/multiplayer';
    if (location.protocol === 'https:') return 'wss://' + location.host + '/multiplayer';
    if (location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(location.hostname)) return 'ws://' + location.host + '/multiplayer';
    return 'wss://resin-operator-academy-web-production.up.railway.app/multiplayer';
  };
  function avatar(name) {
    const group = new THREE.Group();
    const shirt = new THREE.MeshStandardMaterial({ color: 0x557c89, roughness: .8 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x39464a, roughness: .9 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xc99778, roughness: .9 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(.48,.68,.28), shirt); torso.position.y=1.12; group.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),skin); head.position.y=1.72; group.add(head);
    for (const x of [-.14,.14]) { const leg=new THREE.Mesh(new THREE.BoxGeometry(.17,.55,.2),pants); leg.position.set(x,.42,0); group.add(leg); }
    const c=document.createElement('canvas'); c.width=512;c.height=96;const ctx=c.getContext('2d');
    ctx.fillStyle='#101a20';ctx.fillRect(0,0,512,96);ctx.strokeStyle='#d5a45e';ctx.lineWidth=4;ctx.strokeRect(2,2,508,92);
    ctx.fillStyle='#f0eee7';ctx.font='bold 32px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name.slice(0,20),256,50);
    const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;
    const label=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false}));label.scale.set(1.8,.34,1);label.position.y=2.15;group.add(label);
    scene.add(group);return group;
  }
  function send(data) { if (socket && socket.readyState===WebSocket.OPEN) socket.send(JSON.stringify(data)); }
  function rosterText() {
    const lines=[]; if(selfId) lines.push('• Вы — '+cleanName());
    for(const p of peers.values()) lines.push('• '+p.name);
    const countNode=$('online-hud-count');if(countNode)countNode.textContent='ОНЛАЙН: '+roomCount+' / 6';
  }
  function removePeer(id) {
    const p=peers.get(id);if(!p)return;if(p.pc)p.pc.close();
    if(p.avatar){scene.remove(p.avatar);p.avatar.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if(m.map)m.map.dispose();m.dispose()})}})}
    if(p.audio)p.audio.remove();peers.delete(id);rosterText();
  }
  async function ensurePeer(id,name) {
    if(peers.has(id))return peers.get(id);
    const p={id,name:name||'Оператор',avatar:avatar(name||'Оператор'),pc:null,audio:null,candidates:[]};peers.set(id,p);rosterText();
    const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]});p.pc=pc;
    const transceiver=pc.addTransceiver('audio',{direction:'sendrecv'});p.sender=transceiver.sender;
    if(localStream&&localStream.getAudioTracks()[0])await p.sender.replaceTrack(localStream.getAudioTracks()[0]);
    pc.onicecandidate=e=>{if(e.candidate)send({type:'signal',to:id,signal:{candidate:e.candidate}})};
    pc.ontrack=e=>{if(!p.audio){p.audio=document.createElement('audio');p.audio.autoplay=true;p.audio.playsInline=true;p.audio.style.display='none';document.body.appendChild(p.audio)}p.audio.srcObject=e.streams[0]||new MediaStream([e.track]);p.audio.play().catch(()=>{})};
    pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')status('Связь с '+p.name+' прервалась. Попробуй переподключиться.')};
    if(selfId&&selfId.localeCompare(id)<0){const offer=await pc.createOffer();await pc.setLocalDescription(offer);send({type:'signal',to:id,signal:{description:pc.localDescription}})}
    return p;
  }
  async function handleSignal(from,signal) {
    const p=await ensurePeer(from,'Оператор');const pc=p.pc;
    if(signal.description){await pc.setRemoteDescription(signal.description);while(p.candidates.length)await pc.addIceCandidate(p.candidates.shift());if(signal.description.type==='offer'){const answer=await pc.createAnswer();await pc.setLocalDescription(answer);send({type:'signal',to:from,signal:{description:pc.localDescription}})}}
    else if(signal.candidate){if(pc.remoteDescription)await pc.addIceCandidate(signal.candidate);else p.candidates.push(signal.candidate)}
  }
  function showRoom(){ $('online-room').style.display='block';rosterText(); }
  function closeSocket() {
    connected=false;if(socket){socket.onclose=null;socket.close();socket=null}
    for(const id of [...peers.keys()])removePeer(id);selfId=null;roomCode=null;
    if(localStream){localStream.getTracks().forEach(t=>t.stop());localStream=null}
    micEnabled=false;friendSession=false;$('online-hud-voice').textContent='МИКРОФОН: ВЫКЛ.';hud.style.display='none';
  }
  function connect(action,password,extra={}) {
    if(socket)closeSocket();status('Подключаемся к серверу…');
    return new Promise((resolve,reject)=>{
    connectResolve=resolve;connectReject=reject;
    socket=new WebSocket(wsUrl());
    socket.onopen=()=>send({type:action,password:password||'',...extra});
    socket.onmessage=async event=>{
      let d;try{d=JSON.parse(event.data)}catch{return}
      if(d.type==='error'){status(d.message||'Не удалось подключиться.');onlineMode=false;if(connectReject){connectReject(new Error(d.message||'Не удалось подключиться.'));connectResolve=null;connectReject=null}closeSocket();return}
      if(d.type==='room-created'||d.type==='room-joined'){selfId=d.id;roomCode=d.room;friendSession=d.room!=='CHEMIA01';onlineMode=true;connected=true;roomCount=Number.isFinite(d.count)?d.count:((d.peers||[]).length+1);for(const p of(d.peers||[])){const peer=await ensurePeer(p.id,p.name);if(p.position)peer.avatar.position.set(p.position.x,0,p.position.z);peer.avatar.rotation.y=Number(p.rotation)||0}if(d.spawnPosition){player.position.set(d.spawnPosition.x,0,d.spawnPosition.z)}hud.style.display='flex';$('online-hud-count').textContent='ОНЛАЙН: '+roomCount+' / 6';overlay.style.display='none';onJoined();if(connectResolve){connectResolve({roomId:roomCode});connectResolve=null;connectReject=null}return}
      if(d.type==='room-count'){roomCount=Number.isFinite(d.count)?d.count:0;rosterText();return}
      if(d.type==='peer-joined'){await ensurePeer(d.id,d.name);return}
      if(d.type==='peer-left'){removePeer(d.id);status('Участник вышел. Комната остаётся открытой.');return}
      if(d.type==='state'){const p=peers.get(d.id);if(p&&d.position){p.avatar.position.set(d.position.x,0,d.position.z);p.avatar.rotation.y=Number(d.rotation)||0}return}
      if(d.type==='signal'){try{await handleSignal(d.from,d.signal||{})}catch(e){console.warn('WebRTC signal error',e)}}
    };
    socket.onerror=()=>{status('Не удалось связаться с сервером. Проверь интернет и попробуй снова.');if(connectReject){connectReject(new Error('Не удалось связаться с сервером.'));connectResolve=null;connectReject=null}};
    socket.onclose=()=>{if(connected)status('Соединение с сервером потеряно.');if(connectReject){connectReject(new Error('Соединение закрыто.'));connectResolve=null;connectReject=null}onlineMode=false;closeSocket()};
    });
  }
  async function toggleMic() {
    if(!connected)return;
    if(!localStream){try{localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});for(const p of peers.values())if(p.sender)await p.sender.replaceTrack(localStream.getAudioTracks()[0]);micEnabled=true;status('Микрофон включён. Проверь, что браузер разрешил доступ к нему.')}catch(e){status('Не удалось включить микрофон. Разреши доступ к микрофону в браузере и повтори.');return}}
    else micEnabled=!micEnabled;
    localStream.getAudioTracks().forEach(t=>{t.enabled=micEnabled});$('online-hud-voice').textContent=micEnabled?'МИКРОФОН: ВКЛ.':'МИКРОФОН: ВЫКЛ.';
  }
  function open(){overlay.style.display='grid';$('online-password').value='';status('Введи пароль, чтобы войти в закрытый цех.');setTimeout(()=>$('online-password').focus(),0)}
  function joinPrivateRoom(){const password=$('online-password').value;if(!password){status('Введи пароль комнаты.');$('online-password').focus();return}onlineMode=true;connect('join-global',password).catch(()=>{})}
  async function inviteFriend(guestId){
    if(connected&&!friendSession)throw new Error('Сначала выйди из общего онлайн-цеха.');
    if(!connected){onlineMode=true;await connect('create-friend-room',null,{position:{x:player.position.x,z:player.position.z}})}
    const response=await fetch('/api/invitations',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({guestId,roomId:roomCode})});
    const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'Не удалось отправить приглашение.');return data;
  }
  async function joinInvite(invitationId){
    if(connected)leave();onlineMode=true;return connect('join-friend-room',null,{invitationId});
  }
  $('online-join-global').addEventListener('click',joinPrivateRoom);
  $('online-password').addEventListener('keydown',e=>{if(e.key==='Enter')joinPrivateRoom()});
  $('online-close').addEventListener('click',()=>{overlay.style.display='none'});
  $('online-hud-voice').addEventListener('click',toggleMic);
  $('online-hud-leave').addEventListener('click',()=>{onlineMode=false;send({type:'leave'});closeSocket();status('Ты покинул онлайн-цех.')});
  const card=document.createElement('button');card.className='menu-card active';card.id='online-card';card.innerHTML='<span class="card-number">06 / СОВМЕСТНО</span><b>Онлайн-режим</b><small>Общий постоянный цех, до 6 игроков и голосовая связь</small><span class="card-action">ВОЙТИ В ОБЩИЙ ОНЛАЙН ↗</span>';card.addEventListener('click',open);
  const grid=document.querySelector('.menu-grid');if(grid)grid.appendChild(card);
  function update(){for(const p of peers.values())p.avatar.visible=!!isActive();if(!connected||!isActive())return;const now=performance.now();if(now-lastStateAt<100)return;lastStateAt=now;send({type:'state',position:{x:Number(player.position.x.toFixed(2)),z:Number(player.position.z.toFixed(2))},rotation:Number(player.rotation.y.toFixed(3))})}
  return {open,update,inviteFriend,joinInvite,leave(){onlineMode=false;if(connected)send({type:'leave'});closeSocket()},isConnected:()=>connected,isFriendSession:()=>friendSession,isOnlineMode:()=>onlineMode};
}
