/* Classic Pizza opening film. Plays once per visit, then removes itself.
   Every exit (end, skip, scroll, slow network, blocked autoplay, error) leads to the ordinary homepage. */
(()=>{
const root=document.documentElement,box=document.getElementById("cpi");
// presenting it again: three quick taps on the logo in the header replays the film
let taps=[];document.addEventListener("click",e=>{if(!e.target.closest||!e.target.closest("header a[href='#top']"))return;const n=performance.now();taps=taps.filter(q=>n-q<1100).concat(n);if(taps.length>2){taps=[];try{sessionStorage.removeItem("cpi")}catch{}history.replaceState(null,"",location.pathname+location.search);location.reload()}});
if(!root.classList.contains("cpi")){box.remove();return}
const F=/*FILMS*/{};
const film=box.querySelector(".film"),v=box.querySelector("video"),skip=document.getElementById("cpiSkip"),snd=document.getElementById("cpiSound");
let lang=navigator.language;try{lang=JSON.parse(localStorage.getItem("cp-concept-1")).lang||lang}catch{}
const pt=/^pt/i.test(lang);skip.textContent=pt?"Pular abertura":"Skip intro";const sl=snd.querySelector("span");const label=()=>{sl.textContent=pt?"Som":"Sound";snd.setAttribute("aria-label",pt?(v.muted?"Ligar o som":"Desligar o som"):(v.muted?"Turn sound on":"Turn sound off"));snd.setAttribute("aria-pressed",String(!v.muted))};label();
// the film is composed twice: once for wide screens, once for upright ones
const k=innerWidth>=innerHeight?"wide":"tall",f=F[k];
v.width=f.w;v.height=f.h;v.poster=f.poster;
for(const[src,type]of f.src){const s=document.createElement("source");s.src=src;s.type=type;v.append(s)}
// film time, in seconds: the surroundings dissolve (M), the pizza glides onto the site's own pizza (G), the film fades (E)
const M0=5.5,M1=6.25,G1=6.72,ARRIVE=5.74,E0=6.68,END=7.02;
const clamp=x=>Math.min(1,Math.max(0,x)),ease=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*t*(t*(6*t-15)+10)};
let clock=0,last=0,raf=0,state="wait",ended=false,shown=false,stall=0,dead=false;
const others=()=>[...document.body.children].filter(e=>e!==box&&!/^(SCRIPT|STYLE|DIALOG)$/.test(e.tagName));
let held=[];const hold=()=>{for(const e of others())if(!e.inert){e.inert=true;held.push(e)}};
hold();document.addEventListener("DOMContentLoaded",()=>{if(!dead)hold()});
const target=()=>{const h=document.getElementById("hero"),g=window.cpHero&&cpHero.at();if(!h||!g||!g.R)return null;const r=h.getBoundingClientRect();return{x:r.left+g.cx,y:r.top+g.cy,r:g.R}};
let plan=null;
// geometry of one moment: glide a (0 film framing, 1 site framing), dissolve m (0 full picture, 1 pizza only)
function at(p,a,m){const s=p.s0*Math.pow(p.s1/p.s0,a),px=p.px+(p.g.x-p.px)*a,py=p.py+(p.g.y-p.py)*a,x=px-f.x*f.w*s,y=py-f.y*f.h*s,R=f.r*f.w*s,far=Math.hypot(Math.max(px,p.W-px),Math.max(py,p.H-py))*2;
 let rad=far*Math.pow(R*p.fm/far,m),lim=1e9;for(const[d,v]of[[px-x,x>.5],[x+f.w*s-px,x+f.w*s<p.W-.5],[py-y,y>.5],[y+f.h*s-py,y+f.h*s<p.H-.5]])if(v&&d<lim)lim=d;
 return{s,x,y,px,py,R,rad:Math.min(rad,lim),clean:rad<=lim}}
function layout(t){
 const W=box.clientWidth,H=box.clientHeight,g=target(),k=[W,H,g&&[g.x,g.y,g.r]].join();
 if(!plan||plan.k!=k){const s0=Math.max(W/f.w,H/f.h);
  // fill the screen, favouring the sign when the top or bottom must be trimmed
  plan=p={k,W,H,g,s0,px:(W-f.w*s0)/2+f.x*f.w*s0,py:(H-f.h*s0)*f.focus+f.y*f.h*s0,near:!!g,g0:5.85,fm:Math.min(1.45,Math.min(f.x*f.w,(1-f.x)*f.w,f.y*f.h,(1-f.y)*f.h)/(f.r*f.w)-.02)};
  // start the glide only once the dissolve has passed every edge of the picture that the glide would uncover
  if(p.near){p.s1=g.r/(f.r*f.w);const ok=()=>{for(let q=5.4;q<END;q+=.02)if(!at(p,ease(p.g0,G1,q),ease(M0,M1,q)).clean)return 0;return 1};while(p.g0<6.3&&!ok())p.g0+=.03}else{p.s1=s0;p.g={x:p.px,y:p.py}}}
 var p=plan;const m=p.near?ease(M0,M1,t):0,q=at(p,p.near?ease(p.g0,G1,t):0,m);
 v.style.transform=`translate(${q.x}px,${q.y}px) scale(${q.s})`;
 if(m>0){const i=`radial-gradient(circle ${q.rad.toFixed(1)}px at ${q.px.toFixed(1)}px ${q.py.toFixed(1)}px,#000 ${(52+(111/p.fm-52)*m).toFixed(1)}%,#0000 100%)`;film.style.webkitMaskImage=i;film.style.maskImage=i;film.style.background="none"}else{film.style.webkitMaskImage=film.style.maskImage=film.style.background=""}
 // only one pizza is ever on screen: the site's own appears once the film's is exactly on top of it
 const cv=document.getElementById("cv");if(cv)cv.style.opacity=p.near?ease(G1-.14,E0,t):1;
 film.style.opacity=1-(p.near?ease(E0,END-.02,t):ease(5.7,6.6,t))}
const showPizza=()=>{const cv=document.getElementById("cv");if(cv)cv.style.opacity=""};
function arrive(){if(shown)return;shown=true;root.classList.add("cpi-in");box.querySelector(".ctl").style.opacity=0;box.style.pointerEvents="none"}
function release(){for(const e of held)e.inert=false;held=[]}
function done(){if(dead)return;dead=true;cancelAnimationFrame(raf);clearTimeout(slow);clearTimeout(cap);clearTimeout(hang);const had=box.contains(document.activeElement);release();showPizza();v.pause();
 v.querySelectorAll("source").forEach(s=>s.remove());v.removeAttribute("poster");v.removeAttribute("src");v.load();if(whole.length>1)URL.revokeObjectURL(whole);box.remove();root.classList.remove("cpi");
 window.cpi=false;if(window.cpHero)cpHero.go();setTimeout(()=>root.classList.remove("cpi-in"),1300);
 removeEventListener("keydown",key,true);removeEventListener("wheel",wheel);removeEventListener("touchstart",ts);removeEventListener("touchmove",tm);removeEventListener("resize",rs);if(had){const a=document.querySelector("header a");a&&a.focus({preventScroll:true})}}
function leave(){if(state=="leave"||dead)return;state="leave";cancelAnimationFrame(raf);showPizza();arrive();release();film.style.transition="opacity .38s ease";film.style.opacity=0;fadeSound();setTimeout(done,400)}
function fadeSound(){const a=v.volume,t0=performance.now(),q=()=>{const u=clamp((performance.now()-t0)/350);try{v.volume=a*(1-u)}catch{}if(u<1&&!dead)requestAnimationFrame(q)};q()}
function tick(now){if(dead||state=="leave")return;const dt=Math.min(.1,(now-last)/1000);last=now;
 if(ended||v.ended){ended=true;clock+=dt}
 else{const c=v.currentTime;if(c>clock+.25||c<clock-.25)clock=c;else clock+=dt+(c-clock)*.12;
  if(!v.paused&&v.readyState<3){stall+=dt;if(stall>1.4)return leave()}else stall=0}
 if(clock>=ARRIVE)arrive();layout(clock);if(clock>=END)return done();raf=requestAnimationFrame(tick)}
const begin=()=>{if(state!="wait")return;state="play";clearTimeout(slow);last=performance.now();raf=requestAnimationFrame(tick)};
v.addEventListener("playing",begin,{once:true});v.addEventListener("ended",()=>{ended=true});
// iPhones refuse to stream video from servers that cannot send it in pieces: if streaming fails or hangs, fetch the whole file once and play that
let whole="";async function retry(){if(dead||state!="wait")return;if(whole)return;whole="…";const c=f.src.find(q=>v.canPlayType(q[1]));if(!c)return leave();
 v.querySelectorAll("source").forEach(q=>q.remove());v.load(); // let go of the stuck request first
 try{const r=await fetch(c[0]);if(!r.ok)throw 0;const b=await r.blob();if(dead||state!="wait")return;whole=URL.createObjectURL(new Blob([b],{type:c[1].split(";")[0]}));v.src=whole;await v.play()}catch{if(!dead&&state=="wait")leave()}}
const failed=()=>{state=="wait"&&!whole?retry():whole!="…"&&leave()};
v.addEventListener("error",failed);const lastSrc=v.lastElementChild;lastSrc&&lastSrc.addEventListener("error",failed);
const hang=setTimeout(()=>{if(v.readyState<1)retry()},1500);
const slow=setTimeout(()=>{if(state=="wait")leave()},f.patience),cap=setTimeout(leave,f.patience+(END+2.5)*1000);
const rs=()=>{if(!dead&&state!="leave")layout(clock)};addEventListener("resize",rs);layout(0);
skip.onclick=leave;snd.onclick=()=>{v.muted=!v.muted;v.volume=1;label()};
const key=e=>{if(e.key=="Escape"){e.preventDefault();leave()}else if(state!="leave"&&(/^(Arrow|Page|Home|End)/.test(e.key)||e.key==" "&&!box.contains(e.target)))e.preventDefault()};addEventListener("keydown",key,true);
// The page keeps its own scrollbar, so nothing shifts when the film ends; scrolling is caught here instead.
// a deliberate scroll means "take me to the site"
let wy=0,ty=null;const wheel=e=>{if(state!="leave")e.preventDefault();wy+=Math.abs(e.deltaY);if(wy>80)leave()},ts=e=>{ty=e.touches[0].clientY},tm=e=>{if(ty!=null&&Math.abs(e.touches[0].clientY-ty)>48)leave()};
addEventListener("wheel",wheel,{passive:false});addEventListener("touchstart",ts,{passive:true});addEventListener("touchmove",tm,{passive:true});
document.addEventListener("visibilitychange",()=>{if(dead)return;if(document.hidden)v.pause();else{last=performance.now();if(!ended)v.play().catch(leave)}});
const p=v.play();if(p)p.catch(e=>{if(dead||state!="wait"||whole)return;e&&e.name=="NotAllowedError"?leave():retry()});
})();
