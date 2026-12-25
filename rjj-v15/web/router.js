"use strict";
// Pages. Every address is a real page from the server; this script turns moves between them into
// one continuous motion and keeps Back honest: pages, scroll positions, dialogs and planner steps.
(()=>{
 const root=document.documentElement,body=document.body,preview=!!window.RJJ_PREVIEW;
 const PAGES={
  home:["/","Home","RJJ Marble & Granite | Stone, refined."],
  materials:["/materials","Materials","Materials | RJJ Marble & Granite"],
  projects:["/projects","Projects","Projects | RJJ Marble & Granite"],
  craft:["/craft","Craft","Our craft | RJJ Marble & Granite"],
  visit:["/visit","Visit","Visit | RJJ Marble & Granite"]
 };
 if(preview)PAGES.pro=["/studio-pro.html","Stone Studio","Stone Studio | RJJ Marble & Granite"];
 const still=matchMedia("(prefers-reduced-motion: reduce)");
 const back=$("#pageBack"),backText=$("#pageBackText");
 const named=path=>Object.keys(PAGES).find(k=>PAGES[k][0]===path.replace(/(\/index)?\.html$|\/$/,"")||PAGES[k][0]===path);
 function locate(url){
  const id=decodeURIComponent(url.hash.slice(1)),target=id&&!PAGES[id]&&document.getElementById(id);
  // Old links such as /#studio still open the page that now holds the section.
  const holder=target&&target.closest("[data-page]:not(body)");
  let page=PAGES[id]?id:named(url.pathname)||"home";
  if(holder&&!holder.dataset.page.split(" ").includes(page))page=holder.dataset.page.split(" ")[0];
  return {page,target};
 }
 const address=(page,hash,search="")=>preview?"#"+(hash||page):PAGES[page][0]+search+(hash?"#"+hash:"");
 const write=(how,state,url)=>{try{history[how](state,"",url)}catch{try{history[how](state,"")}catch{}}};
 const patch=extra=>write("replaceState",{...history.state,...extra});

 let page="",depth=0,trail=[],running=null;
 const door=name=>name==="pro"?"studio":name;
 function label(){
  // Without an earlier page in this visit, Back leads home.
  const before=trail[depth-1]||(history.state?.outside?"pro":"home");
  const text=before==="pro"?"Stone Studio":PAGES[before]?.[1]||"Home";
  back.hidden=page==="home";
  backText.textContent="Back to "+text;back.setAttribute("aria-label","Back to "+text);
 }
 function show(next,target,y){
  page=next;body.dataset.page=next;document.title=PAGES[next][2];
  trail[depth]=next;trail.length=depth+1;
  try{sessionStorage.setItem("rjj-trail",JSON.stringify(trail))}catch{}
  for(const a of $$("#nav a"))a.dataset.nav===door(next)?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current");
  label();
  if(target)target.scrollIntoView({block:"start",behavior:"instant"});
  else scrollTo({top:y||0,behavior:"instant"});
  document.dispatchEvent(new CustomEvent("rjj:page",{detail:next}));
 }
 const visible=el=>{if(!el)return false;const r=el.getBoundingClientRect();return r.width>0&&r.bottom>90&&r.top<innerHeight-40};
 // The picture a visitor touches becomes the opening of the page it leads to, and the reverse.
 const picture=(from,to)=>{
  if($("dialog[open]"))return null;
  return $$('[data-door="'+door(to)+'"] .door-media').find(visible)||(visible($('.page-head[data-page="'+from+'"] .head-media'))?$('.page-head[data-page="'+from+'"] .head-media'):null);
 };
 const landing=(from,to)=>{
  const head=$('.page-head[data-page="'+to+'"] .head-media');
  if(visible(head))return head;
  return $$('[data-door="'+door(from)+'"] .door-media').find(visible)||null;
 };
 function move(next,{target=null,y=0,direction="forward"}={}){
  const from=page;
  menuOpen(false);if(!chat.hidden)closeConcierge();
  const settle=()=>{const h=target||$$("main>[data-page~="+next+"] :is(h1,h2)").find(x=>x.offsetWidth);if(h){h.tabIndex=-1;h.focus({preventScroll:true})}};
  if(still.matches||document.hidden||!document.startViewTransition){
   show(next,target,y);
   if(!still.matches&&!document.startViewTransition)$("main").animate([{opacity:0,transform:"translateX("+(direction==="back"?-40:40)+"px)"},{opacity:1,transform:"none"}],{duration:380,easing:"cubic-bezier(.2,.7,.2,1)"});
   settle();return Promise.resolve();
  }
  running?.skipTransition();
  let shared=picture(from,next);
  root.dataset.move=shared?"morph":direction;
  if(shared)shared.style.viewTransitionName="rjj-picture";
  const motion=running=document.startViewTransition(()=>{
   if(shared)shared.style.viewTransitionName="";
   show(next,target,y);
   shared=shared&&!target?landing(from,next):null;
   if(shared)shared.style.viewTransitionName="rjj-picture";
   else if(root.dataset.move==="morph")root.dataset.move=direction;
  });
  motion.ready.catch(()=>{});
  return motion.finished.catch(()=>{}).then(()=>{
   if(shared)shared.style.viewTransitionName="";
   if(running===motion){running=null;delete root.dataset.move;settle()}
  });
 }
 function go(url,{instant=false}={}){
  const {page:next,target}=locate(url),hash=target?target.id:"";
  if(next===page){
   if(url.href!==location.href&&hash)commit(next,hash,url.search);
   (target||body).scrollIntoView({block:"start",behavior:still.matches||instant?"instant":"smooth"});
   menuOpen(false);return;
  }
  commit(next,hash,url.search);
  if(instant)show(next,target);else return move(next,{target});
 }
 function commit(next,hash,search){
  patch({y:scrollY});depth++;
  write(history.state?.layer?"replaceState":"pushState",{n:depth},address(next,hash,search));
 }
 document.addEventListener("click",e=>{
  const a=e.target.closest?.("a[href]");
  if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target||a.hasAttribute("download"))return;
  const url=new URL(a.getAttribute("href"),preview?"https://rjj.preview":location.href);
  if(!/^https?:$/.test(url.protocol)||(!preview&&url.origin!==location.origin)||(preview&&url.host!=="rjj.preview"))return;
  const path=url.pathname;
  if(!named(path))return;
  if(url.hash&&path===location.pathname&&!document.getElementById(url.hash.slice(1)))return;
  e.preventDefault();
  if(preview&&path==="/studio-pro.html")window.RJJstudio?.(url.search);
  go(url);
 });
 function goBack(){
  if(depth>0||history.state?.outside){history.back();return}
  // Opened directly on this page. Home takes its place, so Back never leaves the site by surprise.
  write("replaceState",{n:0},address("home"));move("home",{direction:"back"});
 }
 back.onclick=goBack;
 for(const b of $$("[data-back]"))b.onclick=goBack;

 // Dialogs join the history, so the phone's Back gesture closes them instead of leaving the page.
 let unwinding=false;
 const layers=$$("dialog");
 const opened=new MutationObserver(list=>{
  for(const {target} of list)if(target.open&&history.state?.layer!==target.id)
   write(history.state?.layer?"replaceState":"pushState",{n:depth,y:scrollY,layer:target.id});
 });
 for(const d of layers){
  opened.observe(d,{attributes:true,attributeFilter:["open"]});
  d.addEventListener("close",()=>{if(history.state?.layer===d.id&&!d.open){unwinding=true;history.back()}});
 }
 addEventListener("popstate",e=>{
  const open=$("dialog[open]"),state=e.state||{};
  if(unwinding){unwinding=false;if(open)write("pushState",{n:depth,y:scrollY,layer:open.id});return}
  if(open&&!state.layer){
   if(open===planner&&(plannerPending||step>0)){
    // Back inside the planner returns to the previous question.
    write("pushState",{n:depth,y:scrollY,layer:"planner"});
    if(!plannerPending){saveStep();step--;renderStep()}
    return;
   }
   open.close();
   return;
  }
  const {page:next,target}=locate(new URL(location.href)),was=depth;
  if(!e.state){
   // An address typed or tapped inside the open page, such as an old /#studio link: a step forward.
   depth++;write("replaceState",{n:depth},address(next,target?target.id:"",location.search));
   if(next===page){show(next,target);return}
   move(next,{target});return;
  }
  depth=state.n??(state.layer?depth:0);
  if(state.layer&&!open)patch({layer:undefined});
  const anchored=state.y===undefined?target:null;
  if(next===page){label();if(depth!==was)anchored?anchored.scrollIntoView({behavior:"instant"}):scrollTo({top:state.y||0,behavior:"instant"});return}
  move(next,{target:anchored,y:state.y,direction:depth<was?"back":"forward"});
 });
 // The position is remembered from real scrolling; by pagehide the window may already report another one.
 let saving=0,lastY=scrollY;
 addEventListener("scroll",()=>{lastY=Math.round(scrollY);clearTimeout(saving);saving=setTimeout(()=>{if(!running)patch({y:lastY})},160)},{passive:true});
 addEventListener("pagehide",()=>patch({y:lastY}));

 // First view.
 try{history.scrollRestoration="manual"}catch{}
 {
  const url=new URL(location.href),{page:first,target}=locate(url),state=history.state;
  depth=state?.n||0;
  try{trail=depth?JSON.parse(sessionStorage.getItem("rjj-trail"))||[]:[]}catch{trail=[]}
  let outside=state?.outside;
  if(!state?.n&&!outside&&document.referrer){const r=new URL(document.referrer);outside=r.origin===location.origin&&r.pathname==="/studio-pro.html"}
  write("replaceState",{n:depth,y:state?.y,outside:outside||undefined},address(first,target?target.id:"",url.search));
  show(first,state?.y===undefined?target:null,state?.y);
 }
 addEventListener("pageswap",e=>{for(const k of ["updateCallbackDone","ready","finished"])e.viewTransition?.[k].catch(()=>{})});
 // The kitchen carries across from Stone Studio Pro as one picture.
 addEventListener("pagereveal",e=>{
  // The browser may cancel a transition, for example when the visitor taps twice. That is not an error.
  e.viewTransition?.ready.catch(()=>{});e.viewTransition?.finished.catch(()=>{});
  if(!e.viewTransition||!/studio-pro/.test(window.navigation?.activation?.from?.url||""))return;
  const c=$(".canvas-wrap");if(!visible(c))return;
  c.style.viewTransitionName="rjj-kitchen";e.viewTransition.finished.catch(()=>{}).then(()=>{c.style.viewTransitionName=""});
 });
 addEventListener("pageshow",e=>{if(e.persisted){$(".canvas-wrap").style.viewTransitionName="";if(sessionStorage.getItem("rjj-return"))restoreStudio()}});
 window.RJJgo=(name,instant=true)=>go(new URL(preview?"#"+name:PAGES[name][0],location.href),{instant});
 window.RJJback=goBack;
})();

// Project viewer. Photographs open here; the original post stays one tap away.
(()=>{
 const viewer=$("#viewer"),photo=$("#viewerPhoto"),links=$$("#portfolioTrack .social-project"),still=matchMedia("(prefers-reduced-motion: reduce)");
 let at=0;
 function fill(i,way=0){
  at=(i+links.length)%links.length;
  const a=links[at],im=$("img",a);
  photo.src=im.src;photo.alt=im.alt;
  $("#viewerTitle").textContent=$("strong",a).textContent;
  $("#viewerDate").textContent=$(".social-caption span",a).textContent;
  $("#viewerCount").textContent=(at+1)+" of "+links.length;
  $("#viewerPost").href=a.href;
  if(way&&!still.matches)photo.animate([{opacity:0,transform:"translateX("+way*46+"px)"},{opacity:1,transform:"none"}],{duration:340,easing:"cubic-bezier(.2,.7,.2,1)"});
 }
 function open(i){
  const thumb=$("img",links[i]);
  if(still.matches||!document.startViewTransition){fill(i);showDialog(viewer);return}
  thumb.style.viewTransitionName="rjj-photo";
  const motion=document.startViewTransition(async()=>{
   thumb.style.viewTransitionName="";fill(i);showDialog(viewer);photo.style.viewTransitionName="rjj-photo";
   await photo.decode().catch(()=>{});
  });
  motion.ready.catch(()=>{});motion.finished.catch(()=>{}).then(()=>{photo.style.viewTransitionName=""});
 }
 links.forEach((a,i)=>a.addEventListener("click",e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();open(i)}));
 viewer.addEventListener("close",()=>links[at].focus({preventScroll:true}));
 $("#viewerPrev").onclick=()=>fill(at-1,-1);$("#viewerNext").onclick=()=>fill(at+1,1);
 viewer.addEventListener("keydown",e=>{if(e.key==="ArrowLeft")fill(at-1,-1);if(e.key==="ArrowRight")fill(at+1,1)});
 let x=null;
 photo.addEventListener("pointerdown",e=>{x=e.clientX});
 photo.addEventListener("pointerup",e=>{if(x!==null&&Math.abs(e.clientX-x)>45)e.clientX<x?fill(at+1,1):fill(at-1,-1);x=null});
 $("#viewerPlan").onclick=()=>{viewer.close();openPlanner()};
})();

// Mark today's published hours in the showroom's time zone.
{
 const day=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",weekday:"short"}).format(new Date());
 $('.hours [data-days~="'+day+'"]')?.classList.add("today");
}
