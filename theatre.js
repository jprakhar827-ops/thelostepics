// The Lost Epics paper theatre: a long story scroll of paper layers. The page scroll moves a level camera past the stages.
import * as T from 'three';
const $=s=>document.querySelector(s),canvas=$('#stage'),stories=[...document.querySelectorAll('.story')],cover=$('#films'),about=$('#about'),clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t);
const calm=matchMedia('(prefers-reduced-motion:reduce)');let still=calm.matches,phone=innerWidth<760;
const r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});   // no WebGL: this throws and the plain picture stays
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.shadowMap.autoUpdate=false;
// soft shadow edge from 4 reads instead of 17
T.ShaderChunk.shadowmap_pars_fragment=T.ShaderChunk.shadowmap_pars_fragment.replace(/(#if defined\( SHADOWMAP_TYPE_PCF \))[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))/,`$1
vec2 px=1./shadowMapSize,f=fract(shadowCoord.xy*shadowMapSize-.5),u=(floor(shadowCoord.xy*shadowMapSize-.5)+.5)*px;
shadow=mix(mix(texture2DCompare(shadowMap,u,shadowCoord.z),texture2DCompare(shadowMap,u+vec2(px.x,0.),shadowCoord.z),f.x),mix(texture2DCompare(shadowMap,u+vec2(0.,px.y),shadowCoord.z),texture2DCompare(shadowMap,u+px,shadowCoord.z),f.x),f.y);
$2`);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1,1,80),U=.0042;
scene.add(new T.AmbientLight('#fff3e6',2.15));
const sun=new T.DirectionalLight('#fff',1.25);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-14,right:14,top:11,bottom:-9,near:1,far:46});sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;scene.add(sun,sun.target);
const X=[0,26,52,98,124,150],DRIVE=20;   // the third stage is a road DRIVE units long
// sky top, sky bottom, four hills from far to near, front paper, cloud
const PAL=[['#231d4f','#e58a62','#a9506a','#74396a','#49295f','#2f2358','#221a45','#e9a487','#fbe6cd'],['#f2bd57','#fdeec6','#e08a45','#bd5432','#8a3136','#552440','#331831','#fff4dc','#fbeed8'],['#2b8796','#c9e7d2','#dfb06a','#c28546','#955933','#643b2a','#3b2320','#f7fbef','#fbeed8'],['#470d2c','#c44a4c','#9c2a45','#771c3e','#561335','#3b0d2a','#26081d','#d9705f','#eebf9f'],['#0b1330','#3f5296','#2f4280','#212f66','#16204c','#0e1638','#080d26','#6f82bd','#8d9bd0'],['#f29b98','#fee9cf','#d97f92','#ad547c','#743d73','#4a2b63','#2b2150','#fff1e2','#fdeadb']].map(p=>p.map(c=>new T.Color(c)));
// the paper pieces come in two packs: the title scene, then everything else (build.py makes them)
const pack=async f=>{const q=await fetch(f);if(!q.ok)throw Error(f);const b=await q.arrayBuffer(),n=new DataView(b).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n)));return {...h,get:k=>new Blob([new Uint8Array(b,4+n+h.at[k][0],h.at[k][1])],{type:'image/webp'})}};
const one=await pack('pieces1.bin'),rest=pack('pieces2.bin');rest.catch(()=>{});
const load=async n=>n in one.at?one.get(n):(await rest).get(n),queue=[],size=one.size,waits=[];
const tex=(n,flat)=>{const t=new T.Texture();t.colorSpace=flat?T.NoColorSpace:T.SRGBColorSpace;t.flipY=false;waits.push(async()=>{try{const b=await load(n);t.image=await createImageBitmap(b,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'});t.needsUpdate=true;queue.push(t)}catch{}});return t},cache={},pic=n=>cache[n]??=tex(n);
const skin=(n,o={})=>new T.MeshLambertMaterial({map:pic(n),alphaTest:.04,transparent:true,side:T.DoubleSide,forceSinglePass:true,...o});
// a cut-out whose origin is its foot (or its middle)
function piece(n,h,{mid=false,mat}={}){const [w,H]=size[n],k=h/H,g=new T.PlaneGeometry(w*k,h);if(!mid)g.translate(0,h/2,0);const m=new T.Mesh(g,mat||skin(n));m.castShadow=m.receiveShadow=true;m.w=w*k;return m}
let front;const layers=[],rim={value:new T.Color()};layers.push([rim.value,8]);
function paper(map,i){const u={tint:{value:new T.Color()},rim},m=new T.MeshLambertMaterial({map,alphaTest:.04,transparent:true});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.fragmentShader='uniform vec3 tint,rim;\n'+s.fragmentShader.replace('#include <map_fragment>','vec4 q=texture2D(map,vMapUv);diffuseColor=vec4(mix(rim,tint,smoothstep(.3,.7,q.g))*(.72+.56*q.r),q.a);')};layers.push([u.tint.value,i]);return m}
// long torn strips: texture, colour, height of the edge, depth
[[0,2,3.5,-10],[1,3,2.35,-6.5],[2,4,1.35,-3.4],[1,5,.55,-1.3],[2,6,.12,1.3],[1,6,-1.6,2.8]].forEach(([k,c,y,z],i)=>{const t=tex('torn'+k,true);t.wrapS=T.RepeatWrapping;t.repeat.x=210/26;t.offset.x=i*.37;const H=i<4?[4.67, 4.21, 4.47, 4.15][i]:9.75;t.repeat.y=H/9.75;t.offset.y=1-H/9.75;const m=new T.Mesh(new T.PlaneGeometry(210,H),paper(t,c));m.position.set(75,y+1.6-H/2,z);m.castShadow=i>0&&i<5;m.receiveShadow=true;scene.add(m);if(i===5)front=m});
const sky=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({uniforms:{a:{value:new T.Color()},b:{value:new T.Color()},g:{value:Object.assign(tex('grain',true),{wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping})},o:{value:0}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 a,b;uniform sampler2D g;uniform float o;varying vec2 v;void main(){float n=texture2D(g,v*vec2(5.,3.)+vec2(o,0.)).r;gl_FragColor=vec4(mix(b,a,smoothstep(.34,.86,v.y+(n-.5)*.05))*(.82+.36*n),1.);\n#include <colorspace_fragment>\n}'}));scene.add(sky);
const clouds=[[0,4.9,-8,3.4,.16,0],[1,5.7,-9,2.4,.1,9],[0,4.2,-9.4,2.6,.12,17],[1,5.2,-7.4,2,.2,25]].map(([k,y,z,w,v,o])=>{const [a,b]=size['cloud'+k],m=new T.Mesh(new T.PlaneGeometry(w,w*b/a),paper(tex('cloud'+k,true),7));m.position.set(o,y,z);scene.add(m);m.v=v;m.o=o;return m});
// actors: a spring s goes from 0 (folded away) to 1 (standing)
const acts=[],stage=X.map(x=>{const g=new T.Group();g.position.x=x;scene.add(g);return g});
function act(i,m,{x=0,y=0,z=0,px=x,py=y,ps=1,ds=1,delay=0,how='pop',far=7,sway=0}){const h=new T.Group();h.add(m);stage[i].add(h);const a={i,h,m,x,y,z,px,py,ps,ds,delay,how,far,sway,s:0,v:0,ph:acts.length*1.7};h.position.z=z;acts.push(a);return a}
// 1 the title
const discs=[1,2,3,4].map(n=>act(0,piece('sun'+n,[5.4,4.35,3.35,2.5][n-1],{mid:true}),{x:0,y:3.1,py:2.3,ps:.78,z:-9.1+n*.13,how:'rise',far:6,delay:n*.12}));
{const L=[...Array(9).keys()].map(i=>piece('NAME'+i,1.42,{mid:true})),row=(l,gap,sp)=>{let x=0;const o=l.map(i=>{if(i===4&&sp)x+=sp;const c=x+L[i].w/2;x+=L[i].w+gap;return c});return o.map(c=>c-(x-gap)/2)},one=row([0,1,2,3,4,5,6,7,8],.05,.55),a=row([0,1,2,3],.05),b=row([4,5,6,7,8],.05),two=[...a,...b];
L.forEach((m,i)=>(m.castShadow=false,act(0,m,{x:one[i],y:4.02,px:two[i]*.8,py:i<4?5.02:3.84,ps:.8,z:-1.25,how:'drop',far:7,delay:.5+i*.07})));
const S=[0,1,2].map(i=>piece('THE'+i,.56,{mid:true}));let x=-S.reduce((q,m)=>q+m.w+.04,-.04)/2;S.forEach((m,i)=>{m.castShadow=false;act(0,m,{x:x+m.w/2,px:(x+m.w/2)*.75,ps:.75,y:5.05,py:5.8,z:-1.2,how:'drop',far:6,delay:.35+i*.06});x+=m.w+.04})}
[['yama',3.25,-3.6,-1,-.62,.85],['bhishma',3.3,3.85,1,-.62,.85],['draupadi',3.05,-5.0,-1.72,0,1],['duryo',3.15,5.05,9,0,1],['krishna',3.2,-2.3,0,.25,1.02],['arjuna',3.2,2.25,1.62,.1,1]].forEach(([n,h,x,px,z,ps],i)=>act(0,piece(n,h),{x,px,z,ps,y:-.12,delay:.9+i*.12,sway:.008}));
const firstLoad=waits.length;
// 2 seven days: seven suns go out, the snake waits
const days=[...Array(7).keys()].map(i=>{const a=i/6*Math.PI,g=new T.Group();['sun1','sun3'].forEach((n,j)=>{const m=piece(n,[.86,.56][j],{mid:true});m.position.z=j*.16;g.add(m)});return act(1,g,{x:2.55-Math.cos(a)*3.15,y:3.35+Math.sin(a)*1.45,px:-Math.cos(a)*2.1,py:4.1+Math.sin(a)*1.25,ps:.8,z:-2.2,how:'drop',far:5,delay:.2+i*.09})});
const snake=act(1,piece('snake',4.3),{x:4.05,px:1.05,y:-.35,z:-.5,how:'rise',far:6,delay:.7,ps:.86});act(1,piece('parikshit',2.75),{x:.75,px:-1.65,y:.22,z:.35,delay:.4,sway:.006});pic('strike');
// 3 the road to Kurukshetra
const car=new T.Group(),wheels=[],horses=[];{const k=3.9/size.car[1],at=(m,x,y,z)=>{m.position.set((x-size.car[0]/2)*k,(size.car[1]-y)*k,z);car.add(m);return m};
at(piece('car',3.9),size.car[0]/2,size.car[1],0);for(const [n,x,y,d] of [['wheelA',195,540,262],['wheelB',547,547,240]])wheels.push(Object.assign(at(piece(n,d*k,{mid:true}),x,y,.12),{R:d*k/2}));
at(piece('arjbust',1.32),190,372,-.14);at(piece('krishna',2.55),500,425,-.12);
for(const [x,z,p] of [[1195,-.34,1.4],[1160,.24,0]]){const h=at(piece('horse',2.35),x,size.car[1]-4,z);horses.push({h,y:h.position.y,p})}}
const ride=act(2,car,{x:1.3,px:-.75,ds:.84,y:.12,z:.1,how:'side',far:-13,ps:.52,delay:0});
// 4 the scales
const scale=new T.Group(),beam=new T.Group(),pans=[];{const k=4.3/871,b=piece('beam',k*106*1.04,{mid:true});scale.add(piece('stand',4.3));beam.position.set(0,3.36,-.06);b.position.y=.05;beam.add(b);scale.add(beam);['panL','panR'].forEach((n,i)=>{const g=new T.Group(),p=piece(n,2.37,{mid:true});p.position.y=-1.18;g.add(p);const l=i?piece('coins',.72):piece('lotus',.62);l.position.set(0,i?-2.06:-2.02,-.05);g.add(l);g.position.z=.08+i*.02;scale.add(g);pans.push(g)})}
act(3,scale,{ds:.95,x:-2.35,px:0,y:-.05,z:-.1,delay:.15,ps:.92});act(3,piece('draupadi',3),{x:-4.95,px:-1.95,y:0,z:.45,ps:.86,delay:.45,sway:.007});act(3,piece('duryo',3.05),{x:.4,px:1.9,y:0,z:.45,ps:.86,delay:.6,sway:.007});
// 5 the road of Yama
act(4,piece('yama',5.1),{x:3.35,px:.75,y:-.2,z:-.7,how:'rise',far:6.4,delay:.25,ps:.95,sway:.004});const flames=[],glow=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{k:{value:1}},vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;uniform float k;void main(){float d=max(0.,1.-length(v));gl_FragColor=vec4(vec3(1.,.42,.12)*d*d*.62*k,1.);}'});
for(const [x,px,z] of [[1.45,-.95,.55],[5.15,2.05,.55]]){const g=new T.Group(),f=piece('flame',1.35,{mat:skin('flame',{emissive:'#ff7a1c',emissiveIntensity:.55,emissiveMap:pic('flame')})}),f2=piece('flame',.8,{mat:f.material});f.castShadow=f2.castShadow=false;f.position.set(0,.62,-.05);f2.position.set(.1,.6,.05);g.add(piece('altar',.78),f,f2);const l=new T.Mesh(new T.PlaneGeometry(6.4,6.4),glow);l.position.set(0,1.1,-.2);l.renderOrder=1;g.add(l);flames.push([f,f2,l]);act(4,g,{x,px,y:-.05,z,ps:.85,delay:.55})}
const soul=act(4,piece('goodman',2.3,{mat:skin('goodman',{color:'#bcd0ff',emissive:'#7f9cff',emissiveIntensity:.35,emissiveMap:pic('goodman')})}),{x:-.15,px:-2,y:.05,z:.25,delay:.8,sway:.01});
// 6 the lotus
const PET={b2:0,b1:-32,b3:32,s1:-62,s2:62,m1:-48,m2:48,u1:-22,u3:22,u2:0,o1:-84,o2:84,pod:0,i1:-48,i2:48,l1:-66,l2:66,d1:-96,d2:96,f2:0,f1:0},lotus=new T.Group(),petals=Object.entries(PET).map(([k,a],i)=>{const [w,h]=size['l_'+k],H=4,m=piece('l_'+k,H,{mid:true}),g=new T.Group(),oy=H*.1;m.position.y=oy;g.position.set(0,1.45-oy,i*.035);g.add(m);lotus.add(g);return {g,a:a*Math.PI/180}});
const bloom=act(5,lotus,{x:3.1,px:0,y:-.35,py:1.5,z:.1,how:'rise',far:3,ps:.9,delay:.1});act(5,piece('krishna',3.5),{x:3.1,px:0,y:1.15,z:-.5,how:'rise',far:6,delay:.9,ps:.8,py:3.35});
// size, scroll, frame
let dirty=9,drawn=0,dist=15,cy=2,ww=1,wh=1,tops=[];
let ct=0,at=0,shape='';const measure=()=>{tops=stories.map(s=>[s.offsetTop,s.offsetHeight]);ct=cover.offsetTop;at=about.offsetTop;dirty=9};
function fit(){measure();const k=[innerWidth,innerHeight,devicePixelRatio].join();if(k===shape)return;shape=k;ww=innerWidth;wh=innerHeight;phone=ww<760;r.setPixelRatio(Math.min(devicePixelRatio,2));r.setSize(ww,wh,false);cam.aspect=ww/wh;cam.updateProjectionMatrix();
 const Hv=Math.max(phone?11.6+62/wh*6:6.9,(phone?5.3:12.4)/cam.aspect);dist=Hv/(2*Math.tan(Math.PI*14/180));const low=phone?.4:clamp(.15+(Hv-6.9)*.03,.15,.4);cy=Hv*(.5-low);const d=dist+26,h=2*d*Math.tan(Math.PI*14/180)*1.12;sky.scale.set(h*cam.aspect*1.05,h,1);
 front.visible=!phone;for(const a of acts){a.X=phone?a.px:a.x;a.Y=phone?a.py:a.y;a.h.scale.setScalar(phone?a.ps:a.ds)}}
const where=y=>{   // scroll -> [stage, how far through its story, camera x]
 for(let i=tops.length-1;i>=0;i--){const [t,h]=tops[i];if(y>=t||!i){const q=clamp((y-t)/(h-wh)),go=i<tops.length-1?ease(clamp((y-t-h+wh)/wh)):0,drive=i===2?q*DRIVE:0,from=X[i]+drive;return [i,q,still?(go>.5?X[i+1]:from):mix(from,X[i+1]??from,go)]}}};
let moving=true,cx=0,mx=0,my=0,tx=0,ty=0,last=performance.now(),day=0,tilt=0,since=X.map(()=>-1),first=true;
addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){tx=e.clientX/ww-.5;ty=e.clientY/wh-.5}},{passive:true});
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000),t=still?0:now/1000;last=now;if(document.hidden)return;

 if(queue.length){r.initTexture(queue.shift());dirty=9}
 const y=scrollY;if(y>=ct&&y+wh<=at){return}   // the canvas is covered
 let [i,q,goal]=where(y),end=y+wh>at&&y>ct;if(end){i=5;q=1;goal=X[5]}
 const from=cx,turn=mx+my;if(first||still||Math.abs(goal-cx)>60)cx=goal;else cx+=(goal-cx)*(1-Math.exp(-dt*6));first=false;
 mx+=((still?0:tx)-mx)*(1-Math.exp(-dt*3));my+=((still?0:ty)-my)*(1-Math.exp(-dt*3));moving=Math.abs(cx-from)>.0008||Math.abs(mx+my-turn)>.0006||acts.some(k=>Math.abs(k.v)>.02);if(moving)dirty=4;
cam.position.set(cx+mx*.7,cy-my*.25,dist);sky.position.set(cam.position.x,cam.position.y,-26);sky.material.uniforms.o.value=cx*.01;sun.position.set(cx-5,10,15);sun.target.position.set(cx,1,-2);
 // colours blend between stages
 let a=0;while(a<4&&cx>(a===2?X[2]+DRIVE:X[a])+13)a++;const e0=a===2?X[2]+DRIVE:X[a];let b=a,f=0;if(cx>e0){b=Math.min(5,a+1);f=ease(clamp((cx-e0)/(X[b]-e0)))}else if(cx<X[a]&&a){b=a;a=b-1;const s=a===2?X[2]+DRIVE:X[a];f=ease(clamp((cx-s)/(X[b]-s)))}if(end){a=b=5;f=0}
 const C=n=>PAL[a][n],D=n=>PAL[b][n];for(const [c,n] of layers)c.copy(C(n)).lerp(D(n),f);sky.material.uniforms.a.value.copy(C(0)).lerp(D(0),f);sky.material.uniforms.b.value.copy(C(1)).lerp(D(1),f);
 for(const c of clouds){let x=(c.o+t*c.v-cx*.35)%34;if(x<-17)x+=34;if(x>17)x-=34;c.position.x=cx+x}
 X.forEach((x,n)=>{const near=n===2?cx>x-12&&cx<x+DRIVE+13:Math.abs(cx-x)<12;since[n]=near?(since[n]<0?0:since[n]+dt):-1;stage[n].visible=n===2?cx>x-22&&cx<x+DRIVE+24:Math.abs(cx-x)<22});
 for(const k of acts){if(!stage[k.i].visible&&since[k.i]<0){k.s=k.v=0;continue}const on=since[k.i]>=k.delay?1:0;if(still){k.s=since[k.i]>=0?1:0;k.v=0}else{const n=2;for(let j=0;j<n;j++){k.v+=((on-k.s)*70-k.v*(k.how==='side'?15:10.5))*dt/n;k.s+=k.v*dt/n}}
  const o=1-k.s,h=k.h;h.position.x=k.X;h.position.y=k.Y;h.rotation.x=0;if(k.how==='pop')h.rotation.x=-Math.min(1.57,o*1.57);else if(k.how==='rise')h.position.y-=o*k.far;else if(k.how==='drop')h.position.y+=o*k.far;else h.position.x+=o*k.far;h.visible=k.s>.012||k.how!=='pop';if(k.sway)h.rotation.z=Math.sin(t*1.1+k.ph)*k.sway}
 // stories
 if(i===1||i===0){const gone=i===1?q*7.6:0;days.forEach((d,n)=>d.m.children.forEach((m,j)=>{const g=clamp(gone-n);m.material.color.setRGB(mix(1,.2,g),mix(1,.13,g),mix(1,.24,g))}));const bite=gone>7;if(bite!==!!day){day=bite;snake.m.material.map=pic(bite?'strike':'snake')}snake.h.position.y+=Math.sin(t*1.5)*.03}
 days.forEach((d,n)=>{const s=1+Math.sin(t*1.3+n)*.012;d.m.scale.setScalar(s)});discs.forEach((d,n)=>d.m.scale.setScalar(1+Math.sin(t*.9-n*.7)*.014));
 if(stage[2].visible){const go=clamp(cx-X[2],0,DRIVE+9);ride.h.position.x+=Math.min(go,DRIVE)+Math.max(0,go-DRIVE)*2.1;const w=ride.h.position.x/(phone?ride.ps:ride.ds);wheels.forEach(m=>m.rotation.z=-w/m.R);horses.forEach(({h,y,p})=>{const c=w*1.5+p;h.position.y=y+Math.max(0,Math.sin(c))*.2;h.rotation.z=Math.sin(c+.9)*.045});car.rotation.z=Math.sin(w*2.2)*.004}
 if(stage[3].visible){const want=i===3?mix(-.2,.0,ease(clamp(q*1.5-.3))):-.2;tilt+=(want+Math.sin(t*1.2)*.018-tilt)*(still?1:1-Math.exp(-dt*3));beam.rotation.z=tilt;pans.forEach((p,n)=>{const s=n?1:-1;p.position.x=s*1.58*Math.cos(tilt);p.position.y=3.36+s*1.58*Math.sin(tilt);p.rotation.z=Math.sin(t*1.3+n*2)*.012})}
 flames.forEach(([p,s,l],n)=>{const k=t*7+n*3;p.scale.set(1+Math.sin(k*.9)*.05,1+Math.sin(k)*.08+Math.sin(k*1.7)*.05,1);s.scale.set(1+Math.sin(k*1.2+2)*.08,1+Math.sin(k*1.4+1)*.13,1);glow.uniforms.k.value=1+Math.sin(k*1.3)*.12+Math.sin(k*2.9)*.07});soul.h.position.y+=(i===4?ease(q):0)*1.1+Math.sin(t*1.4)*.04;
 {const o=clamp(bloom.s);petals.forEach(({g,a})=>g.rotation.z=a*.82*(1-ease(clamp(o*1.15-.05)))+(a?Math.sin(t*.8+a)*.008:0))}
 // at rest: about 30 pictures a second for the gentle swaying, none at all when motion is paused
 if(dirty>0)dirty--;else if(still||now-drawn<30)return;
 drawn=now;r.shadowMap.needsUpdate=true;r.render(scene,cam)}
addEventListener('resize',fit);new ResizeObserver(measure).observe(document.body);fit();
calm.addEventListener('change',()=>{still=calm.matches;dirty=9});
await Promise.all(waits.slice(0,firstLoad).map(f=>f()));while(queue.length)r.initTexture(queue.shift());r.compile(scene,cam);cx=where(scrollY)[2];last=performance.now();requestAnimationFrame(frame);document.documentElement.classList.add('live');
(async()=>{for(const f of waits.slice(firstLoad))await f()})();
