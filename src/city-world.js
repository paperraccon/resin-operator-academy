// OpenStreetMap GeoJSON city-world renderer for Resin Operator Academy.
// Builds batched geometry so tens of thousands of OSM features do not create tens of thousands of draw calls.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WORLD_METERS_PER_UNIT } from './world-scale.js';

export function createCityWorld(scene, THREE, options = {}) {
  const {
    url = '/maps/mogilev-city.geojson',
    center = [30.350597, 53.876159],
    metersPerUnit = WORLD_METERS_PER_UNIT,
    maxFeatures = 90000,
    defaultBuildingHeight = 7,
    buildingColor = 0x788589,
    roadColor = 0x343b3e,
    excludeBuildingRadius = 115,
    onProgress = () => {}
  } = options;

  const root = new THREE.Group();
  root.name = 'Mogilev OSM city world';
  root.visible = false;
  scene.add(root);

  const lonScale = 111320 * Math.cos(center[1] * Math.PI / 180);
  const latScale = 110540;
  const project = ([lon, lat]) => new THREE.Vector2(
    (lon - center[0]) * lonScale / metersPerUnit,
    (lat - center[1]) * latScale / metersPerUnit
  );
  const roadWidths = {
    motorway: 12, trunk: 10, primary: 9, secondary: 7,
    tertiary: 6, residential: 5, unclassified: 4.5,
    service: 3.2, living_street: 4, pedestrian: 3.5,
    footway: 1.5, path: 1.3, cycleway: 1.8, track: 2.2
  };
  const roadMaterial = new THREE.MeshStandardMaterial({ color: roadColor, roughness: 0.98 });
  const buildingMaterial = new THREE.MeshStandardMaterial({ color: buildingColor, roughness: 0.88 });
  const terrainMaterial = new THREE.MeshStandardMaterial({ color: 0x66716e, roughness: 1 });
  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(50000, 80000), terrainMaterial);
  terrain.name = 'OSM city ground';
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.16;
  terrain.receiveShadow = false;
  root.add(terrain);
  let buildingCount = 0, roadCount = 0, processed = 0;

  function addBatchedMesh(parts, material, name) {
    if (!parts.length) return;
    const merged = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    parts.length = 0;
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    root.add(mesh);
  }

  let buildingParts = [], roadParts = [];
  function addRoad(points, width) {
    if (!Array.isArray(points) || points.length < 2) return;
    const half = width / 2 / metersPerUnit;
    const vertices = [], indices = [];
    for (let i = 0; i < points.length; i++) {
      const p = project(points[i]);
      const prev = project(points[Math.max(0, i - 1)]);
      const next = project(points[Math.min(points.length - 1, i + 1)]);
      const dx = next.x - prev.x, dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len * half, ny = dx / len * half;
      vertices.push(p.x + nx, 0.035, -p.y + ny, p.x - nx, 0.035, -p.y - ny);
      if (i > 0) {
        const a = i * 2;
        indices.push(a - 2, a - 1, a, a - 1, a + 1, a);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    roadParts.push(geometry);
    roadCount++;
    if (roadParts.length >= 350) addBatchedMesh(roadParts, roadMaterial, 'OSM roads');
  }

  function addBuilding(rings, height) {
    if (!Array.isArray(rings) || !rings.length || !Array.isArray(rings[0]) || rings[0].length < 4) return;
    const outer = rings[0];
    const centroid = outer.reduce((acc, coord) => {
      acc[0] += coord[0]; acc[1] += coord[1]; return acc;
    }, [0, 0]).map(value => value / outer.length);
    const centerPoint = project(centroid);
    if (Math.hypot(centerPoint.x, centerPoint.y) < excludeBuildingRadius) return;

    const shape = new THREE.Shape();
    outer.forEach((coord, i) => {
      const p = project(coord);
      if (i === 0) shape.moveTo(p.x, -p.y);
      else shape.lineTo(p.x, -p.y);
    });
    shape.closePath();
    for (const hole of rings.slice(1)) {
      if (!Array.isArray(hole) || hole.length < 4) continue;
      const path = new THREE.Path();
      hole.forEach((coord, i) => {
        const p = project(coord);
        if (i === 0) path.moveTo(p.x, -p.y);
        else path.lineTo(p.x, -p.y);
      });
      path.closePath();
      shape.holes.push(path);
    }
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(2.5, Math.min(80, height)) / metersPerUnit,
      bevelEnabled: false,
      curveSegments: 1
    });
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, 0.06, 0);
    buildingParts.push(geometry);
    buildingCount++;
    if (buildingParts.length >= 250) addBatchedMesh(buildingParts, buildingMaterial, 'OSM buildings');
  }

  function visitFeature(feature) {
    const geometry = feature?.geometry;
    const tags = feature?.properties || {};
    if (!geometry) return;
    if (tags.highway) {
      const width = roadWidths[tags.highway] || 3;
      if (geometry.type === 'LineString') addRoad(geometry.coordinates, width);
      else if (geometry.type === 'MultiLineString') geometry.coordinates.forEach(points => addRoad(points, width));
      return;
    }
    if (!tags.building || tags.building === 'no') return;
    const levels = Number(tags['building:levels']);
    const taggedHeight = Number.parseFloat(String(tags.height || '').replace(/[^\d.]/g, ''));
    const height = Number.isFinite(taggedHeight) && taggedHeight > 0
      ? taggedHeight
      : (Number.isFinite(levels) && levels > 0 ? levels * 3 : defaultBuildingHeight);
    if (geometry.type === 'Polygon') addBuilding(geometry.coordinates, height);
    else if (geometry.type === 'MultiPolygon') geometry.coordinates.forEach(polygon => addBuilding(polygon, height));
  }

  async function load() {
    const response = await fetch(url, { cache: 'force-cache' });
    if (!response.ok) throw new Error('City map request failed: HTTP ' + response.status);
    const data = await response.json();
    if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
      throw new Error('City map is not a valid GeoJSON FeatureCollection.');
    }
    const total = Math.min(data.features.length, maxFeatures);
    for (let i = 0; i < total; i++) {
      visitFeature(data.features[i]);
      processed++;
      if (i > 0 && i % 1200 === 0) {
        onProgress({ processed, total, buildings: buildingCount, roads: roadCount });
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
    }
    addBatchedMesh(buildingParts, buildingMaterial, 'OSM buildings');
    addBatchedMesh(roadParts, roadMaterial, 'OSM roads');
    root.visible = true;
    onProgress({ processed, total, buildings: buildingCount, roads: roadCount, complete: true });
    return {
      group: root,
      featuresProcessed: processed,
      featureCount: data.features.length,
      buildingsRendered: buildingCount,
      roadsRendered: roadCount,
      dispose() {
        root.traverse(object => { if (object.isMesh) object.geometry?.dispose(); });
        roadMaterial.dispose();
        buildingMaterial.dispose();
        terrainMaterial.dispose();
        scene.remove(root);
      }
    };
  }

  return { group: root, load, project };
}
