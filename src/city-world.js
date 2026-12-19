// OpenStreetMap GeoJSON city-world loader for Resin Operator Academy.
// Expects a GeoJSON FeatureCollection in WGS84 (EPSG:4326).
// This module is intentionally not wired into main.js until a verified city extract is added.
export function createCityWorld(scene, THREE, options = {}) {
  const {
    url = '/data/mogilev-city.geojson',
    center = [30.34298, 53.90902], // longitude, latitude: Mogilev city reference point
    metersPerUnit = 1,
    maxFeatures = 50000,
    defaultBuildingHeight = 7,
    buildingColor = 0x788589,
    roadColor = 0x343b3e,
  } = options;

  const root = new THREE.Group();
  root.name = 'Mogilev OSM city world';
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
    footway: 1.5, path: 1.3, cycleway: 1.8
  };

  function line(points, width, material) {
    if (!Array.isArray(points) || points.length < 2) return;
    const half = width / 2 / metersPerUnit;
    const vertices = [];
    const indices = [];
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
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  function building(rings, height, material) {
    if (!Array.isArray(rings) || !rings.length || rings[0].length < 4) return;
    const outer = rings[0];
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
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = 0.06;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  function visitFeature(feature, materials) {
    const geometry = feature?.geometry;
    const tags = feature?.properties || {};
    if (!geometry) return;
    if (tags.highway) {
      const width = (roadWidths[tags.highway] || 3) / metersPerUnit;
      if (geometry.type === 'LineString') line(geometry.coordinates, width, materials.road);
      if (geometry.type === 'MultiLineString') geometry.coordinates.forEach(points => line(points, width, materials.road));
      return;
    }
    if (!tags.building) return;
    const levels = Number(tags['building:levels']);
    const taggedHeight = Number.parseFloat(String(tags.height || '').replace(/[^\\d.]/g, ''));
    const height = Number.isFinite(taggedHeight) && taggedHeight > 0
      ? taggedHeight
      : (Number.isFinite(levels) && levels > 0 ? levels * 3 : defaultBuildingHeight);
    if (geometry.type === 'Polygon') building(geometry.coordinates, height, materials.building);
    if (geometry.type === 'MultiPolygon') geometry.coordinates.forEach(polygon => building(polygon, height, materials.building));
  }

  function normalizeData(data) {
    if (data?.type === 'FeatureCollection' && Array.isArray(data.features)) return data;
    if (!Array.isArray(data?.elements)) {
      throw new Error('City data must be GeoJSON or an Overpass JSON response.');
    }
    const features = [];
    for (const element of data.elements) {
      if (element.type !== 'way' || !element.tags || !Array.isArray(element.geometry)) continue;
      const coords = element.geometry
        .filter(point => Number.isFinite(point.lon) && Number.isFinite(point.lat))
        .map(point => [point.lon, point.lat]);
      if (coords.length < 2) continue;
      if (element.tags.highway) {
        features.push({ type: 'Feature', properties: element.tags,
          geometry: { type: 'LineString', coordinates: coords } });
      } else if (element.tags.building && coords.length >= 4) {
        if (coords[0][0] !== coords.at(-1)[0] || coords[0][1] !== coords.at(-1)[1]) coords.push(coords[0]);
        features.push({ type: 'Feature', properties: element.tags,
          geometry: { type: 'Polygon', coordinates: [coords] } });
      }
    }
    return { type: 'FeatureCollection', features };
  }

  async function load() {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`City data request failed: HTTP ${response.status} (${url})`);
    const rawData = await response.json();
    const data = normalizeData(rawData);
    const materials = {
      road: new THREE.MeshStandardMaterial({ color: roadColor, roughness: 0.98 }),
      building: new THREE.MeshStandardMaterial({ color: buildingColor, roughness: 0.88 })
    };
    let processed = 0;
    for (const feature of data.features) {
      if (processed >= maxFeatures) break;
      visitFeature(feature, materials);
      processed++;
    }
    return {
      group: root,
      featuresProcessed: processed,
      featureCount: data.features.length,
      dispose() {
        root.traverse(object => {
          if (!object.isMesh) return;
          object.geometry?.dispose();
        });
        materials.road.dispose();
        materials.building.dispose();
        scene.remove(root);
      }
    };
  }

  return { group: root, load, project };
}
