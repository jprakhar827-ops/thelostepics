// The Lost Epics paper theatre. The page scroll moves a level camera past six paper stages; the figures are jointed paper that bends, breathes and acts.
import * as T from 'three';
const $=s=>document.querySelector(s),canvas=$('#stage'),line=$('.open'),stories=[...document.querySelectorAll('.story')],cover=$('#films'),about=$('#about');
const {sin,cos,abs,min,max,exp,hypot,PI}=Math,clamp=(v,a=0,b=1)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t),ramp=(v,a,b)=>ease(clamp((v-a)/(b-a))),wrap=(v,L)=>((v+L/2)%L+L)%L-L/2;
const calm=matchMedia('(prefers-reduced-motion:reduce)');const upright=()=>innerWidth<760||innerWidth<=innerHeight;let still=calm.matches,phone=upright(); // phones and tablets held upright: the scene above, the card below
const r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});   // no WebGL: this throws and the plain picture stays
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.shadowMap.autoUpdate=false;r.setOpaqueSort((a,b)=>a.renderOrder-b.renderOrder||a.z-b.z||a.id-b.id);   // nearest solid paper first, so nothing hidden is painted
// soft shadow edge from 4 reads instead of 17
T.ShaderChunk.shadowmap_pars_fragment=T.ShaderChunk.shadowmap_pars_fragment.replace(/(#if defined\( SHADOWMAP_TYPE_PCF \))[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))/,`$1
vec2 px=1./shadowMapSize,f=fract(shadowCoord.xy*shadowMapSize-.5),u=(floor(shadowCoord.xy*shadowMapSize-.5)+.5)*px;
shadow=mix(mix(texture2DCompare(shadowMap,u,shadowCoord.z),texture2DCompare(shadowMap,u+vec2(px.x,0.),shadowCoord.z),f.x),mix(texture2DCompare(shadowMap,u+vec2(0.,px.y),shadowCoord.z),texture2DCompare(shadowMap,u+px,shadowCoord.z),f.x),f.y);
$2`);
const scene=new T.Scene(),TAN=Math.tan(PI*14/180),cam=new T.PerspectiveCamera(28,1,1,80),amb=new T.AmbientLight('#fff',2),sun=new T.DirectionalLight('#fff',1.25);
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-14,right:14,top:11,bottom:-9,near:1,far:46});sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;scene.add(amb,sun,sun.target);
const X=[0,26,52,98,124,150],DRIVE=20,off=n=>n===2?X[2]+DRIVE:X[n];   // the third stage is a road DRIVE units long
// sky top, sky bottom, four hills from far to near, front paper, cloud, torn rim
const PAL=[['#231d4f','#e58a62','#a9506a','#74396a','#49295f','#2f2358','#221a45','#e9a487','#fbe6cd'],['#f2bd57','#fdeec6','#e08a45','#bd5432','#8a3136','#552440','#331831','#fff4dc','#fbeed8'],['#2b8796','#c9e7d2','#dfb06a','#c28546','#955933','#643b2a','#3b2320','#f7fbef','#fbeed8'],['#470d2c','#c44a4c','#9c2a45','#771c3e','#561335','#3b0d2a','#26081d','#d9705f','#eebf9f'],['#0b1330','#3f5296','#2f4280','#212f66','#16204c','#0e1638','#080d26','#6f82bd','#8d9bd0'],['#f29b98','#fee9cf','#d97f92','#ad547c','#743d73','#4a2b63','#2b2150','#fff1e2','#fdeadb']].map(p=>p.map(c=>new T.Color(c)));
// light of each stage: room colour and strength, lamp colour and strength, where the lamp hangs
const LAMP=[['#fff3e6',2.15,'#ffffff',1.25,-5,10,15],['#fff3e6',2.15,'#fff8ea',1.28,-7,9,14],['#fff3e6',2.12,'#ffffff',1.3,6,9,14],['#ffeee6',2.05,'#ffe4cc',1.36,-6,9,13],['#bccaff',1.98,'#ff9f60',1.45,5.5,3.4,13],['#fff3e6',2.2,'#ffffff',1.25,-5,10,15]].map(l=>[new T.Color(l[0]),l[1],new T.Color(l[2]),...l.slice(3)]);

// ---- loading: the paper pieces come in two packs, the title scene first (build.py makes them) ----
const pack=async f=>{const q=await fetch(f);if(!q.ok)throw Error(f);const b=await q.arrayBuffer(),n=new DataView(b).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n)));return {...h,get:k=>new Blob([new Uint8Array(b,4+n+h.at[k][0],h.at[k][1])],{type:'image/webp'})}};
const one=await pack('pieces1.bin?10'),rest=pack('pieces2.bin?10');rest.catch(()=>{});
const load=async n=>n in one.at?one.get(n):(await rest).get(n),queue=[],size=one.size,cells=one.mesh.cells,waits=[];
const tex=(n,flat)=>{const t=new T.Texture();t.colorSpace=flat?T.NoColorSpace:T.SRGBColorSpace;t.flipY=false;waits.push(async()=>{try{const b=await load(n);t.image=await createImageBitmap(b,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'});t.needsUpdate=true;queue.push(t)}catch{}});return t},cache={},pic=n=>cache[n]??=tex(n);

// ---- paper ----
// every piece has two materials: its solid middle hides what is behind it, only its torn edge is blended
const mats={},skin=(n,o={},key=n)=>mats[key]??=[0,1].map(edge=>new T.MeshLambertMaterial({map:pic(n),side:T.DoubleSide,...(edge?{alphaTest:.04,transparent:true,forceSinglePass:true}:{}),...o}));
// one sheet: a small grid that leaves out the cells without paper. Its origin is its foot, or its middle
function sheet(n,h,{mid=false,mat,at,w=h*size[n][0]/size[n][1],rows=99}={}){
 const [nx,ny,c]=cells[n],y0=mid?h/2:0,id=new Int32Array((nx+1)*(ny+1)).fill(-1),B=[],uv=[],solid=[],edge=[];
 const pt=(i,j)=>{const q=j*(nx+1)+i;if(id[q]<0){id[q]=B.length/2;const u=i/nx,v=j/ny;B.push(((at?mix(at[0],at[2],u):u)-.5)*w,(1-(at?mix(at[1],at[3],v):v))*h-y0);uv.push(u,1-v)}return id[q]};
 for(let j=0;j<min(ny,rows);j++)for(let i=0;i<nx;i++){const k=c.charCodeAt(j*nx+i)-48;if(!k)continue;const a=pt(i,j),b=pt(i+1,j),d=pt(i,j+1),e=pt(i+1,j+1);(k>1?solid:edge).push(a,d,b,d,e,b)}
 const V=B.length/2,P=new Float32Array(V*3),Q=new Float32Array(V*3),g=new T.BufferGeometry();for(let k=0;k<V;k++){P[k*3]=B[k*2];P[k*3+1]=B[k*2+1];Q[k*3+2]=1}
 g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(Q,3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(uv),2));g.setIndex([...solid,...edge]);
 if(solid.length)g.addGroup(0,solid.length,0);if(edge.length)g.addGroup(solid.length,edge.length,1);
 const m=new T.Mesh(g,mat||skin(n));m.castShadow=m.receiveShadow=true;return Object.assign(m,{w,h,y0,B:new Float32Array(B)})}
// coloured torn paper. When the story moves on, the next stage's paper slides over it with a torn edge, far layers first
const U={go:{value:0},res:{value:new T.Vector2(1,1)},rA:{value:new T.Color},rB:{value:new T.Color}},tints=[[U.rA.value,U.rB.value,8]];
const WIPE='uniform vec3 rA,rB;uniform vec2 res;uniform float go,lag;float tear(float y){return sin(y*11.)*.014+sin(y*27.+2.)*.007+sin(y*63.+1.)*.0035+sin(y*141.)*.0018;}\nfloat wipe(){vec2 s=gl_FragCoord.xy/res;return s.x-mix(1.13,-.13,clamp(go*1.5-lag*.5,0.,1.))+tear(s.y+lag*7.);}\n';
function paper(map,i,lag){const u={...U,tA:{value:new T.Color},tB:{value:new T.Color},lag:{value:lag}};tints.push([u.tA.value,u.tB.value,i]);
 return [0,1].map(edge=>{const m=new T.MeshLambertMaterial({map,...(edge?{alphaTest:.04,transparent:true}:{})});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.fragmentShader='uniform vec3 tA,tB;'+WIPE+s.fragmentShader.replace('#include <map_fragment>',`vec4 q=texture2D(map,vMapUv);vec3 rim=rA,tint=tA;float sh=1.;
 if(go>0.){float e=wipe()+(q.r-.5)*.006,on=step(0.,e);rim=mix(rA,rB,on);tint=mix(mix(tA,tB,on),rim,on*(1.-smoothstep(.007,.0085,e)));sh=1.-.42*(1.-on)*(1.-smoothstep(0.,.03,-e));}
 diffuseColor=vec4(mix(rim,tint,smoothstep(.3,.7,q.g))*(.72+.56*q.r)*sh,q.a);`)};return m})}
// long torn strips: texture, colour, height of the edge, depth, rows of paper needed
const ground=[[0,2,3.5,-10,15],[1,3,2.35,-6.5,15],[2,4,1.35,-3.4,15],[1,5,.55,-1.3,15],[2,6,.12,1.3,26],[1,6,-1.6,2.8,26]].map(([k,c,y,z,rows],i)=>{const t=tex('torn'+k,true);t.wrapS=T.RepeatWrapping;
 const mat=paper(t,c,.2+i*.15),p=sheet('torn'+k,9.75,{w:26,mat,rows}),g=new T.Group();g.home=14-(i*9.62)%26;g.position.set(g.home,y-8.15,z);
 for(let n=0;n<10;n++){const m=n?new T.Mesh(p.geometry,mat):p;m.position.x=-31+n*26;m.castShadow=i>0&&i<5;m.receiveShadow=true;g.add(m)}scene.add(g);return g});
const sky=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({uniforms:{...U,lag:{value:0},a:{value:new T.Color()},b:{value:new T.Color()},c:{value:new T.Color()},d:{value:new T.Color()},g:{value:Object.assign(tex('grain',true),{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping})},o:{value:0},w:{value:1.8}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform vec3 a,b,c,d;uniform sampler2D g;uniform float o,w;varying vec2 v;'+WIPE+'void main(){float n=texture2D(g,v*vec2(2.8*w,2.8)+vec2(o,0.)).r,k=smoothstep(.34,.86,v.y+(n-.5)*.05);vec3 q=mix(b,a,k);if(go>0.){float e=wipe()+(n-.5)*.006,on=step(0.,e);q=mix(mix(q,mix(d,c,k),on),rB,on*(1.-smoothstep(.007,.0085,e)));q*=1.-.42*(1.-on)*(1.-smoothstep(0.,.03,-e));}gl_FragColor=vec4(q*(.82+.36*n),1.);\n#include <colorspace_fragment>\n}'}));scene.add(sky);
{const u=sky.material.uniforms;tints.push([u.a.value,u.c.value,0],[u.b.value,u.d.value,1])}
const puffs=[0,1].map(k=>paper(tex('cloud'+k,true),7,.1)),clouds=[[0,4.9,-8,3.4,.16,phone?0:-14],[1,5.7,-9,2.4,.1,9],[0,4.2,-9.4,2.6,.12,17],[1,5.2,-7.4,2,.2,25]].map(([k,y,z,w,v,o])=>{const m=sheet('cloud'+k,w*size['cloud'+k][1]/size['cloud'+k][0],{mid:true,mat:puffs[k]});m.castShadow=false;m.position.set(o,y,z);scene.add(m);return Object.assign(m,{v,o})});

// ---- joints ----
// kind, pivot u and v (in % of the picture), softness along its length (0 stiff, 1 cloth), soft edge, then areas [u,v,radius, u,v,radius] (radii in picture heights)
const RIG={
yama:[['head',53,24,0,.05,[53,20,.085,51,5,.085]],['cloth',33,44,1,.06,[26,56,.06,13,74,.08]],['hang',87,57,.5,.025,[87,62,.055,92,84,.055]],['arm',52,47,0,.045,[45,37,.03,29,20,.08]]],
bhishma:[['cloth',47,20,1,.03,[46,25,.045,45,34,.03]],['head',50,24,0,.05,[50,19,.08,50,6,.08]],['cloth',78,45,1,.06,[82,56,.06,88,72,.08]],['arm',10,48,0,.03,[7,10,.03,10,50,.04],[10,50,.04,24,93,.03]]],
duryo:[['head',47,24,0,.05,[47,19,.085,47,6,.085]],['cloth',80,45,1,.06,[84,56,.06,90,73,.07]],['arm',9,55,0,.03,[12,63,.03,17,87,.06]]],
krishna:[['tip',57,13,.6,.03,[61,11,.02,69,4,.04]],['head',48,27,0,.05,[48,21,.075,50,8,.08],[60,11,.02,70,3,.03]],['cloth',17,49,1,.03,[18,58,.035,17,74,.045]],['cloth',81,46,1,.05,[84,56,.05,84,74,.05]],['hand',21,46,.3,.03,[15,52,.025,8,60,.025]]],
arjuna:[['head',38,23,0,.045,[39,18,.08,37,6,.08]],['arm',62,37,.15,.03,[70,45,.03,83,50,.05],[92,14,.04,93,38,.04],[86,46,.04,62,70,.03]],['cloth',50,60,1,.05,[50,68,.05,52,85,.06]]],
draupadi:[['head',33,20,0,.04,[34,14,.07,34,4,.07]],['cloth',21,17,1,.02,[20,24,.025,14,47,.025]],['cloth',62,46,1,.07,[68,62,.06,84,90,.08]],['arm',10,37,0,.02,[7,47,.02,6,58,.025]]],
parikshit:[['head',45,19,0,.04,[46,14,.065,47,4,.07]],['cloth',85,37,1,.04,[86,48,.05,86,70,.05]],['arm',12,30,0,.03,[10,44,.035,20,58,.035]]],
goodman:[['head',42,19,0,.04,[43,13,.065,43,4,.065]],['hang',60,46,.6,.03,[70,53,.05,75,62,.05]],['arm',10,40,0,.02,[7,50,.025,9,60,.025]]],
rath:[['mast',18.1,54.5,0,.05,[19.2,50,.02,19.3,38,.03],[21,34,.04,27.4,26,.04],[14,22,.09,41,22,.09],[27.6,14,.05,27.6,3,.05],[5,14,.06,25,8,.08]],['head',32.2,42.6,0,.035,[33.1,38.4,.05,31.8,31.5,.052]],['tip',59.8,36.2,.5,.02,[58.6,34.4,.016,56.8,32,.022]],['head',62.6,44.4,0,.035,[62.9,41,.045,61.6,33.5,.052],[58.6,34.4,.016,56.8,32,.025]],['cloth',55.6,64,1,.025,[54.2,68,.025,53,71.4,.03]]],
horse:[['tail',31,35,1,.06,[22,37,.07,5,44,.07]],['fb',82.6,74,0,.035,[85,78.2,.075,93,92.5,.11]],['fa',69.8,62,.15,.06,[76,67,.065,83,74.5,.065],[85,78.2,.085,93,92.5,.12]],['fd',89.4,62.6,0,.035,[91.6,67,.065,97,80.5,.1]],['fc',79.5,60.5,.15,.05,[85,61,.055,90,62.5,.06],[91.6,67,.075,97,80.5,.11]],
 ['hb',20.4,68,0,.035,[17.8,74,.07,9.6,86.5,.1]],['ha',33,59,.15,.05,[26,64.5,.055,20,68,.055],[17.8,74,.08,9.6,86.5,.11]],['hd',27.8,74.5,0,.035,[25.4,80,.065,19,94,.1]],['hc',42.5,61.5,.15,.05,[36,68.5,.055,28.5,75,.055],[25.4,80,.075,19,94,.11]],
 ['mane',77,14,.8,.03,[70,14.5,.035,63,24.5,.05]],['plume',86.4,9.6,1,.015,[85,5.5,.025,81,2.6,.03]],['nod',86.5,16,.1,.06,[91.5,24,.08,97,35,.05]],['neck',71,36,.5,.1,[80,26,.09,91,22,.1],[72,16,.07,63,25,.06],[86,6,.05,81,3,.04]]],
snake:[['tail',88,66,1,.03,[86,60,.04,92,50,.04]],['hood',44,46,1,.06,[46,34,.17,47,22,.24],[47,22,.24,46,6,.17]],['neck',37,72,1,.05,[37,64,.09,46,24,.24],[46,24,.24,46,6,.17]]]};
const seg=(x,y,[a,b,c,d,e,f],k)=>{const X=a/100*k,Y=b/100,dx=d/100*k-X,dy=e/100-Y,t=clamp(((x-X)*dx+(y-Y)*dy)/(dx*dx+dy*dy||1));return hypot(x-X-dx*t,y-Y-dy*t)-mix(c,f,t)};
function wear(rig,m){   // how strongly each joint holds each point of the paper. A point of a horse's leg belongs to the nearest leg only
 const {w,h,y0,B}=m,k=w/h,legs={},leg=j=>/^[fh][a-d]$/.test(j.kind)&&j.kind[0]+(j.kind[1]>'b');for(const j of rig.J)if(leg(j))(legs[leg(j)]??=[]).push(...j.areas);
 const axis=(x,y,l)=>min(...l.map(([a,b,,d,e])=>seg(x,y,[a,b,0,d,e,0],k))),mine=(x,y,j)=>!leg(j)||Object.entries(legs).every(([n,l])=>n===leg(j)||axis(x,y,l)>=axis(x,y,legs[leg(j)]));
 const W=rig.J.map(j=>{const I=[],S=[],px=j.u*k,last=j.areas.at(-1),L=hypot(last[3]/100*k-px,last[4]/100-j.p)||1;for(let n=0;n<B.length/2;n++){const x=(B[n*2]/w+.5)*k,y=1-(B[n*2+1]+y0)/h,d=min(...j.areas.map(a=>seg(x,y,a,k))),s=(1-ease(clamp(d/j.soft)))*mix(1,clamp(hypot(x-px,y-j.p)/L),j.flex);if(s>.004&&mine(x,y,j)){I.push(n*2);S.push(s)}}return [new Uint16Array(I),new Float32Array(S)]});
 m.frustumCulled=false;const {position:P,normal:Q}=m.geometry.attributes;P.setUsage(T.DynamicDrawUsage);Q.setUsage(T.DynamicDrawUsage);rig.skins.push({m,B,W,P,Q})}
function fig(n,h,{mid,mat,top=false}={}){   // a sheet that can bend, with the joints listed for it
 const m=sheet(n,h,{mid,mat}),rig={h,y0:m.y0,top,skins:[],J:(RIG[n]||[]).map(([kind,u,v,flex,soft,...areas],i)=>({kind,u:u/100,p:v/100,x:(u/100-.5)*m.w,y:(1-v/100)*h-m.y0,flex,soft,areas,a:0,v:0,aim:0,wide:0,o:i*2.1}))};
 for(const j of rig.J)rig[j.kind]??=j;rig.heads=rig.J.filter(j=>j.kind==='head');wear(rig,m);
 if(n==='krishna'){const l=sheet('lids',h,{w:m.w,at:one.mesh.lids});l.castShadow=false;l.visible=false;l.position.z=.012;m.add(l);wear(rig,l);rig.lids=l}
 m.rig=rig;return m}
const N=20,F=()=>new Float32Array(N+1),CX=F(),CY=F(),CZ=F(),ST=F(),CT=F(),SP=F(),CP=F(),tmp=new Float32Array(6000);
// th: how far the sheet leans to the viewer at its base, middle and tip. ph: the same, sideways
function pose(rig,th,ph,warp){
 const {h,y0,top}=rig,ds=h/N;let x=0,y=0,z=0;
 for(let i=0;i<=N;i++){const s=i/N,a=(1-s)*(1-s),b=2*s*(1-s),c=s*s,t=a*th[0]+b*th[1]+c*th[2],p=a*ph[0]+b*ph[1]+c*ph[2];ST[i]=sin(t);CT[i]=cos(t);SP[i]=sin(p);CP[i]=cos(p);if(i){x-=(SP[i]+SP[i-1])*.5*ds;y+=(CP[i]*CT[i]+CP[i-1]*CT[i-1])*.5*ds;z+=(CP[i]*ST[i]+CP[i-1]*ST[i-1])*.5*ds}CX[i]=x;CY[i]=y;CZ[i]=z}
 for(const {m,B,W,P,Q} of rig.skins){if(!m.visible)continue;tmp.set(B);
  for(let n=0;n<W.length;n++){const j=rig.J[n];if(abs(j.a)<2e-4&&!j.wide)continue;const [I,S]=W[n];for(let k=0;k<I.length;k++){const q=I[k],a=j.a*S[k],c=1-a*a/2+a*a*a*a/24,s=a-a*a*a/6,dx=(tmp[q]-j.x)*(1+j.wide*S[k]),dy=tmp[q+1]-j.y;tmp[q]=j.x+dx*c-dy*s;tmp[q+1]=j.y+dx*s+dy*c}}
  if(warp)warp(tmp,B.length);
  const p=P.array,nn=Q.array;
  for(let k=0,o=0;k<B.length;k+=2,o+=3){const d=top?h-y0-tmp[k+1]:tmp[k+1]+y0,g=clamp(d,0,h)/ds,i=min(N-1,g|0),f=g-i,e=d-clamp(d,0,h),u=tmp[k],st=mix(ST[i],ST[i+1],f),ct=mix(CT[i],CT[i+1],f),sp=mix(SP[i],SP[i+1],f),cp=mix(CP[i],CP[i+1],f),yy=mix(CY[i],CY[i+1],f)+u*sp*ct+e*cp*ct;
   p[o]=mix(CX[i],CX[i+1],f)+u*cp-e*sp;p[o+1]=top?h-y0-yy:yy-y0;p[o+2]=mix(CZ[i],CZ[i+1],f)+u*sp*st+e*cp*st;nn[o+1]=top?st:-st;nn[o+2]=ct}
  P.needsUpdate=true;const tilted=abs(th[1])+abs(th[2])+abs(th[0])>.004;if(tilted||rig.lit)Q.needsUpdate=true;rig.lit=tilted}}

// ---- actors ----
// three springs, foot, middle and tip, take each one from folded away (0) to standing (1): the tip always follows late
const acts=[],stage=X.map(x=>{const g=new T.Group();g.position.x=x;scene.add(g);return g});
function act(i,m,o){const h=new T.Group();h.add(m);stage[i].add(h);const a={i,h,m,rig:m.rig,x:0,y:0,z:0,ps:1,ds:1,delay:0,how:'pop',far:7,s:[0,0,0],v:[0,0,0],th:[0,0,0],ph:[0,0,0],W:0,w:0,L:0,l:0,t:-1,dx:0,dy:0,bow:0,tilt:0,p:acts.length*1.7,...o};a.px??=a.x;a.py??=a.y;h.position.z=a.z;acts.push(a);return a}
// 1 the title: gold letters, so the sun behind them is a deeper orange
// a letter with its dark paper layer: both bend together. Neighbouring layers overlap, so their soft edges must not hide each other
const backed=(m,n)=>{skin(n)[1].depthWrite=false;const l=sheet(n,m.h*size[n][1]/size[n.replace('NB','NAME').replace('TB','THE')][1],{mid:true});l.castShadow=false;l.position.z=-.05;m.add(l);wear(m.rig,l);return m};
const discs=[1,2,3,4].map(n=>act(0,sheet('sun'+n,[5.4,4.35,3.35,2.5][n-1],{mid:true,mat:skin('sun'+n,{color:['#cf6a6a','#dc7468','#e88468','#f39a72'][n-1]},'title'+n)}),{y:3.1,py:2.3,ps:.78,z:-9.1+n*.13,how:'rise',far:6,delay:n*.12}));
{const L=[...Array(9).keys()].map(i=>backed(fig('NAME'+i,1.42,{mid:true,top:true}),'NB'+i)),row=(l,gap,sp)=>{let x=0;const o=l.map(i=>{if(i===4&&sp)x+=sp;const c=x+L[i].w/2;x+=L[i].w+gap;return c});return o.map(c=>c-(x-gap)/2)},wide=row([0,1,2,3,4,5,6,7,8],.05,.55),two=[...row([0,1,2,3],.05),...row([4,5,6,7,8],.05)];
L.forEach((m,i)=>(m.castShadow=false,act(0,m,{x:wide[i],y:4.02,px:two[i]*.8,py:i<4?5.02:3.84,ps:.8,z:-1.25,how:'drop',far:7,delay:.45+i*.075})));
const S=[0,1,2].map(i=>backed(fig('THE'+i,.56,{mid:true,top:true}),'TB'+i));let x=-S.reduce((q,m)=>q+m.w+.04,-.04)/2;S.forEach((m,i)=>{m.castShadow=false;act(0,m,{x:x+m.w/2,px:(x+m.w/2)*.75,ps:.75,y:5.05,py:5.8,z:-1.2,how:'drop',far:6,delay:.3+i*.07});x+=m.w+.04})}
// how each one greets the visitor when the page starts to move: + bows, - leans back
[['yama',3.25,-3.6,-1,-.62,.85,.12],['bhishma',3.3,3.85,1,-.62,.85,.42],['draupadi',3.05,-5.0,-1.72,0,1,.5],['duryo',3.15,5.05,9,0,1,-.2],['krishna',3.2,-2.3,0,.25,1.02,0],['arjuna',3.2,2.25,1.62,.1,1,.55]].forEach(([n,h,x,px,z,ps,greet],i)=>act(0,fig(n,h),{x,px,z,ps,y:-.12,delay:.85+i*.13,fx(a){a.bow=greet*ramp(Q[0],.1+i*.05,.5+i*.05)}}));
const firstLoad=waits.length;
// 2 seven days: each sun flips over and goes dark, the snake rises and strikes
const days=[...Array(7).keys()].map(i=>{const a=i/6*PI,g=new T.Group();['sun1','sun3'].forEach((n,j)=>{const m=sheet(n,[.86,.56][j],{mid:true,mat:skin(n,{},n+'day'+i)});m.position.z=j*.12;g.add(m)});return Object.assign(act(1,g,{x:2.55-cos(a)*3.15,y:3.35+sin(a)*1.45,px:-cos(a)*2.1,py:4.1+sin(a)*1.25,ps:.8,z:-2.2,how:'drop',far:5,delay:.1+i*.16}),{f:0,g:0})});
let lunge=0,lv=0,bitten=-1;
const snake=act(1,fig('snake',4.3),{x:4.05,px:1.05,y:-.35,z:-.5,how:'rise',far:4,delay:.5,ps:.86,fx(a,t,dt){const up=ramp(day,.2,5),b=day>7;if(b&&bitten<0)bitten=0;if(!b)bitten=-1;else bitten+=dt;const mouth=b&&bitten>.05;if(mouth!==a.open){a.open=mouth;a.m.material.forEach(m=>m.map=pic(mouth?'strike':'snake'))}
 const want=b?bitten<.24?-.4:bitten<.7?1.1:.35:0;lv+=((want-lunge)*170-lv*15)*dt;lunge+=lv*dt;a.dy=-(1-up)*2.5;a.dx=-lunge*(phone?.3:.62);const {neck,hood,tail}=a.rig,sw=mix(.4,1,up);neck.a=sin(t*1.05)*.055*sw+lunge*.44;hood.a=sin(t*1.05-1.1)*.075*sw-lunge*.2;hood.wide=.035*sin(t*2.1)+up*.05+max(0,lunge)*.07;tail.a=sin(t*2.6)*.2;a.bow=max(0,lunge)*.4;if(b&&bitten>.24&&bitten<.5)blow(X[1]+a.X-2.4,-3.2)}});
const king=act(1,fig('parikshit',2.75),{x:.75,px:-1.65,y:.22,z:.35,delay:.3,fx(a,t){a.rig.head.aim=-.06*ramp(day,3,7)}});pic('strike');
// 3 the road to Kurukshetra: the wheels, the horses and the ground never stop
const car=new T.Group(),wheels=[],horses=[],reins=[],RK=4.4/size.rath[1],at2=(x,y)=>[(x-size.rath[0]/2)*RK,(size.rath[1]-12-y)*RK];let rath;{const put=(m,x,y,z)=>{const [a,b]=at2(x,y);m.position.set(a,b,z);car.add(m);return m};
rath=fig('rath',4.4);rath.position.y=-12*RK;car.add(rath);const p=sheet('pole',64*RK,{mid:true});p.receiveShadow=false;put(p,1530,1052,-.07);p.rotation.z=.115;
const dark=skin('wheel',{color:'#75604f'},'wheelfar');for(const [x,y,d,z,R,mat] of [[347.5,1130.7,412,.13,206],[951.7,1173.7,340,.13,170],[492,1112,352,-.42,206,dark],[1050,1140,296,-.42,170,dark]])wheels.push(Object.assign(put(sheet('wheel',d*RK,{mid:true,mat}),x,y,z),{R:R*RK}));
// four white horses, as in the Gita; each one runs a little behind its neighbour
[[1330,0,.3,0],[1372,14,-.16,.75,'#efe7dc'],[1420,30,-.3,1.7,'#dfd5c9'],[1466,46,-.5,2.5,'#cfc3b6']].forEach(([x,up,z,p,color],n)=>{const h=fig('horse',2.5,color?{mat:skin('horse',{color},'horse'+n)}:{});h.position.set(at2(x,0)[0]+h.w/2,up*RK,z);car.add(h);horses.push({h,p,x:h.position.x,y:h.position.y})});
pic('rein').wrapS=T.MirroredRepeatWrapping;const N=14;for(const [y,n,z] of [[889,0,.42],[864,1,-.1]]){const g=new T.BufferGeometry(),uv=[],ix=[],P=new T.BufferAttribute(new Float32Array((N+1)*6),3).setUsage(T.DynamicDrawUsage),Q=new Float32Array((N+1)*6);for(let k=0;k<=N;k++){uv.push(k/N*7,0,k/N*7,1);Q[k*6+2]=Q[k*6+5]=1;if(k<N)ix.push(k*2,k*2+2,k*2+1,k*2+1,k*2+2,k*2+3)}
 g.setAttribute('position',P);g.setAttribute('normal',new T.BufferAttribute(Q,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);const m=new T.Mesh(g,skin('rein')[1]);m.frustumCulled=false;m.castShadow=true;car.add(m);reins.push({P,n,z,N,a:at2(1424,y)})}}
const GAIT=2.05,FX=(398/size.rath[0]-.5)*rath.w,FY=4.4*(1-236/size.rath[1]),flagWave=(q,n)=>{for(let k=0;k<n;k+=2){if(q[k]>FX||q[k+1]<FY)continue;const u=(FX-q[k])/1.1;q[k+1]+=(sin(t*7.2-u*6.2)*.085+sin(t*11.3-u*9)*.03)*u;q[k]+=.05*u*sin(t*7.2-u*6.2+1.2)}};
const ride=act(2,car,{x:.3,px:-1.24,ds:.88,y:.3,z:.1,how:'side',far:-13,ps:.585});
// the army on the ridge, and the two he knows
const army=['arjuna','bhishma','duryo'].map((n,k)=>{const g=sheet(n,1.6).geometry,m=new T.InstancedMesh(g,skin(n,{color:['#9a6236','#a87247','#8a5230'][k]},n+'ranks'),9);m.frustumCulled=m.receiveShadow=false;m.position.z=-4.9;stage[2].add(m);return m}),ranks=[...Array(27).keys()].map(i=>{const back=i>14;return {k:i%3,n:i/3|0,x:back?(i-15)*1.02+(i>20?8:0):i*1.0+(i>7?7.5:0),y:back?2.02:.98,z:back?-2.9:i%3*.05,s:(back?1.05:1)*(1+(i*7%5-2)*.025),f:i%2?1:-1}}),one4=new T.Object3D;
const elders=[['bhishma',2.75,9.4],['duryo',2.6,25.2]].map(([n,h,x0])=>act(2,fig(n,h),{x:0,z:-4.35,y:.8,x0,own:true}));
// 4 the scales: gold keeps falling, then one lotus outweighs it
const scale=new T.Group(),beam=new T.Group(),pans=[],coins=[];let lotus;{const k=4.3/871,b=sheet('beam',k*106*1.04,{mid:true});scale.add(sheet('stand',4.3));beam.position.set(0,3.36,-.06);b.position.y=.05;beam.add(b);scale.add(beam);['panL','panR'].forEach((n,i)=>{const g=new T.Group(),p=sheet(n,2.37,{mid:true});p.position.y=-1.18;g.add(p);const l=i?sheet('coins',.72):fig('lotus',.62);l.position.set(0,i?-2.06:-2.02,-.05);g.add(l);if(!i)lotus=l;g.position.z=.08+i*.02;g.a=g.v=0;scale.add(g);pans.push(g)});
[[-.5,-1.9,.05],[.47,-1.92,.04],[-.27,-1.8,.07],[.3,-1.78,.06],[.55,-1.74,.03],[-.56,-1.72,.02],[.08,-1.62,.08]].forEach(([x,y,z],i)=>{const m=sheet(i%2?'coinB':'coinA',.25,{mid:true});m.position.set(x,y,z);m.visible=false;pans[1].add(m);coins.push({m,y,o:7,v:0,r:(i*1.3%1-.5)*.7})})}
let tilt=0,tv=0,bloomed=0,bv=0;
const scales=act(3,scale,{ds:.95,x:-2.35,px:0,y:-.05,z:-.1,delay:.1,ps:.92}),queen=act(3,fig('draupadi',3),{x:-4.95,px:-1.95,y:0,z:.45,ps:.86,delay:.25,fx(a){a.rig.head.aim=.05-.09*ramp(Q[3],.6,.85);a.bow=-.05*ramp(Q[3],.65,.9)}});
act(3,fig('duryo',3.05),{x:.4,px:1.9,y:0,z:.45,ps:.86,delay:.35,fx(a,t){const win=ramp(Q[3],.1,.3)*(1-ramp(Q[3],.6,.72));a.shake=win*(.5+.5*sin(t*.9))*sin(t*19)*.012;a.bow=-.12*win+.2*ramp(Q[3],.7,.9);a.rig.head.aim=-.07*win+.1*ramp(Q[3],.7,.9)}});
// 5 the road of Yama
const yama=act(4,fig('yama',5.1),{x:3.35,px:.75,y:-.2,z:-.7,how:'rise',far:6.4,delay:.2,ps:.95,fx(a){const n=ramp(Q[4],.05,.6);a.rig.head.aim=.09*n;a.bow=.1*n}});
const flames=[],glow=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{k:{value:1}},vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;uniform float k;void main(){float d=max(0.,1.-length(v));gl_FragColor=vec4(vec3(1.,.42,.12)*d*d*.62*k,1.);}'});
for(const [x,px,z] of [[1.45,-.95,.55],[5.15,2.05,.55]]){const g=new T.Group(),mat=skin('flame',{emissive:'#ff7a1c',emissiveIntensity:.62,emissiveMap:pic('flame')});[[0,.62,-.09,1.62,0],[-.2,.62,-.04,1.15,2],[.17,.6,.05,.82,4]].forEach(([fx,fy,fz,h,p])=>{const f=fig('flame',h,{mat});f.castShadow=false;f.position.set(fx,fy,fz);g.add(f);flames.push({f,p:p+x,h})});g.add(sheet('altar',.78));const l=new T.Mesh(new T.PlaneGeometry(6.4,6.4),glow);l.position.set(0,1.1,-.2);l.renderOrder=1;g.add(l);act(4,g,{x,px,y:-.05,z,ps:.85,delay:.35})}
const soul=act(4,fig('goodman',2.3,{mat:skin('goodman',{color:'#bcd0ff',emissive:'#7f9cff',emissiveIntensity:.35,emissiveMap:pic('goodman')})}),{x:-1.75,px:-2.35,y:.05,z:.25,delay:.3,fx(a,t){const L=phone?1.15:2.1,go=ramp(Q[4],.02,.62),up=ramp(Q[4],.66,1),c=go*L*5.4;a.dx=go*L;const walk=min(1,abs(go-(a.g0??go))*400);a.g0=mix(a.g0??go,go,.2);a.k=mix(a.k||0,walk,.12);a.dy=abs(sin(c))*.075*a.k+up*1.25+sin(t*1.4)*.04*up;a.tilt=sin(c)*.05*a.k;a.rig.head.aim=-.12*ramp(Q[4],.35,.65)*(1-up)}});
// 6 the lotus
const PET={b2:0,b1:-32,b3:32,s1:-62,s2:62,m1:-48,m2:48,u1:-22,u3:22,u2:0,o1:-84,o2:84,pod:0,i1:-48,i2:48,l1:-66,l2:66,d1:-96,d2:96,f2:0,f1:0},lotusBig=new T.Group(),petals=Object.entries(PET).map(([k,a],i)=>{const H=4,m=fig('l_'+k,H,{mid:true}),g=new T.Group(),oy=H*.1;m.position.y=oy;g.position.set(0,1.45-oy,i*.035);g.add(m);lotusBig.add(g);return {g,m,a:a*PI/180,late:.25+(1-abs(a)/96)*.75,s:0,v:0,th:[0,0,0]}});
const bloom=act(5,lotusBig,{x:3.1,px:0,y:-.35,py:1.5,z:.1,how:'rise',far:3,ps:.9});act(5,fig('krishna',3.5),{x:3.1,px:0,y:1.15,z:-.5,how:'rise',far:6,delay:1.5,ps:.8,py:3.35});

// ---- size and scroll ----
let dirty=9,drawn=0,dist=15,cy=2,Hv=7,ww=1,wh=1,tops=[],ct=0,at=0,shape='';
const measure=()=>{tops=stories.map(s=>[s.offsetTop,s.offsetHeight]);ct=cover.offsetTop;at=about.offsetTop;dirty=9};
function fit(){measure();const k=[innerWidth,innerHeight,devicePixelRatio].join();if(k===shape)return;shape=k;ww=innerWidth;wh=innerHeight;phone=upright();r.setPixelRatio(min(devicePixelRatio,2));r.setSize(ww,wh,false);r.getDrawingBufferSize(U.res.value);cam.aspect=ww/wh;cam.updateProjectionMatrix();
 Hv=max(phone?11.6+62/wh*6:6.9,(phone?5.3:12.4)/cam.aspect);dist=Hv/(2*TAN);const low=phone?.4:clamp(.15+(Hv-6.9)*.03,.15,.4);cy=Hv*(.5-low);const h=2*(dist+26)*TAN*1.12;sky.scale.set(h*cam.aspect*1.05,h,1);sky.material.uniforms.w.value=cam.aspect*1.05;
 ground[5].visible=!phone;for(const a of acts){a.X=phone?a.px:a.x;a.Y=phone?a.py:a.y;a.h.scale.setScalar(phone?a.ps:a.ds)}}
const where=y=>{   // scroll -> [stage, how far through its story, camera x]
 for(let i=tops.length-1;i>=0;i--){const [t,h]=tops[i];if(y>=t||!i){const q=clamp((y-t)/(h-wh)),go=i<tops.length-1?ease(clamp((y-t-h+wh)/wh)):0,from=X[i]+(i===2?q*DRIVE:0);return [i,q,still?(go>.5?X[i+1]:from):mix(from,X[i+1]??from,go)]}}};
// ---- wind: a gust crosses the stage now and then, and a quick hand on the mouse stirs the paper too ----
let t=0,mx=0,my=0,tx=0,ty=0,hx=0,hy=0,hv=0,blowX=0,blowF=0;const blow=(x,f)=>{blowX=x;blowF=f};
addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const nx=e.clientX/ww-.5;hv=clamp(hv+(nx-tx)*26,-3,3);tx=nx;ty=e.clientY/wh-.5},{passive:true});
const wind=(x,y)=>{const g=(x-cx+15)-(t*7.5)%68;return .75*exp(-g*g/7)+hv*exp(-((x-hx)**2/1.6+(y-hy)**2/4))+blowF*exp(-((x-blowX)**2)/5)};
// tap or click a figure and it hops
addEventListener('pointerdown',e=>{if(still||scrollY>=ct&&scrollY+wh<=at||e.target.closest('a,button,.card,header'))return;const x=cx+(e.clientX/ww-.5)*Hv*cam.aspect,y=cy+(.5-e.clientY/wh)*Hv;let best,d=1.1;for(const a of acts)if(a.rig&&a.t>=0&&abs(a.z)<2){const w=abs(X[a.i]+a.X+a.dx-x)+(a.rig.top?abs(a.Y-y)*2:y>a.Y+a.rig.h?9:0);if(w<d){d=w;best=a}}if(best){best.v[0]-=best.rig.top?3:4.2;best.w+=3;dirty=9}});

// ---- a frame ----
const Q=X.map(()=>0),idle={ms:15,slow:0},C=new T.Color,M=new T.Color('#fff'),DUSK=new T.Color('#b0566a'),WHITE=new T.Color('#fff');
let cx=0,vc=0,day=0,dusk=0,run=0,base=0,held=false,moving=true,last=performance.now(),lastY=-1,first=true,odd=false;
function joints(a,dt){const {rig,W,L}=a;for(const j of rig.J){let g,k=60,d=7;
  if(j.kind==='head')g=.03*sin(t*.53+a.p+j.o)+.016*sin(t*1.27+a.p*2+j.o)-L*.5-W*.12+j.aim;
  else if(j.kind==='mast'){g=.007*sin(t*1.7)+W*.13+L*.35;k=70;d=3.4}
  else if(j.kind==='cloth'){g=.05*sin(t*1.5+a.p+j.o)+.028*sin(t*2.7+a.p*1.3+j.o)+W*1.25+L*1.1;k=38;d=4.4}
  else if(j.kind==='hang'){g=.045*sin(t*1.25+a.p)+W*.7+L*1.6;k=24;d=2.2}
  else if(j.kind==='tip'){g=.07*sin(t*1.8+a.p)-W*.9-L;k=70;d=4}
  else if(j.kind==='hand')g=-.03*sin(t*.8+a.p)-.27*ramp(sin(t*.62+a.p),.35,.9);
  else if(j.kind==='arm')g=.016*sin(t*.85+a.p+j.o)+W*.1+j.aim;
  else continue;
  j.v+=((g-j.a)*k-j.v*d)*dt;j.a+=j.v*dt}}
function frame(now){requestAnimationFrame(frame);if(document.hidden){last=now;return}
 const y=scrollY,busy=moving||dirty>0||y!==lastY||queue.length;if(!busy&&(still||now-drawn<idle.ms))return;
 if(y!==lastY&&y<wh*2.2)line.style.opacity=1-ramp(y,wh*.86,wh*1.12);
 lastY=y;if(y>=ct&&y+wh<=at){last=drawn=now;return}   // the canvas is covered
 const gap=now-last,dt=clamp(gap/1000,0,.05);last=drawn=now;if(dirty>0)dirty--;if(!still)t+=dt;
 idle.slow=gap>26&&gap<200?idle.slow+1:max(0,idle.slow-.5);if(idle.slow>50)idle.ms=32;   // a slow device rests more between pictures; the picture itself stays sharp
 if(queue.length){r.initTexture(queue.shift());dirty=9}
 let [i,q,goal]=where(y),end=y+wh>at&&y>ct;if(end){i=5;q=1;goal=X[5]}
 const from=cx;if(first||still||abs(goal-cx)>60){cx=goal;X.forEach((_,n)=>Q[n]=n<i?1:n===i?q:0)}else cx+=(goal-cx)*(1-exp(-dt*6.5));
 vc=mix(vc,first||abs(cx-from)>9?0:(cx-from)/max(dt,.004),.25);first=false;moving=abs(cx-goal)>.002;
 X.forEach((_,n)=>{const w=n<i?1:n===i?q:0;Q[n]+=(w-Q[n])*(still?1:1-exp(-dt*7));if(abs(w-Q[n])>.002)moving=true});
 mx+=((still?0:tx)-mx)*(1-exp(-dt*3));my+=((still?0:ty)-my)*(1-exp(-dt*3));hx=cx+tx*Hv*cam.aspect;hy=cy-ty*Hv;hv*=exp(-dt*6);blowF*=exp(-dt*5);
 cam.position.set(cx+mx*.5,cy-my*.2,dist);sky.position.set(cam.position.x,cam.position.y,-26);sky.material.uniforms.o.value=cx*.01;
 // which two stages the camera is between
 let a=5,b=5,f=0;if(!end)for(a=0;a<5;a++){if(cx<=off(a)){b=a;break}if(cx<X[a+1]){b=a+1;f=(cx-off(a))/(X[b]-off(a));break}}if(a===5)b=5;if(f>.998){a=b;f=0}
 day=Q[1]*7.7;dusk+=(ramp(day,1,7)-dusk)*(still?1:1-exp(-dt*3));M.copy(WHITE).lerp(DUSK,dusk*.62);
 for(const [c,d,n] of tints){c.copy(PAL[a][n]);d.copy(PAL[b][n]);if(a===1&&n<8)c.multiply(M);if(b===1&&n<8)d.multiply(M)}U.go.value=a===b?0:f;
 {const A=LAMP[a],B=LAMP[b],l=n=>mix(A[n],B[n],f),flick=(a===4?1-f:b===4?f:0)*(sin(t*9)*.05+sin(t*23)*.03),dd=(a===1?1-f:b===1?f:0),sw=clamp(day/7);amb.color.copy(A[0]).lerp(B[0],f);amb.intensity=l(1)*(1-.13*dd*dusk);sun.color.copy(A[2]).lerp(B[2],f).lerp(C.set('#ff8f5a'),dd*dusk*.75);sun.intensity=l(3)*(1+flick);
 // each day the lamp crosses from left to right, so the shadows swing; the mouse moves it a little too
 sun.position.set(cx+mix(l(4),mix(-9,8,sw),dd)+mx*7,mix(l(5),5+5.5*sin(PI*sw),dd)-my*4,l(6));sun.target.position.set(cx,1,-2)}
 for(const c of clouds){c.position.x=cx+wrap(c.o+t*c.v*(1+2*blowF)-cx*.35-run*.4,34)}
 X.forEach((x,n)=>stage[n].visible=n===2?cx>x-22&&cx<x+DRIVE+24:abs(cx-x)<22);
 // the chariot's road: the ground runs under it, and settles on a whole strip before the next stage comes in
 {const g=clamp((cx-X[2]-DRIVE)/(X[3]-X[2]-DRIVE)),near=ramp(cx,X[2]-8,X[2]-2);if(cx>X[2]-9&&cx<X[3]){if(g>0){if(!held){held=true;base=run}run=mix(base,Math.ceil(base/26)*26,ease(min(1,g/.5)))}else{held=false;if(!still)run+=3.3*near*dt}}for(const s of ground)s.position.x=s.home-run%26}
 let lively=false;
 for(const k of acts){const st=stage[k.i];if(!st.visible){if(k.t>=0){k.t=-1;k.s.fill(0);k.v.fill(0)}continue}
  if(k.own)continue;
  const wx=X[k.i]+k.X+k.dx,hw=TAN*(dist-k.z)*cam.aspect,away=k===ride?(cx>X[2]-11&&cx<X[2]+DRIVE+25?0:99):abs(wx-cx);
  if(k.t<0){if(away<hw*.93)k.t=0}else if(away>hw*1.5+3){k.t=-1;k.s.fill(0);k.v.fill(0)}else k.t+=dt;
  const on=k.t>=(k.i?k.delay*.6:k.delay)?1:0,{s,v}=k;
  if(still){s.fill(k.t>=0?1:0);k.fx?.(k,0,0)}
  else{const n=dt>.018?3:2,e=dt/n,[K,D]=k.how==='side'?[60,14]:k.how==='rise'?[48,10]:[88,11.5];for(let j=0;j<n;j++){v[0]+=((on-s[0])*K-v[0]*D)*e;s[0]+=v[0]*e;v[1]+=((s[0]-s[1])*185-v[1]*13)*e;s[1]+=v[1]*e;v[2]+=((s[1]-s[2])*165-v[2]*9)*e;s[2]+=v[2]*e}
   const g=wind(wx,k.rig?.top?k.Y:k.Y+1.6);k.w+=((g*.17-k.W)*36-k.w*4.4)*dt;k.W+=k.w*dt;k.l+=((clamp(-vc*.0085,-.13,.13)-k.L)*55-k.l*8)*dt;k.L+=k.l*dt;if(k.t>=0)k.fx?.(k,t,dt)}
  if(abs(v[0])+abs(v[2])>.04)lively=true;
  const o=1-s[0],h=k.h;h.visible=k.t>=0&&(s[0]>.012||k.how!=='pop');if(!h.visible)continue;h.position.x=k.X+k.dx+(k.shake||0);h.position.y=k.Y+k.dy;h.rotation.set(0,0,k.tilt);
  if(k.how==='rise')h.position.y-=o*k.far;else if(k.how==='drop')h.position.y+=o*k.far;else if(k.how==='side')h.position.x+=o*k.far;
  if(!k.rig){if(k.how==='pop')h.rotation.x=-min(1.57,o*1.57);continue}
  const {th,ph,W,L,p}=k,br=.009*sin(t*1.15+p);
  if(k.how==='pop'){th[0]=-(1-s[0])*1.571;th[1]=-(1-s[1])*1.571+k.bow*.35-abs(W)*.2;th[2]=-(1-s[2])*1.571+k.bow-abs(W)*.4}
  else if(k.rig.top){const lag=(s[0]-s[2])*1.5;th[0]=lag*.3;th[1]=lag+abs(W)*1.1;th[2]=lag*1.6+abs(W)*2.6}
  else{const lag=(s[2]-s[0])*.7;th[0]=0;th[1]=lag+k.bow*.35;th[2]=lag*2+k.bow}
  if(k.rig.top){ph[0]=0;ph[1]=(L-W)*.4;ph[2]=L-W}else{ph[0]=L*.3-W*.2;ph[1]=L*.75-W*.7+br*.6;ph[2]=L*.9-W+br}
  if(!still)joints(k,dt);if(k.rig.lids){const c=(t+p)%4.6;k.rig.lids.visible=!still&&(c<.13||c>.34&&c<.44&&(t+p)%13.8<4.6)}
  pose(k.rig,th,ph)}
 // 1: the sun climbs as the page starts to move
 if(stage[0].visible)discs.forEach((d,n)=>{d.dy=ramp(Q[0],0,1)*(1.05-n*.1);d.m.scale.setScalar((1+sin(t*.9-n*.7)*.014)*(1+.1*ramp(Q[0],0,1)))});
 // 2: one sun a day
 if(stage[1].visible)days.forEach((d,n)=>{const w=day>n+.6?1:0;d.g+=((w-d.f)*70-d.g*7)*dt;d.f=still?w:d.f+d.g*dt;if(abs(d.g)>.05)lively=true;d.m.rotation.y=d.f*PI;d.m.scale.setScalar((1+sin(t*1.3+n)*.012)*(1-.1*d.f));d.dy=-.12*d.f;const k=clamp((d.f-.35)*3.3);d.m.children.forEach(m=>m.material.forEach(q=>q.color.setRGB(mix(1,.2,k),mix(1,.13,k),mix(1,.24,k))))});
 // 3: Kurukshetra
 if(stage[2].visible){const go=max(0,cx-X[2]),k=phone?ride.ps:ride.ds,far=min(go,DRIVE)+max(0,go-DRIVE)*2.1;ride.h.position.x+=far;const w=(ride.h.position.x+run)/k,fear=ramp(Q[2],.45,.75);
  wheels.forEach(m=>m.rotation.z=-w/m.R);car.rotation.z=sin(w*1.7)*.005;car.position.y=abs(sin(w*1.7))*.018;
  const gal=x=>x*x*(3-2*x);horses.forEach(({h,p,x,y},n)=>{const c=w*GAIT+p,R=h.rig,back=.5-.5*cos(c),b2=.5-.5*cos(c+.55),fold=gal(max(0,-sin(c))),f2=gal(max(0,-sin(c+.55))),hk=gal(max(0,sin(c))),h2=gal(max(0,sin(c+.55)));
   R.fa.a=-.8*back;R.fb.a=-.2*back-1.05*fold;R.fc.a=-.85*b2;R.fd.a=-.2*b2-1.05*f2;R.ha.a=.85*back;R.hb.a=-.15*back-.8*hk;R.hc.a=.8*b2;R.hd.a=-.15*b2-.8*h2;
   R.neck.a=.07*sin(c+2.2);R.nod.a=.05*sin(c+1.4);R.mane.a=.16*sin(c*2+n)+.05;R.plume.a=.3*sin(c*2+1+n);R.tail.a=.17*sin(c+.6)+.07*sin(c*2+n);
   h.position.set(x+.05*sin(c+n),y+.27*back+.03,h.position.z);h.rotation.z=.035*sin(c+2.4);pose(R,[0,0,0],[0,0,0])});
  {const R=rath.rig;if(!still){R.t=t;R.heads[0].aim=-.17*fear;joints({rig:R,W:ride.W+.012*sin(t*2.3),L:ride.L*.4+sin(w*1.7)*.01,p:0},dt)}const sh=fear*(sin(t*31)*.0035+sin(t*47)*.0025);R.heads[0].a+=sh;pose(R,[0,0,0],[0,ride.L*.12,ride.L*.2],flagWave)}
  for(const {P,n,z,N,a} of reins){const h=horses[n].h,ca=cos(h.rotation.z),sa=sin(h.rotation.z),lx=(.675-.5)*h.w,ly=.72*h.h,bx=h.position.x+lx*ca-ly*sa,by=h.position.y+lx*sa+ly*ca,A=P.array,sag=.13+.05*sin(w*GAIT+n*2),hw=13.5*RK;for(let k=0;k<=N;k++){const u=k/N,xx=mix(a[0],bx,u),yy=mix(a[1],by,u)-4*u*(1-u)*sag+.018*sin(u*9-t*7+n)*u*(1-u)*4;A[k*6]=A[k*6+3]=xx;A[k*6+1]=yy+hw;A[k*6+4]=yy-hw;A[k*6+2]=A[k*6+5]=mix(.02,z,min(1,u*3))}P.needsUpdate=true}
  const L=34,inn=x=>ramp(x,-13,-9.5)*(1-ramp(x,DRIVE+8,DRIVE+12)),me=cx-X[2];
  ranks.forEach((s,n)=>{const x=me+wrap(s.x-run-me,L),up=ramp(Q[2],.03+n%9*.022,.16+n%9*.022)*inn(x),c=t*4.2+n*1.3;one4.position.set(x,s.y-(1-up)*2.1+abs(sin(c))*.045,s.z);one4.rotation.z=sin(c)*.02;one4.scale.set(s.f*s.s,s.s,1);one4.updateMatrix();army[s.k].setMatrixAt(s.n,one4.matrix)});army.forEach(m=>m.instanceMatrix.needsUpdate=true);
  elders.forEach((e,n)=>{const x=me+wrap(e.x0-run-me,L),up=ramp(Q[2],.32+n*.1,.5+n*.1)*inn(x);e.h.visible=up>.01&&abs(x-me)<TAN*(dist+5)*cam.aspect+2;if(!e.h.visible)return;e.h.scale.setScalar(phone?.9:1);e.h.position.set(x,e.y,e.z);e.W+=((wind(X[2]+x,2.4)*.17-e.W))*min(1,dt*6);if(!still)joints(e,dt);pose(e.rig,[-(1-up)*1.571,-(1-up)*1.571,-(1-up)*1.571],[0,-e.W*.5+sin(t+n)*.008,-e.W+sin(t+n)*.012])});}
 // 4: gold against one lotus
 if(stage[3].visible){let down=0;coins.forEach((c,n)=>{const on=(still||scales.t>.5)&&Q[3]>.07+n*.062;if(still){c.o=on?0:7;c.v=0}else if(on){if(c.o>0||c.v){c.v-=24*dt;c.o+=c.v*dt;if(c.o<=0){c.o=0;if(c.v<-2){tv-=.2;pans[1].v+=(n%2?1:-1)*.5;c.v*=-.24}else c.v=0}lively=true}}else if(c.o<7){c.v+=26*dt;c.o+=c.v*dt;lively=true}else{c.o=7;c.v=0}
   if(c.o<.35)down++;c.m.visible=c.o<6.9;c.m.position.y=c.y+c.o;c.m.rotation.set(c.o*2.6,0,c.r*(1+c.o*.3))});
  const flower=ramp(Q[3],.6,.86),want=mix(-.036*down,.085,flower);if(still)tilt=want;else{tv+=((want-tilt)*11-tv*1.5)*dt;tilt+=tv*dt;if(abs(tilt)>.24){tilt=clamp(tilt,-.24,.24);tv*=-.25}}beam.rotation.z=tilt;if(abs(tv)>.02)lively=true;
  pans.forEach((p,n)=>{const s=n?1:-1;if(!still){p.v+=(-p.a*13-p.v*1.5-tv*s*.9)*dt;p.a+=p.v*dt}p.position.x=s*1.58*cos(tilt);p.position.y=3.36+s*1.58*sin(tilt);p.rotation.z=p.a+sin(t*1.3+n*2)*.008});
  bv+=((flower-bloomed)*60-bv*7)*dt;bloomed=still?flower:bloomed+bv*dt;lotus.scale.setScalar(1+.55*bloomed);pose(lotus.rig,[0,.06*sin(t*1.2),.1*sin(t*1.2-.5)],[0,0,.02*sin(t*.9)])}
 // 5: fire
 if(stage[4].visible){flames.forEach(({f,p,h})=>{const c=t*7.5+p*2;pose(f.rig,[0,0,0],[0,sin(c*.31)*.05-yama.W*.8,sin(c*.31-.8)*.1-yama.W*1.6],(q,n)=>{for(let k=0;k<n;k+=2){const u=max(0,q[k+1]/h);q[k]=q[k]*(1+.05*sin(c+u*3))+sin(c*1.25-u*7)*.055*h*u*u+sin(c*2.1-u*13)*.02*h*u;q[k+1]*=1+(sin(c*1.1)*.07+sin(c*1.9+1)*.05)*u}})});glow.uniforms.k.value=1+sin(t*9.1)*.12+sin(t*20)*.07}
 // 6: petal by petal
 if(stage[5].visible)petals.forEach((k,n)=>{const w=bloom.t>=0&&(still||bloom.t>k.late)?1:0;k.v+=((w-k.s)*34-k.v*6.4)*dt;k.s=still?w:k.s+k.v*dt;if(abs(k.v)>.03)lively=true;k.g.rotation.z=k.a*.82*(1-k.s)+(k.a?sin(t*.8+k.a)*.009-bloom.W*.3:0);const c=.3*(k.s-1)+.05*sin(t*.9+n)*k.s+abs(bloom.W)*.5;k.th[1]=c;k.th[2]=c*2+.12*k.v*.2;pose(k.m.rig,k.th,[0,0,0])});
 if(lively)moving=true;
 if(odd=!odd)r.shadowMap.needsUpdate=true;r.render(scene,cam)}   // shadows are redrawn for every second picture
addEventListener('resize',fit);addEventListener('cut',()=>{first=true;dirty=9});new ResizeObserver(measure).observe(document.body);fit();
canvas.addEventListener('webglcontextlost',()=>document.documentElement.classList.remove('live'));canvas.addEventListener('webglcontextrestored',()=>{document.documentElement.classList.add('live');dirty=9});
calm.addEventListener('change',()=>{still=calm.matches;dirty=9});
await Promise.all(waits.slice(0,firstLoad).map(f=>f()));while(queue.length)r.initTexture(queue.shift());r.compile(scene,cam);
// three torn sheets close over the plain picture and open on the theatre
const atTop=scrollY<innerHeight*.6&&!still&&window.sweep;if(atTop)await sweep.close();cx=where(scrollY)[2];document.documentElement.classList.add('live');last=performance.now();requestAnimationFrame(frame);if(atTop)sweep.open();
(async()=>{for(const f of waits.slice(firstLoad))await f()})();
