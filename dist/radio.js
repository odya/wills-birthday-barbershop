(()=>{"use strict";
const tracks=window.CADENCE_TRACKS||[], names=['First Chair','Side Part Society','After Hours','Fresh Fade','The Hot Towel','Scissor Talk','Velvet Cape','Good Hair Day','Thirty & Thriving','Last Appointment'];
const $=s=>document.querySelector(s);let index=0,playing=false,ac=null,gain=null,source=null,token=0,cache=new Map(),lastSfx=0;function init(){if(!ac){const A=window.AudioContext||window.webkitAudioContext;if(!A)return false;ac=new A();gain=ac.createGain();gain.gain.value=Number($('#volume').value)*.67;gain.connect(ac.destination)}return true}
const hz=n=>440*Math.pow(2,(n-69)/12);
function note(ctx,out,n,t,d,kind,level,pan){let amp=ctx.createGain();let v=Math.max(.001,level*(n.v||85)/100);let end=t+d;const attack=kind==='bass'?.014:kind==='keys'?.008:.003;let rel=kind==='bass'?.11:kind==='keys'?.5:.36;
 amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(v,t+attack);amp.gain.exponentialRampToValueAtTime(v*(kind==='keys'?.4:kind==='lead'?.21:.72),Math.max(t+attack+.002,end));amp.gain.exponentialRampToValueAtTime(.0001,end+rel);
 const p=ctx.createStereoPanner();p.pan.value=pan;amp.connect(p);p.connect(out);let f=hz(n.p);
 const osc=(type,mul,vol,detune=0)=>{let o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=f*mul;o.detune.value=detune;g.gain.value=vol;o.connect(g);g.connect(amp);o.start(t);o.stop(end+rel+.01);return o};
 if(kind==='bass'){osc('sine',1,.85);osc('triangle',1,.23);osc('sine',2,.09)}
 else if(kind==='keys'){osc('sine',1,.73);osc('sine',2,.22,-2);osc('sine',3,.08,3);osc('sine',1.003,.13,2)}
 else{osc('sine',1,.75);osc('sine',2,.16);osc('sine',4.01,.055);osc('sine',1,.09,-4)}
}
function drum(ctx,out,noise,k,t,level){let v=Math.max(.001,level);let g=ctx.createGain();g.connect(out);
 const kick=k.includes('kick'),sn=k.includes('snare')||k.includes('rim'),tom=k.includes('tom');
 if(kick||tom){let o=ctx.createOscillator();o.type='sine';o.frequency.setValueAtTime(tom?145:95,t);o.frequency.exponentialRampToValueAtTime(tom?75:46,t+.125);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+(tom?.25:.23));o.connect(g);o.start(t);o.stop(t+.28)}
 else{let n=ctx.createBufferSource(),f=ctx.createBiquadFilter();n.buffer=noise;f.type=sn?'bandpass':'highpass';f.frequency.value=sn?1800:7300;f.Q.value=sn?.8:.4;n.connect(f);f.connect(g);let len=sn?.14:(k.includes('ohh')?.28:.065);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+len);n.start(t);n.stop(t+len+.01);if(sn){let o=ctx.createOscillator(),oG=ctx.createGain();o.frequency.setValueAtTime(175,t);o.frequency.exponentialRampToValueAtTime(105,t+.08);oG.gain.value=.18;o.connect(oG);oG.connect(g);o.start(t);o.stop(t+.13)}}
}
async function render(i){if(cache.has(i))return cache.get(i);let track=tracks[i],beat=60/track.bpm,len=track.num*track.bars*beat;let rate=44100,N=Math.round(len*rate),ctx=new OfflineAudioContext(2,N*2+rate,rate),mix=ctx.createGain(),comp=ctx.createDynamicsCompressor();comp.threshold.value=-18;comp.ratio.value=3;comp.attack.value=.012;comp.release.value=.15;mix.gain.value=.83;mix.connect(comp);comp.connect(ctx.destination);
 let noise=ctx.createBuffer(1,rate,rate),ch=noise.getChannelData(0),state=64938;for(let j=0;j<ch.length;j++){state=(state*1664525+1013904223)>>>0;ch[j]=state/2147483648-1}
 function adjust(t){let noteStep=Math.round(t*4);return (t+(noteStep%2===1?(track.swing-.5)*.7:0))*beat}
 for(let repeat=0;repeat<2;repeat++){const start=repeat*N/rate+.003;for(let [lane,p] of Object.entries(track.lanes)){if(p.mute)continue;let kind=lane==='piano'?'keys':lane,level=lane==='piano'?.032:lane==='bass'?.11:.037,pan=lane==='piano'?-.25:lane==='lead'?.23:0;for(let n of p.notes)note(ctx,mix,n,start+adjust(n.t),Math.max(.045,n.d*beat*.97),kind,level*p.vol/.6,pan)}
 for(let h of track.hits){let type=h.k;let v=(h.v/100)*(type.includes('kick')?.19:type.includes('snare')?.085:type.includes('tom')?.09:.036);drum(ctx,mix,noise,type,Math.max(.002,start+adjust(h.t)+(h.o||0)),v)}
 }
 let full=await ctx.startRendering();let buf=ac.createBuffer(2,N,rate);for(let ch=0;ch<2;ch++)buf.copyToChannel(full.getChannelData(ch).subarray(N,2*N),ch);cache.set(i,buf);return buf}
function status(){let track=tracks[index];$('#trackname').textContent=names[index]||'Barbershop Groove';$('#trackcount').textContent=String(index+1).padStart(2,'0')+' / '+tracks.length;$('#play').textContent=playing?'❚❚':'▶';$('#play').setAttribute('aria-label',playing?'Pause music':'Play music');$('#play').title=playing?'Pause music':'Play music';$('#jukebox').classList.toggle('playing',playing)}
function stop(){token++;if(source){try{source.stop()}catch{}source.disconnect();source=null}playing=false;status()}
async function start(){if(!tracks.length||!init())return;let ticket=++token;playing=true;status();await ac.resume();try{let b=await render(index);if(ticket!==token||!playing)return;if(source){try{source.stop()}catch{}source.disconnect()}source=ac.createBufferSource();source.buffer=b;source.loop=true;source.connect(gain);source.start()}catch(e){console.warn('Radio could not play',e);if(ticket===token)stop()}}
function navigate(n){let was=playing;stop();index=(index+n+tracks.length)%tracks.length;status();if(was)start()}
$('#play').onclick=()=>playing?stop():start();$('#prev').onclick=()=>navigate(-1);$('#next').onclick=()=>navigate(1);$('#volume').oninput=e=>{if(gain)gain.gain.setTargetAtTime(+e.target.value*.67,ac.currentTime,.05)};
window.barberSfx=function(tool){if(!init()||ac.state!=='running'||performance.now()-lastSfx<80)return;lastSfx=performance.now();if(tool==='dye'||tool==='comb')return;let now=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.type=tool==='clippers'?'sawtooth':'triangle';o.frequency.setValueAtTime(tool==='clippers'?110:850,now);o.frequency.exponentialRampToValueAtTime(tool==='clippers'?80:340,now+.045);g.gain.setValueAtTime(.018,now);g.gain.exponentialRampToValueAtTime(.0001,now+.065);o.connect(g);g.connect(ac.destination);o.start();o.stop(now+.075)};
// Original short synthetic Foley. No additional music or samples.
let lastArenaSound=-1,arenaNoise=null,arenaBus=null;
window.unlockArenaAudio=()=>{try{if(init()&&ac.state==='suspended')ac.resume().catch(()=>{})}catch{}};
window.arenaSfx=e=>{
 if(!init()||ac.state!=='running')return;
 const type=String(e?.type||'').toLowerCase(),kind=String(e?.kind||'');
 if(!['attack','hit','block','dash','fight','round','match','whiff'].includes(type))return;
 if(type==='round'&&e.phase!=='roundEnd')return;
 const now=ac.currentTime,v=Math.max(0,Math.min(1,Number($('#volume').value)||0));
 if(v<=0)return;if((type==='attack'||type==='whiff')&&now-lastArenaSound<.048)return;lastArenaSound=now;
 const slap=/slap|backhand/i.test(kind)||(e.attacker==='player'&&/punch|uppercut/i.test(kind)),kick=/kick/i.test(kind);
 const low=(e.level||e.hitLevel||e.guardLevel)==='low'||/low/i.test(kind);
 const counter=!!(e.counter||e.counterHit||e.punish||e.punishHit);
 try{
  if(!arenaNoise){
   arenaNoise=ac.createBuffer(1,Math.ceil(ac.sampleRate*.65),ac.sampleRate);
   const a=arenaNoise.getChannelData(0);let seed=88087;
   for(let i=0;i<a.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;a[i]=seed/2147483648-1}
  }
  if(!arenaBus){
   arenaBus=ac.createGain();arenaBus.gain.value=.83;
   if(ac.createDynamicsCompressor){
    const comp=ac.createDynamicsCompressor();comp.threshold.value=-13;comp.knee.value=18;comp.ratio.value=4;
    comp.attack.value=.002;comp.release.value=.095;arenaBus.connect(comp);comp.connect(ac.destination);
   }else arenaBus.connect(ac.destination);
  }
  const out=ac.createGain();out.gain.value=v;let pan=null;
  if(ac.createStereoPanner){pan=ac.createStereoPanner();
   pan.pan.value=e.attacker==='player'?-.13:e.attacker==='enemy'?.13:0;
   out.connect(pan);pan.connect(arenaBus);
   // The per-event node becomes collectable when its input sources stop.
  }else out.connect(arenaBus);
  const noise=(t,len,freq,level,Q=.72,end=freq,mode='bandpass',rise=.002)=>{
   const n=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter();n.buffer=arenaNoise;
   f.type=mode;f.Q.value=Q;
   f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(Math.max(40,end),t+len);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0001,level),t+Math.min(len*.35,rise));
   g.gain.exponentialRampToValueAtTime(.0001,t+len);
   n.connect(f);f.connect(g);g.connect(out);n.start(t,Math.random()*.20);n.stop(t+len+.005);
  };
  const pop=(t,len,f1,f2,level,wave='sine')=>{
   const osc=ac.createOscillator(),g=ac.createGain();osc.type=wave;
   osc.frequency.setValueAtTime(f1,t);osc.frequency.exponentialRampToValueAtTime(f2,t+len*.87);
   g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0001,level),t+.003);
   g.gain.exponentialRampToValueAtTime(.0001,t+len);osc.connect(g);g.connect(out);osc.start(t);osc.stop(t+len+.005);
  };
  if(type==='hit'){
   const combo=Math.min(5,Math.max(1,Number(e.combo)||1)),power=Math.max(.78,Math.min(1.35,(Number(e.damage)||12)/15+.18));
   const heavy=kick||kind==='grapple'||kind==='focus';
   if(slap){
    // Dry, broad hand-crack, immediately followed by a short airy body
    // resonance. Backhand and rising palm sound recognizably different.
    const top=/backhand/i.test(kind)?3450:/rising|uppercut/i.test(kind)?2950:/left/i.test(kind)?2850:3250;
    const snap=low?top*.86:top;
    noise(now,.073,snap,.24*power,.62,snap*.65,'bandpass',.0014);
    noise(now+.002,.047,7100,.074*power,.52,4300,'highpass');
    noise(now+.008,.103,880,.105*power,.81,570);
    pop(now+.004,.085,low?125:205,low?57:91,.085*power,'sine');
    if(combo>=2)noise(now+.013,.058,1900+combo*200,.035+combo*.008,1.05,1150);
   }else if(kick){
    pop(now,.15,low?122:160,47,.17*power);
    noise(now,.137,low?780:1150,.14*power,.6,430);
    noise(now+.017,.06,2900,.048,.8,1800);
   }else if(kind==='focus'){
    pop(now,.21,168,35,.20*power);noise(now,.14,3700,.115,.7,880);noise(now+.04,.17,820,.095,.95,410);
   }else if(kind==='grapple'){
    pop(now,.18,110,40,.17*power);noise(now,.19,540,.13,.64,240);noise(now+.039,.08,2100,.052,.85,820);
   }else{
    pop(now,.105,182,68,.10*power);noise(now,.095,1340,.15*power,.66,750);
   }
   if(counter){noise(now+.009,.12,4900,.10,.59,2200);pop(now+.012,.12,390,120,.064,'triangle')}
   if(heavy&&combo>=2)noise(now+.04,.10,2200,.049,.8,630);
  }else if(type==='block'){
   // Low guard is a soft, close thud. High guard has a tight forearm tap.
   pop(now,.085,low?170:410,low?90:197,low?.068:.058,low?'sine':'triangle');
   noise(now,low?.095:.068,low?990:2850,low?.09:.108,.9,low?450:1750);
  }else if(type==='attack'){
   if(kind==='focus'){noise(now,.25,2200,.072,1.55,760,'bandpass',.065);pop(now,.18,140,57,.027)}
   else if(kind==='grapple')noise(now,.14,520,.055,.86,370,'bandpass',.035);
   else if(kick)noise(now,.15,850,.078,.59,360,'bandpass',.045);
   else noise(now,.092,/backhand/i.test(kind)?1740:2450,.056,.7,980,'bandpass',.013);
  }else if(type==='dash'||type==='whiff'){
   noise(now,type==='dash'?.13:.09,1200,type==='dash'?.046:.034,.64,560,'bandpass',.018);
  }else if(type==='fight'){
   noise(now,.10,2400,.057,.65,1100);pop(now,.12,160,65,.075);
  }else{
   // A restrained low-frequency finishing boom, not a musical cue.
   pop(now,.31,96,36,.15);noise(now,.24,490,.066,.68,170);
  }
  // Disconnect the event bus after its short Foley tails; avoids accumulating
  // audio graph inputs over a long session.
  if(typeof setTimeout==='function')setTimeout(()=>{try{out.disconnect();pan?.disconnect()}catch{}},680);
 }catch{}
};
status();})();
