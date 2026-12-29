/* Original one-on-one arena simulation. Fixed-step timing, buffered inputs,
   depth movement, distinct attack windows, hitstop, two-win matches. */
window.createArenaCombat=function({onEvent=()=>{},onResult=()=>{}}={}){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,t)=>a+(b-a)*t;
 const H=1/120, X=4.8,Z=1.65, MIN=.70, ROUND_TIME=60;
 // Startup/active/recovery are seconds. Range, tracking and impact differ per move.
 const moves={
  slapLeft:  {label:'Left open-hand slap',startup:.080,active:.085,recovery:.17,range:1.20,depth:.47,damage:9,stun:.33,block:.135,push:.47,lunge:.16,stop:.055,focus:13,level:'high',side:-1,color:'#f8d28b'},
  slapRight: {label:'Right open-hand slap',startup:.102,active:.084,recovery:.19,range:1.26,depth:.53,damage:11,stun:.35,block:.155,push:.62,lunge:.21,stop:.065,focus:14,level:'high',side:1,color:'#ffcc86'},
  backhand:  {label:'Spinning backhand slap',startup:.130,active:.095,recovery:.24,range:1.36,depth:.63,damage:13,stun:.41,block:.17,push:.83,lunge:.20,stop:.075,focus:17,level:'mid',side:-1,color:'#ffd2a1'},
  risingSlap:{label:'Rising palm slap',startup:.155,active:.10,recovery:.34,range:1.25,depth:.49,damage:16,stun:.60,block:.19,push:1.32,lunge:.17,stop:.083,focus:19,level:'mid',side:1,knockdown:.29,color:'#c3efff'},
  advanceSlap:{label:'Rush palm slap',startup:.145,active:.095,recovery:.29,range:1.53,depth:.42,damage:14,stun:.39,block:.18,push:.88,lunge:.43,stop:.075,focus:16,level:'mid',side:1,color:'#ffe5bc'},
  lowSlap:   {label:'Low open-hand sweep',startup:.155,active:.085,recovery:.29,range:1.16,depth:.58,damage:10,stun:.33,block:.15,push:.34,lunge:.12,stop:.055,focus:12,level:'low',side:-1,color:'#f8d28b'},
  punch:  {label:'Quick jab',startup:.080,active:.085,recovery:.17,range:1.20,depth:.48,damage:9,stun:.27,block:.135,push:.78,lunge:.16,stop:.055,focus:13,level:'high',side:1,color:'#f8d28b'},
  hook:   {label:'Cross hook',startup:.115,active:.085,recovery:.22,range:1.28,depth:.58,damage:11,stun:.32,block:.17,push:.96,lunge:.20,stop:.070,focus:16,level:'high',side:-1,color:'#f8d28b'},
  kick:   {label:'Driving kick',startup:.185,active:.100,recovery:.31,range:1.62,depth:.42,damage:18,stun:.46,block:.21,push:1.74,lunge:.17,stop:.090,focus:22,level:'mid',side:1,color:'#ffac75'},
  lowKick:{label:'Low leg sweep',startup:.200,active:.10,recovery:.37,range:1.43,depth:.65,damage:12,stun:.38,block:.155,push:.66,lunge:.14,stop:.075,focus:15,level:'low',side:1,color:'#ffc28a'},
  roundKick:{label:'Turning roundhouse',startup:.230,active:.11,recovery:.36,range:1.80,depth:.77,damage:21,stun:.56,block:.205,push:1.8,lunge:.30,stop:.105,focus:22,level:'mid',side:-1,knockdown:.23,color:'#ffac75'},
  uppercut:{label:'Rising strike',startup:.145,active:.10,recovery:.34,range:1.15,depth:.48,damage:15,stun:.70,block:.19,push:1.26,lunge:.11,stop:.080,focus:19,level:'mid',side:1,color:'#c3efff'},
  grapple:{label:'Close throw',startup:.18,active:.085,recovery:.52,range:.93,depth:.48,damage:17,stun:.70,block:0,push:1.92,lunge:.075,stop:.10,focus:19,level:'throw',side:1,knockdown:.38,color:'#d5afff'},
  focus: {label:'Blue Comet',startup:.24,active:.15,recovery:.42,range:1.94,depth:.70,damage:30,stun:.86,block:.30,push:2.7,lunge:.35,stop:.14,focus:0,level:'mid',side:1,knockdown:.45,color:'#72e9fc'}
 };
 const slapRoute={slapLeft:'slapRight',advanceSlap:'slapRight',lowSlap:'slapLeft',slapRight:'backhand',backhand:'risingSlap'};
 const chainable=['slapLeft','slapRight','backhand','advanceSlap','lowSlap'];
 const linkMoves=['punch','slapLeft','slapRight','backhand','risingSlap','advanceSlap','lowSlap','kick','lowKick','roundKick','uppercut'];
 const styles=[
  {name:'Pressure striker',aggression:.83,guard:.25,depth:.18,speed:2.74,damage:1.00},
  {name:'Patient counter',aggression:.49,guard:.61,depth:.21,speed:2.42,damage:1.04},
  {name:'Footwork specialist',aggression:.64,guard:.36,depth:.62,speed:3.0,damage:.96},
  {name:'Power fighter',aggression:.73,guard:.30,depth:.12,speed:2.27,damage:1.15},
  {name:'All-rounder',aggression:.66,guard:.43,depth:.35,speed:2.65,damage:1.0}
 ];
 const fallbackNames=['Riley Knox','Morgan Vale','Kai Rivers','Alex Cruz','Jamie Stone','Toby Lane','Sasha Reed','Remy Cole','Jordan Park','Ari Fox','Casey Bell','Drew West','Cameron Voss','Jules King','Nico Banks','Avery Wynn','Blake Moss','Taylor Grey'];
 let state=null, keys=new Set(), queue=null, acc=0, rng=8971, ai=null, phaseLeft=0, resultSent=false, nextDash=0, lastHorizontal=null;
 function rand(){rng=(1664525*rng+1013904223)>>>0;return rng/4294967296;}
 function hash(x){let n=2166136261;for(let c of String(x))n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;}
 function emit(type,props={}){onEvent({type,time:state?.elapsed||0,round:state?.round||1,...props});}
 function character(look,id){
  return {...look,id,name:look.name||(id==='player'?'WILL':'CHALLENGER'),x:id==='player'?-1.35:1.35,z:0,angle:id==='player'?Math.PI/2:-Math.PI/2,
   hp:100,maxHp:100,focus:0,wins:0,walk:0,phase:0,guard:false,guardLevel:null,crouch:false,stun:0,blockstun:0,ko:false,down:0,action:null,combo:0,comboTime:0,comboRoute:[],comboMoves:[],lastConnectedMove:null,lastHit:null,hitKind:null,throwBreak:0,lastMove:null,
   dash:0,dashX:0,dashZ:0,vx:0,vz:0,sidestep:0,hitFlash:0,blockFlash:0,held:false,velocity:0,attack:0,moveDir:0,koAge:0,fallTime:0,styleName:look.styleName||look.style||"Attacker",style:id==='player'?'Balanced martial artist':look.style||'All-rounder'};
 }
 function resetAi(){ai={think:.23,dx:0,dz:0,guard:0,guardLevel:null,crouch:0,choice:null,rest:.16,lastAttack:-5,lastPlayerAction:null,guardRoll:0,readKind:null,repeats:0,reactDone:false};}
 function resetRound(){
  for(const a of [state.player,state.enemy]){
   a.x=a.id==='player'?-1.35:1.35;a.z=0;a.angle=a.id==='player'?Math.PI/2:-Math.PI/2;
   a.hp=100;a.focus=Math.min(a.focus,40);a.walk=0;a.phase=0;a.guard=false;a.guardLevel=null;a.crouch=false;a.stun=0;a.blockstun=0;a.ko=false;a.down=0;a.action=null;a.combo=0;a.comboTime=0;a.comboRoute=[];a.comboMoves=[];a.lastConnectedMove=null;a.lastHit=null;a.hitKind=null;a.throwBreak=0;a.lastMove=null;
   a.dash=0;a.vx=a.vz=0;a.sidestep=0;a.hitFlash=a.blockFlash=0;a.held=false;a.velocity=0;a.attack=0;a.moveDir=0;a.koAge=0;a.fallTime=0;
  }
  state.timer=ROUND_TIME;state.phase='intro';phaseLeft=state.round===1?1.8:1.35;
  state.message='ROUND '+state.round;state.winner=null;state.combo=0;state.enemyCombo=0;state.comboRoute=[];state.comboMoves=[];state.lastMove=null;state.hitstop=0;queue=null;nextDash=0;lastHorizontal=null;state.player.forwardSign=1;
  state.announcement=state.message;state.announcementTime=phaseLeft;
  resetAi();emit('round',{phase:'intro',message:state.message,playerWins:state.player.wins,enemyWins:state.enemy.wins});
 }
 function start(opponent={}){
  keys.clear();queue=null;acc=0;resultSent=false;
  const seed=hash(opponent.name||[opponent.id,opponent.index,opponent.x,opponent.z,opponent.shirt,opponent.hairColor].join(':'));
  rng=(seed^0xa1510927)>>>0;let index=Number.isInteger(opponent.index)?opponent.index:Number.isInteger(opponent.id)?opponent.id:seed%fallbackNames.length;
  const archetype={rushdown:0,counter:1,footwork:2,grappler:3,balanced:4};const style=styles[archetype[opponent.archetype]??(((index%styles.length)+styles.length)%styles.length)];
  const npc={shirt:'#704759',pants:'#2f3443',shoes:'#3e3646',skin:'#c48b68',hairStyle:0,hairColor:'#302a27',height:1,width:1,...opponent,name:opponent.name||fallbackNames[Math.abs(index)%fallbackNames.length],style:opponent.style||style.name,styleName:opponent.styleName||style.name};
  state={player:character({name:'WILL',shirt:'#263b4a',pants:'#202933',shoes:'#273c49',skin:'#e2aa8e',height:1,width:1,style:'Original martial artist'},'player'),enemy:character(npc,'enemy'),
   opponent:{...npc,style:style.name},arena:{name:'NIGHT SHIFT',location:'After Hours',variant:seed%3},
   enemyStyle:{...style},round:1,timer:ROUND_TIME,roundTime:ROUND_TIME,phase:'intro',message:'',announcement:'',announcementTime:0,winner:null,combo:0,enemyCombo:0,comboRoute:[],comboMoves:[],lastMove:null,elapsed:0,hitstop:0,phaseTime:0,phaseDuration:1.8};
  emit('start',{opponent:state.opponent,arena:state.arena});resetRound();return state;
 }
 function distance(a,b){return Math.hypot(b.x-a.x,b.z-a.z);}
 function direction(a,b){const d=distance(a,b)||1;return [(b.x-a.x)/d,(b.z-a.z)/d];}
 function face(a,b,dt){
  if(a.ko||a.down>0||a.action&&a.action.elapsed<a.action.startup+a.action.active)return;
  const target=Math.atan2(b.x-a.x,b.z-a.z);
  let diff=((target-a.angle+Math.PI*3)%(Math.PI*2))-Math.PI;
  a.angle+=clamp(diff,-dt*16,dt*16);
 }
 function axis(a,b){let dir=direction(a,b);if(Math.abs(dir[0])+Math.abs(dir[1])<.00001)dir=[a.id==='player'?1:-1,0];return dir;}
 function translated(a,dx,dz){a.x=clamp(a.x+dx,-X,X);a.z=clamp(a.z+dz,-Z,Z);}
 function separate(a,b){
  let d=distance(a,b);if(d>=MIN)return;
  let [x,z]=axis(a,b);let shift=(MIN-d)*.5+.0001;
  translated(a,-x*shift,-z*shift);translated(b,x*shift,z*shift);
  if(distance(a,b)<MIN-.01){let remainder=MIN-distance(a,b);if(Math.abs(b.x)>X-.02)translated(a,-x*remainder,-z*remainder);else translated(b,x*remainder,z*remainder);}
 }
 function canAct(a){return !a.ko&&a.down<=0&&a.stun<=0&&a.dash<=0&&!a.action;}
 // Screen-relative controls: keep the last facing side briefly if fighters overlap in X.
 function playerDirs(){
  const p=state.player,e=state.enemy,left=keys.has('arrowleft'),right=keys.has('arrowright');
  const dx=left&&right?(lastHorizontal==='arrowleft'?-1:1):right?1:left?-1:0;
  const dz=(keys.has('e')?1:0)-(keys.has('arrowup')||keys.has('q')?1:0);
  const diff=e.x-p.x;
  if(Math.abs(diff)>.12||!p.forwardSign)p.forwardSign=Math.sign(diff)||1;
  const down=keys.has('arrowdown'),back=dx*p.forwardSign<0;
  return {dx,dz,down,back,forward:dx*p.forwardSign>0};
 }
 function resolveKind(f,kind){
  if(f.id!=='player')return kind;
  if(kind==='uppercut')return 'risingSlap';
  if(kind==='hook')return 'backhand';
  if(kind==='punch')return (f.comboTime>0&&slapRoute[f.lastConnectedMove])||'slapLeft';
  return kind;
 }
 function attack(kind,who='player'){
  if(state?.phase!=='fight')return false;
  const f=state[who],op=state[who==='player'?'enemy':'player'];if(!f)return false;
  kind=kind==='a'?'punch':kind==='d'?'kick':kind==='g'?'grapple':kind==='f'?'focus':kind;
  if(!moves[resolveKind(f,kind)])return false;
  if(kind==='focus'&&f.focus<100){if(who==='player')emit('notReady',{kind,attacker:who,focus:f.focus});return false;}
  if(kind==='grapple'&&op.action?.kind==='grapple'&&op.action.elapsed<=op.action.startup+op.action.active&&distance(f,op)<1.25&&!f.ko&&!f.down&&f.stun<=0&&!f.action){
   f.throwBreak=.23;return true;
  }
  if(!canAct(f)){
   // One buffered command, evaluated when it is actually legal to start.
   if(who==='player'&&!f.ko&&f.down<.17){
    const remaining=f.action?f.action.duration-f.action.elapsed:f.stun;
    if(remaining<=.60||f.action?.hit||remaining<.001)queue={kind,expires:state.elapsed+.68};
   }
   return false;
  }
  return begin(f,op,kind);
 }
 function begin(f,op,kind){
  kind=resolveKind(f,kind);if(!moves[kind])return false;
  if(kind==='focus'&&f.focus<100)return false;
  const m=moves[kind],d=axis(f,op);if(kind==='focus')f.focus=0;
  f.angle=Math.atan2(d[0],d[1]);f.guard=false;f.guardLevel=null;f.crouch=m.level==='low';f.dash=0;f.sidestep=0;f.walk=0;
  // Modest footwork assist closes a near miss, not a teleport or a long-distance attack.
  const gap=distance(f,op),assist=f.id==='player'&&m.level!=='throw'&&kind!=='focus'&&gap<m.range+m.lunge+.44?clamp(gap-m.range-m.lunge+.07,0,.27):0;
  f.action={kind,label:m.label,level:m.level,elapsed:0,duration:m.startup+m.active+m.recovery,startup:m.startup,active:m.active,recovery:m.recovery,hit:false,outcome:null,progress:0,
    dx:d[0],dz:d[1],side:m.side||1,lunge:m.lunge+assist,chainAt:m.startup+m.active*.74+m.recovery*.25};
  f.attack=f.action.duration;
  f.lastMove={kind,label:m.label,level:m.level,outcome:'startup',advantage:null,side:m.side||1};
  if(f.id==='player')state.lastMove=f.lastMove;
  emit('attack',{attacker:f.id,kind,label:m.label,level:m.level,side:m.side||1,x:f.x,z:f.z});return true;
 }
 function dash(){
  if(state?.phase!=='fight')return false;let f=state.player;
  if(!canAct(f)||nextDash>0)return false;
  let {dx,dz}=playerDirs();
  if(!dx&&!dz||dx*f.forwardSign>0&&!dz)[dx,dz]=axis(f,state.enemy);let d=Math.hypot(dx,dz)||1;
  f.dash=.16;f.dashX=dx/d;f.dashZ=dz/d;f.guard=false;f.guardLevel=null;f.crouch=false;nextDash=.40;emit('dash',{attacker:'player',x:f.x,z:f.z});return true;
 }
 const normalize=k=>String(k||'').toLowerCase().replace(/^key/,'');
 function input(key,pressed=true,repeat=false){
  const k=normalize(key),valid=['a','d','g','s','f','q','e','arrowleft','arrowright','arrowup','arrowdown',' ','shift'].includes(k);if(!valid)return false;
  if(pressed){if(!repeat&&(k==='arrowleft'||k==='arrowright'))lastHorizontal=k;keys.add(k);if(repeat)return true;if(state?.phase!=='fight')return true;
   const dirs=playerDirs();
   if(k==='a'||k===' '){
    const p=state.player,continuing=(p.action&&chainable.includes(p.action.kind))||(p.comboTime>0&&slapRoute[p.lastConnectedMove]);
    // Don't restart the rush slap every time A is pressed while holding forward.
    attack(dirs.down?'lowSlap':keys.has('arrowup')?'risingSlap':continuing?'punch':dirs.forward?'advanceSlap':'punch');
   }
   else if(k==='d')attack(dirs.down?'lowKick':dirs.forward?'roundKick':'kick');
   else if(k==='g')attack('grapple');else if(k==='f')attack('focus');else if(k==='shift')dash();
  }else keys.delete(k);return true;
 }
 function clearKeys(){keys.clear();lastHorizontal=null;queue=null;if(state){state.player.guard=false;state.player.guardLevel=null;state.player.crouch=false;}}
 function aiMove(dt){
  const f=state.enemy,o=state.player,s=state.enemyStyle,d=distance(f,o),dir=axis(f,o);
  ai.think-=dt;ai.guard=Math.max(0,ai.guard-dt);ai.crouch=Math.max(0,ai.crouch-dt);ai.rest=Math.max(0,ai.rest-dt);
  // Imperfect, delayed defensive reads instead of frame-perfect reactions.
  if(o.action!==ai.lastPlayerAction){
   ai.lastPlayerAction=o.action;ai.guardRoll=rand();ai.reaction=.085+rand()*.16;ai.reactDone=false;
   if(o.action){ai.repeats=o.action.kind===ai.readKind?Math.min(4,ai.repeats+1):0;ai.readKind=o.action.kind;
    // Repeatedly throwing the same visible strike creates a read, not a hidden damage bonus.
    if(ai.repeats>=2)ai.reaction=.045+rand()*.08;
   }
  }
  ai.reaction=(ai.reaction||0)-dt;
  if(o.action&&!ai.reactDone&&ai.reaction<=0&&o.action.elapsed<o.action.startup+o.action.active&&d<1.85&&canAct(f)){
   ai.reactDone=true;
   if(ai.guardRoll<Math.min(.87,s.guard+ai.repeats*.17)){
    if(o.action.level==='throw'){if(rand()<.48)f.throwBreak=.23;else ai.crouch=.2;}
    else{
     const correct=rand()<.78;
     ai.guardLevel=correct?(o.action.level==='low'?'low':'high'):(o.action.level==='low'?'high':'low');
     if(o.action.level==='high'&&rand()<.25)ai.guardLevel='low';
     ai.guard=.18+rand()*.16;ai.dx=ai.dz=0;
    }
   }
  }
  if(canAct(f)&&ai.guard<=0&&ai.repeats>=2&&o.action?.kind===ai.readKind&&o.action.elapsed<o.action.startup&&ai.reaction<=0&&d<1.65&&ai.guardRoll<.72){
   ai.guardLevel=o.action.level==='low'?'low':'high';if(o.action.level!=='throw')ai.guard=.15;ai.dx=ai.dz=0;
  }
  if(ai.think<=0){
   ai.think=.105+rand()*.13;ai.dx=0;ai.dz=0;
   const lateral=rand(),far=d>1.40,behind=Math.abs(f.z-o.z)>.42;
   if(ai.guard>0||ai.crouch>0){/* wait out defense */}
   else if(behind&&d>1.1){ai.dz=Math.sign(o.z-f.z);ai.dx=dir[0]*.72;}
   else if(far){ai.dx=dir[0];ai.dz=dir[1];}
   else if(lateral<s.depth*.30){ai.dz=(f.z>.95?-1:f.z<-.95?1:rand()<.5?-1:1);ai.dx=-dir[0]*.12;}
   else if(lateral>.91&&d<1.05){ai.dx=-dir[0];}
   else if(d>1.09){ai.dx=dir[0]*.45;ai.dz=dir[1]*.45;}
   if(canAct(f)&&ai.guard<=0&&ai.crouch<=0&&ai.rest<=0&&d<1.72){
    let danger=o.action&&o.action.elapsed<o.action.startup&&o.action.startup-o.action.elapsed<.13;
    let should=rand()<s.aggression*(danger?.62:1.04);
    if(should){
     let r=rand(),kind;
     if(o.guardLevel==='low'||o.crouch)kind=r<.62?'kick':'uppercut';
     else if(o.guardLevel==='high')kind=d<.92&&r<.28?'grapple':r<.83?'lowKick':'kick';
     else if(d>1.35)kind=r<.26?'lowKick':r<.45?'roundKick':'kick';
     else if(d<.94&&r<(s.name==='Power fighter'?.30:.12))kind='grapple';
     else kind=r<.37?'punch':r<.54?'hook':r<.70?'lowKick':r<.87?'kick':'uppercut';
     if(f.focus>=100&&r>.60&&d<1.80)kind='focus';
     if(attack(kind,'enemy')){ai.rest=.16+rand()*.23;ai.dx=ai.dz=0;}
    }
   }
  }
  const guardLevel=ai.guard>0?ai.guardLevel:null,crouch=guardLevel==='low'||ai.crouch>0;
  return {dx:guardLevel||crouch?0:ai.dx,dz:guardLevel||crouch?0:ai.dz,guardLevel,crouch,speed:s.speed};
 }
 function resetCombo(f){f.combo=0;f.comboTime=0;f.comboRoute=[];f.comboMoves=[];f.lastConnectedMove=null;}
 function movement(f,o,control,dt){
  f.stun=Math.max(0,f.stun-dt);f.blockstun=Math.max(0,f.blockstun-dt);f.down=Math.max(0,f.down-dt);f.comboTime=Math.max(0,f.comboTime-dt);
  if(f.comboTime<=0&&f.combo)resetCombo(f);
  f.throwBreak=Math.max(0,f.throwBreak-dt);
  f.hitFlash=Math.max(0,f.hitFlash-dt);f.blockFlash=Math.max(0,f.blockFlash-dt);f.sidestep=Math.max(0,f.sidestep-dt);
  if(Math.abs(f.vx)+Math.abs(f.vz)>.01){translated(f,f.vx*dt,f.vz*dt);f.vx*=Math.exp(-8.8*dt);f.vz*=Math.exp(-8.8*dt);}
  const canDefend=!f.action&&!f.ko&&f.down===0&&(f.stun===0||f.blockstun>0)&&f.dash===0;
  f.guardLevel=canDefend?control.guardLevel||null:null;f.guard=!!f.guardLevel;
  f.crouch=!!(canDefend&&control.crouch||f.action?.level==='low'&&!f.ko&&f.down===0);
  let moveAmt=0;f.moveDir=0;
  if(f.dash>0&&f.stun<=0){f.dash=Math.max(0,f.dash-dt);translated(f,f.dashX*6.1*dt,f.dashZ*6.1*dt);moveAmt=1;}
  else if((!f.action||(f.id==='player'&&f.action.duration-f.action.elapsed<.075))&&f.stun<=0&&f.down<=0&&!f.ko){
   const player=f.id==='player',recovery=f.action ? .55 : 1;
   const n=Math.max(1,Math.hypot(control.dx,control.dz)),speed=(control.speed||2.8)*(f.crouch?.19:f.guard?(player?.78:.40):1)*recovery;
   const x=control.dx/n,z=control.dz/n;f.moveDir=Math.sign(x*Math.sin(f.angle)+z*Math.cos(f.angle))||1;
   translated(f,x*speed*dt,z*speed*(player?1:.82)*dt);moveAmt=Math.min(1,Math.hypot(control.dx,control.dz));
   if(control.stepDepth&&Math.abs(z)>.25&&!f.guard&&!f.crouch)f.sidestep=.105;
   else if(!player&&Math.abs(z)>.25&&!f.guard&&!f.crouch)f.sidestep=.105;
  }
  f.walk=mix(f.walk,moveAmt,Math.min(1,dt*(f.id==='player'?23:15)));f.phase+=dt*(f.dash>0?17:10)*f.walk;f.velocity=moveAmt;
  face(f,o,dt);
 }
 function tickAction(f,op,dt){
  let a=f.action;if(!a)return null;let m=moves[a.kind],before=a.elapsed;
  a.elapsed=Math.min(a.duration,a.elapsed+dt);a.progress=a.elapsed/a.duration;f.attack=Math.max(0,a.duration-a.elapsed);
  if(before<m.startup){
   let advance=Math.min(dt,m.startup-before)*a.lunge/m.startup;
   translated(f,a.dx*advance,a.dz*advance);
  }
  // Dot/side tests create a 3D hit corridor: a late sidestep can make a strike miss.
  if(!a.hit&&before<m.startup+m.active&&a.elapsed>=m.startup){
   const dx=op.x-f.x,dz=op.z-f.z,d=Math.hypot(dx,dz),forward=dx*a.dx+dz*a.dz,side=Math.abs(dx*(-a.dz)+dz*a.dx);
   const inCorridor=!op.ko&&op.down<=.08&&d<=m.range+.015&&forward>=.32&&side<=m.depth&&(forward>=d*.47||d<.90);
   const ducked=inCorridor&&op.crouch&&(m.level==='high'||m.level==='throw');
   if(ducked&&!a.ducked){
    a.ducked=true;emit('duck',{kind:a.kind,label:a.label,level:m.level,side:a.side,attacker:f.id,defender:op.id,target:op.id,x:op.x,z:op.z,guardLevel:op.guardLevel});
   }
   if(inCorridor&&!ducked){
    a.hit=true;a.outcome='contact';const direction=axis(f,op);
    const blocked=(op.guardLevel==='high'&&(m.level==='high'||m.level==='mid'))||(op.guardLevel==='low'&&m.level==='low');
    const broken=m.level==='throw'&&op.throwBreak>0;
    const counter=!blocked&&!broken&&!!op.action&&op.action.elapsed<op.action.startup;
    const punish=!blocked&&!broken&&!!op.action&&op.action.elapsed>=op.action.startup+op.action.active;
    return {f,op,a,m,blocked,broken,counter,punish,guardLevel:op.guardLevel,direction};
   }
  }
  if(a.elapsed>=a.duration){
   if(!a.hit){a.outcome='whiff';resetCombo(f);f.lastMove={kind:a.kind,label:a.label,level:a.level,outcome:'whiff',advantage:null,side:a.side};if(f.id==='player')state.lastMove=f.lastMove;emit('whiff',{attacker:f.id,kind:a.kind,label:a.label,level:a.level,x:f.x,z:f.z});}
   f.action=null;f.attack=0;
  }
  return null;
 }
 function resolveHit({f,op,a,m,blocked,broken,counter,punish,guardLevel,direction}){
  const kind=a.kind,remaining=Math.max(0,a.duration-a.elapsed);
  if(broken){
   resetCombo(f);resetCombo(op);a.outcome='break';op.throwBreak=0;f.action=null;f.attack=0;
   f.stun=Math.max(f.stun,.27);op.stun=Math.max(op.stun,.21);
   state.hitstop=Math.max(state.hitstop,.07);
   f.lastMove={kind,label:m.label,level:m.level,outcome:'break',advantage:-4,side:a.side};if(f.id==='player')state.lastMove=f.lastMove;
   op.vx+=direction[0]*1.1;op.vz+=direction[1]*1.1;f.vx-=direction[0]*.65;f.vz-=direction[1]*.65;
   emit('throwBreak',{kind,attacker:f.id,defender:op.id,x:op.x,z:op.z,label:'Throw escaped',side:a.side});return;
  }
  const inCombo=!blocked&&f.comboTime>0&&op.stun>0&&op.blockstun===0;
  const chain=blocked?0:(inCombo?f.combo+1:1);
  if(!inCombo&&!blocked)resetCombo(f);
  let scaling=Math.max(.53,1-Math.max(0,chain-1)*.095);
  let repeats=0;for(let i=f.comboMoves.length-1;i>=0&&f.comboMoves[i]===kind;i--)repeats++;
  scaling*=Math.max(.64,1-Math.max(0,repeats-1)*.13);
  const stun=m.stun+(counter?.075:punish?.035:0);
  let damage=blocked?0:Math.round(m.damage*scaling*(counter?1.13:punish?1.07:1)*(f.id==='enemy'?state.enemyStyle.damage:1));
  if(blocked&&op.hp>1)damage=Math.min(op.hp-1,kind==='focus'?5:kind==='kick'||kind==='roundKick'?2:0);
  op.hp=clamp(op.hp-damage,0,100);a.outcome=blocked?'block':'hit';a.counter=!!counter;a.punish=!!punish;
  const advantage=Math.round(((blocked?m.block:stun)-remaining)*60);
  a.advantage=advantage;f.lastMove={kind,label:m.label,level:m.level,outcome:a.outcome,advantage,side:a.side,counter:!!counter,punish:!!punish,guardLevel};
  if(f.id==='player')state.lastMove=f.lastMove;
  f.focus=clamp(f.focus+(blocked?m.focus*.34:m.focus),0,100);op.focus=clamp(op.focus+(blocked?8:damage*.92+3),0,100);
  if(!blocked){
   f.combo=chain;f.comboTime=1.0;f.comboRoute=[...f.comboRoute,m.label].slice(-8);f.comboMoves=[...f.comboMoves,kind].slice(-8);f.lastConnectedMove=kind;
   resetCombo(op);op.guard=false;op.guardLevel=null;op.crouch=false;op.blockstun=0;op.hitFlash=.15;op.stun=Math.max(op.stun,stun);
   if(m.knockdown)op.down=Math.max(op.down,m.knockdown);
  }else{resetCombo(f);op.blockFlash=.13;op.stun=Math.max(op.stun,m.block);op.blockstun=Math.max(op.blockstun,m.block);}
  const push=m.push*(blocked?.37:1);op.vx+=direction[0]*push;op.vz+=direction[1]*push;
  f.vx-=direction[0]*(blocked?.22:.07);f.vz-=direction[1]*(blocked?.22:.07);
  // Interrupted recovery cannot be guard-canceled. A simultaneous strike can still trade.
  if(!blocked){op.action=null;op.attack=0;op.dash=0;}
  state.hitstop=Math.max(state.hitstop,m.stop*(blocked?.65:1));
  op.hitKind=kind;op.lastHit={kind,label:m.label,level:m.level,side:a.side,counter:!!counter,punish:!!punish,guardLevel,blocked,power:m.push,damage};
  const hit={kind,label:m.label,level:m.level,side:a.side,attacker:f.id,defender:op.id,target:op.id,x:op.x,z:op.z,damage,combo:chain,comboRoute:[...f.comboRoute],power:m.push,blocked,counter:!!counter,punish:!!punish,guardLevel,advantage,color:blocked?'#9fd9ff':m.color,hitstop:m.stop};
  state.combo=state.player.combo;state.comboRoute=[...state.player.comboRoute];state.comboMoves=[...state.player.comboMoves];state.enemyCombo=state.enemy.combo;
  emit(blocked?'block':'hit',hit);
  if(!blocked&&chain>=2)emit('combo',{...hit,combo:chain});
  if(op.hp<=0)op.ko=true;
 }
  function roundEnd(winner,reason){
  if(state.phase!=='fight')return;
  state.phase='roundEnd';state.winner=winner;state.reason=reason;phaseLeft=2.15;
  state.phaseDuration=phaseLeft;state.phaseTime=0;
  if(winner==='player'||winner==='enemy')state[winner].wins++;
  state.player.action=state.enemy.action=null;state.player.guard=state.enemy.guard=false;state.player.guardLevel=state.enemy.guardLevel=null;state.player.crouch=state.enemy.crouch=false;
  state.player.walk=state.enemy.walk=0;state.player.dash=state.enemy.dash=0;queue=null;
  state.message=reason==='ko'?'K.O.':reason==='double'?'DOUBLE K.O.':winner==='draw'?'DRAW':'TIME';
  state.announcement=state.message;state.announcementTime=phaseLeft;
  emit('round',{phase:'roundEnd',winner,reason,message:state.message,playerWins:state.player.wins,enemyWins:state.enemy.wins});
 }
 function matchEnd(){
  state.phase='matchEnd';
  state.winner=state.player.wins>state.enemy.wins?'player':'enemy';
  state.message=state.winner==='player'?'VICTORY':'DEFEAT';state.announcement=state.message;state.announcementTime=999;
  state.phaseTime=0;state.phaseDuration=0;
  const report={winner:state.winner,playerWins:state.player.wins,enemyWins:state.enemy.wins,rounds:state.round,opponent:state.opponent};
  if(!resultSent){resultSent=true;emit('match',{...report,message:state.message});onResult(report);}
 }
 function tick(dt){
  if(!state||state.phase==='matchEnd')return;
  state.elapsed+=dt;state.phaseTime+=dt;state.announcementTime=Math.max(0,state.announcementTime-dt);
  nextDash=Math.max(0,nextDash-dt);
  if(state.phase==='intro'){
   phaseLeft-=dt;if(phaseLeft<=0){state.phase='fight';state.phaseTime=0;state.phaseDuration=ROUND_TIME;state.message='FIGHT!';state.announcement='FIGHT!';state.announcementTime=.60;emit('fight',{message:'FIGHT!'});}
   return;
  }
  if(state.phase==='roundEnd'){
   const a=state.player,b=state.enemy;
   for(const f of [a,b]){if(f.ko){f.koAge+=dt;f.fallTime=f.koAge;}translated(f,f.vx*dt,f.vz*dt);f.vx*=Math.exp(-8*dt);f.vz*=Math.exp(-8*dt);}
   phaseLeft-=dt;
   if(phaseLeft<=0){if(a.wins>=2||b.wins>=2)matchEnd();else{state.round++;state.phaseTime=0;state.phaseDuration=1.35;resetRound();}}
   return;
  }
  if(state.hitstop>0){state.hitstop=Math.max(0,state.hitstop-dt);return;}
  state.timer=Math.max(0,state.timer-dt);
  if(state.announcementTime<=0){state.message='';state.announcement='';}
  const p=state.player,e=state.enemy;
  const dirs=playerDirs(),guardLevel=dirs.down?'low':dirs.back||keys.has('s')?'high':null;
  // Walking forward gently follows the opponent's depth. Manual sidesteps override this.
  const stepDepth=!!dirs.dz&&!guardLevel,follow=dirs.forward&&!dirs.dz&&!guardLevel?clamp((e.z-p.z)*1.65,-.85,.85):0;
  const ctl={dx:dirs.down?0:dirs.dx,dz:guardLevel||dirs.down?0:dirs.dz||follow,guardLevel,crouch:dirs.down,speed:3.55,stepDepth};
  const ect=aiMove(dt);
  movement(p,e,ctl,dt);movement(e,p,ect,dt);separate(p,e);
  // A successful strike's recovery can link into a buffered follow-up. Whiffs must recover fully.
  if(queue&&queue.expires<state.elapsed)queue=null;
  const link=queue&&p.action&&p.action.hit&&p.action.outcome==='hit'&&p.action.elapsed>=p.action.chainAt&&chainable.includes(p.action.kind)&&linkMoves.includes(queue.kind)&&p.stun===0&&p.combo<4&&resolveKind(p,queue.kind)!==p.action.kind;
  if(queue&&(canAct(p)||link)){
   let q=queue;queue=null;p.action=null;begin(p,e,q.kind);
  }
  let pHit=tickAction(p,e,dt),eHit=tickAction(e,p,dt);separate(p,e);
  // Snapshot both hitboxes before resolving, allowing legitimate same-frame trades.
  if(pHit)resolveHit(pHit);if(eHit)resolveHit(eHit);
  state.combo=p.combo;state.comboRoute=[...p.comboRoute];state.comboMoves=[...p.comboMoves];state.enemyCombo=e.combo;
  if(p.ko||e.ko)roundEnd(p.ko&&e.ko?'draw':p.ko?'enemy':'player',p.ko&&e.ko?'double':'ko');
  else if(state.timer<=0)roundEnd(p.hp===e.hp?'draw':p.hp>e.hp?'player':'enemy','time');
 }
 function step(dt){
  if(!state||!Number.isFinite(dt)||dt<=0)return;
  acc+=Math.min(dt,1);let i=0;
  while(acc+1e-9>=H&&i++<120){tick(H);acc-=H;}if(acc<0)acc=0;
 }
 return {start,step,input,clearKeys,attack,dash,get state(){return state;},moves,limits:{x:X,z:Z,time:ROUND_TIME}};
};
