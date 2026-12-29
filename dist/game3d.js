(()=>{"use strict";
const $=s=>document.querySelector(s), canvas=$('#chair'), brush=$('#brush');
let gl=canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
if(!gl){canvas.style.display='none';const warning=document.createElement('div');warning.className='fallback';warning.textContent='This 3D barbershop needs WebGL. Try enabling hardware acceleration or opening it in a modern browser.';canvas.before(warning);return}
const PI=Math.PI,TAU=PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const v=(x,y,z)=>[x,y,z],add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>scale(a,1/(Math.hypot(...a)||1)),mix=(a,b,t)=>a.map((n,i)=>lerp(n,b[i],t)),dist=(a,b)=>Math.hypot(...sub(a,b));
function rng(seed){let n=seed>>>0;return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296}}
const I=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function mul(a,b){let o=new Array(16).fill(0);for(let col=0;col<4;col++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)o[col*4+row]+=a[k*4+row]*b[col*4+k];return o}
function transform(m,p,w=1){return [0,1,2,3].map(i=>m[i]*p[0]+m[i+4]*p[1]+m[i+8]*p[2]+m[i+12]*w)}
function model(p,s=[1,1,1],basis=null){let [x,y,z]=basis||[[1,0,0],[0,1,0],[0,0,1]];return [...scale(x,s[0]),0,...scale(y,s[1]),0,...scale(z,s[2]),0,...p,1]}
function yaw(a){let s=Math.sin(a),c=Math.cos(a);return model([0,0,0],[1,1,1],[[c,0,-s],[0,1,0],[s,0,c]])}
function basisFor(y,angle=0){y=unit(y);let ref=Math.abs(y[1])>.91?[0,0,1]:[0,1,0];let x=unit(cross(y,ref)),z=cross(x,y);let c=Math.cos(angle),s=Math.sin(angle);return [add(scale(x,c),scale(z,s)),y,add(scale(z,c),scale(x,-s))]}
function perspective(fov,aspect,near,far){let f=1/Math.tan(fov/2),nf=1/(near-far);return [f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0]}
function lookAt(eye,at){let z=unit(sub(eye,at)),x=unit(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]}
function hex(s){s=s.replace('#','');if(s.length===3)s=s.split('').map(x=>x+x).join('');return [0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255)}
function shader(type,source){let sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh}
let program=gl.createProgram();
gl.attachShader(program,shader(gl.VERTEX_SHADER,`
attribute vec3 aPos;attribute vec3 aNormal;attribute vec3 aColor;attribute vec2 aUV;
uniform mat4 uM,uVP;uniform mat3 uN;uniform vec3 uTint;varying vec3 vWorld,vNormal,vColor;varying vec2 vUV;
void main(){vec4 world=uM*vec4(aPos,1.);vWorld=world.xyz;vNormal=normalize(uN*aNormal);vColor=aColor*uTint;vUV=aUV;gl_Position=uVP*world;}
`));
gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
precision mediump float;varying vec3 vWorld,vNormal,vColor;varying vec2 vUV;
uniform vec3 uEye;uniform float uGloss,uTexture;uniform sampler2D uTex;
void main(){vec3 n=normalize(vNormal), view=normalize(uEye-vWorld);
vec3 key=normalize(vec3(-3.2,6.5,4.5)-vWorld), fill=normalize(vec3(3.,3.6,2.)-vWorld),rim=normalize(vec3(0.,5.,-3.4)-vWorld);
float k=max(dot(n,key),0.),f=max(dot(n,fill),0.),r=max(dot(n,rim),0.);
vec3 base=vColor;if(uTexture>.5)base*=texture2D(uTex,vUV).rgb;
vec3 light=vec3(.42,.43,.40)+vec3(.63,.55,.43)*k+vec3(.18,.24,.23)*f+vec3(.20,.25,.22)*r;
float spec=pow(max(dot(n,normalize(key+view)),0.),mix(14.,60.,uGloss))*uGloss*.40;
float edge=pow(1.-max(dot(n,view),0.),3.)*.025;
vec3 shaded=base*light+vec3(1.,.85,.68)*spec+edge*vec3(.5,.59,.50);
gl_FragColor=vec4(shaded,1.);
}`));
gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
const A={},U={};for(let n of ['aPos','aNormal','aColor','aUV'])A[n]=gl.getAttribLocation(program,n);for(let n of ['uM','uVP','uN','uTint','uEye','uGloss','uTexture','uTex'])U[n]=gl.getUniformLocation(program,n);
gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(.11,.22,.18,1);
function mesh(data,idx){const b=gl.createBuffer(),e=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);return {b,e,count:idx.length}}
function uploadVertices(m,data){gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)}
function vert(arr,p,n,col=[1,1,1],uv=[0,0]){arr.push(...p,...n,...col,...uv)}
function sphereMesh(rows=20,cols=28,fn=null,colorFn=null){let data=[],idx=[];
const point=(t,p)=>fn?fn(t,p):[Math.sin(t)*Math.sin(p),Math.cos(t),Math.sin(t)*Math.cos(p)];
for(let i=0;i<=rows;i++){let t=i*PI/rows;for(let j=0;j<=cols;j++){let p=j*TAU/cols,pos=point(t,p),normal;
if(fn){const dt=sub(point(clamp(t+.001,.0001,PI-.0001),p),point(clamp(t-.001,.0001,PI-.0001),p)),dp=sub(point(clamp(t,.0001,PI-.0001),p+.001),point(clamp(t,.0001,PI-.0001),p-.001));normal=unit(cross(dt,dp));if(dot(normal,sub(pos,[0,2.66,0]))<0)normal=scale(normal,-1)}else normal=unit(pos);
vert(data,pos,normal,colorFn?colorFn(pos,t,p):[1,1,1],[j/cols,1-i/rows])}}
for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){let a=i*(cols+1)+j,b=a+cols+1;idx.push(a,b,a+1,a+1,b,b+1)}return mesh(data,idx)}
function cubeMesh(){let data=[],idx=[];let sides=[[[1,0,0],[[1,-1,-1],[1,-1,1],[1,1,1],[1,1,-1]]],[[-1,0,0],[[-1,-1,1],[-1,-1,-1],[-1,1,-1],[-1,1,1]]],[[0,1,0],[[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]]],[[0,-1,0],[[-1,-1,1],[1,-1,1],[1,-1,-1],[-1,-1,-1]]],[[0,0,1],[[1,-1,1],[-1,-1,1],[-1,1,1],[1,1,1]]],[[0,0,-1],[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1]]]];
for(let [norm,pts] of sides){let j=data.length/11;pts.forEach((p,i)=>vert(data,p,norm,[1,1,1],[[1,0],[0,0],[0,1],[1,1]][i]));idx.push(j,j+1,j+2,j,j+2,j+3)}return mesh(data,idx)}
function cylinderMesh(N=40,opts={}){let data=[],idx=[],r1=opts.r1??1,r2=opts.r2??1;for(let i=0;i<=N;i++){let a=i*TAU/N,s=Math.sin(a),c=Math.cos(a);for(let j=0;j<2;j++){let y=j?1:-1,r=j?r2:r1;vert(data,[s*r,y,c*r],unit([s,(r1-r2)*.5,c]),opts.color?opts.color(a,y):[1,1,1],[i/N,j])}}
for(let i=0;i<N;i++){let a=i*2;idx.push(a,a+1,a+2,a+2,a+1,a+3)}for(let j=0;j<2;j++){let y=j?1:-1,r=j?r2:r1,ctr=data.length/11;vert(data,[0,y,0],[0,y,0]);for(let i=0;i<=N;i++){let a=i*TAU/N;vert(data,[Math.sin(a)*r,y,Math.cos(a)*r],[0,y,0]);if(i<N)idx.push(ctr,ctr+i+1,ctr+i+2)}}return mesh(data,idx)}
function tubeMesh(points,radii,segments=8,cfn=null){let data=[],idx=[];for(let i=0;i<points.length;i++){let direction=unit(sub(points[Math.min(i+1,points.length-1)],points[Math.max(i-1,0)])),b=basisFor(direction),r=Array.isArray(radii)?radii[i]:radii;for(let j=0;j<=segments;j++){let a=j*TAU/segments,n=add(scale(b[0],Math.cos(a)),scale(b[2],Math.sin(a)));vert(data,add(points[i],scale(n,r)),n,cfn?cfn(i,j):[1,1,1],[j/segments,i/(points.length-1)])}}
for(let i=0;i<points.length-1;i++)for(let j=0;j<segments;j++){let a=i*(segments+1)+j,b=a+segments+1;idx.push(a,b,a+1,a+1,b,b+1)}for(let end of [0,points.length-1]){let k=data.length/11,dir=unit(sub(points[end],points[end===0?1:end-1]));vert(data,points[end],dir,[.83,.83,.83]);for(let j=0;j<segments;j++)idx.push(k,end*(segments+1)+j,end*(segments+1)+j+1)}return mesh(data,idx)}
const sphere=sphereMesh(),fineSphere=sphereMesh(32,48),cube=cubeMesh(),cylinder=cylinderMesh(),taper=cylinderMesh(32,{r1:.76,r2:1});
let eye=[0,2.53,6.65],VP=I(),G=I();
const tintCache=new Map();function rgb(c){if(Array.isArray(c))return c;if(!tintCache.has(c))tintCache.set(c,hex(c));return tintCache.get(c)}
function draw(m,mat,tint='#ffffff',gloss=.1,texture=null){gl.bindBuffer(gl.ARRAY_BUFFER,m.b);for(let [name,size,off] of [['aPos',3,0],['aNormal',3,3],['aColor',3,6],['aUV',2,9]]){gl.enableVertexAttribArray(A[name]);gl.vertexAttribPointer(A[name],size,gl.FLOAT,false,44,off*4)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.e);
let nm=[];for(let i=0;i<3;i++){let x=mat.slice(i*4,i*4+3),len=dot(x,x)||1;nm.push(...scale(x,1/len))}gl.uniformMatrix4fv(U.uM,false,mat);gl.uniformMatrix3fv(U.uN,false,nm);gl.uniform3fv(U.uTint,rgb(tint));gl.uniform1f(U.uGloss,gloss);gl.uniform1f(U.uTexture,texture?1:0);if(texture){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(U.uTex,0)}gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0)}
const scene=[],human=[];function obj(arr,m,p,s,tint,gloss=.1,basis=null,tex=null){arr.push({m,mat:model(p,s,basis),tint,gloss,tex})}
function ball(arr,p,s,col,gloss=.12,basis=null){obj(arr,sphere,p,s,col,gloss,basis)}
function box(arr,p,s,col,gloss=.1,basis=null){obj(arr,cube,p,s,col,gloss,basis)}
function cyl(arr,p,s,col,gloss=.2,basis=null,m=cylinder){obj(arr,m,p,s,col,gloss,basis)}
function line(arr,pts,r,color,gloss=.15){arr.push({m:tubeMesh(pts,r,9),mat:I(),tint:color,gloss})}
function pathCurve(points,steps=12){let out=[];for(let i=0;i<points.length-1;i++){let p0=points[Math.max(0,i-1)],p1=points[i],p2=points[i+1],p3=points[Math.min(i+2,points.length-1)];for(let j=0;j<steps;j++){let t=j/steps;out.push(p1.map((x,k)=>.5*((2*x)+(-p0[k]+p2[k])*t+(2*p0[k]-5*x+4*p2[k]-p3[k])*t*t+(-p0[k]+3*x-3*p2[k]+p3[k])*t*t*t)))}}out.push(points.at(-1));return out}
function curve(arr,pts,r,col,gloss=.15){line(arr,pathCurve(pts,5),r,col,gloss)}
function textureFromCanvas(fn){let cv=document.createElement('canvas');cv.width=cv.height=512;fn(cv.getContext('2d'));let tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);return tex}
const signtex=textureFromCanvas(ctx=>{ctx.fillStyle='#e6d1a0';ctx.fillRect(0,0,512,512);ctx.strokeStyle='#823d2e';ctx.lineWidth=9;ctx.strokeRect(23,23,466,466);ctx.strokeRect(36,36,440,440);ctx.fillStyle='#8c392e';ctx.font='bold 66px Georgia';ctx.textAlign='center';ctx.fillText("WILL'S",256,125);ctx.fillStyle='#294438';ctx.font='bold 132px Georgia';ctx.fillText('30',256,265);ctx.font='bold 42px Georgia';ctx.fillText('BARBER CLUB',256,342);ctx.fillStyle='#8c392e';ctx.font='bold 25px Georgia';ctx.fillText('EST. 1996',256,411)});
// Wall artwork is printed on the gallery frames modelled in Blender.
obj(scene,cube,[0,4.60,-2.57],[.43,.29,.01],'#ffffff',.1,null,signtex);
// Six original AI-slop art prints, including two heroic portraits of Will coding.
const gallery=[[-3.47,3.53,0,'DOGEO'],[-2.37,2.35,3,'JUST ONE MORE APP'],[-3.36,2.35,1,'FISH AS A SERVICE'],[2.37,2.35,4,'VIBE CODING KING'],[3.36,2.35,2,'THE PIGEON VC'],[3.47,3.53,5,'10X SHRIMP']];
function mountGallery(atlas){
 for(const [x,y,i,title] of gallery){
  const texture=textureFromCanvas(ctx=>{
    const sw=atlas.naturalWidth/3,sh=atlas.naturalHeight/2;
    ctx.drawImage(atlas,(i%3)*sw,Math.floor(i/3)*sh,sw,sh,0,0,512,512);
    ctx.fillStyle='#10181de8';ctx.fillRect(0,448,512,64);
    ctx.fillStyle='#f5e0b7';ctx.textAlign='center';ctx.font='bold 31px Arial';ctx.fillText(title,256,490);
  });
  obj(scene,cube,[x,y,-2.542],[.409,.396,.006],'#ffffff',.06,null,texture);
 }
}
if(typeof Image!=='undefined'){
 const posterAtlas=new Image();posterAtlas.onload=()=>mountGallery(posterAtlas);posterAtlas.src='slop-gallery.png';
}
// Blender-authored client, chair and cape. These evaluated mesh buffers are
// generated by Blender 4.3, then baked into a browser-friendly 16-bit format.
const baked=window.WILL_MESHES;
if(!baked || !baked.human?.length || !baked.room?.length || baked.curls?.length!==4) {
 canvas.style.display='none';const warning=document.createElement('div');warning.className='fallback';warning.textContent='The Blender model did not load. Refresh the page to retry.';canvas.before(warning);return;
}
function decodeBuffer(str,Type){const bin=atob(str),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);return new Type(bytes.buffer)}
function importMesh(o){return mesh(decodeBuffer(o.v,Float32Array),decodeBuffer(o.i,Uint16Array))}
for(const part of baked.human)human.push({m:importMesh(part),mat:I(),tint:'#fff',gloss:part.gloss});
for(const part of baked.room)scene.push({m:importMesh(part),mat:I(),tint:'#fff',gloss:part.gloss});
// This sculpting function is kept in sync with assets/build_blender.py so each
// interactive curl and individual beard hair follows the Blender surface.
const HC=[0,2.66,0];
function headPoint(t,p){
 const sq=x=>x*x,ga=x=>Math.exp(-sq(x));let k=Math.cos(t),s=Math.sin(t),front=Math.cos(p),jaw=1+.035*ga((k+.53)/.30)-.19*ga((k+.93)/.21);
 let x=.75*s*Math.sin(p)*jaw,y=2.66+1.015*k,z=.66*s*front;
 if(front>0){
   z+=.045*s*front**5+.026*ga((k+.22)/.35)*front**3;
   const orb=-.045*ga((Math.abs(x)-.285)/.165)*ga((y-2.765)/.125),
     cheek=.027*ga((Math.abs(x)-.36)/.18)*ga((y-2.53)/.18),
     bridge=.087*ga(x/.108)*ga((y-2.61)/.235),
     tip=.155*ga(x/.114)*ga((y-2.44)/.093),
     wings=.04*ga((Math.abs(x)-.105)/.054)*ga((y-2.41)/.073),
     muzzle=.013*ga(x/.25)*ga((y-2.27)/.18)+.021*ga(x/.28)*ga((y-1.98)/.15);
   z+=(orb+cheek+bridge+tip+wings+muzzle)*front**3;
 }
 return [x,y,z]
}
function headNormal(t,p){let a=sub(headPoint(Math.min(PI-.00001,t+.0003),p),headPoint(Math.max(.00001,t-.0003),p)),b=sub(headPoint(t,p+.0003),headPoint(t,p-.0003)),n=unit(cross(a,b));if(dot(n,sub(headPoint(t,p),HC))<0)n=scale(n,-1);return Math.hypot(...n)<.001?[0,t<PI/2?1:-1,0]:n}
// Individual anchored curl groups: partial-length tube meshes retain the curl shape after a cut.
const palette=[['Espresso','#382923'],['Chestnut','#78492f'],['Blond','#c7a56b'],['Copper','#a24c2e'],['Platinum','#c6c4b4'],['Berry','#a14964'],['Ocean','#397c83']];
let locks=[],beard=[],snips=0,shaves=0,history=[],debris=[],tool='scissors',color=0,guard=2,lever='closed',rotation=0,targetRotation=0,zoom=0,zoomTarget=0,wheelZoom=0,wheelTarget=0,rotMode=false,orbiting=false,activePointer=null,down=false,pointer=null,lastPointer=null,lastAction=0,finished=false,beardMesh=null,beardDirty=true,hairDirty=true,shortMesh=null;
const rand=rng(49673), hairMeshes=baked.curls.map(row=>row.map(importMesh));
function initHair(){let r=rng(937129);locks=[];let id=0;for(let ring=0;ring<19;ring++){let t=.06+ring*.115,n=Math.max(3,Math.round(TAU*.75*Math.sin(t)/.084));for(let j=0;j<n;j++){let p=(j+ring*.44)*TAU/n;let maxT=1.14+.74*(1-Math.cos(p))/2+.48*Math.abs(Math.sin(p))-.10*Math.max(0,Math.cos(p))**4;if(t>maxT+r()*.08)continue;let tt=t+(r()-.5)*.065,pp=p+(r()-.5)*.05,root=headPoint(tt,pp),normal=headNormal(tt,pp),len=.26+.10*r()+.035*(Math.abs(Math.sin(p)));let shade=.74+r()*.31;locks.push({id:id++,theta:tt,phi:pp,root,normal,len,orig:len,angle:r()*TAU,style:Math.floor(r()*4),shade,color:0,comb:0,bx:0,bz:0,vx:0,vz:0,tx:0,tz:0})}}hairDirty=true}
function initBeard(){let r=rng(112872),B=[];let j=0;for(let i=0;i<7800;i++){let theta=1.54+r()*1.24,phi=(r()-.5)*2.55,point=headPoint(theta,phi),x=Math.abs(point[0]),y=point[1];let edge=2.28+.53*Math.pow(x/.72,1.7);let moustache=x<.22&&y>2.30&&y<2.40;let jaw=y<edge&&y>1.73&&!(x<.23&&y>2.15&&y<2.28);if(!moustache&&!jaw)continue;if(r()<.20)continue;let normal=headNormal(theta,phi),root=add(point,scale(normal,.007));B.push({id:j++,root,normal,alive:true,rand:r(),shade:r()})}beard=B;beardDirty=true}
function trimMeshData(data,idx,root,normal,length,width,tint,phase=0){let b=basisFor(normal,phase),dir=unit(add(scale(b[0],.34),scale(b[1],.8))),tip=add(root,scale(dir,length)),side=scale(b[2],width),i=data.length/11;let p0=add(root,side),p1=sub(root,side),p2=add(tip,scale(side,.35)),p3=sub(tip,scale(side,.35));for(let p of [p0,p1,p2,p3])vert(data,p,normal,tint);idx.push(i,i+1,i+2,i+2,i+1,i+3)}
function replaceMesh(old,data,idx){if(old){gl.deleteBuffer(old.b);gl.deleteBuffer(old.e)}return idx.length?mesh(data,idx):null}
function rebuildBeard(){let data=[],idx=[];for(let h of beard)if(h.alive){let tint=mix(rgb('#4b372e'),rgb('#ad7c65'),h.shade*.50),length=.010+h.rand*.014;trimMeshData(data,idx,h.root,h.normal,length,.0027,tint,h.rand*TAU)}beardMesh=replaceMesh(beardMesh,data,idx);beardDirty=false}
function rebuildShort(){let data=[],idx=[],r=rng(2134);for(let l of locks){if(l.len>=.105||l.len<.0025)continue;let density=l.len<.012?7:10,tint=scale(rgb(palette[l.color][1]),l.shade);let b=basisFor(l.normal,l.angle);for(let j=0;j<density;j++){let a=r()*TAU,rr=.017+r()*.027,root=add(l.root,add(scale(b[0],Math.cos(a)*rr),scale(b[2],Math.sin(a)*rr)));root=add(root,scale(l.normal,.003));trimMeshData(data,idx,root,l.normal,Math.min(.10,l.len*(.82+r()*.32)),.0025+Math.min(.004,l.len*.043),tint,a)}}shortMesh=replaceMesh(shortMesh,data,idx);hairDirty=false}
function rotatePoint(p){return transform(G,p).slice(0,3)}
function rotateDir(p){return transform(G,p,0).slice(0,3)}
function project(world){let q=transform(VP,world);return {x:(q[0]/q[3]*.5+.5)*canvas.width,y:(.5-q[1]/q[3]*.5)*canvas.height,depth:q[2]/q[3],w:q[3]}}
function isVisible(root,normal){let p=rotatePoint(root),n=rotateDir(normal);return dot(n,unit(sub(eye,p)))>-.075}
function hairDir(l){let part=Math.max(0,1-l.theta/1.32)*Math.max(0,Math.cos(l.phi))*(l.len/l.orig),grav=unit(add(l.normal,[(l.root[0]>=0?1:-1)*.33*part,-.64*(l.len/l.orig)-.20*part,-.19*part]));let b=basisFor(l.normal,l.angle);return unit(add(grav,add(scale(b[0],l.bx),scale(b[2],l.bz))))}
function hairPoint(l){return add(l.root,scale(hairDir(l),Math.max(.006,l.len*.65)))}
function hairMatrix(l){let b=basisFor(hairDir(l),l.angle);let ext=clamp(l.len/.30,1,1.3);let width=l.len>.14?1.03:.80+.20*clamp(l.len/.14,0,1);return mul(G,model(l.root,[width,ext,width],b))}
function emitHair(l,old){if(debris.length>140)return;let root=rotatePoint(hairPoint(l)),vdir=rotateDir(l.normal),c=scale(rgb(palette[l.color][1]),l.shade);let n=old-l.len>.095?2:1;for(let j=0;j<n;j++)debris.push({p:add(root,[0,.01*j,0]),vel:[vdir[0]*.35+(rand()-.5)*.38,.4+rand()*.5,vdir[2]*.35+(rand()-.5)*.38],spin:(rand()-.5)*8,rot:rand()*PI,c,size:clamp((old-l.len)*.65,.018,.083),settled:false,life:15+rand()*4})}
function tickPhysics(dt){for(let l of locks){let k=22+24*(1-l.len/l.orig),damp=6.4;l.vx+=(l.tx-l.bx)*k*dt;l.vz+=(l.tz-l.bz)*k*dt;l.vx*=Math.exp(-damp*dt);l.vz*=Math.exp(-damp*dt);l.bx+=l.vx*dt;l.bz+=l.vz*dt}
 for(let p of debris){p.life-=dt;if(p.settled)continue;p.vel[1]-=3.8*dt;p.vel=scale(p.vel,Math.exp(-.7*dt));p.p=add(p.p,scale(p.vel,dt));p.rot+=p.spin*dt;
 let rad=Math.hypot(p.p[0],p.p[2]);if(rad<1.06&&p.p[1]<1.63&&p.p[1]>1.32&&p.vel[1]<0){p.p[1]=1.57;p.vel[1]*=-.22;p.vel[0]+=(rand()-.5)*.35;p.vel[2]+=.19;p.life=Math.min(p.life,6.0);if(Math.abs(p.vel[1])<.12)p.settled=true}
 if(p.p[1]<-.42){p.p[1]=-.42;p.vel[1]*=-.28;p.vel[0]*=.44;p.vel[2]*=.44;p.spin*=.36;if(Math.abs(p.vel[1])<.13)p.settled=true}}
 debris=debris.filter(p=>p.life>0)}
initHair();initBeard();
let cameraFrame=0,comparing=false,compareState=null,topView=false,tilt=0,tiltTarget=0;
function drawFrame(){const rect=canvas.getBoundingClientRect();let ratio=Math.min(window.devicePixelRatio||1,rect.width<600?1:1.35);let w=Math.max(320,Math.floor(rect.width*ratio)),h=Math.max(220,Math.floor(rect.height*ratio));if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
 // Zoom to the lower face for razor work; FOV and movement smoothly follow the selected tool.
 const z=zoom,lift=(1-z)*Math.max(0,wheelZoom)*.91;let target=[0,lerp(1.90,2.38,z)+lift,0],distance=lerp(7.05,2.52,z)*Math.exp(-wheelZoom*lerp(1.10,.43,z));eye=[0,lerp(2.57+tilt*2.5,2.62+tilt*.90,z)+lift,Math.max(1.40,distance-tilt*lerp(1,.15,z))];VP=mul(perspective(38*PI/180,w/h,.08,30),lookAt(eye,target));G=yaw(rotation);
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(U.uVP,false,VP);gl.uniform3fv(U.uEye,eye);
 for(let o of scene)draw(o.m,o.mat,o.tint,o.gloss,o.tex);
 for(let o of human)draw(o.m,mul(G,o.mat),o.tint,o.gloss,o.tex);
 if(beardDirty)rebuildBeard();if(hairDirty)rebuildShort();
 if(beardMesh)draw(beardMesh,G,'#fff',.04);if(shortMesh)draw(shortMesh,G,'#fff',.09);
 for(let l of locks){if(l.len<.105)continue;const n=clamp(Math.round(l.len/.30*12),1,12);let tint=scale(rgb(palette[l.color][1]),l.shade);draw(hairMeshes[l.style][n-1],hairMatrix(l),tint,.22)}
 for(let p of debris){let b=basisFor([Math.sin(p.rot),Math.cos(p.rot),.2],p.rot);draw(hairMeshes[0][2],model(p.p,[p.size*5,p.size*4,p.size*5],b),p.c,.10)}
 cameraFrame++;
}
// Free-cut guard lengths are expressed in millimetres, then scaled to the 3D head.
const guards={'skin':0,'0':.5,'0.5':1.5,'1':3,'1.5':4.5,'2':6,'3':10,'4':13,'6':19};
function guardLength(g=guard,l=lever){return (guards[g]+(g==='skin'?0:l==='open'?1.0:l==='half'?.5:0))*.0092}
function pickTool(t){if((tool==="razor")!==(t==="razor"))wheelTarget=0;tool=t;document.querySelectorAll('.tool').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===t)));zoomTarget=t==='razor'?1:0;if(t==='razor'){topView=false;tiltTarget=0;$('#topview').setAttribute('aria-pressed','false')}$('#hint').textContent={scissors:'Left drag to cut · right drag to orbit',clippers:'Sweep up · right drag to orbit',dye:'Brush colour · right drag to orbit',comb:'Style curls · right drag to orbit',razor:'Shave in short strokes · right drag to orbit'}[t]+' · scroll to zoom';if(rotMode)setRotate(false);update()}
function setGuard(g,l=lever){guard=String(g);lever=l;$('#guard').value=guard;document.querySelectorAll('[data-lever]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.lever===lever));b.disabled=guard==='skin'});$('#guardmm').textContent=guard==='skin'?'Skin finish':(guards[guard]+(lever==='open'?1:lever==='half'?.5:0)).toFixed(1).replace(/\.0$/,'')+' mm';if(tool!=='clippers')pickTool('clippers')}
function percentHair(){let before=locks.reduce((n,l)=>n+l.orig,0),now=locks.reduce((n,l)=>n+l.len,0);return clamp(Math.round(100*(1-now/before)),0,100)}
function percentBeard(){return Math.round(100*beard.filter(h=>!h.alive).length/beard.length)}
const quips=['Mate, just a little off the top.','Not too much, yeah?','Okay… that feels shorter.','I trust the process. I think.','That was the good side!','Now that is a birthday haircut.','Hair grows back. Memories don’t.'];
function update(){let p=tool==='razor'?percentBeard():percentHair();$('#progresslabel').textContent=tool==='razor'?'Stubble removed':'Hair removed';$('#percent').textContent=p+'%';$('#progress').style.width=p+'%';$('#cutlabel').textContent=tool==='razor'?(p>85?'Smooth birthday shave.':p>0?'A little cleaner with every pass.':'Detailed beard mode.'):p>85?'Gone full birthday buzz.':p>60?'The curls are making an exit.':p>25?'A proper transformation.':p>0?'Looking sharper already.':'Fresh curls. Plenty to work with.';
 $('#snipcount').innerHTML=(tool==='razor'?shaves+' shaved hairs':snips+' snips')+'<br>'+(p>0?'In progress':'Ready to go');$('#dialogue').textContent=tool==='razor'?(p>80?'Who is that clean-shaven man?':'Careful around the beard line, mate.'):quips[Math.min(6,Math.floor(p/15))];$('#undo').disabled=!history.length}
function snap(){history.push({hair:locks.map(l=>[l.len,l.color,l.comb,l.tx,l.tz]),beard:beard.map(h=>h.alive),snips,shaves});if(history.length>24)history.shift()}
function reset(all=true){if(comparing)toggleCompare();initHair();initBeard();debris=[];snips=shaves=0;color=0;$('#colorlabel').textContent=palette[0][0];document.querySelectorAll('.swatch').forEach((b,i)=>b.classList.toggle('active',i===0));if(all)history=[];setTurn(0);setTop(false);wheelTarget=0;update()}
function setTurn(deg){targetRotation=clamp(deg,-180,180)*PI/180;$('#rotation').value=String(Math.round(targetRotation*180/PI))}
function setTop(val){topView=val;tiltTarget=val?1:0;$('#topview').setAttribute('aria-pressed',String(val));if(val&&tool==='razor'){pickTool('scissors')}}
function setRotate(val){rotMode=val;$('#rotateMode').setAttribute('aria-pressed',String(val));$('#rotateMode').textContent=val?'Done rotating':'Rotate chair';canvas.style.cursor=(val||orbiting)?'grab':'crosshair';brush.style.display='none'}
function getPointer(e){let b=canvas.getBoundingClientRect();return {x:(e.clientX-b.left)*canvas.width/b.width,y:(e.clientY-b.top)*canvas.height/b.height,cx:e.clientX,cy:e.clientY}}
function goBrush(p){if(!p||rotMode||orbiting||finished||comparing){brush.style.display='none';return}let b=canvas.getBoundingClientRect(),parent=canvas.parentElement.getBoundingClientRect(),rad=tool==='clippers'?43:tool==='razor'?27:tool==='dye'?33:tool==='comb'?40:30;let rr=rad*b.width/860;brush.style.display='block';brush.style.width=(rr*2)+'px';brush.style.height=(rr*2)+'px';brush.style.left=(p.cx-parent.left)+'px';brush.style.top=(p.cy-parent.top)+'px';brush.querySelector('span').textContent={scissors:'✂️',clippers:'▤',dye:'◒',comb:'▥',razor:'▱'}[tool]}
function candidates(items,p,rad,position){let near=[];for(let l of items){if(!isVisible(l.root,l.normal))continue;let q=project(rotatePoint(position(l))),d=Math.hypot(q.x-p.x,q.y-p.y);if(q.w>0&&d<rad)near.push({l,d,depth:q.depth})}near.sort((a,b)=>a.d-b.d);return near}
function apply(p){if(!p||finished||rotMode||orbiting||comparing)return;
 let scaleFactor=canvas.width/860,rad=(tool==='clippers'?52:tool==='razor'?31:tool==='dye'?43:tool==='comb'?48:36)*scaleFactor;
 if(tool==='razor'){let hit=candidates(beard.filter(h=>h.alive),p,rad,h=>h.root);let valid=hit;if(!valid.length)return;for(let {l} of valid.slice(0,90)){l.alive=false;shaves++;beardDirty=true}window.barberSfx?.('clippers');update();return}
 let hit=candidates(locks,p,rad, hairPoint);let valid=hit;if(!valid.length)return;
 let changed=false;
 for(let {l} of valid.slice(0,tool==='clippers'?16:tool==='comb'?14:tool==='dye'?16:8)){
 if(tool==='dye'){if(l.len>.002&&l.color!==color){l.color=color;hairDirty=true;changed=true}}
 else if(tool==='comb'){if(l.len>.02){let dx=lastPointer?(p.x-lastPointer.x)/Math.max(1,scaleFactor):0,dy=lastPointer?(p.y-lastPointer.y)/Math.max(1,scaleFactor):0;l.tx=clamp(l.tx+dx*.015,-.48,.48);l.tz=clamp(l.tz+dy*.012,-.30,.30);l.vx+=dx*.045;l.vz+=dy*.045;l.comb++;changed=true}}
 else{let cap=tool==='clippers'?guardLength():.025;if(l.len>cap+.001){let old=l.len;l.len=tool==='clippers'?Math.max(cap,l.len-.11):Math.max(cap,l.len-.044);l.vx+=(rand()-.5)*2.1;l.vz+=(rand()-.5)*2.1;snips++;hairDirty=true;emitHair(l,old);changed=true}}
 }
 if(changed){window.barberSfx?.(tool);update()}
}
// Right-drag is temporary orbit mode. It never records undo or activates a haircut tool.
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{
 if(street.active||finished||e.ctrlKey||e.metaKey)return;
 e.preventDefault();if(down&&!orbiting)return;
 let mode=e.deltaMode===1?16:e.deltaMode===2?canvas.height:1;
 wheelTarget=clamp(wheelTarget-clamp(e.deltaY*mode*.00175,-.24,.24),-.32,1);
},{passive:false});
canvas.addEventListener('pointerdown',e=>{
 if(street.active){if(e.button===0){e.preventDefault();street.punch()}return}
 if(finished||down||e.button===1)return;
 const isOrbit=e.button===2||e.shiftKey||rotMode;
 if(comparing&&!isOrbit)return;
 e.preventDefault();canvas.setPointerCapture(e.pointerId);activePointer=e.pointerId;
 pointer=getPointer(e);lastPointer=pointer;down=true;orbiting=isOrbit;
 if(orbiting){canvas.style.cursor='grabbing';brush.style.display='none';}
 else{snap();apply(pointer);goBrush(pointer)}
 lastAction=performance.now();
});
canvas.addEventListener('pointermove',e=>{
 if(street.active)return;
 if(down&&e.pointerId!==activePointer)return;
 const p=getPointer(e);lastPointer=pointer;pointer=p;
 if(down&&orbiting&&lastPointer){
   // Horizontal drag spins the chair; vertical drag orbits the camera around the model.
   const deg=((targetRotation*180/PI+(p.cx-lastPointer.cx)*.66+540)%360)-180;
   setTurn(deg);tiltTarget=clamp(tiltTarget+(p.cy-lastPointer.cy)*.008,-.35,1.25);
   topView=tiltTarget>.70;$('#topview').setAttribute('aria-pressed',String(topView));
 }else if(down&&performance.now()-lastAction>35){apply(p);lastAction=performance.now()}
 goBrush(p);
});
function release(e){if(e&&activePointer!==null&&e.pointerId!==activePointer)return;down=false;orbiting=false;activePointer=null;pointer=null;lastPointer=null;brush.style.display='none';canvas.style.cursor=rotMode?'grab':'crosshair'}
canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);canvas.addEventListener('pointerleave',()=>{if(!down)release()});
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>pickTool(b.dataset.tool));
$('#guard').onchange=e=>setGuard(e.target.value,lever);document.querySelectorAll('[data-lever]').forEach(b=>b.onclick=()=>setGuard(guard,b.dataset.lever));
palette.forEach((p,i)=>{let b=document.createElement('button');b.className='swatch'+(!i?' active':'');b.style.background=p[1];b.title=p[0];b.setAttribute('aria-label',p[0]);b.onclick=()=>{color=i;document.querySelectorAll('.swatch').forEach((x,j)=>x.classList.toggle('active',j===i));$('#colorlabel').textContent=p[0];pickTool('dye')};$('#swatches').append(b)});
function toggleCompare(){if(!comparing){compareState={hair:locks.map(l=>[l.len,l.color,l.tx,l.tz]),beard:beard.map(h=>h.alive)};locks.forEach(l=>{l.len=l.orig;l.color=0;l.tx=l.tz=0});beard.forEach(h=>h.alive=true);comparing=true;$('#hint').textContent='Before haircut · original look';$('#dialogue').textContent='That was me before the birthday trim.'}else{locks.forEach((l,i)=>{[l.len,l.color,l.tx,l.tz]=compareState.hair[i]});beard.forEach((h,i)=>h.alive=compareState.beard[i]);comparing=false;compareState=null;pickTool(tool)}hairDirty=beardDirty=true;$('#compare').textContent=comparing?'After':'Before';$('#compare').setAttribute('aria-pressed',String(comparing));for(let id of ['#undo','#reset','#quick','#clean','#finish'])$(id).disabled=comparing;if(!comparing)update()}
$('#compare').onclick=toggleCompare;
$('#rotateMode').onclick=()=>setRotate(!rotMode);$('#rotation').oninput=e=>setTurn(+e.target.value);$('#turnleft').onclick=()=>setTurn(((targetRotation*180/PI-45+540)%360)-180);$('#turnright').onclick=()=>setTurn(((targetRotation*180/PI+45+540)%360)-180);$('#frontview').onclick=()=>{wheelTarget=0;setTurn(0);setRotate(false);setTop(false)};$('#topview').onclick=()=>setTop(!topView);
$('#undo').onclick=()=>{let h=history.pop();if(!h)return;locks.forEach((l,i)=>{[l.len,l.color,l.comb,l.tx,l.tz]=h.hair[i]});beard.forEach((l,i)=>l.alive=h.beard[i]);snips=h.snips;shaves=h.shaves;hairDirty=beardDirty=true;debris=[];update()};
$('#reset').onclick=()=>{reset();pickTool('scissors')};
$('#quick').onclick=()=>{snap();if(tool==='razor'){for(let h of beard)if(h.alive&&rand()<.25){h.alive=false;shaves++}beardDirty=true}else{for(let l of locks){if(l.len>.02){let old=l.len;l.len=Math.max(.002,l.len*.78);snips++;emitHair(l,old)}}hairDirty=true}update()};
$('#clean').onclick=()=>{debris=[];$('#dialogue').textContent='Nice. A tidy barber is a good barber.'};
function finalShot(){let prevR=rotation,prevZ=zoom,prevTilt=tilt,prevWheel=wheelZoom,tar=targetRotation,tz=zoomTarget;rotation=0;zoom=0;wheelZoom=0;tilt=0;drawFrame();let card=document.createElement('canvas');card.width=canvas.width;card.height=canvas.height;let c=card.getContext('2d');c.drawImage(canvas,0,0);rotation=prevR;zoom=prevZ;wheelZoom=prevWheel;tilt=prevTilt;targetRotation=tar;zoomTarget=tz;return card}
let savedShot=null;
$('#finish').onclick=()=>{if(comparing)toggleCompare();finished=true;release();savedShot=finalShot();let crop=document.createElement('canvas');crop.width=crop.height=400;let cx=crop.getContext('2d'),sw=savedShot.width*.64,sh=savedShot.height*.80;cx.drawImage(savedShot,(savedShot.width-sw)/2,0,sw,sh,0,0,400,400);$('#resultpic').src=crop.toDataURL();let p=percentHair(),b=percentBeard(),n=p>88?'The Birthday Buzz':p>55?'The Thirty-Year Fade':b>85?'The Clean Shave':locks.filter(l=>l.color!==0).length>20?'The Colourful Comeback':p>20?'The Fresh Thirty':'The Classic Will';$('#resultname').textContent=n;$('#grade').textContent='Free cut · '+p+'% hair removed · '+b+'% beard removed';$('#resultquote').textContent='Thirty years, one unforgettable haircut. Happy birthday, mate. Here’s to a brilliant next decade!';$('#modal').classList.add('show');$('#again').focus();const box=$('#confetti');box.replaceChildren();for(let i=0;i<72;i++){let el=document.createElement('i');el.style.cssText='left:'+rand()*100+'%;width:'+(4+rand()*8)+'px;height:'+(7+rand()*9)+'px;background:'+['#ca4e3b','#e3bc77','#f3e6c9','#338675'][i%4]+';animation-delay:'+rand()*.6+'s;animation-duration:'+(2+rand()*1.5)+'s';box.append(el)}setTimeout(()=>box.replaceChildren(),4500)};
$('#again').onclick=()=>{finished=false;$('#modal').classList.remove('show');$('#finish').focus()};$('#modal').onclick=e=>{if(e.target===$('#modal'))$('#again').click()};document.addEventListener('keydown',e=>{if(street.active){if(e.key==='Escape'){if(street.fighting){if(street.movesOpen)street.toggleMoves(false);else street.returnFromBattle(false)}else exitStreet();return}street.input(e,true);return}if(e.key==='Escape'&&finished)$('#again').click();if(e.key==='ArrowLeft'&&!['INPUT','SELECT'].includes(document.activeElement.tagName))$('#turnleft').click();if(e.key==='ArrowRight'&&!['INPUT','SELECT'].includes(document.activeElement.tagName))$('#turnright').click()});
$('#save').onclick=()=>{if(!savedShot)return;const cv=document.createElement('canvas');cv.width=860;cv.height=800;let c=cv.getContext('2d');c.fillStyle='#f8ebcb';c.fillRect(0,0,860,800);c.drawImage(savedShot,0,68,860,650);c.fillStyle='#a63832';c.textAlign='center';c.font='bold 45px Georgia';c.fillText('Happy 30th, Will!',430,50);c.fillStyle='#233b34';c.font='bold 30px Georgia';c.fillText($('#resultname').textContent,430,765);let a=document.createElement('a');a.download='will-birthday-haircut.png';a.href=cv.toDataURL();a.click()};
// The walking avatar reuses the exact Blender head and the LIVE hair and beard state.
const streetHead=(window.WILL_STREET_HEAD||[]).map(p=>({m:importMesh(p),gloss:p.gloss}));
function drawWill(headTransform){
 const oldG=G;G=headTransform;
 for(const p of streetHead)draw(p.m,headTransform,'#fff',p.gloss);
 if(beardDirty)rebuildBeard();if(hairDirty)rebuildShort();
 if(beardMesh)draw(beardMesh,G,'#fff',.04);
 if(shortMesh)draw(shortMesh,G,'#fff',.09);
 for(const l of locks){if(l.len<.105)continue;let n=clamp(Math.round(l.len/.30*12),1,12);draw(hairMeshes[l.style][n-1],hairMatrix(l),scale(rgb(palette[l.color][1]),l.shade),.22)}
 G=oldG;
}
function beginStreetView(cam,target,fov){
 const r=canvas.getBoundingClientRect(),ratio=Math.min(window.devicePixelRatio||1,r.width<600?1:1.25),w=Math.max(320,Math.floor(r.width*ratio)),h=Math.max(220,Math.floor(r.height*ratio));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 eye=cam;VP=mul(perspective(fov*PI/180,w/h,.08,75),lookAt(eye,target));gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(U.uVP,false,VP);gl.uniform3fv(U.uEye,eye);
}
const crowd=window.createStreetCrowd({mesh,decodeBuffer,uploadVertices,draw,model,mul,drawWill,sphere,cube,cylinder,basisFor});
function streetVisible(x,z){const q=project([x,1,z]),m=Math.max(canvas.width,canvas.height)*.22;return q.w>0&&q.x>-m&&q.x<canvas.width+m&&q.y>-m&&q.y<canvas.height+m;}
const street=window.createStreetMode({crowd,streetVisible,sphere,cube,cylinder,model,mul,yaw,draw,basisFor,beginView:beginStreetView,drawWill,textureFromCanvas,canvas,$,fightSound:e=>window.arenaSfx?.(e)});
function exitStreet(){street.leave();finished=false;setRotate(false);pickTool(tool);$('#finish').focus();drawFrame()}
$('#streetEnter').onclick=()=>{window.unlockArenaAudio?.();finished=false;release();$('#modal').classList.remove('show');street.enter()};
$('#streetExit').onclick=exitStreet;
$('#streetResetHair').onclick=()=>{exitStreet();reset();pickTool('scissors');drawFrame()};
$('#revealResetHair').onclick=()=>{finished=false;$('#modal').classList.remove('show');reset();pickTool('scissors');drawFrame();$('#reset').focus()};$('#streetCamera').onclick=()=>street.setCamera();$('#streetRestart').onclick=()=>street.enter();
$('#streetPunch').onclick=()=>street.punch();$('#streetKick').onclick=()=>street.kick();$('#streetGrapple').onclick=()=>street.grapple();$('#streetDash').onclick=()=>street.dash();
$('#streetFocus').onclick=()=>street.focus();
const guardBtn=$('#streetGuard');guardBtn.addEventListener('pointerdown',e=>{e.preventDefault();guardBtn.setPointerCapture(e.pointerId);street.guard(true)});for(const ev of ['pointerup','pointercancel','lostpointercapture'])guardBtn.addEventListener(ev,()=>street.guard(false));
$('#arenaMoves').onclick=()=>street.toggleMoves();$('#arenaCloseMoves').onclick=()=>street.toggleMoves(false);$('#arenaContinue').onclick=()=>street.returnFromBattle(true);$('#arenaRematch').onclick=()=>street.rematch();$('#arenaLeave').onclick=()=>street.returnFromBattle(false);

document.querySelectorAll('[data-move]').forEach(b=>{const k=b.dataset.move;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);street.hold(k,true)});for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>street.hold(k,false))});
document.addEventListener('keyup',e=>{if(street.active)street.input(e,false)});
window.addEventListener?.('blur',()=>street.clearKeys());
document.addEventListener('visibilitychange',()=>{if(document.hidden)street.clearKeys()});
let previous=0,lastRender=0;
function frame(t){let elapsed=Math.max(0,(t-(previous||t))/1000),dt=Math.min(.05,elapsed);previous=t;if(street.active){street.step(Math.min(.12,elapsed));if(t-lastRender>25){street.render();lastRender=t}requestAnimationFrame(frame);return}let diff=targetRotation-rotation;if(diff>PI)diff-=TAU;if(diff<-PI)diff+=TAU;rotation+=diff*(1-Math.exp(-14*dt));if(rotation>PI)rotation-=TAU;if(rotation<-PI)rotation+=TAU;zoom=lerp(zoom,zoomTarget,1-Math.exp(-7*dt));wheelZoom=lerp(wheelZoom,wheelTarget,1-Math.exp(-12*dt));tilt=lerp(tilt,tiltTarget,1-Math.exp(-11*dt));tickPhysics(dt);if(down&&!rotMode&&!orbiting&&pointer&&t-lastAction>70){apply(pointer);lastAction=t}const moving=down||hairDirty||beardDirty||Math.abs(diff)>.001||Math.abs(zoomTarget-zoom)>.002||Math.abs(wheelTarget-wheelZoom)>.002||Math.abs(tiltTarget-tilt)>.002||debris.some(p=>!p.settled)||locks.some(l=>Math.abs(l.vx)+Math.abs(l.vz)>.025);if(t-lastRender>(moving?25:140)){drawFrame();lastRender=t}requestAnimationFrame(frame)}
update();requestAnimationFrame(frame);
})();
