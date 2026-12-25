"use strict";
const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>[...root.querySelectorAll(s)];
const materials=[
{id:"qzite",type:"Quartzite",name:"Taj-style quartzite",sub:"Natural · subtle movement",desc:"Natural stone with layered movement and warm mineral character. A beautiful choice for an understated statement.",facts:["Naturally occurring stone; each slab is unique.","Often selected for premium kitchen surfaces.","Ask about sealing, finish and care for your particular slab."]},
{id:"marble",type:"Marble",name:"Calacatta-style marble",sub:"Natural · expressive veining",desc:"Timeless, expressive veining that creates a sculptural, individual surface.",facts:["Distinct natural veining and character.","Marble can etch or stain; ask about care and maintenance.","Ideal for customers who appreciate natural patina."]},
{id:"granite",type:"Granite",name:"Black granite",sub:"Natural · strong character",desc:"A rich, grounded material with a tactile finish and distinctive natural grain.",facts:["Naturally occurring stone with varied patterns.","A practical option for kitchen and other surfaces.","Confirm the appropriate finish, sealing and care with RJJ."]},
{id:"quartz",type:"Quartz",name:"Ivory engineered quartz",sub:"Engineered · clean consistency",desc:"A refined, consistent appearance with a palette ranging from subtle neutrals to expressive patterns.",facts:["Engineered surface; characteristics vary by brand and product.","Follow the manufacturer's heat and cleaning guidelines.","Ask RJJ about product availability and warranty details."]}
];
const spaces=["Kitchen countertops","Bathroom or vanity","Fireplace","Tile or backsplash","Remnant or small project","Trade or commercial project"];
const faqs=[
["Which material should I choose?","The right surface depends on your style, use, maintenance preferences and budget. Granite and quartzite are natural stones; marble develops character over time; engineered quartz offers a more consistent appearance. RJJ can help compare your options."],
["Do you measure, fabricate and install?","Yes. RJJ handles measurements, fabrication and installation in-house. The team can confirm the exact scope for your specific project."],
["Can I use a remnant for a vanity or small project?","RJJ offers remnant options for bathroom and smaller projects. Ask about current availability, dimensions, fabrication and installation costs."],
["How much will my countertops cost?","Pricing depends on material, dimensions, edges, sink cutouts, access and other project requirements. Use the project planner to organize your details, then request a custom estimate from RJJ."],
["How long does fabrication and installation take?","Lead time varies by project, material availability, measurement and current scheduling. Contact RJJ directly for a realistic project timeline."],
["Can I see my exact stone before installation?","Natural stone varies from slab to slab. Ask the team about reviewing your actual material, layout and finish before approving fabrication."],
["Do you work with contractors and designers?","Yes. Tell us about your specifications, material needs and timing in a trade inquiry."]
];
function notify(msg){const el=$("#toast");el.textContent=msg;el.hidden=false;clearTimeout(notify.timer);notify.timer=setTimeout(()=>el.hidden=true,4000)}
function storageGet(key){try{return localStorage.getItem(key)}catch{return null}}
function storageSet(key,val){try{localStorage.setItem(key,val)}catch{}}
function safeText(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function showDialog(el){if(!chat.hidden)closeConcierge();menuOpen(false);if(!el.open)el.showModal();el.scrollTop=0}
function closeDialog(el){if(el.open)el.close()}
function download(name,blob){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function emailDraft(subject,body){window.location.href="mailto:info@rjjgranite.com?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body)}
const intro=$("#intro"),skip=$("#skipIntro"),menu=$("#menuBtn"),nav=$("#nav"),replay=$("#replayIntro");
const reduceMotion=matchMedia("(prefers-reduced-motion: reduce)");
let introTimer,exitTimer,returnFocus=null;
const backgroundContent=Array.from(document.body.children).filter(node=>node!==intro&&node.tagName!=="SCRIPT");
function endIntro(){
 if(intro.hidden||intro.classList.contains("dismissed"))return;
 clearTimeout(introTimer);
 intro.classList.add("dismissed");
 document.documentElement.classList.remove("showing-intro");
 backgroundContent.forEach(node=>node.inert=false);
 if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
 else if(document.activeElement===skip)skip.blur();
 returnFocus=null;
 intro.inert=true;
 intro.setAttribute("aria-hidden","true");
 try{sessionStorage.setItem("rjj-intro","1")}catch{}
 exitTimer=setTimeout(()=>{intro.hidden=true},reduceMotion.matches?0:670);
}
function playIntro(){
 clearTimeout(introTimer);clearTimeout(exitTimer);
 returnFocus=document.activeElement===replay?replay:null;
 // Restart all animation tracks in one style pass when replayed mid-fade.
 if(!intro.hidden){intro.hidden=true;void intro.offsetWidth}
 intro.hidden=false;intro.inert=false;intro.removeAttribute("aria-hidden");
 intro.classList.remove("dismissed");
 document.documentElement.classList.add("showing-intro");
 backgroundContent.forEach(node=>node.inert=true);
 skip.focus({preventScroll:true});
 introTimer=setTimeout(endIntro,2400);
}
let played=false;try{played=sessionStorage.getItem("rjj-intro")==="1"}catch{}
if(!played&&!reduceMotion.matches&&document.body.dataset.page==="home"&&(!location.hash||location.hash==="#home"))playIntro();
skip.onclick=endIntro;
replay.onclick=()=>{if(reduceMotion.matches){notify("Reduced motion is enabled. The intro is skipped.");return}playIntro()};
reduceMotion.addEventListener("change",()=>{if(reduceMotion.matches)endIntro()});
function menuOpen(open){
 nav.classList.toggle("open",open);
 menu.setAttribute("aria-expanded",String(open));
 menu.setAttribute("aria-label",open?"Close menu":"Open menu");
}
menu.onclick=()=>{if(!chat.hidden)closeConcierge();menuOpen(!nav.classList.contains("open"))};
document.addEventListener("click",e=>{
 if(nav.classList.contains("open")&&!menu.contains(e.target))menuOpen(false);
});
document.addEventListener("focusin",e=>{
 if(nav.classList.contains("open")&&!nav.contains(e.target)&&!menu.contains(e.target))menuOpen(false);
});
matchMedia("(max-width: 820px)").addEventListener("change",()=>menuOpen(false));
document.addEventListener("keydown",e=>{
 if(!intro.hidden&&!intro.inert){
  if(e.key==="Escape")endIntro();
  if(e.key==="Tab"){e.preventDefault();skip.focus({preventScroll:true})}
  return;
 }
 if(e.key!=="Escape"||$("dialog[open]"))return;
 if(nav.classList.contains("open")){menuOpen(false);menu.focus({preventScroll:true})}
 else if(!chat.hidden){closeConcierge();$("#chatBtn").focus({preventScroll:true})}
});
$$("[data-close]").forEach(b=>b.addEventListener("click",()=>closeDialog($("#"+b.dataset.close))));
$$("dialog").forEach(d=>d.addEventListener("click",e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
$("#materialGrid").innerHTML=materials.map(m=>'<button class="material-card" aria-haspopup="dialog" data-material="'+m.id+'"><div class="material-image"><div class="texture '+m.id+'"></div></div><div class="material-title"><strong>'+m.type+'</strong><svg class="rjj-line detail-cue" aria-hidden="true" focusable="false" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="20" r="18" class="detail-fine"/><circle cx="20" cy="20" r="18" class="detail-gold" pathLength="100"/><path class="detail-cross" d="M13 20h14m-7-7v14" stroke-width="1.65"/></svg><div class="material-sub">'+m.sub+'</div></div></button>').join("");
$("#studioSwatches").innerHTML=materials.map(m=>'<button type="button" class="swatch" data-swatch="'+m.id+'" aria-pressed="false"><div class="texture '+m.id+'"></div>'+m.type+'</button>').join("");
$("#faqList").innerHTML=faqs.map(([q,a])=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>').join("");
const canvas=$("#studioCanvas"),ctx=canvas.getContext("2d"),texture=new Image();
const cropMap={qzite:[0,0],marble:[1,0],granite:[0,1],quartz:[1,1]};
const before=$("#beforeToggle"),range=$("#compareRange"),opacity=$("#opacity"),help=$("#maskHelp");
let selected=materials[0],source=null,alternate=null,isSample=true,tracing=false,points=[],polygon=[];
let sourceVersion=0,conceptVersion=0,loading=false,loadingConcept=false,paintFrame=0;
const sampleHelp="Select a different stone to compare it with the original quartzite kitchen.";
const uploadHelp="Select Outline a surface, then tap the corners of your countertop in order.";
function queuePaint(){
 if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;render()});
}
function updateMaskControls(){
 const busy=loading||!source, hasPreview=!!alternate||!!polygon.length;
 $("#maskBtn").textContent=tracing?"Cancel outline":"Outline a surface";
 $("#maskBtn").disabled=busy;
 $("#undoPoint").hidden=$("#finishMask").hidden=!tracing;
 $("#planConcept").disabled=tracing||busy||loadingConcept;
 $("#undoPoint").disabled=busy||!tracing||!points.length;
 $("#finishMask").disabled=busy||!tracing||points.length<3;
 $("#saveConcept").disabled=busy||loadingConcept||tracing||!!(polygon.length&&!texture.naturalWidth);
 before.disabled=busy||tracing||!hasPreview;
 opacity.disabled=before.disabled||before.checked;
 $("#compareControls").hidden=busy||tracing||!alternate;
 $("#comparisonTip").hidden=!isSample||tracing||!!polygon.length||!!alternate;
 $("#beforeToggle").parentElement.hidden=isSample&&!polygon.length;
 $("#maskHelp").hidden=isSample&&!polygon.length&&!tracing;
 canvas.style.cursor=tracing&&!busy?"crosshair":"default";
 $("#canvasStatus").textContent=loading?"LOADING PHOTO":loadingConcept?"LOADING STONE":isSample?"SAMPLE KITCHEN · AI ILLUSTRATION":"YOUR PHOTO · LOCAL ONLY";
}
function loadConcept(){
 const version=++conceptVersion;
 alternate=null;loadingConcept=false;range.value="0";before.checked=false;
 if(isSample&&!polygon.length){
  if(!tracing)help.textContent=sampleHelp;
  if(selected.id!=="qzite"){
   const image=new Image();
   loadingConcept=true;
   image.onload=()=>{
    if(version!==conceptVersion)return;
    alternate=image;loadingConcept=false;
    if(!tracing)help.textContent="Slide to compare this material with the original kitchen.";
    updateMaskControls();queuePaint();
   };
   image.onerror=()=>{
    if(version!==conceptVersion)return;
    setMaterial("qzite");notify("This preview could not load. The original kitchen has been restored.");
   };
   image.src="assets/concept-"+selected.id+".webp";
  }
 }
 updateMaskControls();queuePaint();
}
const finishes=new Map(),finishSelect=$("#finish"),studioLinks=$$(".studio-tab,.studio-pro-link");
function syncStudio(){
 const params=new URLSearchParams({stone:selected.id,finish:finishSelect.value,intensity:opacity.value});
 for(const a of studioLinks)a.href="/studio-pro.html?"+params;
}
finishSelect.addEventListener("change",()=>{finishes.set(selected.id,finishSelect.value);syncStudio()});
for(const a of studioLinks)a.addEventListener("click",e=>{
 if(tracing){e.preventDefault();notify("Finish or cancel your outline before continuing.");return}
 if(loading&&(!isSample||source)){e.preventDefault();notify("Your photo is still loading.");return}
 syncStudio();
 if(!source||isSample&&!polygon.length)return;
 try{
  sessionStorage.setItem("rjj-studio-transfer",JSON.stringify({photo:source.toDataURL("image/jpeg",.94),points:polygon}));
  a.href+="&photo=1";
 }catch{
  if(!confirm("Your browser could not transfer this photo. Open Pro without it?"))e.preventDefault();
 }
});
function setMaterial(id){
 selected=materials.find(m=>m.id===id)||materials[0];
 finishSelect.value=finishes.get(selected.id)||(selected.id==="granite"?"Honed":"Polished");
 syncStudio();
 $("#selectedName").textContent=selected.name;$("#selectedDesc").textContent=selected.desc;
 $$("[data-swatch]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.swatch===selected.id)));
 loadConcept();
 document.dispatchEvent(new CustomEvent("rjj:stone",{detail:selected.id}));
}
function setSource(url,sample,reset=false,incoming=null){
 const version=++sourceVersion,image=new Image();
 loading=true;updateMaskControls();
 const release=()=>{if(url.startsWith("blob:"))URL.revokeObjectURL(url)};
 image.onerror=()=>{
  release();if(version!==sourceVersion)return;
  loading=false;updateMaskControls();notify("Could not open that image. Try a JPG, PNG or WebP.");
 };
 image.onload=()=>{
  release();if(version!==sourceVersion)return;
  const aspect=image.naturalWidth/image.naturalHeight;
  if(!Number.isFinite(aspect)||aspect<.1||aspect>10){
   loading=false;updateMaskControls();notify("Choose a photo with a standard aspect ratio.");return;
  }
  const scale=Math.min(1,1400/Math.max(image.naturalWidth,image.naturalHeight));
  const scaled=document.createElement("canvas");
  scaled.width=Math.max(1,Math.round(image.naturalWidth*scale));
  scaled.height=Math.max(1,Math.round(image.naturalHeight*scale));
  scaled.getContext("2d").drawImage(image,0,0,scaled.width,scaled.height);
  source=scaled;loading=false;isSample=sample;tracing=false;points=[];polygon=[];
  canvas.width=scaled.width;canvas.height=scaled.height;canvas.toggleAttribute("data-sample",sample);
  if(incoming?.points?.length)polygon=incoming.points;
  opacity.value=incoming?.intensity??(sample?"100":"85");$("#opacityOut").value=opacity.value+"%";
  help.textContent=sample?sampleHelp:polygon.length?"Outline restored. Adjust the material, intensity or finish.":uploadHelp;
  if(reset){finishes.clear();setMaterial("qzite")}else loadConcept();syncStudio();
  render();
 };
 image.src=url;
}
function shape(path){
 ctx.beginPath();path.forEach(([x,y],i)=>i?ctx.lineTo(x*canvas.width,y*canvas.height):ctx.moveTo(x*canvas.width,y*canvas.height));ctx.closePath();
}
function render(){
 const split=Number(range.value),show=!tracing&&!before.checked,divider=$("#compareDivider");
 divider.hidden=!show||!alternate||split===0||split===100;
 if(!divider.hidden)divider.style.left=split+"%";
 if(!source)return;
 const w=canvas.width,h=canvas.height;
 ctx.clearRect(0,0,w,h);ctx.drawImage(source,0,0);
 if(show&&alternate){
  const x=w*split/100;
  ctx.save();ctx.beginPath();ctx.rect(x,0,w-x,h);ctx.clip();
  ctx.globalAlpha=Number(opacity.value)/100;ctx.drawImage(alternate,0,0,w,h);ctx.restore();
 }else if(show&&polygon.length>=3&&texture.naturalWidth){
  const [cx,cy]=cropMap[selected.id],tw=texture.naturalWidth/2,th=texture.naturalHeight/2;
  const xs=polygon.map(p=>p[0]*w),ys=polygon.map(p=>p[1]*h);
  const l=Math.min(...xs),t=Math.min(...ys);
  ctx.save();shape(polygon);ctx.clip();ctx.globalAlpha=Number(opacity.value)/100;
  ctx.drawImage(texture,cx*tw,cy*th,tw,th,l,t,Math.max(...xs)-l,Math.max(...ys)-t);ctx.restore();
 }
 if(tracing&&points.length){
  ctx.save();ctx.strokeStyle="#e5b66b";ctx.fillStyle="#e5b66b";ctx.lineWidth=Math.max(1,w/350);ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x*w,y*h):ctx.moveTo(x*w,y*h));ctx.stroke();
  points.forEach(([x,y])=>{ctx.beginPath();ctx.arc(x*w,y*h,Math.max(2,w/190),0,2*Math.PI);ctx.fill()});ctx.restore();
 }
}
texture.onload=()=>{updateMaskControls();queuePaint()};
texture.onerror=()=>notify("Stone textures could not load. Refresh to try again.");
texture.src="assets/textures.webp";
function restoreStudio(){
 const url=new URL(location.href);
 // Coming back from Pro with the Back button, the latest choices win over the address.
 try{const latest=sessionStorage.getItem("rjj-return");sessionStorage.removeItem("rjj-return");if(latest)url.search=latest}catch{}
 const p=url.searchParams,stone=materials.find(m=>m.id===p.get("stone"))||materials[0];
 if([...finishSelect.options].some(o=>o.value===p.get("finish")))finishes.set(stone.id,p.get("finish"));
 const intensity=/^\d{1,3}$/.test(p.get("intensity"))?Math.min(100,Number(p.get("intensity"))):null;
 let photo=null,outline=[];
 if(p.get("photo")==="1"){
  try{
   const raw=sessionStorage.getItem("rjj-studio-transfer");sessionStorage.removeItem("rjj-studio-transfer");
   const x=JSON.parse(raw);
   if(/^data:image\/(jpeg|webp|png);base64,/.test(x?.photo)&&x.photo.length<6e6){
    photo=x.photo;
    if(Array.isArray(x.points)&&x.points.length>=3&&x.points.length<=40&&x.points.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(i=>Number.isFinite(i)&&i>=0&&i<=1)))outline=x.points;
   }
  }catch{}
  if(!photo)notify("Your photo could not be restored. Upload it again to continue.");
  p.delete("photo");history.replaceState(history.state,"",url);
 }
 isSample=!photo;
 setMaterial(stone.id);setSource(photo||"assets/hero.webp",!photo,false,{points:outline,intensity});
}
restoreStudio();
$$("[data-swatch]").forEach(b=>b.addEventListener("click",()=>setMaterial(b.dataset.swatch)));
$$("[data-material]").forEach(b=>b.addEventListener("click",()=>{const m=materials.find(x=>x.id===b.dataset.material);$("#detailContent").innerHTML='<div class="material-detail"><div class="sample-stage"><div class="texture '+m.id+'"></div></div><div><div class="eyebrow ink">'+m.sub+'</div><h2>'+m.type+'</h2><p>'+m.desc+'</p><ul>'+m.facts.map(x=>'<li>'+x+'</li>').join("")+'</ul><button class="btn black full" id="tryMaterial">Try in Stone Studio</button><button class="btn outline-dark full" id="quoteMaterial">Plan with this material</button></div></div>';showDialog($("#detailDialog"));window.RJJsample?.mount($(".sample-stage"),m,finishes.get(m.id)||(m.id==="granite"?"Honed":"Polished"),value=>{finishes.set(m.id,value);if(selected.id===m.id){finishSelect.value=value;syncStudio()}});$("#tryMaterial").onclick=()=>{setMaterial(m.id);closeDialog($("#detailDialog"));$("#studio").scrollIntoView({behavior:reduceMotion.matches?"instant":"smooth"})};$("#quoteMaterial").onclick=()=>{setMaterial(m.id);closeDialog($("#detailDialog"));openPlanner({material:m.type,finish:finishSelect.value})}}));
$("#photoInput").addEventListener("change",e=>{
 const f=e.target.files?.[0];e.target.value="";if(!f)return;
 if(!/^image\/(jpeg|png|webp)$/i.test(f.type))return notify("Choose a JPG, PNG or WebP photo.");
 if(f.size>20*1024*1024)return notify("Choose a photo no larger than 20 MB.");
 setSource(URL.createObjectURL(f),false);
});
$("#resetCanvas").onclick=()=>{
 const url=new URL(location.href);for(const name of ["stone","finish","intensity","photo"])url.searchParams.delete(name);
 history.replaceState(history.state,"",url);setSource("assets/hero.webp",true,true);
};
$("#maskBtn").onclick=()=>{
 tracing=!tracing;points=[];
 help.textContent=tracing?"Tap at least three corners in order. Use Undo point to correct a corner.":"Outline cancelled. Your previous preview is preserved.";
 updateMaskControls();queuePaint();
};
canvas.addEventListener("click",e=>{
 if(!tracing||loading)return;
 if(points.length>=40){help.textContent="Apply the outline or undo a point. The limit is 40 corners.";return}
 const r=canvas.getBoundingClientRect(),last=points.at(-1);
 if(!r.width||!r.height||last&&Math.hypot(e.clientX-r.left-last[0]*r.width,e.clientY-r.top-last[1]*r.height)<2)return;
 points.push([(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]);updateMaskControls();queuePaint();
});
$("#undoPoint").onclick=()=>{points.pop();updateMaskControls();queuePaint()};
$("#finishMask").onclick=()=>{
 const area=points.reduce((sum,[x,y],i)=>{const [nx,ny]=points[(i+1)%points.length];return sum+x*ny-y*nx},0);
 if(Math.abs(area)<.00001){help.textContent="Outline a wider area, following the corners in order.";return}
 polygon=points.slice();points=[];tracing=false;loadConcept();
 help.textContent="Material applied. Adjust the intensity, compare the original or save your preview.";
};
opacity.addEventListener("input",()=>{$("#opacityOut").value=opacity.value+"%";syncStudio();queuePaint()});
before.addEventListener("change",()=>{updateMaskControls();queuePaint()});
range.addEventListener("input",()=>{if(before.checked){before.checked=false;updateMaskControls()}queuePaint()});
$("#saveConcept").onclick=()=>{
 if(tracing||loading||!source||loadingConcept)return;
 render();
 canvas.toBlob(blob=>{
  if(!blob)return notify("Could not save this preview. Please try a smaller photo.");
  download("RJJ-stone-concept.png",blob);notify("Concept image prepared.");
 },"image/png");
};
const planner=$("#planner");const plannerForm=$("#plannerForm");
const newPlannerDraft=()=>({space:"Kitchen countertops",material:"Not sure yet",finish:"Not sure yet",area:"",zip:"",timeline:"Exploring options",edge:"Not sure yet",sink:"Not sure yet",backsplash:"Not sure yet",notes:"",name:"",email:"",phone:""});
let step=0,draft=newPlannerDraft(),plannerArea=null;
let plannerPending=null,plannerReceipt=null,briefPreview=null;
const plannerLimits={zip:120,name:100,email:160,phone:50,notes:1600};
const stepNames=["Project type","Stone preferences","Dimensions and timing","Your contact details","Review project brief"];
try{
 const saved=JSON.parse(storageGet("rjj-planner")||"null");
 if(saved&&typeof saved==="object"){
  for(const k of Object.keys(draft)){
   if(!["name","phone","email"].includes(k)&&typeof saved[k]==="string")draft[k]=saved[k].slice(0,plannerLimits[k]||100);
  }
  if(!spaces.includes(draft.space))draft.space=spaces[0];
  if(!["Quartzite","Marble","Granite","Quartz","Not sure yet"].includes(draft.material))draft.material="Not sure yet";
 }
}catch{}
function makeChoice(name,values){return '<div class="choices">'+values.map(v=>'<label class="choice"><input type="radio" name="'+name+'" value="'+safeText(v)+'" '+(draft[name]===v?'checked':'')+' required>'+safeText(v)+'</label>').join("")+'</div>'}
function makeField(name,label,type="text",placeholder="",required=false){return '<label class="label">'+label+'<input name="'+name+'" type="'+type+'" value="'+safeText(draft[name])+'" placeholder="'+safeText(placeholder)+'"'+(required?' required':'')+(plannerLimits[name]?' maxlength="'+plannerLimits[name]+'"':'')+(type==="number"?' min="1" max="10000" step="1"':'')+'></label>'}
function makeSelect(name,label,options){return '<label class="label">'+label+'<select name="'+name+'">'+options.map(v=>'<option '+(draft[name]===v?'selected':'')+'>'+safeText(v)+'</option>').join("")+'</select></label>'}
function saveStep(){
 for(const [key,value] of new FormData(plannerForm))if(Object.hasOwn(draft,key))draft[key]=value.trim();
 const {name,email,phone,...project}=draft;
 storageSet("rjj-planner",JSON.stringify(project));
}
function checkContactFields(form){
 for(const input of form.querySelectorAll("input[name]")){
  if(!["text","tel","email"].includes(input.type))continue;
  input.value=input.value.trim();
  let error="";
  if(input.name==="email"&&input.value&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value))error="Enter a complete email address.";
  if(input.name==="phone"&&input.value&&input.value.replace(/\D/g,"").length<7)error="Enter a phone number or leave this field blank.";
  input.setCustomValidity(error);
 }
 return form.reportValidity();
}
for(const form of [plannerForm,$("#visitForm")]){
 form.addEventListener("input",e=>{if(e.target.matches("input[type=text],input[type=email],input[type=tel]"))e.target.setCustomValidity("")});
}
function brief(){return "RJJ PROJECT BRIEF\n\nProject: "+draft.space+"\nMaterial: "+draft.material+"\nFinish: "+draft.finish+"\nEstimated area: "+(draft.area?draft.area+" sq ft":"Not sure yet")+"\nEdge: "+draft.edge+"\nSink: "+draft.sink+"\nBacksplash: "+draft.backsplash+"\nLocation / ZIP: "+(draft.zip||"Not specified")+"\nTimeline: "+draft.timeline+"\nNotes: "+(draft.notes||"None")+"\n\nName: "+draft.name+"\nEmail: "+draft.email+"\nPhone: "+(draft.phone||"Not supplied")+"\n\nPlease contact me to discuss material availability, measurements, and a custom estimate. This is a preliminary request, not a confirmed quote."}
function renderStep(){$("#plannerSubtitle").textContent=["Tell us what kind of project you are working on.","Select a material and finish. It's fine to still be exploring.","Provide approximate details to help the team understand your project.","Add your contact details to the project brief.","Check everything before preparing your request."][step];$("#stepLabel").textContent="Step "+(step+1)+" of 5 · "+stepNames[step];$("#planProgress").style.width=((step+1)/5*100)+"%";$("#planBack").hidden=step===0;$("#planNext").textContent=step===4?"Email instead":"Continue";$("#planNext").classList.toggle("email-alternate",step===4);let html="";
if(step===0)html=makeChoice("space",spaces);
if(step===1)html=makeChoice("material",["Quartzite","Marble","Granite","Quartz","Not sure yet"])+'<div style="margin-top:14px">'+makeSelect("finish","Preferred finish",["Polished","Honed","Leathered","Not sure yet"])+'</div>';
if(step===2)html='<div class="form-grid">'+makeField("area","Approximate square feet (optional)","number","e.g. 35")+makeField("zip","Project ZIP or town (required)","text","e.g. Norwood",true)+makeSelect("timeline","When are you planning to start?",["Exploring options","As soon as possible","Within 1 month","1–3 months","3+ months"])+makeSelect("edge","Edge profile",["Not sure yet","Eased / straight","Beveled","Bullnose","Mitered / waterfall"])+makeSelect("sink","Sink cutout",["Not sure yet","Undermount","Drop-in","No sink"])+makeSelect("backsplash","Backsplash",["Not sure yet","None","Short stone backsplash","Full-height stone"])+'<label class="label wide">Project notes<textarea name="notes" maxlength="1600" placeholder="Layout, sink, edge, access or design details">'+safeText(draft.notes)+'</textarea></label></div>';
if(step===3)html='<div class="form-grid">'+makeField("name","Full name","text","Your name",true)+makeField("email","Email","email","you@example.com",true)+makeField("phone","Phone (optional)","tel","(555) 555-5555")+'</div><p>Your contact details stay on this device until you explicitly submit the request or send your email.</p>';
if(step===4)html='<div class="summary-box">'+[["Project",draft.space],["Material",draft.material],["Finish",draft.finish],["Area",draft.area?draft.area+" sq ft":"Not sure yet"],["Edge",draft.edge],["Sink",draft.sink],["Backsplash",draft.backsplash],["Location",draft.zip],["Timeline",draft.timeline],["Notes",draft.notes||"None"],["Name",draft.name],["Email",draft.email],["Phone",draft.phone||"Not supplied"]].map(([k,v])=>'<div><span>'+k+'</span><span>'+safeText(v)+'</span></div>').join("")+'</div><div class="summary-buttons"><button type="button" class="btn outline-dark" id="downloadBrief">Download brief PDF</button><button type="button" class="btn outline-dark" id="newBrief">Start over</button></div><label class="check-toggle"><input type="checkbox" id="storeConsent"><span> I agree to save these details in RJJ’s private request workspace.</span></label><button type="button" class="btn gold full" id="storeBrief">Submit project request</button><p id="storeBriefStatus" role="status"></p><p>RJJ will need to review your specifications and availability before providing a quote.</p>';
$("#plannerFields").innerHTML=html;
 if(step===2)attachProjectArea();
 if(step===4){
  $("#downloadBrief").onclick=async e=>{
   const button=e.currentTarget;button.disabled=true;
   const matching=briefPreview&&draft.material===briefPreview.material&&draft.space===briefPreview.space&&draft.finish===briefPreview.finish;
   try{await window.RJJpdf({title:"Project brief",text:brief(),canvas:matching?briefPreview.canvas:null,filename:"RJJ-project-brief.pdf"})}
   catch{$("#storeBriefStatus").textContent="Could not prepare the PDF. Retry or use the email option."}
   finally{button.disabled=false}
  };
  $("#storeBrief").onclick=storePlannerBrief;
  $("#storeConsent").onchange=()=>{$("#storeBriefStatus").textContent=""};
  $("#newBrief").onclick=()=>{
   draft=newPlannerDraft();plannerArea=null;plannerReceipt=null;briefPreview=null;storageSet("rjj-planner","{}");
   step=0;renderStep();
  };
  updatePlannerReceipt();
 }
 planner.scrollTop=0;
 if(planner.open){
  $("#stepLabel").tabIndex=-1;
  $("#stepLabel").focus({preventScroll:true});
 }
}
function attachProjectArea(){
 let calc=document.createElement("details");calc.className="area-helper";calc.innerHTML='<summary>Need help estimating square footage?</summary><div class="form-grid"><label class="label">Length (inches)<input id="runLength" type="number" min="0.01" step="any" placeholder="96"></label><label class="label">Depth (inches)<input id="runDepth" type="number" min="0.01" step="any" placeholder="25"></label></div><button type="button" class="btn outline-dark" id="addArea">Add this surface</button><p id="areaFeedback" role="status">Add each rectangular run. Do not double-count overlapping corners. Final measurements must be verified by RJJ.</p>';$("#plannerFields").append(calc);
 const inp=$('input[name="area"]',plannerForm),length=$("#runLength"),depth=$("#runDepth"),feedback=$("#areaFeedback");
 const help=feedback.textContent;
 inp.oninput=()=>{plannerArea=null;feedback.textContent=help};
 function addSurface(){
  const l=Number(length.value),d=Number(depth.value);
  if(!Number.isFinite(l)||!Number.isFinite(d)||l<.01||d<.01){
   feedback.textContent="Enter a positive length and depth in inches.";
   (!l||l<.01?length:depth).focus();
   return false;
  }
  if(!inp.reportValidity())return false;
  const area=(plannerArea??Number(inp.value||0))+l*d/144;
  if(!Number.isFinite(area)||area>10000){feedback.textContent="Check the dimensions. Total area must be 10,000 sq ft or less.";return false}
  // Keep full precision across runs. Only the final estimate is rounded for the brief.
  plannerArea=area;
  inp.value=String(Math.max(1,Math.round(area)));
  feedback.textContent="Estimated total of "+Number(area.toFixed(2))+" sq ft. The brief shows "+inp.value+" sq ft, rounded for planning.";
  length.value=depth.value="";
  return true;
 }
 $("#addArea").onclick=addSurface;
 for(const input of [length,depth])input.onkeydown=e=>{
  if(e.key==="Enter"){e.preventDefault();if(addSurface())length.focus()}
 };
 calc.ontoggle=()=>{length.disabled=depth.disabled=!calc.open};
}
function updatePlannerReceipt(message=""){
 const btn=$("#storeBrief");if(!btn)return;
 const receipt=plannerReceipt?.details===brief()?plannerReceipt:null;
 const busy=!!plannerPending,consent=$("#storeConsent"),st=$("#storeBriefStatus");
 btn.disabled=consent.disabled=!!receipt||busy;
 $("#newBrief").disabled=$("#planBack").disabled=$("#planNext").disabled=busy;
 btn.textContent=receipt?"Request saved":busy?"Saving request…":"Submit project request";
 st.textContent=message;
 if(receipt){
  consent.checked=true;
  st.textContent="Request received. Save your private tracking code "+receipt.tracking+". ";
  const a=document.createElement("a");a.href="/studio-pro.html?view=tracking&code="+encodeURIComponent(receipt.tracking);
  a.textContent="Track project";a.className="text-link";st.append(a);
 }
}
async function storePlannerBrief(){
 const details=brief();
 if(plannerPending||plannerReceipt?.details===details)return;
 if(!$("#storeConsent").checked){$("#storeBriefStatus").textContent="Please confirm consent to save your request.";return}
 plannerPending=details;
 updatePlannerReceipt();
 let message="";
 try{
  const r=await fetch("/api/rjj/request",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:draft.space==="Trade or commercial project"?"Trade":"Quote",name:draft.name,email:draft.email,phone:draft.phone,details,consent:true}),signal:AbortSignal.timeout?.(25000)});
  const j=await r.json().catch(()=>null);
  if(!r.ok||!j?.ok||!j?.tracking)message=j?.error||"The save could not be confirmed. Please check with RJJ before trying again.";
  else plannerReceipt={details,tracking:j.tracking};
 }catch{message="The save could not be confirmed. Please check with RJJ before trying again."}
 finally{
  plannerPending=null;
  if(step===4)updatePlannerReceipt(message);
 }
}
function openPlanner(pref={}){
 if($("#concierge").hidden===false)closeConcierge();
 if(plannerPending){showDialog(planner);return}
 draft={...draft,...pref};step=0;renderStep();showDialog(planner);
}
planner.addEventListener("close",()=>{if(step<4&&!planner.open)saveStep()});
// A stone picked on the hero island pre-fills the planner once. Later planner edits win.
function heroChoice(){const m=materials.find(x=>x.id===window.RJJpicked);window.RJJpicked=null;return m?{material:m.type}:{}}
$$("[data-planner]").forEach(b=>b.addEventListener("click",()=>openPlanner(heroChoice())));$$("[data-space]").forEach(b=>b.addEventListener("click",()=>openPlanner({space:b.dataset.space})));
$("#planConcept").onclick=()=>{
 const pref={space:isSample?"Kitchen countertops":draft.space,material:selected.type,finish:finishSelect.value};
 if(pref.space!==draft.space)pref.notes=draft.notes.replace(/^RJJ reference: [^\n]*(\n|$)/,"");
 briefPreview=null;
 if(!before.checked&&Number(opacity.value)>0&&(isSample&&(!alternate||range.value==="0")||polygon.length)){
  render();const copy=document.createElement("canvas");copy.width=canvas.width;copy.height=canvas.height;
  copy.getContext("2d").drawImage(canvas,0,0);
  briefPreview={...pref,canvas:copy};
 }
 openPlanner(pref);
};
plannerForm.addEventListener("submit",e=>{
 e.preventDefault();
 if(plannerPending||!checkContactFields(plannerForm))return;
 if(step===2&&$(".area-helper").open&&($("#runLength").value||$("#runDepth").value)){
  $("#areaFeedback").textContent="Add this surface or clear both dimensions before continuing.";
  $("#addArea").focus();return;
 }
 saveStep();
 if(step<4){step++;renderStep()}
 else{
  emailDraft("RJJ estimate request – "+draft.space,brief());
  if(!plannerReceipt||plannerReceipt.details!==brief())$("#storeBriefStatus").textContent="Review and send the draft in your email app. If it did not open, download the brief or submit it here.";
 }
});
$("#planBack").onclick=()=>{if(!plannerPending&&step>0){saveStep();step--;renderStep()}};
function setVisitMin(){
 const date=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
 const part=k=>date.find(x=>x.type===k).value;
 $("#visitDate").min=[part("year"),part("month"),part("day")].join("-");
}
$("#visitBtn").onclick=()=>{setVisitMin();showDialog($("#visitDialog"));$("#visitDialog").scrollTop=0};
const visitForm=$("#visitForm"),visitDate=$("#visitDate"),visitTime=visitForm.elements.time,visitStatus=$("#visitStatus");
function checkDay(){
 const day=visitDate.valueAsDate?.getUTCDay();
 visitDate.setCustomValidity(day===0?"Choose a Monday through Saturday.":"");
 visitTime.options[1].disabled=day===6;
 if(day===6)visitTime.selectedIndex=0;
}
visitDate.addEventListener("input",checkDay);
visitDate.addEventListener("change",checkDay);
visitForm.addEventListener("submit",async e=>{
 e.preventDefault();setVisitMin();checkDay();
 const btn=$("button[type=submit]",visitForm);
 if(btn.disabled||!checkContactFields(visitForm))return;
 const f=Object.fromEntries(new FormData(visitForm));
 btn.disabled=true;visitStatus.textContent="Sending your request…";
 try{
  const res=await fetch("/api/rjj/request",{method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({kind:"Showroom",name:f.name,email:f.email,phone:"",consent:f.consent==="on",details:"Preferred date: "+f.date+"\nPreferred time: "+f.time}),signal:AbortSignal.timeout?.(25000)});
  const data=await res.json();
  if(!res.ok||!data?.ok||!data.id){visitStatus.textContent=data?.error||"Please call RJJ to confirm your request.";return}
  visitForm.hidden=true;visitForm.reset();checkDay();
  visitStatus.textContent="Request received for "+f.date+" ("+f.time.toLowerCase()+"). RJJ will confirm availability. Reference "+data.id+".";
  const again=document.createElement("button");again.className="text-link";again.textContent="Request another visit";
  again.onclick=()=>{visitStatus.replaceChildren();visitForm.hidden=false;visitForm.elements.name.focus()};
  visitStatus.append(document.createElement("br"),again);
 }catch{visitStatus.textContent="We could not confirm receipt. Please call (781) 769-0504 before trying again."}
 finally{btn.disabled=false}
});
const chat=$("#concierge");function closeConcierge(){chat.hidden=true;$("#chatBtn").setAttribute("aria-expanded","false")}
$("#chatBtn").onclick=()=>{chat.hidden=!chat.hidden;$("#chatBtn").setAttribute("aria-expanded",String(!chat.hidden));if(!chat.hidden)$("#chatInput").focus({preventScroll:true})};$("#closeChat").onclick=()=>{closeConcierge();$("#chatBtn").focus({preventScroll:true})};
document.addEventListener("pointerdown",e=>{if(!chat.hidden&&!chat.contains(e.target)&&!$("#chatBtn").contains(e.target))closeConcierge()},{passive:true});
// Scripted guidance. It answers up to three topics per question and never invents prices,
// service areas or schedules. Each topic: [pattern, English, Portuguese, Spanish].
const guidance=[
 [/\b(serve|service area|deliver|travel|boston|massachusetts|come to|my (town|city|area)|atendem|atende|regiao|cidade|atienden|zona|ciudad)\b/,
  "RJJ is based in Norwood, MA. Call (781) 769-0504 to confirm they cover your town.",
  "A RJJ fica em Norwood, MA. Ligue para (781) 769-0504 para confirmar se atendem a sua cidade.",
  "RJJ está en Norwood, MA. Llame al (781) 769-0504 para confirmar si atienden su ciudad."],
 [/\b(quotes?|costs?|prices?|pricing|budget|estimates?|how much|quanto|precos?|orcamento|custa|custo|cuanto|precios?|presupuesto|cuesta)\b/,
  "Price depends on the stone, size, edges, cutouts and installation, so RJJ confirms every quote. Choose Start a project to send your details.",
  "O preço depende da pedra, medidas, bordas, recortes e instalação, por isso a RJJ confirma cada orçamento. Clique em Start a project para enviar os detalhes.",
  "El precio depende de la piedra, medidas, bordes, cortes e instalación, por eso RJJ confirma cada presupuesto. Pulse Start a project para enviar los detalles."],
 [/\b(how long|lead time|timeline|when can|how soon|schedul\w*|prazo|quanto tempo|demora|cuanto tiempo|plazo|tarda)\b/,
  "Timing depends on the project and stone availability. RJJ can give you the current schedule at (781) 769-0504.",
  "O prazo depende do projeto e da disponibilidade da pedra. A RJJ informa a agenda atual pelo (781) 769-0504.",
  "El plazo depende del proyecto y de la disponibilidad de la piedra. RJJ le informa la agenda actual en el (781) 769-0504."],
 [/\b(address|where|showroom|hours|open|location|visit|appointment|booking|book|endereco|onde|horario|aberto|visitar|visita|direccion|donde|abierto|cita)\b/,
  "The showroom is at 275 Lenox Street, Norwood, MA 02062. Published hours are Monday–Friday 8 AM–4 PM and Saturday 9 AM–1 PM. Use Request a visit to request a time.",
  "O showroom fica na 275 Lenox Street, Norwood, MA 02062. Horário publicado: segunda a sexta, 8h às 16h, e sábado, 9h às 13h. Use Request a visit para pedir um horário.",
  "El showroom está en 275 Lenox Street, Norwood, MA 02062. Horario publicado: lunes a viernes, 8:00 a 16:00, y sábado, 9:00 a 13:00. Use Request a visit para pedir una hora."],
 [/\b(seal\w*|clean\w*|stain\w*|heat|care|etch\w*|maintenance|limpar|limpeza|mancha\w*|calor|cuidados?|manutencao|limpiar|limpieza|mantenimiento|sellar)\b/,
  "Marble can etch, natural stones may need sealing, and quartz has its own heat and cleaning limits. Ask RJJ about care for your exact product.",
  "O mármore pode manchar com ácidos, pedras naturais podem precisar de selante e o quartzo tem limites próprios de calor e limpeza. Pergunte à RJJ sobre o seu produto.",
  "El mármol puede marcarse con ácidos, las piedras naturales pueden necesitar sellado y el cuarzo tiene sus propios límites de calor y limpieza. Consulte a RJJ sobre su producto."],
 [/\b(waterfall|miter\w*|bullnose|bevel\w*|edges?|bordas?|bordes?)\b/,
  "Eased edges look clean and simple; mitered edges are often used for a waterfall look. You can save an edge preference in Stone Studio Pro.",
  "Bordas retas são simples e limpas; bordas em meia-esquadria são comuns no estilo cascata. Você pode salvar sua preferência no Stone Studio Pro.",
  "Los bordes rectos son simples y limpios; los bordes a inglete son comunes en el estilo cascada. Puede guardar su preferencia en Stone Studio Pro."],
 [/\b(contractors?|trade|builders?|designers?|commercial|empreiteiros?|construtor\w*|contratistas?|constructor\w*)\b/,
  "Contractors and designers can use the trade inquiry form to share specifications, quantities and deadlines.",
  "Construtores e designers podem usar o trade inquiry form para enviar especificações, quantidades e prazos.",
  "Contratistas y diseñadores pueden usar el trade inquiry form para enviar especificaciones, cantidades y plazos."],
 [/\b(track\w*|status|progress|acompanhar|andamento|seguimiento|estado de)\b/,
  "Open Track project in Stone Studio Pro and enter your private tracking code.",
  "Abra Track project no Stone Studio Pro e digite seu código privado.",
  "Abra Track project en Stone Studio Pro e ingrese su código privado."],
 [/\b(remnants?|vanity|bathrooms?|fireplaces?|small project|banheiro|lareira|retalhos?|bano|chimenea|retazos?)\b/,
  "RJJ works on bathrooms, fireplaces and smaller projects, and offers remnants. Ask which pieces and sizes are available now.",
  "A RJJ faz banheiros, lareiras e projetos menores, e oferece retalhos. Pergunte quais peças e tamanhos estão disponíveis.",
  "RJJ hace baños, chimeneas y proyectos pequeños, y ofrece retazos. Pregunte qué piezas y tamaños hay disponibles."],
 [/\b(install\w*|measur\w*|fabricat\w*|instala\w*|medir|medicao|medidas|fabrica\w*)\b/,
  "RJJ handles measuring, fabrication and installation in-house.",
  "A RJJ faz a medição, a fabricação e a instalação com equipe própria.",
  "RJJ realiza la medición, la fabricación y la instalación con su propio equipo."]
];
const stoneGuide=[/\b(granite|quartz|quartzite|marble|stones?|materials?|granito|quartzo|quartzito|marmore|pedras?|cuarzo|cuarcita|marmol|piedras?)\b/,
 "Granite and quartzite are natural and vary from slab to slab. Marble has expressive veining but needs more care. Quartz is engineered and looks more consistent. You can compare them in Stone Studio.",
 "Granito e quartzito são naturais e variam de chapa para chapa. O mármore tem veios marcantes, mas exige mais cuidado. O quartzo é fabricado e mais uniforme. Compare no Stone Studio.",
 "El granito y la cuarcita son naturales y varían en cada placa. El mármol tiene vetas expresivas, pero exige más cuidado. El cuarzo es fabricado y más uniforme. Compárelos en Stone Studio."];
const languageHelp=["",
 "I can answer in English, Portuguese or Spanish. Please call RJJ to confirm which languages the team speaks.",
 "Posso responder em português. Ligue para a RJJ para confirmar em quais idiomas a equipe atende.",
 "Puedo responder en español. Llame a RJJ para confirmar en qué idiomas atiende el equipo."];
const fallback=["",
 "I don't have an answer for that. Please call RJJ at (781) 769-0504, or choose Start a project to send your question.",
 "Não tenho essa resposta. Ligue para a RJJ no (781) 769-0504 ou clique em Start a project para enviar sua pergunta.",
 "No tengo esa respuesta. Llame a RJJ al (781) 769-0504 o pulse Start a project para enviar su pregunta."];
let chatLanguage=1;
function answer(q){
 const raw=q.toLowerCase(),s=raw.normalize("NFD").replace(/[\u0300-\u036f]/g,"");
 const count=re=>(raw.match(re)||[]).length;
 const pt=count(/[ãõç]|\b(voc[eê]s?|n[aã]o|quanto|fica|onde|pedra|m[aá]rmore|or[cç]amento|pre[cç]o|cozinha|banheiro|uma?|fazem|obrigad[oa]|portugu[eê]s|ol[aá]|atendem|quartzo|prazo|endere[cç]o)(?![a-zà-ÿ])/g);
 const es=count(/[ñ¿¡]|\b(ustedes|cu[aá]nto|d[oó]nde|cocina|ba[nñ]o|piedra|m[aá]rmol|precio|presupuesto|el|los|una?|hacen|gracias|espa[nñ]ol|hola|cuesta|cuarzo|plazo|direcci[oó]n)(?![a-zà-ÿ])/g);
 const en=count(/\b(the|do|does|how|what|is|are|you|can|my|for|much|where|and)\b/g);
 if(pt>es&&pt>en)chatLanguage=2;else if(es>pt&&es>en)chatLanguage=3;else if(en)chatLanguage=1;
 const topics=guidance.filter(([re])=>re.test(s)).slice(0,3);
 if(/\b(english|portuguese|portugues|spanish|espanol|ingles|languages?|idiomas?)\b/.test(s))return languageHelp[chatLanguage];
 // Naming a stone inside a price or service question is context, not a request to compare stones.
 if(!topics.length&&stoneGuide[0].test(s)||/\b(vs|versus|compare|comparar|difference|diferenca|diferencia|better|melhor|mejor)\b/.test(s)&&stoneGuide[0].test(s))topics.unshift(stoneGuide);
 const responses=topics.slice(0,3).map(t=>t[chatLanguage]);
 if(chatLanguage===1&&/\bboston\b/.test(s)&&topics.includes(guidance[0])){
  responses[topics.indexOf(guidance[0])]="For Boston, call the Norwood showroom at (781) 769-0504 to confirm they cover your town or neighborhood.";
 }
 if(chatLanguage===1&&/\bgranite\b/.test(s)&&topics.includes(guidance[1])){
  responses[topics.indexOf(guidance[1])]="For "+(/\bkitchen\b/.test(s)?"a granite kitchen":"granite")+", price depends on the slab, square footage, edge, cutouts and installation. Choose Start a project to request a quote from RJJ.";
 }
 return responses.length?responses.join("\n\n"):fallback[chatLanguage];
}
function ask(q){
 const normalized=q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
 const showVisit=guidance[3][0].test(normalized),showTrade=guidance[6][0].test(normalized),showTrack=guidance[7][0].test(normalized);
 const action=$(".chat-footer a");
 action.href=showVisit?"#contact":showTrade?"/studio-pro.html?view=request&type=trade":showTrack?"/studio-pro.html?view=tracking":"#planner";
 action.textContent=showVisit?"Request a visit":showTrade?"Trade inquiry":showTrack?"Track project":"Start a project";
 const log=$("#chatLog");for(const [type,msg] of [["user",q],["bot",answer(q)]]){const div=document.createElement("div");div.className="chat-message "+type;div.textContent=msg;log.append(div)}log.scrollTop=log.scrollHeight}
$(".chat-footer a").addEventListener("click",e=>{
 const hash=e.currentTarget.hash;
 if(!hash)return;
 e.preventDefault();closeConcierge();
 if(hash==="#contact")$("#visitBtn").click();else openPlanner();
});
$("#chatForm").addEventListener("submit",e=>{e.preventDefault();const q=$("#chatInput").value.trim();if(q){ask(q);$("#chatInput").value=""}});$$("[data-chat]").forEach(b=>b.addEventListener("click",()=>ask(b.dataset.chat)));

// Reserve the bottom strip only where an action could fall behind the launcher.
if("IntersectionObserver" in window){
 const launcher=$("#chatBtn");
 const targets=$$(".room-row,.page-next,.planner-promo p,.hours,.stone-dock,.material-grid,.under-grid,.space-grid,.portfolio-tools,.social-project-grid,.studio-tabs,.studio-shell,.steps,.drawing-meta,.contact-actions,.contact-location,.reviews .section-heading,.faq-list,.cta-row,.footer-links");
 let observer,bottomBand;
 function watchActions(){
  const inset=Math.max(0,document.documentElement.clientHeight-132);
  if(bottomBand===inset)return;
  bottomBand=inset;
  observer?.disconnect();
  const nearby=new Set();
  observer=new IntersectionObserver((entries,active)=>{
   if(observer!==active)return;
   for(const entry of entries){
    if(entry.isIntersecting)nearby.add(entry.target);else nearby.delete(entry.target);
   }
   launcher.classList.toggle("keep-clear",nearby.size>0);
  },{rootMargin:'-'+inset+'px 0px 32px 0px'});
  targets.forEach(target=>observer.observe(target));
 }
 watchActions();
 window.addEventListener('resize',watchActions,{passive:true});
}
