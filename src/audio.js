export function createAudioSystem(){
 const defaults={master:.72,music:.38,effects:.72,voices:.9,muted:false};
 let settings={...defaults};try{settings={...settings,...JSON.parse(localStorage.getItem('roa-audio-settings')||'{}')}}catch{}
 let ctx=null,master=null,musicBus=null,effectsBus=null,voiceBus=null,plantNodes=[],menuNodes=[];
 let noiseBuffer=null,voices=[],voiceReady=false,lastSpeech=0,activeHum=null,humStarting=null;
 const AudioCtx=window.AudioContext||window.webkitAudioContext;
 const clamp=v=>Math.max(0,Math.min(1,Number(v)||0));
 function save(){try{localStorage.setItem('roa-audio-settings',JSON.stringify(settings))}catch{}applyVolumes()}
 function applyVolumes(){if(!ctx)return;master.gain.setTargetAtTime(settings.muted?0:settings.master,ctx.currentTime,.04);musicBus.gain.setTargetAtTime(settings.music,ctx.currentTime,.06);effectsBus.gain.setTargetAtTime(settings.effects,ctx.currentTime,.04);voiceBus.gain.setTargetAtTime(settings.voices,ctx.currentTime,.04)}
 function init(){
  if(ctx||!AudioCtx)return;
  ctx=new AudioCtx();master=ctx.createGain();musicBus=ctx.createGain();effectsBus=ctx.createGain();voiceBus=ctx.createGain();
  musicBus.connect(master);effectsBus.connect(master);voiceBus.connect(master);master.connect(ctx.destination);
  noiseBuffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const data=noiseBuffer.getChannelData(0);let last=0;for(let i=0;i<data.length;i++){last=(last*.96)+(Math.random()*.08-.04);data[i]=last*3}
  applyVolumes();
 }
 async function unlock(){init();if(ctx&&ctx.state!=='running'){try{await ctx.resume()}catch(e){console.warn('Audio unlock failed',e)}}}
 function noise(bus,frequency=700,q=.7,gain=.1,duration=1,loop=false){
  if(!ctx)return null;const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain();src.buffer=noiseBuffer;src.loop=loop;filter.type='lowpass';filter.frequency.value=frequency;filter.Q.value=q;amp.gain.value=gain;src.connect(filter);filter.connect(amp);amp.connect(bus);src.start();if(!loop)src.stop(ctx.currentTime+duration);return {src,amp}
 }
 function stopGroup(group){for(const n of group){try{n.stop?n.stop():n.disconnect?.()}catch{}}group.length=0}
 function tone(freq,duration,volume,type='sine',bus=effectsBus,endFreq=null){if(!ctx)return;const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,ctx.currentTime);if(endFreq)o.frequency.exponentialRampToValueAtTime(endFreq,ctx.currentTime+duration);g.gain.setValueAtTime(Math.max(.0001,volume),ctx.currentTime);g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+duration);o.connect(g);g.connect(bus);o.start();o.stop(ctx.currentTime+duration+.01)}
 function ui(){if(!ctx||ctx.state!=='running')return;tone(740,.055,.07,'triangle');tone(980,.045,.035,'sine')}
 function footstep(running=false){if(!ctx||ctx.state!=='running')return;const t=ctx.currentTime;const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=noiseBuffer;filter.type='lowpass';filter.frequency.value=running?420:300;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(running?.22:.16,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.16);src.connect(filter);filter.connect(g);g.connect(effectsBus);src.start(t);src.stop(t+.17);tone(running?92:72,.1,running?.12:.09,'sine',effectsBus,35)}
 function startHum(kind){
  const group=kind==='menu'?menuNodes:plantNodes;
  if(activeHum===kind&&(group.length>0||humStarting===kind))return;
  activeHum=kind;humStarting=kind;
  unlock().then(()=>{
   if(activeHum!==kind){if(humStarting===kind)humStarting=null;return}
   if(!ctx||ctx.state!=='running'){if(humStarting===kind)humStarting=null;return}
   if(group.length>0){humStarting=null;return}
   stopGroup(kind==='menu'?plantNodes:menuNodes);
   humStarting=null;
   if(kind==='menu'){
    // Original chill electronic menu theme: warm pads, soft kick, rim/snare and muted plucks.
    const bpm=92,beat=60/bpm,bars=8,duration=bars*4*beat,sr=ctx.sampleRate;
    const buffer=ctx.createBuffer(2,Math.ceil(duration*sr),sr);
    const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
    const chords=[[130.81,164.81,196,246.94],[110,130.81,164.81,196],[87.31,110,130.81,164.81],[98,123.47,146.83,196]];
    const melody=[523.25,587.33,659.25,783.99,659.25,587.33,523.25,493.88,440,523.25,587.33,659.25,587.33,523.25,493.88,440];
    function addNote(freq,start,len,vol,wave='sine',pan=0){
     const from=Math.max(0,Math.floor(start*sr)),to=Math.min(left.length,Math.floor((start+len)*sr));
     for(let i=from;i<to;i++){const t=(i-from)/sr,progress=t/len,env=Math.min(1,t/.035)*Math.min(1,(len-t)/.12)*Math.exp(-progress*1.1);let sample;
      if(wave==='pluck')sample=(Math.sin(2*Math.PI*freq*t)+.22*Math.sin(4*Math.PI*freq*t))*Math.exp(-t*5);
      else sample=Math.sin(2*Math.PI*freq*t)+.18*Math.sin(2*Math.PI*freq*2*t);
      const v=sample*vol*env;left[i]+=v*(pan<0?1:1-pan*.45);right[i]+=v*(pan>0?1:1+pan*.45);
     }
    }
    for(let bar=0;bar<bars;bar++){
     const chord=chords[bar%4],start=bar*4*beat;
     for(const note of chord)addNote(note,start,4*beat,.035,'pad',(note%2?-.18:.18));
     for(let step=0;step<8;step++){const note=melody[(bar*2+step)%melody.length];addNote(note,start+step*.5*beat,.34,.052,'pluck',step%2?-.28:.28)}
     for(let b=0;b<4;b++){
      const t=start+b*beat;
      if(b===0||b===2){for(let i=0;i<Math.floor(.16*sr);i++){const idx=Math.floor(t*sr)+i;if(idx<left.length){const x=i/sr,v=Math.sin(2*Math.PI*(90-45*x/.16)*x)*Math.exp(-x*24)*.22;left[idx]+=v;right[idx]+=v}}}
      if(b===1||b===3){for(let i=0;i<Math.floor(.09*sr);i++){const idx=Math.floor(t*sr)+i;if(idx<left.length){const v=(Math.random()*2-1)*Math.exp(-i/sr*34)*.035;left[idx]+=v;right[idx]+=v}}}
     }
     for(let h=0;h<8;h++){const t=start+h*.5*beat;for(let i=0;i<Math.floor(.025*sr);i++){const idx=Math.floor(t*sr)+i;if(idx<left.length){const v=(Math.random()*2-1)*Math.exp(-i/sr*115)*.012;left[idx]+=v;right[idx]+=v}}}
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;source.loop=true;gain.gain.value=.72;source.connect(gain);gain.connect(musicBus);source.start();group.push(source,gain);
   }
   else{const motor=ctx.createOscillator(),motorGain=ctx.createGain(),harm=ctx.createOscillator(),harmGain=ctx.createGain();motor.type='sawtooth';motor.frequency.value=49.8;motorGain.gain.value=.012;harm.type='sine';harm.frequency.value=99.6;harmGain.gain.value=.009;const fan=noise(musicBus,480,.3,.045,0,true);motor.connect(motorGain);motorGain.connect(musicBus);harm.connect(harmGain);harmGain.connect(musicBus);motor.start();harm.start();group.push(motor,motorGain,harm,harmGain,fan.src,fan.amp)}
  })
 }
 function stopHum(){activeHum=null;stopGroup(menuNodes);stopGroup(plantNodes)}
 function loadVoices(){if(!('speechSynthesis'in window))return;voices=window.speechSynthesis.getVoices();voiceReady=voices.length>0}
 if('speechSynthesis'in window){loadVoices();window.speechSynthesis.addEventListener?.('voiceschanged',loadVoices)}
 function speak(name,line){
  if(!('speechSynthesis'in window)||!('SpeechSynthesisUtterance'in window))return false;
  const now=Date.now();if(now-lastSpeech<4200)return false;lastSpeech=now;
  try{
   const u=new SpeechSynthesisUtterance(line);
   const isLera=name.includes('Лера'),isKolya=name.includes('Коля');
   u.lang='ru-RU';
   // Three distinct delivery profiles; the exact timbre still depends on Russian voices installed in Windows/browser.
   u.rate=isLera?1.01:isKolya?1.19:.86;
   u.pitch=isLera?1.48:isKolya?1.27:.68;
   u.volume=settings.muted?0:settings.voices;
   if(!voiceReady)loadVoices();
   const ru=voices.filter(v=>(v.lang||'').toLowerCase().startsWith('ru'));
   const female=ru.filter(v=>/female|жен|milena|alena|irina|оксана|дарья|светлана/i.test(v.name));
   const male=ru.filter(v=>/male|муж|dmitry|yuri|pavel|александр|иван|максим/i.test(v.name));
   let chosen=null;
   if(isLera)chosen=female[0]||ru.find(v=>/female|жен/i.test(v.name))||ru[0];
   else if(isKolya)chosen=male[0]||ru[0];
   else chosen=male[1]||ru.find(v=>v!==male[0])||male[0]||ru[0];
   if(chosen)u.voice=chosen;
   // Punctuation gives the browser natural pauses and sharper comic emphasis.
   u.text=String(line).replace(/!+/g,'!').replace(/\?+/g,'?').replace(/…/g,'...');
   window.speechSynthesis.cancel();
   window.speechSynthesis.speak(u);
   return true;
  }catch(e){console.warn('Speech unavailable',e);return false}
 }
 function stopSpeech(){if('speechSynthesis'in window)window.speechSynthesis.cancel()}
 function mountControls(){
  if(document.querySelector('#sound-settings'))return;
  const btn=document.createElement('button');btn.id='sound-settings';btn.className='quality';btn.type='button';btn.textContent='ЗВУК ⚙';btn.setAttribute('aria-label','Настройки звука');
  const panel=document.createElement('section');panel.id='sound-panel';panel.innerHTML='<b>НАСТРОЙКИ ЗВУКА</b><label>Общая громкость <input data-audio="master" type="range" min="0" max="1" step="0.01"></label><label>Фон цеха и меню <input data-audio="music" type="range" min="0" max="1" step="0.01"></label><label>Шаги и эффекты <input data-audio="effects" type="range" min="0" max="1" step="0.01"></label><label>Голоса сотрудников <input data-audio="voices" type="range" min="0" max="1" step="0.01"></label><button id="audio-mute" type="button">ОТКЛЮЧИТЬ ЗВУК</button><small id="audio-note">Звук включится после первого нажатия в игре.</small>';
  document.body.append(panel);const style=document.createElement('style');style.textContent='#sound-settings{width:100%;margin-top:9px;padding:12px;border:1px solid #637177;background:#1b2b32;color:#e8c28c;font-weight:700;cursor:pointer}#sound-panel{display:none;position:static;width:100%;margin-top:10px;padding:15px;background:#0d171c;border:1px solid #52636a;color:#edf2f2;box-shadow:none;font:12px Arial}#sound-panel.open{display:block}#sound-panel>b{display:block;color:#e0b875;letter-spacing:1.5px;margin-bottom:14px}#sound-panel label{display:block;margin:12px 0;color:#d9e0df}#sound-panel input{display:block;width:100%;margin-top:7px;accent-color:#d5a35e}#sound-panel button{width:100%;padding:10px;margin-top:8px;background:#293b43;border:1px solid #bd9054;color:#fff;cursor:pointer}#sound-panel small{display:block;color:#9eafb1;line-height:1.4;margin-top:10px}';document.head.append(style);
  for(const input of panel.querySelectorAll('input[data-audio]')){const key=input.dataset.audio;input.value=settings[key];input.addEventListener('input',()=>{settings[key]=clamp(input.value);save()})}
  panel.querySelector('#audio-mute').addEventListener('click',()=>{settings.muted=!settings.muted;panel.querySelector('#audio-mute').textContent=settings.muted?'ВКЛЮЧИТЬ ЗВУК':'ОТКЛЮЧИТЬ ЗВУК';save()});
  btn.textContent='НАСТРОЙКИ ЗВУКА ⚙';
  btn.addEventListener('click',()=>{panel.classList.toggle('open');unlock()});document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target)&&e.target!==btn)panel.classList.remove('open')});
  return {button:btn,panel};
 }
 document.addEventListener('pointerdown',()=>{unlock().then(()=>ui())},{capture:true});
 document.addEventListener('keydown',()=>{unlock()},{once:true});
 const controls=mountControls();
 function moveControlsToPause(target){if(!controls)return;const destination=target||document.querySelector('#pause-sound-content')||document.querySelector('#pause-card');if(!destination)return;controls.button.style.display='none';controls.panel.classList.add('open');controls.panel.style.display='block';destination.append(controls.panel)}
 return {unlock,ui,footstep,startHum,stopHum,speak,stopSpeech,moveControlsToPause};
}
