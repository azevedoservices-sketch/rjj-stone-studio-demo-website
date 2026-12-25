import {DatabaseSync} from 'node:sqlite';import fs from 'node:fs';import assert from 'node:assert/strict';import worker from './dist/server/index.js';import {ASSETS} from './test-assets.mjs';
const sql=new DatabaseSync(':memory:');sql.exec(fs.readFileSync('drizzle/0000_stone_usage.sql','utf8'));
const DB={prepare(q){const wrap=(args=[])=>({bind:(...a)=>wrap(a),first:async()=>sql.prepare(q).get(...args)||null,run:async()=>sql.prepare(q).run(...args)});return wrap()}};
const env={DB,STONE_AI_MODE:'live',STONE_RATE_SALT:'mock-test-salt',CLOUDFLARE_AI_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_AI_TOKEN:'mock-test-token'};
const host='https://rjj.example.test';const req=(path,options)=>new Request(host+path,options);const data=fs.readFileSync('tests/qa-reference.jpg');
function form(over={}){const f=new FormData();for(const [key,val] of Object.entries({photo:new Blob([data],{type:'image/jpeg'}),consent:'yes',space:'Kitchen countertops',surface:'Island only',material:'qzite',finish:'Honed',notes:'Subtle gold veining',...over}))f.set(key,val);return f}
const reqGen=(f,origin=host)=>req('/api/stone/generate',{method:'POST',headers:{origin,'cf-connecting-ip':'192.0.2.7'},body:f});
let calls=0;
globalThis.fetch=async (url,options)=>{calls++;assert.match(url,/flux-2-klein-4b$/);assert.equal(options.headers.Authorization,'Bearer mock-test-token');assert.match(options.body.get('prompt'),/Preserve exact camera position/);assert.match(options.body.get('prompt'),/Island only/);assert.equal(options.body.get('input_image_0').type,'image/jpeg');return new Response(fs.readFileSync('web/assets/concept-marble.webp'),{headers:{'content-type':'image/webp'}})};
let tests=0;const check=(v,msg)=>{assert.ok(v,msg);tests++};
check((await worker.fetch(req('/'),{ASSETS})).status===200,'homepage');check((await ASSETS.fetch(req('/live-studio.js'))).status===200,'JS');check((await ASSETS.fetch(req('/assets/film-macro.webp'))).status===200,'film asset');check((await worker.fetch(req('/nope'),{ASSETS})).status===404,'404');
check(!(await (await worker.fetch(req('/api/stone/status'),{})).json()).available,'unconfigured service');check((await worker.fetch(reqGen(form()),{})).status===503,'unconfigured refuses generation');
check((await (await worker.fetch(req('/api/stone/status'),env)).json()).available,'configured status');
check((await worker.fetch(reqGen(form(),'https://other.test'),env)).status===403,'origin');
check((await worker.fetch(reqGen(form({consent:'no'})),env)).status===400,'consent');
check((await worker.fetch(reqGen(form({material:'invalid'})),env)).status===400,'material validate');
check((await worker.fetch(reqGen(form({photo:new Blob(['fake'],{type:'image/jpeg'})})),env)).status===400,'signature validate');
check((await worker.fetch(reqGen(form({notes:'x'.repeat(401)})),env)).status===400,'length validate');check(calls===0,'no provider calls for rejected requests');
let result=await worker.fetch(reqGen(form()),env);check(result.status===200,'fixture provider success');check(result.headers.get('content-type')==='image/webp','image format');check(result.headers.get('cache-control')==='no-store','private result');check((await result.arrayBuffer()).byteLength>1000,'image bytes');
for(let i=0;i<4;i++)check((await worker.fetch(reqGen(form()),env)).status===200,'within quota '+i);
check((await worker.fetch(reqGen(form()),env)).status===429,'quota');check(calls===5,'no call after quota');
check(sql.prepare('SELECT count(*) n FROM stone_usage').get().n===2,'only quota buckets stored');
const page=await (await worker.fetch(req('/'),{ASSETS})).text();
check(page.includes('https://www.instagram.com/rjjmarbleandgranite/'),'verified profile linked');
for(const id of ['DhDPEyDiNfk','Dg-FhQWiW6P','DgxNg3DkYst','DgkVjBKCvug','Dghwv35jYU9','DgcnJ8oDVH5','DgFb_n5Gqgz']){
 const response=await ASSETS.fetch(req('/assets/instagram/'+id+'.jpg'));check(response.ok&&response.headers.get('content-type')==='image/jpeg','authentic image served '+id);
 const bytes=Buffer.from(await response.arrayBuffer());check(bytes.equals(fs.readFileSync('web/assets/instagram/'+id+'.jpg')),'original image bytes preserved '+id);
 check(page.includes('https://www.instagram.com/rjjmarbleandgranite/p/'+id+'/'),'original post linked '+id);
}
// Every page has its own address, title and opening section.
for(const [path,name,title] of [['/materials','materials','Materials |'],['/projects','projects','Projects |'],['/craft','craft','Our craft |'],['/visit','visit','Visit |']]){
 const r=await worker.fetch(req(path),{ASSETS}),html=await r.text();
 check(r.status===200,'page '+path);check(html.includes('<title>'+title),'title '+path);check(html.includes('<body data-page="'+name+'"'),'opening page '+path);check(/noindex/.test(html),'noindex '+path);
}
check((await worker.fetch(req('/no-such-page'),{ASSETS})).status===404,'unknown page is 404');
console.log(tests+' server checks passed; provider transport simulated (not live).');
