// OpenStreetMap district renderer for Resin Operator Academy.
// The source export covers a wider area; only geometry inside Mogilev's Oktyabrsky district is rendered.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WORLD_METERS_PER_UNIT } from './world-scale.js';

export function createCityWorld(scene, THREE, options = {}) {
  const {
    url = '/maps/mogilev-city.geojson',
    boundaryUrl = '/maps/oktyabrsky-boundary.geojson',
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
  root.name = 'Mogilev Oktyabrsky district world';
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
  let terrain = null;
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
    if (roadParts.length >= 350) addBatchedMesh(roadParts, roadMaterial, 'Oktyabrsky district roads');
  }

  let districtPolygons = [];
  let districtRings = [];
  function pointInRing(point, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      const crosses = ((a[1] > point[1]) !== (b[1] > point[1])) &&
        (point[0] < (b[0] - a[0]) * (point[1] - a[1]) / ((b[1] - a[1]) || 1e-20) + a[0]);
      if (crosses) inside = !inside;
    }
    return inside;
  }
  function insideDistrict(point) {
    return districtPolygons.some(polygon =>
      polygon.length && pointInRing(point, polygon[0]) &&
      !polygon.slice(1).some(hole => pointInRing(point, hole))
    );
  }
  function lineIntersectionT(a, b, c, d) {
    const rx = b[0] - a[0], ry = b[1] - a[1];
    const sx = d[0] - c[0], sy = d[1] - c[1];
    const denom = rx * sy - ry * sx;
    if (Math.abs(denom) < 1e-14) return null;
    const qx = c[0] - a[0], qy = c[1] - a[1];
    const t = (qx * sy - qy * sx) / denom;
    const u = (qx * ry - qy * rx) / denom;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
  }
  function clipLine(points) {
    const output = [];
    let current = [];
    const flush = () => { if (current.length > 1) output.push(current); current = []; };
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const ts = [0, 1];
      for (const ring of districtRings) {
        for (let j = 1; j < ring.length; j++) {
          const t = lineIntersectionT(a, b, ring[j - 1], ring[j]);
          if (t !== null) ts.push(t);
        }
      }
      ts.sort((x, y) => x - y);
      const unique = ts.filter((t, index) => index === 0 || Math.abs(t - ts[index - 1]) > 1e-9);
      for (let j = 1; j < unique.length; j++) {
        const t0 = unique[j - 1], t1 = unique[j], mid = (t0 + t1) / 2;
        const midpoint = [a[0] + (b[0] - a[0]) * mid, a[1] + (b[1] - a[1]) * mid];
        if (!insideDistrict(midpoint)) { flush(); continue; }
        const start = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0];
        const end = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
        const last = current[current.length - 1];
        if (last && Math.abs(last[0] - start[0]) < 1e-8 && Math.abs(last[1] - start[1]) < 1e-8) current.push(end);
        else { flush(); current = [start, end]; }
      }
    }
    flush();
    return output;
  }

  function addBuilding(rings, height) {
    if (!Array.isArray(rings) || !rings.length || !Array.isArray(rings[0]) || rings[0].length < 4) return;
    const outer = rings[0];
    if (!outer.every(insideDistrict)) return;
    const centroid = outer.reduce((acc, coord) => {
      acc[0] += coord[0]; acc[1] += coord[1]; return acc;
    }, [0, 0]).map(value => value / outer.length);
    if (!insideDistrict(centroid)) return;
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
    if (buildingParts.length >= 250) addBatchedMesh(buildingParts, buildingMaterial, 'Oktyabrsky district buildings');
  }

  function visitFeature(feature) {
    const geometry = feature?.geometry;
    const tags = feature?.properties || {};
    if (!geometry) return;
    if (tags.highway) {
      const width = roadWidths[tags.highway] || 3;
      if (geometry.type === 'LineString') clipLine(geometry.coordinates).forEach(part => addRoad(part, width));
      else if (geometry.type === 'MultiLineString') geometry.coordinates.forEach(line => clipLine(line).forEach(part => addRoad(part, width)));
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
    const [response, boundaryResponse] = await Promise.all([
      fetch(url, { cache: 'force-cache' }),
      fetch(boundaryUrl, { cache: 'force-cache' })
    ]);
    if (!response.ok) throw new Error('City map request failed: HTTP ' + response.status);
    if (!boundaryResponse.ok) throw new Error('Граница Октябрьского района ещё не загружена: HTTP ' + boundaryResponse.status);
    const [data, boundary] = await Promise.all([response.json(), boundaryResponse.json()]);
    if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
      throw new Error('City map is not a valid GeoJSON FeatureCollection.');
    }
    const boundaryFeature = boundary?.type === 'Feature' ? boundary : boundary?.features?.find(item => item?.geometry);
    const boundaryGeometry = boundaryFeature?.geometry || boundary?.geometry;
    if (!boundaryGeometry || !['Polygon', 'MultiPolygon'].includes(boundaryGeometry.type)) {
      throw new Error('Геометрия границы Октябрьского района некорректна.');
    }
    districtPolygons = boundaryGeometry.type === 'Polygon'
      ? [boundaryGeometry.coordinates]
      : boundaryGeometry.coordinates;
    districtRings = districtPolygons.flatMap(polygon => polygon);

    terrain = new THREE.Group();
    terrain.name = 'Oktyabrsky district ground';
    for (const polygon of districtPolygons) {
      if (!polygon?.[0] || polygon[0].length < 4) continue;
      const shape = new THREE.Shape();
      polygon[0].forEach((coord, index) => {
        const point = project(coord);
        if (index === 0) shape.moveTo(point.x, -point.y);
        else shape.lineTo(point.x, -point.y);
      });
      shape.closePath();
      for (const hole of polygon.slice(1)) {
        if (!Array.isArray(hole) || hole.length < 4) continue;
        const path = new THREE.Path();
        hole.forEach((coord, index) => {
          const point = project(coord);
          if (index === 0) path.moveTo(point.x, -point.y);
          else path.lineTo(point.x, -point.y);
        });
        path.closePath();
        shape.holes.push(path);
      }
      const geometry = new THREE.ShapeGeometry(shape);
      geometry.rotateX(-Math.PI / 2);
      const ground = new THREE.Mesh(geometry, terrainMaterial);
      ground.position.y = -0.16;
      ground.receiveShadow = false;
      terrain.add(ground);
    }
    root.add(terrain);

    const total = Math.min(data.features.length, maxFeatures);
    for (let i = 0; i < total; i++) {
      visitFeature(data.features[i]);
      processed++;
      if (i > 0 && i % 1200 === 0) {
        onProgress({ processed, total, buildings: buildingCount, roads: roadCount });
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
    }
    addBatchedMesh(buildingParts, buildingMaterial, 'Oktyabrsky district buildings');
    addBatchedMesh(roadParts, roadMaterial, 'Oktyabrsky district roads');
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
