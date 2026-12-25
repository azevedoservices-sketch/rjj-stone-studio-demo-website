// Owner sign-in for the project desk. One long key, held as an encrypted secret, opens a
// random session kept in an HttpOnly cookie. The database stores only a hash of that session.
const SESSION_COOKIE='__Host-rjj_owner',SESSION_DAYS=7,KEY_MIN=20;
// Without a strong key and a salt for the guess limit, sign-in stays closed.
const authReady=env=>typeof env.RJJ_OWNER_KEY==='string'&&env.RJJ_OWNER_KEY.trim().length>=KEY_MIN&&!!env.STONE_RATE_SALT;
// Sessions carry a fingerprint of the current key, so changing the key signs everyone out.
const keyId=env=>vHmac(env.STONE_RATE_SALT,'owner-key:'+env.RJJ_OWNER_KEY.trim());
const sessionHash=(env,token)=>vHmac(env.STONE_RATE_SALT,'session:'+token);
const sessionCookie=(value,age)=>SESSION_COOKIE+'='+value+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Strict';
function sessionToken(req){
 for(const part of (req.headers.get('cookie')||'').split(';')){
  const [name,value]=part.trim().split('=');
  if(name===SESSION_COOKIE)return /^[a-f0-9]{64}$/.test(value||'')?value:null;
 }
 return null;
}
async function isOwner(req,env){
 const token=sessionToken(req);if(!token||!authReady(env))return false;
 const row=await env.DB.prepare('SELECT key_id FROM rjj_sessions WHERE token_hash=? AND expires>?').bind(await sessionHash(env,token),Math.floor(Date.now()/1000)).first();
 return !!row&&vEqual(row.key_id,await keyId(env));
}
async function signIn(req,env){
 if(req.method!=='POST')return vFail('Method not allowed.',405);
 if(!vOrigin(req))return vFail('Request origin not allowed.',403);
 if(!authReady(env))return vFail('Owner sign-in is not set up yet.',503);
 const {key}=await readJSON(req,2000);
 if(typeof key!=='string'||!key.trim())return vFail('Enter the owner key.');
 const now=Math.floor(Date.now()/1000),window=Math.floor(now/900);
 const visitor=await vHmac(env.STONE_RATE_SALT,'login:'+window+':'+(req.headers.get('cf-connecting-ip')||'unknown'));
 if(!await reserve(env,'login:'+visitor,now+1800,10))return vFail('Too many attempts. Wait 15 minutes and try again.',429);
 // Compare fixed-length digests so timing says nothing about the key.
 const current=await keyId(env);
 if(!vEqual(await vHmac(env.STONE_RATE_SALT,'owner-key:'+key.trim()),current))return vFail('That key is not correct.',401);
 const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
 await env.DB.prepare('DELETE FROM rjj_sessions WHERE expires<=?').bind(now).run();
 await env.DB.prepare('INSERT INTO rjj_sessions(token_hash,key_id,expires) VALUES(?,?,?)').bind(await sessionHash(env,token),current,now+SESSION_DAYS*86400).run();
 const res=json({ok:true});res.headers.set('set-cookie',sessionCookie(token,SESSION_DAYS*86400));return res;
}
async function signOut(req,env){
 if(req.method!=='POST')return vFail('Method not allowed.',405);
 if(!vOrigin(req))return vFail('Request origin not allowed.',403);
 const token=sessionToken(req);
 if(token&&env.STONE_RATE_SALT)await env.DB.prepare('DELETE FROM rjj_sessions WHERE token_hash=?').bind(await sessionHash(env,token)).run();
 const res=json({ok:true});res.headers.set('set-cookie',sessionCookie('',0));return res;
}
