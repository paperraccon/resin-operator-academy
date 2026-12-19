import http from 'node:http';
import { createReadStream, existsSync, statSync, mkdirSync, writeFileSync, readFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomUUID, createHash, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { WebSocketServer, WebSocket } from 'ws';
import { inflateRawSync } from 'node:zlib';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const dataDir = process.env.DATA_DIR || (process.env.NODE_ENV === 'production' ? '/data' : path.join(path.dirname(fileURLToPath(import.meta.url)), 'data'));
if (!existsSync(dataDir)) {
  if (process.env.NODE_ENV === 'production') throw new Error('Persistent /data volume is required for account storage.');
  mkdirSync(dataDir, { recursive: true });
}

const cityMapPath = path.join(dataDir, 'mogilev-city.geojson');
const exportBoundaryPath = path.join(dataDir, 'mogilev-export-boundary.geojson');
const districtBoundaryPath = path.join(dataDir, 'oktyabrsky-boundary.geojson');
const districtMapPath = path.join(dataDir, 'oktyabrsky-city.geojson');

async function ensureOktyabrskyBoundary() {
  if (existsSync(districtBoundaryPath) && statSync(districtBoundaryPath).size > 1000) return;
  const query = '[out:json][timeout:35];relation["wikidata"="Q21863018"];out tags;';
  let relation = null, lastError = null;
  for (const endpoint of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
    try {
      const result = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'ResinOperatorAcademy/1.0' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(45000)
      });
      if (!result.ok) throw new Error('Overpass HTTP ' + result.status);
      const payload = await result.json();
      const matches = (payload.elements || []).filter(item =>
        item.type === 'relation' &&
        item.tags?.boundary === 'administrative' &&
        String(item.tags?.admin_level) === '9' &&
        item.tags?.wikidata === 'Q21863018'
      );
      if (matches.length !== 1) throw new Error('Не удалось однозначно определить OSM-границу Октябрьского района.');
      relation = matches[0];
      break;
    } catch (error) { lastError = error; }
  }
  if (!relation) throw new Error('Не удалось получить OSM-границу Октябрьского района: ' + (lastError?.message || 'unknown error'));

  const lookupUrl = 'https://nominatim.openstreetmap.org/lookup?osm_ids=R' + relation.id + '&format=jsonv2&polygon_geojson=1';
  const lookupResponse = await fetch(lookupUrl, {
    headers: { 'User-Agent': 'ResinOperatorAcademy/1.0 (district map boundary)' },
    signal: AbortSignal.timeout(30000)
  });
  if (!lookupResponse.ok) throw new Error('Nominatim boundary lookup failed: HTTP ' + lookupResponse.status);
  const lookup = await lookupResponse.json();
  const geometry = lookup?.[0]?.geojson;
  if (!geometry || !['Polygon', 'MultiPolygon'].includes(geometry.type)) {
    throw new Error('OSM не вернул полигональную геометрию Октябрьского района.');
  }
  const feature = {
    type: 'Feature',
    properties: { name: 'Октябрьский район, Могилёв', osm_relation_id: relation.id, source: 'OpenStreetMap' },
    geometry
  };
  const tempPath = districtBoundaryPath + '.tmp';
  writeFileSync(tempPath, JSON.stringify(feature));
  renameSync(tempPath, districtBoundaryPath);
  console.log('Oktyabrsky district boundary ready:', relation.id, geometry.type);
}

async function ensureDistrictCityMap() {
  if (existsSync(districtMapPath) && statSync(districtMapPath).size > 1000000) return;
  if (!existsSync(cityMapPath) || !existsSync(districtBoundaryPath)) throw new Error('Исходная карта или граница района ещё не готовы.');
  const source = JSON.parse(readFileSync(cityMapPath, 'utf8'));
  const boundaryFeature = JSON.parse(readFileSync(districtBoundaryPath, 'utf8'));
  const geometry = boundaryFeature.geometry;
  if (!geometry || !['Polygon', 'MultiPolygon'].includes(geometry.type)) throw new Error('Некорректная геометрия границы района.');
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const rings = polygons.flatMap(polygon => polygon);
  const allBoundaryPoints = rings.flat();
  const districtBounds = {
    minLon: Math.min(...allBoundaryPoints.map(point => point[0])),
    maxLon: Math.max(...allBoundaryPoints.map(point => point[0])),
    minLat: Math.min(...allBoundaryPoints.map(point => point[1])),
    maxLat: Math.max(...allBoundaryPoints.map(point => point[1]))
  };
  const pointInRing = (point, ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if (((a[1] > point[1]) !== (b[1] > point[1])) &&
          point[0] < (b[0] - a[0]) * (point[1] - a[1]) / ((b[1] - a[1]) || 1e-20) + a[0]) inside = !inside;
    }
    return inside;
  };
  const inside = point => polygons.some(polygon => polygon.length && pointInRing(point, polygon[0]) &&
    !polygon.slice(1).some(hole => pointInRing(point, hole)));
  const boundsOf = coordinates => {
    let minLon=Infinity,maxLon=-Infinity,minLat=Infinity,maxLat=-Infinity;
    const visit = value => {
      if (!Array.isArray(value)) return;
      if (typeof value[0] === 'number' && typeof value[1] === 'number') {
        minLon=Math.min(minLon,value[0]); maxLon=Math.max(maxLon,value[0]);
        minLat=Math.min(minLat,value[1]); maxLat=Math.max(maxLat,value[1]);
      } else value.forEach(visit);
    };
    visit(coordinates);
    return {minLon,maxLon,minLat,maxLat};
  };
  const boundsTouchDistrict = bounds =>
    bounds.maxLon >= districtBounds.minLon && bounds.minLon <= districtBounds.maxLon &&
    bounds.maxLat >= districtBounds.minLat && bounds.minLat <= districtBounds.maxLat;
  const lineTouches = line => {
    if (!Array.isArray(line) || line.length < 2) return false;
    if (line.some(inside)) return true;
    return boundsTouchDistrict(boundsOf(line));
  };
  const polygonTouches = polygon => {
    const outer=polygon?.[0];
    if (!Array.isArray(outer) || outer.length<4) return false;
    const centroid=outer.reduce((sum,p)=>[sum[0]+p[0],sum[1]+p[1]],[0,0]).map(v=>v/outer.length);
    if (inside(centroid) || outer.some(inside)) return true;
    return boundsTouchDistrict(boundsOf(outer));
  };
  const kept = source.features.filter(feature => {
    const tags=feature?.properties||{}, g=feature?.geometry;
    if (!g) return false;
    if (tags.highway) {
      if (g.type==='LineString') return lineTouches(g.coordinates);
      if (g.type==='MultiLineString') return g.coordinates.some(lineTouches);
      return false;
    }
    if (!tags.building || tags.building==='no') return false;
    if (g.type==='Polygon') return polygonTouches(g.coordinates);
    if (g.type==='MultiPolygon') return g.coordinates.some(polygonTouches);
    return false;
  });
  if (kept.length < 1000) throw new Error('После обрезки осталось слишком мало объектов: ' + kept.length);
  const output = JSON.stringify({ type: 'FeatureCollection', features: kept });
  const tempPath = districtMapPath + '.tmp';
  writeFileSync(tempPath, output);
  renameSync(tempPath, districtMapPath);
  console.log('Oktyabrsky district map filtered:', kept.length, 'of', source.features.length, 'OSM features');
}

async function ensureCityMap() {
  if (existsSync(cityMapPath) && statSync(cityMapPath).size > 1000000) {
    await ensureOktyabrskyBoundary();
    await ensureDistrictCityMap();
    return;
  }
  const archiveUrl = 'https://raw.githubusercontent.com/paperraccon/resin-operator-academy/main/assets/maps/mogilev/Mogilev_Oktyabrsky_geojson_uid_8c14bcd3-8793-4093-b7a3-93ee13f19162.zip';
  const response = await fetch(archiveUrl, { headers: { 'User-Agent': 'ResinOperatorAcademy/1.0' } });
  if (!response.ok) throw new Error('OSM archive download failed: HTTP ' + response.status);
  const archive = Buffer.from(await response.arrayBuffer());
  if (archive.length > 20000000) throw new Error('OSM archive is unexpectedly large.');
  let eocd = -1;
  for (let i = Math.max(0, archive.length - 65557); i <= archive.length - 22; i++) {
    if (archive.readUInt32LE(i) === 0x06054b50) eocd = i;
  }
  if (eocd < 0) throw new Error('OSM ZIP directory is missing.');
  const entries = archive.readUInt16LE(eocd + 10);
  let cursor = archive.readUInt32LE(eocd + 16);
  let mapData = null, boundaryData = null;
  for (let i = 0; i < entries; i++) {
    if (archive.readUInt32LE(cursor) !== 0x02014b50) throw new Error('OSM ZIP directory is invalid.');
    const method = archive.readUInt16LE(cursor + 10);
    const compressedSize = archive.readUInt32LE(cursor + 20);
    const uncompressedSize = archive.readUInt32LE(cursor + 24);
    const nameLength = archive.readUInt16LE(cursor + 28);
    const extraLength = archive.readUInt16LE(cursor + 30);
    const commentLength = archive.readUInt16LE(cursor + 32);
    const localOffset = archive.readUInt32LE(cursor + 42);
    const name = archive.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8');
    if (name.endsWith('.geojson') && (name === 'Mogilev_Oktyabrsky.geojson' || name === 'clipping_boundary.geojson')) {
      const localNameLength = archive.readUInt16LE(localOffset + 26);
      const localExtraLength = archive.readUInt16LE(localOffset + 28);
      const start = localOffset + 30 + localNameLength + localExtraLength;
      const compressed = archive.subarray(start, start + compressedSize);
      const data = method === 8 ? inflateRawSync(compressed) : method === 0 ? Buffer.from(compressed) : null;
      if (!data || data.length !== uncompressedSize) throw new Error('OSM ZIP entry could not be extracted: ' + name);
      if (name === 'Mogilev_Oktyabrsky.geojson') mapData = data;
      else boundaryData = data;
    }
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  if (!mapData || mapData.length < 1000000 || mapData.length > 100000000) throw new Error('OSM GeoJSON is missing or has an invalid size.');
  const parsed = JSON.parse(mapData.toString('utf8'));
  if (parsed.type !== 'FeatureCollection' || !Array.isArray(parsed.features) || parsed.features.length < 10000) throw new Error('OSM GeoJSON validation failed.');
  const tempPath = cityMapPath + '.tmp';
  writeFileSync(tempPath, mapData);
  renameSync(tempPath, cityMapPath);
  if (boundaryData) writeFileSync(exportBoundaryPath, boundaryData);
  await ensureOktyabrskyBoundary();
  await ensureDistrictCityMap();
  console.log('Mogilev OSM map ready:', parsed.features.length, 'source features,', mapData.length, 'bytes');
}

const dbPath = path.join(dataDir, 'academy.sqlite');
const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
db.exec('CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, first_name TEXT NOT NULL, last_name TEXT NOT NULL, username_key TEXT NOT NULL UNIQUE, password_salt TEXT NOT NULL, password_hash TEXT NOT NULL, created_at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at); CREATE TABLE IF NOT EXISTS user_progress (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, progress_json TEXT NOT NULL, updated_at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS friend_invites (id TEXT PRIMARY KEY, host_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, guest_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, room_id TEXT NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS friend_invites_guest ON friend_invites(guest_id,status,expires_at); CREATE INDEX IF NOT EXISTS friend_invites_host ON friend_invites(host_id,status,expires_at);');
db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());

const COOKIE = 'roa_session', SESSION_DAYS = 30;
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.wasm':'application/wasm'};
const userByLogin = db.prepare('SELECT * FROM users WHERE username_key = ?');
const sessionInsert = db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)');
const sessionDelete = db.prepare('DELETE FROM sessions WHERE token_hash = ?');
const sessionUser = db.prepare('SELECT users.id, users.first_name, users.last_name FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.token_hash=? AND sessions.expires_at>?');
const progressGet = db.prepare('SELECT progress_json, updated_at FROM user_progress WHERE user_id=?');
const progressSave = db.prepare('INSERT INTO user_progress(user_id,progress_json,updated_at) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET progress_json=excluded.progress_json,updated_at=excluded.updated_at');
const progressDelete = db.prepare('DELETE FROM user_progress WHERE user_id=?');
const failedLogins = new Map();
const onlinePresence = new Map();
const inviteCreate = db.prepare('INSERT INTO friend_invites(id,host_id,guest_id,room_id,status,created_at,expires_at) VALUES(?,?,?,?,?,?,?)');
const inviteById = db.prepare('SELECT * FROM friend_invites WHERE id=?');
const inviteRespond = db.prepare('UPDATE friend_invites SET status=? WHERE id=? AND guest_id=? AND status=\'pending\' AND expires_at>?');
const inviteList = db.prepare('SELECT i.id,i.host_id,i.guest_id,i.room_id,i.status,i.created_at,i.expires_at,h.first_name AS host_first,h.last_name AS host_last,g.first_name AS guest_first,g.last_name AS guest_last FROM friend_invites i JOIN users h ON h.id=i.host_id JOIN users g ON g.id=i.guest_id WHERE (i.guest_id=? OR i.host_id=?) AND i.expires_at>? ORDER BY i.created_at DESC LIMIT 30');
const userById = db.prepare('SELECT id,first_name,last_name FROM users WHERE id=?');

function normalizeName(value) { return String(value || '').normalize('NFC').trim().replace(/\s+/g, ' '); }
function validName(value) { return value.length >= 1 && value.length <= 40 && /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u.test(value); }
function loginKey(first,last) { return (first + ' ' + last).normalize('NFC').toLocaleLowerCase('ru-RU'); }
function publicProfile(user) { return {id:user.id,firstName:user.first_name,lastName:user.last_name,fullName:user.first_name+' '+user.last_name}; }
function hashToken(token) { return createHash('sha256').update(token).digest('hex'); }
function readCookie(header) { const pair=String(header||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='));if(!pair)return '';try{return decodeURIComponent(pair.slice(COOKIE.length+1))}catch{return ''} }
function getProfile(req) { const token=readCookie(req.headers.cookie);if(!token)return null;const row=sessionUser.get(hashToken(token),Date.now());return row?publicProfile(row):null; }
function setSession(res,userId) { const token=randomBytes(32).toString('hex'),now=Date.now();sessionInsert.run(hashToken(token),userId,now+SESSION_DAYS*86400000,now);res.setHeader('Set-Cookie',COOKIE+'='+token+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age='+(SESSION_DAYS*86400)); }
function clearSession(req,res) { const token=readCookie(req.headers.cookie);if(token)sessionDelete.run(hashToken(token));res.setHeader('Set-Cookie',COOKIE+'=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0'); }
function json(res,status,value) { res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value)); }
function readBody(req) { return new Promise((resolve,reject)=>{let raw='',settled=false;const fail=error=>{if(settled)return;settled=true;reject(error)};req.on('data',chunk=>{if(settled)return;raw+=chunk;if(raw.length>16384){fail(new Error('Слишком большой запрос.'));req.destroy()}});req.on('end',()=>{if(settled)return;try{const value=JSON.parse(raw||'{}');if(!value||typeof value!=='object'||Array.isArray(value))return fail(new Error('Некорректный запрос.'));settled=true;resolve(value)}catch{fail(new Error('Некорректный запрос.'))}});req.on('error',fail)}); }
function sameOrigin(req) { const source=req.headers.origin||req.headers.referer;if(!source||!req.headers.host)return false;try{return new URL(source).host.toLowerCase()===String(req.headers.host).toLowerCase()}catch{return false} }
function pruneFailedLogins(now=Date.now()) { for(const [id,e] of failedLogins)if(now-e.start>900000)failedLogins.delete(id);while(failedLogins.size>=10000)failedLogins.delete(failedLogins.keys().next().value); }
function loginAllowed(ip,key) { const now=Date.now(),id=ip+':'+key,e=failedLogins.get(id);if(!e||now-e.start>900000){pruneFailedLogins(now);failedLogins.set(id,{start:now,count:0});return true}return e.count<8; }
function recordFailure(ip,key) { const id=ip+':'+key,e=failedLogins.get(id)||{start:Date.now(),count:0};if(!failedLogins.has(id))pruneFailedLogins();e.count++;failedLogins.set(id,e); }
async function handleApi(req,res,url) {
  const profile=getProfile(req);
  if(url.pathname.startsWith('/api/')&&!['/api/me','/api/register','/api/login','/api/logout'].includes(url.pathname)&&!profile)return json(res,401,{error:'Сначала войди в профиль.'});
  if(req.method==='GET'&&url.pathname==='/api/online-count'){
    const now=Date.now();for(const [id,last] of onlinePresence)if(now-last>45000)onlinePresence.delete(id);
    return json(res,200,{count:onlinePresence.size});
  }
  if(req.method==='GET'&&url.pathname==='/api/players'){
    const players=db.prepare('SELECT id,first_name,last_name FROM users WHERE id<>? ORDER BY first_name,last_name').all(profile.id);
    const now=Date.now();for(const [id,last] of onlinePresence)if(now-last>45000)onlinePresence.delete(id);
    return json(res,200,{players:players.map(p=>({id:p.id,fullName:p.first_name+' '+p.last_name,online:now-(onlinePresence.get(p.id)||0)<45000}))});
  }
  if(url.pathname==='/api/presence'&&req.method==='POST'){
    if(!sameOrigin(req))return json(res,403,{error:'Недопустимый источник запроса.'});
    onlinePresence.set(profile.id,Date.now());return json(res,200,{ok:true});
  }
  if(url.pathname==='/api/invitations'&&req.method==='GET'){
    const now=Date.now();db.prepare("UPDATE friend_invites SET status='expired' WHERE status='pending' AND expires_at<=?").run(now);
    const rows=inviteList.all(profile.id,profile.id,now);
    return json(res,200,{invitations:rows.map(i=>({id:i.id,hostId:i.host_id,guestId:i.guest_id,roomId:i.room_id,status:i.status,createdAt:i.created_at,expiresAt:i.expires_at,hostName:i.host_first+' '+i.host_last,guestName:i.guest_first+' '+i.guest_last,incoming:i.guest_id===profile.id}))});
  }
  if(url.pathname==='/api/invitations'&&req.method==='POST'){
    if(!sameOrigin(req))return json(res,403,{error:'Недопустимый источник запроса.'});
    let body;try{body=await readBody(req)}catch(e){return json(res,400,{error:e.message})}
    const guestId=String(body.guestId||''),roomId=String(body.roomId||'');
    const room=friendRooms.get(roomId);
    if(!guestId||guestId===profile.id||!userById.get(guestId))return json(res,400,{error:'Не удалось найти выбранного игрока.'});
    if(!room||room.hostId!==profile.id)return json(res,409,{error:'Сессия приглашения уже завершилась. Открой приглашения ещё раз.'});
    if(room.players.size>=6)return json(res,409,{error:'В цехе уже 6 игроков.'});
    const now=Date.now();db.prepare("UPDATE friend_invites SET status='expired' WHERE status='pending' AND expires_at<=?").run(now);
    const existing=db.prepare("SELECT id FROM friend_invites WHERE host_id=? AND guest_id=? AND room_id=? AND status='pending' AND expires_at>?").get(profile.id,guestId,roomId,now);
    if(existing)return json(res,200,{ok:true,id:existing.id,alreadyPending:true});
    const id=randomUUID();inviteCreate.run(id,profile.id,guestId,roomId,'pending',now,now+90000);
    return json(res,201,{ok:true,id,expiresAt:now+90000});
  }
  const inviteParts=url.pathname.split('/');
  const inviteAction=inviteParts.length===5&&inviteParts[1]==='api'&&inviteParts[2]==='invitations'&&inviteParts[3].length===36&&['accept','decline'].includes(inviteParts[4])?[null,inviteParts[3],inviteParts[4]]:null;
  if(inviteAction&&req.method==='POST'){
    if(!sameOrigin(req))return json(res,403,{error:'Недопустимый источник запроса.'});
    const invite=inviteById.get(inviteAction[1]);
    if(!invite||invite.guest_id!==profile.id||invite.status!=='pending'||invite.expires_at<=Date.now())return json(res,404,{error:'Приглашение уже недействительно.'});
    const action=inviteAction[2].toLowerCase();
    if(action==='accept'&&!friendRooms.has(invite.room_id))return json(res,410,{error:'Хозяин уже вышел из цеха.'});
    inviteRespond.run(action==='accept'?'accepted':'declined',invite.id,profile.id,Date.now());
    return json(res,200,{ok:true,roomId:invite.room_id,status:action==='accept'?'accepted':'declined'});
  }
  if(req.method==='GET'&&url.pathname==='/api/me')return json(res,200,{profile:getProfile(req)});
  if(url.pathname==='/api/progress'){
    const profile=getProfile(req);if(!profile)return json(res,401,{error:'Сначала войди в профиль.'});
    if(req.method==='GET'){const row=progressGet.get(profile.id);return json(res,200,{progress:row?JSON.parse(row.progress_json):null,updatedAt:row?row.updated_at:null});}
    if(req.method==='DELETE'){if(!sameOrigin(req))return json(res,403,{error:'Недопустимый источник запроса.'});progressDelete.run(profile.id);return json(res,200,{ok:true});}
    if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается.'});
    if(!sameOrigin(req))return json(res,403,{error:'Недопустимый источник запроса.'});
    let body;try{body=await readBody(req)}catch(e){return json(res,400,{error:e.message})}
    if(!body.progress||typeof body.progress!=='object'||Array.isArray(body.progress))return json(res,400,{error:'Некорректные данные сохранения.'});
    const encoded=JSON.stringify(body.progress);if(encoded.length>12000)return json(res,413,{error:'Сохранение слишком большое.'});
    progressSave.run(profile.id,encoded,Date.now());return json(res,200,{ok:true,updatedAt:Date.now()});
  }
  if(req.method!=='POST')return json(res,405,{error:'Метод не поддерживается.'});
  if(!sameOrigin(req))return json(res,403,{error:'Недопустимый источник запроса.'});
  let body;try{body=await readBody(req)}catch(e){return json(res,400,{error:e.message})}
  if(url.pathname==='/api/register'){
    const first=normalizeName(body.firstName),last=normalizeName(body.lastName),password=String(body.password||'');
    if(!validName(first)||!validName(last))return json(res,400,{error:'Введи корректные имя и фамилию.'});
    if(password.length<8||password.length>128)return json(res,400,{error:'Пароль должен содержать от 8 до 128 символов.'});
    const key=loginKey(first,last);if(userByLogin.get(key))return json(res,409,{error:'Профиль с таким именем и фамилией уже существует. Войди в него.'});
    const salt=randomBytes(16),digest=scryptSync(password,salt,64),id=randomUUID();
    try{db.prepare('INSERT INTO users(id,first_name,last_name,username_key,password_salt,password_hash,created_at) VALUES(?,?,?,?,?,?,?)').run(id,first,last,key,salt.toString('hex'),digest.toString('hex'),Date.now())}catch{return json(res,409,{error:'Профиль с таким именем и фамилией уже существует.'})}
    setSession(res,id);return json(res,201,{profile:publicProfile({id,first_name:first,last_name:last})});
  }
  if(url.pathname==='/api/login'){
    const first=normalizeName(body.firstName),last=normalizeName(body.lastName),password=String(body.password||''),key=loginKey(first,last),ip=req.socket.remoteAddress||'unknown';
    if(!loginAllowed(ip,key))return json(res,429,{error:'Слишком много попыток. Подожди 15 минут.'});
    const user=userByLogin.get(key),candidate=scryptSync(password,user?Buffer.from(user.password_salt,'hex'):Buffer.alloc(16),64),expected=user?Buffer.from(user.password_hash,'hex'):Buffer.alloc(64);
    const valid=!!user&&timingSafeEqual(candidate,expected);
    if(!valid){recordFailure(ip,key);return json(res,401,{error:'Неверное имя, фамилия или пароль.'})}
    failedLogins.delete(ip+':'+key);setSession(res,user.id);return json(res,200,{profile:publicProfile(user)});
  }
  if(url.pathname==='/api/logout'){clearSession(req,res);return json(res,200,{ok:true})}
  return json(res,404,{error:'Маршрут не найден.'});
}

const server=http.createServer(async(req,res)=>{
  let url;try{url=new URL(req.url,'http://localhost')}catch{res.writeHead(400).end('Bad request');return}
  if(url.pathname.startsWith('/api/'))return handleApi(req,res,url).catch(error=>{console.error('API request failed:',error);if(!res.headersSent)json(res,500,{error:'Внутренняя ошибка сервера.'});else res.destroy();});
  if (req.method === 'GET' && url.pathname === '/maps/mogilev-city.geojson') {
    if (!existsSync(districtMapPath)) return json(res, 503, { error: 'Карта Октябрьского района ещё готовится.' });
    res.writeHead(200, { 'Content-Type': 'application/geo+json; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
    createReadStream(districtMapPath).pipe(res);
    return;
  }
  if (req.method === 'GET' && url.pathname === '/maps/oktyabrsky-boundary.geojson') {
    if (!existsSync(districtBoundaryPath)) return json(res, 503, { error: 'Граница Октябрьского района ещё загружается или недоступна.' });
    res.writeHead(200, { 'Content-Type': 'application/geo+json; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
    createReadStream(districtBoundaryPath).pipe(res);
    return;
  }
  let pathname;try{pathname=decodeURIComponent(url.pathname)}catch{res.writeHead(400).end('Bad request');return}
  const requested=path.resolve(root,pathname==='/'?'index.html':'.'+pathname);
  if(!requested.startsWith(root+path.sep)&&requested!==path.join(root,'index.html')){res.writeHead(403).end('Forbidden');return}
  let file=requested;if(!existsSync(file)||!statSync(file).isFile()){if(path.extname(pathname)){res.writeHead(404).end('Not found');return}file=path.join(root,'index.html')}
  res.writeHead(200,{'Content-Type':types[path.extname(file).toLowerCase()]||'application/octet-stream','Cache-Control':file.endsWith('index.html')?'no-cache':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'});
  createReadStream(file).pipe(res);
});

const PRIVATE_ROOM_CODE='CHEMIA01',roomPassword=process.env.ONLINE_ROOM_PASSWORD;
const friendRooms=new Map();
if(!roomPassword)throw new Error('ONLINE_ROOM_PASSWORD must be configured on the server.');
const PRIVATE_ROOM_PASSWORD=Buffer.from(roomPassword,'utf8');
const rooms=new Map([[PRIVATE_ROOM_CODE,{players:new Map(),persistent:true}]]),wss=new WebSocketServer({noServer:true,maxPayload:8192});
function send(client,data){if(client.readyState===WebSocket.OPEN)client.send(JSON.stringify(data))}
function broadcastRoomCount(room){const count=room.players.size;for(const peer of room.players.values())send(peer,{type:'room-count',count,capacity:6})}
function detach(client){if(!client.room)return;const code=client.room,room=rooms.get(code);if(room){room.players.delete(client.id);for(const peer of room.players.values())send(peer,{type:'peer-left',id:client.id});broadcastRoomCount(room);if(friendRooms.has(code)&&client.profile?.id===room.hostId){db.prepare("UPDATE friend_invites SET status='cancelled' WHERE room_id=? AND status IN ('pending','accepted')").run(code);friendRooms.delete(code);rooms.delete(code);for(const peer of room.players.values()){send(peer,{type:'error',message:'Хозяин завершил совместную сессию.'});peer.close()}}else if(!room.players.size&&!room.persistent){rooms.delete(code);friendRooms.delete(code)}}client.room=null}
function handleMessage(client,raw){
  let data;try{data=JSON.parse(raw.toString())}catch{return}if(!data||typeof data.type!=='string')return;
  if(data.type==='create-friend-room'){
    if(client.room)return;
    if([...friendRooms.values()].some(room=>room.hostId===client.profile.id)){send(client,{type:'error',message:'У тебя уже открыта сессия приглашений.'});return}
    const code=randomUUID(),room={players:new Map(),persistent:false,hostId:client.profile.id};rooms.set(code,room);friendRooms.set(code,room);
    client.id=randomUUID();client.name=client.profile.fullName;client.room=code;client.lastStateAt=0;const px=Number(data.position?.x),pz=Number(data.position?.z);client.position={x:Number.isFinite(px)?Math.max(-24,Math.min(24,px)):0,z:Number.isFinite(pz)?Math.max(-16,Math.min(16,pz)):13};room.players.set(client.id,client);
    send(client,{type:'room-created',id:client.id,room:code,peers:[],count:1,capacity:6});broadcastRoomCount(room);return;
  }
  if(data.type==='join-friend-room'){
    if(client.room)return;
    const invitationId=String(data.invitationId||''),invite=inviteById.get(invitationId);
    if(!invite||invite.guest_id!==client.profile.id||invite.status!=='accepted'||invite.expires_at<=Date.now()){send(client,{type:'error',message:'Приглашение недействительно или уже использовано.'});return}
    const room=friendRooms.get(invite.room_id);
    if(!room||room.players.size>=6){send(client,{type:'error',message:'Хозяин вышел из цеха или в нём нет свободных мест.'});return}
    const code=invite.room_id;client.id=randomUUID();client.name=client.profile.fullName;client.room=code;client.lastStateAt=0;client.position={x:0,z:13};db.prepare("UPDATE friend_invites SET status='joined' WHERE id=? AND status='accepted'").run(invitationId);
    const peers=[...room.players.values()].map(peer=>({id:peer.id,name:peer.name,position:peer.position||{x:0,z:13},rotation:peer.rotation||0}));room.players.set(client.id,client);
    const host=[...room.players.values()].find(peer=>peer.profile.id===room.hostId);const base=host?.position||{x:0,z:13};
    send(client,{type:'room-joined',id:client.id,room:code,peers,count:room.players.size,capacity:6,spawnPosition:{x:Math.max(-22,Math.min(22,base.x+1.4)),z:Math.max(-14,Math.min(14,base.z+1.4))}});
    for(const peer of room.players.values())if(peer.id!==client.id)send(peer,{type:'peer-joined',id:client.id,name:client.name});broadcastRoomCount(room);return;
  }
  if(data.type==='create'||data.type==='join'||data.type==='join-global'){
    if(client.room)return;
    if(data.type!=='join-global'){send(client,{type:'error',message:'Доступна только приватная онлайн-комната.'});return}
    const supplied=Buffer.from(String(data.password||''),'utf8');
    if(supplied.length!==PRIVATE_ROOM_PASSWORD.length||!timingSafeEqual(supplied,PRIVATE_ROOM_PASSWORD)){send(client,{type:'error',message:'Неверный пароль онлайн-комнаты.'});return}
    const code=PRIVATE_ROOM_CODE,room=rooms.get(code);
    if(room.players.size>=6){send(client,{type:'error',message:'В онлайн-цехе уже 6 участников. Попробуй позже.'});return}
    client.id=randomUUID();client.name=client.profile.fullName;client.room=code;client.lastStateAt=0;
    const peers=[...room.players.values()].map(peer=>({id:peer.id,name:peer.name,position:peer.position||{x:0,z:13},rotation:peer.rotation||0}));room.players.set(client.id,client);
    send(client,{type:'room-joined',id:client.id,room:code,peers,count:room.players.size,capacity:6});
    for(const peer of room.players.values())if(peer.id!==client.id)send(peer,{type:'peer-joined',id:client.id,name:client.name});broadcastRoomCount(room);return;
  }
  if(!client.room)return;const room=rooms.get(client.room);if(!room)return;
  if(data.type==='state'){const now=Date.now();if(now-client.lastStateAt<65)return;client.lastStateAt=now;const x=Number(data.position&&data.position.x),z=Number(data.position&&data.position.z),rotation=Number(data.rotation);if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(rotation))return;client.position={x:Math.max(-24,Math.min(24,x)),z:Math.max(-16,Math.min(16,z))};client.rotation=rotation;const packet={type:'state',id:client.id,position:client.position,rotation};for(const peer of room.players.values())if(peer.id!==client.id)send(peer,packet);return}
  if(data.type==='signal'){const target=room.players.get(String(data.to||''));if(target&&data.signal&&typeof data.signal==='object')send(target,{type:'signal',from:client.id,signal:data.signal});return}
  if(data.type==='leave'){detach(client);send(client,{type:'left'})}
}
wss.on('connection',(client,profile)=>{client.profile=profile;client.on('message',raw=>handleMessage(client,raw));client.on('close',()=>detach(client));client.on('error',()=>detach(client))});
server.on('upgrade',(request,socket,head)=>{
  let pathname='';try{pathname=new URL(request.url,'http://localhost').pathname}catch{}
  if(pathname!=='/multiplayer'){socket.destroy();return}
  const token=readCookie(request.headers.cookie),profile=token?sessionUser.get(hashToken(token),Date.now()):null;
  if(!profile){socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');socket.destroy();return}
  wss.handleUpgrade(request,socket,head,client=>wss.emit('connection',client,publicProfile(profile)));
});
if(!existsSync(root)){console.error('Build directory "dist" not found. Run "npm run build:web" first.');process.exit(1)}
const port=Number(process.env.PORT||8080);
server.listen(port,'0.0.0.0',()=>console.log('Resin Operator Academy is listening on port '+port));
ensureCityMap().catch(error => console.error('Mogilev OSM map setup failed:', error));
