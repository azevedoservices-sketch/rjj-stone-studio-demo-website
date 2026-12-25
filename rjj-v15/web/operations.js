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
const inProduction=status=>['Templating','Fabrication','Installation'].includes(status);
const inProgress=status=>!['Closed','Complete'].includes(status);
function showStats(){
 const stats=[
  ['Active requests',data.requests.filter(r=>inProgress(r.status)).length,'Active requests'],
  ['New inquiries',data.requests.filter(r=>r.status==='New').length,'New'],
  ['In production',data.requests.filter(r=>inProduction(r.status)).length,'In production'],
  ['Available slabs',data.slabs.filter(s=>s.availability==='Available').length,'inventory']
 ];
 const tiles=stats.map(([label,count,filter])=>{
  const button=document.createElement('button');button.type='button';button.className='stat';
  button.innerHTML='<small>'+label+'</small><strong>'+count+'</strong>';
  button.onclick=()=>{if(filter==='inventory'){selectTab('inventory');focusView(el('inventoryView'))}else showFiltered(filter)};
  return button;
 });
 el('stats').replaceChildren(...tiles);
}

// Preserve each card's open brief and pending edits when filters or tabs change.
const cards=new Map(),saving=new Set();
let revision=0,loading=false,savingSlab=false;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function requestCard(r){
 const phone=(r.phone||'').replace(/[^+\d]/g,'');
 const d=document.createElement('article');d.className='record';
 d.innerHTML='<div class="panel-head" style="padding:0;flex-wrap:wrap"><div><h3>'+esc(r.name)+'</h3><p class="muted">'+esc(r.kind)+' · '+new Date(r.created).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true})+' ET'+'</p></div><span class="status-chip">'+esc(r.status)+'</span></div><p class="muted">'+esc(r.email)+' · '+esc(r.phone||'No phone')+'</p><details><summary>Project brief</summary><pre>'+esc(r.details)+'</pre></details><div class="form-grid"><label class="field">Status<select>'+stages.map(s=>'<option '+(s===r.status?'selected':'')+'>'+s+'</option>').join('')+'</select></label><label class="field">Private next step<input maxlength="500" value="'+esc(r.next_action)+'" placeholder="e.g. template Jan 15 at 9 AM"></label></div><label class="field">Progress shared with the customer<textarea maxlength="500">'+esc(r.public_update)+'</textarea></label><div class="actions" style="padding:0;flex-wrap:wrap"><button class="gold save" type="button">Save progress</button><button class="outline copy" type="button">Copy tracking code</button><a class="button outline" href="mailto:'+encodeURIComponent(r.email).replace('%40','@')+'?subject='+encodeURIComponent('RJJ '+r.kind+' follow-up')+'">Draft email</a>'+ (phone?'<a class="button outline" href="tel:'+phone+'">Call</a>':'')+'</div><p class="muted feedback" role="status"></p>';
 const feedback=d.querySelector('.feedback'),button=d.querySelector('.save'),status=d.querySelector('select');
 const next=d.querySelector('input'),note=d.querySelector('textarea'),copy=d.querySelector('.copy');
 if(r.kind==='Showroom'){
  copy.hidden=true;
  note.closest('label').hidden=true;
 }
 const chip=d.querySelector('.status-chip');
 chip.toggleAttribute('data-new',r.status==='New');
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
   chip.textContent=r.status;chip.toggleAttribute('data-new',r.status==='New');
   if(r.status!=='New'){unseen.delete(r.id);renderUnseen()}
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
  const inTab=active==='booking'?r.kind==='Showroom':active==='trade'?r.kind==='Trade':true;
  const inStage=stage==='Active requests'?inProgress(r.status):stage==='In production'?inProduction(r.status):stage==='All statuses'||stage===r.status;
  const match=inTab&&inStage&&(!q||[r.id,r.name,r.email,r.phone,r.details,r.next_action].join(' ').toLowerCase().includes(q));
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
 for(const [id,card] of cards)if(!ids.has(id)){
  if(card.dirty()){data.requests.push(card.r);frag.append(card.d)}
  else cards.delete(id);
 }
 const empty=document.createElement('div');empty.id='requestEmpty';empty.className='panel';empty.textContent=data.requests.length?'No matching requests. Change your search or status filter.':'New inquiries will appear here as customers submit them.';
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
 loading=true;generation++;
 const version=revision;
 el('refresh').disabled=true;el('retryLoad').disabled=true;
 try{
  const updated=await api('/api/rjj/owner');
  if(version!==revision)return;
  data=updated;owner=true;el('opsStatus').textContent='';el('opsStatus').hidden=true;
  el('opsBody').hidden=false;el('retryLoad').hidden=true;el('signIn').hidden=true;el('signOut').hidden=false;
  loadCards();showStats();renderInventory();selectTab(active);
  inboxCursor=updated.cursor;
  setSyncState(true);showAlertOption();renderUnseen();
 }catch(err){
  if(version!==revision)return;
  if([401,403].includes(err.status)){
   lockWorkspace();
  }
  el('opsStatus').hidden=false;
  if(err.status!==403)el('opsStatus').textContent=owner?'Refresh failed. Showing the last saved records.':err.message;
  el('opsBody').hidden=!owner;el('retryLoad').hidden=owner||err.status===403;
 }finally{loading=false;el('refresh').disabled=false;el('retryLoad').disabled=false}
}
$$('[data-ops]').forEach(b=>b.onclick=()=>{
 el('searchRequests').value='';el('statusFilter').value='All statuses';selectTab(b.dataset.ops);
});
['Active requests','In production',...stages].forEach(s=>el('statusFilter').add(new Option(s,s)));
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
// Only request new rows. In-progress notes, selection, focus, filters and inventory
// drafts stay untouched while the desk checks the incoming queue.
let inboxCursor=0,polling=false,generation=0;
const unseen=new Set(),pageTitle=document.title;
const alertToggle=el('alertsToggle');
let alertsOn=false;
function focusView(target){
 target.tabIndex=-1;target.focus({preventScroll:true});
 target.scrollIntoView({block:'start',behavior:reducedMotion.matches?'instant':'smooth'});
}
function showFiltered(stage){
 el('searchRequests').value='';el('statusFilter').value=stage;selectTab('pipeline');
 if(stage==='New'){unseen.clear();renderUnseen()}
 focusView(el('requestsView'));
}
el('viewArrivals').onclick=()=>showFiltered('New');
function lockWorkspace(){
 generation++;owner=false;alertsOn=false;cards.clear();unseen.clear();data={requests:[],slabs:[]};
 el('opsBody').hidden=true;el('retryLoad').hidden=true;el('opsStatus').hidden=false;
 el('opsStatus').textContent='Sign in to open the workspace.';
 el('signIn').hidden=false;el('signOut').hidden=true;
 for(const id of ['records','inventoryList','stats','slabSaveStatus','listSummary'])el(id).replaceChildren();
 el('slabForm').reset();el('slabTitle').textContent='Add verified slab';el('searchRequests').value='';
 renderUnseen();
}
function setSyncState(online){
 const time=new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',hour12:true});
 el('inbox').toggleAttribute('data-stale',!online);
 el('syncStatus').textContent=online?'Inbox checked at '+time:'Connection interrupted. Retrying…';
}
function renderUnseen(){
 const count=unseen.size;
 el('inboxNotice').hidden=!count;
 el('arrivalCount').textContent=count?count+' new '+(count===1?'inquiry':'inquiries')+' since opening this desk.':'';
 document.title=(count?'('+count+') ':'')+pageTitle;
}
function showAlertOption(){
 const available=window.isSecureContext&&'Notification' in window&&typeof Notification.requestPermission==='function';
 alertToggle.hidden=!available;
 if(!available)return;
 if(Notification.permission!=='granted')alertsOn=false;
 alertToggle.setAttribute('aria-pressed',String(alertsOn));
 alertToggle.textContent=alertsOn?'Mute browser alerts':'Enable browser alerts';
 el('syncHelp').textContent=alertsOn?'Browser alerts are on for this tab. Keep it open to receive them.':'Keep this tab open to check for new requests every 30 seconds.';
}
alertToggle.onclick=async()=>{
 if(!owner||alertToggle.disabled)return;
 alertToggle.disabled=true;
 try{
  if(alertsOn){alertsOn=false;showAlertOption();return}
  const result=await Notification.requestPermission();
  if(!owner)return;
  alertsOn=result==='granted';showAlertOption();
  if(!alertsOn)el('syncHelp').textContent='Browser permission was not granted. New requests still appear here.';
 }catch{el('syncHelp').textContent='Browser alerts are unavailable. New requests still appear here.'}
 finally{alertToggle.disabled=false}
};
function showBrowserAlert(){
 if(!alertsOn||!owner)return;
 try{
  const n=new Notification('RJJ Marble & Granite',{
   tag:'rjj-new-requests',body:'A new inquiry is ready to review. Open your project desk.'
  });
  n.onclick=()=>{window.focus();n.close();if(owner)showFiltered('New')};
 }catch{
  alertsOn=false;showAlertOption();
  el('syncHelp').textContent='This browser cannot show alerts. New requests still appear here.';
 }
}
async function checkInbox(){
 if(!owner||loading||polling)return;
 const started=generation;
 polling=true;
 try{
  const feed=await api('/api/rjj/owner?after='+inboxCursor);
  if(started!==generation||!owner)return;
  const arrivals=feed.requests.filter(r=>!cards.has(r.id)).reverse();
  if(arrivals.length){
   const added=document.createDocumentFragment();
   let newLead=false;
   for(const row of arrivals){
    const card=requestCard(row);cards.set(row.id,card);added.append(card.d);
    if(row.status==='New'){unseen.add(row.id);newLead=true}
   }
   data.requests.unshift(...arrivals);el('records').prepend(added);
   showStats();filterRequests();renderUnseen();
   if(newLead)showBrowserAlert();
  }
  inboxCursor=feed.cursor;setSyncState(true);
 }catch(err){
  if(started!==generation)return;
  if([401,403].includes(err.status))lockWorkspace();
  else setSyncState(false);
 }finally{polling=false}
}
window.addEventListener('online',checkInbox);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkInbox()});
setInterval(checkInbox,30000);
el('signIn').onsubmit=async event=>{
 event.preventDefault();
 const form=event.currentTarget,key=el('ownerKey'),st=el('signInStatus'),button=form.querySelector('[type=submit]');
 if(button.disabled)return;
 button.disabled=true;st.textContent='';
 try{
  await post('/api/rjj/login',{key:key.value});
  key.value='';await refresh();
  if(owner)focusView(el('opsBody'));
 }catch(err){st.textContent=err.status?err.message:'Could not reach the workspace. Check your connection and try again.';key.focus()}
 finally{button.disabled=false}
};
el('signOut').onclick=async()=>{
 if([...cards.values()].some(c=>c.dirty())&&!confirm('Sign out and discard unsaved notes?'))return;
 const button=el('signOut');button.disabled=true;
 try{await post('/api/rjj/logout',{});lockWorkspace();el('ownerKey').focus()}
 catch{el('opsStatus').hidden=false;el('opsStatus').textContent='Sign out could not be confirmed. Check your connection and try again.'}
 finally{button.disabled=false}
};
refresh();
