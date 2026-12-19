// Training hazard: a visible warning precedes each falling drum so the player can evade it.
export function createHazards(scene, THREE, player) {
  const hud = document.createElement('div');
  hud.id = 'hazard-hud';
  hud.style.cssText = 'display:none;position:fixed;z-index:18;top:88px;left:50%;transform:translateX(-50%);padding:9px 14px;background:#281a19e8;border:1px solid #d45d4d;color:#fff0e8;font:700 10px IBM Plex Mono,monospace;letter-spacing:1px;pointer-events:none;white-space:nowrap;box-shadow:0 4px 18px #0007';
  hud.textContent = 'ОПАСНОСТЬ В ЦЕХЕ · БОЧКИ: ♥♥♥';
  const alert = document.createElement('div');
  alert.id = 'hazard-alert';
  alert.style.cssText = 'display:none;position:fixed;z-index:18;left:50%;bottom:82px;transform:translateX(-50%);padding:11px 16px;background:#351b18ed;border:1px solid #e36a50;color:#fff1e9;font:700 11px IBM Plex Mono,monospace;letter-spacing:.7px;text-align:center;pointer-events:none;max-width:90vw';
  document.body.append(hud, alert);

  const barrelMaterial = new THREE.MeshStandardMaterial({ color: 0xb8753b, metalness: .42, roughness: .48 });
  const hoopMaterial = new THREE.MeshStandardMaterial({ color: 0x303a3d, metalness: .72, roughness: .34 });
  const warningMaterial = new THREE.MeshBasicMaterial({ color: 0xe84e3c, transparent: true, opacity: .24, side: THREE.DoubleSide, depthWrite: false });
  const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xff6047, transparent: true, opacity: .9 });
  const barrels = [];
  for (let i = 0; i < 3; i++) {
    const group = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(.37, .37, .94, 20), barrelMaterial);
    shell.rotation.z = Math.PI / 2; shell.castShadow = true; shell.receiveShadow = true; group.add(shell);
    for (const x of [-.34, .34]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(.375, .035, 6, 20), hoopMaterial);
      hoop.rotation.y = Math.PI / 2; hoop.position.x = x; group.add(hoop);
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .045, 12), hoopMaterial);
    cap.rotation.z = Math.PI / 2; cap.position.set(.49, .08, 0); group.add(cap);
    group.visible = false; scene.add(group);

    const marker = new THREE.Group();
    const disk = new THREE.Mesh(new THREE.CircleGeometry(1.28, 32), warningMaterial);
    disk.rotation.x = -Math.PI / 2; disk.position.y = .13; marker.add(disk);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.28, .045, 6, 36), ringMaterial);
    ring.rotation.x = Math.PI / 2; ring.position.y = .15; marker.add(ring);
    marker.visible = false; scene.add(marker);
    barrels.push({ group, marker, phase: 'idle', timer: 0, x: 0, z: 0, vx: 0, vz: 0, hit: false });
  }

  let nextSpawn = 2.5, lives = 3, invulnerable = 0, active = false, alertTimer = 0, forkliftDirection = 1, forkliftAlert = false;
  // Moving forklift on the marked service road. Its route and warning are part of the evasion exercise.
  const forklift = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xd7a13e, metalness: .18, roughness: .5 });
  const black = new THREE.MeshStandardMaterial({ color: 0x20292c, metalness: .25, roughness: .72 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x8db5bd, metalness: .12, roughness: .2, transparent: true, opacity: .58 });
  const addPart = (size, pos, mat) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
    mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true; forklift.add(mesh); return mesh;
  };
  addPart([2.35,.42,1.25],[0,.72,0],yellow);
  addPart([.95,.62,1.08],[-.42,1.18,0],yellow);
  addPart([.82,.9,.94],[-.42,1.82,0],glass);
  addPart([.1,1.45,.1],[-.88,1.7,-.48],black);
  addPart([.1,1.45,.1],[-.88,1.7,.48],black);
  addPart([.1,.1,1.05],[-.88,2.42,0],black);
  addPart([.12,2.15,.12],[.92,1.45,-.48],black);
  addPart([.12,2.15,.12],[.92,1.45,.48],black);
  addPart([.12,.12,1.08],[.92,2.52,0],black);
  addPart([.16,1.75,.12],[1.02,1.3,-.48],yellow);
  addPart([.16,1.75,.12],[1.02,1.3,.48],yellow);
  addPart([1.55,.12,.13],[1.78,.28,-.31],black);
  addPart([1.55,.12,.13],[1.78,.28,.31],black);
  for (const x of [-.78,.72]) for (const z of [-.69,.69]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.2,16), black);
    wheel.rotation.x = Math.PI / 2; wheel.position.set(x,.34,z); wheel.castShadow = true; forklift.add(wheel);
  }
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff6a32, emissive: 0x9b2b0d, emissiveIntensity: 1.8 });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.16,12), beaconMat);
  beacon.position.set(-.42,2.48,0); forklift.add(beacon);
  const beaconLight = new THREE.PointLight(0xff5a30, 2.2, 6);
  beaconLight.position.copy(beacon.position); forklift.add(beaconLight);
  forklift.position.set(-70,0,12); scene.add(forklift);


  const spawn = barrel => {
    let x = 0, z = 0, tries = 0;
    do {
      x = THREE.MathUtils.randFloat(-20, 20);
      z = THREE.MathUtils.randFloat(-13, 13);
      tries++;
    } while (Math.hypot(x - player.position.x, z - player.position.z) < 7 && tries < 12);
    barrel.x = x; barrel.z = z; barrel.timer = 1.45; barrel.phase = 'warning'; barrel.hit = false;
    barrel.group.position.set(x, 8.6, z);
    barrel.group.rotation.set(0, 0, Math.PI / 2);
    barrel.group.visible = true;
    barrel.marker.position.set(x, 0, z); barrel.marker.visible = true;
    alert.textContent = 'ВНИМАНИЕ! БОЧКА СРЫВАЕТСЯ — УБЕГАЙ ИЗ ОТМЕЧЕННОЙ ЗОНЫ!';
    alert.style.display = 'block'; alertTimer = 2.1;
  };

  function hitPlayer(message) {
    if (invulnerable > 0) return;
    lives--; invulnerable = 2.4;
    player.position.set(0, 0, 13);
    alert.textContent = message;
    alert.style.display = 'block'; alertTimer = 2.6;
    if (lives <= 0) lives = 3;
  }

  function update(dt, enabled) {
    if (!enabled) {
      if (active) {
        active = false; nextSpawn = 2.5; lives = 3; invulnerable = 0;
        for (const b of barrels) { b.phase = 'idle'; b.group.visible = false; b.marker.visible = false; }
        hud.style.display = 'none'; alert.style.display = 'none';
      }
      return;
    }
    if (!active) { active = true; lives = 3; nextSpawn = 2.5; hud.style.display = 'block'; }
    forklift.position.x += forkliftDirection * 4.4 * dt;
    if (forklift.position.x > 70) { forklift.position.x = 70; forkliftDirection = -1; }
    if (forklift.position.x < -70) { forklift.position.x = -70; forkliftDirection = 1; }
    forklift.rotation.y = forkliftDirection > 0 ? 0 : Math.PI;
    const forkliftDistance = Math.hypot(forklift.position.x - player.position.x, 12 - player.position.z);
    beacon.visible = beaconLight.visible = Math.sin(performance.now() * .012) > -.15;
    if (forkliftDistance < 10 && !forkliftAlert) {
      alert.textContent = 'ПОГРУЗЧИК ПРИБЛИЖАЕТСЯ! ОСВОБОДИ ПРОЕЗД!';
      alert.style.display = 'block'; alertTimer = 2.1; forkliftAlert = true;
    }
    if (forkliftDistance > 13) forkliftAlert = false;
    if (invulnerable <= 0 && player.position.y < 1.1 && Math.abs(forklift.position.x - player.position.x) < 1.55 && Math.abs(12 - player.position.z) < 1.45) {
      hitPlayer('СТОЛКНОВЕНИЕ С ПОГРУЗЧИКОМ! ВЕРНИСЬ В БЕЗОПАСНУЮ ЗОНУ.');
    }
    invulnerable = Math.max(0, invulnerable - dt);
    alertTimer = Math.max(0, alertTimer - dt);
    if (alertTimer <= 0 && !barrels.some(b => b.phase === 'warning')) alert.style.display = 'none';
    nextSpawn -= dt;
    if (nextSpawn <= 0 && !barrels.some(b => b.phase === 'warning' || b.phase === 'falling')) {
      const barrel = barrels.find(b => b.phase === 'idle') || barrels[0];
      spawn(barrel); nextSpawn = THREE.MathUtils.randFloat(5.5, 8.5);
    }

    for (const b of barrels) {
      if (b.phase === 'idle') continue;
      b.timer -= dt;
      if (b.phase === 'warning') {
        b.marker.children[1].scale.setScalar(1 + Math.sin(performance.now() * .012) * .08);
        if (b.timer <= 0) { b.phase = 'falling'; b.timer = .58; b.marker.visible = false; }
      } else if (b.phase === 'falling') {
        const progress = 1 - Math.max(0, b.timer) / .58;
        b.group.position.y = 8.6 - progress * 7.9;
        b.group.rotation.z += dt * 2.4;
        if (b.timer <= 0) {
          b.group.position.y = .48; b.phase = 'rolling'; b.timer = 2.7;
          const angle = Math.atan2(player.position.z - b.z, player.position.x - b.x) + (Math.random() - .5) * 1.8;
          b.vx = Math.cos(angle) * 2.2; b.vz = Math.sin(angle) * 2.2;
          alert.textContent = 'УДАР! БОЧКА УПАЛА. ДЕРЖИСЬ ПОДАЛЬШЕ!';
          alert.style.display = 'block'; alertTimer = 1.8;
        }
      } else if (b.phase === 'rolling') {
        b.x += b.vx * dt; b.z += b.vz * dt;
        b.group.position.set(b.x, .48, b.z);
        b.group.rotation.z += dt * 4.5;
        b.vx *= Math.pow(.18, dt); b.vz *= Math.pow(.18, dt);
        if (invulnerable <= 0 && player.position.y < .9 && Math.hypot(player.position.x - b.x, player.position.z - b.z) < 1.12) {
          hitPlayer(lives > 1 ? 'ТЕБЯ ЗАДЕЛО БОЧКОЙ! ВЕРНИСЬ В БЕЗОПАСНУЮ ЗОНУ.' : 'ТРЕНИРОВКА ПРОВАЛЕНА · ПОВТОРНЫЙ ЗАПУСК');
        }
        if (b.timer <= 0 || Math.hypot(b.x, b.z) > 30) {
          b.phase = 'idle'; b.group.visible = false; b.marker.visible = false;
        }
      }
    }
    hud.textContent = 'ОПАСНОСТЬ В ЦЕХЕ · ОСТАЛОСЬ: ' + '♥'.repeat(lives) + '♡'.repeat(3 - lives) + ' · SHIFT — БЕГ · SPACE — ПРЫЖОК · ПОГРУЗЧИК НА МАРШРУТЕ';
  }
  return { update, penalize: hitPlayer };
}
