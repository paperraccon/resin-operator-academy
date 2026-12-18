import { rawMaterials, rawMaterialById, rawMaterialSourceStatus } from './raw-materials.js';

export function createIbcSorting(scene, THREE, camera, helpers) {
  const { box, cyl, pipe } = helpers;
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa6a8, metalness: .78, roughness: .34 });
  const plastic = new THREE.MeshStandardMaterial({ color: 0xdce3df, roughness: .42 });
  const liquid = new THREE.MeshStandardMaterial({ color: 0x8caaa2, transparent: true, opacity: .48, roughness: .22 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x778b90, metalness: .72, roughness: .3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x27343a, metalness: .45, roughness: .55 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xd7a45e, emissive: 0x4a2d0a, roughness: .4 });
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0xd5a45e, roughness: .55 });
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

  const hitTargets = [];
  const slots = [];
  const cageGeometry = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.05,1.15,1.05));
  const cageMaterial = new THREE.LineBasicMaterial({color:0xadb8b7});
  const bodyGeometry = new THREE.BoxGeometry(.91,1.0,.91);
  const topGeometry = new THREE.BoxGeometry(.91,.08,.91);
  const palletGeometry = new THREE.BoxGeometry(1.16,.16,1.16);
  const hitGeometry = new THREE.BoxGeometry(1.6,2.1,1.6);
  const tanks = new Map();
  const uiStyle = document.createElement('style');
  uiStyle.textContent = `
  #ibc-hud{position:absolute;z-index:5;left:24px;top:92px;width:min(350px,calc(100vw - 48px));padding:15px 17px;background:rgba(10,20,26,.94);border:1px solid #d6a35f88;box-shadow:0 12px 32px #0007;display:none;pointer-events:none}
  #ibc-hud .ibc-kicker{font:9px 'IBM Plex Mono';letter-spacing:1.4px;color:#d7aa6a}
  #ibc-hud h3{font:700 15px Manrope,Arial;margin:7px 0 10px}
  #ibc-hud table{width:100%;border-collapse:collapse;font:10px Manrope,Arial}
  #ibc-hud td{padding:5px 3px;border-top:1px solid #ffffff18;color:#b9c6c7}
  #ibc-hud td:last-child{text-align:right;color:#eef3f4}
  #ibc-hud .ibc-note{font:9px/1.55 Manrope,Arial;color:#d9b77f;margin-top:9px}
  #ibc-status{position:absolute;z-index:5;right:24px;top:92px;width:min(300px,calc(100vw - 48px));padding:14px 16px;background:rgba(10,20,26,.92);border:1px solid #cadada33;display:none;pointer-events:none}
  #ibc-status b{display:block;font:10px 'IBM Plex Mono';color:#e1b978;letter-spacing:1px}
  #ibc-status p{font:10px/1.6 Manrope,Arial;color:#c0cccd;margin:7px 0 0}
  #ibc-status .ibc-progress{height:4px;background:#ffffff20;margin-top:10px;overflow:hidden}
  #ibc-status .ibc-progress i{display:block;height:100%;width:0;background:#d6a35f;transition:width .15s}
  #ibc-message{position:absolute;z-index:6;left:50%;bottom:82px;transform:translateX(-50%);max-width:min(620px,90vw);padding:10px 15px;background:#0b151de8;border:1px solid #d6a35f77;color:#f0d7ae;font:10px/1.5 'IBM Plex Mono';text-align:center;display:none;pointer-events:none}
  @media(max-width:700px){#ibc-hud{left:10px;top:72px;width:min(300px,calc(100vw - 20px));padding:11px 12px}#ibc-hud h3{font-size:13px}#ibc-hud table{font-size:9px}#ibc-status{right:10px;top:auto;bottom:165px;width:min(220px,calc(100vw - 20px));padding:10px}#ibc-message{bottom:145px;font-size:8px}}
  `;
  document.head.append(uiStyle);

  const hud = document.createElement('aside');
  hud.id = 'ibc-hud';
  hud.innerHTML = '<div class="ibc-kicker">КАРТОЧКА IBC · СПРАВОЧНЫЕ СВОЙСТВА</div><h3 id="ibc-card-title">IBC-000</h3><table><tbody id="ibc-props"></tbody></table><div class="ibc-note" id="ibc-note"></div>';
  document.querySelector('#app').append(hud);
  const status = document.createElement('aside');
  status.id = 'ibc-status';
  status.innerHTML = '<b id="ibc-stage">СОРТИРОВКА IBC</b><p id="ibc-stage-text"></p><div class="ibc-progress"><i id="ibc-progress-fill"></i></div>';
  document.querySelector('#app').append(status);
  const message = document.createElement('div');
  message.id = 'ibc-message';
  document.querySelector('#app').append(message);

  let active = false;
  let queue = [];
  let completed = 0;
  let errors = 0;
  let current = null;
  let hovered = null;
  let selectedDestination = null;
  let phase = 'inspect';
  let transferTimer = 0;
  let hose = null;
  let messageTimer = 0;
  let targetPump = null;
  let hasStarted = false;
  let lastHoverId = '';

  const say = (text) => {
    message.textContent = text;
    message.style.display = 'block';
    messageTimer = 4;
  };
  const setStage = (title, text) => {
    document.querySelector('#ibc-stage').textContent = title;
    document.querySelector('#ibc-stage-text').textContent = text;
    document.querySelector('#ibc-progress-fill').style.width = (completed / 200 * 100) + '%';
  };
  const showMaterial = (ibc) => {
    const item = rawMaterialById[ibc.materialId];
    document.querySelector('#ibc-card-title').textContent = ibc.id + ' · НЕИЗВЕСТНОЕ СЫРЬЁ';
    const rows = [
      ['pH', format(item.properties.ph)],
      ['Плотность', format(item.properties.density)],
      ['Вязкость', format(item.properties.viscosity)],
      ['Цвет', item.properties.color || 'Нет подтверждённых данных'],
      ['Запах', 'Не используется для идентификации']
    ];
    const body = document.querySelector('#ibc-props');
    body.replaceChildren();
    for (const [label, value] of rows) {
      const tr = document.createElement('tr');
      const a = document.createElement('td'); a.textContent = label;
      const b = document.createElement('td'); b.textContent = value;
      tr.append(a, b); body.append(tr);
    }
    const note = item.status === 'needs-product-identity'
      ? 'Недостаточно данных для надёжной идентификации. Правильное решение в тренажёре — отправить IBC в КАРАНТИН.'
      : item.status === 'provisional-grade'
        ? 'ВНИМАНИЕ: данные предварительные и относятся к одному варианту продукта. В реальной работе требуется сверка марки.'
        : rawMaterialSourceStatus[item.status] + '. Учебная база не заменяет паспорт партии.';
    document.querySelector('#ibc-note').textContent = note;
    hud.style.display = 'block';
  };
  const hideMaterial = () => { hud.style.display = 'none'; };

  function format(p) {
    if (!p) return 'Нет подтверждённых данных';
    if (p.value !== undefined) return (p.comparator === 'меньше' ? '< ' : '') + p.value + (p.unit ? ' ' + p.unit : '') + (p.condition ? ' · ' + p.condition : '');
    if (p.min !== undefined && p.max !== undefined) return p.min + '–' + p.max + (p.unit ? ' ' + p.unit : '') + (p.condition ? ' · ' + p.condition : '');
    return 'Нет подтверждённых данных';
  }

  function makeTextPlane(text, width = 1.25, height = .28) {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 112;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#17242a'; ctx.fillRect(0,0,512,112);
    ctx.strokeStyle = '#d5a45e'; ctx.lineWidth = 5; ctx.strokeRect(3,3,506,106);
    ctx.fillStyle = '#f2eee5'; ctx.font = 'bold 34px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text,256,57,480);
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,height), new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));
    return mesh;
  }

  function buildYard() {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(27,.18,29), new THREE.MeshStandardMaterial({color:0x626e70,roughness:.9}));
    slab.position.set(-15,.04,36); slab.receiveShadow = true; root.add(slab);
    for(let i=0;i<8;i++){
      const x=-25+i*2.7;
      const line = new THREE.Mesh(new THREE.BoxGeometry(.045,.012,21.5), amber);
      line.position.set(x,.14,37.5); root.add(line);
    }
    const title = makeTextPlane('ПЛОЩАДКА СОРТИРОВКИ IBC',5.8,.52);
    title.position.set(-15,4.8,24.8); root.add(title);

    for(let i=0;i<64;i++){
      const row=Math.floor(i/8), col=i%8;
      const pos=new THREE.Vector3(-25+col*2.7,.0,28+row*2.7);
      slots.push({index:i,position:pos,group:null,ibc:null});
    }
    resetIbcSlots();

    // Sixteen receiving tanks, one per named material, plus a quarantine station.
    rawMaterials.forEach((item,index)=>{
      const col=index%4,row=Math.floor(index/4);
      const x=-22.2+col*3.05,z=15.3+row*2.65;
      const group=new THREE.Group(); group.position.set(x,0,z); root.add(group);
      cyl(group,'receiving tank shell',.68,.68,1.55,[0,.92,0],tankMat,20);
      const fillMesh=new THREE.Mesh(new THREE.CylinderGeometry(.56,.56,1.42,16),liquid); fillMesh.position.y=.18; fillMesh.scale.y=.001; group.add(fillMesh);
      const rim=new THREE.Mesh(new THREE.TorusGeometry(.68,.045,6,24),metal); rim.rotation.x=Math.PI/2; rim.position.y=1.7; group.add(rim);
      const label=makeTextPlane(item.name,1.65,.32); label.position.set(0,2.05,.72); group.add(label);
      const hit=box(group,'receiving tank target',[1.9,2.7,1.8],[0,1.2,0],hitMat,false);
      hit.userData.sortTarget={kind:'tank',materialId:item.id,name:item.name,group};
      hitTargets.push(hit); tanks.set(item.id,{group,fill:0,fillMesh});
    });
    const qGroup=new THREE.Group(); qGroup.position.set(-8.1,0,20.6); root.add(qGroup);
    box(qGroup,'quarantine base',[2.3,.22,1.8],[0,.12,0],dark);
    box(qGroup,'quarantine container',[1.8,1.65,1.4],[0,1.0,0],amber);
    const qLabel=makeTextPlane('КАРАНТИН',1.8,.36); qLabel.position.set(0,2.0,.72); qGroup.add(qLabel);
    const qHit=box(qGroup,'quarantine target',[2.5,2.8,2.1],[0,1.2,0],hitMat,false);
    qHit.userData.sortTarget={kind:'quarantine',name:'КАРАНТИН',group:qGroup}; hitTargets.push(qHit);

    const pumpGroup=new THREE.Group(); pumpGroup.position.set(-3.0,0,20.6); root.add(pumpGroup);
    box(pumpGroup,'pump skid',[2.4,.18,1.4],[0,.1,0],dark);
    box(pumpGroup,'pump motor',[.8,.7,.75],[-.55,.56,0],metal);
    cyl(pumpGroup,'pump housing',.42,.42,.55,[.48,.57,0],tankMat,20,[0,0,Math.PI/2]);
    cyl(pumpGroup,'pump flange',.26,.26,.12,[.8,.57,0],dark,16,[0,0,Math.PI/2]);
    const wheel=new THREE.Mesh(new THREE.TorusGeometry(.22,.035,6,20),amber); wheel.position.set(-.55,1.03,0); pumpGroup.add(wheel);
    const pHit=box(pumpGroup,'pump target',[2.8,2,2],[0,.9,0],hitMat,false);
    pHit.userData.sortTarget={kind:'pump',name:'УЧЕБНЫЙ НАСОС',group:pumpGroup}; hitTargets.push(pHit);
    targetPump=pumpGroup;
  }

  function disposeIbcGroup(group) {
    group?.traverse(object => {
      const mat = object.material;
      if (mat?.map) { mat.map.dispose(); mat.dispose(); }
    });
  }

  function resetIbcSlots() {
    const shuffled = [];
    for(let i=0;i<200;i++) shuffled.push({id:'IBC-'+String(i+1).padStart(3,'0'),materialId:rawMaterials[i%rawMaterials.length].id});
    for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
    queue = shuffled.slice();
    for(const slot of slots) {
      if(slot.group){root.remove(slot.group);disposeIbcGroup(slot.group);}
      slot.group=null; slot.ibc=null;
    }
    for(let i=hitTargets.length-1;i>=0;i--) {
      if(hitTargets[i].userData.sortTarget?.kind==='ibc') hitTargets.splice(i,1);
    }
    for(const slot of slots) spawnIbc(slot,queue.shift(),cageGeometry,cageMaterial,bodyGeometry,topGeometry,palletGeometry,hitGeometry);
  }

  function spawnIbc(slot,data,cageGeometry,cageMaterial,bodyGeometry,topGeometry,palletGeometry,hitGeometry) {
    if(!data) return;
    const group=new THREE.Group(); group.position.copy(slot.position); root.add(group);
    const pallet=new THREE.Mesh(palletGeometry,dark); pallet.position.y=.12; group.add(pallet);
    const body=new THREE.Mesh(bodyGeometry,plastic); body.position.y=.72; body.castShadow=true; group.add(body);
    const fill=new THREE.Mesh(new THREE.BoxGeometry(.88,.62,.88),liquid); fill.position.y=.55; group.add(fill);
    const top=new THREE.Mesh(topGeometry,plastic); top.position.y=1.26; group.add(top);
    const cage=new THREE.LineSegments(cageGeometry,cageMaterial); cage.position.y=.72; group.add(cage);
    const label=makeTextPlane(data.id,.48,.15); label.position.set(0,.82,.54); group.add(label);
    const hit=new THREE.Mesh(hitGeometry,hitMat); hit.position.y=.72; group.add(hit);
    const ibc={...data,group,slot,done:false};
    hit.userData.sortTarget={kind:'ibc',ibc};
    hitTargets.push(hit);
    slot.group=group; slot.ibc=ibc;
  }

  buildYard();

  function removeHose() {
    if(hose){root.remove(hose);hose.geometry.dispose();hose=null;}
  }
  function connectHose(ibc,tank) {
    removeHose();
    const a=ibc.group.position.clone().add(new THREE.Vector3(0,1.2,.35));
    const b=tank.group.position.clone().add(new THREE.Vector3(0,1.2,.5));
    const mid=a.clone().lerp(b,.5); mid.y+=1.0;
    const curve=new THREE.CatmullRomCurve3([a,mid,b]);
    hose=new THREE.Mesh(new THREE.TubeGeometry(curve,24,.045,7,false),hoseMat);
    hose.castShadow=true; root.add(hose);
  }

  function near(target, limit=4.2) {
    if(!target) return false;
    const p=target.kind==='ibc'?target.ibc.group.position:target.group.position;
    return camera.position.distanceTo(new THREE.Vector3(p.x, camera.position.y, p.z))<=limit;
  }

  function pick(raycaster,center) {
    if(!active) return null;
    raycaster.setFromCamera(center,camera);
    const hit=raycaster.intersectObjects(hitTargets,false)[0];
    hovered=hit?.object.userData.sortTarget||null;
    if(hovered?.kind==='ibc' && near(hovered)) showMaterial(hovered.ibc);
    else hideMaterial();
    if(!hovered) return null;
    const label=hovered.kind==='ibc'?hovered.ibc.id:hovered.name;
    return {title:label,object:hovered};
  }

  function interact() {
    if(!active) return false;
    if(!hovered){say('Наведи прицел на объект. Для взаимодействия подойди ближе.');return true;}
    if(!near(hovered)){say('Подойди ближе к выбранному объекту.');return true;}
    if(phase==='inspect'){
      if(hovered.kind!=='ibc'){say('Сначала выбери один из IBC на площадке.');return true;}
      current=hovered.ibc;
      phase='tank';
      setStage('ШАГ 1 / 3 · ВЫБОР ЁМКОСТИ', 'Изучи карточку IBC, затем наведи прицел на подходящую приёмную ёмкость и нажми E.');
      say('IBC выбран. Определи сырьё по свойствам и выбери соответствующую ёмкость. Запах не используй.');
      return true;
    }
    if(phase==='tank'){
      if(hovered.kind!=='tank' && hovered.kind!=='quarantine'){say('Теперь выбери приёмную ёмкость или КАРАНТИН.');return true;}
      const item=rawMaterialById[current.materialId];
      const needsQuarantine=item.status==='needs-product-identity';
      const correct=needsQuarantine?hovered.kind==='quarantine':(hovered.kind==='tank'&&hovered.materialId===current.materialId);
      if(!correct){errors++;say('Неверный выбор. Перепроверь характеристики. Ошибка №'+errors+'.');return true;}
      selectedDestination=hovered;
      if(hovered.kind==='quarantine'){
        say('IBC направлен в карантин. Теперь подойди к самому IBC и подключи к нему учебный шланг.');
      } else {
        say('Ёмкость выбрана верно. Теперь подойди к самому IBC и подключи к нему учебный шланг.');
      }
      phase='connect-ibc';
      setStage('ШАГ 2 / 4 · ПОДКЛЮЧЕНИЕ К IBC', 'Подойди к выбранному IBC, наведи прицел на него и нажми E.');
      return true;
    }
    if(phase==='connect-ibc'){
      if(hovered.kind!=='ibc' || hovered.ibc!==current){say('Нужно подключить шланг именно к выбранному IBC.');return true;}
      phase='connect-destination';
      say('Шланг подключён к IBC. Теперь подойди к выбранной приёмной ёмкости и подключи второй конец.');
      setStage('ШАГ 3 / 4 · ПОДКЛЮЧЕНИЕ К ПРИЁМНИКУ', 'Подойди к выбранной ёмкости и нажми E.');
      return true;
    }
    if(phase==='connect-destination'){
      const sameTarget=hovered.kind===selectedDestination.kind && (hovered.kind==='tank'?hovered.materialId===selectedDestination.materialId:hovered.kind==='quarantine');
      if(!sameTarget){say('Подключи второй конец шланга к той ёмкости, которую выбрал ранее.');return true;}
      connectHose(current,selectedDestination);
      phase='pump';
      say('Оба конца шланга подключены. Теперь подойди к учебному насосу и запусти его.');
      setStage('ШАГ 4 / 4 · ЗАПУСК НАСОСА', 'Подойди к учебному насосу и нажми E.');
      return true;
    }
    if(phase==='pump'){
      if(hovered.kind!=='pump'){say('Подойди к учебному насосу и нажми E.');return true;}
      phase='transfer';
      transferTimer=3.2;
      setStage('УЧЕБНЫЙ ПЕРЕЛИВ', 'Идёт условная анимация перелива. Это не моделирование реального режима насоса.');
      say('Учебный насос запущен. Дождись завершения анимации.');
      return true;
    }
    if(phase==='transfer'){say('Перелив уже выполняется. Дождись завершения.');return true;}
    return true;
  }

  function finishTransfer() {
    if(!current) return;
    const item=rawMaterialById[current.materialId];
    if(item.status!=='needs-product-identity'){
      const dest=tanks.get(current.materialId);
      if(dest){dest.fill=Math.min(1,dest.fill+.08);dest.fillMesh.scale.y=dest.fill;dest.fillMesh.position.y=.18+.71*dest.fill;}
    }
    const slot=current.slot;
    root.remove(current.group);
    disposeIbcGroup(current.group);
    for(let i=hitTargets.length-1;i>=0;i--){
      if(hitTargets[i].userData.sortTarget?.kind==='ibc'&&hitTargets[i].userData.sortTarget.ibc===current) hitTargets.splice(i,1);
    }
    completed++;
    current=null; hovered=null; selectedDestination=null;
    removeHose();
    const next=queue.shift();
    if(next){
      spawnIbc(slot,next,cageGeometry,cageMaterial,bodyGeometry,topGeometry,palletGeometry,hitGeometry);
    } else {
      slot.ibc=null; slot.group=null;
    }
    phase='inspect';
    hideMaterial();
    setStage(completed>=200?'СЕССИЯ ЗАВЕРШЕНА':'СОРТИРОВКА IBC',completed>=200?'Все 200 IBC обработаны. Ошибок: '+errors+'.':'Завершено '+completed+' из 200 · Ошибок: '+errors+'. На площадке остаётся до 64 IBC.');
    say(completed>=200?'Все 200 IBC обработаны. Ошибок: '+errors+'.':'IBC обработан. Осмотри следующий контейнер.');
  }

  function update(dt) {
    if(!active) return;
    if(messageTimer>0){messageTimer-=dt;if(messageTimer<=0)message.style.display='none';}
    if(phase==='transfer'){
      transferTimer-=dt;
      document.querySelector('#ibc-stage-text').textContent='Условная анимация перелива: '+Math.max(0,transferTimer).toFixed(1)+' с';
      if(transferTimer<=0)finishTransfer();
    }
  }

  function start() {
    if(hasStarted) resetIbcSlots();
    hasStarted=true;
    active=true; root.visible=true; completed=0; errors=0; current=null; hovered=null; selectedDestination=null; phase='inspect'; transferTimer=0;
    status.style.display='block'; hud.style.display='none'; message.style.display='none';
    setStage('СОРТИРОВКА IBC · 0 / 200','На площадке 64 IBC. Осмотри контейнер, определи сырьё, выбери ёмкость, подключи шланг и запусти учебный насос.');
    say('Найди IBC, наведи на него прицел и нажми E. WASD — движение, мышь — обзор.');
  }
  function stop() {
    active=false; root.visible=false; status.style.display='none'; hud.style.display='none'; message.style.display='none';
    removeHose(); current=null; hovered=null; selectedDestination=null; phase='inspect';
  }
  function getActive(){return active;}
  return {start,stop,pick,interact,update,getActive};
}
