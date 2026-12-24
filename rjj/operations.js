"use strict";
const el=id=>document.getElementById(id),$$=s=>[...document.querySelectorAll(s)];
const stages=['New','Contacted','Consultation','Quoted','Approved','Templating','Fabrication','Installation','Complete','Closed'];
let data={requests:[],slabs:[]},active='pipeline',owner=false;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(path,opts){
 let r,j;
 try{
  r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout?.(30000),...opts});
  j=await r.json();
 }catch(err){
  if(err.name==='TimeoutError'||err instanceof TypeError)throw Error(opts?.method==='POST'?'Could not confirm the save. Refresh and check the record before retrying.':'Unable to reach the workspace. Please try again.');
  throw Object.assign(Error('Workspace returned an unexpected response.'),{status:r?.status});
 }
 if(!r.ok)throw Object.assign(Error(j.error||'Request failed.'),{status:r.status});
 return j;
}
function post(path,x){return api(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(x)})}
function showStats(){const live=data.requests.filter(r=>!['Closed','Complete'].includes(r.status));const numbers=[['Active requests',live.length],['New inquiries',live.filter(x=>x.status==='New').length],['In production',live.filter(x=>['Approved','Templating','Fabrication','Installation'].includes(x.status)).length],['Available slabs',data.slabs.filter(x=>x.availability==='Available').length]];el('stats').innerHTML=numbers.map(([k,v])=>'<div class="stat"><small>'+k+'</small><strong>'+v+'</strong></div>').join('')}

// Preserve each card's open brief and pending edits when filters or tabs change.
const cards=new Map(),saving=new Set();
let revision=0,loading=false,savingSlab=false;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function requestCard(r){
 const phone=(r.phone||'').replace(/[^+\d]/g,'');
 const d=document.createElement('article');d.className='record';
 d.innerHTML='<div class="panel-head" style="padding:0;flex-wrap:wrap"><div><h3>'+esc(r.name)+'</h3><p class="muted">'+esc(r.kind)+' · '+new Date(r.created).toLocaleString()+'</p></div><span class="status-chip">'+esc(r.status)+'</span></div><p class="muted">'+esc(r.email)+' · '+esc(r.phone||'No phone')+'</p><details><summary>Project brief</summary><pre>'+esc(r.details)+'</pre></details><div class="form-grid"><label class="field">Status<select>'+stages.map(s=>'<option '+(s===r.status?'selected':'')+'>'+s+'</option>').join('')+'</select></label><label class="field">Next action / schedule<input maxlength="500" value="'+esc(r.next_action)+'" placeholder="e.g. template Jan 15 at 9 AM"></label></div><label class="field">Customer-facing progress update<textarea maxlength="500">'+esc(r.public_update)+'</textarea></label><div class="actions" style="padding:0;flex-wrap:wrap"><button class="gold save" type="button">Save progress</button><button class="outline copy" type="button">Copy tracking code</button><a class="button outline" href="mailto:'+encodeURIComponent(r.email).replace('%40','@')+'?subject='+encodeURIComponent('RJJ '+r.kind+' follow-up')+'">Draft email</a>'+ (phone?'<a class="button outline" href="tel:'+phone+'">Call</a>':'')+'</div><p class="muted feedback" role="status"></p>';
 const feedback=d.querySelector('.feedback'),button=d.querySelector('.save'),status=d.querySelector('select');
 const next=d.querySelector('input'),note=d.querySelector('textarea'),copy=d.querySelector('.copy');
 if(r.kind==='Showroom'){
  copy.hidden=true;
  note.closest('label').hidden=true;
 }
 const draft=()=>({status:status.value,next_action:next.value.trim(),public_update:note.value.trim()});
 const dirty=()=>Object.entries(draft()).some(([k,v])=>r[k]!==v);
 d.oninput=()=>{feedback.textContent=dirty()?'Unsaved changes':''};
 button.onclick=async()=>{
  if(saving.has(r.id)||!owner)return;
  const updates=draft();
  const fields=[status,next,note,button];fields.forEach(n=>n.disabled=true);
  saving.add(r.id);revision++;feedback.textContent='Saving…';
  try{
   const result=await post('/api/rjj/update-request',{id:r.id,...updates,previousUpdated:r.updated});
   Object.assign(r,updates,{updated:result.updated});
   d.querySelector('.status-chip').textContent=r.status;
   feedback.textContent='Saved.';
   showStats();filterRequests();
  }catch(err){feedback.textContent=err.message}
  finally{saving.delete(r.id);fields.forEach(n=>n.disabled=false)}
 };
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(r.tracking);feedback.textContent='Tracking code copied.'}catch{feedback.textContent='Tracking code: '+r.tracking}};
 return {d,dirty,r};
}
function filterRequests(){
 const q=el('searchRequests').value.trim().toLowerCase(),stage=el('statusFilter').value;
 let count=0;
 for(const {r,d} of cards.values()){
  const inTab=active==='booking'?r.kind==='Showroom':active==='trade'?r.kind==='Trade':r.kind!=='Showroom';
  const match=inTab&&(stage==='All statuses'||stage===r.status)&&(!q||[r.id,r.name,r.email,r.phone,r.details,r.next_action].join(' ').toLowerCase().includes(q));
  if(d.hidden===match)d.hidden=!match;
  if(match)count++;
 }
 el('listSummary').textContent=count+' matching request'+(count===1?'':'s');
 el('requestEmpty').hidden=count!==0;
}
function loadCards(){
 const frag=document.createDocumentFragment(),ids=new Set();
 data.requests=data.requests.map(r=>{
  ids.add(r.id);
  const card=cards.get(r.id);
  if(!card||card.r.updated!==r.updated){
   if(card&&card.dirty()){
    card.d.querySelector('.feedback').textContent='Updated elsewhere. Copy your notes before reloading this page.';
   }else cards.set(r.id,requestCard(r));
  }
  const current=cards.get(r.id);frag.append(current.d);return current.r;
 });
 for(const id of cards.keys())if(!ids.has(id))cards.delete(id);
 const empty=document.createElement('div');empty.id='requestEmpty';empty.className='panel';empty.textContent='No matching requests.';
 frag.append(empty);el('records').replaceChildren(frag);
 filterRequests();
}
function editSlab(s){
 if(savingSlab)return;
 const f=el('slabForm');
 for(const k of ['id','name','material','dimensions','finish','availability','notes'])f.elements[k].value=s[k]||'';
 f.dataset.updated=s.updated;
 el('inventoryPhoto').value='';el('slabTitle').textContent='Edit '+s.name;el('slabSaveStatus').textContent='';
 if(f.getBoundingClientRect().top<0)f.scrollIntoView({behavior:reducedMotion.matches?'instant':'smooth',block:'start'});
}
function renderInventory(){
 const box=el('inventoryList'),frag=document.createDocumentFragment();
 for(const s of data.slabs){
  const d=document.createElement('div');d.className='inventory-item';
  if(s.photo){
   const im=document.createElement('img');im.loading='lazy';im.decoding='async';
   im.src='/api/rjj/slab-image/'+encodeURIComponent(s.photo)+'?v='+encodeURIComponent(s.updated);
   im.alt=s.name;d.append(im);
  }
  const p=document.createElement('p');p.textContent=s.name+' · '+s.material+' · '+s.availability;
  const q=document.createElement('p');q.className='muted';q.textContent=[s.dimensions,s.finish].filter(Boolean).join(' · ');
  const b=document.createElement('button');b.textContent='Edit slab';b.onclick=()=>editSlab(s);
  d.append(p,q,b);frag.append(d);
 }
 box.replaceChildren(frag);
 if(!data.slabs.length)box.textContent='No verified slabs added yet.';
}
function selectTab(name){
 active=name;
 for(const b of $$('[data-ops]'))b.setAttribute('aria-pressed',String(b.dataset.ops===name));
 el('requestsView').hidden=name==='inventory';el('inventoryView').hidden=name!=='inventory';
 if(name!=='inventory')filterRequests();
}
async function refresh(){
 if(loading||savingSlab||saving.size)return;
 loading=true;
 const version=revision;
 el('refresh').disabled=true;el('retryLoad').disabled=true;
 try{
  const updated=await api('/api/rjj/owner');
  if(version!==revision)return;
  data=updated;owner=true;el('opsStatus').textContent='';el('opsStatus').hidden=true;
  el('opsBody').hidden=false;el('retryLoad').hidden=true;
  loadCards();showStats();renderInventory();selectTab(active);
 }catch(err){
  if(version!==revision)return;
  if([401,403].includes(err.status)){
   owner=false;cards.clear();data={requests:[],slabs:[]};el('records').replaceChildren();el('inventoryList').replaceChildren();el('slabForm').reset();
  }
  el('opsStatus').hidden=false;
  el('opsStatus').textContent=owner?'Refresh failed. Showing the last saved records.':err.message;
  el('opsBody').hidden=!owner;el('retryLoad').hidden=owner||err.status===403;
 }finally{loading=false;el('refresh').disabled=false;el('retryLoad').disabled=false}
}
$$('[data-ops]').forEach(b=>b.onclick=()=>selectTab(b.dataset.ops));
stages.forEach(s=>el('statusFilter').add(new Option(s,s)));
el('searchRequests').oninput=filterRequests;el('statusFilter').onchange=filterRequests;
el('refresh').onclick=el('retryLoad').onclick=refresh;
el('newSlab').onclick=()=>{
 const f=el('slabForm');f.reset();f.elements.id.value='';delete f.dataset.updated;
 el('slabTitle').textContent='Add verified slab';el('slabSaveStatus').textContent='';
};
async function compressedJPEG(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024)throw Error('Use a JPEG, PNG or WebP under 20 MB.');const u=URL.createObjectURL(file);try{const img=new Image();img.src=u;await img.decode();const r=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*r);c.height=Math.round(img.naturalHeight*r);if(Math.min(c.width,c.height)<32)throw Error('Choose a larger photo.');const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);return await new Promise((resolve,reject)=>c.toBlob(b=>b&&b.size<2*1024*1024?resolve(b):reject(Error('Choose a smaller photo.')),'image/jpeg',.83))}finally{URL.revokeObjectURL(u)}}

el('slabForm').onsubmit=async event=>{
 event.preventDefault();
 if(!owner||savingSlab)return;
 const f=event.currentTarget,st=el('slabSaveStatus');
 const file=el('inventoryPhoto').files[0],payload=Object.fromEntries(new FormData(f));
 if(f.dataset.updated)payload.previousUpdated=f.dataset.updated;
 if(file&&!data.photoStorage){st.textContent='Photo storage is unavailable. Remove the photo to save details only.';return}
 savingSlab=true;revision++;
 const fields=[...f.elements,...$$('#inventoryList button')];
 fields.forEach(n=>n.disabled=true);st.textContent='Saving slab…';
 let saved;
 try{
  const photo=file?await compressedJPEG(file):null;
  const result=await post('/api/rjj/slab',payload);
  saved=result.slab;f.elements.id.value=result.id;
  if(photo){
   const body=new FormData();body.set('id',result.id);body.set('photo',photo,'slab.jpg');
   const response=await api('/api/rjj/slab-photo',{method:'POST',body});
   saved=response.slab;
  }
  st.textContent=saved.availability==='Sold'?'Sold slab saved and removed from the showroom.':'Slab saved to showroom.';
  el('inventoryPhoto').value='';
 }catch(err){
  st.textContent=(saved?'Slab details saved. Photo update failed. ':'')+err.message;
 }finally{
  fields.forEach(n=>n.disabled=false);savingSlab=false;
  if(saved){
   f.dataset.updated=saved.updated;el('slabTitle').textContent='Edit '+saved.name;
   data.slabs=[saved,...data.slabs.filter(s=>s.id!==saved.id)];
   renderInventory();showStats();
  }
 }
};
refresh();
