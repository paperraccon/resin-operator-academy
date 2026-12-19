import http from 'node:http';
import { createReadStream, existsSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomUUID, createHash, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { WebSocketServer, WebSocket } from 'ws';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const dataDir = process.env.DATA_DIR || (process.env.NODE_ENV === 'production' ? '/data' : path.join(path.dirname(fileURLToPath(import.meta.url)), 'data'));
if (!existsSync(dataDir)) {
  if (process.env.NODE_ENV === 'production') throw new Error('Persistent /data volume is required for account storage.');
  mkdirSync(dataDir, { recursive: true });
}
const dbPath = path.join(dataDir, 'academy.sqlite');
const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
db.exec('CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, first_name TEXT NOT NULL, last_name TEXT NOT NULL, username_key TEXT NOT NULL UNIQUE, password_salt TEXT NOT NULL, password_hash TEXT NOT NULL, created_at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at); CREATE TABLE IF NOT EXISTS user_progress (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, progress_json TEXT NOT NULL, updated_at INTEGER NOT NULL);');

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

function normalizeName(value) { return String(value || '').normalize('NFC').trim().replace(/\s+/g, ' '); }
function validName(value) { return value.length >= 1 && value.length <= 40 && /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u.test(value); }
function loginKey(first,last) { return (first + ' ' + last).normalize('NFC').toLocaleLowerCase('ru-RU'); }
function publicProfile(user) { return {id:user.id,firstName:user.first_name,lastName:user.last_name,fullName:user.first_name+' '+user.last_name}; }
function hashToken(token) { return createHash('sha256').update(token).digest('hex'); }
function readCookie(header) { const pair=String(header||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='));return pair?decodeURIComponent(pair.slice(COOKIE.length+1)):''; }
function getProfile(req) { const token=readCookie(req.headers.cookie);if(!token)return null;const row=sessionUser.get(hashToken(token),Date.now());return row?publicProfile(row):null; }
function setSession(res,userId) { const token=randomBytes(32).toString('hex'),now=Date.now();sessionInsert.run(hashToken(token),userId,now+SESSION_DAYS*86400000,now);res.setHeader('Set-Cookie',COOKIE+'='+token+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age='+(SESSION_DAYS*86400)); }
function clearSession(req,res) { const token=readCookie(req.headers.cookie);if(token)sessionDelete.run(hashToken(token));res.setHeader('Set-Cookie',COOKIE+'=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0'); }
function json(res,status,value) { res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value)); }
function readBody(req) { return new Promise((resolve,reject)=>{let raw='';req.on('data',chunk=>{raw+=chunk;if(raw.length>16384){reject(new Error('Слишком большой запрос.'));req.destroy()}});req.on('end',()=>{try{resolve(JSON.parse(raw||'{}'))}catch{reject(new Error('Некорректный запрос.'))}});req.on('error',reject)}); }
function sameOrigin(req) { const origin=req.headers.origin;if(!origin)return true;try{return new URL(origin).host===req.headers.host}catch{return false} }
function loginAllowed(ip,key) { const e=failedLogins.get(ip+':'+key);if(!e||Date.now()-e.start>900000){failedLogins.set(ip+':'+key,{start:Date.now(),count:0});return true}return e.count<8; }
function recordFailure(ip,key) { const id=ip+':'+key,e=failedLogins.get(id)||{start:Date.now(),count:0};e.count++;failedLogins.set(id,e); }
async function handleApi(req,res,url) {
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
  if(url.pathname.startsWith('/api/'))return handleApi(req,res,url);
  let pathname;try{pathname=decodeURIComponent(url.pathname)}catch{res.writeHead(400).end('Bad request');return}
  const requested=path.resolve(root,pathname==='/'?'index.html':'.'+pathname);
  if(!requested.startsWith(root+path.sep)&&requested!==path.join(root,'index.html')){res.writeHead(403).end('Forbidden');return}
  let file=requested;if(!existsSync(file)||!statSync(file).isFile()){if(path.extname(pathname)){res.writeHead(404).end('Not found');return}file=path.join(root,'index.html')}
  res.writeHead(200,{'Content-Type':types[path.extname(file).toLowerCase()]||'application/octet-stream','Cache-Control':file.endsWith('index.html')?'no-cache':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'});
  createReadStream(file).pipe(res);
});

const PRIVATE_ROOM_CODE='CHEMIA01',roomPassword=process.env.ONLINE_ROOM_PASSWORD;
if(!roomPassword)throw new Error('ONLINE_ROOM_PASSWORD must be configured on the server.');
const PRIVATE_ROOM_PASSWORD=Buffer.from(roomPassword,'utf8');
const rooms=new Map([[PRIVATE_ROOM_CODE,{players:new Map(),persistent:true}]]),wss=new WebSocketServer({noServer:true,maxPayload:8192});
function send(client,data){if(client.readyState===WebSocket.OPEN)client.send(JSON.stringify(data))}
function broadcastRoomCount(room){const count=room.players.size;for(const peer of room.players.values())send(peer,{type:'room-count',count,capacity:6})}
function detach(client){if(!client.room)return;const room=rooms.get(client.room);if(room){room.players.delete(client.id);for(const peer of room.players.values())send(peer,{type:'peer-left',id:client.id});broadcastRoomCount(room);if(!room.players.size&&!room.persistent)rooms.delete(client.room)}client.room=null}
function handleMessage(client,raw){
  let data;try{data=JSON.parse(raw.toString())}catch{return}if(!data||typeof data.type!=='string')return;
  if(data.type==='create'||data.type==='join'||data.type==='join-global'){
    if(client.room)return;let code='';
    if(data.type==='join-global'){const supplied=Buffer.from(String(data.password||''),'utf8');if(supplied.length!==PRIVATE_ROOM_PASSWORD.length||!timingSafeEqual(supplied,PRIVATE_ROOM_PASSWORD)){send(client,{type:'error',message:'Неверный пароль онлайн-комнаты.'});return}code=PRIVATE_ROOM_CODE}
    else if(data.type==='create'){do{code=randomBytes(4).toString('hex').toUpperCase()}while(rooms.has(code));rooms.set(code,{players:new Map()})}
    else{code=String(data.room||'').toUpperCase();if(!/^[A-F0-9]{8}$/.test(code)||!rooms.has(code)){send(client,{type:'error',message:'Комната не найдена. Проверь код приглашения.'});return}}
    const room=rooms.get(code);if(room.players.size>=6){send(client,{type:'error',message:'В общей комнате уже 6 участников. Попробуй позже.'});return}
    client.id=randomUUID();client.name=client.profile.fullName;client.room=code;client.lastStateAt=0;
    const peers=[...room.players.values()].map(peer=>({id:peer.id,name:peer.name}));room.players.set(client.id,client);
    send(client,{type:data.type==='create'?'room-created':'room-joined',id:client.id,room:code,peers,count:room.players.size,capacity:6});
    for(const peer of room.players.values())if(peer.id!==client.id)send(peer,{type:'peer-joined',id:client.id,name:client.name});broadcastRoomCount(room);return;
  }
  if(!client.room)return;const room=rooms.get(client.room);if(!room)return;
  if(data.type==='state'){const now=Date.now();if(now-client.lastStateAt<65)return;client.lastStateAt=now;const x=Number(data.position&&data.position.x),z=Number(data.position&&data.position.z),rotation=Number(data.rotation);if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(rotation))return;const packet={type:'state',id:client.id,position:{x:Math.max(-24,Math.min(24,x)),z:Math.max(-16,Math.min(16,z))},rotation};for(const peer of room.players.values())if(peer.id!==client.id)send(peer,packet);return}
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
