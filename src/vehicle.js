// Lightweight utility-car blockout. Replace with a detailed authored vehicle asset later.
export function createVehicle(THREE, scene) {
  const group = new THREE.Group();
  group.name = 'Resin Operator utility vehicle';
  group.position.set(4.2, 0, 15);
  const paint = new THREE.MeshStandardMaterial({ color: 0x344e59, metalness: 0.58, roughness: 0.38 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x182126, metalness: 0.25, roughness: 0.62 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x78949a, metalness: 0.2, roughness: 0.18, transparent: true, opacity: 0.32, side: THREE.DoubleSide });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x15191b, roughness: 0.96 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x9ca9aa, metalness: 0.82, roughness: 0.28 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffe6a8, emissive: 0xffc96a, emissiveIntensity: 0.7, roughness: 0.3 });
  const redLamp = new THREE.MeshStandardMaterial({ color: 0xb93428, emissive: 0x5b100b, emissiveIntensity: 0.35 });
  const box = (name, size, position, material, parent = group, rotation = null) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.name = name;
    mesh.position.set(...position);
    if (rotation) mesh.rotation.set(...rotation);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  box('Chassis', [1.82, 0.42, 4.25], [0, 0.72, 0], trim);
  box('Body', [1.94, 0.54, 4.05], [0, 0.91, 0.03], paint);
  box('Hood', [1.82, 0.28, 1.14], [0, 1.18, -1.32], paint);
  box('Rear body', [1.82, 0.3, 0.78], [0, 1.13, 1.52], paint);
  box('Roof', [1.62, 0.13, 1.88], [0, 1.94, 0.12], paint);
  box('Dashboard', [1.58, 0.18, 0.48], [0, 1.27, -0.62], trim);
  box('Front windshield', [1.5, 0.7, 0.055], [0, 1.55, -0.82], glass, group, [-0.28, 0, 0]);
  box('Rear windshield', [1.45, 0.58, 0.05], [0, 1.55, 1.05], glass, group, [0.28, 0, 0]);
  for (const side of [-1, 1]) {
    box('A pillar', [0.09, 0.78, 0.11], [side * 0.75, 1.55, -0.78], paint, group, [-0.22, 0, side * -0.08]);
    box('B pillar', [0.1, 0.76, 0.12], [side * 0.75, 1.55, 0.18], paint);
    box('C pillar', [0.1, 0.72, 0.12], [side * 0.75, 1.53, 1.02], paint, group, [0.2, 0, 0]);
    box('Side window', [0.035, 0.55, 0.83], [side * 0.79, 1.58, -0.28], glass);
    box('Rear side window', [0.035, 0.53, 0.63], [side * 0.79, 1.56, 0.62], glass);
    box('Door handle', [0.035, 0.055, 0.24], [side * 0.985, 1.04, 0.25], metal);
    box('Wing mirror', [0.18, 0.13, 0.22], [side * 0.96, 1.58, -0.72], trim);
    box('Headlamp', [0.34, 0.16, 0.055], [side * 0.62, 1.12, -2.06], lamp);
    box('Tail lamp', [0.3, 0.2, 0.06], [side * 0.66, 1.13, 2.06], redLamp);
    box('Bumper', [0.12, 0.12, 0.12], [side * 0.84, 0.66, -2.08], metal);
  }
  const steering = new THREE.Group();
  steering.position.set(0.42, 1.34, -0.42);
  steering.rotation.x = 0.28;
  group.add(steering);
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 24), trim);
  steering.add(wheelRing);
  box('Steering column', [0.08, 0.08, 0.3], [0, -0.12, 0.13], trim, steering, [0.3, 0, 0]);
  const wheels = [], frontPivots = [];
  for (const x of [-0.98, 0.98]) {
    for (const z of [-1.34, 1.34]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.48, z);
      group.add(pivot);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.24, 16), rubber);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      pivot.add(tire);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.255, 12), metal);
      hub.rotation.z = Math.PI / 2;
      pivot.add(hub);
      wheels.push(tire, hub);
      if (z < 0) frontPivots.push(pivot);
    }
  }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.2), new THREE.MeshBasicMaterial({ color: 0x111719, transparent: true, opacity: 0.18 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);
  scene.add(group);

  let speed = 0;
  let steeringValue = 0;
  const buildingMeshes = [];
  const collisionRay = new THREE.Raycaster();
  const up = new THREE.Vector3(0, 1, 0);
  return {
    group,
    get speed() { return speed; },
    set speed(value) { speed = THREE.MathUtils.clamp(Number(value) || 0, -8, 28); },
    cameraMode: 'third',
    toggleCamera() { this.cameraMode = this.cameraMode === 'third' ? 'first' : 'third'; return this.cameraMode; },
    update(dt, throttle, steer) {
      if (!buildingMeshes.length) scene.traverse(object => { if (object.name === 'Oktyabrsky district buildings' && object.isMesh) buildingMeshes.push(object); });
      const gas = THREE.MathUtils.clamp(throttle, -1, 1);
      steeringValue += (THREE.MathUtils.clamp(steer, -1, 1) - steeringValue) * (1 - Math.exp(-8 * dt));
      speed += gas * 10.5 * dt;
      if (Math.abs(gas) < 0.01) speed *= Math.exp(-1.25 * dt);
      speed = THREE.MathUtils.clamp(speed, -8, 28);
      const turnFactor = Math.max(0.12, Math.min(1, Math.abs(speed) / 5));
      group.rotation.y -= steeringValue * 1.18 * turnFactor * (speed < -0.2 ? -1 : 1) * dt;
      const forward = new THREE.Vector3(-Math.sin(group.rotation.y), 0, -Math.cos(group.rotation.y));
      const travelDirection = forward.clone().multiplyScalar(speed < 0 ? -1 : 1);
      const travelDistance = Math.abs(speed * dt);
      if (travelDistance > 0.001 && buildingMeshes.length) {
        collisionRay.set(group.position.clone().add(new THREE.Vector3(0, 1.05, 0)).addScaledVector(travelDirection, 1.35), travelDirection);
        collisionRay.far = 1.35 + travelDistance + 0.9;
        const hit = collisionRay.intersectObjects(buildingMeshes, false)[0];
        if (hit) speed = 0;
      }
      if (Math.abs(speed) > 0.001) group.position.addScaledVector(forward, speed * dt);
      group.position.x = THREE.MathUtils.clamp(group.position.x, -14000, 24500);
      group.position.z = THREE.MathUtils.clamp(group.position.z, -14500, 25000);
      for (const pivot of frontPivots) pivot.rotation.y = steeringValue * 0.38;
      for (const wheel of wheels) wheel.rotation.x += speed * dt / 0.39;
      steering.rotation.z = -steeringValue * 0.55;
      return { speed, speedKmh: Math.round(Math.abs(speed) * 3.6), steering: steeringValue };
    },
    cockpitPosition() {
      return group.position.clone().add(new THREE.Vector3(0, 1.55, 0.24).applyQuaternion(group.quaternion));
    },
    followPosition() {
      return group.position.clone().add(new THREE.Vector3(0, 4.1, 8.4).applyQuaternion(group.quaternion));
    },
    dispose() {
      group.traverse(object => { if (object.isMesh) object.geometry?.dispose(); });
      scene.remove(group);
    }
  };
}
