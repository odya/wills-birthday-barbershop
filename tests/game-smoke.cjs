const fs=require('fs'),vm=require('vm'),assert=require('assert');
class El {constructor(id=''){this.id=id;this.listeners={};this.style={};this.children=[];this.value='';this.dataset={};this.disabled=false;this.hidden=false;this.width=860;this.height=650;this.parentElement={getBoundingClientRect:()=>({left:0,top:0})};this.classList={add(){},remove(){},toggle(){}};}setAttribute(k,v){this[k]=v}append(x){this.children.push(x)}replaceChildren(){this.children=[]}focus(){}click(){this.onclick?.({target:this})}addEventListener(name,fn){this.listeners[name]=fn}setPointerCapture(){}dispatch(name,e){this.listeners[name]?.(e)}getBoundingClientRect(){return{width:860,height:650,top:0,left:0}}getContext(k){return k==='webgl'?gl:ctx}querySelector(){return new El}toDataURL(){return'data:mock'}}
let el=new Map();let tools=['scissors','clippers','dye','comb','razor'].map(x=>{let e=new El;e.dataset.tool=x;return e});let lever=['open','half','closed'].map(x=>{let e=new El;e.dataset.lever=x;return e});
let ctx=new Proxy({}, {get:(t,k)=>t[k]??(()=>{})});let meshCount=0,draws=0;let gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,getAttribLocation:()=>0,getUniformLocation:()=>0,createBuffer:()=>({}),createTexture:()=>({}),createShader:()=>({}),createProgram:()=>({}),bufferData:(t,a)=>{assert(a.length>0);if(a instanceof Float32Array){assert(a.every(Number.isFinite),'bad vertex');meshCount++}},drawElements:()=>draws++},{get:(t,k)=>k in t?t[k]:String(k).toUpperCase()===k?1:()=>{}});
let document={querySelector:s=>{if(!el.has(s))el.set(s,new El(s));return el.get(s)},querySelectorAll:s=>s==='[data-lever]'?lever:s==='.tool'||s==='[data-tool]'?tools:[],createElement:()=>new El,addEventListener(){},activeElement:new El};
let window={devicePixelRatio:1},self={document,window,console,Math,Array,Number,Float32Array,Uint16Array,Uint8Array,atob,performance:{now:()=>20000},requestAnimationFrame:()=>{},setTimeout:()=>{},Image:class{constructor(){this.naturalWidth=1536;this.naturalHeight=1024}set src(v){assert(v==="slop-gallery.png");this.onload?.()}},globalThis:null};self.globalThis=self;
let source=fs.readFileSync(process.argv[2]||require('path').join(__dirname,'../dist/game3d.js'),'utf8').replace(/\}\)\(\);\s*$/,`globalThis.api={get locks(){return locks},get beard(){return beard},get snips(){return snips},get shaves(){return shaves},gallery,guardLength,drawFrame,project,rotatePoint,rotateDir,isVisible,hairPoint,apply,percentHair,percentBeard,reset,update,setAngle(l){rotation=Math.atan2(-l.normal[0],l.normal[2]);tilt=l.normal[1]>.40?1:0;zoom=tool==='razor'?1:0;drawFrame()},selectTool(t){pickTool(t)},setGuard,setColor(c){color=c;pickTool("dye")},gameState(){return {tool,guard,lever,zoomTarget,wheelTarget,wheelZoom,rotation,targetRotation,tiltTarget,orbiting,historyLength:history.length}},snap,toggleCompare,tickPhysics,crowd,street,frame};})();`);
vm.createContext(self);vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../dist/blender-meshes.js'),'utf8'),self);vm.runInContext(fs.readFileSync(require("path").join(__dirname,"../dist/street-head.js"),"utf8"),self);for(const src of ["street-people.js","street-skin.js","arena-combat.js","arena-render.js","street.js"])vm.runInContext(fs.readFileSync(require("path").join(__dirname,"../dist",src),"utf8"),self);vm.runInContext(source,self,{timeout:20000});let a=self.api;assert(a.locks.length>150);assert(a.beard.length>800);assert(a.guardLength('skin','closed')===0);assert(a.guardLength('2','open')>a.guardLength('2','closed'));a.drawFrame();assert(draws>100);
a.reset();let l=a.locks.find(x=>x.normal[2]>.6);a.setAngle(l);a.snap();let p=a.project(a.rotatePoint(a.hairPoint(l))),before=a.percentHair();for(let i=0;i<4;i++)a.apply(p);assert(a.snips>0&&a.percentHair()>before);let cut=a.percentHair();a.toggleCompare();assert(a.percentHair()===0);a.toggleCompare();assert(a.percentHair()===cut);document.querySelector('#undo').onclick();assert(a.percentHair()===0);
a.reset();a.selectTool('scissors');let gameCanvas=document.querySelector('#chair'),evt=(button,x,y)=>({button,clientX:x,clientY:y,pointerId:1,preventDefault(){this.prevented=true}});let saved=a.gameState(),count=a.snips;
let e=evt(2,420,200);gameCanvas.dispatch('pointerdown',e);assert(e.prevented&&a.gameState().orbiting);gameCanvas.dispatch('pointermove',evt(2,510,250));assert(a.gameState().targetRotation!==saved.targetRotation&&a.gameState().tiltTarget!==saved.tiltTarget);gameCanvas.dispatch('pointerup',evt(2,510,250));assert(!a.gameState().orbiting&&a.snips===count&&a.gameState().historyLength===saved.historyLength);let menu=evt(2,420,200);gameCanvas.dispatch('contextmenu',menu);assert(menu.prevented);
let w={deltaY:-120,deltaMode:0,preventDefault(){this.prevented=true}};
gameCanvas.dispatch('wheel',w);assert(w.prevented&&a.gameState().wheelTarget>0);let oldWheel=a.gameState().wheelTarget;
for(let i=0;i<28;i++)a.frame(20000+i*30);assert(a.gameState().wheelZoom>0);
gameCanvas.dispatch('wheel',{...w,deltaY:120});assert(a.gameState().wheelTarget<oldWheel);
for(let i=0;i<30;i++)gameCanvas.dispatch('wheel',w);assert(a.gameState().wheelTarget===1);
document.querySelector('#frontview').onclick();assert(a.gameState().wheelTarget===0);for(let i=0;i<50;i++)a.frame(21000+i*30);
console.log('Wheel zoom moves smoothly, clamps and resets; no hair is modified.');
console.log('Right-click orbit: yaw and pitch changed; active tool, haircut and undo history preserved.');
a.selectTool('razor');assert(a.gameState().zoomTarget===1);let h=a.beard.find(x=>x.normal[2]>.6);a.setAngle(h);p=a.project(a.rotatePoint(h.root));a.apply(p);assert(a.shaves>0&&a.percentBeard()>0);

// No academy DOM, state, gating or guided actions are left in the actual game.
const html=fs.readFileSync(require('path').join(__dirname,'../dist/index.html'),'utf8');
assert(!/id="(lesson|nextStep|equip|guide)"/.test(html));
assert(!html.includes('Barber academy'));assert(!source.includes('currentStep'));
assert.strictEqual(a.gallery.length,6);assert(fs.existsSync(require('path').join(__dirname,'../dist/slop-gallery.png')));
a.reset();a.setGuard('skin','closed');l=a.locks.find(x=>x.normal[2]>.6);
a.setAngle(l);p=a.project(a.rotatePoint(a.hairPoint(l)));
for(let i=0;i<8;i++){p=a.project(a.rotatePoint(a.hairPoint(l)));a.apply(p)}
assert(l.len<.005,'foil shaver should reach skin');assert(a.percentHair()>0);
a.reset();a.setGuard('4','open');l=a.locks.find(x=>x.normal[2]>.6);a.setAngle(l);
for(let i=0;i<8;i++){p=a.project(a.rotatePoint(a.hairPoint(l)));a.apply(p)}
assert(l.len>=a.guardLength('4','open')-.001,'guard preserves length');assert(l.len<l.orig);
a.reset();a.setColor(3);l=a.locks.find(x=>x.normal[2]>.6);a.setAngle(l);p=a.project(a.rotatePoint(a.hairPoint(l)));a.apply(p);assert(l.color===3);
a.selectTool('comb');a.apply(p);assert(l.comb>0);
a.drawFrame();assert(a.locks.length>420,'fuller hair density');document.querySelector('#finish').onclick();assert(document.querySelector('#grade').textContent.startsWith('Free cut'));
console.log('Validated',meshCount,'meshes;',draws,'draw calls;',a.locks.length,'hair roots;',a.beard.length,'beard hairs; six gallery textures, free-cut guards, foil shaving, dye, comb, compare, undo, finish and camera orbit.');

// Reveal -> encounter map -> collision transition -> dedicated arena -> return.
let oldCut=a.percentHair(),oldDye=a.locks.filter(l=>l.color===3).length;
document.querySelector('#streetEnter').onclick();assert(a.street.active&&!a.street.fighting);
let map=a.street.state;assert(map.npcs.length===18);
for(const n of map.npcs){n.x=14;n.z=13}
a.street.render();let start=map.p.z;a.street.hold('arrowdown',true);for(let i=0;i<12;i++)a.street.step(.05);a.street.hold('arrowdown',false);assert(map.p.z>start);
a.street.setCamera();assert(a.street.state.overhead);a.street.render();
for(let i=0;i<20;i++)a.street.step(.05);
const challenger=map.npcs[0];challenger.x=map.p.x+.57;challenger.z=map.p.z;a.street.step(.05);
assert(a.street.fighting,'walking into a pedestrian must open arena');
let combat=a.street.combat,st=combat.state;assert(st.enemy.name===challenger.name&&st.enemy.skin===challenger.skin);
assert(st.phase==='intro'&&st.player.hp===100&&st.enemy.hp===100);a.street.render();
const step=(seconds)=>{for(let i=0;i<Math.ceil(seconds/.01);i++)a.street.step(.01)};
step(1.90);assert(st.phase==='fight');
const align=(gap=1.1,swapped=false)=>{
 combat.clearKeys();
 let p=st.player,e=st.enemy;for(const f of [p,e]){
 Object.assign(f,{z:0,stun:0,blockstun:0,action:null,guard:false,guardLevel:null,crouch:false,vx:0,vz:0,dash:0,down:0,ko:false,combo:0,comboTime:0,comboRoute:[],comboMoves:[],lastConnectedMove:null,hitFlash:0,blockFlash:0,throwBreak:0});
 }
 p.x=(swapped?1:-1)*gap/2;e.x=-p.x;p.angle=swapped?-Math.PI/2:Math.PI/2;e.angle=-p.angle;e.stun=1.8;st.hitstop=0;st.combo=0;st.comboRoute=[];st.comboMoves=[];
};
const press=k=>{let ev={key:k,preventDefault(){this.prevented=true}};assert(a.street.input(ev,true)&&ev.prevented);a.street.input(ev,false)};
const waitFor=(pred,t=1.2)=>{for(let i=0;i<t*100&&!pred();i++)step(.01);assert(pred(),'timed condition')};
const hold=(k,on)=>a.street.hold(k,on);
// Friendly movement: stop/reverse promptly, keep guard on retreat, and align when approaching.
align(3);let p0=st.player.x;
hold('arrowright',true);step(.20);assert(st.player.x-p0>.60,'fast advance');
hold('arrowleft',true);let p1=st.player.x;step(.20);assert(p1-st.player.x>.48&&st.player.guardLevel==='high','last horizontal key wins; rapid back-guard');
hold('arrowleft',false);p1=st.player.x;step(.16);assert(st.player.x>p1+.42&&st.player.guardLevel===null,'remaining key resumes forward');
hold('arrowright',false);p1=st.player.x;step(.12);assert(Math.abs(st.player.x-p1)<.01,'release stops movement');
align(2.8);st.enemy.z=.95;let depth=Math.abs(st.enemy.z-st.player.z);hold('arrowright',true);step(.33);hold('arrowright',false);assert(Math.abs(st.enemy.z-st.player.z)<depth-.35,'automatically follow the opponent depth while moving forward');
align(3);hold('arrowup',true);step(.24);hold('arrowup',false);assert(st.player.z<-.55,'manual depth sidestep remains free');
align(3);hold('e',true);step(.24);hold('e',false);assert(st.player.z>.55,'manual near-depth sidestep remains free');
align(3,true);p0=st.player.x;hold('arrowright',true);step(.20);hold('arrowright',false);assert(st.player.x>p0+.48&&st.player.guardLevel==='high','retreat stays screen-relative after switch');
align(1.48);st.enemy.hp=100;press('a');step(.13);assert(st.enemy.hp<100,'near-range assist makes a short step-in');
align(2.7);st.enemy.hp=100;press('a');step(.36);assert(st.enemy.hp===100,'no far-range teleport or guaranteed strike');
align(.94);st.enemy.hp=100;hold('arrowright',true);press('a');waitFor(()=>st.player.combo===1);assert(st.player.action.kind==='advanceSlap');
press('a');waitFor(()=>st.player.action?.kind==='slapRight');waitFor(()=>st.player.combo===2);
press('a');waitFor(()=>st.player.action?.kind==='backhand');waitFor(()=>st.player.combo===3);
press('a');waitFor(()=>st.player.action?.kind==='risingSlap');waitFor(()=>st.player.combo===4);hold('arrowright',false);
console.log('Responsive forward and retreat, rapid direction reversal, input release, screen-relative sides, auto depth follow, manual sidesteps, bounded range assist and hold-forward slap combos passed.');
// A four-hit open-hand chain uses distinct attacks, not repeat punch animations.
align(.92);st.enemy.hp=100;press('a');assert.strictEqual(st.player.action.kind,'slapLeft');
const slaps=['slapLeft','slapRight','backhand','risingSlap'];
for(let i=0;i<slaps.length;i++){
 waitFor(()=>st.player.action?.kind===slaps[i]);a.street.render();
 waitFor(()=>st.player.combo===i+1);a.street.render();
 if(i<slaps.length-1)press('a');
}
assert.deepStrictEqual(Array.from(st.comboMoves),slaps);assert(st.enemy.hp<65);assert(document.querySelector('#arenaChain').textContent.includes('Backhand'));
align();st.enemy.hp=100;hold('arrowdown',true);document.querySelector('#streetPunch').onclick();hold('arrowdown',false);assert(st.player.action.kind==='lowSlap');step(.25);assert(st.enemy.hp<100);a.street.render();
align();hold('arrowright',true);press('a');hold('arrowright',false);assert(st.player.action.kind==='advanceSlap');a.street.render();step(.18);
align();hold('arrowup',true);press('a');hold('arrowup',false);assert(st.player.action.kind==='risingSlap');
align();press('d');assert(st.player.action.kind==='kick');let hp=st.enemy.hp;step(.25);assert(st.enemy.hp<hp);a.street.render();
align();st.enemy.hp=100;hold('arrowdown',true);press('d');hold('arrowdown',false);assert(st.player.action.kind==='lowKick');step(.26);assert(st.enemy.hp<100);a.street.render();
align();hold('arrowright',true);press('d');hold('arrowright',false);assert(st.player.action.kind==='roundKick');step(.25);a.street.render();
align(.78);press('g');assert(st.player.action.kind==='grapple');hp=st.enemy.hp;step(.25);assert(st.enemy.hp<hp);a.street.render();
// Relative direction guard, crouching and mid/low mixups.
function defensive(move,keys,expected,swap=false){
 align(.80,swap);st.player.hp=100;st.enemy.stun=0;
 for(const k of keys)hold(k,true);
 assert(combat.attack(move,'enemy'));step(.01);
 assert.strictEqual(st.player.guardLevel,keys.includes('arrowdown')?'low':keys.length?'high':null);
 step(.32);a.street.render();
 if(expected==='hit')assert(st.player.hp<100,move+' must hit');
 else assert(st.player.hp>=98,move+' must be blocked or ducked');
 for(const k of keys)hold(k,false);
}
defensive('punch',['arrowleft'],'block');
defensive('kick',['arrowleft'],'block');
defensive('lowKick',['arrowleft'],'hit');
defensive('lowKick',['arrowleft','arrowdown'],'block');
defensive('kick',['arrowleft','arrowdown'],'hit');
defensive('punch',['arrowdown'],'duck');
defensive('lowKick',['arrowdown'],'block');
defensive('kick',['arrowdown'],'hit');
defensive('punch',['arrowright'],'block',true);
defensive('lowKick',['arrowright','arrowdown'],'block',true);
align();st.enemy.stun=0;st.player.hp=100;a.street.guard(true);assert(combat.attack('punch','enemy'));step(.13);a.street.guard(false);assert(st.player.hp===100);
align();st.player.focus=100;st.enemy.hp=100;press('f');assert(st.player.action.kind==='focus'&&st.player.focus===0);step(.30);assert(st.enemy.hp<100);a.street.render();
// Move list pauses the actual simulation and clears held inputs.
align();press('m');assert(a.street.movesOpen&&!document.querySelector('#arenaMoveList').hidden);const pausedAt=st.elapsed;step(.7);assert(st.elapsed===pausedAt);press('a');assert(!st.player.action);press('m');assert(!a.street.movesOpen&&document.querySelector('#arenaMoveList').hidden);
console.log('All four slap chain moves, directional attacks, touch modifier, high/low guards on both sides, crouch evasion, kick mixups, focus, grapples and paused move list passed.');
// Win two separate rounds and check score only increments on return.
for(let round=1;round<=2;round++){align();st.enemy.hp=1;press('a');step(.14);assert(st.phase==='roundEnd'&&st.winner==='player');step(2.24);if(round===1){assert(st.phase==='intro'&&st.round===2);step(1.4);assert(st.phase==='fight')}else assert(st.phase==='matchEnd')}
assert(st.player.wins===2&&st.winner==='player');a.street.render();
document.querySelector('#arenaContinue').onclick();assert(!a.street.fighting&&a.street.active&&a.street.state.score===1);
assert(a.percentHair()===oldCut&&a.locks.filter(l=>l.color===3).length===oldDye);
const second=map.npcs[1];assert(a.street.startEncounter(second));document.querySelector('#arenaRematch').onclick();assert(a.street.combat.state.round===1);
document.querySelector('#arenaLeave').onclick();assert(!a.street.fighting);
document.querySelector('#streetExit').onclick();assert(!a.street.active);
console.log('Encounter transition, opponent identity, arena render, slap chains, kicks, throw, guard, focus, best-of-three KO, rematch, map return and persistent haircut passed.');

// Smooth crowd skin weights and combat transforms are finite and normalized.
assert(a.crowd.vertexCounts.shirt>1200&&a.crowd.vertexCounts.pants>1000);
for(const name of ['shirt','pants']){
 const data=Buffer.from(self.window.STREET_PEOPLE[name].w,'base64');
 const weights=new Float32Array(data.buffer,data.byteOffset,data.byteLength/4);
 for(let i=0;i<weights.length;i+=6)assert(Math.abs(weights[i+1]+weights[i+3]+weights[i+5]-1)<.001);
}
const rest=a.crowd.bodyPose({walk:0,phase:0},true,'slapLeft',0,.3);
const kick=a.crowd.bodyPose({walk:0,phase:0},true,'kick',.2,.43);
assert(rest.bones.flat().every(Number.isFinite)&&kick.bones.flat().every(Number.isFinite));
assert.notDeepStrictEqual(rest.bones[8],kick.bones[8]);
console.log('Blender sculpted connected shirt and trousers, normalized weights, animated joint transforms, and crowd render validated.');
// Reset from street mode and from reveal restores all cut lengths, dye and beard.
a.setColor(4);a.setAngle(a.locks.find(x=>x.normal[2]>.6));a.apply(a.project(a.rotatePoint(a.hairPoint(a.locks.find(x=>x.normal[2]>.6)))));
document.querySelector('#finish').onclick();document.querySelector('#streetEnter').onclick();
document.querySelector('#streetResetHair').onclick();assert(!a.street.active&&a.percentHair()===0&&a.percentBeard()===0&&a.locks.every(l=>l.color===0&&l.len===l.orig));
a.selectTool('scissors');let trim=a.locks.find(x=>x.normal[2]>.6);a.setAngle(trim);a.apply(a.project(a.rotatePoint(a.hairPoint(trim))));
document.querySelector('#finish').onclick();document.querySelector('#revealResetHair').onclick();assert(a.percentHair()===0);
console.log('Reset haircut from street and reveal restores original hair, dye and beard.');
