/* The Night Shift: original, hand-built rooftop fighting stage.
   All geometry and textures are generated locally. No external assets. */
window.createArenaRenderer=function(api){
  "use strict";
  const {crowd,sphere,cube,cylinder,model,mul,yaw,draw,basisFor,beginView,textureFromCanvas,canvas}=api;
  const TAU=Math.PI*2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const mix=(a,b,t)=>a+(b-a)*t;
  const between=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
  const unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
  let seed=38896;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const env=[],glow=[],effects=[];
  const add=(mesh,pos,size,color,gloss=.08,rotation=0,texture=null,list=env)=>{
    list.push({mesh,M:mul(model(pos),mul(yaw(rotation),model([0,0,0],size))),color,gloss,texture});
  };
  const box=(p,s,c,g,r,t)=>add(cube,p,s,c,g,r,t);
  const tube=(p,s,c,g)=>add(cylinder,p,s,c,g);
  const light=(p,s,c)=>add(cube,p,s,c,.01,0,null,glow);
  const stroke=(p,q,w,c,gloss=.1,list=env)=>{
    const d=q.map((v,i)=>v-p[i]),l=Math.hypot(...d);
    list.push({mesh:cube,M:model(between(p,q,.5),[w,l*.5,w],basisFor(d)),color:c,gloss});
  };
  function fillGradient(c,x1,y1,x2,y2,stops){
    let g=c.createLinearGradient?.(x1,y1,x2,y2);
    if(g&&typeof g.addColorStop==='function'){
      for(const [n,col] of stops)g.addColorStop(n,col);
      c.fillStyle=g;
    }else c.fillStyle=stops[0][1];
  }
  // Backdrop is painted procedurally: twilight gradient, clouds and a distant moon.
  const skyTex=textureFromCanvas(c=>{
    fillGradient(c,0,0,0,512,[[0,'#132a42'],[.5,'#43506d'],[.82,'#92717a'],[1,'#e6a46e']]);
    c.fillRect(0,0,512,512);
    for(let j=0;j<95;j++){
      const x=rand()*512,y=rand()*265,s=.35+rand()*1.35;
      c.fillStyle=['#859fb5','#8a9fbb','#b0bac8','#d8d5d3'][j%4];c.globalAlpha=.22+rand()*.3;c.fillRect(x,y,s,s);
    }c.globalAlpha=1;
    c.fillStyle='#e3e1c2';c.beginPath();c.arc(376,106,26,0,TAU);c.fill();
    c.fillStyle='#9bafbe';c.globalAlpha=.13;c.beginPath();c.arc(369,103,19,0,TAU);c.fill();c.globalAlpha=1;
    for(let j=0;j<55;j++){
      let y=211+rand()*280,x=rand()*512;
      c.fillStyle=['#394861','#826c76','#be8c81'][j%3];c.globalAlpha=.12+rand()*.12;c.fillRect(x,y,18+rand()*180,1+rand()*5);
    }
    c.globalAlpha=1;
  });
  const buildingTex=textureFromCanvas(c=>{
    c.fillStyle='#192b40';c.fillRect(0,0,512,512);
    for(let i=0;i<12;i++){
      c.fillStyle=i%2?'#25374a':'#1c2c3d';c.fillRect(i*44,0,25,512);
      for(let j=0;j<21;j++){
        const x=i*44+7,y=j*25+4,d=rand();
        c.fillStyle=d>.72?'#d8aa67':d>.45?'#6e9eb3':d>.18?'#3a4c5d':'#1c202d';
        c.fillRect(x,y,22,12);c.fillStyle='#25475b';c.fillRect(x+10,y,2,12);
        if(d>.73){c.fillStyle='#f5cf8f';c.fillRect(x+3,y+2,5,7)}
      }
    }
    c.fillStyle='#638092';c.fillRect(0,0,512,5);c.fillRect(0,507,512,5);
  });
  const floorTex=textureFromCanvas(c=>{
    c.fillStyle='#7c8586';c.fillRect(0,0,512,512);
    for(let k=0;k<1900;k++){
      c.fillStyle=['#424b4f','#a5afb1','#646e72','#8e9593'][k%4];c.globalAlpha=.06+rand()*.18;
      c.fillRect(rand()*512,rand()*512,1+rand()*9,1+rand()*3);
    }c.globalAlpha=1;
    for(let k=0;k<120;k++){
      const x=rand()*512,y=rand()*512;
      c.strokeStyle=k%2?'#b1b9b7':'#384f55';c.globalAlpha=.15;c.lineWidth=.5+rand();
      c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*16-8,y+rand()*24-12);c.stroke();
    }c.globalAlpha=1;
    c.strokeStyle='#4f6165';c.lineWidth=3;c.strokeRect(1.5,1.5,509,509);
    c.strokeStyle='#9aa8a9';c.lineWidth=1;c.strokeRect(6,6,500,500);
    for(let y of [10,502])for(let x of [10,502]){
      c.fillStyle='#515d5e';c.beginPath();c.arc(x,y,3.5,0,TAU);c.fill();
      c.fillStyle='#9eaaa9';c.fillRect(x-2,y-1,3,1);
    }
  });
  const arenaMark=textureFromCanvas(c=>{
    c.fillStyle='#7b8385';c.fillRect(0,0,512,512);
    for(let j=0;j<900;j++){c.globalAlpha=.10;c.fillStyle=j%2?'#a9b0ad':'#536569';c.fillRect(rand()*512,rand()*512,2+rand()*7,1+rand()*5)}c.globalAlpha=1;
    c.strokeStyle='#c8d1ce';c.lineWidth=5;c.beginPath();c.arc(256,256,200,0,TAU);c.stroke();
    c.strokeStyle='#50767f';c.lineWidth=2;c.beginPath();c.arc(256,256,189,0,TAU);c.stroke();
    c.strokeStyle='#c7c9b2';c.lineWidth=12;
    for(let i=0;i<4;i++){c.beginPath();c.arc(256,256,216,i*Math.PI/2+.07,(i+1)*Math.PI/2-.07);c.stroke()}
    c.fillStyle='#b8d9d5';c.beginPath();c.moveTo(105,190);c.lineTo(226,190);c.lineTo(255,255);c.lineTo(286,190);c.lineTo(407,190);c.lineTo(321,330);c.lineTo(281,330);c.lineTo(255,285);c.lineTo(229,330);c.lineTo(189,330);c.closePath();c.fill();
    c.textAlign='center';c.font='bold 24px Arial';c.fillStyle='#435b65';c.fillText('NIGHT SHIFT',256,367);
  });
  const signTex=textureFromCanvas(c=>{
    c.fillStyle='#152d3d';c.fillRect(0,0,512,512);
    c.strokeStyle='#529ba9';c.lineWidth=6;c.strokeRect(14,14,484,484);
    c.strokeStyle='#7fb8be';c.lineWidth=2;c.strokeRect(25,25,462,462);
    c.fillStyle='#cae7e6';c.font='900 86px Arial';c.textAlign='center';c.fillText('NIGHT',256,200);c.fillText('SHIFT',256,295);
    c.fillStyle='#f4b378';c.font='bold 34px Arial';c.fillText('ROOFTOP ARENA',256,359);
    c.fillStyle='#9bc5cb';c.font='bold 20px Arial';c.fillText('AFTER HOURS • EST. 1996',256,402);
    c.fillStyle='#edb474';c.fillRect(40,55,432,5);c.fillRect(40,453,432,5);
  });
  const cautionTex=textureFromCanvas(c=>{
    c.fillStyle='#283e48';c.fillRect(0,0,512,512);
    c.fillStyle='#f0b576';
    for(let i=-3;i<11;i++){let x=i*98;c.beginPath();c.moveTo(x,0);c.lineTo(x+48,0);c.lineTo(x-76,512);c.lineTo(x-124,512);c.closePath();c.fill()}
  });
  function building(x,z,w,h,d,c){
    box([x,h/2-3,z],[w,h/2,d],c,.05,0,buildingTex);
    box([x,h-3+.055,z],[w+.1,.055,d+.1],'#506777');
    if(rand()>.6){
      box([x,h-2.78,z],[w*.35,.22,d*.65],'#354956');
      tube([x,h-2.3,z],[.035,.48,.035],'#697d85');
      light([x,h-1.82,z],[.05,.05,.05],'#eaa27c');
    }
  }
  function build(){
    box([0,8,-40],[39,17,.08],'#ffffff',.02,0,skyTex);
    // Several parallax layers of buildings, laid well behind the arena rail.
    for(let i=0;i<22;i++){const w=.9+rand()*1.4;building(-43+i*4.05,-29-rand()*6,w,5+rand()*10,1+rand()*.8,'#a4b6c5')}
    for(let i=0;i<15;i++){const w=1.4+rand()*.6;building(-31+i*4.3,-19-rand()*3,w,3+rand()*7.5,.9+rand()*.9,'#819bab')}
    // Rooftop deck under the actual combat floor.
    box([0,-.19,.4],[16,.19,7.5],'#55656e',.18);
    for(let x=-14;x<14;x+=2)for(let z=-5;z<7;z+=2)
      box([x+1,-.032,z+1],[.995,.026,.995],'#bfc3c0',.26,0,floorTex);
    // Original platform emblem and grippy lane, flush to the ground.
    box([0,-.001,0],[1.60,.006,1.60],'#dcddd5',.14,0,arenaMark);
    for(const xx of [-5.25,5.25]){
      box([xx,-.005,0],[.12,.006,2.41],'#c0c0b5',.1,0,cautionTex);
      box([xx,-.006,0],[.04,.006,2.45],xx<0?'#78d5e6':'#e9a478',.1);
    }
    for(const zz of [-2.40,2.40]){
      box([0,-.006,zz],[5.36,.009,.045],'#c6d3cf',.08);
      box([0,-.003,zz+(zz<0?-.15:.15)],[5.36,.005,.037],'#506c76',.08);
    }
    // Flared corners and color-coded start lines.
    for(const side of [-1,1]){
      let color=side<0?'#70c8dd':'#eda572';
      for(const z of [-2.2,2.2]){
        stroke([side*4.97,.008,z],[side*4.72,.008,z-sign(z)*.22],.035,color,.06);
      }
      box([side*2.40,.006,0],[.08,.009,.75],color,.05);
      box([side*2.40,.007,0],[.36,.01,.03],color,.05);
    }
    // Background structure: brushed-steel rail, neon strips, diagonal supports.
    box([0,.19,-4.35],[15.7,.19,.16],'#485c69',.16);
    box([0,.41,-4.31],[15.7,.04,.11],'#b5bac0',.2);
    box([0,1.06,-4.35],[15.7,.055,.075],'#7894a2',.22);
    for(let x=-15;x<=15;x+=1.5){
      box([x,.73,-4.35],[.04,.44,.055],'#7d929b',.25);
      box([x,.43,-4.24],[.08,.02,.07],'#617685');
    }
    for(let side of [-1,1]){
      const c=side<0?'#44b8cf':'#fa9864',p=side<0?'#22576d':'#744d42';
      light([side*7.8,.54,-4.15],[7.7,.018,.02],c);
      box([side*7.8,.53,-4.185],[7.7,.07,.036],p,.2);
      const x=side*5.85;
      box([x,1.85,-5.0],[.105,1.85,.105],'#405968',.18);
      box([x,.10,-4.92],[.42,.10,.42],'#8c9a9e',.16);
      box([x,3.69,-4.97],[.52,.115,.28],'#233745',.2);
      light([x,3.56,-4.84],[.4,.05,.12],c);
      box([x,1.74,-4.88],[.17,.52,.03],p,.05);
      light([x,1.74,-4.83],[.075,.44,.02],c);
      // Ventilation stacks and a small cable reel, deep in the scene.
      for(let j=0;j<3;j++){
        let xx=side*(7.15+j*1.18);
        box([xx,.37,-6.08],[.48,.37,.38],'#60717a',.17);
        for(let k=0;k<4;k++)box([xx,.22+k*.13,-5.68],[.43,.024,.016],'#253c4b',.02);
        box([xx,.75,-6.08],[.52,.05,.43],'#8c9aa1',.22);
      }
    }
    // Elevated central sign, framed in luminous metal rather than billboard overlays.
    box([0,2.63,-5.10],[1.93,1.13,.13],'#173640',.12);
    box([0,2.63,-4.95],[1.85,1.05,.025],'#ffffff',.03,0,signTex);
    light([0,3.785,-4.95],[1.96,.025,.04],'#68cad5');
    light([0,1.475,-4.95],[1.96,.025,.04],'#e9a87b');
    for(const s of [-1,1])light([s*1.94,2.63,-4.95],[.022,1.15,.04],'#80b8c1');
    stroke([-1.8,1.6,-5.2],[-2.38,0,-5.2],.07,'#4a6370',.2);
    stroke([1.8,1.6,-5.2],[2.38,0,-5.2],.07,'#4a6370',.2);
    // Small rooftop props tucked to the edges; no foreground geometry can block fighters.
    for(const s of [-1,1]){
      box([s*7.1,-.005,1.2],[.43,.008,.82],'#3e5965',.11,0,cautionTex);
      box([s*9.25,.26,-3.1],[.52,.26,.50],'#46616f',.16);
      box([s*9.25,.55,-3.1],[.57,.05,.55],'#657f88');
      box([s*9.25,.25,-2.59],[.35,.13,.01],'#273d48',.13);
    }
  }
  function sign(x){return x<0?-1:1}
  build();
  // Combat effects share the fighters' depth coordinates. Guard stance and
  // action trails are drawn from simulation state, not key presses.
  let lastState=null,viewX=0,viewZ=0,viewD=8,viewY=1.2,lastClock=0,shake=0,
    flash=0,flashColor='#fff3c9',initialized=false,lastRound=0,winPulse=0,
    cameraKick=0,cameraLift=0,cameraPush=0,finishAge=0,finishWinner=null;
  const isSlap=k=>/slap|backhand/i.test(k||'');
  const isKick=k=>/kick/i.test(k||'');
  const levelOf=e=>e?.level||e?.hitLevel||(/low/i.test(e?.kind||'')?'low':/rising|high|slapLeft|slapRight|backhand/i.test(e?.kind||'')?'high':'mid');
  const guardOf=a=>a.guardLevel||(a.guard?(a.crouch?'low':'high'):null);
  const actorOf=(id,state=lastState)=>state?.[id==='player'?'player':'enemy'];
  const add3=(p,q)=>p.map((v,i)=>v+q[i]);
  const scale3=(p,s)=>p.map(v=>v*s);
  function reset(){
    effects.length=0;lastState=null;viewX=0;viewZ=0;viewD=8;viewY=1.2;lastClock=0;shake=flash=winPulse=0;
    cameraKick=cameraLift=cameraPush=finishAge=0;finishWinner=null;initialized=false;lastRound=0;
  }
  // Forward is relative to the current matchup. Trails and guard planes
  // therefore flip correctly on a side switch or sidestep.
  function facing(a,b){
    const d=[(b?.x??a.x+1)-a.x,0,(b?.z??a.z)-a.z];
    const f=Math.hypot(...d)>.01?unit(d):[Math.sin(a.angle||0),0,Math.cos(a.angle||0)];
    return {forward:f,across:[f[2],0,-f[0]]};
  }
  function ribbon(p,q,width,col,depth=width){
    const d=q.map((v,i)=>v-p[i]),l=Math.hypot(...d);
    if(l<.001||width<.0005)return;
    draw(cube,model(between(p,q,.5),[width,l*.52,depth],basisFor(d)),col,.04);
  }
  function ringAt(pos,rx,ry,width,col,segments=12,plane='vertical',portion=1,offset=0,axis=[1,0,0]){
    let step=TAU*portion/segments;
    for(let i=0;i<segments;i++){
      let a=offset+i*step,b=a+step*.80;
      const pt=t=>plane==='ground'?[pos[0]+Math.cos(t)*rx,pos[1],pos[2]+Math.sin(t)*ry]:
        [pos[0]+axis[0]*Math.cos(t)*rx,pos[1]+Math.sin(t)*ry,pos[2]+axis[2]*Math.cos(t)*rx];
      ribbon(pt(a),pt(b),width,col,width*.72);
    }
  }
  function hitPosition(e){
    const target=actorOf(e.defender||e.target),rawY=levelOf(e)==='low'?.43:levelOf(e)==='high'?1.68:1.18;
    const y=Number.isFinite(e.y)?e.y:(target?.crouch?rawY*.79:rawY);
    if(Number.isFinite(e.x)&&Number.isFinite(e.z))return [e.x,y,e.z];
    return target?[target.x,y,target.z]:[viewX,y,viewZ];
  }
  function burst(e,p,power,guard,palette){
    const source=actorOf(e.attacker),target=actorOf(e.defender||e.target);
    const {forward,across}=source?facing(source,target||{x:p[0],z:p[2]}):{forward:[1,0,0],across:[0,0,1]};
    const slap=isSlap(e.kind)||(e.attacker==='player'&&/punch|uppercut/i.test(e.kind||''));
    const counter=!!(e.counter||e.counterHit||e.punish||e.punishHit),combo=Math.min(5,Number(e.combo)||0);
    const count=guard?9:Math.floor(11+power*6+combo*.7);
    // Flattened directional spark fan follows the strike rather than a
    // generic spherical explosion. Downward kicks produce lower debris.
    let side=e.side===-1||e.side==='left'||e.kind==='slapLeft'||e.kind==='backhand'?-1:1;
    for(let j=0;j<count;j++){
      const ang=(rand()-.5)*Math.PI*1.7;
      const vertical=isKick(e.kind)?Math.sin(ang)*.48:Math.sin(ang)*.94;
      const sweep=slap?side*(.1+rand()*.75):0;
      const v=unit(add3(add3(scale3(forward,Math.cos(ang)*.75+.35),scale3(across,sweep+(rand()-.5)*.58)),[0,vertical,0]));
      let speed=(2.1+rand()*3.55)*power;
      effects.push({kind:'spark',pos:p.slice(),vel:scale3(v,speed),life:.16+rand()*.23,max:.39,col:palette[j%palette.length],
        size:.012+rand()*.025,tail:.09+rand()*.20});
    }
    effects.push({kind:'ring',pos:p.slice(),life:guard?.25:.29,max:guard?.25:.29,col:palette[0],size:guard?.60:slap?.86:1.05,segments:guard?12:10,squash:slap?.82:1});
    effects.push({kind:'core',pos:p.slice(),life:.085,max:.085,col:'#fff8ed',size:.115*power});
    if(slap&&!guard){
      // Curved, comic open-hand snap lines: flash twice on the striking
      // side instead of resembling a fist explosion; no blood.
      effects.push({kind:'snap',pos:p.slice(),life:.30,max:.30,col:palette[0],side,forward,across,
        size:.62*power,rising:/rising|uppercut/i.test(e.kind),low:levelOf(e)==='low'});
    }
    if(!guard&&(power>1.45||counter||combo>=3))effects.push({kind:'ring',pos:p.slice(),life:.38,max:.38,col:palette[1],size:1.22,segments:14,squash:.77});
    if(!guard&&(isKick(e.kind)&&levelOf(e)==='low'||e.kind==='grapple')){
      effects.push({kind:'groundRing',pos:[p[0],.048,p[2]],life:.40,max:.40,col:palette[1],size:1.12,segments:16});
    }
    cameraKick=clamp(cameraKick+forward[0]*(guard?.027:.085)*power,-.24,.24);
    cameraLift=clamp(cameraLift+(levelOf(e)==='low'?-.026:.035)*power,-.08,.12);
    if(!guard)cameraPush=Math.max(cameraPush,(counter?.12:.06)+(power>1.4?.10:0)+combo*.013);
    shake=Math.max(shake,(guard?.026:slap?.05:.075)*power);
    flash=guard?.048:.095;flashColor=palette[0];
  }
  function event(e){
    const type=String(e?.type||'').toLowerCase();
    if(type==='start'){reset();return}
    if(type==='round'&&e.phase==='intro'){
      effects.length=0;finishAge=winPulse=cameraKick=cameraLift=cameraPush=0;finishWinner=null;return;
    }
    if(type==='roundend'||type==='ko'||type==='match'||type==='matchend'||(type==='round'&&e.phase==='roundEnd')){
      shake=Math.max(.095,shake);winPulse=.65;finishAge=.001;
      finishWinner=e.winner||finishWinner||null;
      const a=actorOf(finishWinner);
      if(a){
        effects.push({kind:'groundRing',pos:[a.x,.048,a.z],life:.80,max:.80,col:'#f9dca0',size:1.35,segments:24});
      }
      return;
    }
    if(type==='attack'&&e.kind==='focus'){
      const p=hitPosition(e);p[1]=.055;
      effects.push({kind:'groundRing',pos:p.slice(),life:.52,max:.52,col:'#9ce6ff',size:1.65,segments:20});
      p[1]=1.0;effects.push({kind:'ring',pos:p.slice(),life:.36,max:.36,col:'#b8f5ff',size:.9,segments:15});return;
    }
    if(type==='dash'){
      const a=actorOf(e.attacker),p=[e.x??a?.x??0,.06,e.z??a?.z??0];
      effects.push({kind:'groundRing',pos:p,life:.22,max:.22,col:'#b7d8dd',size:.55,segments:10});return;
    }
    if(type!=='hit'&&type!=='block'&&type!=='blocked'&&type!=='guard')return;
    const block=type!=='hit'||e.blocked,p=hitPosition(e);
    const counter=!!(e.counter||e.counterHit||e.punish||e.punishHit);
    const power=block?.64:clamp(Number(e.damage??e.power??12)/18,.68,1.7)+(counter?.18:0);
    const lowGuard=levelOf(e)==='low'||e.guardLevel==='low';
    const palette=block?(lowGuard?['#88e2c2','#cefff2','#fcfff1']:['#88cbfb','#b8f9ff','#ffffff']):
      e.kind==='focus'?['#a3f5ff','#ddf6fa','#fff1c9']:e.kind==='grapple'?['#bc9ce5','#e9d6ff','#fff0e1']:
      counter?['#ffb45b','#ffe7a9','#fff9dd']:isSlap(e.kind)?['#ffba86','#ffdcaa','#fff7db','#ffebd2']:
      ['#ffad7d','#ffd58a','#fff5d8','#fffafd'];
    burst(e,p,power,block,palette);
    if(effects.length>150)effects.splice(0,effects.length-150);
  }
  // Strike arcs are built in world coordinates each frame, following current
  // lateral/directional hand motion. They begin just before contact.
  function actionTrail(a,other){
    const act=a.action,k=act?.kind;
    if(!act||!(isSlap(k)||isKick(k)||k==='focus'||k==='punch'||k==='uppercut'))return;
    let elapsed=Number(act.elapsed)||0,duration=Number(act.duration)||1;
    const startup=Number(act.startup)||duration*.34;
    const active=Number(act.active)||Math.max(.08,duration*.18);
    const t=(elapsed-startup)/active;
    if(t<-.55||t>2.05)return;
    const fade=clamp((2.05-t)*.75,0,1)*clamp((t+.55)*3,0,1);
    if(fade<.01)return;
    let {forward,across}=facing(a,other);
    if(Number.isFinite(act.dx)&&Number.isFinite(act.dz)&&Math.hypot(act.dx,act.dz)>.01){forward=unit([act.dx,0,act.dz]);across=[forward[2],0,-forward[0]]}
    const low=/low/i.test(k),riser=/rising|uppercut/i.test(k),slap=isSlap(k)||k==='punch'||k==='uppercut',kick=isKick(k);
    const side=k==='slapLeft'||k==='backhand'?-1:act.side==='left'||act.side===-1?-1:1;
    const h=low?(kick?.37:.62):riser?1.28:kick?1.08:1.48;
    const y=h*(a.height||1)*(a.crouch?.83:1),radius=slap?.58:kick?.72:.70;
    const end=clamp((t+.55)/1.41,0,1),start=Math.max(0,end-.64);
    const point=u=>{
      const ang=(u-.50)*2.60;
      const reach=radius*(.80+.20*Math.sin(u*Math.PI));
      const v=add3(scale3(forward,Math.cos(ang)*reach+.13),scale3(across,Math.sin(ang)*reach*side));
      return [a.x+v[0],y+(riser?(u-.45)*.78:low?-.13*u:Math.sin(u*Math.PI)*.11),a.z+v[2]];
    };
    const col=k==='focus'?'#abe9fc':kick?'#f3b880':side<0?'#ffe0ac':'#ffbd8c';
    for(let i=0;i<8;i++){
      const u=mix(start,end,i/8),v=mix(start,end,(i+1)/8),p=point(u),q=point(v);
      const w=(.005+(i+1)/8*.021)*fade;
      ribbon(p,q,w,col,w*.68);
      if(i>=4)ribbon([p[0],p[1]-.031,p[2]],[q[0],q[1]-.031,q[2]],w*.34,'#fff9df',w*.22);
    }
  }
  function guardTrail(a,other){
    const level=guardOf(a);
    if(!level)return;
    const low=level==='low',f=facing(a,other).forward;
    const color=low?'#83cfb9':'#88bdd9';
    // Small floor brackets and a thin forward-facing guard arc indicate
    // stance without enclosing the body in opaque VFX.
    const y=(low?.58:1.30)*(a.height||1),p=[a.x+f[0]*.42,y,a.z+f[2]*.42];
    ringAt(p,.36,low?.24:.41,.013,color,9,'vertical',.49,.17,[f[2],0,-f[0]]);
    ringAt([a.x,.043,a.z],.46,.33,.016,color,8,'ground',.38,Math.atan2(f[2],f[0])-1.13);
  }
  function drawEffect(e,dt){
    let f=clamp(e.life/e.max,0,1),age=1-f;
    if(e.kind==='spark'){
      e.pos=e.pos.map((x,i)=>x+e.vel[i]*dt);e.vel[1]-=dt*4.1;
      const speed=Math.hypot(...e.vel);
      if(speed>.004){
        const size=e.size*f;
        draw(cube,model(e.pos,[size,Math.max(.009,e.tail*f),size],basisFor(e.vel)),e.col,.11);
        if(f>.45)draw(cube,model(e.pos.map((x,i)=>x+e.vel[i]*.01),[size*.53,.025,size*.53],basisFor(e.vel)),'#fff5dd',.05);
      }
    }else if(e.kind==='groundRing'){
      const radius=e.size*(.20+.80*age);
      ringAt([e.pos[0],.048,e.pos[2]],radius,radius,.019*f,e.col,e.segments,'ground');
    }else if(e.kind==='ring'){
      const radius=e.size*(.15+.85*age);
      ringAt([e.pos[0],e.pos[1],e.pos[2]+.025],radius,radius*(e.squash||1),.025*f,e.col,e.segments);
    }else if(e.kind==='snap'){
      const radius=e.size*(.62+.60*age),n=7;
      for(let lane=0;lane<2;lane++){
        const arc=(t)=>{
          const theta=mix(-1.10,1.15,t),s=e.side;
          const v=add3(scale3(e.forward,Math.cos(theta)*radius*.68+age*.15),scale3(e.across,Math.sin(theta)*radius*s));
          return [e.pos[0]+v[0],Math.max(.09,e.pos[1]+(e.rising?(t-.40)*.64:e.low?-.1:.12*Math.cos(theta))+lane*.17),e.pos[2]+v[2]+.045];
        };
        for(let i=0;i<n;i++){
          const p=arc(i/n),q=arc((i+1)/n),w=.026*f*(.45+.55*Math.sin(Math.PI*(i+.5)/n));
          ribbon(p,q,w,lane===0?e.col:'#fff5d9',w*.7);
        }
      }
    }else if(e.kind==='core'){
      let s=e.size*f;
      draw(sphere,model(e.pos,[s,s*.84,s]),e.col,.04);
    }
  }
  function person(a,isWill,other,state){
    const body={...a,fight:true,fightClock:Math.max(0,Number.isFinite(state?.elapsed)?state.elapsed:0)};
    const angle=Number.isFinite(a.angle)?a.angle:Math.atan2(other.x-a.x,other.z-a.z);
    const width=isWill?(a.width||1.03):(a.width||1),height=isWill?(a.height||1.02):(a.height||1);
    let root=mul(model([a.x,-.041,a.z]),yaw(angle));
    root=mul(root,model([0,0,0],[width,height,1]));
    // Layered contact shadows and subtle ring markers clarify both depth
    // lanes and stance even when the fighters stand in front of each other.
    draw(sphere,model([a.x,.014,a.z],[.45*width,.010,.30]),'#354951',.02);
    draw(sphere,model([a.x,.018,a.z],[.31*width,.011,.21]),'#233943',.02);
    ringAt([a.x,.037,a.z],.40*width,.29,.012,isWill?'#ccac77':'#7698ad',12,'ground',.83,.22);
    const action=a.action||null,duration=Number(action?.duration)||1,remaining=action?Math.max(0,duration-(Number(action.elapsed)||0)):0;
    crowd.render(body,isWill,root,action?.kind||'idle',remaining,duration);
    guardTrail(a,other);
    actionTrail(a,other);
  }
  function render(state){
    if(!state?.player||!state?.enemy)return;
    const now=typeof performance!=='undefined'?performance.now():Date.now();
    const dt=lastClock?clamp((now-lastClock)/1000,.001,.065):.025;lastClock=now;
    lastState=state;
    const p=state.player,e=state.enemy,midX=(p.x+e.x)*.5,midZ=(p.z+e.z)*.5;
    const rect=canvas?.getBoundingClientRect?.()||{width:860,height:490};
    const aspect=clamp(rect.width/Math.max(1,rect.height),.7,2.5);
    const fov=40,sep=Math.abs(p.x-e.x),depth=Math.abs(p.z-e.z);
    const minD=Math.max(5.2,(sep+2.2)/(2*Math.tan(fov*Math.PI/360)*aspect))+depth*.46;
    let targetD=Math.max(5.7,minD+.12),targetX=midX,targetZ=midZ,targetY=1.22;
    if(state.phase==='intro')targetD+=.44;
    if(state.phase==='roundEnd'||state.phase==='matchEnd'){
      // Pull slightly into the victorious fighter without losing the downed
      // opponent or obscuring the UI. Camera settles gently after the KO.
      finishAge+=dt;
      const winner=actorOf(finishWinner)||((p.hp??0)>(e.hp??0)?p:e);
      const bias=Math.min(.20,finishAge*.24);
      targetX=mix(midX,winner.x,bias);targetZ=mix(midZ,winner.z,bias*.55);
      targetY=1.07;targetD=Math.max(minD+.14,targetD-.28);
    }
    if(lastRound!==state.round){initialized=false;lastRound=state.round}
    if(!initialized){viewX=midX;viewZ=midZ;viewD=targetD;viewY=1.17;initialized=true}
    const s=1-Math.exp(-7.3*dt);viewX=mix(viewX,targetX,s);viewZ=mix(viewZ,targetZ,s);
    viewD=mix(viewD,Math.max(minD,targetD),s);viewY=mix(viewY,targetY,s);
    // Bounded spring impulse rather than aggressive random camera motion.
    // On mobile, the framing distance takes priority over the impact zoom.
    const tremor=Math.sin(now*.046)*shake;
    const d=Math.max(minD,viewD-cameraPush);
    beginView([viewX+cameraKick+tremor,viewY+d*.183+cameraLift,viewZ+d],
      [viewX+cameraKick*.26,viewY+cameraLift*.35,viewZ],fov);
    for(const o of env)draw(o.mesh,o.M,o.color,o.gloss,o.texture);
    for(const o of glow)draw(o.mesh,o.M,flash>.069?flashColor:o.color,o.gloss,o.texture);
    // Depth testing sorts overlapping sidesteps naturally.
    for(const [actor,isWill,other] of [[p,true,e],[e,false,p]].sort((a,b)=>a[0].z-b[0].z))
      person(actor,isWill,other,state);
    for(let i=effects.length-1;i>=0;i--){
      const f=effects[i];f.life-=dt;
      if(f.life<=0){effects.splice(i,1);continue}
      drawEffect(f,dt);
    }
    shake*=Math.exp(-14*dt);cameraKick*=Math.exp(-13*dt);cameraLift*=Math.exp(-12*dt);
    cameraPush*=Math.exp(-7*dt);flash=Math.max(0,flash-dt);winPulse=Math.max(0,winPulse-dt);
  }
  return {render,event,reset};
};
