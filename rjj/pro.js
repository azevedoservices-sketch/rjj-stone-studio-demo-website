"use strict";
const $$=selector=>[...document.querySelectorAll(selector)], el=id=>document.getElementById(id);
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
const money=n=>usd.format(n);
const samples=[
 {id:'qzite',name:'Taj-style quartzite',material:'Quartzite',finish:'Natural movement',sample:true,crop:[0,0]},
 {id:'marble',name:'Calacatta-style marble',material:'Marble',finish:'Expressive veining',sample:true,crop:[1,0]},
 {id:'granite',name:'Black honed granite',material:'Granite',finish:'Deep mineral character',sample:true,crop:[0,1]},
 {id:'quartz',name:'Ivory engineered quartz',material:'Quartz',finish:'Clean consistency',sample:true,crop:[1,1]}
];
const rateGuide={Quartzite:110,Marble:100,Granite:75,Quartz:85};
const views=['design','showroom','estimate','request','tracking'];
const tabs=$$('[data-view]');
let activeView='';
function showView(name){
 if(!views.includes(name))name='design';
 if(activeView===name)return;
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
 history.replaceState(null,'',u);
 if(name==='showroom')loadSlabs();
 if(name==='estimate')calculate();
 if(name==='design'&&!sourceReady&&!photoLoading)loadPhoto('/assets/hero.webp',true);
}
tabs.forEach(b=>b.onclick=()=>showView(b.dataset.view));
const params=new URLSearchParams(location.search);
function download(name,blob){
 const a=document.createElement('a'),url=URL.createObjectURL(blob);
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function textDownload(name,text){download(name,new Blob([text],{type:'text/plain;charset=utf-8'}))}
const status=s=>el('designStatus').textContent=s;
const canvas=el('scene'),ctx=canvas.getContext('2d');
const layer=()=>document.createElement('canvas');
const original=layer(),shadows=layer(),concept=layer(),texture=layer();
const paint=concept.getContext('2d');
const sampleZones=[{label:'Waterfall face',points:[[.131,.547],[.328,.612],[.328,.999],[.131,.999]]}];
let zones=[],pending=[],tracing=false,selectedZone=-1,stone=samples[0],variants=[];
let photoVersion=0,stoneVersion=0,sourceReady=false,photoLoading=false,textureLoading=false;
let textureSheet,pattern,dirty=true,frame=0;
// The sample kitchen has a finished render per sample stone, so the whole island changes.
// Photos, traced surfaces and custom slabs use the texture pattern instead.
const renders=new Map();
let isSample=false,sampleRender=null,renderVersion=0;
const usesRender=()=>isSample&&!!stone.sample;
const hasPreview=()=>zones.length>0||usesRender();
const canCompare=()=>zones.length>0||!!sampleRender;
function syncSample(){
 const version=++renderVersion;sampleRender=null;
 const auto=sampleZones[0];
 if(usesRender())zones=zones.filter(z=>z!==auto);
 else if(isSample&&!zones.length)zones=[auto];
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
 const busy=photoLoading||textureLoading||!sourceReady;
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
 el('rotation').disabled=el('scale').disabled=!zones.length;
 el('patternNote').hidden=zones.length>0;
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
async function loadPhoto(url,sample){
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
  isSample=sample;zones=[];selectedZone=-1;pending=[];tracing=false;syncSample();
  el('reveal').value=0;
  el('sourceLabel').textContent=sample?'Sample kitchen · design illustration':'Your kitchen · private local photo';
  variants.forEach(v=>{if(v.url)URL.revokeObjectURL(v.url)});
  variants=[];renderVariants();renderZones();render();
  status(sample?'Sample loaded. Choose a stone or outline another surface.':'Photo loaded. Select Outline surface and tap its corners.');
 }catch(e){if(version===photoVersion)status(e.message)}
 finally{
  if(url.startsWith('blob:'))URL.revokeObjectURL(url);
  if(version===photoVersion){photoLoading=false;controls()}
 }
}
el('spacePhoto').onchange=()=>{const f=imageFile(el('spacePhoto'));if(f)loadPhoto(URL.createObjectURL(f),false)};
el('useSample').onclick=()=>loadPhoto('/assets/hero.webp',true);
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
 if(pattern&&zones.length){
  const angle=Number(el('rotation').value)*Math.PI/180;
  const scale=Number(el('scale').value)/100;
  const alpha=Number(el('intensity').value)/100;
  const shadow={Honed:.26,Leathered:.19,Polished:.13}[el('finishPro').value];
  for(const zone of zones){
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
   paint.restore();paint.globalCompositeOperation='multiply';paint.globalAlpha=shadow;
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
 status(tracing?'Tap at least three corners in order.':'Outline cancelled.');
};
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
 status(usesRender()?'Outlines cleared.':'Outlines cleared. Trace a surface to apply stone.');
};
function setStone(s,img=null){
 ++stoneVersion;textureLoading=false;
 stone=s;
 const crop=s.crop||samples.find(x=>x.material===s.material)?.crop||[0,0];
 if(img)useTexture(img,null);
 else if(textureSheet instanceof HTMLImageElement)useTexture(textureSheet,crop);
 else{pattern=null;ensureTextures().catch(e=>status(e.message))}
 el('chosenStone').textContent=s.name+(!s.sample&&!img?' · sample texture':'');
 $$('[data-stone]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.stone===s.id)));
 const estimate=el('estimateMaterial');
 if(estimate.value!==s.material){
  estimate.value=s.material;
  el('rate').value=rateGuide[s.material]??'';
 }
 if(el('reveal').value==='100')el('reveal').value=0;
 syncSample();calculate();controls();render();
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
 if(el(id+'Out'))el(id+'Out').textContent=el(id).value+(id==='rotation'?'°':'%');
 if(el('reveal').value==='100')el('reveal').value=0;
 changeMaterial();
}));
el('reveal').addEventListener('input',scheduleRender);
el('downloadImage').onclick=()=>{
 compose();
 concept.toBlob(b=>{if(b)download('RJJ-stone-concept.jpg',b);else status('Image could not be exported.')},'image/jpeg',.94);
};
function designBrief(){return ['RJJ STONE STUDIO · DESIGN BRIEF','Material: '+stone.name,'Finish: '+el('finishPro').value,'Edge: '+el('edgePro').value,'Outlined surfaces: '+([usesRender()?'Sample kitchen island':'',...zones.map(z=>z.label)].filter(Boolean).join(', ')||'None'),'Vein rotation: '+el('rotation').value+'°','Pattern scale: '+el('scale').value+'%','Material intensity: '+el('intensity').value+'%','Notes: '+(el('designNotes').value||'None'),'RJJ will confirm the slab, layout and installation details.'].join('\n')}
el('downloadSpec').onclick=()=>textDownload('RJJ-design-brief.txt',designBrief());
function renderVariants(){
 const box=el('variants');box.replaceChildren();
 variants.forEach((v,i)=>{
  const d=document.createElement('div');d.className='variant';
  const im=document.createElement('img');im.alt=v.name;
  const a=document.createElement('a');a.download='RJJ-concept-'+(i+1)+'.jpg';
  if(v.url){im.src=v.url;a.href=v.url;a.textContent='Download '+v.name}
  else{im.alt='';a.textContent='Saving…'}
  a.className='button outline';a.style.cssText='font-size:12px;width:100%;padding:7px;overflow-wrap:anywhere';
  const r=document.createElement('button');r.textContent='Remove';
  r.onclick=()=>{if(v.url)URL.revokeObjectURL(v.url);variants.splice(i,1);renderVariants()};
  d.append(im,a,r);box.append(d);
 });
 if(!variants.length)box.textContent='Your saved concepts will appear here.';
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
function makeRequest(kind,details){
 if(el('requestForm').querySelector('[type=submit]').disabled)return;
 clearReceipt();el('requestKind').value=kind;el('requestDetails').value=details||'';
 requestKindChanged();showView('request');window.scrollTo({top:0,behavior:'instant'});
}
el('quoteDesign').onclick=()=>makeRequest('Quote',designBrief());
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
['rate','waste','sinks','cutoutRate','extras'].forEach(id=>el(id).addEventListener('input',calculate));
el('estimateMaterial').onchange=()=>{
 const material=el('estimateMaterial').value;
 if(material!==stone.material&&rateGuide[material])setStone(samples.find(s=>s.material===material));
 else {el('rate').value=rateGuide[material]??'';calculate()}
};
function estimateBrief(){
 const x=calculate();if(!x)return '';
 return ['RJJ ILLUSTRATIVE ESTIMATE WORKSHEET','Material: '+el('estimateMaterial').value,'Measured area: '+x.area.toFixed(1)+' sq ft','Assumed rate: $'+x.rate.toFixed(2)+'/sq ft','Waste: '+el('waste').value+'%',...x.entries.map(a=>a.join(': ')),'Illustrative range: '+x.range,'RJJ will confirm measurements and final pricing.'].join('\n');
}
el('quoteEstimate').onclick=()=>{
 const text=estimateBrief();
 if(text)makeRequest('Quote',text+(stone.material===el('estimateMaterial').value?'\n\n'+designBrief():''));
};
el('downloadEstimate').onclick=()=>{const text=estimateBrief();if(text)textDownload('RJJ-estimate-worksheet.txt',text)};
function requestKindChanged(){
 const booking=el('requestKind').value==='Showroom';
 el('dateField').hidden=!booking;el('timeField').hidden=!booking;el('visitDatePro').required=booking;
}
el('requestKind').onchange=requestKindChanged;
const dateToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date());
el('visitDatePro').min=dateToday();
el('requestForm').addEventListener('input',clearReceipt);
el('requestForm').onsubmit=async e=>{
 e.preventDefault();
 const form=e.currentTarget,btn=form.querySelector('[type=submit]'),st=el('requestStatus');
 if(btn.disabled)return;
 clearReceipt();
 const f=new FormData(form),body=Object.fromEntries(f);body.consent=f.has('consent');
 if(!body.name.trim()||!body.details.trim()){st.textContent='Enter your name and project details.';return}
 if(body.kind==='Showroom'){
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
   b.onclick=()=>{el('trackCode').value=d.tracking;showView('tracking');el('trackForm').requestSubmit()};
   rec.append(tracking,b);
  }
  const a=document.createElement('a');a.href='tel:+17817690504';a.textContent='Call RJJ to follow up';rec.append(a);
  form.reset();requestKindChanged();
 }catch(err){st.textContent=err.name==='TimeoutError'||err instanceof TypeError||err instanceof SyntaxError?'Unable to confirm your request. Call RJJ before resubmitting.':err.message}
 finally{fields.forEach(x=>x.disabled=false)}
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
renderVariants();addRun(96,25);addRun(72,36);
const initialKind={trade:'Trade',booking:'Showroom'}[params.get('type')];
if(initialKind)el('requestKind').value=initialKind;
requestKindChanged();
showView(params.get('code')?'tracking':initialKind?'request':params.get('view')||'design');
if(params.get('code')){
 el('trackCode').value=params.get('code');
 if(/^[a-f0-9]{32}$/i.test(params.get('code')))el('trackForm').requestSubmit();
}
