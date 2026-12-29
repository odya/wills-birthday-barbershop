/* Smooth Blender-authored street crowd. Three-influence skin deformation is shared
   across all NPCs; fabric remains continuous over elbows, knees and shoulders. */
window.createStreetCrowd=function({mesh,decodeBuffer,uploadVertices,draw,model,mul,drawWill,sphere,cube,cylinder}){
 const source=window.STREET_PEOPLE;
 if(!source?.shirt||!source?.pants)throw new Error('Street character models did not load');
 const decode=p=>({m:mesh(decodeBuffer(p.v,Float32Array),decodeBuffer(p.i,Uint16Array)),v:decodeBuffer(p.v,Float32Array),w:decodeBuffer(p.w,Float32Array)});
 const shirt=decode(source.shirt),pants=decode(source.pants),rigid={};
 for(const id of ['collar','neck','hand','shoe','sole','head','whites','details'])rigid[id]=decode(source[id]).m;
 rigid.hair=source.hair.map(p=>decode(p).m);
 shirt.out=new Float32Array(shirt.v.length);pants.out=new Float32Array(pants.v.length);
 shirt.out.set(shirt.v);pants.out.set(pants.v);
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),sub=(a,b)=>a.map((x,i)=>x-b[i]),len=a=>Math.hypot(...a),unit=a=>a.map(x=>x/(len(a)||1)),dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function basis(v){let y=unit(v),ref=Math.abs(y[0])>.94?[0,0,1]:[1,0,0],x=unit(ref.map((n,i)=>n-dot(ref,y)*y[i]));return [x,y,cross(x,y)]}
 const rests=source.joints.map(([a,b])=>({a,b,axis:basis(sub(b,a)),length:len(sub(b,a))}));
 const neutral=[1,0,0,0,0,1,0,0,0,0,1,0];
 function bone(i,a,b){
  let r=rests[i],d=sub(b,a),f=basis(d),size=clamp(len(d)/r.length,.70,1.35),m=[];
  for(let row=0;row<3;row++){
   for(let col=0;col<3;col++)m.push(f[0][row]*r.axis[0][col]+f[1][row]*r.axis[1][col]*size+f[2][row]*r.axis[2][col]);
   const j=row*4;m.push(a[row]-m[j]*r.a[0]-m[j+1]*r.a[1]-m[j+2]*r.a[2]);
  }
  return m;
 }
 function deform(part,bones){
  const v=part.v,w=part.w,o=part.out;
  for(let i=0,j=0;i<v.length;i+=11,j+=6){
   const x=v[i],y=v[i+1],z=v[i+2],nx=v[i+3],ny=v[i+4],nz=v[i+5];
   let xx=0,yy=0,zz=0,rx=0,ry=0,rz=0;
   for(let k=0;k<6;k+=2){
    let weight=w[j+k+1];if(weight<.0001)continue;
    const b=bones[w[j+k]];
    xx+=weight*(b[0]*x+b[1]*y+b[2]*z+b[3]);
    yy+=weight*(b[4]*x+b[5]*y+b[6]*z+b[7]);
    zz+=weight*(b[8]*x+b[9]*y+b[10]*z+b[11]);
    rx+=weight*(b[0]*nx+b[1]*ny+b[2]*nz);ry+=weight*(b[4]*nx+b[5]*ny+b[6]*nz);rz+=weight*(b[8]*nx+b[9]*ny+b[10]*nz);
   }
   const l=Math.hypot(rx,ry,rz)||1;o[i]=xx;o[i+1]=yy;o[i+2]=zz;o[i+3]=rx/l;o[i+4]=ry/l;o[i+5]=rz/l;
  }
  uploadVertices(part.m,part.out);
 }
 function dark(hex,f=.80){return '#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('')}
 function bodyPose(a,isWill,attackKind,attackTime,attackDuration){
  const walk=a.walk||0,t=a.phase||0,swing=Math.sin(t)*walk,phase=isWill&&attackTime>0?Math.sin(attackTime/attackDuration*Math.PI):0;
  const wraps=[],bones=[neutral];
  for(let side of [-1,1]){
   const shoulder=[side*.30,1.49,0],jab=isWill&&attackKind==='punch'&&side===1?phase:!isWill&&a.attack>1.18&&side===1?.65:0,grab=isWill&&attackKind==='grapple'?phase:0,held=a.held?.68:0;
   const arm=Math.max(jab,grab,held),counter=-side*swing;
   let elbow=[side*(.40+arm*.025),1.245+arm*.12,counter*.105+arm*.20],
       wrist=[side*(.422-arm*.09),.95+arm*.31,counter*.19+arm*.50];
   if(a.held){elbow[0]*=1.12;wrist[0]*=1.25}
   const hip=[side*.126,.895,0],boot=isWill&&attackKind==='kick'&&side===1?phase:0,step=side*swing*.22,lift=Math.max(0,side*Math.cos(t))*walk*.078;
   let knee=[side*.157,.486+boot*.20+lift*.15,step*.47+boot*.36],
       ankle=[side*.162,.10+lift+boot*.48,step+boot*.69];
   let armIndex=side===-1?1:3,legIndex=side===-1?5:7;
   bones[armIndex]=bone(armIndex,shoulder,elbow);bones[armIndex+1]=bone(armIndex+1,elbow,wrist);
   bones[legIndex]=bone(legIndex,hip,knee);bones[legIndex+1]=bone(legIndex+1,knee,ankle);
   wraps.push({side,wrist,elbow,ankle,boot,step,lift})
  }
  return {bones,wraps}
 }

 /* Fighting character rig. The existing four seamless, weighted limbs are posed with
    two-bone IK; the feet stay on the canvas floor while the hips and shoulders shift. */
 const sm=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 const lerp=(a,b,t)=>a+(b-a)*t, mix=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t));
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sc=(v,n)=>v.map(x=>x*n);
 const posePt=(m,p)=>[0,1,2].map(r=>m[r*4]*p[0]+m[r*4+1]*p[1]+m[r*4+2]*p[2]+m[r*4+3]);
 function torsoMatrix(lean,twist,dy,dz,roll=0,dx=0){
   let c=Math.cos(lean),s=Math.sin(lean),c2=Math.cos(twist),s2=Math.sin(twist);
   let m=[c2,0,s2,0,s*s2,c,-s*c2,0,-c*s2,s,c*c2,0],pivot=[0,.91,0], shift=[dx,dy,dz];
   // A small roll shifts the head and shoulders laterally while keeping the hip pivot.
   if(roll){const x=m.slice(0,4),y=m.slice(4,8),cr=Math.cos(roll),sr=Math.sin(roll);for(let k=0;k<3;k++){m[k]=x[k]*cr-y[k]*sr;m[4+k]=x[k]*sr+y[k]*cr}}
   for(let j=0;j<3;j++)m[j*4+3]=pivot[j]+shift[j]-(m[j*4]*pivot[0]+m[j*4+1]*pivot[1]+m[j*4+2]*pivot[2]);
   return m;
 }
 function toModel(m){return model([m[3],m[7],m[11]],[1,1,1],[[m[0],m[4],m[8]],[m[1],m[5],m[9]],[m[2],m[6],m[10]]])}
 function ik(a,b,pole,l1,l2){
   let delta=sub(b,a),d=clamp(len(delta),Math.abs(l1-l2)+.008,l1+l2-.002),direction=unit(delta);
   if(len(direction)<.1)direction=[0,-1,0];
   let mid=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-mid*mid));
   let lateral=sub(pole,sc(direction,dot(pole,direction)));if(len(lateral)<.001)lateral=basis(direction)[0];
   return {joint:add(a,add(sc(direction,mid),sc(unit(lateral),height))),end:add(a,sc(direction,d))};
 }
 // Athletic motion design, not a recorded or copied animation. The same IK rig
 // handles an exaggerated open-handed strike and the opponent's closed-hand moves.
 const slapNames=new Set(['slapleft','slapright','backhand','risingslap','advanceslap','lowslap']);
 function palmMesh(spread){
   const data=[],idx=[];
   function ell(center,r,axes=[[1,0,0],[0,1,0],[0,0,1]],shade=1){
     let base=data.length/11,N=10,R=7;
     for(let j=0;j<=R;j++){
       const th=j/R*Math.PI,st=Math.sin(th),ct=Math.cos(th);
       for(let i=0;i<N;i++){
         const ph=i/N*Math.PI*2,q=[st*Math.cos(ph),ct,st*Math.sin(ph)],local=q.map((x,j)=>x*r[j]);
         let p=center.map((x,j)=>x+axes[0][j]*local[0]+axes[1][j]*local[1]+axes[2][j]*local[2]);
         let n=unit([0,1,2].map(j=>axes[0][j]*q[0]/r[0]+axes[1][j]*q[1]/r[1]+axes[2][j]*q[2]/r[2]));
         data.push(...p,...n,shade,shade,shade,i/N,j/R);
       }
     }
     for(let j=0;j<R;j++)for(let i=0;i<N;i++){let a=base+j*N+i,b=base+j*N+(i+1)%N,c=b+N,d=a+N;idx.push(a,b,c,a,c,d)}
   }
   function tapered(a,b,w,d){
     const ax=basis(sub(b,a));ell(mix(a,b,.5),[w,len(sub(b,a))*.5+w*.38,d],ax);
   }
   // Flattened oval wrist and palm, separate tapered phalanges and offset thumb.
   ell([0,-.053,0],[.051,.065,.021]);
   ell([0,-.015,0],[.035,.031,.018]);
   const fingers=[[-.032,.072,.010],[-.010,.095,.011],[.012,.088,.0105],[.032,.067,.009]];
   for(let k=0;k<fingers.length;k++){
     let [x,L,w]=fingers[k],a=[x,-.102,0],b=[x*(1+spread*.34),-.102-L*.63,.002+(.013*(1-spread))],c=[x*(1+spread*.61),-.102-L,.004+(.028*(1-spread))];
     tapered(a,b,w,w*.80);tapered(b,c,w*.83,w*.71);
   }
   const ta=[.038,-.041,.005],tb=[.061+spread*.008,-.063,.006],tc=[.071+spread*.013,-.091,.009+(.014*(1-spread))];
   tapered(ta,tb,.014,.012);tapered(tb,tc,.011,.010);
   return mesh(data,idx);
 }
 const palmStages=[.18,.35,.52,.69,.86,1].map(palmMesh);
 const isSlap=k=>slapNames.has(k);
 function piecewise(t,keys){
   if(t<=keys[0][0])return keys[0][1];
   for(let i=1;i<keys.length;i++)if(t<=keys[i][0])return mix(keys[i-1][1],keys[i][1],sm((t-keys[i-1][0])/Math.max(.0001,keys[i][0]-keys[i-1][0])));
   return keys[keys.length-1][1];
 }
 // Each slap carries a separate windup, contact, full follow-through and recovery.
 function slapPath(kind,side,neutral,t,contact,endContact){
   let wind=[side*.47,1.51,-.115],hit=[side*.045,1.64,.54],through=[-side*.24,1.54,.38],roll=[0,-side*.95,side*.84,side*1.50];
   if(kind==='backhand'){
     wind=[-side*.27,1.44,.17];hit=[side*.13,1.63,.53];through=[side*.46,1.64,.15];roll=[0,side*1.25,-side*.9,-side*1.60];
   }else if(kind==='risingslap'){
     wind=[side*.21,1.05,-.035];hit=[side*.055,1.87,.40];through=[-side*.055,1.97,.18];roll=[0,-side*.45,side*.35,side*.65];
   }else if(kind==='advanceslap'){
     wind=[side*.39,1.47,-.175];hit=[side*.01,1.60,.58];through=[-side*.16,1.55,.44];roll=[0,-side*.85,side*.65,side*1.1];
   }else if(kind==='lowslap'){
     wind=[side*.35,1.13,-.085];hit=[side*.02,1.18,.55];through=[-side*.23,1.15,.35];roll=[0,-side*.85,side*.73,side*1.43];
   }else if(kind==='slapleft'){
     wind=[side*.49,1.53,-.115];hit=[side*.03,1.67,.53];through=[-side*.26,1.53,.31];
   }
   const setup=Math.max(.025,contact*.52),tail=Math.max(contact+.035,Math.min(.85,endContact+.10)),keys=[[0,neutral],[setup,wind],[contact,hit],[tail,through],[1,neutral]];
   const rolls=[[0,[0]],[setup,[roll[1]]],[contact,[roll[2]]],[tail,[roll[3]]],[1,[0]]];
   return {goal:piecewise(t,keys),roll:piecewise(t,rolls)[0],spread:sm(t/setup)*(1-sm((t-tail)/Math.max(.02,1-tail)))};
 }
 function combatPose(a){
   const act=a.action,kind=String(act?.kind||'').toLowerCase(),duration=Math.max(.08,act?.duration||.35);
   const elapsed=clamp(act?.elapsed||0,0,duration),progress=act?elapsed/duration:0;
   // Hit time is the leading portion of the active window, not an arbitrary point in the pose.
   const strikeAt=act?clamp((act.hitAt??act.startup??duration*.34)/duration,.14,.74):.34,
     actLen=typeof act?.active==='number'?act.active:duration*.13,endContact=clamp(strikeAt+actLen/duration,strikeAt+.025,.88);
   const wind=act?(progress<strikeAt?Math.sin(Math.PI*clamp(progress/strikeAt,0,1))**.9:0):0;
   const extension=act?(progress<strikeAt?sm((progress/strikeAt-.34)/.66):1-sm((progress-strikeAt)/Math.max(.05,1-strikeAt))):0;
   const follow=act?Math.sin(Math.PI*clamp((progress-strikeAt)/Math.max(.04,1-strikeAt),0,1)):0;
   const slap=isSlap(kind),sideDefault=kind==='slapleft'?-1:1,opposite=act?.side===-1?-1:act?.side===1?1:sideDefault;
   const stand=a.ko||a.hp<=0?0:1,guardLevel=a.guardLevel||(a.guard?'high':null),high=guardLevel==='high'||guardLevel==='mid'?1:0,low=guardLevel==='low'?1:0,guard=high||low;
   const duck=!!a.crouch||low||kind==='lowslap'||kind.includes('lowkick')||kind==='sweep',hitKind=String(a.hitKind||a.lastHit?.kind||a.lastHit||'').toLowerCase();
   const recoil=a.stun>0&&!act?Math.min(1,a.stun*8)*(guard?.36:1):0,hitSide=(a.lastHit?.side??a.hitSide??a.lastHitSide)===-1?-1:1;
   let stepWeight=clamp(Math.abs(a.walk||0),0,1),phase=a.phase||0;
   const forward=(a.walkDir??a.moveDir??1)<0?-1:1,idleClock=Number.isFinite(a.fightClock)?a.fightClock:(typeof performance!=='undefined'?performance.now()/1000:0);
   const breathe=Math.sin(idleClock*5.4)*.012;
   if(a.dash>0)stepWeight=Math.max(stepWeight,.92);
   let dy=-.065-.02*high-.18*(duck?1:0)+breathe,dz=.025,lean=.11,twist=-.085,roll=0,dx=0;
   if(slap){
     // Rotational weight shift and an open-hand arc. Backhand winds in the other
     // direction, rising palm lifts through the torso, and low palm sweeps low.
     const swingSign=kind==='backhand'?-1:1;
     lean+=.085*extension-.10*wind;twist+=swingSign*opposite*(.48*wind-.56*extension-.40*follow);
     roll+=swingSign*opposite*(.085*wind-.11*extension-.07*follow);dx-=swingSign*opposite*.052*extension;dz+=.08*extension;
     if(kind==='risingslap'){lean-=.20*extension;dy+=.085*extension-.16*wind;dz-=.025*extension;}
     if(kind==='advanceslap'){lean+=.12*extension;dz+=.075*extension;dy-=.035*wind;}
     if(kind==='lowslap'){dy-=.07*wind;lean+=.18*extension;twist+=opposite*.14*extension;}
   }
   if(kind==='punch'||kind==='jab'||kind==='cross'||kind==='hook'){
     lean+=.18*extension-.09*wind;twist+=-opposite*(kind==='hook'?.71:.34)*extension+opposite*(kind==='hook'?.51:.16)*wind;dz+=.08*extension;
     if(kind==='hook'){roll-=opposite*.13*extension;dx-=opposite*.055*extension;}
   }
   if(kind.includes('kick')||kind==='sweep'){
     const round=kind==='roundkick',lowKick=kind.includes('low')||kind==='sweep';
     lean-=(round?.22:lowKick?.10:.34)*extension;twist+=opposite*((round?1.20:.37)*extension-(round?.55:.1)*wind);dy+=(round?.05:.015)*extension;dz-=.05*extension;
     if(round){roll+=opposite*.20*extension;dx+=opposite*.075*extension;}
     if(lowKick){dy-=.075*extension;roll+=opposite*.13*extension;}
   }
   if(kind.includes('grapple')||kind==='throw'){
     lean+=.25*extension-.08*follow;twist-=.25*extension+.56*follow;dy-=.05*wind+.06*follow;dz+=.055*extension;dx-=.05*follow;
   }
   if(kind.includes('uppercut')||kind==='launcher'){lean-=.26*extension;twist-=opposite*.27*extension;dy+=.05*extension-.14*wind;dz+=.025*extension;}
   if(kind.includes('focus')||kind==='special'){
     lean+=.24*extension-.13*wind;twist-=.19*extension;dy-=.16*wind;dy+=.045*extension;dz+=.075*extension;roll-=opposite*.12*extension;
   }
   // Hurt shapes differ between a low blow, a rising strike, and a sideways slap.
   if(recoil){const lowHit=hitKind.includes('low')||hitKind.includes('sweep'),riseHit=hitKind.includes('rising')||hitKind.includes('uppercut');
     lean-=recoil*(lowHit?-.14:riseHit?.42:.28);twist+=recoil*(isSlap(hitKind)?hitSide*.46:hitSide*.14);
     roll+=recoil*(isSlap(hitKind)?hitSide*.18:hitSide*.07);dy-=recoil*(lowHit?.19:riseHit?-.04:.035);dx-=recoil*hitSide*.04;
   }
   if(guard)lean-=.07;
   if(!stand){dy=0;dz=0;lean=0;twist=0;roll=0;dx=0}
   const torso=torsoMatrix(lean,twist,dy,dz,roll,dx),bones=[torso],wraps=[];
   for(const side of [-1,1]){
     const lead=side===-1,shoulder=posePt(torso,[side*.30,1.49,0]),hip=posePt(torso,[side*.126,.895,0]);
     let wristNeutral=[side*.19,1.445+(lead?.09:0),lead?.37:.28];
     if(high)wristNeutral=[side*.13,1.70+(lead?.04:0),.31];
     if(low)wristNeutral=[side*.12,1.21+(lead?.045:0),.36];
     else if(duck)wristNeutral=[side*.19,1.36+(lead?.04:0),.33];
     if(recoil)wristNeutral=mix(wristNeutral,[side*.39,1.24,.09],recoil*(guard?.35:.85));
     if(!stand)wristNeutral=[side*.40,1.04,.06];
     let wristGoal=posePt(torso,wristNeutral),palmRoll=side*.15,spread=high?.73:low?.45:.35;
     const active=side===opposite;
     if(slap&&active){
       const path=slapPath(kind,side,wristNeutral,progress,strikeAt,endContact);
       wristGoal=posePt(torso,path.goal);palmRoll=path.roll;spread=Math.max(.60,path.spread);
     }else if(slap){
       wristGoal=posePt(torso,mix(wristNeutral,[side*.12,1.67,.23],extension*.67));
     }else if((kind==='punch'||kind==='jab'||kind==='cross'||kind==='hook')&&active){
       const hook=kind==='hook';
       wristGoal=posePt(torso,hook?piecewise(progress,[[0,wristNeutral],[strikeAt*.50,[side*.59,1.47,.03]],[strikeAt,[-side*.13,1.63,.48]],[Math.min(.88,endContact+.10),[-side*.24,1.53,.35]],[1,wristNeutral]]):mix(mix(wristNeutral,[side*.34,1.35,-.08],wind),[side*.19,1.61,.55],extension));
     }else if((kind.includes('uppercut')||kind==='launcher')&&active){
       wristGoal=posePt(torso,mix(mix(wristNeutral,[side*.25,1.03,.10],wind),[side*.12,1.99,.27],extension));
     }else if(kind.includes('grapple')||kind==='throw'){
       wristGoal=posePt(torso,piecewise(progress,[[0,wristNeutral],[strikeAt*.56,[side*.44,1.31,.14]],[strikeAt,[side*.13,1.43,.54]],[Math.min(.88,endContact+.20),[side*.14-.18,1.24,.35]],[1,wristNeutral]]));spread=.86;
     }else if(kind.includes('focus')||kind==='special'){
       wristGoal=posePt(torso,piecewise(progress,[[0,wristNeutral],[strikeAt*.56,[side*.055,1.23,.16]],[strikeAt,[side*.12,1.57,.62]],[Math.min(.88,endContact+.18),[side*.17,1.52,.54]],[1,wristNeutral]]));spread=1;palmRoll=side*.98*extension;
     }else if(kind.includes('kick')||kind==='sweep'){
       wristGoal=posePt(torso,mix(wristNeutral,[side*.49,1.36,.035],extension*.70));
     }
     const elbowPole=[side*(slap&&active?1.10:.85),slap&&active?-.52:-1,.08];
     let arm=ik(shoulder,wristGoal,elbowPole,rests[side===-1?1:3].length,rests[side===-1?2:4].length);
     let swing=Math.sin(phase+(lead?0:Math.PI)),lift=clamp(Math.max(0,Math.cos(phase+(lead?0:Math.PI)))*stepWeight*.065,0,.075),
         stride=swing*stepWeight*.13*forward,ankleGoal=[side*.186,.10+lift,lead?.19+stride:-.19+stride];
     if(guard||duck)ankleGoal[0]*=1.22;
     if(slap&&active){ankleGoal[2]+=kind==='advanceslap'?.15*extension:kind==='backhand'?-.035*extension:.04*extension;ankleGoal[0]+=side*.035*wind;}
     if(a.sidestep){ankleGoal[0]+=side*stepWeight*.07+Math.sign(a.sidestep)*swing*.05;ankleGoal[2]-=stride*.35;}
     let boot=0;
     if((kind.includes('kick')||kind==='sweep')&&active){
       boot=extension;
       const lowKick=kind.includes('low')||kind==='sweep',highKick=kind.includes('high'),round=kind==='roundkick';
       if(round||lowKick){
         const initial=ankleGoal,windKey=[side*(lowKick?.35:.46),lowKick?.22:.65,.02],hitKey=[-side*(lowKick?.09:.12),lowKick?.33:1.05,.73],throughKey=[-side*.35,lowKick?.18:.86,.36];
         ankleGoal=piecewise(progress,[[0,initial],[strikeAt*.55,windKey],[strikeAt,hitKey],[Math.min(.84,endContact+.11),throughKey],[1,initial]]);
       }else ankleGoal=mix(mix(ankleGoal,[side*.20,.49,.13],wind),[side*.19,highKick?1.25:1.00,.69],extension);
       lift=ankleGoal[1]-.10;stride+=.20*extension;
     }
     if(!stand)ankleGoal=[side*.20,.10,lead?.08:-.07];
     let leg=ik(hip,ankleGoal,[side*.13,((kind.includes('kick')||kind==='sweep')&&active?-.24:0),1],rests[side===-1?5:7].length,rests[side===-1?6:8].length);
     const armIndex=side===-1?1:3,legIndex=side===-1?5:7;
     bones[armIndex]=bone(armIndex,shoulder,arm.joint);bones[armIndex+1]=bone(armIndex+1,arm.joint,arm.end);
     bones[legIndex]=bone(legIndex,hip,leg.joint);bones[legIndex+1]=bone(legIndex+1,leg.joint,leg.end);
     wraps.push({side,wrist:arm.end,elbow:arm.joint,ankle:leg.end,boot,step:stride,lift,palmRoll,spread});
   }
   return {bones,wraps,torso:toModel(torso)};
 }
 const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
 function fighterColors(a,isWill){
   if(isWill)return {top:'#202a40',bottom:'#252c45',accent:'#32b5b0',trim:'#d7aa58',sole:'#333f49',glove:'#263a4c'};
   const palette=[['#703c42','#272e37','#d68448','#efbe82'],['#2f556c','#282c36','#5ca9d5','#bdcef0'],['#53504a','#30353d','#b1c06c','#ded0a7'],['#4a355b','#2c273b','#c88ccf','#cfbcf0'],['#475b4b','#292e32','#86c1af','#d0e1b1'],['#633d27','#252b33','#bf872f','#ead0a0']];
   const n=String(a.name||a.shirt||a.hairStyle||'challenger').split('').reduce((n,c)=>n+c.charCodeAt(0),0)%palette.length;
   const q=palette[n];
   return {top:q[0],bottom:q[1],accent:q[2],trim:q[3],sole:'#323c43',glove:dark(q[0],.70)};
 }
 function paint(part,style,trousers){
   const v=part.v,o=part.out;
   const key=style?[style.top,style.bottom,style.accent,style.trim].join():null;if(part.lastPaint===key)return;part.lastPaint=key;
   const base=style?rgb(trousers?style.bottom:style.top):null,accent=style?rgb(style.accent):null,trim=style?rgb(style.trim):null;
   for(let i=0;i<v.length;i+=11){
     if(!style){o[i+6]=v[i+6];o[i+7]=v[i+7];o[i+8]=v[i+8];continue}
     const x=Math.abs(v[i]),y=v[i+1],z=v[i+2];
     let c=base;
     if(trousers){
       // Narrow contrast welt along the outer seam; keep the knee fabric continuous.
       if((x>.22&&y<.80&&Math.abs(z)<.045)||(y<.15&&x>.107))c=accent;
       if(x>.229&&y<.80&&Math.abs(z)<.012)c=trim;
     }else{
       // Custom training jacket: diagonal panels from shoulders to chest and narrow
       // center fastening, a teal hem, and contrasting sleeve piping.
       if((x>.26&&y>1.385)||(x>.368&&y>1.01&&Math.abs(z)<.031)||(y<.90))c=accent;
       if(z>.06&&y>1.03&&y<1.52&&Math.abs(x-((1.52-y)*.46+.075))<.023)c=accent;
       if(z>.105&&x<.012&&y>.93&&y<1.58)c=trim;
       if(y<.876||(x>.37&&y<1.005))c=trim;
     }
     o[i+6]=c[0]*v[i+6];o[i+7]=c[1]*v[i+7];o[i+8]=c[2]*v[i+8];
   }
 }
 function render(a,isWill,root,attackKind,attackTime,attackDuration){
  const style=a.fight?fighterColors(a,isWill):null;
  const shirtColor=style?'#ffffff':isWill?'#22292b':a.shirt||'#57766d',skinColor=isWill?'#e2aa8e':a.skin||'#d2a287',denim=style?'#ffffff':isWill?'#344049':a.pants||'#3c4650';
  const pose=a.fight?combatPose(a):bodyPose(a,isWill,attackKind,attackTime,attackDuration);
  let bodyRoot=root;
  if(a.fight&&(a.ko||a.hp<=0||a.down>0)){
    const f=a.ko||a.hp<=0?sm(clamp((a.koAge??a.fallTime??1)/.42,0,1)):Math.sin(Math.PI*clamp(a.down/.48,0,1))*.70,ang=-f*Math.PI*.46,cs=Math.cos(ang),sn=Math.sin(ang);
    bodyRoot=mul(root,model([0,.20*f,-.05*f],[1,1,1],[[1,0,0],[0,cs,sn],[0,-sn,cs]]));
  }
  const torsoRoot=pose.torso?mul(bodyRoot,pose.torso):bodyRoot;
  paint(shirt,style,false);deform(shirt,pose.bones);draw(shirt.m,bodyRoot,shirtColor,.10);
  paint(pants,style,true);deform(pants,pose.bones);draw(pants.m,bodyRoot,denim,.07);
  draw(rigid.collar,torsoRoot,style?style.accent:dark(shirtColor),.08);draw(rigid.neck,torsoRoot,skinColor,.11);
  const footwear=style?style.glove:isWill?'#22282b':a.shoes||'#394047';
  for(const limb of pose.wraps){
   let handAxis=basis(sub(limb.elbow,limb.wrist));
   // Rotate the palm about the forearm so contact reads as either the broad
   // open palm or the reverse side of the hand, not a straight closed fist.
   if(a.fight&&isWill){
     const [x,y,z]=handAxis,r=limb.palmRoll||0,c=Math.cos(r),s=Math.sin(r);
     handAxis=[add(sc(x,c),sc(z,s)),y,add(sc(z,c),sc(x,-s))];
   }
   const handRoot=mul(bodyRoot,model(limb.wrist,[limb.side===-1?1:-1,1,1],handAxis));
   if(a.fight&&isWill){
     draw(palmStages[Math.round((clamp(limb.spread||.18,.18,1)-.18)/.82*5)],handRoot,skinColor,.14);
   }else{
     draw(rigid.hand,handRoot,skinColor,.10);
     if(style&&sphere)draw(sphere,mul(handRoot,model([0,-.046,0],[.071,.061,.052])),style.glove,.18);
   }
   if(style&&cylinder){
     // Wrist wraps remain as a narrow fabric accent; Will's fingers stay exposed.
     draw(cylinder,mul(handRoot,model([0,.013,0],[.053,.023,.047])),style.accent,.15);
     draw(cylinder,mul(handRoot,model([0,.035,0],[.055,.009,.049])),style.trim,.18);
   }
   const angle=-limb.boot*.39-limb.step*.25,cs=Math.cos(angle),sn=Math.sin(angle),shoeRoot=mul(bodyRoot,model(limb.ankle,[1,1,1],[[1,0,0],[0,cs,sn],[0,-sn,cs]]));
   draw(rigid.shoe,shoeRoot,footwear,.17);draw(rigid.sole,shoeRoot,style?style.trim:'#c4c2b5',.08);
   if(style&&sphere)draw(sphere,mul(shoeRoot,model([0,.064,.095],[.065,.019,.049])),style.accent,.12);
  }
  if(isWill){drawWill(mul(torsoRoot,model([0,1.063,0],[.30,.30,.30])))}
  else{draw(rigid.head,torsoRoot,skinColor,.10);draw(rigid.hair[a.hairStyle??0]||rigid.hair[0],torsoRoot,a.hairColor||'#493a30',.15);draw(rigid.whites,torsoRoot,'#f0e5d6',.10);draw(rigid.details,torsoRoot,'#50403b',.12)}
 }
 return {render,bodyPose,combatPose,vertexCounts:{shirt:source.shirt.vertices,pants:source.pants.vertices,head:source.head.vertices},deform}
};
