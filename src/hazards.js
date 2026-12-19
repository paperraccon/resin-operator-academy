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

  let nextSpawn = 2.5, lives = 3, invulnerable = 0, active = false, alertTimer = 0;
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
          lives--; invulnerable = 2.4;
          player.position.set(0, 0, 13);
          alert.textContent = lives > 0 ? 'ТЕБЯ ЗАДЕЛО БОЧКОЙ! ВЕРНИСЬ В БЕЗОПАСНУЮ ЗОНУ.' : 'ТРЕНИРОВКА ПРОВАЛЕНА · ПОВТОРНЫЙ ЗАПУСК';
          alert.style.display = 'block'; alertTimer = 2.6;
          if (lives <= 0) lives = 3;
        }
        if (b.timer <= 0 || Math.hypot(b.x, b.z) > 30) {
          b.phase = 'idle'; b.group.visible = false; b.marker.visible = false;
        }
      }
    }
    hud.textContent = 'ОПАСНОСТЬ В ЦЕХЕ · ОСТАЛОСЬ: ' + '♥'.repeat(lives) + '♡'.repeat(3 - lives) + ' · SHIFT — БЕГ · SPACE — ПРЫЖОК';
  }
  return { update };
}
