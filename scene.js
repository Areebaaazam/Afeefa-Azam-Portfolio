'use strict';
(() => {
  const canvas = document.querySelector('#study');
  const visual = canvas?.parentElement;
  const motion = document.querySelector('#motion');
  const buttons = [...document.querySelectorAll('[data-mode]')];
  const caption = document.querySelector('#caption');
  if (!canvas || !visual || !motion || !caption) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    motion.hidden = true;
    for (const button of buttons) button.closest('fieldset').hidden = true;
    return;
  }
  const prefers = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = prefers.matches, visible = true, frame = 0, last = 0, t = 0, mode = 0;
  let w = 0, h = 0, ratio = 1, aimX = 0, aimY = 0, x = 0, y = 0;
  const TAU = Math.PI * 2;
  const colors = [
    ['#ffe5b0','#d68164','#482338'], ['#f2d1ed','#a67bae','#2d2445'],
    ['#fff1cb','#e9a477','#65314d'], ['#e6d9ff','#8074af','#2c2347'],
    ['#fff1c3','#c87267','#4b283f']
  ];
  const body = [
    [-.45,-.56,-.30,.36], [.06,-.59,.02,.43], [.58,-.34,-.14,.37],
    [.62,.12,.24,.42], [.20,.10,-.37,.41], [-.45,.03,.22,.42], [-.68,.36,-.15,.31],
    [-.18,.56,.18,.37], [.33,.57,-.11,.36], [.04,.14,.54,.38], [.19,-.16,.76,.31],
    [-.43,-.23,.58,.31], [.30,.38,.58,.29], [.58,.61,.19,.22], [-.45,.65,.22,.25]
  ];
  const phi = Math.PI*(3-Math.sqrt(5));
  const spheres = body.map(([a,b,c,r],i)=>({a,b,c,r,i,pts:Array.from({length:78},(_,j)=>{
    const v=1-2*(j+.5)/78, m=Math.sqrt(1-v*v), u=j*phi;
    return [Math.cos(u)*m, v, Math.sin(u)*m];
  })}));
  const ring = Array.from({length:160},(_,i)=> {
    let a=i*.719, q=(i*29%151)/151, r=1.32+q*.48;
    return [Math.cos(a)*r,Math.sin(a)*r*.92,Math.sin(i*1.72)*.8,q];
  });
  const labelColors = ['#a7e5bc','#ffcfb0','#ff9dbe','#abaffe','#f8e9a1'];
  const captions = ['surface view','depth point cloud','instance label view'];
  function setMotion(p) {
    paused = p;
    document.documentElement.classList.toggle('js-motion', !paused);
    motion.setAttribute('aria-pressed', String(paused));
    motion.textContent = paused ? 'Play motion' : 'Pause motion';
    if (paused) { cancelAnimationFrame(frame); frame = 0; last = 0; }
    if (!paused) play();
    if (w) draw();
  }
  function resize() {
    const box = visual.getBoundingClientRect();
    w = box.width; h = box.height; ratio = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return;
    canvas.width = Math.round(w*ratio); canvas.height = Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    draw(); visual.classList.add('ready');
  }
  function draw() {
    ctx.clearRect(0,0,w,h);
    const A = t*.29+.45+x*.54, B = -.27+Math.sin(t*.24)*.19+y*.46;
    const s = Math.min(w*.33,h*.365), cx=w*.50, cy=h*.50+Math.sin(t*.66)*h*.024;
    const sinA=Math.sin(A), cosA=Math.cos(A),sinB=Math.sin(B),cosB=Math.cos(B);
    function p(a,b,c) {
      const ra=cosA*a+sinA*c, z0=-sinA*a+cosA*c, rb=cosB*b-sinB*z0, z=sinB*b+cosB*z0, k=3.7/(3.7-z);
      return {x:cx+ra*s*k,y:cy+rb*s*k,z,k};
    }
    ctx.lineWidth=.9;
    ctx.strokeStyle='#9e81b45c';
    ctx.setLineDash([2,6]);
    ctx.beginPath();ctx.moveTo(w*.08,cy);ctx.lineTo(w*.92,cy);ctx.moveTo(cx,h*.063);ctx.lineTo(cx,h*.936);ctx.stroke();
    ctx.setLineDash([]);
    for (let j=0;j<3;j++){
      ctx.strokeStyle=['#f7b77b64','#af8fd16e','#ffd6c047'][j];
      ctx.lineWidth=.7;
      ctx.beginPath();
      for(let i=0;i<=150;i++){
        const a=i/150*TAU, b=.31*j-.28;
        const P=p(1.30*Math.cos(a),1.16*Math.sin(a)*Math.sin(b)+.22*Math.cos(a),1.16*Math.sin(a)*Math.cos(b));
        i?ctx.lineTo(P.x,P.y):ctx.moveTo(P.x,P.y);
      }
      ctx.stroke();
    }
    for(const q of ring){
      const P=p(...q);
      ctx.globalAlpha=.15+q[3]*.55;
      ctx.fillStyle=q[3]>.81?'#ffd392':'#c6a2dc';
      ctx.fillRect(P.x,P.y,q[3]>.81?1.7:1,q[3]>.81?1.7:1);
    }
    ctx.globalAlpha=1;
    const srt=spheres.map(o=>({...o,P:p(o.a,o.b,o.c)})).sort((a,b)=>a.P.z-b.P.z);
    for (const o of srt) {
      const {P,i,r}=o, R=r*s*P.k;
      if (mode !== 1) {
        ctx.beginPath(); ctx.arc(P.x,P.y,R,0,TAU);
        if (mode === 0) {
          const row=colors[i%colors.length];
          const grad=ctx.createRadialGradient(P.x-R*.40,P.y-R*.44,R*.035,P.x+R*.09,P.y+R*.14,R*1.04);
          grad.addColorStop(0,row[0]);grad.addColorStop(.22,row[1]);grad.addColorStop(.72,row[2]);grad.addColorStop(1,'#20152c');
          ctx.fillStyle=grad;ctx.strokeStyle='#ffcaac66';ctx.lineWidth=.85;
        } else {
          ctx.fillStyle=labelColors[i%5]+'50'; ctx.strokeStyle=labelColors[i%5]; ctx.lineWidth=1.2;
        }
        ctx.fill();ctx.stroke();
      }
      for(const q of o.pts){
        const z=-sinA*q[0]+cosA*q[2], nz=sinB*q[1]+cosB*z;
        if (mode===0 && nz<.10) continue;
        const d=p(o.a+q[0]*r,o.b+q[1]*r,o.c+q[2]*r);
        if (mode===1) {
          const T=Math.max(0,Math.min(1,(d.z+1.3)/2.55));
          ctx.fillStyle='hsl('+Math.round(267-T*231)+' 86% '+Math.round(54+T*25)+'%)';
          ctx.globalAlpha=.22+.74*T;
        } else if(mode===2) {ctx.fillStyle=labelColors[i%5];ctx.globalAlpha=.52;}
        else {ctx.fillStyle='#ffe0aa';ctx.globalAlpha=.12+nz*.47;}
        const m=(mode===1?1.1:.78)*d.k;
        ctx.fillRect(d.x,d.y,m,m);
      }
      ctx.globalAlpha=1;
      if(mode===2){
        ctx.font='600 '+Math.max(10,w*.016)+'px monospace';ctx.textAlign='center';
        ctx.fillStyle='#1e152a';ctx.fillRect(P.x-14,P.y-10,28,19);
        ctx.fillStyle=labelColors[i%5];ctx.fillText(String(i+1).padStart(2,'0'),P.x,P.y+4);
      }
    }
    ctx.globalAlpha=1;
    ctx.strokeStyle='#ffc08b99';ctx.lineWidth=1;
    const k=Math.min(w,h)*.055;
    for(const a of [[w*.08,h*.11,1,1],[w*.92,h*.11,-1,1],[w*.08,h*.89,1,-1],[w*.92,h*.89,-1,-1]]){
      ctx.beginPath();ctx.moveTo(a[0]+k*a[2],a[1]);ctx.lineTo(a[0],a[1]);ctx.lineTo(a[0],a[1]+k*a[3]);ctx.stroke();
    }
    ctx.fillStyle='#e3c8ed88';ctx.font='500 '+Math.max(9,w*.015)+'px monospace';ctx.textAlign='left';
    ctx.fillText(mode===1?'DEPTH MAP':mode===2?'INSTANCE MASK':'RGB SURFACE',w*.107,h*.147);
  }
  function play() { if (!frame && !paused && visible && !document.hidden) frame=requestAnimationFrame(step); }
  function step(ms) {
    frame=0;
    if (paused || !visible || document.hidden) {last=0;return;}
    t+=last ? Math.min(.046,(ms-last)/1000) : 0;last=ms;
    x+=(aimX-x)*.055;y+=(aimY-y)*.055;
    if(w)draw();
    play();
  }
  for(const b of buttons) b.addEventListener('click',()=>{
    mode=Number(b.dataset.mode);
    for(const btn of buttons) btn.setAttribute('aria-pressed',String(btn===b));
    caption.textContent='Illustrative fruit cluster · '+captions[mode];
    if(w)draw();
  });
  motion.addEventListener('click',()=>setMotion(!paused));
  prefers.addEventListener('change',e=>setMotion(e.matches));
  visual.addEventListener('pointermove',e=>{
    if(paused || e.pointerType==='touch')return;
    const b=visual.getBoundingClientRect();aimX=(e.clientX-b.left)/b.width*2-1;aimY=(e.clientY-b.top)/b.height*2-1;
  });
  visual.addEventListener('pointerleave',()=>{aimX=0;aimY=0;});
  document.addEventListener('visibilitychange',()=>{last=0;play();});
  if('IntersectionObserver' in window) new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;play();}).observe(visual);
  if('ResizeObserver' in window) new ResizeObserver(resize).observe(visual);
  else window.addEventListener('resize',resize);
  resize();setMotion(paused);
  const disclosure=document.querySelector('.papers details');
  disclosure?.addEventListener('toggle',()=>{disclosure.querySelector('.paper-open').textContent=disclosure.open?'Collapse list':'Expand list';});
})();
