// Lightweight procedural campus for Resin Operator Academy.
// Representative training layout: not an engineering or operating drawing.
export function createPlant(scene, THREE, M, helpers) {
  const { box, cyl, pipe, plate } = helpers;
  const concrete = M.concrete, steel = M.steel, dark = M.dark;
  const yellow = M.yellow, blue = M.blue, orange = M.orange;
  const makeMat = (color, metalness=0, roughness=.7) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const asphalt = makeMat(0x303a3d, .08, .96);
  const pale = makeMat(0xb7c0bd, .18, .72);
  const red = makeMat(0x9b5140, .35, .55);
  const green = makeMat(0x657e70, .25, .65);
  const glass = new THREE.MeshStandardMaterial({color:0x9fc4c5, transparent:true, opacity:.28, roughness:.15});
  const slab = (x,z,w,d) => box(scene,'process area slab',[w,.18,d],[x,.08,z],concrete);
  const sign = (text,x,z,y=7) => {
    const canvas=document.createElement('canvas'); canvas.width=768; canvas.height=144;
    const ctx=canvas.getContext('2d'); ctx.fillStyle='#18252b'; ctx.fillRect(0,0,768,144);
    ctx.strokeStyle='#d5a35e'; ctx.lineWidth=7; ctx.strokeRect(4,4,760,136);
    ctx.fillStyle='#f0eee7'; ctx.font='bold 43px Arial'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(text,384,73,720);
    const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
    // The rear face needs a horizontally mirrored texture because the panel is viewed from the opposite direction.
    const backCanvas=document.createElement('canvas'); backCanvas.width=canvas.width; backCanvas.height=canvas.height;
    const backCtx=backCanvas.getContext('2d'); backCtx.translate(backCanvas.width,0); backCtx.scale(-1,1); backCtx.drawImage(canvas,0,0);
    const backTexture=new THREE.CanvasTexture(backCanvas); backTexture.colorSpace=THREE.SRGBColorSpace;
    const group=new THREE.Group(); group.position.set(x,y,z); scene.add(group);
    const front=new THREE.Mesh(new THREE.PlaneGeometry(5.6,1.05),new THREE.MeshBasicMaterial({map:texture}));
    front.position.z=.012; group.add(front);
    const back=new THREE.Mesh(new THREE.PlaneGeometry(5.6,1.05),new THREE.MeshBasicMaterial({map:backTexture}));
    back.position.z=-.012; back.rotation.y=Math.PI; group.add(back);
    return group;
  };
  const tank = (x,z,r,h,id,mat=M.paint) => {
    const g = new THREE.Group(); g.position.set(x,0,z); scene.add(g);
    cyl(g,'vertical storage tank',r,r,h,[0,h/2+.18,0],mat,28);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r,20,10,0,Math.PI*2,0,Math.PI/2),mat);
    dome.position.y=h+.18; dome.castShadow=true; g.add(dome);
    cyl(g,'tank vent',.13,.13,.5,[0,h+.48,0],dark,12);
    for(let a=0;a<4;a++){const q=a*Math.PI/2;box(g,'tank leg',[.14,.55,.14],[Math.cos(q)*r*.72,.28,Math.sin(q)*r*.72],dark)}
    pipe(g,[[r,.65,0],[r+.65,.65,0],[r+.65,.28,0],[r+1.15,.28,0]],.055,blue);
    plate(g,id,[0,h*.65,r+.02]);
    return g;
  };
  const vessel=(x,z,id,h=7,r=1.05,mat=steel)=>{
    const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
    cyl(g,'process vessel',r,r,h,[0,h/2+.2,0],mat,32);
    const cap=new THREE.Mesh(new THREE.SphereGeometry(r,24,12,0,Math.PI*2,0,Math.PI/2),mat);
    cap.position.y=h+.2;cap.castShadow=true;g.add(cap);
    cyl(g,'top drive',.28,.28,.8,[0,h+.7,0],dark,16);
    cyl(g,'motor',.38,.38,.55,[0,h+1.35,0],M.paint,20);
    for(let a=0;a<4;a++){const q=a*Math.PI/2;box(g,'support',[.16,1,.16],[Math.cos(q)*r*.72,.55,Math.sin(q)*r*.72],dark)}
    pipe(g,[[r,.9,0],[r+1,.9,0],[r+1,2.1,0],[r+1.7,2.1,0]],.07,orange);
    plate(g,id,[0,h*.55,r+.02]);
    return g;
  };
  const pump=(x,z,id)=>{
    const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
    box(g,'pump foundation',[2.2,.22,1.3],[0,.14,0],dark);
    box(g,'motor',[.85,.72,.72],[-.45,.62,0],M.paint);
    cyl(g,'pump housing',.42,.42,.55,[.48,.65,0],steel,24,[0,0,Math.PI/2]);
    cyl(g,'flange',.27,.27,.12,[.82,.65,0],dark,18,[0,0,Math.PI/2]);
    pipe(g,[[-.45,1,0],[-.45,1.45,0],[.5,1.45,0],[.5,1.05,0]],.055,blue);
    plate(g,id,[0,1.35,.67]);
  };
  const canopy=(cx,cz,w,d,roofY=9)=>{
    slab(cx,cz,w,d);
    for(const x of [cx-w/2+1,cx+w/2-1]) for(const z of [cz-d/2+1,cz+d/2-1]){
      box(scene,'canopy column',[.35,roofY,.35],[x,roofY/2+.15,z],dark);
      box(scene,'column base',[.75,.2,.75],[x,.2,z],steel);
    }
    box(scene,'roof edge',[w,.3,.45],[cx,roofY,cz-d/2],dark);
    box(scene,'roof edge',[w,.3,.45],[cx,roofY,cz+d/2],dark);
    box(scene,'roof beam',[.45,.3,d],[cx-w/2,roofY,cz],dark);
    box(scene,'roof beam',[.45,.3,d],[cx+w/2,roofY,cz],dark);
    for(let x=cx-w/2+3;x<cx+w/2;x+=4)box(scene,'roof purlin',[.14,.18,d],[x,roofY-.22,cz],steel);
    for(const z of [cz-d/2+1,cz+d/2-1]){
      box(scene,'safety rail',[w-2,.08,.08],[cx,1.15,z],yellow);
    }
  };

  // Internal roads and pedestrian routes.
  box(scene,'main asphalt road',[12,.08,132],[0,.04,0],asphalt,false);
  box(scene,'cross asphalt road',[150,.08,10],[0,.045,12],asphalt,false);
  box(scene,'north service road',[150,.08,9],[0,.045,-43],asphalt,false);
  for(let z=-62;z<=62;z+=8)box(scene,'road centre marking',[.18,.012,3],[0,.09,z],pale,false);
  for(let x=-70;x<=70;x+=8)box(scene,'road centre marking',[3,.012,.18],[x,.095,12],pale,false);
  // Walkway stripes around the main reactor workshop.
  for(let x=-22;x<=22;x+=3)box(scene,'pedestrian marking',[.12,.018,1.2],[x,.11,19],yellow,false);

  // FORMALIN unit: outdoor process frames, tall columns, storage and transfer pumps.
  canopy(-49,-24,34,30,10);
  sign('УЧАСТОК ФОРМАЛИНА',-49,-8,8.5);
  vessel(-58,-28,'F-101',12,1.15,steel);
  vessel(-50,-29,'F-102',10,1.05,steel);
  vessel(-42,-28,'F-103',8,1.0,steel);
  tank(-58,-12,2.1,5,'T-F01',green);
  tank(-49,-12,2.1,5,'T-F02',green);
  tank(-40,-12,2.1,5,'T-F03',green);
  pump(-57,-39,'P-F01'); pump(-48,-39,'P-F02');
  // Distinctive elevated process tower and stack (visual landmarks only).
  cyl(scene,'formalin process tower',1.45,1.8,15,[-44,7.7,-23],steel,28);
  cyl(scene,'tower upper section',1.1,1.45,5,[-44,17.4,-23],pale,28);
  cyl(scene,'formalin stack',.62,.8,19,[-61,9.7,-18],dark,20);
  pipe(scene,[[-62,7,-24],[-58,7,-24],[-54,8,-24],[-50,8,-24],[-45,8,-24]],.12,blue);
  pipe(scene,[[-57,10,-16],[-50,10,-16],[-44,10,-16],[-38,10,-16]],.1,orange);

  // KF resin unit is the existing central reactor workshop.
  sign('УЧАСТОК КФ-СМОЛ',0,-17,8.2);
  // A pipe bridge links the existing workshop to the formalin and FF units.
  for(const x of [-35,-20,0,20,35]){
    box(scene,'pipe rack trestle',[.28,7,.28],[x,3.5,-5],dark);
    box(scene,'pipe rack crossbar',[5,.2,.25],[x,6.8,-5],steel);
  }
  pipe(scene,[[-61,7.0,-5],[-40,7,-5],[-20,7,-5],[0,7,-5],[20,7,-5],[42,7,-5],[61,7,-5]],.13,blue);
  pipe(scene,[[-61,6.5,-4.5],[-40,6.5,-4.5],[-20,6.5,-4.5],[0,6.5,-4.5],[20,6.5,-4.5],[42,6.5,-4.5],[61,6.5,-4.5]],.1,orange);

  // FF resin unit: separate open-sided production hall with reactor train.
  canopy(49,-24,34,30,10);
  sign('УЧАСТОК ФФ-СМОЛ',49,-8,8.5);
  vessel(40,-29,'R-FF-01',8,1.25,steel);
  vessel(49,-29,'R-FF-02',9,1.25,steel);
  vessel(58,-29,'R-FF-03',8,1.25,steel);
  tank(40,-12,1.8,4.5,'T-FF01',red);
  tank(49,-12,1.8,4.5,'T-FF02',red);
  tank(58,-12,1.8,4.5,'T-FF03',red);
  pump(40,-39,'P-FF01'); pump(51,-39,'P-FF02');
  pipe(scene,[[38,5,-34],[38,6,-24],[49,6,-24],[60,6,-24],[60,5,-15]],.11,orange);

  // Shared raw-material and finished-product tank farm.
  slab(0,47,54,27);
  sign('РЕЗЕРВУАРНЫЙ ПАРК',0,60,6.3);
  for(let i=0;i<6;i++){
    const x=-21+i*8.4;
    tank(x,43,2.35,6.2,'T-'+String(i+1).padStart(2,'0'),i%2?green:M.paint);
    box(scene,'tank bund wall',[.22,1.1,7],[x+3.8,.65,43],yellow);
  }
  pipe(scene,[[-25,8,36],[-15,8,36],[0,8,36],[15,8,36],[25,8,36]],.12,blue);

  // Warehouse, loading bays and tanker stand.
  slab(48,47,36,26);
  box(scene,'raw material warehouse',[27,9,16],[50,4.7,47],green);
  box(scene,'warehouse roof',[29,.5,18],[50,9.4,47],dark);
  for(const x of [42,49,56]){
    box(scene,'loading shutter',[3.8,5,.16],[x,2.7,38.9],dark);
    box(scene,'loading dock',[4.2,.65,2.2],[x,.45,37.8],steel);
  }
  sign('СКЛАД И ПОГРУЗКА',50,38,7.2);
  // Simplified stationary tanker trailer and tractor.
  box(scene,'tanker chassis',[12,.45,2.2],[70,.85,51],dark);
  cyl(scene,'road tanker',1.05,1.05,9,[68,2.1,51],steel,28,[0,0,Math.PI/2]);
  box(scene,'tractor cab',[3.2,2.8,2.6],[77,1.8,51],blue);
  for(const x of [64,71,77])for(const z of [49.8,52.2])cyl(scene,'truck wheel',.52,.52,.28,[x,.55,z],dark,16,[Math.PI/2,0,0]);

  // Control / operator building and utility substation.
  slab(-49,46,30,22);
  box(scene,'operator building',[22,6,13],[-49,3.1,46],pale);
  box(scene,'operator roof',[23,.35,14],[-49,6.25,46],dark);
  for(const x of [-56,-50,-44])box(scene,'operator window',[3,1.7,.08],[x,3.8,39.45],glass,false);
  sign('ОПЕРАТОРНАЯ',-49,39.3,5.1);
  slab(-75,44,12,20);
  for(let i=0;i<3;i++){
    box(scene,'electrical cabinet',[2.1,3.4,1.4],[-78+i*3,1.8,44],M.paint);
    box(scene,'cabinet vent',[1.3,.12,.04],[-78+i*3,2.3,43.25],dark);
  }
  sign('ЭЛЕКТРОПОДСТАНЦИЯ',-75,34,4.7);


  // Additional north production and utility belt in the site master plan.
  // These are training-layout representations, not engineering drawings.
  canopy(-37,-53,24,16,8.5);
  sign('УЧАСТОК МКФ / МФ СМОЛ',-37,-46,7.2);
  vessel(-45,-55,'R-MF-01',7,1.05,steel);
  vessel(-37,-55,'R-MF-02',8,1.05,steel);
  vessel(-29,-55,'R-MK-01',7,1.05,steel);
  tank(-45,-48,1.25,3.8,'T-MF01',green);
  tank(-37,-48,1.25,3.8,'T-MF02',green);
  tank(-29,-48,1.25,3.8,'T-MK01',green);
  pump(-44,-61,'P-MF01');
  pump(-32,-61,'P-MK01');

  canopy(-5,-53,24,16,8.5);
  sign('УЧАСТОК ПАЕ',-5,-46,7.2);
  vessel(-13,-55,'R-PAE-01',8,1.15,steel);
  vessel(-5,-55,'R-PAE-02',8,1.15,steel);
  vessel(3,-55,'R-PAE-03',7,1.05,steel);
  tank(-13,-48,1.3,4,'T-PAE01',red);
  tank(-5,-48,1.3,4,'T-PAE02',red);
  pump(-10,-61,'P-PAE01');

  canopy(27,-53,24,16,8.5);
  sign('КОТЕЛЬНАЯ И ВОДОПОДГОТОВКА',27,-46,7.2);
  box(scene,'boiler house',[8,5.5,6],[23,2.9,-54],green);
  cyl(scene,'boiler stack',.48,.62,11,[30,5.7,-55],dark,20);
  for(const x of [19,25,31]){
    tank(x,-48,1.05,3.6,'W-'+String(x+60),pale);
  }
  pump(22,-61,'P-UT01');
  pump(31,-61,'P-UT02');

  canopy(59,-53,18,16,8.5);
  sign('ЛАБОРАТОРИЯ И РЕМОНТНАЯ ЗОНА',59,-46,7.2);
  box(scene,'laboratory building',[7,4.2,5],[55,2.25,-54],pale);
  box(scene,'maintenance workshop',[7,4.2,5],[64,2.25,-54],green);
  for(const x of [53,57,61,65])box(scene,'workshop bay door',[1.1,2.6,.08],[x,1.45,-51.45],dark);
  // Overhead utility headers visually connect the new production belt.
  pipe(scene,[[-49,7,-44],[-37,7,-44],[-20,7,-44],[-5,7,-44],[12,7,-44],[27,7,-44],[45,7,-44],[59,7,-44]],.12,blue);
  pipe(scene,[[-49,6.55,-43.5],[-37,6.55,-43.5],[-20,6.55,-43.5],[-5,6.55,-43.5],[12,6.55,-43.5],[27,6.55,-43.5],[45,6.55,-43.5],[59,6.55,-43.5]],.095,orange);


  // Finished resin dispatch warehouse and dedicated loading apron.
  canopy(-68,25,22,18,8);
  sign('СКЛАД ГОТОВОЙ ПРОДУКЦИИ',-68,16,6.8);
  box(scene,'finished goods warehouse',[17,7.5,12],[-68,4.0,26],green);
  box(scene,'finished goods warehouse roof',[18,.45,13],[-68,7.95,26],dark);
  for(const x of [-74,-68,-62]){
    box(scene,'finished goods loading shutter',[3.1,4.4,.16],[x,2.55,19.85],dark);
    box(scene,'finished goods loading dock',[3.7,.6,2.0],[x,.42,18.9],steel);
    box(scene,'dock safety bollard',[.18,1.1,.18],[x-2.0,.55,18.0],yellow);
    box(scene,'dock safety bollard',[.18,1.1,.18],[x+2.0,.55,18.0],yellow);
  }
  // Road tanker raw-material receiving and unloading station.
  // Visual training layout only; no real chemical transfer parameters are represented.
  canopy(27,24,24,16,8.2);
  sign('ПРИЁМ СЫРЬЯ / СЛИВ АВТОЦИСТЕРН',27,15.2,6.8);
  slab(27,24,25,17);
  for(const x of [20.5,33.5]){
    // Two marked tanker lanes with a parked road tanker in each bay.
    box(scene,'tanker bay lane',[7.2,.025,12],[x,.205,24],yellow,false);
    box(scene,'tanker chassis',[2.5,.48,9.5],[x,.72,24],dark);
    cyl(scene,'chemical road tanker',1.12,1.12,7.8,[x,2.0,24],steel,28,[Math.PI/2,0,0]);
    for(const z of [20.8,24.2,27.2])for(const dx of [-1.25,1.25]){
      cyl(scene,'tanker wheel',.48,.48,.28,[x+dx,.52,z],dark,16,[0,0,Math.PI/2]);
    }
    box(scene,'tanker tractor cab',[2.8,2.5,2.5],[x,1.65,30.2],blue);
    box(scene,'tanker cab window',[1.7,1.0,.06],[x,2.0,28.92],glass,false);
    // Hose station, pipe support and transfer connection.
    box(scene,'unloading hose cabinet',[.9,1.6,.65],[x-3.1,.9,18.3],green);
    box(scene,'hose cabinet door',[.68,1.15,.05],[x-3.1,1.0,17.96],dark);
    box(scene,'hose gantry column',[.22,6.2,.22],[x+3.1,3.1,20],dark);
    box(scene,'hose gantry arm',[6.2,.22,.22],[x,6.1,20],steel);
    pipe(scene,[[x+2.9,5.9,20],[x+2.9,4.2,20],[x+1.6,3.6,22],[x,3.2,24]],.075,blue);
    pump(x+3.2,29.4,'P-UNLOAD-'+(x<27?'01':'02'));
    // Wheel stops and safety bollards around each unloading position.
    for(const dx of [-4.2,4.2]){
      box(scene,'tanker wheel stop',[.25,.25,2.4],[x+dx,.25,24],yellow);
      box(scene,'unloading safety bollard',[.2,1.15,.2],[x+dx,.58,18.1],yellow);
    }
  }
  // Shared transfer header routed toward the storage tank farm.
  pipe(scene,[[24,5.8,20],[24,5.8,31],[27,5.8,34],[27,5.8,38]],.13,blue);
  pipe(scene,[[30,5.3,20],[30,5.3,31],[27,5.3,34],[27,5.3,38]],.1,orange);
  // Spill-containment curb, grounding point and emergency wash station.
  for(const x of [14.8,39.2])box(scene,'spill containment curb',[.22,.55,16],[x,.28,24],yellow);
  for(const z of [16,32])box(scene,'spill containment curb',[24,.55,.22],[27,.28,z],yellow);
  box(scene,'tanker grounding station',[.55,1.3,.55],[15.8,.65,18],green);
  box(scene,'emergency shower post',[.16,2.5,.16],[38,1.25,30],yellow);
  cyl(scene,'emergency shower head',.32,.32,.12,[38,2.55,30],yellow,16);
  box(scene,'eyewash basin',[.85,.25,.5],[36.9,1.0,30],green);
  sign('АВАРИЙНЫЙ ДУШ / ПРОМЫВКА ГЛАЗ',36,32.2,3.6);

  // Fire-water reserve and fire-pump house, separated from process storage.
  canopy(69,25,20,18,7.5);
  sign('ПОЖАРНОЕ ХОЗЯЙСТВО',69,16,6.6);
  tank(64,24,2.15,5.2,'FW-TK01',red);
  tank(73,24,2.15,5.2,'FW-TK02',red);
  box(scene,'fire pump house',[7,4.2,5],[69,2.25,32],red);
  box(scene,'fire pump house roof',[7.4,.3,5.4],[69,4.55,32],dark);
  pump(66,32,'FW-P01');
  pump(73,32,'FW-P02');
  pipe(scene,[[62,1.2,24],[58,1.2,24],[58,1.2,12],[50,1.2,12],[40,1.2,12]],.12,red);
  // Marked vehicle circulation and a truck inspection / weighbridge lane.
  box(scene,'truck weighbridge',[15,.18,4.2],[0,.16,61],dark);
  box(scene,'weighbridge deck',[14.4,.12,3.5],[0,.31,61],steel);
  for(const x of [-5.5,5.5]){
    box(scene,'weighbridge sensor housing',[.45,.38,.55],[x,.5,61],yellow);
  }
  sign('КОНТРОЛЬ ВЪЕЗДА И ВЕСОВАЯ',0,58.2,3.6);
  // Clearly marked pedestrian crossing between the southern service areas.
  for(let x=-8;x<=8;x+=2)box(scene,'pedestrian crossing stripe',[.9,.025,3.2],[x,.105,12],pale,false);

  // Approximate 6-hectare training campus envelope: 240 x 250 m.
  // This is a visual masterplan, not a surveyed cadastral boundary.
  // Extend the main access road from the existing process campus to the new gate.
  box(scene,'main entrance access road',[12,.08,62],[0,.045,94],asphalt,false);
  box(scene,'north perimeter service road',[220,.08,8],[0,.045,113],asphalt,false);
  box(scene,'west perimeter service road',[8,.08,218],[-112,.045,0],asphalt,false);
  box(scene,'east perimeter service road',[8,.08,218],[112,.045,0],asphalt,false);
  box(scene,'south perimeter service road',[220,.08,8],[0,.045,-113],asphalt,false);
  for(let z=66;z<=122;z+=8)box(scene,'entrance road centre marking',[.18,.012,3],[0,.095,z],pale,false);

  // Security checkpoint and controlled vehicle entry.
  slab(-17,105,15,12);
  box(scene,'security checkpoint building',[10,3.4,7],[-17,1.9,105],pale);
  box(scene,'security checkpoint roof',[10.6,.28,7.6],[-17,3.75,105],dark);
  for(const x of [-20,-14])box(scene,'security checkpoint window',[2,1.25,.08],[x,2.35,101.45],glass,false);
  sign('КПП / ОХРАНА',-17,100.8,4.7);
  for(const x of [-8,8]){
    box(scene,'main gate pier',[.8,3.4,.8],[x,1.7,125],steel);
    box(scene,'main gate lamp',[.28,.28,.28],[x,3.5,125],yellow);
  }
  sign('RESIN OPERATOR ACADEMY',0,124.1,4.3);
  box(scene,'vehicle barrier post',[.32,1.4,.32],[-6,.7,116],yellow);
  box(scene,'vehicle barrier arm',[.16,.16,10],[0,1.35,116],yellow);
  // Visitor and staff parking, separated from tanker circulation.
  slab(34,94,44,28);
  box(scene,'staff parking asphalt',[42,.08,25],[34,.045,94],asphalt,false);
  for(let x=14;x<=54;x+=4){
    box(scene,'parking bay marking',[.09,.018,10],[x,.095,94],pale,false);
  }
  for(const x of [18,26,34,42,50]){
    box(scene,'parked staff vehicle body',[1.8,.72,3.8],[x,.62,93],blue);
    box(scene,'parked staff vehicle roof',[1.45,.55,1.9],[x,.98,93.1],pale);
    for(const dx of [-.72,.72])for(const z of [91.7,94.3]){
      cyl(scene,'parked vehicle wheel',.28,.28,.18,[x+dx,.34,z],dark,12,[Math.PI/2,0,0]);
    }
  }
  sign('ПАРКОВКА ПЕРСОНАЛА',34,79.8,4.4);
  // Truck staging bays before the gate; kept outside the production roads.
  slab(-53,94,42,28);
  box(scene,'truck staging asphalt',[40,.08,26],[-53,.045,94],asphalt,false);
  for(const x of [-66,-53,-40]){
    box(scene,'truck staging lane marking',[.12,.02,20],[x,.1,94],yellow,false);
    box(scene,'staged truck chassis',[2.4,.5,8],[x,.65,94],dark);
    cyl(scene,'staged road tanker',.92,.92,6.6,[x,1.75,94],steel,24,[Math.PI/2,0,0]);
    box(scene,'staged truck cab',[2.5,2.2,2.4],[x,1.45,99.2],blue);
  }
  sign('ОЖИДАНИЕ АВТОТРАНСПОРТА',-53,78.8,4.4);
  // Emergency assembly point and marked pedestrian connection to the gate.
  slab(-88,94,22,18);
  box(scene,'emergency assembly surface',[20,.06,16],[-88,.04,94],green,false);
  for(let x=-96;x<=-80;x+=4)box(scene,'assembly point marking',[.12,.025,12],[x,.09,94],pale,false);
  sign('СБОР ПЕРСОНАЛА',-88,83.8,3.9);

  // Outer security fence around the approximate 240 x 250 m campus.
  for(let x=-120;x<=120;x+=4){
    for(const z of [-125,125]){
      if(z===125 && Math.abs(x)<=10)continue;
      box(scene,'perimeter fence post',[.14,2.4,.14],[x,1.2,z],dark,false);
    }
    if(Math.abs(x)>10){
      for(const z of [-125,125]){
        box(scene,'perimeter fence rail',[3.9,.09,.08],[x+2,1.95,z],steel,false);
        box(scene,'perimeter fence rail',[3.9,.09,.08],[x+2,.65,z],steel,false);
      }
    }
  }
  for(let z=-121;z<=121;z+=4)for(const x of [-120,120]){
    box(scene,'perimeter fence post',[.14,2.4,.14],[x,1.2,z],dark,false);
    box(scene,'perimeter fence rail',[.08,.09,3.9],[x,1.95,z+2],steel,false);
    box(scene,'perimeter fence rail',[.08,.09,3.9],[x,.65,z+2],steel,false);
  }

  // Cooling-water and wastewater treatment block: essential shared plant utilities.
  // Training-scale visual representation; not a process or environmental engineering drawing.
  slab(83,-78,34,32);
  sign('ОБОРОТНОЕ ВОДОСНАБЖЕНИЕ',83,-62,6.2);
  // Two induced-draft cooling cells with visible fan decks and louvred sides.
  for(const [x,z] of [[74,-76],[84,-76]]){
    box(scene,'cooling tower basin',[8,.7,8],[x,.42,z],steel);
    box(scene,'cooling tower louvre body',[7.2,5.8,7.2],[x,3.55,z],pale);
    for(let y=1.1;y<=5.7;y+=.8){
      for(const side of [-1,1]){
        box(scene,'cooling tower louvre',[7.25,.12,.12],[x,y,z+side*3.62],steel);
        box(scene,'cooling tower louvre',[.12,.12,7.25],[x+side*3.62,y,z],steel);
      }
    }
    box(scene,'cooling tower fan deck',[7.8,.3,7.8],[x,6.55,z],dark);
    cyl(scene,'cooling tower fan hub',.55,.55,.65,[x,7.0,z],yellow,20);
    for(let a=0;a<6;a++){
      const blade=box(scene,'cooling tower fan blade',[.18,.08,2.4],[x,7.02,z+1.25],pale);
      blade.rotation.y=a*Math.PI/3;
    }
    box(scene,'cooling tower drift eliminator',[7.1,.18,7.1],[x,7.45,z],steel);
  }
  // Make-up water tanks and water-treatment skid.
  tank(96,-70,2.2,5.2,'WT-01',pale);
  tank(96,-84,2.2,5.2,'WT-02',pale);
  canopy(96,-77,11,22,6.5);
  sign('ВОДОПОДГОТОВКА',96,-64.5,5.2);
  for(const x of [92,97,102]){
    box(scene,'water treatment filter vessel',[1.3,3.4,1.3],[x,1.9,-77],steel);
    cyl(scene,'filter top cap',.72,.72,.24,[x,3.72,-77],dark,18);
    pipe(scene,[[x,3.9,-77],[x,4.6,-77],[x+1,4.6,-77]],.065,blue);
  }
  pump(91,-90,'P-WT01');
  pump(101,-90,'P-WT02');
  pipe(scene,[[74,1.2,-76],[68,1.2,-76],[68,1.2,-54],[59,1.2,-44]],.14,blue);
  pipe(scene,[[84,1.5,-76],[87,1.5,-76],[87,1.5,-54],[45,1.5,-44]],.11,orange);

  // Industrial wastewater collection, equalisation and clarification.
  slab(82,-101,38,19);
  sign('ОЧИСТНЫЕ СООРУЖЕНИЯ',82,-92,5.6);
  for(const [x,z,label] of [[69,-103,'WW-01'],[81,-103,'WW-02'],[93,-103,'WW-03']]){
    box(scene,'wastewater basin wall',[10,.8,8],[x,.4,z],steel);
    box(scene,'wastewater basin water',[9.35,.08,7.35],[x,.84,z],glass,false);
    for(let dx=-3;dx<=3;dx+=1.5){
      box(scene,'wastewater aeration bridge',[.12,.16,7.5],[x+dx,1.1,z],dark);
    }
    box(scene,'wastewater basin ID plate',[2.2,.65,.12],[x,1.45,z-4.1],yellow);
    // Aeration pipe header and diffuser drops are visual only.
    pipe(scene,[[x-3,1.25,z],[x,1.25,z],[x+3,1.25,z]],.06,blue);
  }
  box(scene,'wastewater operator shelter',[7,3.2,5],[105,1.8,-101],green);
  box(scene,'wastewater shelter roof',[7.4,.25,5.4],[105,3.55,-101],dark);
  pump(102,-108,'P-WW01');
  pump(111,-108,'P-WW02');
  pipe(scene,[[69,1.5,-98],[69,2.2,-91],[82,2.2,-91],[82,1.5,-88]],.12,blue);
  pipe(scene,[[93,1.5,-98],[93,2.2,-91],[102,2.2,-91]],.1,orange);
}
