'use strict';
const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
const reduced=matchMedia('(prefers-reduced-motion: reduce)'), TAU=2*Math.PI;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const css=(a,m=1)=>'rgb('+a.map(n=>Math.round(clamp(n*m,0,255))).join(' ')+')';
const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const paused=q('#motion'); let still=reduced.matches;
function applyMotion(){document.body.classList.toggle('still',still);paused.setAttribute('aria-pressed',still);paused.textContent=still?'Resume motion':'Pause motion';document.querySelector('.hero').style.setProperty('--retreat',still?0:clamp(window.scrollY/Math.max(1,document.querySelector('.hero').offsetHeight)));document.querySelectorAll('.in-window').forEach(e=>e.style.setProperty('--drift',0))}
applyMotion();
paused.addEventListener('click',()=>{still=!still;applyMotion();stages.forEach(s=>s.dirty=true)});
reduced.addEventListener('change',e=>{still=e.matches;applyMotion();stages.forEach(s=>s.dirty=true)});
const reveal=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('seen');reveal.unobserve(e.target)}}),{rootMargin:'0px 0px -5% 0px'});
qa('.manifest h2,.chapter-head,.field-visual,.field-data,.record-title').forEach(el=>{el.classList.add('reveal');reveal.observe(el)});
document.body.classList.add('js-motion');

function stage(el,draw){
 const ctx=el.getContext('2d',{alpha:true});
 const s={el,ctx,draw,w:0,h:0,t:0,dt:0,visible:true,dirty:true};
 new ResizeObserver(()=>{const r=el.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.6);s.w=r.width;s.h=r.height;el.width=Math.max(1,Math.round(r.width*d));el.height=Math.max(1,Math.round(r.height*d));ctx.setTransform(d,0,0,d,0,0);s.dirty=true}).observe(el);
 new IntersectionObserver(items=>items.forEach(e=>{s.visible=e.isIntersecting;if(s.visible)s.dirty=true})).observe(el);
 return s
}
const norm=v=>{const l=Math.hypot(...v)||1;return v.map(n=>n/l)};
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function camera(ax,ay,az,cx,cy,scale){
 const c=Math.cos(ax),s=Math.sin(ax),d=Math.cos(ay),f=Math.sin(ay),u=Math.cos(az),v=Math.sin(az);
 return ([x,y,z])=>{const a=d*x+f*z,b=-f*x+d*z,j=c*y-s*b,k=s*y+c*b,m=u*a-v*j,n=v*a+u*j,p=5/(5-k);return [cx+m*scale*p,cy+n*scale*p,k,m,n]}
}
function surface(M,N,fn,material){
 const points=[];const faces=[];
 for(let i=0;i<=M;i++)for(let j=0;j<=N;j++)points.push(fn(i/M,j/N));
 for(let i=0;i<M;i++)for(let j=0;j<N;j++){const k=i*(N+1)+j;faces.push([k,k+1,k+N+2,k+N+1,material,i/M,j/N])}
 return {points,faces}
}
const light=norm([-.39,-.55,.95]);
function mesh(ctx,forms,project,shade,wire=false){
 const polys=[];
 forms.forEach(({points,faces})=>{
   const p=points.map(project);
   faces.forEach(f=>{const a=p[f[0]],b=p[f[1]],c=p[f[2]],d=p[f[3]];polys.push({p:[a,b,c,d],z:(a[2]+b[2]+c[2]+d[2])/4,m:f[4],u:f[5],v:f[6]})});
 });
 polys.sort((a,b)=>a.z-b.z);
 for(const f of polys){
   const [a,b,c,d]=f.p;
   const n=norm(cross(sub([b[3],b[4],b[2]],[a[3],a[4],a[2]]),sub([d[3],d[4],d[2]],[a[3],a[4],a[2]])));
   if(n[2]===0) continue;
   const l=Math.abs(dot(n,light)), gl=Math.pow(l,10), rim=Math.pow(1-Math.abs(n[2]),2);
   ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.lineTo(d[0],d[1]);ctx.closePath();
   if(!wire){ctx.fillStyle=shade(f,l,gl,rim);ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.53;ctx.stroke()}
   else{ctx.strokeStyle=f.z>0?'rgba(185,222,255,.8)':'rgba(153,189,255,.18)';ctx.lineWidth=.7;ctx.stroke()}
 }
}


const art=q('#instrument'), modes=qa('.modes button'), hero=q('.hero');
const progress=q('#reading-progress');
let selected=0, view=0, rotation=0, rotationGoal=0, drag=null, sceneScroll=0, scrollQueued=false, layoutActive=[];
const views=['01 / GLASSHOUSE','02 / CANOPY','03 / CAMERA SCAN'];
const hints=['Watch a simulated drone survey the greenhouse.','The glass lifts to show the crop rows and flight path.','Follow the drone’s scan as it marks sample fruit.'];
art.addEventListener('pointerdown',e=>{
 if(e.button!==0||drag)return;
 drag={id:e.pointerId,x:e.clientX};art.setPointerCapture(e.pointerId);art.classList.add('dragging');
});
art.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return;
 rotationGoal+=(e.clientX-drag.x)*.008;drag.x=e.clientX;optic.dirty=true;
});
for(const event of ['lostpointercapture','pointerup','pointercancel'])art.addEventListener(event,()=>{drag=null;art.classList.remove('dragging')});
art.addEventListener('keydown',e=>{
 if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
 e.preventDefault();rotationGoal+=e.key==='ArrowLeft'?-.43:.43;optic.dirty=true;
});
modes.forEach((b,i)=>b.addEventListener('click',()=>{
 selected=i;art.dataset.view=i;art.querySelector('.spec strong').textContent=views[i];art.querySelector('.spec small').textContent=hints[i];
 modes.forEach(b=>b.setAttribute('aria-pressed',+b.dataset.view===i));
 optic.dirty=true;
}));
const shots=qa('.manifest,.field,.thermal,.geometry,.record');
const choreo=new IntersectionObserver(entries=>{entries.forEach(e=>{e.target.classList.toggle('in-window',e.isIntersecting);if(e.isIntersecting)e.target.classList.add('in-frame')});layoutActive=shots.filter(el=>el.classList.contains('in-window'));track()},{rootMargin:'16% 0px'});
shots.forEach(e=>choreo.observe(e));
function track(){
 scrollQueued=false;
 const top=window.scrollY, wh=innerHeight, total=Math.max(1,document.documentElement.scrollHeight-wh);
 progress.style.transform='scaleX('+clamp(top/total)+')';sceneScroll=clamp(top/Math.max(1,hero.offsetHeight));
 hero.style.setProperty('--retreat',still?0:sceneScroll);
 layoutActive.forEach(el=>{const r=el.getBoundingClientRect(), p=clamp(1-r.top/wh);el.style.setProperty('--unfold',still?1:p);el.style.setProperty('--drift',still?0:clamp((r.top+r.height*.36-wh*.5)/wh,-1,1))});
 optic.dirty=true;
}
window.addEventListener('scroll',()=>{if(!scrollQueued){scrollQueued=true;requestAnimationFrame(track)}},{passive:true});
window.addEventListener('resize',()=>{if(!scrollQueued){scrollQueued=true;requestAnimationFrame(track)}},{passive:true});
document.addEventListener('visibilitychange',()=>{document.body.classList.toggle('tab-hidden',document.hidden);if(!document.hidden)track()});
const greenhouse=[];
function shape(v,c,alpha=1,edge=null,role=''){greenhouse.push({v,c,alpha,edge,role})}
function rod(a,b,sz,col,role=''){greenhouse.push({v:[a,b],c:col,sz,role,alpha:1})}
function box(x0,x1,y0,y1,z0,z1,colors){
 const a=[x0,y0,z0],b=[x1,y0,z0],c=[x1,y0,z1],d=[x0,y0,z1],
  e=[x0,y1,z0],f=[x1,y1,z0],g=[x1,y1,z1],h=[x0,y1,z1];
 for(const [v,col] of [[[a,d,h,e],colors[1]],[[b,c,g,f],colors[2]],[[a,b,f,e],colors[1]],[[c,d,h,g],colors[2]],[[a,b,c,d],colors[0]]])shape(v,col,1,null,'ground');
}
box(-1.67,1.67,.64,.83,-1.12,1.12,['#354230','#202e24','#495744']);
box(-1.51,1.51,.57,.64,-1.02,1.02,['#899171','#485b3b','#667b4e']);
shape([[-.18,.567,-1.01],[.18,.567,-1.01],[.18,.567,1.01],[-.18,.567,1.01]],'#959f84',1,null,'ground');
for(let i=-3;i<=3;i++)rod([-.17,.559,i*.27],[.17,.559,i*.27],.5,'#535e48','ground');
const beds=[-1.03,-.53,.53,1.03];
beds.forEach((x,i)=>{
 box(x-.19,x+.19,.45,.57,-.96,.96,['#394c35','#24382a','#39583c']);
 for(let j=0;j<8;j++){
  const z=-.83+j*.235, y=.43-(.12+.13*((j*11+i*7)%13)/13);
  rod([x,.46,z],[x+.02,y-.29,z],.75,'#87ae61','plant');
  for(let k=0;k<5;k++){
   const a=j*1.7+i*3+k*2.399, dx=Math.cos(a), dz=Math.sin(a), cy=y-k*.074, len=.155+((j+k)%4)*.029;
   shape([[x,cy,z],[x+dx*len*.46-dz*.061,cy-.045,z+dz*len*.46+dx*.061],[x+dx*len,cy-.072+Math.sin(a)*.04,z+dz*len],[x+dx*len*.39+dz*.059,cy-.018,z+dz*len*.39-dx*.059]],['#7c9c4f','#50825c','#99be6d','#5f9f65','#365d49'][(i+j+k)%5],.99,'#c3d88a50','plant');
  }
  for(let k=0;k<2;k++)greenhouse.push({v:[[x+(k===0?.087:-.093),y-.04-k*.085,z+.018*(k+1)]],r:.026+k*.004,alpha:1,c:['#f58665','#ffc764','#bacc6e','#f06a4e'][(i+j+k)%4],role:'fruit'});
 }
});
const x=1.44,Y=.555,E=-.48,R=-1.02,Z=1.01;
for(let i=0;i<4;i++){
 const z=-Z+i*(Z*2/4),n=z+Z/2;
 for(const sign of [-1,1]){
 shape([[x*sign,Y,z],[x*sign,E,z],[x*sign,E,n],[x*sign,Y,n]],'#a6dfbd',.13,'#bcead450','wall');
 shape([[x*sign,E,z],[0,R,z],[0,R,n],[x*sign,E,n]],'#c3ead3',.21,'#e2ffe67a','roof');
 }
}
for(const z of [-Z,Z]){
 shape([[-x,Y,z],[-x,E,z],[0,R,z],[x,E,z],[x,Y,z]],'#a9dcb8',.09,'#d6f4d057','wall');
 rod([-.20,Y,z],[-.20,E,z],1,'#d5eac5','wall');rod([.20,Y,z],[.20,E,z],1,'#d5eac5','wall');rod([-.2,E,z],[.2,E,z],1,'#d5eac5','wall');
}
for(let i=0;i<=4;i++){
 const z=-Z+i*Z/2;
 for(const sign of [-1,1]){rod([sign*x,Y,z],[sign*x,E,z],1.45,'#c9e8c6','wall');rod([sign*x,E,z],[0,R,z],1.8,'#dcf1d2','roof')}
}
for(const sign of [-1,1]){
 rod([x*sign,E,-Z],[x*sign,E,Z],1.9,'#d1edcd','roof');
 rod([x*sign,Y,-Z],[x*sign,Y,Z],1.7,'#a9c2a7','wall');
 rod([x*sign*.52,(E+R)/2,-Z],[x*sign*.52,(E+R)/2,Z],.93,'#dcecca','roof');
}
rod([0,R,-Z],[0,R,Z],1.9,'#eef9d8','roof');
const terrainGrid=[];
for(let i=-6;i<=6;i++){
 const j=i*.43;
 terrainGrid.push([[j,.84,-2.48],[j,.84,2.48]],[[-2.55,.84,j],[2.55,.84,j]]);
}
function path3(ctx,p){ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)ctx.lineTo(p[i][0],p[i][1])}

function surveyPose(t){
 const phase=.48+t*.82;
 return {x:.27*Math.sin(phase*.5), y:-.69+.031*Math.sin(phase*2.7), z:.79*Math.sin(phase), direction:.8*Math.sin(phase+.45), phase}
}
function drawSurveyDrone(ctx,project,scale,pose,t,scanMode){
 const {x,y,z,direction,phase}=pose;
 const C=Math.cos(direction),S=Math.sin(direction), rotor=.172;
 const at=(u,v,d)=>project([x+C*u+S*d,y+v,z-S*u+C*d]);
 const center=at(0,0,0), lens=at(0,.065,.022);
 const tips=[[-rotor,-rotor],[rotor,-rotor],[rotor,rotor],[-rotor,rotor]].map(([a,b])=>[at(a,0,b),a,b]);
 const line=(a,b,color,width)=>{path3(ctx,[a,b]);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()};
 {
   const sweep=.49*Math.sin(phase*1.4), aim=z+.045*Math.cos(phase);
   const ground=[project([clamp(sweep-1.23,-1.41,1.41),.435,aim]),project([clamp(sweep+1.23,-1.41,1.41),.435,aim])];
   const light=ctx.createLinearGradient(lens[0],lens[1],(ground[0][0]+ground[1][0])/2,(ground[0][1]+ground[1][1])/2);
   light.addColorStop(0,'#e1fff5c9');light.addColorStop(.4,'#8effdf57');light.addColorStop(1,'#44d5c13a');
   ctx.globalAlpha=scanMode?1:.53;
   path3(ctx,[lens,...ground]);ctx.closePath();ctx.fillStyle=light;ctx.fill();
   line(ground[0],ground[1],'#aaffe8',1.35);
   const aimPoint=project([sweep,.435,aim]);line(lens,aimPoint,'#dcfff283',.8);ctx.globalAlpha=1;
 }
 for(const [p,a,b] of tips){
   line(center,p,'#e0f4d5',Math.max(1.4,scale*.009));
   const radius=Math.max(2.9,scale*.073), blade=.7+t*22+a*9+b*5;
   ctx.beginPath();ctx.ellipse(p[0],p[1],radius,radius*.38,-.2,0,TAU);ctx.fillStyle='#bdedd23c';ctx.fill();ctx.strokeStyle='#cdfff685';ctx.lineWidth=.63;ctx.stroke();
   line([p[0]-Math.cos(blade)*radius,p[1]-Math.sin(blade)*radius*.42],[p[0]+Math.cos(blade)*radius,p[1]+Math.sin(blade)*radius*.42],'#e9ffe5a4',.95);
 }
 const corners=[at(-.075,-.035,-.09),at(.075,-.035,-.09),at(.09,-.035,.072),at(0,-.035,.101),at(-.09,-.035,.072)];
 path3(ctx,corners);ctx.closePath();ctx.fillStyle='#20352e';ctx.fill();ctx.strokeStyle='#edffe5';ctx.lineWidth=1.1;ctx.stroke();
 line(center,lens,'#e3f0cf',1.3);
 ctx.fillStyle='#c7fff3';ctx.beginPath();ctx.arc(lens[0],lens[1],Math.max(1.4,scale*.013),0,TAU);ctx.fill();
 if(scanMode){
   ctx.fillStyle='#ff7769';ctx.globalAlpha=.82+.18*Math.sin(t*4);
   ctx.beginPath();ctx.arc(center[0]+Math.max(12,scale*.12),center[1]-11,2.3,0,TAU);ctx.fill();ctx.globalAlpha=1;
   ctx.fillStyle='#fdfff1';ctx.font='600 9px monospace';ctx.fillText('REC',center[0]+Math.max(17,scale*.15),center[1]-8);
 }
}


const optic=stage(q('#optic'),({ctx,w,h,t,dt})=>{
 if(!still){const response=1-Math.exp(-dt*8.1);view=lerp(view,selected,response);rotation=lerp(rotation,rotationGoal,1-Math.exp(-dt*11))}else{view=selected;rotation=rotationGoal}
 const phone=w<520, cx=w*(phone?.52:.56), cy=h*(phone?.55:.52), scale=Math.min(w*(phone?.195:.177),h*.236)*(1+.12*Math.min(1,view));
 const yaw=-.51+t*(TAU/17)+rotation, tilt=-.66-Math.min(view,1)*.18;
 const project=camera(tilt,yaw,-.06,cx,cy,scale);
 ctx.clearRect(0,0,w,h);
 const glow=ctx.createRadialGradient(cx,cy,scale*.1,cx,cy,scale*2.65);
 glow.addColorStop(0,selected===2?'#4a86a183':'#60916a88');glow.addColorStop(1,'transparent');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
 ctx.strokeStyle=selected===2?'#a5edfd22':'#c4eec12c';ctx.lineWidth=.73;terrainGrid.forEach(pair=>{path3(ctx,pair.map(project));ctx.stroke()});
 ctx.save();ctx.translate(cx,cy+scale*.55);ctx.scale(1,.42);const shadow=ctx.createRadialGradient(0,0,0,0,0,scale*2);
 shadow.addColorStop(0,'#080f0aca');shadow.addColorStop(1,'#080f0a00');ctx.fillStyle=shadow;ctx.beginPath();ctx.arc(0,0,scale*2,0,TAU);ctx.fill();ctx.restore();
 const pose=surveyPose(t), pass=pose.z+.045*Math.cos(pose.phase);
 const faces=greenhouse.map(f=>{const p=f.v.map(a=>project((f.role==='roof')?[a[0],a[1]-Math.min(view,1)*.64,a[2]]:a));return {f,p,z:p.reduce((n,a)=>n+a[2],0)/p.length}}).sort((a,b)=>a.f.role==='ground'?(b.f.role==='ground'?0:-1):b.f.role==='ground'?1:a.z-b.z);
 const callouts=[];
 faces.forEach(({p,f})=>{
  let alpha=f.alpha;
  if(f.role==='roof')alpha*=1-clamp(view)*.83;
  if(f.role==='wall')alpha*=1-clamp(view)*.63;
  if(f.role==='plant'&&selected===2)alpha*=.78;
  if(alpha<.02)return;
  ctx.globalAlpha=alpha;
  if(p.length===1){
    let [px,py,z]=p[0];const r=f.r*scale*5/(5-z);
    ctx.beginPath();ctx.arc(px,py,r,0,TAU);ctx.fillStyle=f.c;ctx.fill();
    ctx.globalAlpha=.57;ctx.beginPath();ctx.arc(px-r*.24,py-r*.28,r*.31,0,TAU);ctx.fillStyle='#fff4cf';ctx.fill();
    if(selected===2 && p[0][2]>-.65 && Math.abs(f.v[0][2]-pass)<.16)callouts.push([px,py,r]);
  }else if(p.length===2){path3(ctx,p);ctx.lineWidth=f.sz*(phone?.85:1.18);ctx.strokeStyle=f.c;ctx.stroke()}
  else{path3(ctx,p);ctx.closePath();if(f.role==='roof'&&view<.93){
     const shine=ctx.createLinearGradient(p[0][0],p[0][1],p[2][0],p[2][1]);shine.addColorStop(0,'#b4e9bd55');shine.addColorStop(.42,'#b8edcb7b');shine.addColorStop(.54,'#e5ffdfce');shine.addColorStop(1,'#a8d8bf40');
     ctx.fillStyle=shine;
   }else ctx.fillStyle=f.c;ctx.fill();if(f.edge){ctx.globalAlpha=f.role==='roof'?Math.max(.05,.51*(1-view*.48)):.45;ctx.strokeStyle=f.edge;ctx.lineWidth=.84;ctx.stroke()}}
 });
 ctx.globalAlpha=1;
 drawSurveyDrone(ctx,project,scale,pose,t,selected===2);
 if(selected===2){
   ctx.strokeStyle='#d8ffba';ctx.lineWidth=.95;callouts.forEach(([x,y,r])=>ctx.strokeRect(x-r-2,y-r-2,r*2+4,r*2+4));
 }
 ctx.strokeStyle='#cdeed783';ctx.lineWidth=.75;
 for(const [x,y] of [[cx-scale*1.96,cy-scale*1.12],[cx+scale*1.96,cy+scale*1.12]]){
  ctx.beginPath();ctx.moveTo(x-5,y);ctx.lineTo(x+5,y);ctx.moveTo(x,y-5);ctx.lineTo(x,y+5);ctx.stroke()
 }
});
track();

const scan=q('#scan');scan.addEventListener('input',()=>scan.closest('figure').style.setProperty('--scan',scan.value+'%'));
let gray=false,wire=false;
q('#heat-toggle').addEventListener('click',e=>{gray=!gray;e.currentTarget.setAttribute('aria-pressed',gray);e.currentTarget.textContent=gray?'Switch to false color':'Switch to grayscale';q('#thermal-mode').textContent=(gray?'GRAYSCALE':'FALSE COLOR')+' / ILLUSTRATIVE';flame.dirty=true});
q('#geo-toggle').addEventListener('click',e=>{wire=!wire;e.currentTarget.setAttribute('aria-pressed',wire);e.currentTarget.textContent=wire?'Show solid model':'Show wireframe';blade.dirty=true});
const rnd=i=>((Math.sin(i*98.233+78.1)*43758.5453)%1+1)%1;
const flame=stage(q('#flame'),({ctx,w,h,t})=>{
 ctx.clearRect(0,0,w,h);
 const cx=w*.5, cy=h*.81, s=Math.min(w,h), a=gray?'110,110,110':'230,55,115', b=gray?'220,220,220':'255,159,62';
 ctx.save();ctx.globalCompositeOperation='screen';
 for(let k=0;k<174;k++){
  const seed=rnd(k+10), age=(rnd(k*2+4)+t*(.23+seed*.11))%1, phase=rnd(k+1)*TAU;
  const Y=cy-age*s*.66, spread=s*(.028+.19*Math.sin(Math.PI*age)*age+.038*age);
  const X=cx+Math.sin(phase+t*2+age*8)*spread*(.3+seed)+Math.sin(t*1.1+age*4)*s*.09*age;
  const R=s*(.023+age*.072)*(.65+seed*.62);
  const c=ctx.createRadialGradient(X,Y,0,X,Y,R);const col=age>.46?a:b;
  c.addColorStop(0,'rgba('+col+','+(.27*(1-age)) +')');c.addColorStop(1,'rgba('+col+',0)');
  ctx.fillStyle=c;ctx.fillRect(X-R,Y-R,R*2,R*2);
 }
 ctx.restore();
 ctx.strokeStyle=gray?'#a5a5a5aa':'#ffab7d84';ctx.lineWidth=1;
 const lineX=w*.2,lineY=h*(.31+.32*(.5+.5*Math.sin(t*.8)));
 ctx.beginPath();ctx.moveTo(lineX,lineY);ctx.lineTo(w*.82,lineY);ctx.stroke();
 for(let i=0;i<15;i++){const y=h*(.22+.037*i);ctx.fillStyle=i%3===0?'#ffe7d0a0':'#ffe7d04a';ctx.fillRect(w*.88,y,i%3===0?10:5,1)}
 ctx.fillStyle='#f4ddee94';ctx.font='12px monospace';ctx.fillText('HOT',w*.84,h*.18);ctx.fillText('COOL',w*.84,h*.8);
});
// This is a stylised exhibition model, not the project's CAD or experimental data.
function bladeForm(u,v){
 const angle=v*TAU, twist=u*.72;
 const crown=Math.sqrt(Math.max(0,1-Math.pow(clamp((u-.92)/.08),1.45)));
 const breadth=(.32+.25*Math.sin(Math.PI*Math.pow(u,.7))-.05*u)*crown;
 const depth=(.17-.064*u)*crown;
 const x=breadth*Math.cos(angle),edge=Math.sin(angle),z=depth*edge*(.46+.54*edge*edge);
 return [x*Math.cos(twist)-z*Math.sin(twist)+u*u*.39,u*2.9-1.35,x*Math.sin(twist)+z*Math.cos(twist)];
}
function bladeCollar(u,v){
 const a=v*TAU, r=.265+.075*Math.pow(Math.sin(u*Math.PI),2);
 return [r*Math.cos(a),-1.64+.32*u,r*.9*Math.sin(a)];
}
function bladeSkin(m,n,form,material){
 const shape=surface(m,n,form,material), h=.001;
 shape.normals=shape.points.map((_,i)=>{
   const u=Math.floor(i/(n+1))/m,v=(i%(n+1))/n;
   if(form===bladeForm&&u===1)return norm([.29,1,0]);
   const tangent=sub(form(clamp(u+h),v),form(clamp(u-h),v));
   const wrap=sub(form(u,v+h),form(u,v-h));
   return norm(cross(tangent,wrap));
 });
 return shape;
}
const bladeSolid=[bladeSkin(60,48,bladeForm,0),bladeSkin(10,40,bladeCollar,1)];
const bladeFallback=[bladeSkin(34,28,bladeForm,0),bladeSkin(6,28,bladeCollar,1)];
const bladeWire=[surface(24,16,bladeForm,0),surface(5,16,bladeCollar,1)];
const bladeLamp=norm([-.62,-.39,.68]),bladeFill=norm([.78,.14,.61]);
const bladeStops=[[27,41,81],[77,109,174],[167,199,240],[239,249,255]];
function bladeFinish(n,m){
 const lambert=Math.max(0,dot(n,bladeLamp)),fill=Math.max(0,dot(n,bladeFill));
 const glide=.26*Math.pow(lambert,7),edge=.13*Math.pow(1-Math.abs(n[2]),2.4);
 const k=clamp((.12+.46*lambert+.14*fill+glide+edge)*3,0,2.999),i=Math.floor(k);
 return mix(bladeStops[i],bladeStops[i+1],k-i).map(c=>Math.round(c*(m ? .84 : 1)));
}
function paintBlade(ctx,project){
 const polys=[];
 for(const shape of bladeFallback){
   const points=shape.points.map(project), normals=shape.normals.map(n=>{
     const p=project(n);return [p[3],p[4],p[2]];
   });
   const colors=normals.map(n=>bladeFinish(n,shape.faces[0][4]));
   for(const f of shape.faces){
     const a=points[f[0]],b=points[f[1]],c=points[f[2]],d=points[f[3]];
     if((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])>=0)continue;
     polys.push({a,b,c,d,z:(a[2]+b[2]+c[2]+d[2])*.25,left:colors[f[0]],right:colors[f[1]],topLeft:colors[f[3]],topRight:colors[f[2]]});
   }
 }
 polys.sort((a,b)=>a.z-b.z);
 const rgb=a=>'rgb('+a.map(Math.round).join(' ')+')';
 ctx.lineWidth=.55;ctx.lineJoin='round';
 for(const {a,b,c,d,left,right,topLeft,topRight} of polys){
   const x0=(a[0]+d[0])*.5,y0=(a[1]+d[1])*.5,x1=(b[0]+c[0])*.5,y1=(b[1]+c[1])*.5;
   const lo=rgb(mix(left,topLeft,.5)),hi=rgb(mix(right,topRight,.5));
   let paint=lo;
   if(lo!==hi&&Math.hypot(x1-x0,y1-y0)>.4){
     paint=ctx.createLinearGradient(x0,y0,x1,y1);
     paint.addColorStop(0,lo);paint.addColorStop(1,hi);
   }
   ctx.fillStyle=paint;ctx.strokeStyle=paint;
   ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.lineTo(d[0],d[1]);ctx.closePath();
   ctx.fill();ctx.stroke();
 }
}
// Use interpolated surface normals for the illustration's solid view rather
// than shading individual Canvas polygons. The wireframe stays on Canvas 2D.
let bladeGPU;
function makeBladeFinish(){
 const canvas=document.createElement('canvas');
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:true});
 if(!gl)return null;
 const makeShader=(kind,body)=>{
   const shader=gl.createShader(kind);gl.shaderSource(shader,body);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error('Blade illustration shader');
   return shader;
 };
 const program=gl.createProgram();
 const vert=makeShader(gl.VERTEX_SHADER,`
 attribute vec3 point;
 attribute vec3 normal;
 attribute float collar;
 uniform vec3 angles;
 uniform vec2 magnify;
 varying vec3 facing;
 varying float base;
 vec3 turn(vec3 p){
   vec3 c=cos(angles),s=sin(angles);
   float x=c.y*p.x+s.y*p.z,z=-s.y*p.x+c.y*p.z;
   float y=c.x*p.y-s.x*z;
   return vec3(c.z*x-s.z*y,s.z*x+c.z*y,s.x*p.y+c.x*z);
 }
 void main(){
   vec3 p=turn(point);
   facing=turn(normal);
   base=collar;
   gl_Position=vec4(p.x*magnify.x,-p.y*magnify.y,-p.z*.20,1.0-p.z*.20);
 }`);
 const frag=makeShader(gl.FRAGMENT_SHADER,`
 precision mediump float;
 varying vec3 facing;
 varying float base;
 void main(){
   vec3 n=normalize(facing);
   if(!gl_FrontFacing)n=-n;
   vec3 key=normalize(vec3(-.66,-.43,.64));
   vec3 bounce=normalize(vec3(.73,.26,.64));
   float light=max(dot(n,key),0.0);
   float wash=max(dot(n,bounce),0.0);
   float sheen=pow(max(dot(n,normalize(key+vec3(0.0,0.0,1.0))),0.0),20.0);
   float rim=pow(1.0-abs(n.z),2.8);
   vec3 metal=mix(vec3(.17,.25,.44),vec3(.64,.76,.94),.52*light+.26*wash);
   metal+=vec3(.33,.33,.32)*sheen+vec3(.12,.18,.25)*rim+vec3(.045,.06,.085);
   metal*=mix(1.0,.79,base);
   gl_FragColor=vec4(metal,1.0);
 }`);
 gl.attachShader(program,vert);gl.attachShader(program,frag);gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('Blade illustration program');
 gl.deleteShader(vert);gl.deleteShader(frag);
 gl.useProgram(program);
 const values=[],indices=[];
 for(const geom of bladeSolid){
   const offset=values.length/7,material=geom.faces[0][4];
   for(let j=0;j<geom.points.length;j++)values.push(...geom.points[j],...geom.normals[j],material);
   for(const [a,b,c,d] of geom.faces)indices.push(offset+a,offset+b,offset+d,offset+b,offset+c,offset+d);
 }
 const vertices=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);
 const index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
 for(const [name,size,offset] of [['point',3,0],['normal',3,12],['collar',1,24]]){
   const location=gl.getAttribLocation(program,name);
   gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,size,gl.FLOAT,false,28,offset);
 }
 const magnitude=gl.getUniformLocation(program,'magnify'),angles=gl.getUniformLocation(program,'angles');
 gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 return (ctx,w,h,scale,tilt,spin,roll)=>{
   if(gl.isContextLost())return false;
   const d=Math.min(devicePixelRatio||1,1.6),cw=Math.max(1,Math.round(w*d)),ch=Math.max(1,Math.round(h*d));
   if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
   gl.viewport(0,0,cw,ch);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.uniform2f(magnitude,2*scale/w,2*scale/h);gl.uniform3f(angles,tilt,spin,roll);
   gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
   ctx.drawImage(canvas,0,0,w,h);
   return true;
 };
}
const blade=stage(q('#blade'),({ctx,w,h,t})=>{
 ctx.clearRect(0,0,w,h);
 const cx=w*.5,cy=h*.5,sc=Math.min(w*.23,h*.22);
 // The blade uses one continuous motion clock and keeps the same pose when paused.
 const phase=t*.61,tilt=.21+.035*Math.sin(phase*.5),roll=-.63,project=camera(tilt,phase,roll,cx,cy,sc);
 ctx.lineWidth=.75;
 for(let j=0;j<9;j++){
   const a=j*TAU/9+t*.12,p=project([Math.cos(a)*1.63,Math.sin(a)*1.61,-.65]);
   const strength=.5+.5*Math.cos(a-phase);
   ctx.strokeStyle='rgba(167,187,254,'+lerp(.12,.29,strength)+')';
   ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(cx,cy);ctx.stroke();
   ctx.fillStyle='rgba(186,211,255,'+lerp(.44,.79,strength)+')';
   ctx.beginPath();ctx.arc(p[0],p[1],1.6,0,TAU);ctx.fill();
 }
 if(wire)mesh(ctx,bladeWire,project,()=>'',true);
 else {
   if(bladeGPU===undefined){try{bladeGPU=makeBladeFinish();}catch{bladeGPU=null;}}
   if(!bladeGPU||!bladeGPU(ctx,w,h,sc,tilt,phase,roll))paintBlade(ctx,project);
 }
});
const stages=[optic,flame,blade];let last=performance.now(), secondary=0;
function tick(now){
 requestAnimationFrame(tick);const second=now-secondary>28;if(second)secondary=now;
 const dt=clamp((now-last)/1000,0,.065);last=now;
 stages.forEach(s=>{if(!s.w||!s.h||!s.visible||(!s.dirty&&(still||document.hidden)))return;s.dt=still?0:dt;if(!still&&!document.hidden)s.t+=dt;if(s===flame&&!second&&!s.dirty)return;s.draw(s);s.dirty=false});
}
requestAnimationFrame(tick);
const ripeNotes=['Green fruit can blend into green leaves. Before a model can classify ripeness, it has to spot the fruit at all.','A partly turned fruit can show different colors from opposite sides. What the camera sees depends on which side faces it.','A red fruit can still be missed if a leaf hides it. A visible count measures the frame, not the whole plant.'];
qa('[data-ripe]').forEach(b=>b.addEventListener('click',()=>{
 const stage=b.dataset.ripe;q('#ripeness').dataset.stage=stage;q('#ripe-note').textContent=ripeNotes[+stage];
 qa('[data-ripe]').forEach(btn=>btn.setAttribute('aria-pressed',btn===b))
}));
