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
