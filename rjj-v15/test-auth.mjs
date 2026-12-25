// Owner sign-in. Every check runs against the built worker with in-memory storage.
import {DatabaseSync} from 'node:sqlite';import fs from 'node:fs';import assert from 'node:assert/strict';
import worker from './dist/server/index.js';import {ASSETS} from './test-assets.mjs';
const sql=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+f,'utf8'));
const DB={prepare(q){const wrap=(args=[])=>({bind:(...a)=>wrap(a),first:async()=>sql.prepare(q).get(...args)||null,all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>sql.prepare(q).run(...args)});return wrap()}};
const KEY='correct-horse-battery-staple-42',env={DB,ASSETS,RJJ_OWNER_KEY:KEY,STONE_RATE_SALT:'test-only-in-memory-salt'},origin='https://rjj.test';
let tests=0;const check=(v,msg)=>{assert.ok(v,msg);tests++};
const call=(path,{body,headers={},e=env,source=origin}={})=>worker.fetch(new Request(origin+path,body===undefined?{headers}:{method:'POST',headers:{origin:source,'content-type':'application/json',...headers},body:JSON.stringify(body)}),e);
const login=(key,ip='192.0.2.1',extra={})=>call('/api/rjj/login',{body:{key},headers:{'cf-connecting-ip':ip},...extra});
const cookieOf=r=>r.headers.get('set-cookie').split(';')[0];
const desk=(cookie,e=env)=>call('/api/rjj/owner',{headers:cookie?{cookie}:{},e});

// The platform headers version 14 trusted are ordinary client input on any other host.
for(const e of [env,{...env,RJJ_OWNER_EMAIL:'owner@rjj.test',VISION_ADMIN_EMAIL:'owner@rjj.test'}])
 check((await call('/api/rjj/owner',{headers:{'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@rjj.test'},e})).status===403,'forged platform identity refused');
check((await desk()).status===403,'anonymous refused');
for(const bad of ['wrong-key-that-is-long-enough',KEY.toUpperCase(),KEY.slice(0,-1),'',null,{},['x'],'x'.repeat(5000)])check([400,401].includes((await login(bad,'192.0.2.50')).status),'bad key refused');
check((await login(KEY,'192.0.2.2',{source:'https://evil.test'})).status===403,'cross-origin sign-in refused');
const ok=await login(KEY);check(ok.status===200,'sign in');
const set=ok.headers.get('set-cookie');
check(set.startsWith('__Host-rjj_owner=')&&/; Path=\//.test(set)&&/; Secure/.test(set)&&/; HttpOnly/.test(set)&&/; SameSite=Strict/.test(set)&&!/Domain/i.test(set),'cookie attributes');
check(!(await ok.text()).includes(cookieOf(ok).split('=')[1]),'token never in the body');
const cookie=cookieOf(ok);
check((await desk(cookie)).status===200,'session opens the desk');
check((await desk('theme=dark; '+cookie+'; other=1')).status===200,'session found among other cookies');
check((await (await call('/api/rjj/session',{headers:{cookie}})).json()).owner===true,'session endpoint');
check((await (await call('/api/rjj/session')).json()).owner===false,'session endpoint anonymous');
const stored=JSON.stringify(sql.prepare('SELECT * FROM rjj_sessions').all());
check(!stored.includes(cookie.split('=')[1])&&!stored.includes(KEY),'database holds no usable token or key');
for(const forged of ['__Host-rjj_owner=','__Host-rjj_owner='+'a'.repeat(64),'__Host-rjj_owner='+JSON.parse(stored)[0].token_hash,'rjj_owner='+cookie.split('=')[1],cookie+'0'])check((await desk(forged)).status===403,'forged cookie refused');
check((await call('/api/rjj/slab',{body:{name:'x'},headers:{cookie},source:'https://evil.test'})).status===400,'cross-site write refused with a live session');
check((await call('/api/rjj/login')).status===405,'sign in is POST only');
// Second device, sign-out, expiry and key rotation.
const second=cookieOf(await login(KEY,'192.0.2.3'));check(second!==cookie,'sessions are unique');
const out=await call('/api/rjj/logout',{body:{},headers:{cookie}});check(out.ok&&/Max-Age=0/.test(out.headers.get('set-cookie')),'sign out clears cookie');
check((await desk(cookie)).status===403,'signed-out session is dead on the server');check((await desk(second)).status===200,'other device stays signed in');
check((await desk(second,{...env,RJJ_OWNER_KEY:'a-brand-new-owner-key-2027'})).status===403,'changing the key ends every session');
sql.prepare('UPDATE rjj_sessions SET expires=1').run();check((await desk(second)).status===403,'expired session refused');
await login(KEY,'192.0.2.4');check(sql.prepare('SELECT count(*) n FROM rjj_sessions').get().n===1,'expired sessions are removed');
// Fails closed when it is not configured safely.
for(const e of [{...env,RJJ_OWNER_KEY:undefined},{...env,RJJ_OWNER_KEY:'short'},{...env,STONE_RATE_SALT:undefined}]){const r=await login(e.RJJ_OWNER_KEY??'',undefined,{e});check(r.status===503&&!r.headers.get('set-cookie'),'unsafe setup disables sign-in')}
// Guessing.
for(let i=0;i<10;i++)await login('guess-number-'+i,'192.0.2.99');
check((await login('guess-again','192.0.2.99')).status===429,'repeated guesses blocked');
check((await login(KEY,'192.0.2.99')).status===429,'block applies to the correct key too');
check((await login(KEY,'192.0.2.100')).status===200,'other visitors unaffected');
check(!sql.prepare('SELECT bucket FROM stone_usage').all().some(x=>x.bucket.includes('192.0.2')),'no raw addresses stored');
check(!/oai-/.test(fs.readFileSync('dist/server/index.js','utf8')),'no platform identity left in the worker');
const page=await call('/');check(page.status===200&&/frame-ancestors 'self'/.test(page.headers.get('content-security-policy')),'homepage keeps security headers');
check((await call('/_headers')).status===404,'header rules are not served');
console.log(tests+' owner sign-in checks passed.');
