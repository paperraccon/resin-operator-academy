import * as THREE from 'three';
import './style.css';
import { initTheory, getCompletedLessons, setCompletedLessons } from './theory.js';
import './mission.js';
import { createPlant } from './plant.js';
import { createIbcConsole } from './ibc-console.js';
import { createMultiplayer } from './multiplayer.js';
import { initAuthGate } from './auth.js';
import { initFriendSystem } from './friends.js';

let currentProfile = null, friendSystem = null;
initAuthGate({ onAuthenticated: async profile => { currentProfile = profile; await loadGameProgress(); friendSystem?.start(); }, onBeforeLogout: async () => { friendSystem?.stop(); const saved = await saveGameProgress(); multiplayer?.leave(); currentProfile = null; return saved; } });

// Procedural geometry keeps the first prototype lightweight: no large model downloads.
const app=document.querySelector('#app');
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9aa8aa);
scene.fog=new THREE.Fog(0x9aa8aa,65,220);
const camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.1,280);
camera.position.set(0,1.68,13);
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.setSize(innerWidth,innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio,1.15));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
app.insertBefore(renderer.domElement,app.firstChild);

const material=(color,metalness=0,roughness=.6)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
const M={concrete:material(0x606a6b,.12,.9),steel:material(0x9ba7a8,.82,.28),dark:material(0x303d42,.72,.4),paint:material(0x657d83,.55,.4),yellow:material(0xd5a13e,.25,.48),blue:material(0x557c89,.45,.36),orange:material(0xb8753b,.38,.42),white:material(0xd6dedc,.12,.55),black:material(0x171f22,.25,.55)};
scene.add(new THREE.HemisphereLight(0xdce9ed,0x384347,1.35));
const sun=new THREE.DirectionalLight(0xffe6c6,2.1);sun.position.set(-12,22,10);sun.castShadow=true;sun.shadow.mapSize.set(768,768);sun.shadow.camera.left=-90;sun.shadow.camera.right=90;sun.shadow.camera.top=90;sun.shadow.camera.bottom=-90;scene.add(sun);
const fill=new THREE.DirectionalLight(0xb4d5e0,.8);fill.position.set(15,12,-15);scene.add(fill);
for(const [x,z,power] of [[-10,-7,48],[0,-7,55],[10,-7,48],[-10,8,35],[10,8,35]]){const l=new THREE.PointLight(0xffdfb1,power,18,2);l.position.set(x,7.2,z);scene.add(l)}

function box(parent,name,size,pos,mat,shadow=true){const o=new THREE.Mesh(new THREE.BoxGeometry(...size),mat);o.name=name;o.position.set(...pos);o.castShadow=shadow;o.receiveShadow=shadow;parent.add(o);return o}
function cyl(parent,name,rt,rb,h,pos,mat,segments=24,rot=[0,0,0]){const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,segments),mat);o.name=name;o.position.set(...pos);o.rotation.set(...rot);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function pipe(parent,pts,r,mat){const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)));const o=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(12,pts.length*7),r,7,false),mat);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function plate(parent,text,pos){const c=document.createElement('canvas');c.width=384;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#18252b';ctx.fillRect(0,0,384,96);ctx.strokeStyle='#d5a35e';ctx.lineWidth=4;ctx.strokeRect(3,3,378,90);ctx.fillStyle='#f0eee7';ctx.font='bold 40px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,192,50);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const o=new THREE.Mesh(new THREE.PlaneGeometry(1.05,.26),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));o.position.set(...pos);parent.add(o)}
const floor=new THREE.Mesh(new THREE.PlaneGeometry(180,140),M.concrete);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(180,90,0x899496,0x707b7d);grid.position.y=.012;grid.material.transparent=true;grid.material.opacity=.16;scene.add(grid);

const inspectables=[];
function register(hit,data){hit.userData.inspect=data;inspectables.push(hit)}
function makeReactor(x,z,id){
 const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
 cyl(g,'reactor shell',1.22,1.22,3.25,[0,3.02,0],M.steel,40);
 const top=new THREE.Mesh(new THREE.SphereGeometry(1.22,28,12,0,Math.PI*2,0,Math.PI/2),M.steel);top.position.y=4.645;top.castShadow=true;g.add(top);
 const bottom=new THREE.Mesh(new THREE.SphereGeometry(1.22,28,12,0,Math.PI*2,Math.PI/2,Math.PI/2),M.steel);bottom.position.y=1.395;g.add(bottom);
 cyl(g,'drive neck',.27,.27,.5,[0,5.25,0],M.dark);
 cyl(g,'agitator motor',.36,.36,.68,[0,5.82,0],M.paint);
 cyl(g,'motor cap',.2,.2,.12,[0,6.22,0],M.dark);
 for(const y of [1.65,4.45]){const ring=new THREE.Mesh(new THREE.TorusGeometry(1.23,.04,7,40),M.dark);ring.rotation.x=Math.PI/2;ring.position.y=y;g.add(ring)}
 cyl(g,'sight glass frame',.15,.15,.1,[0,3.05,1.23],M.dark,20,[Math.PI/2,0,0]);
 const sight=cyl(g,'sight glass',.095,.095,.105,[0,3.05,1.29],new THREE.MeshPhysicalMaterial({color:0x9ac4c8,transparent:true,opacity:.45,roughness:.12}),20,[Math.PI/2,0,0]);
 for(let a=0;a<4;a++){const ang=a*Math.PI/2;box(g,'support leg',[.17,1.05,.17],[Math.cos(ang)*.86,.62,Math.sin(ang)*.86],M.dark);box(g,'foot plate',[.38,.12,.38],[Math.cos(ang)*.86,.08,Math.sin(ang)*.86],M.black)}
 pipe(g,[[1.18,4.5,0],[1.55,4.5,0],[1.55,5.5,0],[2.25,5.5,0]],.085,M.blue);
 pipe(g,[[-1.18,2.15,0],[-1.6,2.15,0],[-1.6,1.1,0],[-2.2,1.1,0]],.095,M.orange);
 plate(g,id,[0,4.0,1.24]);
 const hit=box(g,'inspect target',[2.7,5.8,2.7],[0,3.1,0],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);register(hit,{title:'Реактор '+id,type:'РЕАКТОР ПЕРИОДИЧЕСКОГО ДЕЙСТВИЯ',id,description:'Вертикальный аппарат с верхним приводом, теплообменной рубашкой, опорами, смотровым элементом и технологическими патрубками. Геометрия предназначена для знакомства с внешней компоновкой.'})
}
makeReactor(-6,-3,'R-101');makeReactor(1,-3,'R-102');

function makeTank(x,z,id){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);cyl(g,'storage vessel',.8,.8,2.55,[0,1.55,0],M.paint,32);const dome=new THREE.Mesh(new THREE.SphereGeometry(.8,24,12,0,Math.PI*2,0,Math.PI/2),M.paint);dome.position.y=2.825;g.add(dome);cyl(g,'tank neck',.16,.16,.3,[0,3.1,0],M.dark);for(let a=0;a<3;a++){const q=a*Math.PI*2/3;box(g,'tank support',[.14,.6,.14],[Math.cos(q)*.55,.3,Math.sin(q)*.55],M.dark)}pipe(g,[[.75,.9,0],[1.1,.9,0],[1.1,.3,0],[1.7,.3,0]],.055,M.blue);plate(g,id,[0,2.0,.81]);const hit=box(g,'tank target',[1.9,3.7,1.9],[0,1.6,0],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);register(hit,{title:'Ёмкость '+id,type:'ЁМКОСТЬ ХРАНЕНИЯ',id,description:'Вертикальная учебная ёмкость с опорами, верхним патрубком и условной обвязкой. Показана для ориентации в производственной зоне.'})}
makeTank(8,-5,'V-201');makeTank(11,-5,'V-202');

function makePump(x,z,id){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);box(g,'pump skid',[2,.2,1],[0,.16,0],M.dark);box(g,'electric motor',[.72,.68,.62],[-.45,.58,0],M.paint);cyl(g,'fan cover',.25,.25,.07,[-.45,.58,.33],M.black,20,[Math.PI/2,0,0]);cyl(g,'pump housing',.38,.38,.48,[.43,.58,0],M.steel,28,[0,0,Math.PI/2]);cyl(g,'flange',.27,.27,.1,[.7,.58,0],M.dark,20,[0,0,Math.PI/2]);pipe(g,[[-.45,.92,0],[-.45,1.25,0],[.45,1.25,0],[.45,.95,0]],.05,M.orange);plate(g,id,[0,1.1,.49]);const hit=box(g,'pump target',[2,1.6,1.5],[0,.8,0],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);register(hit,{title:'Насос '+id,type:'НАСОСНЫЙ АГРЕГАТ',id,description:'Учебная модель насосного агрегата: электродвигатель, корпус насоса, фланцевое соединение и короткий участок обвязки.'})}
makePump(-5,5,'P-301');makePump(1,5,'P-302');

function buildHall(){
 box(scene,'rear wall',[52,10,.35],[0,5,-18],material(0x48565a,.1,.9),false);
 box(scene,'left wall',[.35,10,36],[-26,5,0],material(0x4b595c,.1,.9),false);
 for(const x of [-23,-15,-7,1,9,17,25])for(const z of [-15,-5,5,15]){box(scene,'steel column',[.24,9,.24],[x,4.5,z],M.dark);box(scene,'column base',[.52,.16,.52],[x,.08,z],M.black)}
 for(const z of [-15,-5,5,15]){box(scene,'roof beam',[52,.22,.28],[0,9.1,z],M.dark);for(let x=-24;x<=24;x+=4)box(scene,'roof brace',[.14,.6,.14],[x,8.65,z],M.paint)}
 box(scene,'service platform',[17,.2,2.2],[-2,4.2,-3],M.dark);
 for(let x=-10;x<=6;x+=2)box(scene,'safety rail post',[.08,1,.08],[x,4.8,-4.05],M.yellow);
 box(scene,'safety handrail',[16.2,.07,.07],[-2,5.3,-4.05],M.yellow);
 for(let i=0;i<8;i++)box(scene,'stair tread',[1,.12,.34],[7.1,.28+i*.45,-1.7-i*.23],M.dark);
 pipe(scene,[[6.6,.2,-1.7],[6.6,4.4,-3.6]],.04,M.yellow);pipe(scene,[[7.7,.2,-1.7],[7.7,4.4,-3.6]],.04,M.yellow);
 for(const z of [-11,0,10]){box(scene,'rack post',[.16,4.5,.16],[-13,2.25,z],M.dark);box(scene,'rack post',[.16,4.5,.16],[14,2.25,z],M.dark);box(scene,'rack beam',[27,.14,.18],[.5,4.45,z],M.dark)}
}
buildHall();
pipe(scene,[[-24,7.5,-11],[-12,7.5,-11],[0,7.5,-11],[12,7.5,-11],[24,7.5,-11]],.11,M.blue);
pipe(scene,[[-24,7.05,-10.4],[-12,7.05,-10.4],[0,7.05,-10.4],[12,7.05,-10.4],[24,7.05,-10.4]],.085,M.orange);
pipe(scene,[[-13,4.8,0],[-13,6.5,0],[-4,6.5,0],[5,6.5,0],[14,6.5,0]],.1,M.steel);
pipe(scene,[[14,6.5,0],[14,5.8,-5],[14,4.8,-5]],.1,M.blue);

function valve(x,y,z,id){const g=new THREE.Group();g.position.set(x,y,z);scene.add(g);cyl(g,'valve body',.16,.16,.36,[0,0,0],M.yellow,18,[Math.PI/2,0,0]);cyl(g,'valve stem',.035,.035,.35,[0,.25,0],M.dark,10);const wheel=new THREE.Mesh(new THREE.TorusGeometry(.21,.03,7,20),M.yellow);wheel.position.y=.48;g.add(wheel);box(g,'wheel spoke',[.38,.03,.03],[0,.48,0],M.yellow);const hit=box(g,'valve target',[.8,1,.7],[0,.22,0],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);register(hit,{title:'Клапан '+id,type:'ЗАПОРНАЯ АРМАТУРА',id,description:'Визуальная модель запорной арматуры с корпусом, штоком и маховиком. В этой версии открывается только справочная карточка.'})}
valve(-10,6.8,-11,'HV-11');valve(5,6.8,-11,'HV-12');valve(14,6.1,0,'HV-21');

function gauge(x,y,z,id){const g=new THREE.Group();g.position.set(x,y,z);scene.add(g);cyl(g,'gauge case',.26,.26,.12,[0,0,0],M.dark,24,[Math.PI/2,0,0]);cyl(g,'gauge dial',.22,.22,.125,[0,0,.07],M.white,24,[Math.PI/2,0,0]);const needle=box(g,'gauge needle',[.015,.17,.015],[0,.035,.15],material(0xb84d3e),false);needle.rotation.z=-.42;plate(g,id,[0,-.45,.04]);const hit=box(g,'gauge target',[.8,.9,.55],[0,-.05,0],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);register(hit,{title:'Манометр '+id,type:'КОНТРОЛЬНО-ИЗМЕРИТЕЛЬНЫЙ ПРИБОР',id,description:'Условный аналоговый индикатор. Шкала не отображает реальное давление и не предназначена для производственных решений.'})}
gauge(-8,3.2,-1,'PI-101');gauge(3,3.2,-1,'PI-102');
for(const x of [-18,-8,2,12,22])for(const z of [-14,-4,6,14]){box(scene,'lamp housing',[1.1,.14,.35],[x,8.65,z],M.black,false);box(scene,'lamp diffuser',[.95,.025,.25],[x,8.55,z],material(0xe8d8b8,0,.25),false)}
for(let i=0;i<4;i++){const x=17+i*1.25;box(scene,'control cabinet',[.85,1.9,.58],[x,1.05,8],M.paint);box(scene,'cabinet door',[.75,1.72,.035],[x,1.05,7.69],M.dark);for(let j=0;j<3;j++)cyl(scene,'status light',.045,.045,.035,[x-.2+j*.2,1.65,7.65],material(j===1?0x7bbd8c:0xd4a15b),12,[Math.PI/2,0,0])}
const cabinetHit=box(scene,'cabinet target',[5,2.7,1.4],[19,1.35,8],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);register(cabinetHit,{title:'Шкаф местного управления',type:'ЭЛЕКТРОТЕХНИЧЕСКОЕ ОБОРУДОВАНИЕ',id:'MCC-01',description:'Группа шкафов с условными индикаторами. Модель служит для визуального знакомства с локальным оборудованием и не связана с реальной системой управления.'});
createPlant(scene,THREE,M,{box,cyl,pipe,plate});

// Wall-mounted IBC control terminal: the full sorting workflow runs on its 2D screen.
{
 const terminal=new THREE.Group();terminal.position.set(18,0,5.8);scene.add(terminal);
 box(terminal,'IBC terminal pedestal',[1.15,1.15,.82],[0,.58,0],M.dark);
 box(terminal,'IBC terminal housing',[1.45,1.02,.22],[0,1.62,-.12],M.steel);
 const c=document.createElement('canvas');c.width=512;c.height=320;const x=c.getContext('2d');x.fillStyle='#102027';x.fillRect(0,0,512,320);x.fillStyle='#d6a35e';x.fillRect(18,18,476,5);x.fillStyle='#e9eeee';x.font='bold 42px Arial';x.fillText('IBC CONTROL',34,105);x.font='24px Arial';x.fillStyle='#a9b8ba';x.fillText('УЧЕБНЫЙ ПОСТ СОРТИРОВКИ',34,155);x.fillStyle='#d6a35e';x.fillRect(34,190,220,48);x.fillStyle='#172128';x.font='bold 22px Arial';x.fillText('ОТКРЫТЬ',68,222);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const screen=new THREE.Mesh(new THREE.PlaneGeometry(1.28,.8),new THREE.MeshBasicMaterial({map:tex}));screen.position.set(0,1.66,.002);terminal.add(screen);
 const hit=box(terminal,'IBC console interaction',[1.8,2.5,1.4],[0,1.25,0],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);
 register(hit,{title:'Пульт сортировки IBC',type:'УЧЕБНЫЙ ЭКРАН УПРАВЛЕНИЯ',id:'IBC-CONSOLE',action:'ibc-console',description:'Открой единый 2D-экран: схема контейнеров, анализ свойств, выбор приёмника и учебная перекачка насосом.'});
}


document.querySelector('#count').textContent=inspectables.length;
const raycaster=new THREE.Raycaster(),center=new THREE.Vector2(0,0),keys={};
let yaw=0,pitch=0,locked=false,selected=null;
const ibcConsole=createIbcConsole();
// Procedural Web Audio: no external sound downloads.
let audioContext=null,masterGain=null,menuHum=null,workshopHum=null,lastStepAt=0;
function ensureAudio(){if(audioContext)return;const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return;audioContext=new AudioCtx();masterGain=audioContext.createGain();masterGain.gain.value=.22;masterGain.connect(audioContext.destination)}
function tone(freq=440,duration=.08,volume=.12,type='sine'){if(!audioContext||!masterGain)return;const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,audioContext.currentTime);gain.gain.setValueAtTime(volume,audioContext.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+duration);osc.connect(gain);gain.connect(masterGain);osc.start();osc.stop(audioContext.currentTime+duration)}
function playUiSound(){ensureAudio();if(audioContext?.state==='suspended')audioContext.resume();tone(620,.055,.055,'triangle')}
function playFootstep(){if(!audioContext||audioContext.state!=='running')return;const now=audioContext.currentTime,osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type='sine';osc.frequency.setValueAtTime(115,now);osc.frequency.exponentialRampToValueAtTime(48,now+.11);gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.12,now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+.13);osc.connect(gain);gain.connect(masterGain);osc.start(now);osc.stop(now+.14)}
function stopHum(which){const node=which==='menu'?menuHum:workshopHum;if(node){try{node.osc.stop();node.gain.disconnect()}catch{}if(which==='menu')menuHum=null;else workshopHum=null}}
function startHum(which){ensureAudio();if(!audioContext||audioContext.state!=='running')return;stopHum(which);const osc=audioContext.createOscillator(),gain=audioContext.createGain();osc.type='sine';osc.frequency.value=which==='menu'?110:54;gain.gain.value=which==='menu'?.012:.028;osc.connect(gain);gain.connect(masterGain);osc.start();if(which==='menu')menuHum={osc,gain};else workshopHum={osc,gain}}
document.addEventListener('pointerdown',()=>{ensureAudio();if(audioContext?.state==='suspended')audioContext.resume();playUiSound();if(!workshopActive)startHum('menu')},{capture:true});
document.addEventListener('keydown',()=>{ensureAudio();if(audioContext?.state==='suspended')audioContext.resume()},{once:true});
const companions=[];
function makeCompanion(name,shirtColor,trouserColor,hairColor,isFemale=false){
 const g=new THREE.Group();scene.add(g);
 const shirt=material(shirtColor,.05,.82),trousers=material(trouserColor,.02,.9),skin=material(0xd0a17f,0,.9),hair=material(hairColor,0,.95),boots=material(0x20272a,.08,.8);
 const torso=new THREE.Mesh(new THREE.BoxGeometry(.48,.68,.27),shirt);torso.position.y=1.12;torso.castShadow=true;g.add(torso);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.22,14,12),skin);head.position.y=1.72;head.castShadow=true;g.add(head);
 const hairCap=new THREE.Mesh(new THREE.SphereGeometry(.225,14,8,0,Math.PI*2,0,Math.PI*.56),hair);hairCap.position.y=1.78;g.add(hairCap);
 if(isFemale){const backHair=new THREE.Mesh(new THREE.BoxGeometry(.34,.48,.12),hair);backHair.position.set(0,1.52,-.13);g.add(backHair)}
 const legs=[],arms=[];
 for(const side of [-1,1]){
  const leg=new THREE.Group();leg.position.set(side*.14,.82,0);g.add(leg);const thigh=new THREE.Mesh(new THREE.BoxGeometry(.17,.48,.19),trousers);thigh.position.y=-.22;leg.add(thigh);const boot=new THREE.Mesh(new THREE.BoxGeometry(.19,.13,.29),boots);boot.position.set(0,-.48,.045);leg.add(boot);legs.push(leg);
  const arm=new THREE.Group();arm.position.set(side*.3,1.35,0);g.add(arm);const sleeve=new THREE.Mesh(new THREE.BoxGeometry(.14,.48,.16),shirt);sleeve.position.y=-.22;arm.add(sleeve);const hand=new THREE.Mesh(new THREE.SphereGeometry(.075,8,8),skin);hand.position.y=-.47;arm.add(hand);arms.push(arm);
 }
 const labelCanvas=document.createElement('canvas');labelCanvas.width=512;labelCanvas.height=96;const ctx=labelCanvas.getContext('2d');ctx.fillStyle='#101a20';ctx.fillRect(0,0,512,96);ctx.strokeStyle='#d5a45e';ctx.lineWidth=4;ctx.strokeRect(2,2,508,92);ctx.fillStyle='#f0eee7';ctx.font='bold 34px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,256,50);const tex=new THREE.CanvasTexture(labelCanvas);tex.colorSpace=THREE.SRGBColorSpace;const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));sprite.scale.set(1.7,.32,1);sprite.position.y=2.12;g.add(sprite);
 const bubbleCanvas=document.createElement('canvas');bubbleCanvas.width=640;bubbleCanvas.height=180;
 const bubbleCtx=bubbleCanvas.getContext('2d');bubbleCtx.fillStyle='rgba(12,24,29,.94)';bubbleCtx.strokeStyle='#d5a45e';bubbleCtx.lineWidth=7;
 bubbleCtx.beginPath();bubbleCtx.roundRect(8,8,624,150,24);bubbleCtx.fill();bubbleCtx.stroke();
 const bubbleTexture=new THREE.CanvasTexture(bubbleCanvas);bubbleTexture.colorSpace=THREE.SRGBColorSpace;
 const bubble=new THREE.Sprite(new THREE.SpriteMaterial({map:bubbleTexture,transparent:true,depthTest:false}));
 bubble.scale.set(2.8,.79,1);bubble.position.y=2.65;bubble.renderOrder=20;bubble.visible=false;g.add(bubble);
 companions.push({group:g,legs,arms,phase:Math.random()*6.28,task:null,destination:null,waypoint:0,bubble,bubbleCtx,bubbleTexture,speechUntil:0});return g;
}
const player=makeCompanion('КОЛЯ МАНЧУК',0x4c7180,0x35444a,0x40342b,false);
const playerRig=companions.pop();
// First-person view: the player body stays in the simulation, while only forearms/hands are visible.
const firstPersonHands=new THREE.Group();
camera.add(firstPersonHands);
const sleeveMat=material(0x4c7180,.04,.86), gloveMat=material(0x353d3e,.02,.92);
for(const side of [-1,1]){
 const forearm=new THREE.Mesh(new THREE.BoxGeometry(.17,.48,.18),sleeveMat);
 forearm.position.set(side*.31,-.34,-.52);
 forearm.rotation.z=side*.16;
 firstPersonHands.add(forearm);
 const cuff=new THREE.Mesh(new THREE.BoxGeometry(.18,.09,.19),M.dark);
 cuff.position.set(side*.31,-.56,-.52);
 firstPersonHands.add(cuff);
 const hand=new THREE.Mesh(new THREE.SphereGeometry(.105,12,10),gloveMat);
 hand.position.set(side*.31,-.64,-.58);
 firstPersonHands.add(hand);
}
player.position.set(0,0,13);player.visible=false;
makeCompanion('КОЛЯ ПРОБИРКА',0x4c7180,0x35444a,0x302a25,false);
makeCompanion('АНДРЕЙ СМОЛА',0x777e58,0x3e4544,0x302a25,false);
makeCompanion('ЛЕРА ФОРМАЛЬДЕГИД',0x9a5964,0x343b4b,0x4a3027,true);
companions[0].group.position.set(-5,0,5);companions[1].group.position.set(19,0,8);companions[2].group.position.set(1,0,8);
function updateCompanions(dt){
 const online=multiplayer.isOnlineMode();
 const routes=[
 [new THREE.Vector3(-5,0,5),new THREE.Vector3(1,0,5),new THREE.Vector3(8,0,-5),new THREE.Vector3(8,0,4),new THREE.Vector3(-2,0,8)],
 [new THREE.Vector3(19,0,8),new THREE.Vector3(18,0,5.8),new THREE.Vector3(1,0,-3),new THREE.Vector3(10,0,-5),new THREE.Vector3(5,0,7)],
 [new THREE.Vector3(1,0,8),new THREE.Vector3(-7,0,1),new THREE.Vector3(2,0,-6),new THREE.Vector3(11,0,2),new THREE.Vector3(15,0,8)]
];
 for(let i=0;i<companions.length;i++){
  const c=companions[i];c.group.visible=workshopActive&&!online;if(!workshopActive||online)continue;
  if(!c.destination){c.destination=routes[i][c.waypoint%routes[i].length].clone();c.waypoint++}
  const dx=c.destination.x-c.group.position.x,dz=c.destination.z-c.group.position.z,dist=Math.hypot(dx,dz);
  if(dist<.65){if(c.task){c.lastTask=c.task.title;c.task=null;c.destination=null;renderCrewPanel()}else c.destination=null}
  else{const step=Math.min(dist,dt*(c.task?1.7:1.15));c.group.position.x+=dx/dist*step;c.group.position.z+=dz/dist*step;c.group.rotation.y=Math.atan2(dx,dz)}
  const moving=dist>.65;c.phase+=dt*(moving?9:2);const swing=moving?Math.sin(c.phase)*.42:0;
  c.legs[0].rotation.x=swing;c.legs[1].rotation.x=-swing;c.arms[0].rotation.x=-swing*.6;c.arms[1].rotation.x=swing*.6;
  const talkGesture=c.bubble.visible?Math.sin(c.phase*2.2)*.32:Math.sin(c.phase*.55)*.08;c.arms[0].rotation.z=.12+talkGesture;c.arms[1].rotation.z=-.12-talkGesture;
 }
}
const touchDevice=window.matchMedia('(pointer: coarse)').matches;
let workshopActive=false,paused=false,moveX=0,moveY=0,lookPointer=null,lastLookX=0,lastLookY=0,savedWorld=null;
const multiplayer=createMultiplayer({scene,THREE,player,isActive:()=>workshopActive,getProfile:()=>currentProfile,onJoined:()=>startWorkshop()});
friendSystem=initFriendSystem({getProfile:()=>currentProfile,multiplayer});
if(currentProfile)friendSystem.start();
const panel=document.querySelector('#panel'),welcome=document.querySelector('#welcome'),crosshair=document.querySelector('#crosshair'),target=document.querySelector('#target');
function showInfo(d){document.querySelector('#item-title').textContent=d.title;document.querySelector('#item-type').textContent=d.type;document.querySelector('#item-description').textContent=d.description;document.querySelector('#item-id').textContent=d.id;panel.classList.remove('hidden')}
let nearbyCrew=null;
function nearestCrew(){if(multiplayer.isOnlineMode())return null;let best=null,bestDist=3.25;for(const c of companions){const d=Math.hypot(c.group.position.x-player.position.x,c.group.position.z-player.position.z);if(d<bestDist){best=c;bestDist=d}}return best}
function pick(){if(ibcConsole.isOpen()||crewPanel.style.display==='block'){selected=null;target.style.opacity='0';return}nearbyCrew=nearestCrew();if(nearbyCrew){selected=null;target.textContent='E — поговорить с сотрудником';target.style.opacity='1';if(touchDevice)document.querySelector('#touch-interact').textContent='ПОГОВОРИТЬ';return}if(touchDevice)document.querySelector('#touch-interact').textContent='ОСМОТРЕТЬ';raycaster.setFromCamera(center,camera);const hit=raycaster.intersectObjects(inspectables,false).find(h=>h.object.userData.inspect);selected=hit?.object||null;target.textContent=selected?.userData.inspect.title||'';target.style.opacity=selected?'1':'0'}
function interact(){if(ibcConsole.isOpen()||crewPanel.style.display==='block')return;nearbyCrew=nearestCrew();if(nearbyCrew){openCrewPanel(nearbyCrew);releasePointerLock();return}if(selected?.userData.inspect?.action==='ibc-console'){ibcConsole.open();panel.classList.add('hidden');releasePointerLock();return}if(selected){showInfo(selected.userData.inspect);releasePointerLock()}}

const crewPanel=document.createElement('div');
crewPanel.id='crew-panel';crewPanel.style.cssText='display:none;position:fixed;z-index:30;left:50%;top:50%;transform:translate(-50%,-50%);width:min(440px,calc(100vw - 28px));max-height:80vh;overflow:auto;background:rgba(13,25,31,.97);border:1px solid #c99a55;border-radius:12px;padding:18px;color:#edf1ef;font:15px Arial;box-shadow:0 12px 45px #0009';
crewPanel.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><strong id="crew-name" style="font-size:20px">Сотрудник</strong><button id="crew-close" style="background:#35464c;color:white;border:0;border-radius:6px;padding:8px 12px">Закрыть</button></div><p id="crew-status" style="color:#c7d0cf;line-height:1.45"></p><div id="crew-actions" style="display:grid;gap:8px"></div><p id="crew-dialogue" style="margin-top:14px;color:#e5c28b;line-height:1.45"></p><small style="display:block;margin-top:12px;color:#93a3a5">Задания и разговоры — игровые сценарии, не реальные производственные распоряжения.</small>';
app.appendChild(crewPanel);let activeCrew=null;
function renderCrewPanel(){if(!activeCrew)return;const task=activeCrew.task;document.querySelector('#crew-status').textContent=task?'Задание: '+task.title+' · '+task.status:activeCrew.lastTask?'Последнее задание выполнено: '+activeCrew.lastTask:'Сейчас свободен. Можно поговорить или поручить учебную задачу.'}
function openCrewPanel(c){
 activeCrew=c;crewPanel.style.display='block';document.querySelector('#crew-name').textContent=c===companions[0]?'Коля Пробирка':c===companions[1]?'Андрей Смола':'Лера Формальдегид';document.querySelector('#crew-dialogue').textContent='';
 const actions=document.querySelector('#crew-actions');actions.innerHTML='';
 const choices=c===companions[1]?[['Проверить насос P-301',-5,5],['Проверить насос P-302',1,5]]:c===companions[0]?[['Осмотреть реактор R-101',-6,-3],['Проверить проход между насосами',1,5]]:[['Проверить пост IBC',18,5.8],['Проверить шкаф управления',19,8]];
 for(const [title,x,z] of choices){const button=document.createElement('button');button.textContent='Поручить: '+title;button.style.cssText='padding:12px;background:#38535b;color:white;border:1px solid #71919a;border-radius:7px;text-align:left';button.onclick=()=>{c.task={title,status:'Выполняется'};c.destination=new THREE.Vector3(x,0,z);document.querySelector('#crew-dialogue').textContent='Принято. Выполню и доложу.';renderCrewPanel()};actions.appendChild(button)}
 const talk=document.createElement('button');talk.textContent='Поговорить';talk.style.cssText='padding:12px;background:#8a6537;color:white;border:0;border-radius:7px';talk.onclick=()=>{document.querySelector('#crew-dialogue').textContent=c===companions[0]?'Коля: Я тут вообще-то просто мимо проходил!':c===companions[1]?'Андрей: Если что, я ничего не трогал!':'Лера: Сейчас разберёмся. Наверное.'};actions.appendChild(talk);renderCrewPanel();
}
document.querySelector('#crew-close').addEventListener('click',()=>{crewPanel.style.display='none';activeCrew=null});
crewPanel.addEventListener('pointerdown',e=>e.stopPropagation());crewPanel.addEventListener('click',e=>e.stopPropagation());

const ambientCaption=document.createElement('div');
ambientCaption.id='ambient-caption';
ambientCaption.style.cssText='position:fixed;z-index:24;left:50%;bottom:clamp(72px,12vh,120px);transform:translateX(-50%);width:min(720px,calc(100vw - 32px));padding:13px 18px;border:1px solid #c99a55;border-radius:10px;background:rgba(10,20,25,.94);color:#f4eee3;text-align:center;font:600 17px/1.4 Arial;box-shadow:0 8px 30px #0008;pointer-events:none;display:none';
app.appendChild(ambientCaption);
const ambientLines=[
 {speaker:companions[0],name:'Коля Пробирка',lines:['Народ, заводу пизда!','Кто-нибудь видел, где тут кнопка «спокойно»?','Я только отвернулся — и опять всё пищит!','Андрей, помогай, тут полный бардак!']},
 {speaker:companions[1],name:'Андрей Смола',lines:['Коля, помогай нам! Тут всё мигает!','Заводу пизда! Кто вызвал начальника?','Лера, ты это видишь?!','Я ничего не трогал, оно само!','Кто оставил тележку посреди прохода?']},
 {speaker:companions[2],name:'Лера Формальдегид',lines:['Спокойно! Хотя нет, уже поздно!','Коля, помогай нам, тут опять тревога!','У нас тут полный химический цирк!','Коллеги, делаем вид, что всё под контролем!','Кто-нибудь, объясните, почему всё пищит?']}
];
let nextAmbientLineAt=0,ambientCaptionUntil=0;
function showAmbientLine(entry,line){
 const c=entry.speaker,ctx=c.bubbleCtx,canvas=ctx.canvas;
 ctx.clearRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='rgba(12,24,29,.96)';ctx.strokeStyle='#d5a45e';ctx.lineWidth=7;
 ctx.beginPath();ctx.roundRect(8,8,624,150,24);ctx.fill();ctx.stroke();
 ctx.fillStyle='#d5a45e';ctx.font='bold 27px Arial';ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillText(entry.name.toUpperCase(),32,48);
 ctx.fillStyle='#f4eee3';ctx.font='bold 34px Arial';ctx.textAlign='center';
 let spoken=line;
 while(ctx.measureText(spoken).width>560&&spoken.length>12)spoken=spoken.slice(0,-2);
 ctx.fillText(spoken,320,112);
 c.bubbleTexture.needsUpdate=true;c.bubble.visible=true;c.speechUntil=performance.now()+5600;
 ambientCaption.textContent=entry.name+': «'+line+'»';ambientCaption.style.display='block';ambientCaptionUntil=performance.now()+5600;
 if('speechSynthesis' in window&&'SpeechSynthesisUtterance' in window){
  try{window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(line);utterance.lang='ru-RU';utterance.rate=.96;utterance.pitch=entry.name.includes('Лера')?1.12:.9;const voices=window.speechSynthesis.getVoices();const russianVoice=voices.find(v=>v.lang?.toLowerCase().startsWith('ru'));if(russianVoice)utterance.voice=russianVoice;window.speechSynthesis.speak(utterance)}catch(error){console.warn('Озвучка реплики недоступна:',error)}
 }
}
function updateAmbientDialogue(){
 if(paused||multiplayer.isOnlineMode()){for(const entry of ambientLines){entry.speaker.bubble.visible=false;entry.speaker.speechUntil=0}ambientCaption.style.display='none';ambientCaptionUntil=0;if('speechSynthesis' in window)window.speechSynthesis.cancel();return}
 const now=performance.now();
 for(const entry of ambientLines)if(entry.speaker.speechUntil&&now>entry.speaker.speechUntil){entry.speaker.bubble.visible=false;entry.speaker.speechUntil=0}
 if(ambientCaptionUntil&&now>ambientCaptionUntil){ambientCaption.style.display='none';ambientCaptionUntil=0}
 if(!workshopActive)return;
 if(!nextAmbientLineAt)nextAmbientLineAt=now+9000+Math.random()*7000;
 if(now>=nextAmbientLineAt){const entry=ambientLines[Math.floor(Math.random()*ambientLines.length)];const line=entry.lines[Math.floor(Math.random()*entry.lines.length)];showAmbientLine(entry,line);nextAmbientLineAt=now+18000+Math.random()*17000}
}
const mainMenu=document.querySelector('#main-menu');
const theoryScreen=document.querySelector('#theory-screen');
const progressKey=()=>currentProfile?'roa-world-v1:'+currentProfile.id:null;
async function loadGameProgress(){
 try{
  const response=await fetch('/api/progress',{credentials:'same-origin',cache:'no-store'});
  const result=await response.json();if(!response.ok)throw new Error(result.error||'Не удалось загрузить сохранение.');
  savedWorld=result.progress||null;
  if(savedWorld?.player&&Number.isFinite(savedWorld.player.x)&&Number.isFinite(savedWorld.player.z)){
   player.position.set(THREE.MathUtils.clamp(savedWorld.player.x,-24,24),0,THREE.MathUtils.clamp(savedWorld.player.z,-16,16));
   player.rotation.y=Number(savedWorld.player.rotation)||0;
   yaw=Number(savedWorld.camera?.yaw)||0;pitch=THREE.MathUtils.clamp(Number(savedWorld.camera?.pitch)||0,-1.2,1.2);
  }else{player.position.set(0,0,13);yaw=0;pitch=0}
  setCompletedLessons(savedWorld?.theoryCompleted||[]);ibcConsole.setBestScore(savedWorld?.ibcBest||0);
 }catch(error){savedWorld=null;setCompletedLessons([]);ibcConsole.setBestScore(0);console.error('Не удалось загрузить серверное сохранение:',error);throw error}
}
let saveChain=Promise.resolve();
function saveGameProgress(){
 if(!currentProfile)return Promise.resolve(false);
 const onlineSession=multiplayer?.isOnlineMode();const savedPlayer=onlineSession?(savedWorld?.player||{x:0,y:0,z:13,rotation:0}):{x:player.position.x,y:player.position.y,z:player.position.z,rotation:player.rotation.y};const savedCamera=onlineSession?(savedWorld?.camera||{yaw:0,pitch:0}):{yaw,pitch};const data={version:1,savedAt:new Date().toISOString(),player:savedPlayer,camera:savedCamera,theoryCompleted:getCompletedLessons(),ibcBest:ibcConsole.getBestScore()};
 const task=saveChain.then(async()=>{const response=await fetch('/api/progress',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({progress:data})});if(!response.ok)throw new Error('Сервер не принял сохранение.');savedWorld=data;return true});
 saveChain=task.catch(()=>{});return task.catch(error=>{console.error('Ошибка сохранения прогресса:',error);return false});
}
let progressSaveTimer=null;
function scheduleProgressSave(){if(progressSaveTimer)clearTimeout(progressSaveTimer);progressSaveTimer=setTimeout(()=>saveGameProgress(),1200)}
window.addEventListener('roa-progress-change',scheduleProgressSave);
setInterval(()=>{if(currentProfile)saveGameProgress()},15000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&currentProfile)saveGameProgress()});

initTheory();
document.querySelector('#open-theory').addEventListener('click',()=>{mainMenu.style.display='none';theoryScreen.style.display='flex';backMenu.style.display='inline-block'});
const backMenu=document.querySelector('#back-menu');
function startWorkshop(){if(workshopActive)return;stopHum('menu');startHum('workshop');mainMenu.style.display='none';theoryScreen.style.display='none';welcome.style.display='none';backMenu.style.display='inline-block';workshopActive=true;friendSystem?.setVisible(!multiplayer.isOnlineMode()||multiplayer.isFriendSession());nextAmbientLineAt=performance.now()+9000+Math.random()*7000;player.visible=false;if(!multiplayer.isOnlineMode()&&savedWorld?.player){player.position.set(THREE.MathUtils.clamp(savedWorld.player.x,-24,24),0,THREE.MathUtils.clamp(savedWorld.player.z,-16,16));player.rotation.y=Number(savedWorld.player.rotation)||0}else if(!multiplayer.isOnlineMode()){player.position.set(0,0,13)};player.rotation.y=yaw;if(!touchDevice)renderer.domElement.requestPointerLock?.();else{document.querySelector('#touch-controls').classList.add('visible');crosshair.style.opacity='1'}}
document.querySelector('#open-workshop').addEventListener('click',startWorkshop);

backMenu.addEventListener('click',async()=>{const saved=await saveGameProgress();if(!saved){pauseStatus.textContent='Не удалось сохранить прогресс. Проверь подключение и повтори выход.';pauseOverlay.style.display='grid';paused=true;return}multiplayer.leave();friendSystem?.setVisible(false);releasePointerLock();if('speechSynthesis' in window)window.speechSynthesis.cancel();ambientCaption.style.display='none';for(const entry of ambientLines)entry.speaker.bubble.visible=false;nextAmbientLineAt=0;ibcConsole.close();crewPanel.style.display='none';activeCrew=null;workshopActive=false;player.visible=false;document.querySelector('#touch-controls').classList.remove('visible');document.querySelector('#touch-interact').textContent='ОСМОТРЕТЬ';moveX=0;moveY=0;panel.classList.add('hidden');welcome.style.display='none';theoryScreen.style.display='none';mainMenu.style.display='flex';backMenu.style.display='none';stopHum('workshop');startHum('menu');camera.position.set(0,1.68,13);yaw=0;pitch=0});

const pauseStyle=document.createElement('style');
pauseStyle.textContent=`
#pause-overlay{position:fixed;inset:0;z-index:9500;display:none;place-items:center;padding:18px;background:#050b10d9;font-family:Arial,sans-serif;color:#eef3f4}
#pause-card{width:min(430px,100%);box-sizing:border-box;padding:26px;background:linear-gradient(145deg,#1b2b32,#10191e);border:1px solid #bd9054;box-shadow:0 24px 80px #000b}
#pause-card .pause-kicker{font-size:10px;letter-spacing:2px;color:#d9ae70}
#pause-card h2{font-size:28px;margin:12px 0 18px}
#pause-card button{width:100%;margin-top:9px;padding:13px;border:1px solid #c99a55;background:#d6a35f;color:#172128;font-weight:700;cursor:pointer}
#pause-card button.secondary{background:#1b2b32;color:#e8c28c;border-color:#637177}
#pause-status{min-height:17px;margin-top:12px;color:#aebdc0;font-size:12px;line-height:1.45}
#reset-confirm{display:none;margin-top:14px;padding:13px;background:#0b1419;border:1px solid #8e5148}
#reset-confirm p{font-size:12px;line-height:1.5;color:#e4b7ae;margin:0 0 10px}
#reset-confirm input{width:100%;box-sizing:border-box;padding:12px;background:#101a20;border:1px solid #8e5148;color:#fff;font-size:15px}
#reset-confirm button{margin-top:8px}
`;
document.head.append(pauseStyle);
const pauseOverlay=document.createElement('div');pauseOverlay.id='pause-overlay';
pauseOverlay.innerHTML='<section id="pause-card"><small class="pause-kicker">RESIN OPERATOR ACADEMY · ПАУЗА</small><h2>Игра приостановлена</h2><button id="pause-resume">ВЕРНУТЬСЯ В ИГРУ</button><button id="pause-save" class="secondary">СОХРАНИТЬ ПРОГРЕСС</button><button id="pause-menu" class="secondary">ВЫЙТИ В ГЛАВНОЕ МЕНЮ</button><button id="pause-reset" class="secondary">ОБНУЛИТЬ ПРОГРЕСС</button><div id="pause-status" role="status" aria-live="polite"></div><div id="reset-confirm"><p>Все сохранённые результаты этого профиля будут удалены. Для подтверждения введи слово <b>УДАЛИТЬ</b>.</p><input id="reset-word" autocomplete="off" placeholder="Введи УДАЛИТЬ"><button id="reset-accept" disabled>ПОДТВЕРДИТЬ УДАЛЕНИЕ</button><button id="reset-cancel" class="secondary">ОТМЕНА</button></div></section>';
document.body.append(pauseOverlay);
const pauseStatus=document.querySelector('#pause-status'),resetConfirm=document.querySelector('#reset-confirm'),resetWord=document.querySelector('#reset-word'),resetAccept=document.querySelector('#reset-accept');
function pauseGame(){
 if(paused)return;
 paused=true;for(const k of Object.keys(keys))keys[k]=false;moveX=0;moveY=0;
 releasePointerLock();document.querySelector('#move-stick')?.style.setProperty('transform','translate(0,0)');
 pauseOverlay.style.display='grid';resetConfirm.style.display='none';resetWord.value='';resetAccept.disabled=true;pauseStatus.textContent='Нажми ESC или кнопку, чтобы продолжить.';
}
function resumeGame(){paused=false;pauseOverlay.style.display='none';resetConfirm.style.display='none';if(workshopActive&&!touchDevice&&panel.classList.contains('hidden')&&!ibcConsole.isOpen()&&crewPanel.style.display!=='block')renderer.domElement.requestPointerLock?.()}
document.querySelector('#pause-resume').addEventListener('click',resumeGame);
document.querySelector('#pause-save').addEventListener('click',async()=>{pauseStatus.textContent='Сохраняем на сервер…';pauseStatus.textContent=await saveGameProgress()?'Прогресс сохранён в профиле на сервере.':'Не удалось сохранить. Проверь подключение к интернету.'});
document.querySelector('#pause-menu').addEventListener('click',()=>{paused=false;pauseOverlay.style.display='none';backMenu.click()});
document.querySelector('#pause-reset').addEventListener('click',()=>{resetConfirm.style.display='block';resetWord.focus()});
resetWord.addEventListener('input',()=>{resetAccept.disabled=resetWord.value!=='УДАЛИТЬ'});
document.querySelector('#reset-cancel').addEventListener('click',()=>{resetConfirm.style.display='none';resetWord.value='';resetAccept.disabled=true});
resetAccept.addEventListener('click',async()=>{
 if(resetWord.value!=='УДАЛИТЬ')return;
 resetAccept.disabled=true;pauseStatus.textContent='Удаляем сохранение профиля на сервере…';
 try{const response=await fetch('/api/progress',{method:'DELETE',credentials:'same-origin'});if(!response.ok)throw new Error('Сервер не подтвердил удаление.');multiplayer.leave();location.reload()}
 catch(error){pauseStatus.textContent='Не удалось удалить прогресс. Проверь подключение и повтори.';resetAccept.disabled=false;console.error(error)}
});

document.querySelector('#enter').addEventListener('click',startWorkshop);
document.querySelector('#close').addEventListener('click',()=>{panel.classList.add('hidden')});
let intentionalPointerUnlock=false;
let ignoreEscapeUntilKeyup=false;
function releasePointerLock(){if(document.pointerLockElement===renderer.domElement){intentionalPointerUnlock=true;document.exitPointerLock?.()}}
document.addEventListener('pointerlockchange',()=>{
 const wasLocked=locked;locked=document.pointerLockElement===renderer.domElement;
 if(!touchDevice)crosshair.style.opacity=locked?'1':'0';
 if(wasLocked&&!locked){
  if(intentionalPointerUnlock){intentionalPointerUnlock=false;return}
  if(!paused&&workshopActive&&panel.classList.contains('hidden')&&!ibcConsole.isOpen()&&crewPanel.style.display!=='block'){
   ignoreEscapeUntilKeyup=true;pauseGame();
  }
 }
});
document.addEventListener('mousemove',e=>{if(locked){yaw-=e.movementX*.0022;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.0018,-1.2,1.2)}});
document.addEventListener('keydown',e=>{
 if(e.code==='Escape'){
  e.preventDefault();e.stopPropagation();
  if(ignoreEscapeUntilKeyup)return;
  if(paused){resumeGame();return}
  if(mainMenu.style.display!=='none'&&theoryScreen.style.display==='none'&&welcome.style.display==='none'&&!workshopActive)return;
  pauseGame();return;
 }
 if(paused)return;
 keys[e.code]=true;if(e.code==='KeyE')interact();
});
document.addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='Escape')ignoreEscapeUntilKeyup=false});
renderer.domElement.addEventListener('click',()=>{if(!touchDevice&&workshopActive&&!locked&&panel.classList.contains('hidden'))renderer.domElement.requestPointerLock?.()});
if(touchDevice){
 const stickArea=document.querySelector('#move-pad'),stick=document.querySelector('#move-stick');let stickPointer=null;
 const resetStick=()=>{stickPointer=null;moveX=0;moveY=0;stick.style.transform='translate(0,0)'};
 stickArea.addEventListener('pointerdown',e=>{stickPointer=e.pointerId;stickArea.setPointerCapture(e.pointerId);updateStick(e)});
 stickArea.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)updateStick(e)});
 stickArea.addEventListener('pointerup',e=>{if(e.pointerId===stickPointer)resetStick()});
 stickArea.addEventListener('pointercancel',resetStick);
 function updateStick(e){const r=stickArea.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const max=42,len=Math.hypot(dx,dy);if(len>max){dx=dx/len*max;dy=dy/len*max}moveX=dx/max;moveY=dy/max;stick.style.transform=`translate(${dx}px,${dy}px)`}
 const look=document.querySelector('#look-zone');
 look.addEventListener('pointerdown',e=>{lookPointer=e.pointerId;lastLookX=e.clientX;lastLookY=e.clientY;look.setPointerCapture(e.pointerId)});
 look.addEventListener('pointermove',e=>{if(e.pointerId!==lookPointer)return;const dx=e.clientX-lastLookX,dy=e.clientY-lastLookY;lastLookX=e.clientX;lastLookY=e.clientY;yaw-=dx*.004;pitch=THREE.MathUtils.clamp(pitch-dy*.0035,-1.2,1.2)});
 const endLook=e=>{if(e.pointerId===lookPointer)lookPointer=null};look.addEventListener('pointerup',endLook);look.addEventListener('pointercancel',endLook);
 document.querySelector('#touch-interact').addEventListener('click',interact);
}
let low=false;document.querySelector('#quality').addEventListener('click',e=>{low=!low;renderer.shadowMap.enabled=!low;renderer.setPixelRatio(Math.min(devicePixelRatio,low?.75:1.15));e.currentTarget.textContent=low?'ГРАФИКА: НИЗКАЯ':'ГРАФИКА: СРЕДНЯЯ'});
const clock=new THREE.Clock();let lastFrameAt=0;
function animate(){requestAnimationFrame(animate);const now=performance.now();if(now-lastFrameAt<20)return;lastFrameAt=now;const dt=Math.min(clock.getDelta(),.04);if(!paused){if(workshopActive){let moving=false;if(locked||(touchDevice&&crewPanel.style.display!=='block'&&!ibcConsole.isOpen())){const dir=new THREE.Vector3();if(keys.KeyW||keys.ArrowUp)dir.z-=1;if(keys.KeyS||keys.ArrowDown)dir.z+=1;if(keys.KeyA||keys.ArrowLeft)dir.x-=1;if(keys.KeyD||keys.ArrowRight)dir.x+=1;if(touchDevice){dir.x+=moveX;dir.z+=moveY}dir.normalize();const sprint=keys.ShiftLeft||keys.ShiftRight;const speed=sprint?8:4.8;const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));player.position.addScaledVector(forward,-dir.z*speed*dt);player.position.addScaledVector(right,dir.x*speed*dt);player.position.x=THREE.MathUtils.clamp(player.position.x,-24,24);player.position.z=THREE.MathUtils.clamp(player.position.z,-16,16);if(dir.lengthSq()>.01)player.rotation.y=yaw+Math.PI;moving=dir.lengthSq()>.01;if(moving&&now-lastStepAt>330){playFootstep();lastStepAt=now}playerRig.phase+=dt*(moving?10:2);const swing=moving?Math.sin(playerRig.phase)*.48:0;playerRig.legs[0].rotation.x=swing;playerRig.legs[1].rotation.x=-swing;playerRig.arms[0].rotation.x=-swing*.65;playerRig.arms[1].rotation.x=swing*.65}camera.position.set(player.position.x,player.position.y+1.66+(moving?Math.sin(playerRig.phase*2)*.025:0),player.position.z);camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);pick()}else{selected=null;target.style.opacity='0'}updateCompanions(dt);updateAmbientDialogue();multiplayer.update()}renderer.render(scene,camera)}
animate();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,low?.75:1.15))});
setTimeout(()=>{const l=document.querySelector('#loading');l.style.opacity='0';setTimeout(()=>l.remove(),550)},300);