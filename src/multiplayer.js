export function createMultiplayer({ scene, THREE, player, isActive }) {
  const peers = new Map();
  let socket = null, selfId = null, roomCode = null, localStream = null;
  let micEnabled = false, lastStateAt = 0, connected = false;
  const css = [
    '#online-card{cursor:pointer}',
    '#online-overlay{position:fixed;z-index:60;inset:0;display:none;place-items:center;background:#050b10b8;padding:18px}',
    '#online-box{width:min(480px,100%);max-height:90vh;overflow:auto;background:linear-gradient(145deg,#17272f,#101a20);border:1px solid #c99a55;padding:22px;color:#eef3f4;box-shadow:0 20px 70px #000b;font-family:Arial,sans-serif}',
    '#online-box h2{margin:0 0 7px;font-size:23px}#online-box p{color:#aab8bc;font-size:13px;line-height:1.55}',
    '#online-box input{width:100%;padding:12px;background:#0d171c;border:1px solid #52636a;color:#fff;font-size:15px;margin:6px 0 10px;box-sizing:border-box}',
    '#online-box button{border:1px solid #c99a55;background:#d6a35f;color:#172128;padding:11px 14px;font-weight:700;cursor:pointer}',
    '#online-box button.secondary{background:#1b2b32;color:#e8c28c;border-color:#637177}',
    '#online-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '#online-status{margin:12px 0;padding:10px;background:#0d171c;border-left:2px solid #d6a35f;color:#d9e2e3;font-size:12px;line-height:1.5;white-space:pre-line}',
    '#online-roster{font-size:12px;color:#c7d2d3;margin:10px 0;line-height:1.8}',
    '#online-room-code{font:700 22px monospace;letter-spacing:4px;color:#e8bd7d}',
    '#online-close{float:right}@media(max-width:520px){#online-box{padding:17px}#online-actions{grid-template-columns:1fr}}'
  ].join('');
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const overlay = document.createElement('div'); overlay.id = 'online-overlay';
  overlay.innerHTML = '<section id="online-box"><button id="online-close" class="secondary" type="button">ЗАКРЫТЬ</button><small style="color:#d9ae70;letter-spacing:2px">RESIN OPERATOR ACADEMY · ONLINE</small><h2>Совместная смена</h2><p>Создай закрытую комнату и отправь код друзьям. До 6 операторов, без регистрации.</p><label for="online-name">ТВОЁ ИМЯ В ИГРЕ</label><input id="online-name" maxlength="20" value="Оператор" autocomplete="nickname"><div id="online-actions"><button id="online-create" type="button">СОЗДАТЬ КОМНАТУ</button><button id="online-join" class="secondary" type="button">ВОЙТИ ПО КОДУ</button></div><input id="online-code" maxlength="8" placeholder="КОД КОМНАТЫ" autocomplete="off" style="text-transform:uppercase;letter-spacing:3px"><div id="online-status">Не подключено. Создай комнату или введи код приглашения.</div><div id="online-room" style="display:none"><div style="font-size:10px;color:#93a3a5;letter-spacing:1px">КОД ДЛЯ ДРУЗЕЙ</div><div id="online-room-code"></div><button id="online-copy" class="secondary" type="button" style="margin-top:8px">СКОПИРОВАТЬ ССЫЛКУ</button><div id="online-roster"></div><div id="online-actions"><button id="online-voice" type="button">ВКЛЮЧИТЬ МИКРОФОН</button><button id="online-leave" class="secondary" type="button">ПОКИНУТЬ КОМНАТУ</button></div><button id="online-enter" type="button" style="width:100%;margin-top:10px">ПЕРЕЙТИ В ЦЕХ</button></div><p style="font-size:10px;color:#84969b;margin-bottom:0">Голос работает через разрешение браузера на микрофон. Используй его только если доверяешь участникам комнаты.</p></section>';
  document.body.appendChild(overlay);
  const $ = id => document.getElementById(id);
  const status = value => { $('online-status').textContent = value; };
  const cleanName = () => ($('online-name').value.trim().replace(/[<>]/g, '').slice(0, 20) || 'Оператор');
  const wsUrl = () => {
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
    $('online-roster').textContent=lines.join('\n')+'\n'+(peers.size+1)+' / 6 участников';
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
  function showRoom(){ $('online-room').style.display='block';$('online-room-code').textContent=roomCode||'';$('online-code').value=roomCode||'';rosterText(); }
  function closeSocket() {
    connected=false;if(socket){socket.onclose=null;socket.close();socket=null}
    for(const id of [...peers.keys()])removePeer(id);selfId=null;roomCode=null;
    if(localStream){localStream.getTracks().forEach(t=>t.stop());localStream=null}
    micEnabled=false;$('online-voice').textContent='ВКЛЮЧИТЬ МИКРОФОН';$('online-room').style.display='none';
  }
  function connect(action,code) {
    if(socket)closeSocket();status('Подключаемся к серверу…');socket=new WebSocket(wsUrl());
    socket.onopen=()=>send({type:action,room:code||'',name:cleanName()});
    socket.onmessage=async event=>{
      let d;try{d=JSON.parse(event.data)}catch{return}
      if(d.type==='error'){status(d.message||'Не удалось подключиться.');closeSocket();return}
      if(d.type==='room-created'||d.type==='room-joined'){selfId=d.id;roomCode=d.room;connected=true;status('Подключено. Ожидаем остальных участников. Максимум — 6 человек.');for(const p of(d.peers||[]))await ensurePeer(p.id,p.name);showRoom();return}
      if(d.type==='peer-joined'){await ensurePeer(d.id,d.name);return}
      if(d.type==='peer-left'){removePeer(d.id);status('Участник вышел. Комната остаётся открытой.');return}
      if(d.type==='state'){const p=peers.get(d.id);if(p&&d.position){p.avatar.position.set(d.position.x,0,d.position.z);p.avatar.rotation.y=Number(d.rotation)||0}return}
      if(d.type==='signal'){try{await handleSignal(d.from,d.signal||{})}catch(e){console.warn('WebRTC signal error',e)}}
    };
    socket.onerror=()=>status('Не удалось связаться с сервером. Проверь интернет и попробуй снова.');
    socket.onclose=()=>{if(connected)status('Соединение с сервером потеряно.');closeSocket()};
  }
  async function toggleMic() {
    if(!connected)return;
    if(!localStream){try{localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});for(const p of peers.values())if(p.sender)await p.sender.replaceTrack(localStream.getAudioTracks()[0]);micEnabled=true;status('Микрофон включён. Проверь, что браузер разрешил доступ к нему.')}catch(e){status('Не удалось включить микрофон. Разреши доступ к микрофону в браузере и повтори.');return}}
    else micEnabled=!micEnabled;
    localStream.getAudioTracks().forEach(t=>{t.enabled=micEnabled});$('online-voice').textContent=micEnabled?'ВЫКЛЮЧИТЬ МИКРОФОН':'ВКЛЮЧИТЬ МИКРОФОН';
  }
  function open(){overlay.style.display='grid';const code=new URLSearchParams(location.search).get('room');if(code&&!$('online-code').value)$('online-code').value=code.toUpperCase()}
  $('online-create').addEventListener('click',()=>connect('create'));
  $('online-join').addEventListener('click',()=>{const code=$('online-code').value.trim().toUpperCase();if(!/^[A-F0-9]{8}$/.test(code)){status('Код должен состоять из 8 символов.');return}connect('join',code)});
  $('online-close').addEventListener('click',()=>{overlay.style.display='none'});
  $('online-voice').addEventListener('click',toggleMic);
  $('online-leave').addEventListener('click',()=>{send({type:'leave'});closeSocket();status('Ты покинул комнату.')});
  $('online-copy').addEventListener('click',async()=>{const base=location.protocol==='file:'||['localhost','127.0.0.1'].includes(location.hostname)?'https://resin-operator-academy-web-production.up.railway.app/':location.origin+location.pathname;const link=base+'?room='+roomCode;try{await navigator.clipboard.writeText(link);status('Ссылка-приглашение скопирована. Отправь её друзьям.')}catch{$('online-code').value=link;$('online-code').select();status('Скопируй выделенную ссылку вручную.')}});
  $('online-enter').addEventListener('click',()=>{overlay.style.display='none';const a=document.querySelector('#open-workshop'),b=document.querySelector('#enter');if(a&&a.offsetParent)a.click();if(b&&b.offsetParent)b.click()});
  const card=document.createElement('button');card.className='menu-card active';card.id='online-card';card.innerHTML='<span class="card-number">06 / СОВМЕСТНО</span><b>Онлайн-режим</b><small>Закрытые комнаты, до 6 игроков и голосовая связь</small><span class="card-action">СОЗДАТЬ КОМНАТУ ↗</span>';card.addEventListener('click',open);
  const grid=document.querySelector('.menu-grid');if(grid)grid.appendChild(card);
  const initialRoom=new URLSearchParams(location.search).get('room');if(initialRoom){$('online-code').value=initialRoom.toUpperCase();status('Открыта ссылка-приглашение. Введи имя и нажми «Войти по коду».')}
  function update(){for(const p of peers.values())p.avatar.visible=!!isActive();if(!connected||!isActive())return;const now=performance.now();if(now-lastStateAt<100)return;lastStateAt=now;send({type:'state',position:{x:Number(player.position.x.toFixed(2)),z:Number(player.position.z.toFixed(2))},rotation:Number(player.rotation.y.toFixed(3))})}
  return {open,update,leave(){if(connected)send({type:'leave'});closeSocket()},isConnected:()=>connected};
}
