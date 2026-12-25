"use strict";
const $$=selector=>[...document.querySelectorAll(selector)], el=id=>document.getElementById(id);
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
const money=n=>usd.format(n);
const samples=[
 {id:'qzite',name:'Taj-style quartzite',material:'Quartzite',finish:'Natural movement',sample:true,crop:[0,0]},
 {id:'marble',name:'Calacatta-style marble',material:'Marble',finish:'Expressive veining',sample:true,crop:[1,0]},
 {id:'granite',name:'Black granite',material:'Granite',finish:'Deep mineral character',sample:true,crop:[0,1]},
 {id:'quartz',name:'Ivory engineered quartz',material:'Quartz',finish:'Clean consistency',sample:true,crop:[1,1]}
];
const rateGuide={Quartzite:110,Marble:100,Granite:75,Quartz:85};
const uniqueRates=new Map();
const finishChoices=new Map();
const views=['design','showroom','estimate','request','tracking'];
const tabs=$$('[data-view]');
let activeView='';
// Each tab is a step in the browser history, so Back returns to the previous tab.
const mark=extra=>({...extra,d:history.state?.d||0});
function showView(name,travel=false){
 if(!views.includes(name))name='design';
 if(name==='request'){
  if(activeView==='design'&&!quoteSource&&el('requestKind').value==='Quote'&&el('requestReceipt').hidden)quoteSource='design';
  if(activeView==='estimate'&&el('estimateMaterial').value!==stone.material)quoteSource='estimate';
  syncRequestDetails();
 }
 if(activeView===name)return;
 const from=views.indexOf(activeView),step=activeView&&!travel;
 document.body.dataset.way=from<0?'':views.indexOf(name)>from?'on':'back';
 activeView=name;
 views.forEach(v=>el(v).hidden=v!==name);
 tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));
 const current=tabs.find(b=>b.dataset.view===name),nav=current.parentElement;
 if(current.offsetLeft<nav.scrollLeft||current.offsetLeft+current.offsetWidth>nav.scrollLeft+nav.clientWidth){
  nav.scrollLeft+=current.getBoundingClientRect().left-nav.getBoundingClientRect().left-(nav.clientWidth-current.offsetWidth)/2;
 }
 const u=new URL(location.href);
 u.searchParams.set('view',name);
 u.searchParams.delete('code');
 u.searchParams.delete('type');
 if(step)history.pushState({d:(history.state?.d||0)+1},'',u);else history.replaceState(mark(),'',u);
 if(name==='showroom')loadSlabs();
 if(name==='estimate')calculate();
 el('introNote').hidden=name!=='design';
 if(name==='design'&&!sourceReady&&!photoLoading)loadKitchen();
 syncNavigation();

}
tabs.forEach(b=>b.onclick=()=>showView(b.dataset.view));
// A page change the browser cancels, such as a second tap, is not an error.
for(const type of ['pageswap','pagereveal'])addEventListener(type,e=>{for(const k of ['updateCallbackDone','ready','finished'])e.viewTransition?.[k].catch(()=>{})});
addEventListener('popstate',()=>{showView(new URLSearchParams(location.search).get('view')||'design',true);window.scrollTo({top:0,behavior:'instant'})});
const params=new URLSearchParams(location.search);
const returningQuote=params.get('view')==='request'&&history.state?.rjjQuote;
function download(name,blob){
 const a=document.createElement('a'),url=URL.createObjectURL(blob);
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
// Keep the desktop and phone shortcuts as a single set of controls.
const narrow=matchMedia('(max-width:900px)'), quick=document.querySelector('.quick-actions');
function arrangeActions(){
 if(narrow.matches)el('surfaceControls').before(quick);
 else document.querySelector('.visual').append(quick);
}
arrangeActions();
narrow.addEventListener('change',arrangeActions);

const brandLinks=$$('header a.mark,.site-nav a:not([aria-current]),footer.bottom a');
for(const a of brandLinks)a.dataset.base=a.getAttribute('href');
function syncNavigation(){
 const link=new URL('/materials#studio',location.origin),here=new URL(location.href);
 for(const url of [link,here]){
  ['stone','finish','intensity','photo'].forEach(k=>url.searchParams.delete(k));
  if(stone.sample){
   url.searchParams.set('stone',stone.id);
   url.searchParams.set('finish',el('finishPro').value);
   url.searchParams.set('intensity',el('intensity').value);
  }
 }
 if(activeView==='estimate')link.searchParams.set('view','estimate');
 el('homeStudio').href=link.pathname+link.search+link.hash;
 for(const a of brandLinks)a.href=a.dataset.base+link.search;
 if(activeView==='request'){
  const kind=el('requestKind').value;
  if(kind==='Quote')here.searchParams.delete('type');
  else here.searchParams.set('type',kind==='Trade'?'trade':'booking');
  const draft=kind==='Quote'&&quoteSource?quoteSettings():null;
  if(draft?.fields.estimateMaterial==='Other'){
   for(const k of ['stone','finish','intensity'])here.searchParams.delete(k);
  }
  history.replaceState(mark(draft?{rjjQuote:draft}:{}),'',here);
 }else if(here.href!==location.href)history.replaceState(mark(),'',here);
}
const transferKey='rjj-studio-transfer';
let transfer=null,transferFailed=false;
if(params.get('photo')==='1'){
 try{
  const raw=sessionStorage.getItem(transferKey);sessionStorage.removeItem(transferKey);
  const x=JSON.parse(raw);
  if(x&&/^data:image\/(jpeg|webp|png);base64,/.test(x.photo)&&x.photo.length<6e6){
   const valid=Array.isArray(x.points)&&x.points.length>=3&&x.points.length<=40&&x.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(i=>Number.isFinite(i)&&i>=0&&i<=1));
   transfer={photo:x.photo,points:valid?x.points:[]};
  }else transferFailed=true;
 }catch{transferFailed=true}
}
function loadKitchen(){
 if(transfer){
  const incoming=transfer;transfer=null;
  return loadPhoto(incoming.photo,false,incoming.points);
 }
 return loadPhoto('/assets/hero.webp',true);
}
// Where the visitor came from inside this website, if anywhere.
const camefrom=(()=>{try{const r=new URL(document.referrer);return r.origin===location.origin&&r.pathname!==location.pathname&&!r.pathname.startsWith('/__')}catch{return false}})();
const menu=open=>{
 el('menuPro').setAttribute('aria-expanded',open);el('menuPro').setAttribute('aria-label',open?'Close menu':'Open menu');
 el('siteNav').classList.toggle('open',open);
};
el('menuPro').onclick=()=>menu(el('menuPro').getAttribute('aria-expanded')!=='true');
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&el('siteNav').classList.contains('open')){menu(false);el('menuPro').focus()}});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.top'))menu(false)});
addEventListener('pageshow',()=>menu(false));
el('footBack').onclick=()=>el('homeStudio').click();
el('homeStudio').addEventListener('click',e=>{
 // Earlier tab first. Stop here so the leaving checks below run only when leaving.
 if(history.state?.d>0){e.preventDefault();e.stopImmediatePropagation();history.back()}
});
for(const a of [el('homeStudio'),...brandLinks])a.onclick=e=>{
 const canCarry=stone.sample&&!tracing&&zones.length<=1&&(!isSample||!zones.length);
 const warning=!canCarry||variants.length||el('designNotes').value.trim()||el('edgePro').selectedIndex!==0;
 if(warning&&!confirm('The website carries one outline on your own photo and a sample stone. Saved concepts, custom slabs and advanced settings stay in Pro. Leave Pro?')){e.preventDefault();return}
 syncNavigation();
 if(!canCarry||(!sourceReady&&!transfer)||isSample)return;
 try{
  const parcel=transfer||{photo:original.toDataURL('image/jpeg',.94),points:zones[0]?.points||[]};
  sessionStorage.setItem(transferKey,JSON.stringify(parcel));
  const link=new URL(a.href);link.searchParams.set('photo','1');a.href=link.href;
 }catch{if(!confirm('Your photo could not be transferred. Leave Pro without it?'))e.preventDefault()}
};
el('homeStudio').addEventListener('click',e=>{
 if(e.defaultPrevented||!camefrom)return;
 // Return to the exact page and scroll position, carrying the latest stone with us.
 try{sessionStorage.setItem('rjj-return',new URL(el('homeStudio').href).search)}catch{return}
 e.preventDefault();history.back();
});
const status=s=>el('designStatus').textContent=s;
const canvas=el('scene'),ctx=canvas.getContext('2d');
const layer=()=>document.createElement('canvas');
const original=layer(),shadows=layer(),concept=layer(),texture=layer();
const paint=concept.getContext('2d');
// Reference polygons in the sample kitchen's native coordinates. Keep the tap,
// fruit, sink and bar stools in front of a customer's custom slab texture.
const sampleZones=[
 ['Countertop',[[231,485],[738,462],[748,477],[804,477],[816,471],[834,485],[891,488],[932,485],[953,470],[958,453],[1167,442],[1167,447],[1008,468],[1166,467],[1192,469],[1192,465],[1335,456],[1192,446],[1192,441],[1534,428],[1774,438],[1774,465],[582,544]],.07],
 ['Waterfall face',[[231,485],[582,544],[582,887],[231,887]],.52],
 ['Front face',[[582,544],[1774,465],[1774,491],[1721,494],[1708,505],[1690,572],[1691,590],[1705,598],[1705,601],[1667,600],[1668,548],[1673,510],[1663,501],[1486,516],[1470,528],[1460,562],[1453,602],[1408,606],[1330,614],[1298,621],[1286,632],[1288,644],[1285,887],[582,887]],.26],
 ['Front face',[[1316,674],[1411,693],[1411,844],[1307,866]],.39],
 ['Front face',[[1435,697],[1470,703],[1477,853],[1435,845]],.46],
 ['Front face',[[1540,703],[1598,695],[1598,804],[1538,819]],.47],
 ['Front face',[[1672,648],[1706,654],[1715,758],[1683,772]],.52],
 ['Front face',[[1740,656],[1774,651],[1774,744],[1745,752]],.54]
].map(([label,points,shade])=>({label,shade,points:points.map(([x,y])=>[x/1774,y/887])}));
let zones=[],pending=[],tracing=false,selectedZone=-1,stone=samples[0],variants=[];
let photoVersion=0,stoneVersion=0,sourceReady=false,photoLoading=false,textureLoading=false;
let textureSheet,pattern,dirty=true,frame=0;
// The sample kitchen has a finished render per sample stone, so the whole island changes.
// Photos, traced surfaces and custom slabs use the texture pattern instead.
const renders=new Map();
let isSample=false,sampleRender=null,renderVersion=0;
const usesRender=()=>isSample&&!!stone.sample;
const usesSlab=()=>isSample&&!stone.sample;
const hasPreview=()=>zones.length>0||isSample;
const imageReady=()=>sourceReady&&!photoLoading&&!textureLoading&&(!usesRender()||stone.id==='qzite'||!!sampleRender);
const canCompare=()=>zones.length>0||!!sampleRender||usesSlab();
function syncSample(){
 const version=++renderVersion;sampleRender=null;

 selectedZone=-1;dirty=true;renderZones();
 if(!usesRender()||stone.id==='qzite')return Promise.resolve();
 const id=stone.id;
 if(!renders.has(id))renders.set(id,imageFrom('/assets/concept-'+id+'.webp').catch(e=>{renders.delete(id);throw e}));
 return renders.get(id).then(im=>{
  if(version!==renderVersion)return;
  sampleRender=im;dirty=true;controls();render();
 }).catch(()=>{if(version===renderVersion)status('This stone preview could not load. Please choose it again.')});
}
function imageFrom(url){
 return new Promise((resolve,reject)=>{
  const im=new Image();
  im.decoding='async';
  im.onload=()=>resolve(im);
  im.onerror=()=>reject(Error('This image could not be opened. Try a different photo.'));
  im.src=url;
 });
}
function imageFile(input){
 const f=input.files[0];input.value='';
 if(!f)return null;
 if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>20*1024*1024){
  status('Choose a JPEG, PNG or WebP under 20 MB.');return null;
 }
 return f;
}
function controls(){
 const busy=!imageReady();
 el('useSample').hidden=isSample||photoLoading;
 el('traceTools').hidden=!tracing;
 el('downloadSpec').disabled=busy||tracing||!hasPreview();
 el('estimateDesign').disabled=el('quoteDesign').disabled=tracing||textureLoading||photoLoading;
 el('trace').textContent=tracing?'Cancel outline':'Outline surface';
 el('trace').disabled=photoLoading||!sourceReady;
 el('undo').disabled=!tracing||!pending.length;
 el('apply').disabled=!tracing||pending.length<3;
 el('clearZones').disabled=photoLoading||(!tracing&&!zones.length);
 el('saveVariant').disabled=busy||variants.length>=3||tracing||!hasPreview();
 el('downloadImage').disabled=busy||tracing||!hasPreview();
 el('canvasMessage').hidden=!tracing;
 el('reveal').disabled=busy||tracing||!canCompare();
 // Rotation and scale only affect textured surfaces, never the finished sample renders.
 el('rotation').disabled=el('scale').disabled=!zones.length&&!usesSlab();
 el('patternNote').hidden=zones.length>0||usesSlab();
 canvas.style.cursor=tracing?'crosshair':'default';
 // A long portrait photo must not trap mobile scrolling while tracing.
 canvas.style.touchAction='pan-y pinch-zoom';
}
function useTexture(im,crop){
 const w=im.naturalWidth/(crop?2:1),h=im.naturalHeight/(crop?2:1);
 const ratio=Math.min(1,1200/Math.max(w,h));
 const tw=Math.max(1,Math.round(w*ratio)),th=Math.max(1,Math.round(h*ratio));
 texture.width=tw*2;texture.height=th*2;
 // Mirror neighbouring tiles so repeats meet without a visible seam.
 const t=texture.getContext('2d');
 for(const [sx,sy] of [[1,1],[-1,1],[1,-1],[-1,-1]]){
  t.setTransform(sx,0,0,sy,sx<0?tw*2:0,sy<0?th*2:0);
  t.drawImage(im,(crop?.[0]||0)*w,(crop?.[1]||0)*h,w,h,0,0,tw,th);
 }
 t.setTransform(1,0,0,1,0,0);
 pattern=paint.createPattern(texture,'repeat');
 dirty=true;
}
function ensureTextures(){
 if(textureSheet)return textureSheet;
 textureSheet=imageFrom('/assets/textures.webp').then(im=>{
  textureSheet=im;
  if(!pattern){useTexture(im,stone.crop||samples.find(x=>x.material===stone.material)?.crop||[0,0]);render()}
  return im;
 }).catch(e=>{textureSheet=null;throw e});
 return textureSheet;
}
async function loadPhoto(url,sample,points=[]){
 const version=++photoVersion;photoLoading=true;controls();
 status('Loading photo…');
 try{
  const [im]=await Promise.all([imageFrom(url),pattern?null:ensureTextures()]);
  if(version!==photoVersion)return;
  const w=im.naturalWidth,h=im.naturalHeight;
  if(!w||!h||w/h>10||h/w>10)throw Error('Choose a photo with a standard aspect ratio.');
  const ratio=Math.min(1,1600/Math.max(w,h));
  for(const c of [canvas,original,shadows,concept]){
   c.width=Math.round(w*ratio);c.height=Math.round(h*ratio);
  }
  original.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height);
  const shade=shadows.getContext('2d');
  shade.filter='grayscale(1)';shade.drawImage(original,0,0);shade.filter='none';
  sourceReady=true;dirty=true;
  isSample=sample;zones=points.length?[{label:'Countertop',points}]:[];selectedZone=-1;pending=[];tracing=false;syncSample();
  el('surfaceControls').open=!sample&&!points.length;
  el('reveal').value=0;
  el('sourceLabel').textContent=sample?'Sample kitchen · AI illustration':'Your kitchen';
  renderVariants();renderZones();render();
  status(transferFailed?'Your photo could not be transferred. Use Upload photo to try again.':sample?'Sample loaded. Choose a stone to compare the island.':points.length?'Your kitchen and outline are ready. Choose another stone to compare.':'Photo loaded. Tap Outline surface, then mark each corner.');
  transferFailed=false;
  if(!sample&&!points.length)showDrawTools();
 }catch(e){if(version===photoVersion)status(e.message)}
 finally{
  if(url.startsWith('blob:'))URL.revokeObjectURL(url);
  if(version===photoVersion){photoLoading=false;controls();refreshAttachedQuote()}
 }
}
el('spacePhoto').onchange=()=>{const f=imageFile(el('spacePhoto'));if(f)loadPhoto(URL.createObjectURL(f),false)};
el('useSample').onclick=()=>loadPhoto('/assets/hero.webp',true);
function showDrawTools(){
 el('surfaceControls').open=true;
 if(narrow.matches)requestAnimationFrame(()=>{if(!isSample&&activeView==='design')el('trace').scrollIntoView({block:'center',behavior:'instant'})});
}
function path(context,points){
 context.beginPath();
 points.forEach(([x,y],i)=>context[i?'lineTo':'moveTo'](x*canvas.width,y*canvas.height));
 context.closePath();
}
// Build one surface layer per change. Comparisons and trace marks reuse the same pixels.
function compose(){
 if(!dirty||!sourceReady)return;
 const w=canvas.width,h=canvas.height;
 paint.clearRect(0,0,w,h);paint.drawImage(original,0,0);
 if(sampleRender){
  paint.save();paint.globalAlpha=Number(el('intensity').value)/100;
  paint.drawImage(sampleRender,0,0,w,h);paint.restore();
 }
 if(pattern&&(zones.length||usesSlab())){
  const angle=Number(el('rotation').value)*Math.PI/180;
  const scale=Number(el('scale').value)/100;
  const alpha=Number(el('intensity').value)/100;
  const shadow={Honed:.26,Leathered:.19,Polished:.13}[el('finishPro').value]??.2;
  for(const zone of usesSlab()?[...sampleZones,...zones]:zones){
   const xx=zone.points.map(p=>p[0]*w),yy=zone.points.map(p=>p[1]*h);
   const left=Math.min(...xx),top=Math.min(...yy),width=Math.max(...xx)-left,height=Math.max(...yy)-top;
   if(width<2||height<2)continue;
   const factor=Math.max(16,Math.max(width,height)*scale)/(texture.width/2);
   const diagonal=Math.hypot(width,height)/factor;
   paint.save();path(paint,zone.points);paint.clip();
   paint.save();paint.globalAlpha=alpha;
   paint.translate(left+width/2,top+height/2);paint.rotate(angle);paint.scale(factor,factor);
   // Centre one full tile on the surface, so its veining is not split down the middle.
   const cx=texture.width/4,cy=texture.height/4;
   paint.translate(-cx,-cy);
   paint.fillStyle=pattern;paint.fillRect(cx-diagonal,cy-diagonal,diagonal*2,diagonal*2);
   paint.restore();paint.globalCompositeOperation='multiply';paint.globalAlpha=(zone.shade??shadow)*alpha;
   paint.drawImage(shadows,left,top,width,height,left,top,width,height);
   paint.restore();
  }
 }
 dirty=false;
}
function render(){
 if(!sourceReady)return;
 compose();
 const w=canvas.width,h=canvas.height,x=Math.round(w*Number(el('reveal').value)/100);
 ctx.clearRect(0,0,w,h);
 if(x>0)ctx.drawImage(original,0,0,x,h,0,0,x,h);
 if(x<w)ctx.drawImage(concept,x,0,w-x,h,x,0,w-x,h);
 if(x>0&&x<w){ctx.strokeStyle='#f5e9d5';ctx.lineWidth=Math.max(2,w/600);ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}
 if(tracing&&pending.length){
  ctx.save();ctx.strokeStyle='#fbc87a';ctx.fillStyle='#fbc87a';ctx.lineWidth=Math.max(3,w/500);
  ctx.beginPath();pending.forEach(([a,b],i)=>ctx[i?'lineTo':'moveTo'](a*w,b*h));ctx.stroke();
  pending.forEach(([a,b])=>{ctx.beginPath();ctx.arc(a*w,b*h,Math.max(5,w/150),0,Math.PI*2);ctx.fill()});
  ctx.restore();
 }
 if(!tracing&&selectedZone>=0&&zones[selectedZone]){
  ctx.save();path(ctx,zones[selectedZone].points);ctx.strokeStyle='#f2bf75';ctx.lineWidth=3;ctx.setLineDash([9,7]);ctx.stroke();ctx.restore();
 }
}
function changeMaterial(){dirty=true;scheduleRender()}
function scheduleRender(){
 if(!frame)frame=requestAnimationFrame(()=>{frame=0;render()});
}
function renderZones(){
 const box=el('zoneList');box.replaceChildren();
 zones.forEach((z,i)=>{
  const b=document.createElement('button');b.textContent=z.label+' '+(i+1);
  b.type='button';b.disabled=tracing;b.setAttribute('aria-pressed',String(selectedZone===i));
  b.onclick=()=>{selectedZone=selectedZone===i?-1:i;renderZones();render()};
  box.append(b);
 });
 if(selectedZone>=0){
  const b=document.createElement('button');b.textContent='Remove selected';
  b.onclick=()=>{zones.splice(selectedZone,1);selectedZone=-1;dirty=true;renderZones();controls();render();status('Surface removed.')};
  box.append(b);
 }
}
el('trace').onclick=()=>{
 if(!sourceReady)return;
 tracing=!tracing;pending=[];selectedZone=-1;el('reveal').value=0;
 controls();renderZones();render();
 if(tracing)document.querySelector('.visual').scrollIntoView({block:'start',behavior:'instant'});
 status(tracing?'Tap at least three corners in order.':'Outline cancelled.');
};
el('cancelTrace').onclick=()=>{if(tracing)el('trace').click()};
canvas.onclick=e=>{
 if(!tracing||photoLoading)return;
 if(pending.length>=40){status('Apply the outline or undo a point. The limit is 40 corners.');return}
 const r=canvas.getBoundingClientRect();
 if(!r.width||!r.height)return;
 const p=[Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))];
 const last=pending.at(-1);
 if(last&&Math.hypot((last[0]-p[0])*r.width,(last[1]-p[1])*r.height)<2)return;
 pending.push(p);controls();render();
};
el('undo').onclick=()=>{pending.pop();controls();render()};
el('apply').onclick=()=>{
 if(pending.length<3)return;
 let area=0;
 pending.forEach((p,i)=>{const q=pending[(i+1)%pending.length];area+=p[0]*q[1]-p[1]*q[0]});
 if(Math.abs(area)<.0003){status('The outline is too small or crossed. Undo and choose corners in order.');return}
 if(zones.length>=12){status('You can outline up to twelve surfaces. Remove one first.');return}
 zones.push({label:el('zoneType').value,points:pending.slice()});
 pending=[];tracing=false;dirty=true;el('reveal').value=0;controls();renderZones();render();
 status('Surface applied. Add another outline or change the stone.');
};
el('clearZones').onclick=()=>{
 zones=[];pending=[];tracing=false;selectedZone=-1;dirty=true;renderZones();controls();render();
 status(isSample?'Outlines cleared.':'Outlines cleared. Trace a surface to apply stone.');
};
function chooseRate(material){
 el('estimateMaterial').value=material;
 el('rate').value=uniqueRates.get(material)??rateGuide[material]??'';
 calculate();
}
function setStone(s,img=null){
 ++stoneVersion;textureLoading=false;
 stone=s;
 const crop=s.crop||samples.find(x=>x.material===s.material)?.crop||[0,0];
 if(img)useTexture(img,null);
 else if(textureSheet instanceof HTMLImageElement)useTexture(textureSheet,crop);
 else{pattern=null;ensureTextures().catch(e=>status(e.message))}
 el('chosenStone').textContent=s.name+(!s.sample&&!img?' · sample texture':'');
 $$('[data-stone]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stone===s.id)));
 const actualFinish=!s.sample&&[...el('finishPro').options].find(o=>o.value.toLowerCase()===s.finish?.trim().toLowerCase())?.value;
 el('finishPro').value=finishChoices.get(s.id)||actualFinish||(s.material==='Granite'?'Honed':'Polished');
 chooseRate(s.material);syncNavigation();
 refreshAttachedQuote();
 if(el('reveal').value==='100')el('reveal').value=0;
 syncSample();controls();render();
 status(!hasPreview()?'Outline your surface to preview the stone.':usesRender()&&s.id==='qzite'?'This is the original quartzite kitchen. Choose another stone to compare.':s.sample?'Sample selected. Drag the slider to compare.':img?'Slab photo selected. Vein placement is approximate.':'Using a sample texture until a slab photo is available.');
}
el('swatches').innerHTML=samples.map(s=>'<button class="swatch" data-stone="'+s.id+'" aria-pressed="'+(s.id===stone.id)+'"><span class="texture '+s.id+'"></span>'+s.material+'</button>').join('');
$$('[data-stone]').forEach(b=>b.onclick=()=>setStone(samples.find(s=>s.id===b.dataset.stone)));
el('slabPhoto').onchange=async()=>{
 const f=imageFile(el('slabPhoto'));if(!f)return;
 const url=URL.createObjectURL(f),version=++stoneVersion;textureLoading=true;controls();
 try{
  const img=await imageFrom(url);
  if(version===stoneVersion)setStone({id:'custom',name:'Custom slab photograph',material:'Other'},img);
 }catch(e){if(version===stoneVersion)status(e.message)}
 finally{URL.revokeObjectURL(url);if(version===stoneVersion){textureLoading=false;controls()}}
};
['rotation','scale','intensity','finishPro'].forEach(id=>el(id).addEventListener('input',()=>{
 if(id==='finishPro')finishChoices.set(stone.id,el(id).value);
 if(el(id+'Out'))el(id+'Out').textContent=el(id).value+(id==='rotation'?'°':'%');
 if(el('reveal').value==='100')el('reveal').value=0;
 changeMaterial();
}));
el('finishPro').addEventListener('change',()=>{finishChoices.set(stone.id,el('finishPro').value);syncNavigation()});
el('intensity').addEventListener('change',syncNavigation);
el('reveal').addEventListener('input',scheduleRender);
el('downloadImage').onclick=()=>{
 compose();
 concept.toBlob(b=>{if(b)download('RJJ-stone-concept.jpg',b);else status('Image could not be exported.')},'image/jpeg',.94);
};
function designBrief(){return ['RJJ STONE STUDIO · DESIGN BRIEF','Material: '+stone.name,'Finish: '+el('finishPro').value,'Edge: '+el('edgePro').value,'Outlined surfaces: '+([isSample?'Sample kitchen island':'',...zones.map(z=>z.label)].filter(Boolean).join(', ')||'None'),'Vein rotation: '+el('rotation').value+'°','Pattern scale: '+el('scale').value+'%','Material intensity: '+el('intensity').value+'%','Notes: '+(el('designNotes').value||'None'),'RJJ will confirm the slab, layout and installation details.'].join('\n')}
async function exportPDF(estimate){
 const message=el(estimate?'estimateStatus':'specStatus');
 if(message.getAttribute('aria-busy')==='true')return;
 message.setAttribute('aria-busy','true');
 message.textContent='Preparing PDF…';
 try{
  const includeDesign=!estimate||stone.material===el('estimateMaterial').value;
  let text=designBrief();
  if(estimate){
   const rows=estimateBrief().split('\n').slice(1,-1);
   if(includeDesign){
    rows[0]='Material: '+stone.name;
    rows.splice(1,0,'Finish and edge: '+el('finishPro').value+' · '+el('edgePro').value);
    if(el('designNotes').value.trim())rows.push('Notes: '+el('designNotes').value.trim());
   }
   text=rows.filter(line=>!line.startsWith('Other allowance: $0')).join('\n');
  }
  const photo=includeDesign&&hasPreview()&&imageReady()&&!tracing;
  if(photo)compose();
  await window.RJJpdf({title:estimate?'Project estimate':'Design brief',text,canvas:photo?concept:null,
   filename:estimate?'RJJ-estimate.pdf':'RJJ-design.pdf'});
  message.textContent='PDF prepared.';
 }catch{message.textContent='Could not prepare the PDF. Try again or call the showroom.'}
 finally{message.removeAttribute('aria-busy')}
}
el('downloadSpec').onclick=()=>exportPDF(false);
function renderVariants(){
 const box=el('variants');box.replaceChildren();
 el('boardCount').textContent=variants.length+' / 3';
 document.querySelector('.saved').hidden=!variants.length;
 variants.forEach((v,i)=>{
  const d=document.createElement('div');d.className='variant';
  const im=document.createElement('img');im.alt=v.name;
  const a=document.createElement('a');a.download='RJJ-concept-'+(i+1)+'.jpg';
  if(v.url){im.src=v.url;a.href=v.url;a.textContent='Download '+v.name}
  else{im.alt='';a.textContent='Saving…'}
  a.className='button outline';
  const r=document.createElement('button');r.textContent='Remove';
  r.onclick=()=>{if(v.url)URL.revokeObjectURL(v.url);variants.splice(i,1);renderVariants()};
  d.append(im,a,r);box.append(d);
 });
 controls();
}
el('saveVariant').onclick=()=>{
 if(variants.length>=3||!sourceReady||tracing)return;
 compose();
 const v={url:null,name:stone.name};variants.push(v);renderVariants();
 concept.toBlob(blob=>{
  if(!variants.includes(v))return;
  if(blob){v.url=URL.createObjectURL(blob);status('Concept saved for this session.')}
  else{variants.splice(variants.indexOf(v),1);status('Could not save the concept. Please retry.')}
  renderVariants();
 },'image/jpeg',.9);
};
el('estimateDesign').onclick=()=>{showView('estimate');window.scrollTo({top:0,behavior:'instant'})};
function clearReceipt(){
 el('requestStatus').textContent='';el('requestReceipt').hidden=true;el('requestReceipt').replaceChildren();
}
// Only keep the source of the brief. Rebuild its specifications from the
// current controls, independently of the customer's editable notes.
let quoteSource='',detailsKind='Quote';
const manualDetails={Quote:'',Showroom:'',Trade:''};
const projectDetails=el('requestDetails'),quoteNotes=el('quoteNotes');
// Keep only structured selections on this history entry. Never use a restored
// generated textarea, a previous customer's draft, or default worksheet values.
const designFields=['finishPro','edgePro','rotation','scale','intensity'];
const estimateFields=['estimateMaterial','rate','waste','sinks','cutoutRate','extras'];
function quoteSettings(){
 const priced=quoteSource==='estimate';
 const fields=Object.fromEntries([...designFields,...(priced?estimateFields:[])].map(k=>[k,el(k).value]));
 const runs=priced?$$('.run').map(r=>[...r.querySelectorAll('input')].map(x=>x.value)):null;
 return {source:quoteSource,stoneId:stone.sample?stone.id:null,sample:isSample,fields,runs,
  needsPhoto:!stone.sample||!!zones.length||(!isSample&&sourceReady)};
}
function restoreQuote(draft){
 if(!draft||!['design','estimate'].includes(draft.source))return;
 const priced=draft.source==='estimate';
 const other=priced&&draft.fields.estimateMaterial==='Other';
 if(draft.needsPhoto||(!other&&draft.stoneId!==stone.id)){
  el('requestStatus').textContent='Reselect your slab or upload your photo in Visualizer before requesting a quote.';
  return;
 }
 quoteSource=draft.source;
 isSample=draft.sample;
 for(const key of designFields){
  el(key).value=draft.fields[key];
  if(el(key+'Out'))el(key+'Out').value=el(key).value+(key==='rotation'?'°':'%');
 }
 finishChoices.set(stone.id,el('finishPro').value);
 if(priced){
  el('runs').replaceChildren();
  for(const values of draft.runs){
   addRun();
   el('runs').lastElementChild.querySelectorAll('input').forEach((input,i)=>input.value=values[i]);
  }
  for(const key of estimateFields)el(key).value=draft.fields[key];
  el('rate').oninput();
 }
}
function refreshAttachedQuote(){
 if(quoteSource&&el('requestKind').value==='Quote')syncRequestDetails();
}
addEventListener('pageshow',()=>{
 if(activeView==='request'&&quoteSource){
  el('requestForm').elements.consent.checked=false;
  requestAnimationFrame(refreshAttachedQuote);
 }
});
function quoteBrief(){
 if(quoteSource==='design')return designBrief();
 const worksheet=estimateBrief();
 if(!worksheet)return '';
 return stone.material===el('estimateMaterial').value?worksheet+'\n\n'+designBrief():worksheet;
}
function syncRequestDetails(){
 if(projectDetails.disabled)return;
 const kind=el('requestKind').value;
 if(!projectDetails.readOnly&&!/^(RJJ STONE STUDIO · DESIGN BRIEF|RJJ ILLUSTRATIVE ESTIMATE WORKSHEET)\n/.test(projectDetails.value)){
  manualDetails[detailsKind]=projectDetails.value;
 }
 const attached=kind==='Quote'&&!!quoteSource;
 const brief=attached?quoteBrief():manualDetails[kind];
 if(attached&&manualDetails.Quote){
  quoteNotes.value=manualDetails.Quote;
  manualDetails.Quote='';
 }
 if(detailsKind!==kind||projectDetails.value!==brief){
  el('requestForm').elements.consent.checked=false;
  projectDetails.value=brief;
  projectDetails.scrollTop=0;
 }
 detailsKind=kind;
 projectDetails.readOnly=attached;
 el('quoteNotesField').hidden=!attached;
 projectDetails.placeholder=attached?'Complete the measurements and rate in Estimate to update your quote.':
  kind==='Showroom'?'What would you like to see? (optional)':'Where is the project? What are you looking for?';
 if(activeView==='request')syncNavigation();
}
function makeRequest(source){
 if(el('requestForm').querySelector('[type=submit]').disabled)return;
 clearReceipt();quoteSource=source;el('requestKind').value='Quote';
 requestKindChanged();showView('request');window.scrollTo({top:0,behavior:'instant'});
}
el('quoteDesign').onclick=()=>makeRequest('design');
let inventory=[],slabsLoading=false,favorites=[],slabChoice=0;
try{favorites=JSON.parse(localStorage.getItem('rjj-fav-slabs')||'[]');if(!Array.isArray(favorites))favorites=[]}catch{}
async function loadSlabs(){
 if(slabsLoading)return;
 slabsLoading=true;
 try{
  const res=await fetch('/api/rjj/slabs',{cache:'no-store',signal:AbortSignal.timeout?.(15000)});
  if(!res.ok)throw Error();
  inventory=(await res.json()).items||[];
  el('showroomStatus').textContent=inventory.length?'Confirm availability with RJJ.':'Showing sample materials. Contact RJJ for current inventory.';
 }catch{inventory=[];el('showroomStatus').textContent='Inventory unavailable. Showing sample materials.'}
 finally{slabsLoading=false;renderSlabs()}
}
const cards=new Map();
function newSlabCard(s){
 const card=document.createElement('article');card.className='slab-card';
 const imagePath=s.photo?'/api/rjj/slab-image/'+encodeURIComponent(s.photo):'';
 const title=document.createElement('h3');title.textContent=s.name;
 const p=document.createElement('p');p.className='muted';
 p.textContent=[s.sample?'Sample':s.availability,s.material,s.dimensions,s.finish].filter(Boolean).join(' · ');
 const note=document.createElement('p');
 note.textContent=[s.notes,!s.sample&&!imagePath?'Sample texture shown.':null].filter(Boolean).join(' ');
 if(imagePath){
  const img=document.createElement('img');img.loading='lazy';img.decoding='async';img.alt=s.name;
  img.onerror=()=>{img.hidden=true;note.textContent='Photo unavailable. '+(s.notes||'')};img.src=imagePath;card.append(img);
 }else{
  const d=document.createElement('span');d.className='texture '+(s.sample?s.id:samples.find(x=>x.material===s.material)?.id||'qzite');
  d.setAttribute('role','img');d.setAttribute('aria-label','Illustrative texture');card.append(d);
 }
 const actions=document.createElement('div');actions.className='actions';
 const b=document.createElement('button');b.className='dark';b.textContent='Try in visualizer';
 b.onclick=async()=>{
  const version=++slabChoice;b.disabled=true;
  try{
   const img=imagePath?await imageFrom(imagePath):null;
   if(version!==slabChoice||activeView!=='showroom')return;
   setStone(s,img);showView('design');window.scrollTo({top:0,behavior:'instant'});
  }catch{if(version===slabChoice)el('showroomStatus').textContent='Slab photo could not be loaded.'}
  finally{b.disabled=false}
 };
 const fav=document.createElement('button');
 fav.onclick=()=>{
  favorites=favorites.includes(s.id)?favorites.filter(x=>x!==s.id):[...favorites,s.id];
  try{localStorage.setItem('rjj-fav-slabs',JSON.stringify(favorites))}catch{}
  renderSlabs();
 };
 actions.append(b,fav);card.append(title,p,note,actions);return {card,fav,updated:s.updated};
}
function renderSlabs(){
 const box=el('slabCards'),q=el('slabSearch').value.trim().toLowerCase(),filter=el('slabFilter').value,only=el('favoritesOnly').checked;
 const rows=[...inventory,...samples].filter(s=>(filter==='All materials'||filter===s.material)&&[s.name,s.material,s.finish,s.notes].join(' ').toLowerCase().includes(q)&&(!only||favorites.includes(s.id)));
 const visible=new Set(rows.map(s=>s.id));
 for(const [id,{card}] of cards)if(!visible.has(id))card.remove();
 if(!rows.length){box.textContent='No materials match these filters.';return}
 if(!box.childElementCount)box.replaceChildren();
 rows.forEach((s,i)=>{
  let entry=cards.get(s.id);
  if(!entry||entry.updated!==s.updated){
   entry?.card.remove();entry=newSlabCard(s);cards.set(s.id,entry);
  }
  const {card,fav}=entry;
  if(box.children[i]!==card)box.insertBefore(card,box.children[i]||null);
  fav.textContent=favorites.includes(s.id)?'Remove favorite':'Favorite';
  fav.setAttribute('aria-pressed',String(favorites.includes(s.id)));
 });
}
['slabSearch','slabFilter','favoritesOnly'].forEach(id=>el(id).addEventListener('input',renderSlabs));
function addRun(l='',d=''){
 if(el('runs').children.length>=20)return;
 const row=document.createElement('div');row.className='run';
 row.innerHTML='<label class="field">Length (in)<input class="length" type="number" required min=".01" max="1200" step="any" value="'+l+'"></label><label class="field">Depth (in)<input class="depth" type="number" required min=".01" max="1200" step="any" value="'+d+'"></label><button type="button" aria-label="Remove surface">Remove</button>';
 row.querySelector('button').onclick=()=>{row.remove();calculate()};
 row.addEventListener('input',calculate);el('runs').append(row);calculate();
}
function calculate(){
 const runs=$$('.run');el('addRun').disabled=runs.length>=20;
 const material=el('estimateMaterial').value;
 el('rateStatus').textContent=uniqueRates.has(material)?'Your own rate for '+material+'.':rateGuide[material]?'Using an example rate for '+material.toLowerCase()+'.':'Enter an installed rate for this material.';
 const invalid=$$('#estimate input').some(x=>!x.validity.valid||x.value==='');
 el('downloadEstimate').disabled=el('quoteEstimate').disabled=invalid||!runs.length;
 if(invalid||!runs.length){
  el('estimateRange').textContent='—';
  el('estimateArea').textContent=!runs.length?'Add a surface to calculate a range.':'Check the measurements, rate and allowances. Enter zero for unused allowances.';
  el('estimateBreakdown').replaceChildren();
  return null;
 }
 const area=runs.reduce((a,r)=>a+Number(r.querySelector('.length').value)*Number(r.querySelector('.depth').value)/144,0);
 const waste=Number(el('waste').value)/100,rate=Number(el('rate').value);
 const stoneCost=area*(1+waste)*rate,sinkTotal=Number(el('sinks').value)*Number(el('cutoutRate').value),extra=Number(el('extras').value),total=stoneCost+sinkTotal+extra;
 el('estimateRange').textContent=money(total*.85)+' – '+money(total*1.15);
 el('estimateArea').textContent=area.toFixed(1)+' sq ft measured · '+(area*(1+waste)).toFixed(1)+' sq ft modeled';
 const entries=[['Surface allowance',money(stoneCost)],['Cutouts',money(sinkTotal)],['Other allowance',money(extra)],['Model total',money(total)]];
 el('estimateBreakdown').innerHTML=entries.map(([a,b])=>'<div class="break-line"><span>'+a+'</span><strong>'+b+'</strong></div>').join('');
 return {area,total,range:el('estimateRange').textContent,rate,entries};
}
el('addRun').onclick=()=>addRun();
el('emptyRuns').onclick=()=>{
 el('runs').replaceChildren();addRun();el('runs').querySelector('input').focus();
};
function sampleSizes(){
 el('runs').replaceChildren();addRun(96,25);addRun(72,36);
}
el('sampleRuns').onclick=sampleSizes;
['waste','sinks','cutoutRate','extras'].forEach(id=>el(id).addEventListener('input',calculate));
el('rate').oninput=()=>{
 const name=el('estimateMaterial').value,field=el('rate');
 if(field.value&&field.validity.valid&&Number(field.value)!==rateGuide[name])uniqueRates.set(name,field.value);
 else uniqueRates.delete(name);
 calculate();
};
el('estimateMaterial').onchange=()=>{
 const material=el('estimateMaterial').value;
 // "Other" has no matching sample. The active estimate must supersede the
 // last visualizer stone even when the customer uses the Consultation tab.
 quoteSource='estimate';
 const sample=samples.find(s=>s.material===material);
 if(sample&&material!==stone.material)setStone(sample);
 else{chooseRate(material);refreshAttachedQuote()}
};
function estimateBrief(){
 const x=calculate();if(!x)return '';
 const runs=$$('.run');
 const lengths=runs.map((r,i)=>'Surface '+(i+1)+': '+r.querySelector('.length').value+' in × '+r.querySelector('.depth').value+' in');
 return ['RJJ ILLUSTRATIVE ESTIMATE WORKSHEET','Material: '+el('estimateMaterial').value,...lengths,
  'Measured area: '+x.area.toFixed(1)+' sq ft','Assumed rate: $'+x.rate.toFixed(2)+'/sq ft',
  'Waste: '+el('waste').value+'%','Sink cutouts: '+el('sinks').value+' at $'+Number(el('cutoutRate').value).toFixed(2)+' each',
  ...x.entries.map(a=>a.join(': ')),'Illustrative range: '+x.range,
  'Example rates, not RJJ pricing. RJJ will confirm measurements and final pricing.'].join('\n');
}
el('quoteEstimate').onclick=()=>makeRequest('estimate');
el('downloadEstimate').onclick=()=>exportPDF(true);
function requestKindChanged(){
 const booking=el('requestKind').value==='Showroom',trade=el('requestKind').value==='Trade';
 el('dateField').hidden=!booking;el('timeField').hidden=!booking;el('visitDatePro').required=booking;
 el('visitDatePro').disabled=!booking;
 el('requestDetails').required=!booking;
 syncRequestDetails();
 checkProDay();
 el('requestTitle').textContent=booking?'Plan a showroom visit':trade?'Trade inquiries':'Request a quote';
 el('requestInfo').textContent=booking?'Choose a preferred date and time. Your visit is pending until RJJ confirms.':trade?'Tell us your company, scope, stone requirements and target installation date.':'Share the location, dimensions and preferences for your project. RJJ will review the details before confirming pricing.';
 el('receiptHint').textContent=booking?'No account required. Save the reference number shown after submission.':'No account required. Keep the private tracking code shown after submission.';
}
el('requestKind').onchange=requestKindChanged;
const dateToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date());
function checkProDay(){
 const date=el('visitDatePro'),time=el('visitTimePro'),day=date.valueAsDate?.getUTCDay();
 date.min=dateToday();
 date.setCustomValidity(day===0?'Choose a Monday through Saturday.':'');
 time.options[1].disabled=day===6;
 if(day===6)time.selectedIndex=0;
}
el('visitDatePro').addEventListener('input',checkProDay);
el('visitDatePro').addEventListener('change',checkProDay);
el('requestForm').addEventListener('input',clearReceipt);
el('requestForm').onsubmit=async e=>{
 e.preventDefault();
 const form=e.currentTarget,btn=form.querySelector('[type=submit]'),st=el('requestStatus');
 if(btn.disabled)return;
 clearReceipt();
 const f=new FormData(form),body=Object.fromEntries(f);body.consent=f.has('consent');
 if(body.kind==='Quote'&&quoteSource){
  if(photoLoading||textureLoading||tracing){st.textContent='Finish loading or outlining your design before submitting.';return}
  const current=quoteBrief();
  if(!current){st.textContent='Complete the measurements and rate in Estimate before submitting.';return}
  if(body.details!==current){
   syncRequestDetails();
   st.textContent='Your design changed. Review the updated details and confirm again.';
   return;
  }
  const notes=quoteNotes.value.trim();
  if(notes)body.details+='\n\nLocation and notes: '+notes;
  if(body.details.length>6000){st.textContent='Shorten your notes by '+(body.details.length-6000)+' characters before submitting.';return}
 }
 if(!body.name.trim()||body.kind!=='Showroom'&&!body.details.trim()){st.textContent='Enter your name and project details.';return}
 if(body.phone?.trim()&&body.phone.replace(/\D/g,'').length<7){st.textContent='Enter a complete phone number or leave the phone field empty.';return}
 if(body.kind==='Showroom'){
  checkProDay();if(!el('visitDatePro').reportValidity())return;
  if(!el('visitDatePro').value||el('visitDatePro').value<dateToday()){st.textContent='Choose today or a later date.';return}
  body.details+='\nPreferred date: '+el('visitDatePro').value+'\nPreferred time: '+el('visitTimePro').value;
 }
 const fields=[...form.elements];
 fields.forEach(x=>x.disabled=true);st.textContent='Saving request…';
 try{
  const r=await fetch('/api/rjj/request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout?.(25000)});
  const d=await r.json();
  if(!r.ok||!d.ok)throw Error(d.error||'Request not saved.');
  st.textContent=body.kind==='Showroom'?'Request saved. RJJ will confirm your appointment.':'Request saved. RJJ will review your project.';
  const rec=el('requestReceipt');rec.hidden=false;rec.className='receipt';rec.replaceChildren();
  const p=document.createElement('p');p.textContent='Your reference: '+d.id;rec.append(p);
  if(d.kind!=='Showroom'){
   const tracking=document.createElement('p');tracking.textContent='Private tracking code: '+d.tracking;
   const b=document.createElement('button');b.type='button';b.textContent='Track this project';
   b.onclick=()=>{el('trackCode').value=d.tracking;showView('tracking');el('trackForm').requestSubmit();window.scrollTo({top:0,behavior:'instant'})};
   rec.append(tracking,b);
  }
  const a=document.createElement('a');a.href='tel:+17817690504';a.textContent='Call RJJ to follow up';rec.append(a);
  form.reset();quoteSource='';manualDetails.Quote=manualDetails.Showroom=manualDetails.Trade='';
  el('requestKind').value=body.kind;requestKindChanged();
  if(activeView==='request')st.scrollIntoView({block:'center',behavior:'instant'});
 }catch(err){st.textContent=err.name==='TimeoutError'||err instanceof TypeError||err instanceof SyntaxError?'Unable to confirm your request. Call RJJ before resubmitting.':err.message}
 finally{fields.forEach(x=>x.disabled=false);requestKindChanged()}
};
let trackVersion=0;
el('trackCode').oninput=()=>{++trackVersion;el('trackResult').replaceChildren();el('trackResult').className=''};
el('trackForm').onsubmit=async e=>{
 e.preventDefault();
 const version=++trackVersion,box=el('trackResult'),code=el('trackCode').value.trim().toLowerCase();
 box.textContent='Looking up project…';
 try{
  const r=await fetch('/api/rjj/track?code='+encodeURIComponent(code),{cache:'no-store',signal:AbortSignal.timeout?.(15000)}),d=await r.json();
  if(version!==trackVersion)return;
  if(!r.ok)throw Error(d.error);
  box.className='receipt';box.replaceChildren();
  const h=document.createElement('h3');h.textContent=d.project.status;
  const p=document.createElement('p');p.textContent=d.project.public_update||'No updates yet.';
  const time=document.createElement('small');time.textContent='Last updated '+new Date(d.project.updated).toLocaleString();box.append(h,p,time);
 }catch(err){if(version===trackVersion)box.textContent=err.name==='TimeoutError'||err instanceof TypeError||err instanceof SyntaxError?'Could not check project. Please try again.':err.message}
};
renderVariants();sampleSizes();
const initialStone=samples.find(s=>s.id===params.get('stone'))||samples[0];
if([...el('finishPro').options].some(o=>o.value===params.get('finish')))finishChoices.set(initialStone.id,params.get('finish'));
if(params.has('intensity')&&/^\d{1,3}$/.test(params.get('intensity'))){
 el('intensity').value=Math.min(100,Number(params.get('intensity')));
 el('intensityOut').value=el('intensity').value+'%';
}
setStone(initialStone);
const initialKind={trade:'Trade',booking:'Showroom'}[params.get('type')];
if(initialKind)el('requestKind').value=initialKind;
else restoreQuote(returningQuote);
requestKindChanged();
showView(params.get('code')?'tracking':initialKind?'request':params.get('view')||'design');
if(params.get('code')){
 el('trackCode').value=params.get('code');
 if(/^[a-f0-9]{32}$/i.test(params.get('code')))el('trackForm').requestSubmit();
}
