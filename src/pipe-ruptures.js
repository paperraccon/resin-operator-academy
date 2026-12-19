// Visual-only pipe rupture drills. All fluid and exposure effects are illustrative, not process data.
export function createPipeRuptures(scene, THREE, player, onHit) {
  const warning = document.createElement('div');
  warning.id = 'pipe-rupture-alert';
  warning.style.cssText = 'display:none;position:fixed;z-index:18;left:50%;top:132px;transform:translateX(-50%);padding:10px 15px;background:#302319ed;border:1px solid #e4a34b;color:#fff0d7;font:700 11px IBM Plex Mono,monospace;letter-spacing:.6px;text-align:center;pointer-events:none;max-width:92vw;box-shadow:0 4px 18px #0007';
  warning.textContent = 'АВАРИЯ ТРУБОПРОВОДА';
  document.body.append(warning);

  const steel = new THREE.MeshStandardMaterial({ color:0x77888b, metalness:.86, roughness:.28 });
  const darkSteel = new THREE.MeshStandardMaterial({ color:0x303b40, metalness:.78, roughness:.34 });
  const yellow = new THREE.MeshStandardMaterial({ color:0xd3a13d, metalness:.28, roughness:.48 });
  const liquid = new THREE.MeshStandardMaterial({ color:0x8db6a0, metalness:.12, roughness:.18, transparent:true, opacity:.72 });
  const wet = new THREE.MeshStandardMaterial({ color:0x405e59, roughness:.2, metalness:.08, transparent:true, opacity:.58, depthWrite:false });
  const hazardMat = new THREE.MeshBasicMaterial({ color:0xff9b36, transparent:true, opacity:.15, side:THREE.DoubleSide, depthWrite:false });
  const hazardRingMat = new THREE.MeshBasicMaterial({ color:0xffa43e, transparent:true, opacity:.88 });
  const leaks = [];

  function makeLeak(x,z,direction,index) {
    const group = new THREE.Group();
    group.position.set(x,0,z);
    scene.add(group);
    // Elevated pipe section, supports, flanges, bolts and a ruptured branch.
    for (const px of [-2.5,2.5]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.16,3.8,.16),darkSteel);
      leg.position.set(px,1.9,0); leg.castShadow=true; group.add(leg);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(.7,.16,.7),steel);
      foot.position.set(px,.12,0); foot.castShadow=true; group.add(foot);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(5.5,.16,.2),darkSteel);
      cross.position.set(0,3.72,0); group.add(cross);
    }
    const mainPipe = new THREE.Mesh(new THREE.CylinderGeometry(.24,.24,5.8,24),steel);
    mainPipe.rotation.z=Math.PI/2; mainPipe.position.set(0,4.05,0); mainPipe.castShadow=true; mainPipe.receiveShadow=true; group.add(mainPipe);
    for (const px of [-1.65,1.65]) {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(.39,.39,.16,24),darkSteel);
      flange.rotation.z=Math.PI/2; flange.position.set(px,4.05,0); group.add(flange);
      for(let b=0;b<8;b++){
        const a=b*Math.PI/4;
        const bolt=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.2,8),yellow);
        bolt.rotation.z=Math.PI/2; bolt.position.set(px,4.05+Math.cos(a)*.29,Math.sin(a)*.29); group.add(bolt);
      }
    }
    const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.55,12),darkSteel);
    valveStem.position.set(-2.2,4.42,0); group.add(valveStem);
    const handwheel = new THREE.Mesh(new THREE.TorusGeometry(.32,.045,8,24),yellow);
    handwheel.position.set(-2.2,4.73,0); group.add(handwheel);
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,.78,18),steel);
    branch.rotation.z=Math.PI/2; branch.position.set(0,4.05,0); group.add(branch);
    const broken = new THREE.Mesh(new THREE.CylinderGeometry(.19,.13,.22,10,1,true),darkSteel);
    broken.rotation.z=Math.PI/2; broken.position.set(0,4.05,0); group.add(broken);
    for(let i=0;i<8;i++){
      const shard=new THREE.Mesh(new THREE.BoxGeometry(.07,.12,.08),yellow);
      const a=i*Math.PI/4; shard.position.set(Math.cos(a)*.19,4.05+Math.sin(a)*.19,0); group.add(shard);
    }

    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.35,40),wet);
    pool.rotation.x=-Math.PI/2; pool.position.set(x,.105,z); pool.scale.set(1,.7,1); scene.add(pool);
    const marker = new THREE.Group();
    const disk = new THREE.Mesh(new THREE.CircleGeometry(3.55,48),hazardMat);
    disk.rotation.x=-Math.PI/2; disk.position.y=.12; marker.add(disk);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.55,.055,8,48),hazardRingMat);
    ring.rotation.x=Math.PI/2; ring.position.y=.14; marker.add(ring);
    marker.position.set(x,0,z); scene.add(marker);

    const count=92, positions=new Float32Array(count*3), velocities=[];
    const origin=new THREE.Vector3(x,4.05,z);
    const dir=new THREE.Vector3(...direction).normalize();
    for(let p=0;p<count;p++){
      velocities.push({
        x:dir.x*(5+Math.random()*3)+(Math.random()-.5)*1.3,
        y:dir.y*(5+Math.random()*3)+(Math.random()-.5)*1.1,
        z:dir.z*(5+Math.random()*3)+(Math.random()-.5)*1.3,
        life:Math.random()*.8
      });
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    const spray=new THREE.Points(geometry,new THREE.PointsMaterial({color:0xb8d9c6,size:.105,transparent:true,opacity:.88,depthWrite:false,sizeAttenuation:true}));
    spray.frustumCulled=false; scene.add(spray);
    for(let p=0;p<count;p++)resetParticle(p,true);
    function resetParticle(p,initial=false){
      const v=velocities[p], a=p*3;
      v.life=initial?Math.random()*.8:0;
      positions[a]=origin.x; positions[a+1]=origin.y; positions[a+2]=origin.z;
    }
    leaks.push({x,z,dir,origin,velocities,positions,geometry,spray,pool,marker,warningAt:0,hitCooldown:0,index});
    return group;
  }

  makeLeak(-13,-1,[.95,-.35,.08],0);
  makeLeak(14,-12,[-.72,-.62,.24],1);

  let alertTimer=0, active=false, elapsed=0;
  function update(dt,enabled) {
    if(!enabled){
      if(active){active=false;warning.style.display='none';}
      return;
    }
    active=true; elapsed+=dt; alertTimer=Math.max(0,alertTimer-dt);
    if(alertTimer<=0)warning.style.display='none';
    for(const leak of leaks){
      leak.hitCooldown=Math.max(0,leak.hitCooldown-dt);
      leak.marker.children[1].scale.setScalar(1+Math.sin(elapsed*5+leak.index)*.035);
      const attr=leak.geometry.attributes.position;
      for(let p=0;p<leak.velocities.length;p++){
        const v=leak.velocities[p],a=p*3;
        v.life+=dt;
        if(v.life>.78+Math.random()*.18){resetParticle(p);continue;}
        positions[a]+=v.x*dt;
        positions[a+1]+=v.y*dt;
        positions[a+2]+=v.z*dt;
        v.y-=9.5*dt;
        if(positions[a+1]<.16)resetParticle(p);
      }
      attr.needsUpdate=true;
      const distance=Math.hypot(player.position.x-leak.x,player.position.z-leak.z);
      if(distance<7.5 && alertTimer<=0){
        warning.textContent='ПРОРЫВ ТРУБЫ! НЕ ПРИБЛИЖАЙСЯ К ОТМЕЧЕННОЙ ЗОНЕ!';
        warning.style.display='block';alertTimer=2.4;
      }
      if(distance<3.55 && leak.hitCooldown<=0 && player.position.y<1.1){
        onHit?.('ОПАСНАЯ ЗОНА ПРОРЫВА ТРУБЫ! ОТХОДИ В БЕЗОПАСНОЕ МЕСТО.');
        leak.hitCooldown=2.5;
      }
    }
  }
  return {update};
}
