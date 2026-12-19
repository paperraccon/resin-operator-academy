// Medium-quality industrial detail pass for the reactor workshop.
// All values are illustrative visuals, not engineering drawings.
export function addWorkshopDetail(scene, THREE, M) {
  const mat = (color, metalness=0, roughness=.6) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const steelDark = mat(0x39464a,.78,.34);
  const stainless = mat(0xb4bec0,.86,.24);
  const safetyYellow = mat(0xe0ad43,.28,.48);
  const rubber = mat(0x20282b,.08,.82);
  const concrete = mat(0x777b77,.08,.96);

  // Small procedural surface textures add material character without large downloads.
  function noiseTexture(base, seed, streaks=false) {
    const canvas=document.createElement('canvas'); canvas.width=256; canvas.height=256;
    const ctx=canvas.getContext('2d'); ctx.fillStyle=base; ctx.fillRect(0,0,256,256);
    let s=seed>>>0;
    const rand=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
    for(let i=0;i<2600;i++){
      const x=rand()*256,y=rand()*256,a=.025+rand()*.12,r=.4+rand()*(streaks?2.2:3.8);
      ctx.fillStyle='rgba(12,18,19,'+a+')';
      if(streaks)ctx.fillRect(x,y,r,.45);else{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
    }
    for(let i=0;i<(streaks?170:55);i++){
      ctx.strokeStyle=streaks?'rgba(235,240,238,.10)':'rgba(24,31,31,.08)';
      ctx.lineWidth=streaks?.5:1;ctx.beginPath();
      const x=rand()*256,y=rand()*256;ctx.moveTo(x,y);ctx.lineTo(x+(streaks?18:5)*rand(),y+(streaks?1:5)*rand());ctx.stroke();
    }
    const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
  }
  const concreteMap=noiseTexture('#858986',1942);
  const metalMap=noiseTexture('#aeb8b8',3011,true);
  const floor=scene.children.find(o=>o.isMesh&&o.geometry?.type==='PlaneGeometry'&&o.geometry.parameters?.width===180);
  if(floor){floor.material=concrete.clone();floor.material.map=concreteMap;floor.material.bumpMap=concreteMap;floor.material.bumpScale=.055;floor.material.needsUpdate=true;concreteMap.repeat.set(18,14)}
  M.steel.map=metalMap;M.steel.bumpMap=metalMap;M.steel.bumpScale=.018;M.steel.needsUpdate=true;
  M.paint.bumpMap=metalMap;M.paint.bumpScale=.012;M.paint.needsUpdate=true;

  const addBox=(name,size,pos,material,parent=scene,cast=true)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),material);mesh.name=name;mesh.position.set(...pos);
    mesh.castShadow=cast;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  const addCylinder=(name,r,h,pos,material,parent=scene,segments=16,rotation=[0,0,0])=>{
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,segments),material);mesh.name=name;
    mesh.position.set(...pos);mesh.rotation.set(...rotation);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  const addBoltRing=(parent,cx,cy,cz,r,count,boltMat,axis='z')=>{
    for(let i=0;i<count;i++){
      const a=i/ count*Math.PI*2;
      const b=addCylinder('flange bolt',.035,.055,[cx+Math.cos(a)*r,cy+Math.sin(a)*r,cz],boltMat,parent,8,axis==='z'?[Math.PI/2,0,0]:[0,0,0]);
      if(axis==='y')b.position.set(cx+Math.cos(a)*r,cy,cz+Math.sin(a)*r);
    }
  };

  // Manways, bolted inspection covers and jacket stiffeners on the two main reactors.
  for(const [x,z,id] of [[-6,-3,'R-101'],[1,-3,'R-102']]){
    const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
    for(const y of [1.72,4.38]){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(1.245,.065,8,48),steelDark);
      ring.rotation.x=Math.PI/2;ring.position.y=y;g.add(ring);
      for(let i=0;i<20;i++){const a=i/20*Math.PI*2;addCylinder('reactor band fastener',.027,.06,[Math.cos(a)*1.29,y,Math.sin(a)*1.29],safetyYellow,g,8,[Math.PI/2,0,0])}
    }
    const cover=new THREE.Group();cover.position.set(0,3.05,1.255);g.add(cover);
    const disk=new THREE.Mesh(new THREE.CylinderGeometry(.37,.37,.11,32),steelDark);disk.rotation.x=Math.PI/2;cover.add(disk);
    const face=new THREE.Mesh(new THREE.CylinderGeometry(.29,.29,.12,32),stainless);face.rotation.x=Math.PI/2;face.position.z=.025;cover.add(face);
    for(let i=0;i<12;i++){const a=i/12*Math.PI*2;addCylinder('manway bolt',.035,.065,[Math.cos(a)*.33,Math.sin(a)*.33,.095],safetyYellow,cover,8,[Math.PI/2,0,0])}
    addBox('reactor nameplate frame',[.72,.24,.035],[0,4.05,1.27],steelDark,g);
    addBox('reactor nameplate',[.64,.16,.045],[0,4.05,1.295],safetyYellow,g);
    // Narrow jacket ribs catch highlights and make the shell read as heavy process equipment.
    for(let i=0;i<12;i++){
      const a=i/12*Math.PI*2;
      const rib=addBox('reactor jacket rib',[.045,2.35,.055],[Math.cos(a)*1.235,3.02,Math.sin(a)*1.235],steelDark,g);
      rib.rotation.y=-a;
    }
    // Top motor cooling fins.
    for(let i=0;i<10;i++){
      const a=i/10*Math.PI*2;
      const fin=addBox('motor cooling fin',[.035,.34,.22],[Math.cos(a)*.39,5.82,Math.sin(a)*.39],steelDark,g);
      fin.rotation.y=-a;
    }
  }

  // Flanged pipe joints and supports across the visible overhead pipe bridge.
  const flange=(x,y,z,r=.16)=>{
    const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.035,7,24),steelDark);
    ring.position.set(x,y,z);ring.rotation.x=Math.PI/2;scene.add(ring);
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2;addCylinder('pipe flange bolt',.025,.07,[x+Math.cos(a)*r,y+Math.sin(a)*r,z],safetyYellow,scene,8,[Math.PI/2,0,0])}
  };
  for(const x of [-20,-12,-4,4,12,20]){flange(x,7.5,-11,.18);flange(x,7.05,-10.4,.15)}
  for(const x of [-18,-10,-2,6,14,22]){
    addBox('pipe shoe',[.55,.14,.42],[x,6.82,-11],steelDark);
    addBox('pipe rack cross brace',[.12,1.1,.12],[x,6.1,-11],steelDark);
  }

  // Anti-slip grating service strip, yellow edge markings and floor drainage.
  for(let i=0;i<28;i++)addBox('walkway grating slat',[.055,.035,2.25],[-13+i*.72,.16,2.1],steelDark,scene,false);
  for(const x of [-13.35,6.55])addBox('walkway safety edge',[.09,.035,2.5],[x,.18,2.1],safetyYellow,scene,false);
  for(const [x,z] of [[-17,-2],[10,2],[-2,10]]){
    const drain=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,.035,24),steelDark);drain.position.set(x,.12,z);scene.add(drain);
    for(let k=-2;k<=2;k++)addBox('floor drain slot',[.035,.012,.48],[x+k*.105,.145,z],rubber,scene,false);
  }
  // Cable trays and hanging brackets along the upper service level.
  for(const z of [-8,3,11]){
    addBox('cable tray',[.48,.12,25],[23,7.95,z],steelDark);
    for(let x=12;x<=24;x+=3)addBox('cable tray bracket',[.12,.42,.12],[x,7.72,z],steelDark);
    for(let x=12;x<=24;x+=.5)addBox('cable tray rung',[.48,.035,.045],[23,8.03,z-12.5+(x-12)],stainless,scene,false);
  }
  // Safety bollards and protective guards around pump skids.
  for(const [x,z] of [[-5,5],[1,5]]){
    for(const side of [-1,1]){
      addCylinder('pump safety bollard',.075,.85,[x+side*1.25,.43,z+.45],safetyYellow,scene,12);
      addCylinder('bollard black band',.078,.12,[x+side*1.25,.58,z+.45],rubber,scene,12);
    }
    addBox('pump coupling guard',[.58,.22,.52],[x-.45,.98,z],safetyYellow);
    for(const dx of [-.78,.78])addCylinder('pump anchor bolt',.045,.08,[x+dx,.28,z],stainless,scene,8);
  }

  // Small warning placards and service labels, kept readable at close range.
  const label=(text,x,y,z)=>{
    const c=document.createElement('canvas');c.width=384;c.height=112;const ctx=c.getContext('2d');
    ctx.fillStyle='#18252b';ctx.fillRect(0,0,384,112);ctx.strokeStyle='#e0ad43';ctx.lineWidth=5;ctx.strokeRect(3,3,378,106);
    ctx.fillStyle='#f4f1e8';ctx.font='bold 34px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,192,56,350);
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.05,.31),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));
    mesh.position.set(x,y,z);scene.add(mesh);
  };
  label('ОСТОРОЖНО',-6,5.0,-1.7);label('P-301',-5,1.45,5.53);label('P-302',1,1.45,5.53);
}
