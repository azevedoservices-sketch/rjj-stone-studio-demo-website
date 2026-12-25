"use strict";
// Design preview only: stands in for the server and for features the preview frame refuses.
window.RJJ_PREVIEW=true;
(()=>{
 const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,"src");
 Object.defineProperty(HTMLImageElement.prototype,"src",{...src,set(v){src.set.call(this,window.RJJ_FILES[String(v).replace(/^\//,"")]||v)}});
 for(const name of ["localStorage","sessionStorage"]){
  try{window[name].getItem("x")}catch{
   const m=new Map();
   Object.defineProperty(window,name,{value:{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}});
  }
 }
 const inner=window.parent!==window&&document.documentElement.dataset.preview==="pro";
 let timer=0;
 window.RJJ_NOTE=text=>{
  let n=document.getElementById("previewNote");
  if(!n){n=document.createElement("div");n.id="previewNote";n.setAttribute("role","status");n.style.cssText="position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:9999;background:#f7f2e8;color:#1b201b;padding:13px 20px;font:16px/1.4 Jost,sans-serif;width:max-content;max-width:min(90vw,460px);box-shadow:0 8px 30px #0007"}
  (document.querySelector("dialog[open]")||document.body).append(n);
  n.textContent=text;n.hidden=false;clearTimeout(timer);timer=setTimeout(()=>{n.hidden=true},4200);
 };
 const click=HTMLAnchorElement.prototype.click;
 HTMLAnchorElement.prototype.click=function(){if(this.download)window.RJJ_NOTE("Downloads work on the website, not in this preview.");else click.call(this)};
 const net=window.fetch;
 window.fetch=(url,o)=>{
  if(!String(url).startsWith("/api/"))return net(url,o);
  const slabs=/slabs/.test(url),track=/track/.test(url);
  const answer=slabs?{items:[]}:{error:track?"This is a design preview. Project tracking works on the website.":"This is a design preview. Nothing was sent."};
  return Promise.resolve(new Response(JSON.stringify(answer),{status:slabs?200:503,headers:{"Content-Type":"application/json"}}));
 };
 if(!inner)return;
 // Stone Studio Pro runs inside the preview page. Its address lives here and in the history state.
 let given={};try{given=JSON.parse(window.name)}catch{}
 if(given.parcel)try{sessionStorage.setItem("rjj-studio-transfer",given.parcel)}catch{}
 const here=window.RJJ_LOC=new URL("https://rjj.preview/studio-pro.html");
 here.search=history.state?.at||given.search||"";
 const tell=()=>window.parent.postMessage({rjjStudio:here.search},"*");
 for(const how of ["pushState","replaceState"]){
  const real=history[how].bind(history);
  history[how]=(state,t,url)=>{if(url)here.href=new URL(url,here).href;real({...state,at:here.search},"");tell()};
 }
 addEventListener("popstate",e=>{if(e.state?.at!==undefined)here.search=e.state.at;tell()},true);
 addEventListener("message",e=>{
  if(e.source!==window.parent||!e.data?.rjjOpen)return;
  window.name=e.data.rjjOpen;
  here.search=JSON.parse(window.name).search;
  history.replaceState({d:history.state?.d||0},"");
  location.reload();
 });
})();
