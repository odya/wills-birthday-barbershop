/* Original 3D birthday encounter map; collisions launch one-on-one arena fights. */
window.createStreetMode=function(api){
const {crowd,streetVisible,sphere,cube,cylinder,model,mul,yaw,draw,beginView,textureFromCanvas,canvas,$}=api;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
let active=false,inFight=false,overhead=false,keys=new Set(),p,npcs=[],score=0,clock=0,dashTime=0,seq=0,grace=0,encounter=null,matchResult=null,feedback="",feedbackTime=0,movesOpen=false;
const moveNames={slapLeft:'Left slap',slapRight:'Right slap',backhand:'Backhand slap',risingSlap:'Rising palm',advanceSlap:'Driving slap',lowSlap:'Low slap',kick:'Driving kick',lowKick:'Low sweep',roundKick:'Turning kick',grapple:'Grapple',focus:'Blue Comet',punch:'Punch',hook:'Hook',uppercut:'Rising strike'};
const friendlyMove=k=>moveNames[k]||String(k||'Hit').replace(/([A-Z])/g,' $1').trim();
const arena=window.createArenaRenderer(api),combat=window.createArenaCombat({
 onEvent(e){
  arena.event(e);api.fightSound?.(e);
  const who=e.attacker==='player'?'WILL':'RIVAL',move=e.label||friendlyMove(e.kind),level=e.level?String(e.level).toUpperCase()+' · ':'';
  if(e.type==='hit'||e.type==='block'){
    feedback=who+' · '+(e.type==='block'?(e.guardLevel?String(e.guardLevel).toUpperCase()+' GUARD':'BLOCKED'):(e.counter?'COUNTER · ':e.punish?'PUNISH · ':'')+level+move.toUpperCase()+' · '+e.damage+' DMG');feedbackTime=1.2;
  }else if(e.type==='notReady'){feedback='Build a full Focus meter before using Blue Comet';feedbackTime=1.4;}
  else if(e.type==='combo'){feedback=who+' · '+e.combo+'-HIT '+(e.attacker==='player'?'COMBO':'CHAIN');feedbackTime=1.3;}
  else if(e.type==='evade'||e.type==='duck') {feedback='HIGH ATTACK EVADED';feedbackTime=.9;}
  else if(e.type==='throwBreak'){feedback='THROW ESCAPED';feedbackTime=1.2;}
  else if(e.type==='whiff'&&e.attacker==='player'){feedback='MISSED · RECOVER';feedbackTime=.65;}
  else if(e.type==='attack'&&e.attacker==='player'){feedback=move.toUpperCase();feedbackTime=.65;}
 },
 onResult(result){matchResult=result;toggleMoves(false);combat.clearKeys();arenaHud();$('#arenaContinue').focus()}
});
const env=[],obstacles=[],rand=()=>{seq=(1664525*seq+1013904223)>>>0;return seq/4294967296};
function obj(m,pos,size,color,gloss=.08,rotation=0,texture=null){env.push({m,M:mul(model(pos),mul(yaw(rotation),model([0,0,0],size))),color,gloss,texture})}
const box=(pos,size,color,g=.08,r=0,tex=null)=>obj(cube,pos,size,color,g,r,tex);
const ball=(pos,size,color,g=.08)=>obj(sphere,pos,size,color,g);
const cyl=(pos,size,color)=>obj(cylinder,pos,size,color,.15);
function label(line1,line2,bg,fg){
return textureFromCanvas(c=>{c.fillStyle=bg;c.fillRect(0,0,512,512);c.strokeStyle=fg;c.lineWidth=14;c.strokeRect(16,16,480,480);c.fillStyle=fg;c.textAlign='center';c.font='bold 60px Arial';c.fillText(line1,256,230);c.font='bold 45px Arial';c.fillText(line2,256,306)})
}
function building(x,z,w,h,depth,col,sign=null){
box([x,h/2,z],[w,h/2,depth],col);
box([x,h+.10,z],[w+.16,.12,depth+.16],'#333b40');
box([x,.18,z+depth+.08],[w,.18,.11],'#344049');
for(let j=0;j<Math.floor(w*2/1.3);j++){
let xx=x-w+.66+j*1.3;
for(let y=2.5;y<h-.4;y+=1.5){
box([xx,y,z+depth+.035],[.45,.49,.045],'#385661');
box([xx,y,z+depth+.09],[.034,.47,.032],'#a4bdbe');
box([xx,y,z+depth+.09],[.43,.026,.032],'#a4bdbe');
}
}
box([x,.95,z+depth+.052],[.60,.95,.065],'#302f31');
box([x,.95,z+depth+.122],[.49,.79,.025],'#70989a');
for(let side of [-1,1])box([x+side*(w*.62),.94,z+depth+.08],[w*.25,.76,.05],'#7ca8a9');
if(sign){box([x,2.10,z+depth+.10],[w*.89,.36,.16],'#2f3a32');box([x,2.10,z+depth+.28],[w*.85,.31,.013],'#ffffff',.05,0,sign)}
obstacles.push({x,z,w:w+.10,d:depth+.15})
}
function tree(x,z){cyl([x,.65,z],[.10,.65,.10],'#795947');ball([x,1.70,z],[.72,.78,.72],'#487e51');ball([x+.36,1.46,z],[.48,.55,.50],'#639067');ball([x-.34,1.54,z+.15],[.49,.56,.54],'#538b61');obstacles.push({x,z,w:.32,d:.32})}
function lamp(x,z){cyl([x,1.24,z],[.06,1.24,.06],'#35494c');box([x,2.47,z],[.27,.08,.27],'#344747');ball([x,2.35,z],[.18,.15,.18],'#f5df98')}
function car(x,z,col,angle=0){const trans=(p)=>[x+p[0]*Math.cos(angle)+p[2]*Math.sin(angle),p[1],z-p[0]*Math.sin(angle)+p[2]*Math.cos(angle)];
box(trans([0,.39,0]),[.76,.28,1.43],col,.35,angle);box(trans([0,.83,-.12]),[.65,.22,.73],'#344b55',.30,angle);
box(trans([0,.90,.53]),[.60,.16,.055],'#86b4c5',.25,angle);box(trans([0,.90,-.74]),[.60,.16,.055],'#86b4c5',.25,angle);
for(let s of [-1,1])for(let t of [-1,1])obj(cylinder,trans([s*.78,.26,t*.88]),[.24,.12,.24],'#25282d');
for(let s of [-1,1])box(trans([s*.47,.41,1.44]),[.19,.09,.025],'#f1e7aa',.2,angle);
obstacles.push({x,z,w:angle?1.45:.8,d:angle?.8:1.45})
}
function build(){
box([0,-.13,0],[21,.13,21],'#636b70');
box([0,.01,-8.5],[20,.13,3.0],'#a9a597');
box([0,.03,8.6],[20,.15,2.6],'#aaa99b');
box([0,.08,-5.48],[20,.06,.10],'#d1cab5');box([0,.08,5.92],[20,.06,.10],'#d1cab5');
for(let x=-19;x<20;x+=3.4)box([x,.012,0],[.90,.014,.075],'#f0d996');
for(let z=-4.5;z<=4.7;z+=1.0)box([-10,.012,z],[.79,.016,.27],'#eae5ce');
for(let x=-18;x<=18;x+=1.35){box([x,.146,-6.1],[.62,.014,.013],'#88877c');box([x,.19,6.5],[.62,.014,.013],'#88877c')}
building(0,-12.4,3.5,3.8,2.7,'#315b4a',label("WILL'S","BARBER SHOP",'#243d32','#f7dfae'));
building(-7.5,-12.4,3.5,5.6,2.7,'#ac7058',label('VIBE','CODE CAFE','#713d42','#fff1b8'));
building(7.5,-12.4,3.5,4.8,2.7,'#738d92',label('PIGEON','VENTURES','#263f53','#f5d7a5'));
building(-15,-12.4,3.5,4.6,2.7,'#b7a28d',label('FISH','AS A SERVICE','#4a5e6b','#f5dcb5'));
building(15,-12.4,3.5,6.3,2.7,'#9d8979',label('DOG','CAPITAL','#50434d','#f0d2aa'));
box([-11,.20,12.5],[7,.18,3.5],'#648a58');box([11,.20,12.5],[7,.18,3.5],'#598759');
for(const x of [-16,-11,-6,6,11,16])tree(x,13.4);
for(const x of [-15,-8,0,8,15]){lamp(x,-6.6);lamp(x,7)}
for(const x of [-11,11]){
box([x,.44,10.2],[1.1,.10,.30],'#875a3b');box([x,.85,10.48],[1.1,.25,.07],'#9b6a48');for(const s of [-1,1])box([x+s*.83,.24,10.2],[.08,.24,.24],'#39494b')
}
car(-13,-3.4,'#b14f45',Math.PI/2);car(12,3.9,'#527a9b',Math.PI/2);
for(let i=-2;i<=2;i++){box([i*.3,.25,-9.64],[.10,.25,.12],'#c39451')}
}
build();
const colors=['#d46e55','#607a99','#9a7548','#8475a1','#47988b','#d4aa62','#5e697b','#b56c89'];
const challengers=[
 ['Milo','THE DEBUGGER','counter'],['Asha','THE DESIGNER','rushdown'],['Rory','THE COFFEE ADDICT','balanced'],['Niko','THE NIGHT GUARD','grappler'],
 ['Jules','THE FOUNDER','rushdown'],['Mika','THE PIXEL ARTIST','counter'],['Sam','THE PRODUCT LEAD','balanced'],['Frank','THE DOORMAN','grappler'],
 ['Bea','THE DATA WIZARD','counter'],['Theo','THE BETA TESTER','rushdown'],['Ellis','THE LOCAL LEGEND','balanced'],['Remy','THE BOUNCER','grappler'],
 ['Kit','THE HOBBYIST','balanced'],['Juno','THE GAME DEV','rushdown'],['Alex','THE INVESTOR','counter'],['Sid','THE BIKE COURIER','rushdown'],
 ['Jordan','THE BARISTA','balanced'],['Rae','THE FITNESS COACH','grappler']
];
function spawn(i){
 const angle=(i*2.399+rand()*.4),r=4.2+rand()*10,[name,title,archetype]=challengers[i%challengers.length];
 return {id:i,name,title,archetype,x:clamp(Math.sin(angle)*r,-17,17),z:clamp(Math.cos(angle)*r+1,-6,15),angle:rand()*6.28,phase:rand()*6.28,walk:0,
 shirt:colors[i%colors.length],pants:['#35424f','#444d52','#6b6257','#283c47'][i%4],shoes:['#303a3d','#55433b','#39474d'][i%3],hairStyle:i%3,hairColor:['#493a30','#302a27','#876644','#785648','#a08156'][i%5],height:.93+(i%7)*.025,width:.91+(i%5)*.045,skin:['#e5af8d','#c48b68','#a66f4f','#efd0aa'][i%4],cooldown:0};
}
function enter(){
 active=true;inFight=false;overhead=false;movesOpen=false;$('#arenaMoveList').hidden=true;keys.clear();combat.clearKeys();seq=423;score=0;clock=0;dashTime=0;grace=1.1;encounter=null;matchResult=null;
 p={x:0,z:-6.8,angle:0,walk:0,phase:0};npcs=Array.from({length:18},(_,i)=>spawn(i));
 Object.assign(npcs[0],{x:.65,z:-4.2,angle:Math.PI});Object.assign(npcs[1],{x:-2.6,z:-3.9,angle:1.1});Object.assign(npcs[2],{x:3.1,z:-3.6,angle:4.6});
 $('body').classList.remove('arena-mode');$('body').classList.add('street-mode');
 $('#streetCamera').textContent='Bird’s-eye view';canvas.style.cursor='crosshair';$('#streetHint').textContent='Bad haircut. Bump into anyone to challenge them.';hud();
}
function leave(){toggleMoves(false);active=false;inFight=false;keys.clear();combat.clearKeys();$('body').classList.remove('arena-mode');$('body').classList.remove('street-mode')}
function setCamera(){if(inFight)return;overhead=!overhead;$('#streetCamera').textContent=overhead?'Third-person view':'Bird’s-eye view'}
function canMove(x,z){return Math.abs(x)<19&&z>-8.6&&z<18&&!obstacles.some(o=>Math.abs(x-o.x)<o.w+.27&&Math.abs(z-o.z)<o.d+.27)}
function move(a,x,z){if(canMove(x,a.z))a.x=x;if(canMove(a.x,z))a.z=z}
function hud(){$('#streetScore').textContent=score+' WIN'+(score===1?'':'S');$('#streetCombo').textContent='Find a challenger';}
function arenaHud(){
 const s=combat.state;if(!s?.player||!s?.enemy)return;
 const a=s.player,b=s.enemy;
 $('#arenaPlayerName').textContent='WILL TURTON';$('#arenaEnemyName').textContent=String(b.name||encounter?.name||'CHALLENGER').toUpperCase();
 $('#arenaEnemyTitle').textContent=String(b.styleName||b.title||encounter?.title||'CHALLENGER').toUpperCase();
 const value=(v)=>Math.max(0,Math.min(100,Number(v)||0));
 const setBar=(id,v)=>{$(id).style.width=value(v)+'%'};
 setBar('#arenaPlayerHealth',a.hp);setBar('#arenaEnemyHealth',b.hp);
 setBar('#arenaPlayerFocus',a.focus);setBar('#arenaEnemyFocus',b.focus);
 $('#arenaPlayerHP').textContent=Math.ceil(value(a.hp));$('#arenaEnemyHP').textContent=Math.ceil(value(b.hp));
 $('#arenaPlayerRounds').textContent='●'.repeat(a.wins||0)+'○'.repeat(Math.max(0,2-(a.wins||0)));
 $('#arenaEnemyRounds').textContent='●'.repeat(b.wins||0)+'○'.repeat(Math.max(0,2-(b.wins||0)));
 const stance=f=>f.guardLevel==='low'?'LOW GUARD':f.guardLevel==='high'||f.guard?'HIGH GUARD':f.crouch?'CROUCH':f.down>0||f.ko?'DOWN':f.stun>0?'HITSTUN':f.action?friendlyMove(f.action.kind).toUpperCase():'READY';
 $('#arenaPlayerStance').textContent=stance(a);$('#arenaEnemyStance').textContent=stance(b);
 $('#arenaPlayerStance').dataset.guard=a.guardLevel||'';$('#arenaEnemyStance').dataset.guard=b.guardLevel||'';
 const away=(a.forwardSign??(a.x<b.x?1:-1))>0?'←':'→',toward=away==='←'?'→':'←';
 $('#arenaDirection').textContent=away+' BACK / BLOCK · '+toward+' MOVE IN';
 $('#arenaRound').textContent='ROUND '+(s.round||1);$('#arenaTimer').textContent=String(Math.max(0,Math.ceil(s.timer??45))).padStart(2,'0');
 const showAnnouncement=s.phase!=='matchEnd'&&(s.phase==='intro'||s.phase==='roundEnd'||s.announcementTime>0&&!!s.announcement);
 $('#arenaAnnouncement').textContent=showAnnouncement?(s.announcement||s.message||(s.phase==='intro'?'GET READY':'ROUND OVER')):'';
 $('#arenaAnnouncement').hidden=!showAnnouncement;
 const combo=typeof s.combo==='number'?s.combo:(a.combo||0);
 $('#arenaCombo').textContent=combo>1?combo+' HIT COMBO':'';
 let route=s.comboMoves??a.comboMoves??s.comboRoute??a.comboRoute??[];if(typeof route==='string')route=route.split(/[→,|]+/).filter(Boolean);
 $('#arenaChain').textContent=combo>0&&Array.isArray(route)?route.map(x=>friendlyMove(typeof x==='string'?x:x.kind)).join('  →  '):'';

 $('#arenaStatus').textContent=s.phase==='fight'&&feedbackTime>0?feedback:'';
 const done=s.phase==='matchEnd';
 $('#arenaResult').hidden=!done;
 if(done){$('#arenaResultTitle').textContent=s.winner==='player'?'WILL WINS!':s.winner==='draw'?'DRAW':'CHALLENGER WINS';$('#arenaResultText').textContent=(a.wins||0)+' – '+(b.wins||0)+'  ·  '+(s.winner==='player'?'That haircut has been avenged.':'The hair grows back. The pride takes longer.');}
}
function toggleMoves(force){
 const open=force===undefined?!movesOpen:!!force;
 if(open&&(!inFight||combat.state?.phase==='matchEnd'))return;
 movesOpen=open;$('#arenaMoveList').hidden=!open;$('#arenaMoves').setAttribute('aria-expanded',String(open));
 keys.clear();combat.clearKeys();
 if(open)$('#arenaCloseMoves').focus();else if(inFight)$('#arenaMoves').focus();
}
function startEncounter(n){
 if(!active||inFight||!n||n.cooldown>0)return false;
 encounter=n;inFight=true;movesOpen=false;$('#arenaMoveList').hidden=true;keys.clear();matchResult=null;feedback="";feedbackTime=0;arena.reset();combat.start({...n});
 $('body').classList.add('arena-mode');$('#arenaResult').hidden=true;$('#arenaAnnouncement').hidden=false;arenaHud();return true
}
function rematch(){if(!inFight||!encounter)return;toggleMoves(false);arena.reset();matchResult=null;combat.start({...encounter});$('#arenaResult').hidden=true;arenaHud()}
function returnFromBattle(count=true){
 if(!inFight)return;toggleMoves(false);
 if(count&&combat.state.phase==='matchEnd'&&combat.state.winner==='player')score++;
 if(encounter){encounter.cooldown=11;let dx=p.x-encounter.x,dz=p.z-encounter.z,d=Math.hypot(dx,dz)||1;move(p,p.x+dx/d*1.6,p.z+dz/d*1.6)}
 grace=1.8;inFight=false;matchResult=null;keys.clear();combat.clearKeys();$('body').classList.remove('arena-mode');$('#arenaResult').hidden=true;$('#streetHint').textContent=count?'Bump into someone else for another fight.':'Back on the street.';hud();
}
function chooseNearby(range=1.12){return npcs.filter(n=>n.cooldown<=0&&Math.hypot(n.x-p.x,n.z-p.z)<range).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]}
function act(kind){if(inFight){if(!movesOpen){const key={punch:'a',kick:'d',grapple:'g',focus:'f'}[kind];if(key){combat.input(key,true,false);combat.input(key,false,false)}else combat.attack(kind)}}else if(grace<=0)startEncounter(chooseNearby())}
function punch(){act('punch')}function kick(){act('kick')}function grapple(){act('grapple')}function focus(){act('focus')}
function dash(){if(inFight){if(!movesOpen)combat.dash();}else if(active&&dashTime<=0)dashTime=.22}
function guard(held){if(inFight&&!movesOpen)combat.input('s',held,false)}
function input(e,pressed){
 const k=e.key.toLowerCase(),control=['a','d','g','s','f','q','e','m','arrowup','arrowdown','arrowleft','arrowright',' ','shift','c'].includes(k);
 if(!control)return false;e.preventDefault();
 if(inFight){if(k==='m'&&pressed&&!e.repeat){toggleMoves();return true}if(!movesOpen)combat.input(k,pressed,!!e.repeat);return true}
 if(pressed){keys.add(k);if(k==='shift'&&!e.repeat)dash();if(k==='c'&&!e.repeat)setCamera();if(['a','d','g',' '].includes(k)&&!e.repeat)punch()}else keys.delete(k);
 return true
}
function hold(k,pressed){if(inFight){if(!movesOpen)combat.input(k,pressed,false);return}if(pressed)keys.add(k);else keys.delete(k)}
function step(dt){
 if(!active)return;if(inFight){if(movesOpen)return;feedbackTime=Math.max(0,feedbackTime-dt);combat.step(dt);arenaHud();return}
 clock+=dt;grace=Math.max(0,grace-dt);dashTime=Math.max(0,dashTime-dt);
 let x=(keys.has('arrowright')?1:0)-(keys.has('arrowleft')?1:0),z=(keys.has('arrowdown')?1:0)-(keys.has('arrowup')?1:0),d=Math.hypot(x,z);
 if(d){p.angle=Math.atan2(x,z);let speed=dashTime?9:4.1;move(p,p.x+x/d*speed*dt,p.z+z/d*speed*dt);p.phase+=dt*(dashTime?18:11);p.walk=mix(p.walk,1,Math.min(1,dt*12))}
 else if(dashTime)move(p,p.x+Math.sin(p.angle)*9*dt,p.z+Math.cos(p.angle)*9*dt);
 else p.walk=mix(p.walk,0,Math.min(1,dt*10));
 for(let i=0;i<npcs.length;i++){let n=npcs[i];n.cooldown=Math.max(0,n.cooldown-dt);
  if(rand()<dt*.26)n.angle+=(rand()-.5)*2.6;
  let xx=n.x+Math.sin(n.angle)*.68*dt,zz=n.z+Math.cos(n.angle)*.68*dt;if(!canMove(xx,zz))n.angle+=2.6;else move(n,xx,zz);n.walk=.55;n.phase+=dt*7;
  for(let j=0;j<i;j++){let o=npcs[j],sx=n.x-o.x,sz=n.z-o.z,m=Math.hypot(sx,sz);if(m>.01&&m<.65)move(n,n.x+sx/m*(.65-m)*.5,n.z+sz/m*(.65-m)*.5)}
 }
 if(grace<=0){const n=chooseNearby(.80);if(n)startEncounter(n)}
}
function renderPerson(a,isWill){
 const ground=a.z<-5.6?.12:a.z>6.0?.15:0,width=isWill?1.03:a.width,height=isWill?1.02:a.height;
 const root=mul(mul(model([a.x,ground-.041,a.z]),yaw(a.angle)),model([0,0,0],[width,height,1]));
 draw(sphere,model([a.x,ground+.014,a.z],[.37*width,.012,.27]),'#3d4344',.02);
 crowd.render(a,isWill,root,'punch',0,.3);
 if(!isWill&&a.cooldown<=0&&Math.hypot(p.x-a.x,p.z-a.z)<3.0){
  const y=ground+2.29*height+.045*Math.sin(clock*4);draw(cube,mul(model([a.x,y,a.z],[.066,.066,.066]),yaw(clock*1.6)),'#f6d98c',.3)
 }
}
function render(){
 if(inFight){arena.render(combat.state);return}
 let camera=overhead?[p.x,15.2,p.z+6.8]:[p.x,5.5,p.z+8.0],target=[p.x,overhead?.1:.90,p.z-.75];
 beginView(camera,target,overhead?44:52);
 for(const o of env)draw(o.m,o.M,o.color,o.gloss,o.texture);
 for(const n of npcs)if(streetVisible(n.x,n.z))renderPerson(n,false);
 renderPerson(p,true);
}
return {get active(){return active},get fighting(){return inFight},get movesOpen(){return movesOpen},get state(){return {p,npcs,score,overhead,inFight,combat:inFight?combat.state:null}},combat,enter,leave,setCamera,punch,kick,grapple,focus,dash,guard,input,hold,clearKeys(){keys.clear();combat.clearKeys()},step,render,startEncounter,rematch,returnFromBattle,toggleMoves}
};
