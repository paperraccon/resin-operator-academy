export function createAudioSystem(){
 const defaults={master:.72,music:.38,effects:.72,voices:.9,muted:false};
 let settings={...defaults};try{settings={...settings,...JSON.parse(localStorage.getItem('roa-audio-settings')||'{}')}}catch{}
 let ctx=null,master=null,musicBus=null,effectsBus=null,voiceBus=null,plantNodes=[],menuNodes=[];
 let noiseBuffer=null,voices=[],voiceReady=false,lastSpeech=0,activeHum=null;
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
  activeHum=kind;unlock().then(()=>{if(activeHum!==kind||!ctx||ctx.state!=='running')return;stopGroup(kind==='menu'?menuNodes:plantNodes);const group=kind==='menu'?menuNodes:plantNodes;
   if(kind==='menu'){const o=ctx.createOscillator(),g=ctx.createGain(),filter=ctx.createBiquadFilter();o.type='sine';o.frequency.value=82;filter.type='lowpass';filter.frequency.value=160;g.gain.value=.028;o.connect(filter);filter.connect(g);g.connect(musicBus);o.start();group.push(o);group.push(g)}
   else{const motor=ctx.createOscillator(),motorGain=ctx.createGain(),harm=ctx.createOscillator(),harmGain=ctx.createGain();motor.type='sawtooth';motor.frequency.value=49.8;motorGain.gain.value=.012;harm.type='sine';harm.frequency.value=99.6;harmGain.gain.value=.009;const fan=noise(musicBus,480,.3,.045,0,true);motor.connect(motorGain);motorGain.connect(musicBus);harm.connect(harmGain);harmGain.connect(musicBus);motor.start();harm.start();group.push(motor,motorGain,harm,harmGain,fan.src,fan.amp)}
  })
 }
 function stopHum(){activeHum=null;stopGroup(menuNodes);stopGroup(plantNodes)}
 function loadVoices(){if(!('speechSynthesis'in window))return;voices=window.speechSynthesis.getVoices();voiceReady=voices.length>0}
 if('speechSynthesis'in window){loadVoices();window.speechSynthesis.addEventListener?.('voiceschanged',loadVoices)}
 function speak(name,line){
  if(!('speechSynthesis'in window)||!('SpeechSynthesisUtterance'in window))return false;
  const now=Date.now();if(now-lastSpeech<6500)return false;lastSpeech=now;
  try{const u=new SpeechSynthesisUtterance(line);u.lang='ru-RU';u.rate=name.includes('Лера')?1.02:.94;u.pitch=name.includes('Лера')?1.12:.88;u.volume=settings.muted?0:settings.voices;
   if(!voiceReady)loadVoices();const ru=voices.filter(v=>(v.lang||'').toLowerCase().startsWith('ru'));
   const female=name.includes('Лера');const preferred=ru.find(v=>female?/female|жен|milena|alena|irina/i.test(v.name):/male|муж|dmitry|yuri|pavel/i.test(v.name));if(preferred||ru[0])u.voice=preferred||ru[0];
   window.speechSynthesis.cancel();window.speechSynthesis.speak(u);return true
  }catch(e){console.warn('Speech unavailable',e);return false}
 }
 function stopSpeech(){if('speechSynthesis'in window)window.speechSynthesis.cancel()}
 function mountControls(){
  if(document.querySelector('#sound-settings'))return;
  const btn=document.createElement('button');btn.id='sound-settings';btn.className='quality';btn.type='button';btn.textContent='ЗВУК ⚙';btn.setAttribute('aria-label','Настройки звука');
  document.querySelector('.top-actions')?.append(btn);
  const panel=document.createElement('section');panel.id='sound-panel';panel.innerHTML='<b>НАСТРОЙКИ ЗВУКА</b><label>Общая громкость <input data-audio="master" type="range" min="0" max="1" step="0.01"></label><label>Фон цеха и меню <input data-audio="music" type="range" min="0" max="1" step="0.01"></label><label>Шаги и эффекты <input data-audio="effects" type="range" min="0" max="1" step="0.01"></label><label>Голоса сотрудников <input data-audio="voices" type="range" min="0" max="1" step="0.01"></label><button id="audio-mute" type="button">ОТКЛЮЧИТЬ ЗВУК</button><small id="audio-note">Звук включится после первого нажатия в игре.</small>';
  document.body.append(panel);const style=document.createElement('style');style.textContent='#sound-settings{margin-left:7px}#sound-panel{display:none;position:fixed;z-index:12000;right:18px;top:76px;width:min(300px,calc(100vw - 36px));padding:17px;background:#15232a;border:1px solid #bd9054;color:#edf2f2;box-shadow:0 12px 40px #000b;font:12px Arial}#sound-panel.open{display:block}#sound-panel>b{display:block;color:#e0b875;letter-spacing:1.5px;margin-bottom:14px}#sound-panel label{display:block;margin:12px 0;color:#d9e0df}#sound-panel input{display:block;width:100%;margin-top:7px;accent-color:#d5a35e}#sound-panel button{width:100%;padding:10px;margin-top:8px;background:#293b43;border:1px solid #bd9054;color:#fff;cursor:pointer}#sound-panel small{display:block;color:#9eafb1;line-height:1.4;margin-top:10px}';document.head.append(style);
  for(const input of panel.querySelectorAll('input[data-audio]')){const key=input.dataset.audio;input.value=settings[key];input.addEventListener('input',()=>{settings[key]=clamp(input.value);save()})}
  panel.querySelector('#audio-mute').addEventListener('click',()=>{settings.muted=!settings.muted;panel.querySelector('#audio-mute').textContent=settings.muted?'ВКЛЮЧИТЬ ЗВУК':'ОТКЛЮЧИТЬ ЗВУК';save()});
  btn.addEventListener('click',()=>{panel.classList.toggle('open');unlock()});document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target)&&e.target!==btn)panel.classList.remove('open')});
 }
 document.addEventListener('pointerdown',()=>{unlock().then(()=>ui())},{capture:true});
 document.addEventListener('keydown',()=>{unlock()},{once:true});
 mountControls();
 return {unlock,ui,footstep,startHum,stopHum,speak,stopSpeech};
}
