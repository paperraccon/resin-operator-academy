import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomUUID } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const types = {
  '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg',
  '.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.wasm':'application/wasm'
};
const server = http.createServer((req,res)=>{
  let pathname;
  try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400).end('Bad request');return}
  const requested=path.resolve(root,pathname==='/'?'index.html':'.'+pathname);
  if(!requested.startsWith(root+path.sep)&&requested!==path.join(root,'index.html')){res.writeHead(403).end('Forbidden');return}
  let file=requested;
  if(!existsSync(file)||!statSync(file).isFile()){if(path.extname(pathname)){res.writeHead(404).end('Not found');return}file=path.join(root,'index.html')}
  res.writeHead(200,{'Content-Type':types[path.extname(file).toLowerCase()]||'application/octet-stream','Cache-Control':file.endsWith('index.html')?'no-cache':'public, max-age=31536000, immutable'});
  createReadStream(file).pipe(res);
});
const rooms=new Map();
const wss=new WebSocketServer({noServer:true,maxPayload:8192});
function send(client,data){if(client.readyState===WebSocket.OPEN)client.send(JSON.stringify(data))}
function detach(client){
  if(!client.room)return;const room=rooms.get(client.room);
  if(room){room.players.delete(client.id);for(const peer of room.players.values())send(peer,{type:'peer-left',id:client.id});if(!room.players.size)rooms.delete(client.room)}
  client.room=null;
}
function safeName(value){return String(value||'Оператор').replace(/[<>]/g,'').trim().slice(0,20)||'Оператор'}
function handleMessage(client,raw){
  let data;try{data=JSON.parse(raw.toString())}catch{return}if(!data||typeof data.type!=='string')return;
  if(data.type==='create'||data.type==='join'){
    if(client.room)return;let code='';
    if(data.type==='create'){do{code=randomBytes(4).toString('hex').toUpperCase()}while(rooms.has(code));rooms.set(code,{players:new Map()})}
    else{code=String(data.room||'').toUpperCase();if(!/^[A-F0-9]{8}$/.test(code)||!rooms.has(code)){send(client,{type:'error',message:'Комната не найдена. Проверь код приглашения.'});return}}
    const room=rooms.get(code);if(room.players.size>=6){send(client,{type:'error',message:'В комнате уже 6 участников. Создай другую комнату.'});return}
    client.id=randomUUID();client.name=safeName(data.name);client.room=code;client.lastStateAt=0;
    const peers=[...room.players.values()].map(peer=>({id:peer.id,name:peer.name}));room.players.set(client.id,client);
    send(client,{type:data.type==='create'?'room-created':'room-joined',id:client.id,room:code,peers});
    for(const peer of room.players.values())if(peer.id!==client.id)send(peer,{type:'peer-joined',id:client.id,name:client.name});
    return;
  }
  if(!client.room)return;const room=rooms.get(client.room);if(!room)return;
  if(data.type==='state'){
    const now=Date.now();if(now-client.lastStateAt<65)return;client.lastStateAt=now;
    const x=Number(data.position&&data.position.x),z=Number(data.position&&data.position.z),rotation=Number(data.rotation);
    if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(rotation))return;
    const packet={type:'state',id:client.id,position:{x:Math.max(-24,Math.min(24,x)),z:Math.max(-16,Math.min(16,z))},rotation};
    for(const peer of room.players.values())if(peer.id!==client.id)send(peer,packet);return;
  }
  if(data.type==='signal'){const target=room.players.get(String(data.to||''));if(target&&data.signal&&typeof data.signal==='object')send(target,{type:'signal',from:client.id,signal:data.signal});return}
  if(data.type==='leave'){detach(client);send(client,{type:'left'})}
}
wss.on('connection',client=>{client.on('message',raw=>handleMessage(client,raw));client.on('close',()=>detach(client));client.on('error',()=>detach(client))});
server.on('upgrade',(request,socket,head)=>{
  let pathname='';try{pathname=new URL(request.url,'http://localhost').pathname}catch{}
  if(pathname!=='/multiplayer'){socket.destroy();return}
  wss.handleUpgrade(request,socket,head,client=>wss.emit('connection',client,request));
});
if(!existsSync(root)){console.error('Build directory "dist" not found. Run "npm run build:web" first.');process.exit(1)}
const port=Number(process.env.PORT||3000);
server.listen(port,'0.0.0.0',()=>console.log('Resin Operator Academy is listening on port '+port));
