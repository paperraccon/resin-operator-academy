import * as THREE from 'three';
import './style.css';
import { initTheory, getCompletedLessons, setCompletedLessons } from './theory.js';
import { getMissionProgress, setMissionProgress } from './mission.js';
import { createPlant } from './plant.js';
import { createIbcYard } from './ibc-yard.js';
import { addWorkshopDetail } from './workshop-detail.js';
import { createIbcConsole } from './ibc-console.js';
import { createMultiplayer } from './multiplayer.js';
import { initAuthGate } from './auth.js';
import { initFriendSystem } from './friends.js';
import { createAudioSystem } from './audio.js';
import { createAssessment } from './assessment.js';
import { createCityWorld } from './city-world.js';
import { createVehicle } from './vehicle.js';
import { WORLD_METERS_PER_UNIT, FACTORY_WORLD_ORIGIN, FACTORY_SITE_CLEAR_RADIUS_METERS, FACTORY_FLOOR_WIDTH_METERS, FACTORY_FLOOR_DEPTH_METERS } from './world-scale.js';
const audio=createAudioSystem();

let currentProfile = null, friendSystem = null, progressReady = false;
initAuthGate({ onAuthenticated: async profile => { await loadGameProgress(); currentProfile = profile; friendSystem?.start(); }, onBeforeLogout: async () => { const saved = await saveGameProgress(); if (!saved) return false; friendSystem?.stop(); multiplayer?.leave(); currentProfile = null; progressReady = false; return true; } });

// Procedural geometry keeps the first prototype lightweight: no large model downloads.
const app=document.querySelector('#app');
const scene=new THREE.Scene();
const vehicle=createVehicle(THREE,scene);
scene.background=new THREE.Color(0x9aa8aa);
scene.fog=new THREE.Fog(0x9aa8aa,1200,42000);
const camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.1,50000);
camera.position.set(0,1.68,13);
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.setSize(innerWidth,innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.05;
app.insertBefore(renderer.domElement,app.firstChild);

const material=(color,metalness=0,roughness=.6)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
const M={concrete:material(0x606a6b,.12,.9),steel:material(0x9ba7a8,.82,.28),dark:material(0x303d42,.72,.4),paint:material(0x657d83,.55,.4),yellow:material(0xd5a13e,.25,.48),blue:material(0x557c89,.45,.36),orange:material(0xb8753b,.38,.42),white:material(0xd6dedc,.12,.55),black:material(0x171f22,.25,.55)};
scene.add(new THREE.HemisphereLight(0xdce9ed,0x384347,1.35));
const sun=new THREE.DirectionalLight(0xffe6c6,2.1);sun.position.set(-12,22,10);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.camera.left=-32;sun.shadow.camera.right=32;sun.shadow.camera.top=28;sun.shadow.camera.bottom=-24;sun.shadow.camera.near=.1;sun.shadow.camera.far=90;sun.shadow.bias=-0.00018;sun.shadow.normalBias=.025;scene.add(sun);
const fill=new THREE.DirectionalLight(0xb4d5e0,.8);fill.position.set(15,12,-15);scene.add(fill);
for(const [x,z,power] of [[-10,-7,48],[0,-7,55],[10,-7,48],[-10,8,35],[10,8,35]]){const l=new THREE.PointLight(0xffdfb1,power,18,2);l.position.set(x,7.2,z);scene.add(l)}

function box(parent,name,size,pos,mat,shadow=true){const o=new THREE.Mesh(new THREE.BoxGeometry(...size),mat);o.name=name;o.position.set(...pos);o.castShadow=shadow;o.receiveShadow=shadow;parent.add(o);return o}
function cyl(parent,name,rt,rb,h,pos,mat,segments=24,rot=[0,0,0]){const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,segments),mat);o.name=name;o.position.set(...pos);o.rotation.set(...rot);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function pipe(parent,pts,r,mat){const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)));const o=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(12,pts.length*7),r,7,false),mat);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function plate(parent,text,pos){const c=document.createElement('canvas');c.width=384;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#18252b';ctx.fillRect(0,0,384,96);ctx.strokeStyle='#d5a35e';ctx.lineWidth=4;ctx.strokeRect(3,3,378,90);ctx.fillStyle='#f0eee7';ctx.font='bold 40px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,192,50);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const o=new THREE.Mesh(new THREE.PlaneGeometry(1.05,.26),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));o.position.set(...pos);parent.add(o)}
const floor=new THREE.Mesh(new THREE.PlaneGeometry(FACTORY_FLOOR_WIDTH_METERS / WORLD_METERS_PER_UNIT, FACTORY_FLOOR_DEPTH_METERS / WORLD_METERS_PER_UNIT),M.concrete);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(FACTORY_FLOOR_WIDTH_METERS / WORLD_METERS_PER_UNIT,90,0x899496,0x707b7d);grid.position.y=.012;grid.material.transparent=true;grid.material.opacity=.16;scene.add(grid);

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

function makePump(x,z,id){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);box(g,'pump skid',[2,.2,1],[0,.16,0],M.dark);const motor=box(g,'electric motor',[.72,.68,.62],[-.45,.58,0],M.paint);cyl(g,'fan cover',.25,.25,.07,[-.45,.58,.33],M.black,20,[Math.PI/2,0,0]);const rotor=cyl(g,'pump fan rotor',.12,.12,.08,[-.45,.58,.39],M.yellow,12,[Math.PI/2,0,0]);cyl(g,'pump housing',.38,.38,.48,[.43,.58,0],M.steel,28,[0,0,Math.PI/2]);cyl(g,'flange',.27,.27,.1,[.7,.58,0],M.dark,20,[0,0,Math.PI/2]);pipe(g,[[-.45,.92,0],[-.45,1.25,0],[.45,1.25,0],[.45,.95,0]],.05,M.orange);plate(g,id,[0,1.1,.49]);const hit=box(g,'pump target',[2,1.6,1.5],[0,.8,0],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);register(hit,{title:'Насос '+id,type:'НАСОСНЫЙ АГРЕГАТ',id,kind:'pump',motor,rotor,running:false,description:'Учебная модель насосного агрегата. Нажми E, чтобы запустить или остановить привод. Состояние условное и не связано с реальным оборудованием.'})}
makePump(-5,5,'P-301');makePump(1,5,'P-302');

function makeHatch(x,z,id){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);box(g,'hatch frame',[1.45,.16,1.45],[0,.08,0],M.dark);const hinge=new THREE.Group();hinge.position.set(0,.17,-.62);g.add(hinge);box(hinge,'hatch lid',[1.28,.12,1.18],[0,0,.59],M.steel);box(hinge,'hatch handle',[.28,.06,.12],[0,.1,1.03],M.yellow);const hit=box(g,'hatch target',[1.6,1.25,1.6],[0,.55,0],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);register(hit,{title:'Люк '+id,type:'ОБСЛУЖИВАЕМЫЙ ЛЮК',id,kind:'hatch',hinge,open:false,description:'Учебный напольный люк. Нажми E, чтобы открыть или закрыть крышку. Не является инструкцией по допуску к работам.'})}
makeHatch(-17,3,'MH-01');

function makeBarrel(x,z,id){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);cyl(g,'steel drum',.34,.34,.92,[0,.48,0],M.orange,24);for(const y of [.18,.76]){const hoop=new THREE.Mesh(new THREE.TorusGeometry(.345,.035,6,24),M.dark);hoop.position.y=y;g.add(hoop)}cyl(g,'drum cap',.08,.08,.04,[.16,.95,0],M.dark,12);const hit=box(g,'barrel target',[1,1.3,1],[0,.55,0],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);register(hit,{title:'Бочка '+id,type:'ПЕРЕНОСНАЯ ТАРА',id,kind:'pickup',group:g,hit,description:'Учебная пустая бочка. Нажми E, чтобы поднять её; G — аккуратно поставить перед собой.'})}
makeBarrel(-14,5,'DR-01');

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

function valve(x,y,z,id){const g=new THREE.Group();g.position.set(x,y,z);scene.add(g);cyl(g,'valve body',.16,.16,.36,[0,0,0],M.yellow,18,[Math.PI/2,0,0]);cyl(g,'valve stem',.035,.035,.35,[0,.25,0],M.dark,10);const wheel=new THREE.Mesh(new THREE.TorusGeometry(.21,.03,7,20),M.yellow);wheel.position.y=.48;g.add(wheel);box(g,'wheel spoke',[.38,.03,.03],[0,.48,0],M.yellow);const hit=box(g,'valve target',[.8,1,.7],[0,.22,0],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);register(hit,{title:'Клапан '+id,type:'ЗАПОРНАЯ АРМАТУРА',id,kind:'valve',wheel,open:false,description:'Учебная модель запорной арматуры. Нажми E, чтобы физически повернуть маховик и изменить условное положение клапана. Это игровая демонстрация, не управление реальным оборудованием.'})}
valve(-10,6.8,-11,'HV-11');valve(5,6.8,-11,'HV-12');valve(14,6.1,0,'HV-21');

function gauge(x,y,z,id){const g=new THREE.Group();g.position.set(x,y,z);scene.add(g);cyl(g,'gauge case',.26,.26,.12,[0,0,0],M.dark,24,[Math.PI/2,0,0]);cyl(g,'gauge dial',.22,.22,.125,[0,0,.07],M.white,24,[Math.PI/2,0,0]);const needle=box(g,'gauge needle',[.015,.17,.015],[0,.035,.15],material(0xb84d3e),false);needle.rotation.z=-.42;plate(g,id,[0,-.45,.04]);const hit=box(g,'gauge target',[.8,.9,.55],[0,-.05,0],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);register(hit,{title:'Манометр '+id,type:'КОНТРОЛЬНО-ИЗМЕРИТЕЛЬНЫЙ ПРИБОР',id,description:'Условный аналоговый индикатор. Шкала не отображает реальное давление и не предназначена для производственных решений.'})}
gauge(-8,3.2,-1,'PI-101');gauge(3,3.2,-1,'PI-102');
for(const x of [-18,-8,2,12,22])for(const z of [-14,-4,6,14]){box(scene,'lamp housing',[1.1,.14,.35],[x,8.65,z],M.black,false);box(scene,'lamp diffuser',[.95,.025,.25],[x,8.55,z],material(0xe8d8b8,0,.25),false)}
for(let i=0;i<4;i++){const x=17+i*1.25;box(scene,'control cabinet',[.85,1.9,.58],[x,1.05,8],M.paint);box(scene,'cabinet door',[.75,1.72,.035],[x,1.05,7.69],M.dark);for(let j=0;j<3;j++)cyl(scene,'status light',.045,.045,.035,[x-.2+j*.2,1.65,7.65],material(j===1?0x7bbd8c:0xd4a15b),12,[Math.PI/2,0,0])}
const cabinetHit=box(scene,'cabinet target',[5,2.7,1.4],[19,1.35,8],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);register(cabinetHit,{title:'Шкаф местного управления',type:'ЭЛЕКТРОТЕХНИЧЕСКОЕ ОБОРУДОВАНИЕ',id:'MCC-01',description:'Группа шкафов с условными индикаторами. Модель служит для визуального знакомства с локальным оборудованием и не связана с реальной системой управления.'});
const physicalButtonBase=cyl(scene,'physical control button base',.13,.13,.08,[19,1.35,7.63],M.dark,20,[Math.PI/2,0,0]);
const physicalButton=cyl(scene,'physical control button',.085,.085,.12,[19,1.35,7.55],material(0x9b493e,.12,.3),20,[Math.PI/2,0,0]);
const physicalButtonHit=box(scene,'physical button target',[.55,.65,.55],[19,1.35,7.55],new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),false);
register(physicalButtonHit,{title:'Кнопка учебного поста',type:'ОРГАНЫ УПРАВЛЕНИЯ',id:'PB-01',kind:'button',button:physicalButton,pressed:false,description:'Учебная кнопка с физическим нажатием. Нажатие переключает демонстрационный индикатор; реальным оборудованием игра не управляет.'});
createPlant(scene,THREE,M,{box,cyl,pipe,plate});
addWorkshopDetail(scene,THREE,M);
createIbcYard(scene,THREE,{box,yellow:M.yellow,dark:M.dark,blue:M.blue});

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
let yaw=0,pitch=0,locked=false,selected=null,handActionUntil=0,carriedItem=null;
const ibcConsole=createIbcConsole();
let lastStepAt=0;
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
let workshopActive=false,paused=false,teleportMenuOpen=false,isDriving=false,moveX=0,moveY=0,lookPointer=null,lastLookX=0,lastLookY=0,savedWorld=null,jumpVelocity=0,grounded=true,flightMode=false;
const multiplayer=createMultiplayer({scene,THREE,player,isActive:()=>workshopActive,getProfile:()=>currentProfile,onJoined:()=>startWorkshop()});
friendSystem=initFriendSystem({getProfile:()=>currentProfile,multiplayer});
if(currentProfile)friendSystem.start();
const panel=document.querySelector('#panel'),welcome=document.querySelector('#welcome'),crosshair=document.querySelector('#crosshair'),target=document.querySelector('#target');
function showInfo(d){document.querySelector('#item-title').textContent=d.title;document.querySelector('#item-type').textContent=d.type;document.querySelector('#item-description').textContent=d.description;document.querySelector('#item-id').textContent=d.id;panel.classList.add('quick-info');panel.classList.remove('hidden')}
function closeInfo(relock=true){panel.classList.add('hidden');panel.classList.remove('quick-info');if(relock&&workshopActive&&!touchDevice&&!paused&&!ibcConsole.isOpen()&&crewPanel.style.display!=='block')renderer.domElement.requestPointerLock?.()}
function closeCrewPanel(relock=true){crewPanel.style.display='none';activeCrew=null;if(relock&&workshopActive&&!touchDevice&&!paused&&!ibcConsole.isOpen())renderer.domElement.requestPointerLock?.()}
let nearbyCrew=null;
function nearestCrew(){if(multiplayer.isOnlineMode())return null;let best=null,bestDist=3.25;for(const c of companions){const d=Math.hypot(c.group.position.x-player.position.x,c.group.position.z-player.position.z);if(d<bestDist){best=c;bestDist=d}}return best}
function pick(){if(isDriving){selected=null;target.style.opacity='0';updateVehicleControls();return}if(!isDriving){updateVehicleControls();if(Math.hypot(vehicle.group.position.x-player.position.x,vehicle.group.position.z-player.position.z)<6){target.textContent='B — сесть в автомобиль';target.style.opacity='1';if(touchDevice)document.querySelector('#touch-drive').disabled=false;return}}if(ibcConsole.isOpen()||crewPanel.style.display==='block'){selected=null;target.style.opacity='0';return}nearbyCrew=nearestCrew();if(nearbyCrew){selected=null;target.textContent='E — поговорить с сотрудником';target.style.opacity='1';if(touchDevice)document.querySelector('#touch-interact').textContent='ПОГОВОРИТЬ';return}if(touchDevice)document.querySelector('#touch-interact').textContent='ОСМОТРЕТЬ';raycaster.setFromCamera(center,camera);const hit=raycaster.intersectObjects(inspectables,false).find(h=>h.object.userData.inspect);selected=hit?.object||null;target.textContent=selected?(selected.userData.inspect.kind==='valve'?'E — повернуть маховик · '+selected.userData.inspect.title:selected.userData.inspect.kind==='button'?'E — нажать · '+selected.userData.inspect.title:selected.userData.inspect.kind==='pump'?'E — запуск / остановка · '+selected.userData.inspect.title:selected.userData.inspect.kind==='hatch'?'E — открыть / закрыть · '+selected.userData.inspect.title:selected.userData.inspect.kind==='pickup'?'E — поднять · '+selected.userData.inspect.title:selected.userData.inspect.title):'';target.style.opacity=selected?'1':'0'}
function dropCarriedItem(){if(!carriedItem)return;const item=carriedItem;camera.remove(item.group);scene.add(item.group);const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));item.group.position.copy(player.position).addScaledVector(forward,1.25);item.group.position.y=0;item.group.rotation.set(0,yaw,0);item.hit.visible=true;carriedItem=null;target.textContent='Бочка установлена';audio.click()}
function interact(){if(!panel.classList.contains('hidden')){closeInfo(false);return}if(ibcConsole.isOpen()||crewPanel.style.display==='block')return;nearbyCrew=nearestCrew();if(nearbyCrew){openCrewPanel(nearbyCrew);releasePointerLock();return}if(selected?.userData.inspect?.action==='ibc-console'){ibcConsole.open();panel.classList.add('hidden');releasePointerLock();return}if(selected){const data=selected.userData.inspect;if(data.kind==='valve'){data.open=!data.open;data.wheel.rotation.z+=Math.PI/2;target.textContent=data.title+' · '+(data.open?'ОТКРЫТ':'ЗАКРЫТ');handActionUntil=performance.now()+520;audio.click();return}if(data.kind==='pump'){data.running=!data.running;data.motor.material.color.setHex(data.running?0x5ca879:0x657d83);target.textContent=data.title+' · '+(data.running?'РАБОТАЕТ':'ОСТАНОВЛЕН');handActionUntil=performance.now()+420;audio.click();return}if(data.kind==='hatch'){data.open=!data.open;data.hinge.rotation.x=data.open?-1.15:0;target.textContent=data.title+' · '+(data.open?'ОТКРЫТ':'ЗАКРЫТ');handActionUntil=performance.now()+520;audio.click();return}if(data.kind==='pickup'&&!carriedItem){data.group.parent?.remove(data.group);camera.add(data.group);data.group.position.set(.34,-.42,-.82);data.group.rotation.set(0,0,0);data.hit.visible=false;carriedItem=data;target.textContent='Бочка поднята · G — поставить';handActionUntil=performance.now()+520;audio.click();return}if(data.kind==='button'){data.pressed=!data.pressed;data.button.position.z=data.pressed?7.59:7.55;data.button.material.color.setHex(data.pressed?0x5ca879:0x9b493e);target.textContent=data.title+' · '+(data.pressed?'НАЖАТА':'ОТПУЩЕНА');handActionUntil=performance.now()+420;audio.click();return}showInfo(data);handActionUntil=performance.now()+420}}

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
 const talk=document.createElement('button');talk.textContent='Поговорить';talk.style.cssText='padding:12px;background:#8a6537;color:white;border:0;border-radius:7px';talk.onclick=()=>{const lines=c===companions[0]?['Я не виноват! Я просто рядом стоял, а химия сама начала!','Манчуку доложите: я работаю. Ну… морально.','Если смола застынет, запишите меня в штат как памятник.']:c===companions[1]?['Коля Манчук опять назначил меня ответственным. Я требую доплату за драму.','По химии всё ясно. По решениям директора — отдельная диссертация.','Сначала анализ, потом выводы. А потом уже ищем, кто опять всё перепутал.']:['Коля Манчук, ваш директорский план опять состоит из слова «разберёмся»?','КФ, ФФ, формалин — всё понятно. Непонятно только, кто сегодня думает.','Я бы объяснила реакцию, но боюсь, директор опять спросит, можно ли её уговорить.'];document.querySelector('#crew-dialogue').textContent=lines[Math.floor(Math.random()*lines.length)];audio.speak(c===companions[0]?'Коля Пробирка':c===companions[1]?'Андрей Смола':'Лера Формальдегид',document.querySelector('#crew-dialogue').textContent)};actions.appendChild(talk);renderCrewPanel();
}
document.querySelector('#crew-close').addEventListener('click',()=>closeCrewPanel(true));
crewPanel.addEventListener('pointerdown',e=>e.stopPropagation());crewPanel.addEventListener('click',e=>e.stopPropagation());

const ambientCaption=document.createElement('div');
ambientCaption.id='ambient-caption';
ambientCaption.style.cssText='position:fixed;z-index:24;left:50%;bottom:clamp(72px,12vh,120px);transform:translateX(-50%);width:min(720px,calc(100vw - 32px));padding:13px 18px;border:1px solid #c99a55;border-radius:10px;background:rgba(10,20,25,.94);color:#f4eee3;text-align:center;font:600 17px/1.4 Arial;box-shadow:0 8px 30px #0008;pointer-events:none;display:none';
app.appendChild(ambientCaption);
const ambientLines=[
 {speaker:companions[0],name:'Коля Пробирка',lines:[
 'Народ, заводу пизда! Кто сообщил директору Манчуку, или мне самому бежать?',
 'Коля Манчук, вы директор или декоративный элемент возле реактора? Нам нужен план!',
 'Я не паникую. Я заранее переживаю за нашу общую трудовую биографию!',
 'Если смола опять решила стать кирпичом, я увольняюсь в каменщики!',
 'У нас полимеризация пошла по карьерной лестнице — сразу в начальники!',
 'Кто перепутал тару? У меня даже пробирки смотрят с осуждением!',
 'Манчуку доложить: сырьё на месте, люди на месте, здравый смысл не обнаружен!',
 'Я хотел взять пробу, а проба как будто хотела взять меня в заложники!',
 'Это не авария, это химия проверяет, насколько мы дружный коллектив!',
 'Кто объяснит, почему вязкость растёт быстрее моей зарплаты?',
 'Я спросил у лаборатории про pH. Мне ответили: «Сначала успокойся».',
 'Если это экзотермия, почему жарко только мне и моей совести?',
 'Директор Коля Манчук, вопрос государственной важности: кто сегодня отвечает за здравый смысл?',
 'Я ничего не испортил! Я просто познакомил два реагента без присмотра!',
 'Ребята, у нас смола гуще, чем очередь за премией!',
 'Кто знает, что делать с пеной? Кроме как не фотографировать её для отчёта.',
 'Мне сказали следить за температурой. Я слежу. Она тоже за мной следит!',
 'А если формальдегид уйдёт из реакции, кто будет объяснять это начальству?',
 'Я задал реактору вопрос, а он ответил ростом температуры. Не нравится мне его характер!',
 'Коля Манчук, срочно нужен ваш директорский взгляд. Желательно до того, как всё станет твёрдым!',
 'У меня два вопроса: где технолог и почему я опять крайний?',
 'Это нормальная конденсация или мы сейчас конденсируемся всем цехом?',
 'Я думал, молекулы маленькие. Почему проблем от них на весь завод?',
 'Народ, если меня ищут — я в безопасном месте. Где оно, правда, пока не выяснил!',
 'Кто-нибудь объяснит, почему смола ведёт себя так, будто у неё отдельный трудовой договор?'
 ]},
 {speaker:companions[1],name:'Андрей Смола',lines:[
 'Коля Манчук, директор, объясните: кто разрешил этому процессу жить собственной жизнью?',
 'Коля, что ты делаешь возле дозирования? Там даже опытные люди сначала думают.',
 'Коллеги, завод не тонет. Он просто пытается перейти в жидкую фазу окончательно.',
 'Если вязкость снова ушла в космос, пусть хотя бы пришлёт открытку.',
 'Кто поставил подпись под этой партией? Почерк похож на человека, который уже покинул страну.',
 'Коля Манчук, нам нужен приказ. Желательно короткий и без слова «импровизируйте».',
 'Я видел плохие смены. Но эта уже просится в учебник по производственным ошибкам.',
 'Коля, ты директор. Скажи реактору, чтобы он перестал спорить с технологическим режимом.',
 'Фенол с формальдегидом — пара серьёзная. В отличие от некоторых наших планов.',
 'Кто проверял сырьё? Не глазами из коридора, а по документам и анализу?',
 'У нас не смола, а характер. Чем дальше мешаешь, тем гуще становится.',
 'Если температура поползла вверх, сначала смотрим на приборы и регламент, а не зовём шамана.',
 'Манчуку передайте: насос работает, люди сомневаются, а я уже морально на пенсии.',
 'Коля, что ты делаешь? Почему у тебя журнал, а на лице выражение человека, который его не открывал?',
 'Кто-нибудь помнит, чем отличается нормальная вязкость от «Андрей, спасай»?',
 'Смена идёт отлично: сырьё нервничает, реактор кипит, а начальство пока не в курсе.',
 'Не надо называть это экспериментом. Эксперимент хотя бы кто-то планирует.',
 'Коля Манчук, главный по заводу, у нас совещание: почему химия опять умнее нас?',
 'Если смола пошла не туда, не убеждаем её словами. Проверяем анализ и технологическую карту.',
 'Я бы объяснил это через кинетику реакции, но у нас сначала кинетика паники.',
 'Кто решил, что катализатор можно отмерять «примерно»? Найдите этого философа.',
 'Коля, ты руководишь производством или пытаешься договориться с молекулами лично?',
 'Формалин — сырьё серьёзное. А вот наши объяснения лаборатории пока несерьёзные.',
 'Сначала контроль параметров, потом героизм. Героизм у нас и так перерасходуется.',
 'Манчуку доложите: партия требует внимания, коллектив — отпуска и психолога!'
 ]},
 {speaker:companions[2],name:'Лера Формальдегид',lines:[
 'Коля Манчук, директор, у вас есть план или опять будем руководствоваться выражением лица Андрея?',
 'Коля, что ты делаешь? Только не говори, что «проверяешь на глаз» химический процесс.',
 'Два взрослых технолога и один директор. Почему ощущение, что я одна читала инструкцию?',
 'Фенол, мочевина и формальдегид хотя бы вступают в реакцию по правилам. Поучитесь у них.',
 'Коля Манчук, главный, подтвердите: мы производим смолу, а не коллекционируем причины для объяснительной?',
 'Если вязкость стала как бетон, предлагаю выдать партии каску и отправить на стройку.',
 'Андрей, не делай такое уверенное лицо. Даже реактор тебе не верит.',
 'Коля, я задала вопрос про степень конденсации. Почему ты ответил про обед?',
 'Кто-нибудь объяснит директору, что лабораторный анализ — это не гадание по цвету?',
 'У нас сегодня КФ-смола или конкурс «угадай, что получилось в реакторе»?',
 'Манчуку нужен доклад: температура под контролем, сырьё проверено, коллектив требует выходной.',
 'Коля, что ты делаешь с журналом? Он не виноват, что ты не знаешь ответ.',
 'Если формальдегид опять главный герой смены, пусть хотя бы соблюдает технологическую дисциплину.',
 'Я не придираюсь. Я хочу, чтобы у партии был паспорт, а у нас — будущее.',
 'Кто перепутал маркировку? У нас даже бочки теперь не знают, кем хотят стать.',
 'Директор Манчук, вопрос на засыпку: чем подтверждаем готовность продукта — анализом или вашим оптимизмом?',
 'Коля, объясни кинетику процесса. Только без фразы «оно само ускорилось».',
 'Андрей, твоя теория прекрасна. Жаль, что лаборатория попросила факты.',
 'Если это ФФ-смола, почему у нас поведение как у трёх первокурсников на первой практике?',
 'Коля Манчук, вы главный. Разрулите ситуацию, пока реактор не попросил отдельную должность.',
 'У нас опять спорят температура, вязкость и человеческая самоуверенность. Ставлю на температуру.',
 'Кто-нибудь помнит, зачем контролируют pH? Кроме как чтобы было что написать в журнал?',
 'Я бы поставила вам зачёт по химии, но сначала придётся найти саму химию в ваших ответах.',
 'Коля, что ты делаешь возле насоса? Он не станет умнее от директорского взгляда.',
 'План простой: проверяем данные, сверяем регламент и перестаём принимать решения по вдохновению!'
 ]}
];
const banter=[
 [2,'Коля Манчук, директор, вы где? У нас химия решила провести внеплановое собрание!',0,'Я здесь! А можно собрание провести без меня и без химии?'],
 [0,'Коля Манчук, что вы делаете? Почему стоите у реактора с видом человека, забывшего формулу воды?',2,'Я проверяю обстановку. Вода, кстати, H₂O. Уже неплохо для директора.'],
 [1,'Манчуку доложили, что вязкость растёт. Он приказал проверить, не пытается ли смола стать начальником смены.',0,'Она уже начальник! Я ей слово — она мне сопротивление!'],
 [0,'Андрей, чем отличается поликонденсация от моего состояния после ночной смены?',1,'В поликонденсации хотя бы есть закономерность.'],
 [2,'Коля, что ты делаешь с журналом? И почему там нарисован реактор с усами?',0,'Это схема. Очень наглядная. Почти научная.'],
 [1,'Коля Манчук, главный, объясните: кто решил, что дозирование «на глаз» — это метод?',2,'Похоже, у нас появился новый ГОСТ: «как получится».'],
 [0,'Лера, если pH не тот, можно просто попросить его вернуться?',2,'Можно. А потом попросить лабораторию не смеяться над нами.'],
 [2,'Андрей, директор спрашивает, что такое экзотермическая реакция.',1,'Скажи, что это когда реактор горячий, а объяснительная ещё горячее.'],
 [1,'Коля, ты проверил маркировку сырья?',0,'Да. На одной бочке написано «важное». Это точно важное сырьё!'],
 [0,'Народ, заводу пизда! У нас смола гуще, чем обещания отдела снабжения!',2,'Спокойно. Сначала анализ, потом некролог по партии.'],
 [2,'Коля Манчук, что вы делаете? Почему пытаетесь руководить реакцией силой авторитета?',0,'Я директор! Молекулы должны уважать субординацию!'],
 [1,'Коля, объясни разницу между КФ и ФФ смолой.',0,'Одна буква разная. Но проблемы почему-то одинаковые!'],
 [0,'Андрей, что такое степень конденсации?',1,'Это когда молекулы уже познакомились, но ещё не решили, насколько серьёзно.'],
 [2,'Коля, если формальдегид — сырьё, почему он ведёт себя как главный инженер?',0,'Потому что его тут больше всех обсуждают!'],
 [1,'Коля Манчук, главный, кто отвечает за контроль температуры?',2,'Судя по лицам, сегодня температура отвечает за нас.'],
 [0,'Лера, что будет, если перепутать компоненты?',2,'Будет внеплановый урок. Очень дорогой и без пересдачи.'],
 [2,'Андрей, почему вязкость так важна?',1,'Потому что по ней мы узнаём, получилась смола или дорогая загадка.'],
 [1,'Коля, ты директор. Что делать с партией, если анализ не соответствует требованиям?',0,'Сначала не паниковать. Потом позвать того, кто знает ответ. Лера!'],
 [0,'Коля Манчук, лаборатория ждёт объяснений по содержанию свободного формальдегида!',2,'Передайте директору, что прятаться за паспортом качества — не научный метод.'],
 [2,'Коля, что ты делаешь возле насоса?',0,'Ищу кнопку «сделать хорошо». Пока нашёл только «не трогать».'],
 [1,'Почему катализатор нельзя добавлять по настроению?',2,'Потому что настроение не входит в перечень контролируемых параметров.'],
 [0,'Андрей, у нас реакция пошла быстрее плана!',1,'План хотя бы был? Или это опять импровизация Манчука?'],
 [2,'Директор Коля Манчук, что контролируем вместе с температурой?',0,'Вязкость, pH, время... И чтобы Андрей не трогал ничего без меня!'],
 [1,'Лера, почему мочевина и формальдегид оказались в одной компании?',2,'Потому что это производство КФ-смолы, Андрей. Не клуб знакомств.'],
 [0,'Я понял! Если смола жидкая — всё хорошо?',2,'Коля, я сейчас начну проверять, жидкий ли у тебя диплом.'],
 [2,'Коля Манчук, подтвердите, что знаете, какая партия сейчас в реакторе.',0,'Конечно! Та самая. Которая... текущая.'],
 [1,'Кто-нибудь видел технологическую карту?',0,'У директора есть карта! Правда, она ведёт к столовой.'],
 [0,'Лера, почему лаборатория опять просит пробу?',2,'Потому что продукт оценивают анализом, а не твоим искренним «вроде норм».'],
 [2,'Андрей, что такое молярное соотношение?',1,'Это когда даже молекулы знают, кто сколько должен. В отличие от нашей смены.'],
 [1,'Коля Манчук, главный по заводу, у нас всё под контролем?',0,'Конечно! Просто контроль пока не в курсе, что он назначен.']
];
let pendingAmbientReply=null,lastAmbientLine='';
'';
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
 audio.speak(entry.name,line);
}
function updateAmbientDialogue(){
 if(paused||multiplayer.isOnlineMode()){for(const entry of ambientLines){entry.speaker.bubble.visible=false;entry.speaker.speechUntil=0}ambientCaption.style.display='none';ambientCaptionUntil=0;pendingAmbientReply=null;audio.stopSpeech();return}
 const now=performance.now();
 for(const entry of ambientLines)if(entry.speaker.speechUntil&&now>entry.speaker.speechUntil){entry.speaker.bubble.visible=false;entry.speaker.speechUntil=0}
 if(ambientCaptionUntil&&now>ambientCaptionUntil){ambientCaption.style.display='none';ambientCaptionUntil=0}
 if(!workshopActive)return;
 if(!nextAmbientLineAt)nextAmbientLineAt=now+180000+Math.random()*240000;
 if(pendingAmbientReply&&now>=pendingAmbientReply.at){const reply=pendingAmbientReply;pendingAmbientReply=null;showAmbientLine(ambientLines[reply.speaker],reply.line);nextAmbientLineAt=now+180000+Math.random()*240000;return}
 if(now>=nextAmbientLineAt){
  if(Math.random()<.58){const exchange=banter[Math.floor(Math.random()*banter.length)];showAmbientLine(ambientLines[exchange[0]],exchange[1]);pendingAmbientReply={speaker:exchange[2],line:exchange[3],at:now+5200+Math.random()*1800}}
  else{let entry=ambientLines[Math.floor(Math.random()*ambientLines.length)];let line=entry.lines[Math.floor(Math.random()*entry.lines.length)];for(let tries=0;line===lastAmbientLine&&tries<5;tries++)line=entry.lines[Math.floor(Math.random()*entry.lines.length)];lastAmbientLine=line;showAmbientLine(entry,line)}
  nextAmbientLineAt=now+180000+Math.random()*240000
 }
}
const mainMenu=document.querySelector('#main-menu');
function updateVehicleControls(){
 const driveButton=document.querySelector('#touch-drive'),cameraButton=document.querySelector('#touch-camera'),hud=document.querySelector('#vehicle-hud');
 if(driveButton){driveButton.textContent=isDriving?'ВЫЙТИ ИЗ АВТО':'СЕСТЬ В АВТО';driveButton.disabled=!isDriving&&Math.hypot(vehicle.group.position.x-player.position.x,vehicle.group.position.z-player.position.z)>6}
 if(cameraButton){cameraButton.disabled=!isDriving;cameraButton.textContent='КАМЕРА · '+(vehicle.cameraMode==='third'?'3-Е ЛИЦО':'1-Е ЛИЦО')}
 if(hud){hud.classList.toggle('hidden',!isDriving);if(isDriving)hud.textContent='АВТО · '+Math.round(Math.abs(vehicle.speed)*3.6)+' КМ/Ч · '+(vehicle.cameraMode==='third'?'ВИД СЗАДИ':'КАБИНА')}
}
function toggleDriving(){
 if(!workshopActive||paused||teleportMenuOpen)return;
 if(!isDriving){
  if(Math.hypot(vehicle.group.position.x-player.position.x,vehicle.group.position.z-player.position.z)>6)return;
  isDriving=true;setFlightMode(false);yaw=vehicle.group.rotation.y;pitch=0;
  playerRig.group.visible=false;firstPersonHands.visible=false;releasePointerLock();
 }else{
  isDriving=false;
  player.position.set(vehicle.group.position.x+Math.cos(vehicle.group.rotation.y)*2,0,vehicle.group.position.z-Math.sin(vehicle.group.rotation.y)*2);
  player.rotation.y=vehicle.group.rotation.y+Math.PI;yaw=vehicle.group.rotation.y;pitch=0;
  firstPersonHands.visible=true;
  if(!touchDevice)renderer.domElement.requestPointerLock?.();
 }
 updateVehicleControls();
}
function toggleVehicleCamera(){
 if(!isDriving)return;
 vehicle.toggleCamera();updateVehicleControls();
}
function setFlightMode(enabled){flightMode=!!enabled;if(flightMode){grounded=false;jumpVelocity=0;player.position.y=Math.max(player.position.y,5)}else{player.position.y=0;grounded=true;jumpVelocity=0}const button=document.querySelector('#touch-flight');if(button)button.textContent='РЕЖИМ ПОЛЁТА: '+(flightMode?'ВКЛ':'ВЫКЛ');const up=document.querySelector('#touch-jump');if(up)up.textContent=flightMode?'ВВЕРХ':'ПРЫЖОК';const down=document.querySelector('#touch-descend');if(down)down.style.display=flightMode?'block':'none';}
const teleportMenu=document.querySelector('#teleport-menu');
function openTeleportMenu(){
 if(!workshopActive||paused||!panel.classList.contains('hidden')||crewPanel.style.display==='block'||ibcConsole.isOpen())return;
 if(teleportMenuOpen){closeTeleportMenu(true);return}
 teleportMenuOpen=true;moveX=0;moveY=0;
 for(const key of Object.keys(keys))keys[key]=false;
 target.style.opacity='0';crosshair.style.opacity='0';
 teleportMenu.classList.remove('hidden');
 if(!touchDevice)releasePointerLock();
}
function closeTeleportMenu(relock=true){
 if(!teleportMenuOpen)return;
 teleportMenuOpen=false;teleportMenu.classList.add('hidden');
 if(relock&&workshopActive&&!touchDevice&&!paused&&!isDriving)renderer.domElement.requestPointerLock?.();
}
function teleportToFactory(){
 setFlightMode(false);
 if(isDriving){vehicle.group.position.set(0,0,13);vehicle.group.rotation.y=0;vehicle.speed=0;yaw=0}else player.position.set(0,0,13);
 player.rotation.y=0;yaw=0;pitch=0;
 closeTeleportMenu(true);
 scheduleProgressSave();
}
document.querySelector('#teleport-factory').addEventListener('click',teleportToFactory);
document.querySelector('#teleport-close').addEventListener('click',()=>closeTeleportMenu(true));
teleportMenu.addEventListener('click',event=>{if(event.target===teleportMenu)closeTeleportMenu(true)});
document.querySelector('#touch-teleport').addEventListener('click',openTeleportMenu);
const theoryScreen=document.querySelector('#theory-screen');
const assessment=createAssessment({getTheoryCount:()=>getCompletedLessons().length,getIbcScore:()=>ibcConsole.getBestScore()});
const progressKey=()=>currentProfile?'roa-world-v1:'+currentProfile.id:null;
async function loadGameProgress(){
 progressReady=false;
 try{
  const response=await fetch('/api/progress',{credentials:'same-origin',cache:'no-store'});
  const result=await response.json();if(!response.ok)throw new Error(result.error||'Не удалось загрузить сохранение.');
  savedWorld=result.progress||null;
  if(savedWorld?.player&&Number.isFinite(savedWorld.player.x)&&Number.isFinite(savedWorld.player.z)){
   player.position.set(THREE.MathUtils.clamp(savedWorld.player.x,-14000,24500),0,THREE.MathUtils.clamp(savedWorld.player.z,-14500,25000));
   player.rotation.y=Number(savedWorld.player.rotation)||0;
   yaw=Number(savedWorld.camera?.yaw)||0;pitch=THREE.MathUtils.clamp(Number(savedWorld.camera?.pitch)||0,-1.2,1.2);
  }else{player.position.set(0,0,13);yaw=0;pitch=0}
  setCompletedLessons(savedWorld?.theoryCompleted||[]);setMissionProgress(savedWorld?.mission||{});ibcConsole.setBestScore(savedWorld?.ibcBest||0);assessment.setProgress(savedWorld?.assessment||{});
  progressReady=true;
 }catch(error){console.error('Не удалось загрузить серверное сохранение:',error);throw error}
}
let saveChain=Promise.resolve();
function saveGameProgress(){
 if(!currentProfile||!progressReady)return Promise.resolve(false);
 const onlineSession=multiplayer?.isOnlineMode();const savedPlayer=onlineSession?(savedWorld?.player||{x:0,y:0,z:13,rotation:0}):{x:player.position.x,y:player.position.y,z:player.position.z,rotation:player.rotation.y};const savedCamera=onlineSession?(savedWorld?.camera||{yaw:0,pitch:0}):{yaw,pitch};const data={version:1,savedAt:new Date().toISOString(),player:savedPlayer,camera:savedCamera,theoryCompleted:getCompletedLessons(),mission:getMissionProgress(),ibcBest:ibcConsole.getBestScore(),assessment:assessment.getProgress()};
 const task=saveChain.then(async()=>{const response=await fetch('/api/progress',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({progress:data})});if(!response.ok)throw new Error('Сервер не принял сохранение.');savedWorld=data;return true});
 saveChain=task.catch(()=>{});return task.catch(error=>{console.error('Ошибка сохранения прогресса:',error);return false});
}
let progressSaveTimer=null;
function scheduleProgressSave(){if(progressSaveTimer)clearTimeout(progressSaveTimer);progressSaveTimer=setTimeout(()=>saveGameProgress(),1200)}
window.addEventListener('roa-progress-change',scheduleProgressSave);
setInterval(()=>{if(currentProfile)saveGameProgress()},15000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&currentProfile)saveGameProgress()});

initTheory();
document.querySelector('#open-assessment').addEventListener('click',()=>assessment.open('quiz'));
document.querySelector('#open-challenge').addEventListener('click',()=>assessment.open('challenge'));
document.querySelector('#open-stats').addEventListener('click',()=>assessment.showStats());
document.querySelector('#open-theory').addEventListener('click',()=>{mainMenu.style.display='none';theoryScreen.style.display='flex';backMenu.style.display='inline-block'});
const backMenu=document.querySelector('#back-menu');
let cityWorldPromise = null;
function loadCityWorld() {
 if (cityWorldPromise) return cityWorldPromise;
 const notice = document.createElement('div');
 notice.textContent = 'ЗАГРУЗКА КАРТЫ МОГИЛЁВА…';
 notice.style.cssText = 'position:fixed;z-index:120;top:76px;left:50%;transform:translateX(-50%);padding:12px 18px;background:rgba(16,28,34,.94);border:1px solid rgba(214,165,94,.65);border-radius:8px;color:#eef2f0;font:600 12px Arial,sans-serif;letter-spacing:.08em;text-align:center;max-width:90vw;pointer-events:none';
 app.appendChild(notice);
 cityWorldPromise = createCityWorld(scene, THREE, {
  url: '/maps/mogilev-city.geojson',
  center: [FACTORY_WORLD_ORIGIN.longitude, FACTORY_WORLD_ORIGIN.latitude],
  metersPerUnit: WORLD_METERS_PER_UNIT,
  excludeBuildingRadius: FACTORY_SITE_CLEAR_RADIUS_METERS,
  onProgress: progress => {
   if (progress.complete) notice.textContent = 'КАРТА ГОРОДА ПОДКЛЮЧЕНА · ' + progress.buildings.toLocaleString('ru-RU') + ' ЗДАНИЙ · ' + progress.roads.toLocaleString('ru-RU') + ' УЧАСТКОВ ДОРОГ';
   else notice.textContent = 'ЗАГРУЗКА КАРТЫ МОГИЛЁВА · ' + Math.round(progress.processed / progress.total * 100) + '%';
  }
 }).load().then(result => {
  if (!result) throw new Error('Городская карта не была загружена.');
  setTimeout(() => notice.remove(), 3500);
  return result;
 }).catch(error => {
  console.error('Не удалось подключить карту Могилёва:', error);
  notice.textContent = 'КАРТА ГОРОДА НЕ ЗАГРУЗИЛАСЬ · ПРОВЕРЬ ПОДКЛЮЧЕНИЕ';
  setTimeout(() => notice.remove(), 5000);
  cityWorldPromise = null;
  return null;
 });
 return cityWorldPromise;
}
function startWorkshop(){if(workshopActive)return;audio.stopHum();audio.startHum('workshop');mainMenu.style.display='none';theoryScreen.style.display='none';welcome.style.display='none';backMenu.style.display='inline-block';workshopActive=true;void loadCityWorld();friendSystem?.setVisible(!multiplayer.isOnlineMode()||multiplayer.isFriendSession());nextAmbientLineAt=performance.now()+180000+Math.random()*240000;player.visible=false;if(!multiplayer.isOnlineMode()&&savedWorld?.player){player.position.set(THREE.MathUtils.clamp(savedWorld.player.x,-78,78),0,THREE.MathUtils.clamp(savedWorld.player.z,-60,60));player.rotation.y=Number(savedWorld.player.rotation)||0}else if(!multiplayer.isOnlineMode()){player.position.set(0,0,13)};player.rotation.y=yaw;if(!touchDevice)renderer.domElement.requestPointerLock?.();else{document.querySelector('#touch-controls').classList.add('visible');crosshair.style.opacity='1'}}
document.querySelector('#open-workshop').addEventListener('click',startWorkshop);
document.addEventListener('pointerdown',()=>{if(!workshopActive)audio.startHum('menu')},{capture:true});

backMenu.addEventListener('click',async()=>{dropCarriedItem();const saved=await saveGameProgress();if(!saved){pauseStatus.textContent='Не удалось сохранить прогресс. Проверь подключение и повтори выход.';pauseOverlay.style.display='grid';paused=true;return}multiplayer.leave();friendSystem?.setVisible(false);releasePointerLock();audio.stopSpeech();ambientCaption.style.display='none';for(const entry of ambientLines)entry.speaker.bubble.visible=false;nextAmbientLineAt=0;ibcConsole.close();crewPanel.style.display='none';activeCrew=null;workshopActive=false;player.visible=false;document.querySelector('#touch-controls').classList.remove('visible');setFlightMode(false);document.querySelector('#touch-interact').textContent='ОСМОТРЕТЬ';moveX=0;moveY=0;panel.classList.add('hidden');welcome.style.display='none';theoryScreen.style.display='none';mainMenu.style.display='flex';backMenu.style.display='none';audio.stopHum();audio.startHum('menu');camera.position.set(0,1.68,13);yaw=0;pitch=0});

const pauseStyle=document.createElement('style');
pauseStyle.textContent=`
#pause-overlay{position:fixed;inset:0;z-index:9500;display:none;place-items:center;padding:18px;background:#050b10d9;font-family:Arial,sans-serif;color:#eef3f4}
#pause-card{width:min(520px,100%);max-height:calc(100vh - 36px);overflow:hidden;box-sizing:border-box;padding:24px;background:linear-gradient(145deg,#1b2b32,#10191e);border:1px solid #bd9054;box-shadow:0 24px 80px #000b}
#pause-card .pause-kicker{font-size:10px;letter-spacing:2px;color:#d9ae70}
#pause-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:10px 0 18px}
#pause-top h2{font-size:25px;margin:0}
#pause-back{width:auto!important;margin:0!important;padding:9px 13px!important}
#pause-card button{width:100%;margin-top:9px;padding:13px;border:1px solid #c99a55;background:#d6a35f;color:#172128;font-weight:700;cursor:pointer}
#pause-card button.secondary{background:#1b2b32;color:#e8c28c;border-color:#637177}
#pause-card button.pause-nav{display:flex;justify-content:space-between;align-items:center;text-align:left;background:#14232a;color:#edf3f2;border-color:#50636a}
#pause-card button.pause-nav small{color:#d9ae70;font-weight:400}
#pause-status{min-height:17px;margin-top:12px;color:#aebdc0;font-size:12px;line-height:1.45}
.pause-page{display:none;max-height:min(56vh,520px);overflow-y:auto;padding-right:3px}
.pause-page.active{display:block}
.pause-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.pause-grid button{margin:0;min-height:76px}
.pause-grid button b{display:block;font-size:12px}
.pause-grid button small{display:block;margin-top:6px;color:#a9b8ba;font-weight:400;font-size:10px}
.pause-page .pause-lead{color:#aebdc0;font-size:12px;line-height:1.6;margin:0 0 12px}
#graphics-options{display:block;margin-top:10px;padding:14px;background:#0d171c;border:1px solid #52636a}
#graphics-options label{display:block;color:#c5d0d1;font-size:11px}
#graphics-quality{width:100%;margin-top:8px;padding:11px;background:#17252b;border:1px solid #637177;color:#f0f3f2;font:12px Arial}
#reset-confirm{display:none;margin-top:14px;padding:13px;background:#0b1419;border:1px solid #8e5148}
#reset-confirm p{font-size:12px;line-height:1.5;color:#e4b7ae;margin:0 0 10px}
#reset-confirm input{width:100%;box-sizing:border-box;padding:12px;background:#101a20;border:1px solid #8e5148;color:#fff;font-size:15px}
#reset-confirm button{margin-top:8px}
#sound-settings{display:none!important}
#sound-panel{display:block!important;position:static!important;width:100%!important;margin:0!important;padding:14px!important;background:#0d171c!important;border:1px solid #52636a!important;box-shadow:none!important;font:12px Arial!important}
#sound-panel.open{display:block!important}
@media(max-width:520px){#pause-card{padding:18px}#pause-top h2{font-size:21px}.pause-grid{grid-template-columns:1fr}.pause-page{max-height:58vh}}
`;
document.head.append(pauseStyle);
const pauseOverlay=document.createElement('div');pauseOverlay.id='pause-overlay';
pauseOverlay.innerHTML='<section id="pause-card"><small class="pause-kicker">RESIN OPERATOR ACADEMY · ПАУЗА</small><div id="pause-top"><h2 id="pause-heading">Игра приостановлена</h2><button id="pause-back" class="secondary" style="display:none">← НАЗАД</button></div><div id="pause-pages"><div class="pause-page active" data-pause-page="home"><button id="pause-resume">ПРОДОЛЖИТЬ ИГРУ</button><div class="pause-grid" style="margin-top:12px"><button class="pause-nav" data-open-page="graphics"><span><b>Графика</b><small>Качество и производительность</small></span><span>›</span></button><button class="pause-nav" data-open-page="sound"><span><b>Звук</b><small>Музыка, эффекты и голоса</small></span><span>›</span></button><button class="pause-nav" data-open-page="controls"><span><b>Управление</b><small>Клавиши и действия</small></span><span>›</span></button><button class="pause-nav" data-open-page="data"><span><b>Профиль и данные</b><small>Сохранение и сброс</small></span><span>›</span></button></div><button id="pause-save" class="secondary">СОХРАНИТЬ ПРОГРЕСС</button><button id="pause-menu" class="secondary">ВЫЙТИ В ГЛАВНОЕ МЕНЮ</button></div><div class="pause-page" data-pause-page="graphics"><p class="pause-lead">Выбери качество под свой компьютер. Изменения применяются сразу и сохраняются автоматически.</p><div id="graphics-options"><label for="graphics-quality">Качество изображения</label><select id="graphics-quality"><option value="low">Низкое — для слабых ПК</option><option value="medium">Среднее — баланс деталей и FPS</option><option value="high">Высокое — для мощных ПК</option></select></div></div><div class="pause-page" data-pause-page="sound"><p class="pause-lead">Настрой громкость отдельно. Изменения сохраняются автоматически.</p><div id="pause-sound-content"></div></div><div class="pause-page" data-pause-page="controls"><p class="pause-lead">Основные действия в цехе.</p><div class="pause-controls"><p><b>W A S D</b> — движение · <b>Shift</b> — бег</p><p><b>Мышь</b> — обзор · <b>Пробел</b> — прыжок</p><p><b>E</b> — взаимодействие / закрыть карточку</p><p><b>G</b> — поставить переносимую бочку</p><p><b>Esc</b> — пауза / закрыть окно</p><p><b>Клик по экрану</b> — вернуть управление мышью</p></div></div><div class="pause-page" data-pause-page="data"><p class="pause-lead">Сохранение прогресса хранится в твоём профиле.</p><button id="pause-save-data" class="secondary">СОХРАНИТЬ ПРОГРЕСС</button><button id="pause-reset" class="secondary">ОБНУЛИТЬ ПРОГРЕСС</button><div id="reset-confirm"><p>Все сохранённые результаты этого профиля будут удалены. Для подтверждения введи слово <b>УДАЛИТЬ</b>.</p><input id="reset-word" autocomplete="off" placeholder="Введи УДАЛИТЬ"><button id="reset-accept" disabled>ПОДТВЕРДИТЬ УДАЛЕНИЕ</button><button id="reset-cancel" class="secondary">ОТМЕНА</button></div></div></div><div id="pause-status" role="status" aria-live="polite"></div></section>';
document.body.append(pauseOverlay);
audio.moveControlsToPause?.(document.querySelector('#pause-sound-content'));
const graphicsOptions=document.querySelector('#graphics-options');
document.querySelector('#graphics-quality').addEventListener('change',e=>applyGraphicsQuality(e.target.value));
const pauseStatus=document.querySelector('#pause-status'),resetConfirm=document.querySelector('#reset-confirm'),resetWord=document.querySelector('#reset-word'),resetAccept=document.querySelector('#reset-accept');
const pausePageTitles={home:'Игра приостановлена',graphics:'Настройки графики',sound:'Настройки звука',controls:'Управление',data:'Профиль и данные'};
function openPausePage(name){document.querySelectorAll('.pause-page').forEach(page=>page.classList.toggle('active',page.dataset.pausePage===name));document.querySelector('#pause-heading').textContent=pausePageTitles[name]||pausePageTitles.home;document.querySelector('#pause-back').style.display=name==='home'?'none':'block';}
document.querySelectorAll('[data-open-page]').forEach(button=>button.addEventListener('click',()=>openPausePage(button.dataset.openPage)));
document.querySelector('#pause-back').addEventListener('click',()=>openPausePage('home'));
document.querySelector('#pause-save-data').addEventListener('click',async()=>{pauseStatus.textContent=await saveGameProgress()?'Прогресс сохранён в профиле.':'Не удалось сохранить. Проверь подключение.'});
function pauseGame(){
 if(paused)return;
 paused=true;openPausePage('home');for(const k of Object.keys(keys))keys[k]=false;moveX=0;moveY=0;
 releasePointerLock();document.querySelector('#move-stick')?.style.setProperty('transform','translate(0,0)');
 pauseOverlay.style.display='grid';resetConfirm.style.display='none';resetWord.value='';resetAccept.disabled=true;pauseStatus.textContent='Нажми ESC или кнопку, чтобы продолжить.';
}
function resumeGame(){paused=false;pauseOverlay.style.display='none';resetConfirm.style.display='none';openPausePage('home');if(workshopActive&&!touchDevice&&!isDriving&&panel.classList.contains('hidden')&&!ibcConsole.isOpen()&&crewPanel.style.display!=='block')renderer.domElement.requestPointerLock?.()}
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
document.querySelector('#close').addEventListener('click',()=>closeInfo(true));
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
document.addEventListener('mousemove',e=>{if(locked&&!isDriving){yaw-=e.movementX*.0022;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.0018,-1.2,1.2)}});
document.addEventListener('keydown',e=>{
 if(e.code==='Escape'){
  e.preventDefault();e.stopPropagation();
  if(ignoreEscapeUntilKeyup)return;
  if(teleportMenuOpen){closeTeleportMenu(true);return}
  if(!panel.classList.contains('hidden')){closeInfo(false);return}
  if(crewPanel.style.display==='block'){closeCrewPanel(false);return}
  if(paused){resumeGame();return}
  if(mainMenu.style.display!=='none'&&theoryScreen.style.display==='none'&&welcome.style.display==='none'&&!workshopActive)return;
  pauseGame();return;
 }
 if(e.code==='KeyM'&&workshopActive&&!e.repeat){e.preventDefault();openTeleportMenu();return}
 if(e.code==='KeyB'&&workshopActive&&!e.repeat){e.preventDefault();toggleDriving();return}
 if(e.code==='KeyC'&&workshopActive&&!e.repeat){e.preventDefault();toggleVehicleCamera();return}
 if(paused||teleportMenuOpen)return;
 if(e.code==='KeyE'&&!panel.classList.contains('hidden')){closeInfo(true);return}
 if(e.code==='KeyE'&&crewPanel.style.display==='block'){closeCrewPanel(true);return}
 if(e.code==='KeyF'&&workshopActive&&!e.repeat){setFlightMode(!flightMode);return}if(e.code==='Space'){e.preventDefault();if(flightMode){keys.Space=true;return}if(workshopActive&&grounded&&!paused&&!ibcConsole.isOpen()&&crewPanel.style.display!=='block'){jumpVelocity=6.4;grounded=false}}if(e.code==='KeyG'&&carriedItem){dropCarriedItem();return}keys[e.code]=true;if(e.code==='KeyE')interact();
});
document.addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='Escape')ignoreEscapeUntilKeyup=false});
document.querySelector('#touch-flight').addEventListener('click',()=>setFlightMode(!flightMode));
document.querySelector('#touch-drive').addEventListener('click',toggleDriving);
document.querySelector('#touch-camera').addEventListener('click',toggleVehicleCamera);
document.querySelector('#touch-jump').addEventListener('click',()=>{if(flightMode)player.position.y=Math.min(2500,player.position.y+12);else if(workshopActive&&grounded&&!paused){jumpVelocity=6.4;grounded=false}});
document.querySelector('#touch-descend').addEventListener('click',()=>{if(flightMode)player.position.y=Math.max(2,player.position.y-12)});
renderer.domElement.addEventListener('click',()=>{if(!touchDevice&&workshopActive&&!isDriving&&!locked&&panel.classList.contains('hidden'))renderer.domElement.requestPointerLock?.()});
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
 look.addEventListener('pointermove',e=>{if(e.pointerId!==lookPointer||isDriving)return;const dx=e.clientX-lastLookX,dy=e.clientY-lastLookY;lastLookX=e.clientX;lastLookY=e.clientY;yaw-=dx*.004;pitch=THREE.MathUtils.clamp(pitch-dy*.0035,-1.2,1.2)});
 const endLook=e=>{if(e.pointerId===lookPointer)lookPointer=null};look.addEventListener('pointerup',endLook);look.addEventListener('pointercancel',endLook);
 document.querySelector('#touch-interact').addEventListener('click',interact);

}
let qualityLevel=(()=>{try{return localStorage.getItem('roa-graphics-quality')||'medium'}catch{return 'medium'}})();
function applyGraphicsQuality(level){qualityLevel=['low','medium','high'].includes(level)?level:'medium';const config={low:{ratio:.85,shadows:false,map:512},medium:{ratio:1.25,shadows:true,map:1536},high:{ratio:1.6,shadows:true,map:2048}}[qualityLevel];renderer.shadowMap.enabled=config.shadows;sun.shadow.mapSize.set(config.map,config.map);renderer.setPixelRatio(Math.min(devicePixelRatio,config.ratio));renderer.shadowMap.needsUpdate=true;try{localStorage.setItem('roa-graphics-quality',qualityLevel)}catch{}const selector=document.querySelector('#graphics-quality');if(selector)selector.value=qualityLevel}
applyGraphicsQuality(qualityLevel);
const clock=new THREE.Clock();let lastFrameAt=0;
function animate(){requestAnimationFrame(animate);const now=performance.now();if(now-lastFrameAt<20)return;lastFrameAt=now;const dt=Math.min(clock.getDelta(),.04);if(!paused){if(workshopActive){let moving=false;if(isDriving){
 const throttle=THREE.MathUtils.clamp((keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)+(touchDevice?-moveY:0),-1,1);
 const steer=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+(touchDevice?moveX:0);
 vehicle.update(dt,throttle,THREE.MathUtils.clamp(steer,-1,1));
 player.position.copy(vehicle.group.position);player.rotation.y=vehicle.group.rotation.y;
 yaw=vehicle.group.rotation.y;
}else if(!teleportMenuOpen&&(locked||(touchDevice&&crewPanel.style.display!=='block'&&!ibcConsole.isOpen()))){const dir=new THREE.Vector3();if(keys.KeyW||keys.ArrowUp)dir.z-=1;if(keys.KeyS||keys.ArrowDown)dir.z+=1;if(keys.KeyA||keys.ArrowLeft)dir.x-=1;if(keys.KeyD||keys.ArrowRight)dir.x+=1;if(touchDevice){dir.x+=moveX;dir.z+=moveY}dir.normalize();const sprint=keys.ShiftLeft||keys.ShiftRight;const speed=flightMode?(sprint?150:65):(sprint?8:4.8);const forward=flightMode?new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)):new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));player.position.addScaledVector(forward,-dir.z*speed*dt);player.position.addScaledVector(right,dir.x*speed*dt);player.position.x=THREE.MathUtils.clamp(player.position.x,-14000,24500);player.position.z=THREE.MathUtils.clamp(player.position.z,-14500,25000);if(flightMode){if(keys.Space)player.position.y=Math.min(2500,player.position.y+speed*dt);if(keys.ControlLeft||keys.ControlRight)player.position.y=Math.max(2,player.position.y-speed*dt)}if(dir.lengthSq()>.01)player.rotation.y=yaw+Math.PI;moving=dir.lengthSq()>.01;if(moving&&now-lastStepAt>(sprint?270:390)){audio.footstep(sprint);lastStepAt=now}playerRig.phase+=dt*(moving?10:2);const swing=moving?Math.sin(playerRig.phase)*.48:0;playerRig.legs[0].rotation.x=swing;playerRig.legs[1].rotation.x=-swing;playerRig.arms[0].rotation.x=-swing*.65;playerRig.arms[1].rotation.x=swing*.65}if(isDriving){
 if(vehicle.cameraMode==='first'){camera.position.copy(vehicle.cockpitPosition());camera.rotation.order='YXZ';camera.rotation.set(0,vehicle.group.rotation.y,0)}
 else{const desired=vehicle.followPosition();camera.position.lerp(desired,1-Math.exp(-5*dt));camera.lookAt(vehicle.group.position.x,1.2,vehicle.group.position.z)}
 updateVehicleControls();
}else{
 if(!flightMode&&(!grounded||player.position.y>0)){jumpVelocity-=18*dt;player.position.y+=jumpVelocity*dt;if(player.position.y<=0){player.position.y=0;jumpVelocity=0;grounded=true}}
 camera.position.set(player.position.x,player.position.y+1.66+(moving?Math.sin(playerRig.phase*2)*.025:0),player.position.z);camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);pick()
}}else{selected=null;target.style.opacity='0'}for(const hit of inspectables){const item=hit.userData.inspect;if(item?.kind==='pump'&&item.running)item.rotor.rotation.z+=dt*12}if(performance.now()<handActionUntil){const pulse=Math.sin((handActionUntil-performance.now())/520*Math.PI);firstPersonHands.position.z=-pulse*.22;firstPersonHands.rotation.x=-pulse*.18}else{firstPersonHands.position.z=0;firstPersonHands.rotation.x=0}updateCompanions(dt);updateAmbientDialogue();multiplayer.update()}renderer.render(scene,camera)}
animate();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,qualityLevel==='low'?.85:qualityLevel==='high'?1.6:1.25))});
setTimeout(()=>{const l=document.querySelector('#loading');l.style.opacity='0';setTimeout(()=>l.remove(),550)},300);