const rqKinds=['Quote','Showroom','Trade','Project'];
const rqStatuses=['New','Contacted','Consultation','Quoted','Approved','Templating','Fabrication','Installation','Complete','Closed'];
const slabKinds=['Quartzite','Marble','Granite','Quartz','Other'];
const slabStates=['Available','Reserved','Sold','On order','Verify availability'];
const rowText=(x,max=200)=>typeof x==='string'?x.trim().slice(0,max):'';
const uuid=()=>crypto.randomUUID();
const invalidText=(payload,fields)=>Object.entries(fields).some(([k,n])=>payload[k]!=null&&(typeof payload[k]!=='string'||payload[k].trim().length>n));
const isOwner=(req,env)=>!!(req.headers.get('oai-authenticated-user-id')&&env.RJJ_OWNER_EMAIL&&req.headers.get('oai-authenticated-user-email')?.toLowerCase()===env.RJJ_OWNER_EMAIL.toLowerCase());
async function readJSON(req,max=18000){
 if(!vOrigin(req))throw new Error('Origin not allowed');
 if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw Error('JSON required');
 const reader=req.body?.getReader();if(!reader)throw Error('Missing body');const chunks=[];let n=0;
 while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max){await reader.cancel();throw Error('Request too large')}chunks.push(value)}
 return JSON.parse(await new Blob(chunks).text());
}
// Quotas use the existing counter table, distinct from the visualizer's counters.
// No contact details or raw visitor addresses are stored in rate-limit keys.
async function allowInquiry(req,env,email){
 const now=Math.floor(Date.now()/1000),window=Math.floor(now/600),expires=now+1200;
 const prefix='inquiry:'+window+':';
 // A local preview can lack secrets. Keep the shared cap without hashing PII with a public key.
 if(!env.STONE_RATE_SALT)return reserve(env,prefix+'all',expires,250);
 const user=req.headers.get('oai-authenticated-user-id');
 const address=req.headers.get('cf-connecting-ip');
 const limit=async (key,max)=>{
  const digest=await vHmac(env.STONE_RATE_SALT,prefix+key);
  return reserve(env,prefix+digest,expires,max);
 };
 await env.DB.prepare('DELETE FROM stone_usage WHERE expires < ?').bind(now).run();
 if(address&&!await limit('visitor:'+address,30))return false;
 if(user&&!await limit('account:'+user,12))return false;
 if(!await limit('contact:'+email.toLowerCase(),8))return false;
 return reserve(env,prefix+'all',expires,250);
}
async function ops(req,env,path){
 if(!env.DB)return vFail('Workspace storage is unavailable.',503);
 const owner=isOwner(req,env),signed=!!req.headers.get('oai-authenticated-user-id');
 if(path==='/api/rjj/session')return json({owner,signed});
 if(path==='/api/rjj/slabs'&&req.method==='GET'){
  const rows=await env.DB.prepare("SELECT id,name,material,dimensions,finish,availability,notes,photo,updated FROM rjj_slabs WHERE availability <> 'Sold' ORDER BY updated DESC LIMIT 100").all();return json({items:rows.results||[]});
 }
 if(path.startsWith('/api/rjj/slab-image/')&&req.method==='GET'){
  const key=path.split('/').pop();if(!/^[\w-]{36}\.jpg$/.test(key)||!env.BUCKET)return vFail('No image.',404);
  const obj=await env.BUCKET.get(key);return obj?new Response(obj.body,{headers:{...noStore,'content-type':'image/jpeg'}}):vFail('No image.',404);
 }
 if(path==='/api/rjj/track'&&req.method==='GET'){
  const token=(new URL(req.url).searchParams.get('code')||'').trim().toLowerCase();if(!/^[a-f0-9]{32}$/.test(token))return vFail('Enter a valid tracking code.',400);
  const row=await env.DB.prepare('SELECT status,public_update,updated FROM rjj_requests WHERE tracking=? AND kind IN (\'Quote\',\'Project\',\'Trade\')').bind(token).first();return row?json({project:row}):vFail('Tracking code not found.',404);
 }
 if(path==='/api/rjj/request'&&req.method==='POST'){
  const x=await readJSON(req),kind=rowText(x.kind,30),name=rowText(x.name,100),email=rowText(x.email,160),phone=rowText(x.phone,50),details=rowText(x.details,6000);
  if(invalidText(x,{kind:30,name:100,email:160,phone:50,details:6000}))return vFail('Your request exceeds the field limits. Shorten the details or contact information and try again.');
  if(x.website||/[\u0000-\u001f\u007f]/.test(name+phone+email)||details.includes('\0'))return vFail('Check your contact details and try again.');
  if(!rqKinds.includes(kind)||!name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!details||x.consent!==true)return vFail('Complete the required fields and confirm consent.');
  if(!owner&&!await allowInquiry(req,env,email))return vFail('Too many requests. Wait 10 minutes or call RJJ at (781) 769-0504.',429);
  const id=uuid(),tracking=crypto.randomUUID().replaceAll('-',''),now=new Date().toISOString();
  await env.DB.prepare('INSERT INTO rjj_requests(id,kind,status,name,email,phone,details,created,updated,tracking) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,kind,'New',name,email,phone,details,now,now,tracking).run();
  return json({ok:true,id,tracking,kind},201);
 }
 if(!owner)return vFail('Owner access required.',403);
 if(path==='/api/rjj/owner'&&req.method==='GET'){
  // This feed remains behind the very same owner check as the full workspace.
  // Row IDs order simultaneous arrivals, independent of status edits or clock skew.
  const after=new URL(req.url).searchParams.get('after');
  if(after!==null){
   if(!/^\d{1,16}$/.test(after)||!Number.isSafeInteger(Number(after)))return vFail('Invalid inbox position.');
   const {results}=await env.DB.prepare('SELECT rowid AS arrival,* FROM rjj_requests WHERE rowid > ? ORDER BY rowid LIMIT 50').bind(Number(after)).all();
   return json({requests:results,cursor:results.at(-1)?.arrival??Number(after)});
  }
  const [requests,slabs]=await Promise.all([env.DB.prepare('SELECT rowid AS arrival,* FROM rjj_requests ORDER BY updated DESC,rowid DESC LIMIT 300').all(),env.DB.prepare('SELECT * FROM rjj_slabs ORDER BY updated DESC LIMIT 150').all()]);const current=requests.results||[];
  return json({requests:current,slabs:slabs.results||[],photoStorage:!!env.BUCKET,cursor:Math.max(0,...current.map(r=>r.arrival))});
 }
 if(path==='/api/rjj/update-request'&&req.method==='POST'){
  const x=await readJSON(req);if(!rqStatuses.includes(x.status)||!rowText(x.id,50))return vFail('Invalid status or request.');
  if(invalidText(x,{next_action:500,public_update:500}))return vFail('Keep each update to 500 characters or fewer.');
  const updated=new Date().toISOString();
  const row=await env.DB.prepare('UPDATE rjj_requests SET status=?,next_action=COALESCE(?,next_action),public_update=COALESCE(?,public_update),updated=? WHERE id=? AND (? IS NULL OR updated=?) RETURNING updated')
    .bind(x.status,x.next_action==null?null:rowText(x.next_action,500),x.public_update==null?null:rowText(x.public_update,500),updated,x.id,x.previousUpdated??null,x.previousUpdated??null).first();
  if(!row){
   const exists=await env.DB.prepare('SELECT id FROM rjj_requests WHERE id=?').bind(x.id).first();
   return exists?vFail('This request changed elsewhere. Copy your notes and refresh to review the latest update.',409):vFail('Request not found.',404);
  }
  return json({ok:true,updated:row.updated});
 }
 if(path==='/api/rjj/slab'&&req.method==='POST'){
  const x=await readJSON(req),id=rowText(x.id,40)||uuid(),name=rowText(x.name,120),material=rowText(x.material,20),dimensions=rowText(x.dimensions,100),finish=rowText(x.finish,80),availability=rowText(x.availability,30),notes=rowText(x.notes,1000);
  if(invalidText(x,{id:40,name:120,material:20,dimensions:100,finish:80,availability:30,notes:1000}))return vFail('Slab details exceed the field limits.');
  if(!name||!slabKinds.includes(material)||!slabStates.includes(availability)||!/^[\w-]{36}$/.test(id))return vFail('Provide a valid slab name, type and availability.');
  const saved=await env.DB.prepare('INSERT INTO rjj_slabs(id,name,material,dimensions,finish,availability,notes,updated) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,material=excluded.material,dimensions=excluded.dimensions,finish=excluded.finish,availability=excluded.availability,notes=excluded.notes,updated=excluded.updated WHERE ? IS NULL OR rjj_slabs.updated=? RETURNING *')
    .bind(id,name,material,dimensions,finish,availability,notes,new Date().toISOString(),x.previousUpdated??null,x.previousUpdated??null).first();
  if(!saved)return vFail('This slab changed elsewhere. Copy any edits and reopen the latest record.',409);
  return json({ok:true,id,slab:saved});
 }
 if(path==='/api/rjj/slab-photo'&&req.method==='POST'){
  if(!env.BUCKET)return vFail('Photo storage is unavailable.',503);
  const result=await vForm(req,2100000);if(result.error)return result.error;const f=result.form,id=vText(f,'id',50);
  if(!/^[\w-]{36}$/.test(id)||!await env.DB.prepare('SELECT id FROM rjj_slabs WHERE id=?').bind(id).first())return vFail('Unknown slab.',404);
  const image=await vImage(f.get('photo'),2*1024*1024,2400);if(!image||image.type!=='image/jpeg')return vFail('Use a valid JPEG under 2 MB.');
  const key=id+'.jpg';await env.BUCKET.put(key,image.blob,{httpMetadata:{contentType:'image/jpeg'}});
  const saved=await env.DB.prepare('UPDATE rjj_slabs SET photo=?,updated=? WHERE id=? RETURNING *').bind(key,new Date().toISOString(),id).first();return json({ok:true,slab:saved});
 }
 return vFail('Endpoint not found.',404);
}
