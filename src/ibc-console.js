import { rawMaterials, rawMaterialById, rawMaterialSourceStatus } from './raw-materials.js';

export function createIbcConsole() {
  const style = document.createElement('style');
  style.textContent = `
  #ibc-console{position:fixed;inset:0;width:100vw;height:100dvh;z-index:1000;display:none;background:#0b1419;color:#eaf0ef;border:0;box-shadow:none;font-family:Manrope,Arial,sans-serif;overflow:hidden}
  #ibc-console.open{display:flex;flex-direction:column}
  #ibc-console *{box-sizing:border-box}
  .ic-head{display:flex;align-items:center;justify-content:space-between;padding:15px 20px;background:#1a2a31;border-bottom:1px solid #b68b5366}
  .ic-kicker{font:10px 'IBM Plex Mono',monospace;letter-spacing:1.6px;color:#d7aa6a}
  .ic-head h2{font-size:20px;margin:4px 0 0}.ic-head button{background:#293a40;color:#fff;border:1px solid #627078;padding:9px 13px;cursor:pointer}
  .ic-hud{display:flex;gap:18px;flex-wrap:wrap;padding:9px 20px;background:#142128;border-bottom:1px solid #ffffff18;font:11px 'IBM Plex Mono',monospace}
  .ic-hud b{color:#e5b875}.ic-main{display:grid;grid-template-columns:minmax(320px,1.1fr) minmax(390px,1fr);gap:14px;padding:14px;min-height:0;flex:1}
  .ic-card{background:#1b292f;border:1px solid #ffffff1c;padding:13px;min-width:0}
  .ic-card h3{margin:0 0 10px;font-size:13px;color:#e5b875}
  #ic-grid{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:5px}
  .ic-tile{position:relative;aspect-ratio:1;background:#d8e0df;border:1px solid #8e9b9d;color:#172126;border-radius:4px;cursor:pointer;padding:0;overflow:hidden;font:9px 'IBM Plex Mono',monospace}
  .ic-tile:before{content:'';position:absolute;inset:23% 10% 12%;background:var(--liquid);opacity:.85;border:1px solid #ffffff99}
  .ic-tile span{position:absolute;left:0;right:0;top:3px;font-size:8px;font-weight:700}
  .ic-tile small{position:absolute;left:0;right:0;bottom:2px;font-size:7px}
  .ic-tile.selected{outline:3px solid #e6b66e;outline-offset:1px;z-index:1}
  .ic-tile.empty{background:#29383e;border:1px dashed #59676b;cursor:default}
  .ic-right{display:grid;grid-template-rows:auto 1fr auto;gap:12px;min-height:0}
  .ic-props{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
  .ic-prop{background:#142128;padding:8px}.ic-prop small{display:block;color:#9eafb1;font-size:9px;margin-bottom:4px}.ic-prop b{font-size:11px;line-height:1.4}
  .ic-note{font-size:10px;color:#d9bd8f;line-height:1.5;margin-top:8px}
  #ic-tanks{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;max-height:100%;overflow:auto}
  .ic-tank{background:#142128;border:1px solid #506067;color:#e9eeee;padding:7px 5px;min-height:54px;text-align:left;cursor:pointer;font-size:10px}
  .ic-tank:before{content:'▥';display:block;color:#d8a963;font-size:15px;margin-bottom:3px}
  .ic-tank.selected{border:2px solid #e5b875;background:#2c302a}\n  .ic-tank small{display:block;color:#9eafb1;font-size:8px;margin-top:4px}
  .ic-tank:disabled{opacity:.35;cursor:not-allowed}
  .ic-quarantine{background:#392c22;border-color:#bb8b51}
  .ic-actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:10px}
  .ic-actions button{border:0;background:#d7a45e;color:#172128;font-weight:800;padding:10px 12px;cursor:pointer;font-size:10px;letter-spacing:.5px}
  .ic-actions button.secondary{background:#34464d;color:#e8eeee;border:1px solid #63747a}
  .ic-actions button:disabled{opacity:.35;cursor:not-allowed}
  .ic-pump{display:flex;align-items:center;gap:10px;font-size:10px;color:#c5d0d0;margin-top:9px}
  .ic-impeller{font-size:22px;color:#e3b46d;display:inline-block}.ic-impeller.running{animation:ic-spin .35s linear infinite}
  @keyframes ic-spin{to{transform:rotate(360deg)}}
  .ic-progress{height:5px;background:#405058;margin-top:8px;overflow:hidden}.ic-progress i{display:block;height:100%;width:0;background:#d7a45e;transition:width .1s}
  .ic-message{font:10px 'IBM Plex Mono',monospace;color:#e9c991;min-height:16px;margin-top:7px}
  .ic-foot{padding:9px 18px;background:#142128;color:#819398;font:9px 'IBM Plex Mono',monospace}
  /* Desktop operator workstation layout */
  #ibc-console.open{min-height:100dvh}
  .ic-head{min-height:76px;padding:16px 26px;background:linear-gradient(90deg,#1c3038,#142229);border-bottom:1px solid #d2a15a55}
  .ic-head h2{font-size:22px;letter-spacing:.7px}
  .ic-head button{min-height:38px;padding:9px 16px;font:600 10px 'IBM Plex Mono',monospace;letter-spacing:.6px}
  #ic-close{background:#4a3030;border-color:#8d5b51}
  .ic-hud{min-height:48px;align-items:center;gap:28px;padding:10px 26px;background:#101e24}
  .ic-main{grid-template-columns:minmax(460px,1.08fr) minmax(520px,1fr);gap:16px;padding:16px 22px;overflow:hidden}
  .ic-card{background:linear-gradient(145deg,#1a2a31,#142128);border:1px solid #71808735;padding:16px;box-shadow:inset 0 1px #ffffff08}
  .ic-card h3{font:600 11px 'IBM Plex Mono',monospace;letter-spacing:1px;padding-bottom:10px;border-bottom:1px solid #ffffff18}
  #ic-grid{grid-template-columns:repeat(8,minmax(0,1fr));gap:8px}
  .ic-tile{min-width:0;aspect-ratio:1.12;background:linear-gradient(145deg,#e1e8e5,#aebcba);border:1px solid #839493;border-radius:2px;box-shadow:inset 0 0 0 2px #ffffff55}
  .ic-tile:before{inset:24% 13% 13%;border-radius:2px}
  .ic-tile span{top:5px;font-size:9px;letter-spacing:.5px}
  .ic-tile small{bottom:4px;font-size:8px}
  .ic-tile.selected{outline:3px solid #e7b76f;box-shadow:0 0 0 4px #e7b76f22}
  .ic-right{grid-template-rows:minmax(150px,.9fr) minmax(170px,1fr) minmax(150px,.9fr);gap:12px;overflow:auto}
  .ic-props{gap:8px}
  .ic-prop{background:#0e1b21;border:1px solid #ffffff12;padding:10px}
  .ic-prop small{font:9px 'IBM Plex Mono',monospace;letter-spacing:.5px}
  .ic-prop b{font-size:12px}
  .ic-note{font-size:11px}
  #ic-tanks{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .ic-tank{min-height:66px;padding:10px;background:#102027;border-color:#53666d;font-size:11px}
  .ic-tank:before{font-size:18px}
  .ic-tank small{font-size:9px}
  .ic-actions{gap:9px}
  .ic-actions button{min-height:42px;padding:11px 14px;font:600 10px 'IBM Plex Mono',monospace}
  .ic-pump{font-size:11px}
  .ic-progress{height:7px}
  .ic-message{font-size:11px;line-height:1.5}
  .ic-foot{padding:11px 24px}
  @media(max-width:900px){
    #ibc-console{inset:0;max-height:100dvh;border:0;overflow-y:auto;overscroll-behavior:contain;padding-bottom:env(safe-area-inset-bottom)}
    .ic-head{position:sticky;top:0;z-index:5;padding:9px 10px;gap:8px}
    .ic-kicker{font-size:8px;letter-spacing:.7px}
    .ic-head h2{font-size:13px;line-height:1.2}
    .ic-head button{padding:8px 9px;font-size:10px}
    .ic-hud{position:sticky;top:57px;z-index:4;gap:7px 12px;padding:7px 10px;font-size:9px}
    .ic-main{display:flex;flex-direction:column;gap:9px;padding:9px;min-height:auto;overflow:visible}
    .ic-right{display:contents}
    .ic-right>.ic-card:first-child{order:-1}
    .ic-card{padding:9px}
    .ic-card h3{font-size:12px;margin-bottom:8px}
    .ic-props{grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
    .ic-prop{padding:7px}
    .ic-prop small{font-size:9px}
    .ic-prop b{font-size:11px;overflow-wrap:anywhere}
    #ic-grid{gap:3px}
    .ic-tile span{font-size:7px}
    .ic-tile small{font-size:6px}
    #ic-tanks{grid-template-columns:repeat(2,minmax(0,1fr));max-height:none;overflow:visible}
    .ic-tank{min-height:48px;font-size:10px}
    .ic-actions{display:grid;grid-template-columns:1fr;gap:7px}
    .ic-actions button{min-height:42px}
    .ic-foot{display:none}
  }
  @media(max-width:380px){.ic-head{align-items:flex-start}.ic-head>div:last-child{display:grid;grid-template-columns:1fr 1fr}.ic-head button{padding:7px 6px;font-size:9px}.ic-hud{font-size:8px;gap:6px 9px}}
  `;
  document.head.append(style);
  const root = document.createElement('section');
  root.id = 'ibc-console';
  root.innerHTML = `
    <header class="ic-head"><div><div class="ic-kicker">RESIN OPERATOR ACADEMY · ПУЛЬТ УЧЁТА СЫРЬЯ</div><h2>СОРТИРОВКА IBC · УЧЕБНЫЙ ПОСТ</h2></div><div><button id="ic-restart">НОВАЯ ПАРТИЯ</button> <button id="ic-close">ЗАКРЫТЬ ✕</button></div></header>
    <div class="ic-hud"><span>ПЕРЕРАБОТАНО: <b id="ic-done">0 / 200</b></span><span>ОЧКИ: <b id="ic-score">0</b></span><span>СЕРИЯ: <b id="ic-streak">0</b></span><span>ПОПЫТКИ: <b id="ic-lives">♥♥♥</b></span><span>ЛУЧШИЙ: <b id="ic-best">—</b></span></div>
    <div class="ic-main">
      <section class="ic-card"><h3>ПЛОЩАДКА · 64 IBC ИЗ ПАРТИИ 200</h3><div id="ic-grid"></div><div class="ic-message" id="ic-message">Выбери контейнер на схеме.</div></section>
      <div class="ic-right">
        <section class="ic-card"><h3 id="ic-current">АНАЛИЗАТОР · IBC НЕ ВЫБРАН</h3><div class="ic-props" id="ic-props"><div class="ic-prop"><small>СТАТУС</small><b>Ожидание выбора IBC</b></div></div><div class="ic-note" id="ic-note">Запах не используется для идентификации. Сверяй доступные физико-химические показатели и учитывай условия измерения.</div></section>
        <section class="ic-card"><h3>ПРИЁМНЫЕ ЁМКОСТИ · ВЫБЕРИ ПОЛУЧАТЕЛЬ</h3><div id="ic-tanks"></div><button class="ic-tank ic-quarantine" id="ic-quarantine" style="width:100%;margin-top:7px">КАРАНТИН · НЕИДЕНТИФИЦИРОВАННОЕ СЫРЬЁ</button></section>
        <section class="ic-card"><h3>НАСОСНАЯ СТАНЦИЯ · УЧЕБНАЯ ПЕРЕКАЧКА</h3><div class="ic-pump"><span class="ic-impeller" id="ic-impeller">✥</span><span id="ic-pump-state">Насос остановлен · шланг не подключён</span></div><div class="ic-progress"><i id="ic-transfer-progress"></i></div><div class="ic-actions"><button class="secondary" id="ic-hose-ibc" disabled>1 · ПОДКЛЮЧИТЬ К IBC</button><button class="secondary" id="ic-hose-tank" disabled>2 · ПОДКЛЮЧИТЬ К ЁМКОСТИ</button><button id="ic-start-pump" disabled>3 · ПУСК НАСОСА</button></div></section>
      </div>
    </div><footer class="ic-foot">УЧЕБНАЯ МОДЕЛЬ · ДАННЫЕ СВОЙСТВ СПРАВОЧНЫЕ · НЕ ИСПОЛЬЗОВАТЬ ДЛЯ УПРАВЛЕНИЯ РЕАЛЬНЫМ ОБОРУДОВАНИЕМ</footer>`;
  document.querySelector('#app').append(root);

  const $ = id => root.querySelector('#' + id);
  const palette = ['#d7c7a6','#a8c9d4','#c7c3a9','#c9d4d7','#d6c6a9','#b8cbd0','#d3c4a4','#c7d2c9','#b8c9d2','#d7d1bb','#d3c7b1','#c4cbd0','#d6c9b4','#b9d2c8','#d9c99f','#c4d2e0'];
  let queue = [], grid = [], selectedIndex = -1, selectedTank = null;
  const tankLevels = new Map(rawMaterials.map(item => [item.id, 0]));
  let completed = 0, score = 0, streak = 0, lives = 3, best = 0, transfer = null;
  let hoseIbc = false, hoseTank = false, open = false, timer = null;
  $('ic-best').textContent = best || '—';

  function fmt(p) {
    if (!p) return 'Нет подтверждённых данных';
    if (p.value !== undefined) return (p.comparator === 'меньше' ? '< ' : '') + p.value + (p.unit ? ' ' + p.unit : '') + (p.condition ? ' · ' + p.condition : '');
    if (p.min !== undefined && p.max !== undefined) return p.min + '–' + p.max + (p.unit ? ' ' + p.unit : '') + (p.condition ? ' · ' + p.condition : '');
    return 'Нет подтверждённых данных';
  }
  function newBatch() {
    const all = Array.from({length:200}, (_,i)=>({id:'IBC-'+String(i+1).padStart(3,'0'),materialId:rawMaterials[i%rawMaterials.length].id}));
    for(let i=all.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[all[i],all[j]]=[all[j],all[i]];}
    queue = all;
    grid = queue.splice(0,64);
    selectedIndex = -1; selectedTank = null; completed = 0; score = 0; streak = 0; lives = 3; resetConnections();
    renderHud(); renderGrid(); renderTanks();
  }
  function resetConnections() {
    hoseIbc = false; hoseTank = false; transfer = null;
    $('ic-impeller').classList.remove('running');
    $('ic-transfer-progress').style.width = '0%';
    $('ic-pump-state').textContent = 'Насос остановлен · шланг не подключён';
    $('ic-hose-ibc').disabled = selectedIndex < 0;
    $('ic-hose-tank').disabled = true;
    $('ic-start-pump').disabled = true;
  }
  function renderHud() {
    $('ic-done').textContent = completed + ' / 200';
    $('ic-score').textContent = score;
    $('ic-streak').textContent = streak;
    $('ic-lives').textContent = lives > 0 ? '♥'.repeat(lives) : '✕✕✕';
    $('ic-best').textContent = best || '—';
  }
  function renderGrid() {
    const el = $('ic-grid'); el.replaceChildren();
    grid.forEach((ibc,i)=>{
      const b=document.createElement('button'); b.className='ic-tile'+(i===selectedIndex?' selected':''); b.style.setProperty('--liquid',palette[rawMaterials.findIndex(m=>m.id===ibc.materialId)]||'#c9d2d2');
      b.innerHTML='<span>IBC</span><small>'+ibc.id.slice(-3)+'</small>';
      b.setAttribute('aria-label',ibc.id); b.addEventListener('click',()=>selectIbc(i)); el.append(b);
    });
  }
  function renderTanks() {
    const el=$('ic-tanks');el.replaceChildren();
    rawMaterials.forEach(item=>{
      const b=document.createElement('button');b.className='ic-tank'+(selectedTank===item.id?' selected':'');b.textContent=item.name;
      b.addEventListener('click',()=>selectTank(item.id));
      const level=document.createElement('small');level.textContent='Заполнение '+Math.round((tankLevels.get(item.id)||0)*100)+'%';b.append(level);el.append(b);
    });
    $('ic-quarantine').classList.toggle('selected',selectedTank==='quarantine');
  }
  function selectIbc(i) {
    if (transfer !== null || lives <= 0 || completed >= 200) return;
    selectedIndex=i; selectedTank=null; resetConnections();
    const ibc=grid[i], item=rawMaterialById[ibc.materialId];
    $('ic-current').textContent='АНАЛИЗАТОР · '+ibc.id;
    const rows=[['pH',fmt(item.properties.ph)],['Плотность',fmt(item.properties.density)],['Вязкость',fmt(item.properties.viscosity)],['Цвет',item.properties.color||'Нет подтверждённых данных'],['Запах','Не использовать для идентификации']];
    const el=$('ic-props');el.replaceChildren();
    rows.forEach(([label,value])=>{const d=document.createElement('div');d.className='ic-prop';const s=document.createElement('small');s.textContent=label.toUpperCase();const b=document.createElement('b');b.textContent=value;d.append(s,b);el.append(d)});
    $('ic-note').textContent=item.status==='needs-product-identity'?'Недостаточно данных для надёжной идентификации. Правильное решение — карантин.':(rawMaterialSourceStatus[item.status]||'Справочные данные')+'. '+(item.notes||'Сверь марку и условия измерения. ')+' Запах не использовать.';
    $('ic-message').textContent='Выбран '+ibc.id+'. Определи сырьё и выбери приёмную ёмкость.';
    renderGrid();renderTanks();
  }
  function selectTank(id) {
    if(selectedIndex<0||transfer !== null||lives<=0||completed>=200)return;
    selectedTank=id;hoseIbc=false;hoseTank=false;
    $('ic-hose-ibc').disabled=false;$('ic-hose-tank').disabled=true;$('ic-start-pump').disabled=true;
    $('ic-pump-state').textContent='Получатель выбран · подключи шланг к IBC';
    renderTanks();
  }
  function connectIbc() {
    if(selectedIndex<0||!selectedTank||transfer !== null||lives<=0||completed>=200)return;
    hoseIbc=true;$('ic-hose-ibc').disabled=true;$('ic-hose-tank').disabled=false;
    $('ic-pump-state').textContent='Шланг подключён к '+grid[selectedIndex].id+' · подключи второй конец';
    $('ic-message').textContent='Первое соединение готово. Подключи шланг к выбранной ёмкости.';
  }
  function connectTank() {
    if(!hoseIbc||!selectedTank||transfer !== null||lives<=0||completed>=200)return;
    hoseTank=true;$('ic-hose-tank').disabled=true;$('ic-start-pump').disabled=false;
    $('ic-pump-state').textContent='Шланг соединён с обеих сторон · насос готов';
    $('ic-message').textContent='Соединение собрано. Можно запускать учебную перекачку.';
  }
  function finish() {
    const ibc=grid[selectedIndex], item=rawMaterialById[ibc.materialId];
    const correct=item.status==='needs-product-identity'?selectedTank==='quarantine':selectedTank===item.id;
    if(correct){
      if(selectedTank!=='quarantine')tankLevels.set(selectedTank,Math.min(1,(tankLevels.get(selectedTank)||0)+.08));
      completed++;streak++;score+=10+Math.min(streak,10);
      $('ic-message').textContent='✓ Верно. '+ibc.id+' отправлен в '+(selectedTank==='quarantine'?'карантин':item.name)+'.';
      grid.splice(selectedIndex,1);
      const next=queue.shift();if(next)grid.push(next);
      if(score>best){best=score;window.dispatchEvent(new Event('roa-progress-change'))}
    }else{
      lives--;streak=0;
      $('ic-message').textContent='✕ Ошибка сортировки. Перепроверь доступные характеристики и марку продукта.';
      if(lives<=0){$('ic-message').textContent+=' Смена завершена: закончились попытки.';}
    }
    selectedIndex=-1;selectedTank=null;resetConnections();renderHud();renderGrid();renderTanks();
    if(completed>=200){$('ic-message').textContent='🏆 Все 200 IBC обработаны. Итоговый счёт: '+score+'.';$('ic-start-pump').disabled=true;}
    if(lives<=0){$('ic-hose-ibc').disabled=true;$('ic-hose-tank').disabled=true;$('ic-start-pump').disabled=true;}
  }
  function startPump() {
    if(!hoseTank||transfer !== null||lives<=0||completed>=200)return;
    const ibc=grid[selectedIndex], item=rawMaterialById[ibc.materialId];
    const correct=item.status==='needs-product-identity'?selectedTank==='quarantine':selectedTank===item.id;
    if(!correct){finish();return;}
    transfer=0;$('ic-impeller').classList.add('running');$('ic-pump-state').textContent='Насос работает · условная перекачка';$('ic-start-pump').disabled=true;
    const started=performance.now();
    timer=setInterval(()=>{
      transfer=Math.min(1,(performance.now()-started)/2600);
      $('ic-transfer-progress').style.width=(transfer*100)+'%';
      if(transfer>=1){clearInterval(timer);timer=null;$('ic-impeller').classList.remove('running');$('ic-pump-state').textContent='Перекачка завершена · насос остановлен';transfer=null;finish();}
    },50);
  }
  $('ic-hose-ibc').addEventListener('click',connectIbc);
  $('ic-hose-tank').addEventListener('click',connectTank);
  $('ic-start-pump').addEventListener('click',startPump);
  $('ic-quarantine').addEventListener('click',()=>selectTank('quarantine'));
  $('ic-close').addEventListener('click',close);
  $('ic-restart').addEventListener('click',()=>newBatch());
  function openConsole(){if(!open){if(!grid.length&&completed<200&&lives>0)newBatch();open=true;root.classList.add('open');}}
  function close(){open=false;root.classList.remove('open');if(timer){clearInterval(timer);timer=null;resetConnections();}}
  function isOpen(){return open;}
  newBatch();
  function setBestScore(value){best=Math.max(0,Number(value)||0);renderHud();}
  function getBestScore(){return best;}
  return {open:openConsole,close,isOpen,setBestScore,getBestScore};
}
