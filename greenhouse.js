(() => {
  const canvas = document.querySelector('#mast-scan-canvas');
  const btn = document.querySelector('#scan-motion');
  const stage = canvas?.parentElement;
  const ctx = canvas?.getContext('2d');
  if (!ctx || !btn || !stage) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let stopped = reduce.matches, visible = true, frame = 0, time = 0, last = 0, w = 0, h = 0;
  const mix = (a,b,t) => a+(b-a)*t;
  const ring = [[-1.72,0],[-1.72,.80],[-1.08,1.10],[-.55,1.39],[0,1.49],[.55,1.39],[1.08,1.10],[1.72,.80],[1.72,0]];
  function paint(t) {
    if (!w || !h) return;
    ctx.clearRect(0,0,w,h);
    const a = -.69 + .033*Math.sin(t/2.8), c=Math.cos(a),s=Math.sin(a);
    const k=Math.min(w/6.55,h/4.65), ey=.55;
    function project([x,y,z]) {
      const xx=x*c-z*s, zz=x*s+z*c;
      const f=10/(10-zz);
      return [w*.56 + xx*k*f, h*.60 + (zz*ey-y*.86)*k*f,f];
    }
    function line(points,stroke,width=1){
      ctx.beginPath();
      points.forEach((p,i)=>{ const [x,y]=project(p); if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y); });
      ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
    }
    function polygon(points,fill) {
      ctx.beginPath();
      points.forEach((p,i)=>{const [x,y]=project(p); if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    }
    for(let x=-2.5;x<=2.6;x+=.38)line([[x,-.14,-2.6],[x,-.14,2.6]],'#5b753c30');
    for(let z=-2.6;z<=2.65;z+=.38)line([[-2.55,-.14,z],[2.55,-.14,z]],'#5b753c30');
    const rail = [-1.98,-1.32,-.66,0,.66,1.32,1.98];
    for(const z of rail)line(ring.map(([x,y])=>[x,y,z]),'#4f683589',1.15);
    for(const [x,y] of ring)line([[x,y,rail[0]],[x,y,rail.at(-1)]],'#5270359e',1);
    for(const x of [-1.16,-.57,.57,1.16]) {
      line([[x,0,-1.94],[x,0,1.94]],'#53742c80');
      for(let i=0;i<15;i++){
        const z=-1.85+i*.26, v=i*21+x*59;
        const leafY=.11+.09*(1+Math.sin(v)*.8);
        line([[x,0,z],[x,leafY,z]],'#5273338f');
        for(const side of [-1,1]) {
          const [xx,yy,f]=project([x+side*.055,leafY-.035,z+side*.025]);
          ctx.beginPath();ctx.ellipse(xx,yy,Math.max(1.35,k*.046*f),Math.max(.8,k*.022*f),side*.45,0,2*Math.PI);
          ctx.fillStyle=i%4===0?'#9d6d4a94':'#5d823889';ctx.fill();
        }
      }
    }
    const u=(Math.sin(t*.65-Math.PI/2)+1)*.5;
    const scan=mix(-1.96,1.96,u);
    const scanner=ring.map(([x,y])=>[x,y,scan]);
    polygon(scanner,'#a7cb6023');line(scanner,'#6d9429de',1.55);
    line([[-1.72,0,scan],[1.72,0,scan]],'#6d9429b6',1.25);
    const [x,y,f]=project([0,1.49,scan]);
    ctx.beginPath();ctx.arc(x,y,Math.min(5,k*.045*f),0,2*Math.PI);ctx.fillStyle='#466715';ctx.fill();
  }
  function resize(){
    const d=Math.min(window.devicePixelRatio||1,1.6), box=stage.getBoundingClientRect();
    w=box.width;h=box.height;if(!w||!h)return;
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    ctx.setTransform(d,0,0,d,0,0);paint(stopped&&reduce.matches?2.15:time);
  }
  function tick(ms){
    frame=0;if(stopped||!visible||document.hidden){last=0;return;}
    if(last)time+=Math.min((ms-last)/1000,.05);last=ms;
    paint(time);frame=requestAnimationFrame(tick);
  }
  function sync(){
    if(stopped||!visible||document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;last=0;}
    else if(!frame) frame=requestAnimationFrame(tick);
    btn.setAttribute('aria-pressed',String(stopped));
    btn.textContent=stopped?'Play background scan':'Pause background scan';
  }
  btn.addEventListener('click',()=>{stopped=!stopped;sync();});
  reduce.addEventListener('change',()=>{stopped=reduce.matches;sync();if(stopped)paint(2.15);});
  document.addEventListener('visibilitychange',sync);
  stage.classList.add('scan-ready');
  if('IntersectionObserver' in window)new IntersectionObserver(([v])=>{visible=v.isIntersecting;sync();}).observe(stage);
  if('ResizeObserver' in window)new ResizeObserver(resize).observe(stage);else window.addEventListener('resize',resize);
  btn.hidden=false;resize();sync();
})();
