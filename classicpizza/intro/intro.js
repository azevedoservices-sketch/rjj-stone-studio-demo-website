/* Classic Pizza opening film. Plays each time the site is opened, then removes itself.
   It never asks: the screen fades up from black on the first picture and the film runs as soon as enough has arrived to play to the end.
   If the phone refuses to start a video by itself (Low Power Mode, some in-app browsers), the page draws the film itself (reel.js).
   With Reduce Motion on, a calmer cut plays: steady shots that dissolve into each other, no flying camera.
   Skip, scroll, Escape, a hopelessly slow connection or an error all lead to the ordinary homepage. */
(()=>{
const root=document.documentElement,box=document.getElementById("cpi");
// watch it again: the link at the bottom of the page, or three quick taps on the logo
const again=()=>{history.replaceState(null,"",location.pathname+location.search);scrollTo({top:0,behavior:"instant"});location.reload()};
let taps=[];document.addEventListener("click",e=>{if(!e.target.closest)return;if(e.target.closest("[data-intro]"))return again();if(!e.target.closest("header a[href='#top']"))return;const n=performance.now();taps=taps.filter(q=>n-q<1100).concat(n);if(taps.length>2){taps=[];again()}});
if(!root.classList.contains("cpi")){box.remove();return}
/*REEL*/
const F=/*FILMS*/{};
const film=box.querySelector(".film"),v=box.querySelector("video"),skip=document.getElementById("cpiSkip"),snd=document.getElementById("cpiSound"),bar=box.querySelector(".ld");
let lang=navigator.language;try{lang=JSON.parse(localStorage.getItem("cp-concept-1")).lang||lang}catch{}
const pt=/^pt/i.test(lang);skip.textContent=pt?"Pular abertura":"Skip intro";const sl=snd.querySelector("span");const label=()=>{sl.textContent=pt?"Som":"Sound";snd.setAttribute("aria-label",pt?(v.muted?"Ligar o som":"Desligar o som"):(v.muted?"Turn sound on":"Turn sound off"));snd.setAttribute("aria-pressed",String(!v.muted))};label();
// the film is composed twice: once for wide screens, once for upright ones
const k=window.cpFilm?cpFilm.k:innerWidth>=innerHeight?"wide":"tall",f=F[k];
v.width=f.w;v.height=f.h;v.poster=f.poster;
// film time, in seconds: the surroundings dissolve (M), the pizza glides onto the site's own pizza (G), the film fades (E)
const M0=5.5,M1=6.25,G1=6.72,ARRIVE=5.74,E0=6.68,END=7.02;
const clamp=x=>Math.min(1,Math.max(0,x)),ease=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*t*(t*(6*t-15)+10)};
let clock=0,last=0,raf=0,state="wait",ended=false,shown=false,stall=0,dead=false,whole="",watch=0,ready=false,pic=v,cine=null,own=false,tried=false,was=-1;
const others=()=>[...document.body.children].filter(e=>e!==box&&!/^(SCRIPT|STYLE|DIALOG)$/.test(e.tagName));
let held=[];const hold=()=>{for(const e of others())if(!e.inert){e.inert=true;held.push(e)}};
window.cpiAt=()=>({t:clock,by:cine?"page":"video",film:q.u});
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
 pic.style.transform=`translate(${q.x}px,${q.y}px) scale(${q.s})`;
 if(m>0){const i=`radial-gradient(circle ${q.rad.toFixed(1)}px at ${q.px.toFixed(1)}px ${q.py.toFixed(1)}px,#000 ${(52+(111/p.fm-52)*m).toFixed(1)}%,#0000 100%)`;film.style.webkitMaskImage=i;film.style.maskImage=i;film.style.background="none"}else{film.style.webkitMaskImage=film.style.maskImage=film.style.background=""}
 // only one pizza is ever on screen: the site's own appears once the film's is exactly on top of it
 const cv=document.getElementById("cv");if(cv)cv.style.opacity=p.near?ease(G1-.14,E0,t):1;
 film.style.opacity=1-(p.near?ease(E0,END-.02,t):ease(5.7,6.6,t))}
const showPizza=()=>{const cv=document.getElementById("cv");if(cv)cv.style.opacity=""};
function arrive(){if(shown)return;shown=true;root.classList.add("cpi-in");box.querySelector(".ctl").style.opacity=0;box.style.pointerEvents="none"}
function release(){for(const e of held)e.inert=false;held=[]}
function done(){if(dead)return;dead=true;cancelAnimationFrame(raf);clearInterval(pace);clearTimeout(watch);R&&R.close();window.cpFilm&&cpFilm.a&&cpFilm.a.abort();const had=box.contains(document.activeElement);release();showPizza();v.pause();
 v.removeAttribute("poster");v.removeAttribute("src");v.load();if(whole)URL.revokeObjectURL(whole);box.remove();root.classList.remove("cpi");
 window.cpi=false;if(window.cpHero)cpHero.go();setTimeout(()=>root.classList.remove("cpi-in"),1300);
 removeEventListener("keydown",key,true);removeEventListener("wheel",wheel);removeEventListener("touchstart",ts);removeEventListener("touchmove",tm);removeEventListener("resize",rs);if(had){const a=document.querySelector("header a");a&&a.focus({preventScroll:true})}}
function leave(){if(state=="leave"||dead)return;state="leave";cancelAnimationFrame(raf);showPizza();arrive();release();film.style.transition="opacity .38s ease";film.style.opacity=0;fadeSound();setTimeout(done,400)}
function fadeSound(){const a=v.volume,t0=performance.now(),q=()=>{const u=clamp((performance.now()-t0)/350);try{v.volume=a*(1-u)}catch{}if(u<1&&!dead)requestAnimationFrame(q)};q()}
function tick(now){if(dead||state=="leave")return;const dt=Math.min(.1,(now-last)/1000);last=now;
 if(ended||!cine&&v.ended){ended=true;clock+=dt}
 else if(cine){const s=cine.draw(clock+dt),c=v.currentTime-clock;/* the picture follows the sound, if that is on */
  if(s<0){stall+=dt;if(stall>4||cine.bad)return leave()}else{stall=0;clock+=Math.max(dt*.5,dt+(!v.paused&&v.readyState>2&&Math.abs(c)<.4?c*.12:0));ended=s>0}}
 else{const c=v.currentTime;if(c>clock+.25||c<clock-.25)clock=c;else clock+=dt+(c-clock)*.12;
  // a film that has stopped moving is not worth waiting for
  stall=!v.paused&&c==was?stall+dt:0;was=c;if(stall>(v.readyState<3?4:2))return leave()}
 if(!window.cpiGot&&buffered()>.98)window.cpiGot=true;
 if(clock>=ARRIVE)arrive();layout(clock);if(clock>=END)return done();raf=requestAnimationFrame(tick)}
const begin=()=>{if(state!="wait")return;state="play";clearInterval(pace);clearTimeout(watch);up();bar.hidden=true;snd.hidden=!!cine&&!whole;last=performance.now();raf=requestAnimationFrame(tick)};
v.addEventListener("playing",begin,{once:true});v.addEventListener("ended",()=>{ended=true});
const buffered=()=>{try{return v.buffered.end(v.buffered.length-1)/v.duration||0}catch{return 0}};
const off=()=>dead||state!="wait";
/* ---- getting the film ---- */
let got=0,sec=0,seen=[[0,0]];const type=u=>/mp4$/.test(u)?"video/mp4":"video/webm",size=u=>(/-calm/.test(u)?f.calm:f.size)[/mp4$/.test(u)?0:1];
async function load(q){const r=await q.r;if(!r.ok)throw 0;let b;
 if(r.body&&r.body.getReader){const d=r.body.getReader(),L=[];for(;;){const{done:z,value}=await d.read();if(z)break;L.push(value);R&&R.push(value);got+=value.length;bar.style.setProperty("--p",Math.min(1,got/size(q.u)))}b=new Blob(L,{type:type(q.u)})}
 else b=new Blob([await r.blob()],{type:type(q.u)});got=size(q.u);return b}
let q=window.cpFilm||null;if(!q){const u=(f.src.find(z=>v.canPlayType(z[1]))||f.src[0])[0];q={u,r:fetch(u)};q.r.catch(()=>{})}
// our own player, for the moments a video will not do
const cv2=document.createElement("canvas");cv2.width=f.w;cv2.height=f.h;cv2.setAttribute("aria-hidden","true");
const R=window.VideoDecoder&&window.EncodedVideoChunk&&/mp4$/.test(q.u)?reel(size(q.u),cv2):null;
// fade up from black as soon as the first picture is there, and let it be seen for a beat before it moves
let up;const lit=new Promise(k=>{up=()=>{if(!box.classList.contains("up")){box.classList.add("up");setTimeout(k,350)}}});
{const i=new Image();i.src=f.poster;(i.decode?i.decode():new Promise(k=>i.onload=k)).catch(()=>{}).then(up);setTimeout(up,1500)}
// a dead or hopeless connection should not hold anyone up: judged on the speed of the last few seconds, never while the page is out of sight
let speed=0,go=()=>{};
const pace=setInterval(()=>{if(off()||document.hidden||ready&&!own)return;sec+=.25;if(q.stream&&!q.r){got=buffered()*size(q.u);bar.style.setProperty("--p",got/size(q.u))}bar.hidden=sec<3;if(!got)seen=[];seen.push([sec,got]);const[a,b]=seen[Math.max(0,seen.length-13)],left=size(q.u)-got;speed=(got-b)/(sec-a||1);
 if(left>0&&(sec>=5.5&&sec+(speed>0?left/speed:99)>16||sec>17))return leave();
 // start while the rest is still on its way, if it will all be here in time
 if(q.stream&&!q.r){if(sec>=.5&&v.readyState>2&&speed>0&&left/speed*1.25<5.4)go(1)}else if(sec>=1&&R&&!own&&!ready&&R.enough(speed))draw()},250);
const visible=()=>new Promise(k=>{if(!document.hidden)return k();const f=()=>{if(!document.hidden){document.removeEventListener("visibilitychange",f);k()}};document.addEventListener("visibilitychange",f)});
const fetchAll=async()=>{const b=await load(q);if(dead)return;whole=URL.createObjectURL(b);v.src=whole;ready=window.cpiGot=true;if(cine)snd.hidden=false};
async function start(){
 if(q.stream&&!q.r){v.src=q.u;v.load();const ok=await new Promise(k=>{go=k;v.addEventListener("canplaythrough",()=>k(1),{once:true});v.addEventListener("error",()=>k(0),{once:true})});if(off()||own||tried)return;if(ok){ready=true;return play()}q.r=q.get()}
 try{await fetchAll();if(dead)return}catch(e){if(dead)return;tried=true;v.src=q.u/* last resort: let the browser fetch it its own way */}
 ready=true;play()}
let redo=1;
async function play(){await visible();await lit;if(off()||own)return;clearTimeout(watch);watch=setTimeout(refuse,tried||!R?4500:1600);try{await v.play()}catch(e){if(off()||own)return;
 // a finished film is now and then turned down on the first try: offer it once more before anything else
 if(e.name!="NotAllowedError"&&whole&&redo){redo=0;v.src=whole;return play()}refuse()}}
// the phone will not start a video by itself. Nobody is asked to tap: the page draws the film instead
function refuse(){if(off()||own)return;clearTimeout(watch);if(tried||!R)return leave();v.pause();draw()}
async function draw(){if(off()||own||tried)return;own=true;const nap=()=>new Promise(k=>setTimeout(k,60));let ok=0;
 try{if(!whole&&!q.r){v.removeAttribute("src");v.load();q.r=q.get();got=0;seen=[];fetchAll().then(()=>{if(!own)play()},leave)}
  while(!off()&&!R.bad&&!R.enough(speed))await nap();if(!off()){ok=await R.open();await visible();await lit}}catch{}
 if(off())return R.close();
 if(ok){cine=R;pic=cv2;film.append(cv2);v.style.opacity=0;layout(0);return begin()}
 own=false;tried=true;if(ready)play()}
v.addEventListener("error",()=>{if(!off()&&ready&&!(whole&&redo))refuse()});
start();
// find out now, silently, whether a video may start by itself, so that no time is lost on one that may not
try{const t=document.createElement("video"),no=f=>e=>{if(e.name=="NotAllowedError")f()};t.muted=true;t.playsInline=true;t.play().catch(no(()=>R?refuse():v.play().catch(no(refuse))))}catch{}
const rs=()=>{if(!dead&&state!="leave")layout(clock)};addEventListener("resize",rs);layout(0);
skip.onclick=leave;snd.onclick=()=>{v.muted=!v.muted;v.volume=1;label();
 if(cine&&!v.muted&&v.paused){const sync=()=>{if(Math.abs(v.currentTime-clock)>.15)v.currentTime=clock};const hear=n=>{try{sync()}catch{}v.play().then(sync,()=>{if(n&&whole&&!dead){v.src=whole;hear(0)}else{v.muted=true;label()}})};hear(1)}};
const key=e=>{if(e.key=="Escape"){e.preventDefault();leave()}else if(state!="leave"&&(/^(Arrow|Page|Home|End)/.test(e.key)||e.key==" "&&!box.contains(e.target)))e.preventDefault()};addEventListener("keydown",key,true);
// The page keeps its own scrollbar, so nothing shifts when the film ends; scrolling is caught here instead.
// a deliberate scroll means "take me to the site"
let wy=0,ty=null;const wheel=e=>{if(state!="leave")e.preventDefault();wy+=Math.abs(e.deltaY);if(wy>80)leave()},ts=e=>{ty=e.touches[0].clientY},tm=e=>{if(ty!=null&&Math.abs(e.touches[0].clientY-ty)>90)leave()};
addEventListener("wheel",wheel,{passive:false});addEventListener("touchstart",ts,{passive:true});addEventListener("touchmove",tm,{passive:true});
document.addEventListener("visibilitychange",()=>{if(dead)return;if(document.hidden)v.pause();else{last=performance.now();if(!ended&&state=="play"&&(!cine||!v.muted))v.play().catch(()=>{if(!cine)leave()})}});
})();
