"use strict";
// Keep the scroll film in sync only when its section is on or near the screen.
(()=>{
 const film=document.getElementById("stoneFilm"), stage=film.querySelector(".film-stage");
 const track=film.querySelector(".film-track"), scenes=[...film.querySelectorAll(".film-scene")];
 const steps=[...film.querySelectorAll("[data-film-jump]")], toggle=document.getElementById("motionToggle");
 const title=document.getElementById("filmTitle"), copy=document.getElementById("filmText"), meter=document.getElementById("filmMeter");
 const chapters=[
  ["Nature.","Unrepeatable.","Every surface begins with a story written in stone."],
  ["Precision.","Made personal.","The whole story is in the details, from raw slab to refined edge."],
  ["Living.","Elevated.","A surface that becomes part of your everyday life."]
 ];
 const motion=matchMedia("(prefers-reduced-motion: reduce)");
 let paused=false,chapter=0,frame=0,visible=false,previous=-1,range=1,top=0;
 const clamp=x=>Math.min(1,Math.max(0,x));
 function measure(){
  range=Math.max(1,track.offsetHeight-stage.offsetHeight);
  top=parseFloat(getComputedStyle(stage).top)||0;
  previous=-1;schedule();
 }
 function draw(progress,manual=false){
  if(!manual && progress===previous)return;
  previous=progress;
  const idx=progress<.35?0:progress<.75?1:2;
  if(idx!==chapter){
   chapter=idx;
   const [line,detail,description]=chapters[idx];
   const emphasis=document.createElement("em");emphasis.textContent=detail;
   title.replaceChildren(line,document.createElement("br"),emphasis);
   copy.textContent=description;
   steps.forEach((b,j)=>b.setAttribute("aria-current",String(j===idx)));
  }
  for(let i=1;i<scenes.length;i++){
   const reveal=manual?Number(i<=idx):clamp((progress-(i===1?.19:.59))/.22);
   const clip="inset(0 "+((1-reveal)*100).toFixed(3)+"% 0 0)";
   if(scenes[i].dataset.crop!==clip){scenes[i].style.clipPath=clip;scenes[i].dataset.crop=clip}
  }
  const transform="scale("+(1.02+progress*.07).toFixed(5)+")";
  for(const scene of scenes)scene.style.transform=transform;
  meter.style.transform="scaleX("+progress+")";
  // light.js renders the same three values as a vein dissolve when WebGL is available.
  const reveal=i=>manual?Number(i<=idx):clamp((progress-(i===1?.19:.59))/.22);
  film.frameState=[progress,reveal(1),reveal(2)];
  film.dispatchEvent(new CustomEvent("filmframe",{detail:film.frameState}));
 }
 function renderFrame(){
  frame=0;
  if(!visible||paused||motion.matches)return;
  draw(clamp((top-track.getBoundingClientRect().top)/range));
 }
 function schedule(){if(visible&&!paused&&!motion.matches&&!frame)frame=requestAnimationFrame(renderFrame)}
 function observe(active){
  visible=active;
  const running=visible&&!motion.matches&&!paused;
  film.classList.toggle("playing",running);
  if(running){addEventListener("scroll",schedule,{passive:true});measure()}
  else{removeEventListener("scroll",schedule);cancelAnimationFrame(frame);frame=0}
  if(motion.matches)draw(chapter/2,true)
 }
 if("IntersectionObserver" in window){
  const observer=new IntersectionObserver(entries=>observe(entries.at(-1).isIntersecting),{rootMargin:"240px 0px"});
  observer.observe(track);
 }else observe(true);
 if("ResizeObserver" in window){
  const resize=new ResizeObserver(measure);resize.observe(track);resize.observe(stage);
 }else addEventListener("resize",measure);
 motion.addEventListener("change",()=>observe(visible));
 steps.forEach((button,i)=>button.onclick=()=>{
  if(paused||motion.matches){draw(i/2,true);return}
  measure();
  const target=track.getBoundingClientRect().top+scrollY-top+range*[.02,.5,.98][i];
  scrollTo({top:target,behavior:"smooth"});
 });
 toggle.onclick=()=>{
  paused=!paused;toggle.setAttribute("aria-pressed",String(paused));
  toggle.textContent=paused?"Resume motion":"Pause motion";
  observe(visible);
 };
})();

(()=>{
 const rail=document.getElementById("portfolioTrack"),prev=document.getElementById("portfolioPrev"),next=document.getElementById("portfolioNext");
 const motion=matchMedia("(prefers-reduced-motion: reduce)");
 let max=0,step=0,goal=null,frame=0,timer=0;
 function update(){
  frame=0;
  const x=rail.scrollLeft;
  if(goal!==null&&Math.abs(x-goal)<1.5)goal=null;
  prev.disabled=(goal??x)<=1;next.disabled=(goal??x)>=max-1;
 }
 function measure(){
  step=rail.children[1].offsetLeft-rail.children[0].offsetLeft;
  max=Math.max(0,rail.scrollWidth-rail.clientWidth);goal=null;update();
 }
 function shift(direction){
  const x=goal??rail.scrollLeft;
  const index=direction<0?Math.ceil((x-2)/step)-1:Math.floor((x+2)/step)+1;
  goal=Math.max(0,Math.min(max,index*step));
  rail.scrollTo({left:goal,behavior:motion.matches?"instant":"smooth"});
  update();
 }
 function cancel(){goal=null;update()}
 prev.onclick=()=>shift(-1);next.onclick=()=>shift(1);
 for(const name of ["wheel","pointerdown","keydown"])rail.addEventListener(name,cancel,{passive:true});
 rail.addEventListener("scroll",()=>{
  if(!frame)frame=requestAnimationFrame(update);
  clearTimeout(timer);timer=setTimeout(cancel,180);
 },{passive:true});
 if("ResizeObserver" in window)new ResizeObserver(measure).observe(rail);
 addEventListener("resize",measure);measure();
})();

// The pinned waterfall follows native scrolling. No wheel, touch or keyboard interception.
(()=>{
 const craft=document.getElementById("craft"),stage=craft.querySelector(".craft-wrap");
 const diagram=document.getElementById("waterfallDiagram"),detail=document.getElementById("jointDetail");
 const steps=[...craft.querySelectorAll("#chapters button[data-phase]")];
 const figure=document.getElementById("drawingNumber"),motion=matchMedia("(prefers-reduced-motion: reduce)");
 const one=s=>diagram.querySelector(s),all=s=>[...diagram.querySelectorAll(s)];
 const group=one(".island-assembly"),top=one(".island-top"),side=one(".waterfall");
 const dim=one(".dim"),bowl=one(".basin"),sinkCut=one(".toolcut"),taps=all(".fixture");
 const seam=one(".seam-light"),bevel=one(".bevel"),edges=all(".cut-line");
 const corner=one(".joint-detail"),upper=one(".joint-top"),panel=one(".joint-panel");
 const guides=one(".joint-guides"),cuts=all(".bevel-pair"),arcs=all(".angle"),angles=all(".joint-detail text");
 const meter=one(".assembly-progress");
 const clamp=x=>Math.min(1,Math.max(0,x));
 function ease(p,a,b){
  const x=clamp((p-a)/(b-a));return x*x*(3-2*x);
 }
 const translate=(x,y)=>"translate("+x+"px,"+y+"px)";
 const fraction=n=>Math.round(n*10000)/10000;
 const set=(el,prop,value)=>{
  const v=String(value);
  if(el.style[prop]!==v)el.style[prop]=v;
 };
 const opacity=(el,x)=>set(el,"opacity",fraction(x));
 const trace=(el,x)=>set(el,"strokeDashoffset",fraction(1-x));
 function phase(n){
  if(diagram.dataset.phase===String(n))return;
  diagram.dataset.phase=String(n);
  steps.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===n)));
  detail.setAttribute("aria-pressed",String(n===1));
  figure.textContent="FIG. 0"+(n+1);
 }
 let previous=NaN;
 function paint(progress){
  const p=fraction(progress);
  if(p===previous)return;
  previous=p;
  phase(p<.185?0:p<.61?1:2);
  set(meter,"transform","scaleX("+clamp(p)+")");

  // The slab lifts into the measured position as the drawing enters the viewport.
  const lift=ease(p,-.20,.025),focus=ease(p,.09,.28)*(1-ease(p,.57,.71));
  const inset=ease(p,.17,.255)*(1-ease(p,.58,.64));
  const lower=ease(p,.625,.79),join=ease(p,.735,.865),fixture=ease(p,.825,.938);
  const height=(33+19*lift)*(1-lower),spread=(14+10*lift)*(1-join);
  set(group,"transform",translate(fraction(146*focus),fraction(90*focus))+" scale("+fraction(1-.21*focus)+")");
  set(top,"transform",translate(0,-fraction(height)));
  set(side,"transform",translate(-fraction(spread),fraction(spread*.2)));
  opacity(dim,ease(p,-.16,.015)*(1-ease(p,.06,.18)));
  trace(sinkCut,ease(p,.05,.26));
  opacity(sinkCut,ease(p,.04,.085)*(1-ease(p,.40,.56)));
  opacity(bowl,ease(p,.18,.29));

  // Both 54 x 54 cut faces meet on the exact same diagonal in section.
  const close=ease(p,.44,.525);
  opacity(corner,inset);
  set(corner,"transform",translate(fraction(-12*(1-inset)),fraction(-8*(1-inset))));
  set(upper,"transform",translate(-25*close,25*close));
  set(panel,"transform",translate(25*close,-25*close));
  opacity(guides,1-ease(p,.43,.475));
  for(let i=0;i<2;i++){
   const delay=i*.045;
   trace(cuts[i],ease(p,.20+delay,.295+delay));
   trace(arcs[i],ease(p,.235+delay,.315+delay));
   opacity(angles[i],ease(p,.25+delay,.315+delay));
   set(edges[i],"strokeWidth",fraction(2.65+1.35*focus-1.25*join));
  }
  // A last glint follows the common arris only once the panel is seated.
  opacity(bevel,1-ease(p,.806,.864));
  opacity(seam,ease(p,.85,.87)*(1-ease(p,.925,.97)));
  trace(seam,ease(p,.855,.936));
  for(const tap of taps){
   opacity(tap,fixture);
   set(tap,"transform",translate(0,-fraction((1-fixture)*20)));
  }
 }
 let enabled=false,near=false,raf=0,measureNeeded=true,readNeeded=true;
 let pin=0,span=1,goal=0,now=NaN,lastTime=0;
 function measure(){
  pin=parseFloat(getComputedStyle(stage).top)||0;
  span=Math.max(1,craft.offsetHeight-stage.offsetHeight);
  measureNeeded=false;
 }
 function frame(time){
  raf=0;
  if(!enabled||!near)return;
  if(measureNeeded)measure();
  if(readNeeded){
   const y=pin-craft.getBoundingClientRect().top;
   goal=y<0?Math.max(-.2,y/Math.max(1,innerHeight)*.36):Math.min(1,y/span);
   readNeeded=false;
  }
  // Interpolate wheel detents briefly. Long jumps and restored scroll positions snap.
  const dt=time-lastTime;lastTime=time;
  if(!Number.isFinite(now)||Math.abs(goal-now)>.7||Math.abs(goal-now)<.0004)now=goal;
  else now+=(goal-now)*(1-Math.exp(-Math.min(65,Math.max(8,dt))/33));
  paint(now);
  if(now!==goal)raf=requestAnimationFrame(frame);
 }
 function schedule(){
  readNeeded=true;
  if(enabled&&near&&!raf)raf=requestAnimationFrame(frame);
 }
 function resize(){measureNeeded=true;schedule()}
 function listen(){
  const active=enabled&&near;
  if(active){addEventListener("scroll",schedule,{passive:true});resize()}
  else{removeEventListener("scroll",schedule);cancelAnimationFrame(raf);raf=0;now=NaN}
 }
 function configure(){
  enabled=!motion.matches&&CSS.supports("position","sticky");
  craft.classList.toggle("scroll-assembly",enabled);
  if(!enabled){
   for(const item of [group,top,side,dim,bowl,sinkCut,...taps,seam,bevel,...edges,corner,upper,panel,guides,...cuts,...arcs,...angles,meter])item.removeAttribute("style");
   previous=NaN;
  }
  listen();
 }
 function choose(i){
  if(!enabled){
   phase(i);
   const rect=diagram.getBoundingClientRect(),row=steps[i].getBoundingClientRect();
   const header=document.getElementById("header").offsetHeight;
   if(rect.top<header-14&&row.top<innerHeight&&row.bottom>header){
    diagram.scrollIntoView({block:"start",behavior:"instant"});
   }
   return;
  }
  if(measureNeeded)measure();
  const rect=craft.getBoundingClientRect();
  const position=[.035,.40,.975][i];
  // The controls remain shortcuts to physical positions on the same timeline.
  if(rect.top<innerHeight&&rect.bottom>pin){
   const target=scrollY+rect.top-pin+position*span;
   window.scrollTo({top:target,behavior:"smooth"});
  }else{
   paint(position);
  }
 }
 for(const [i,button] of steps.entries())button.onclick=()=>choose(i);
 detail.onclick=()=>choose(diagram.dataset.phase==="1"?0:1);
 if("IntersectionObserver" in window){
  const io=new IntersectionObserver(entries=>{
   near=entries[entries.length-1].isIntersecting;
   listen();
  },{rootMargin:"220px 0px"});
  io.observe(craft);
 }else near=true;
 if("ResizeObserver" in window){
  const ro=new ResizeObserver(resize);
  ro.observe(stage);ro.observe(craft);
 }
 addEventListener("resize",resize,{passive:true});
 addEventListener("pageshow",resize);
 motion.addEventListener("change",configure);
 configure();
})();
