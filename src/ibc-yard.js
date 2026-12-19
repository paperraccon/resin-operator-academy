// Physical 8x8 IBC staging pad: 64 containers visible, with the remaining 136 represented by the 200-unit training batch.
export function createIbcYard(scene, THREE, helpers) {
  const { box } = helpers;
  const cx = 48, cz = 27, spacing = 1.38;
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(20, .18, 19),
    new THREE.MeshStandardMaterial({ color: 0x626b6c, roughness: .92 })
  );
  slab.position.set(cx, .08, cz);
  slab.receiveShadow = true;
  scene.add(slab);

  const palletGeometry = new THREE.BoxGeometry(1.08, .14, 1.08);
  const palletMaterial = new THREE.MeshStandardMaterial({ color: 0x303b3d, roughness: .86 });
  const bodyGeometry = new THREE.BoxGeometry(.88, 1.12, .88);
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0xc8d1cc, roughness: .42, metalness: .04 });
  const cageGeometry = new THREE.BoxGeometry(1.02, 1.18, 1.02);
  const cageMaterial = new THREE.MeshStandardMaterial({ color: 0x879497, metalness: .78, roughness: .34, wireframe: true });
  const pallets = new THREE.InstancedMesh(palletGeometry, palletMaterial, 64);
  const bodies = new THREE.InstancedMesh(bodyGeometry, bodyMaterial, 64);
  const cages = new THREE.InstancedMesh(cageGeometry, cageMaterial, 64);
  const dummy = new THREE.Object3D();
  let index = 0;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const x = cx + (col - 3.5) * spacing;
      const z = cz + (row - 3.5) * spacing;
      dummy.position.set(x, .22, z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
      pallets.setMatrixAt(index, dummy.matrix);
      dummy.position.set(x, .84, z); dummy.updateMatrix();
      bodies.setMatrixAt(index, dummy.matrix);
      dummy.position.set(x, .84, z); dummy.updateMatrix();
      cages.setMatrixAt(index, dummy.matrix);
      index++;
    }
  }
  for (const mesh of [pallets, bodies, cages]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  }

  // Distinct pedestrian aisle and a readable zone sign.
  for (let x = cx - 7.1; x <= cx + 7.1; x += 2.36) {
    box(scene, 'IBC aisle marking', [.055, .025, 12.1], [x, .19, cz], helpers.yellow, false);
  }
  box(scene, 'IBC zone sign frame', [8.8, 1.45, .18], [cx, 3.4, cz - 10.1], helpers.dark);
  box(scene, 'IBC zone sign face', [8.5, 1.18, .08], [cx, 3.4, cz - 9.98], helpers.blue, false);
  const canvas = document.createElement('canvas');
  canvas.width = 768; canvas.height = 144;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#17252b'; ctx.fillRect(0, 0, 768, 144);
  ctx.fillStyle = '#e8bd7d'; ctx.font = 'bold 52px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('СКЛАД IBC · 64 / 200', 384, 74);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.3, 1.1), new THREE.MeshBasicMaterial({ map: texture }));
  sign.position.set(cx, 3.4, cz - 9.92); scene.add(sign);

  return { count: 64, totalBatch: 200 };
}
