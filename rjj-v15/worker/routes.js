const utf8=new TextEncoder();
async function vHmac(secret,value){const key=await crypto.subtle.importKey("raw",utf8.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,utf8.encode(value))),x=>x.toString(16).padStart(2,"0")).join("")}
async function vDigest(blob){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),x=>x.toString(16).padStart(2,"0")).join("")}
function vEqual(a,b){if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
function vText(form,key,max){const s=form.get(key);return typeof s==="string"?s.trim().slice(0,max):""}
function vFail(error,status=400){return json({ok:false,error},status)}
function vOrigin(req){return req.headers.get("origin")===new URL(req.url).origin}
function vAdmin(req,env){const email=req.headers.get("oai-authenticated-user-email");return !!email&&!!env.VISION_ADMIN_EMAIL&&email.toLowerCase()===env.VISION_ADMIN_EMAIL.toLowerCase()}
function vReady(env){return !!(env.DB&&env.VISION_RATE_SALT&&env.CLOUDFLARE_AI_ACCOUNT_ID&&env.CLOUDFLARE_AI_TOKEN)}
async function vForm(req,limit){
 if(req.method!=="POST")return {error:vFail("Method not allowed.",405)};
 if(!vOrigin(req))return {error:vFail("Request origin not allowed.",403)};
 if(!(req.headers.get("content-type")||"").startsWith("multipart/form-data"))return {error:vFail("Unsupported request.",415)};
 const declared=Number(req.headers.get("content-length")||0);if(declared>limit)return {error:vFail("Upload is too large.",413)};
 try{
  const reader=req.body?.getReader();if(!reader)return {error:vFail("Missing form.",400)};
  const chunks=[];let size=0;while(true){let {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return {error:vFail("Upload is too large.",413)}}chunks.push(value);}
  const body=new Blob(chunks);const form=await new Response(body,{headers:{"content-type":req.headers.get("content-type")}}).formData();return {form};
 }catch{return {error:vFail("Invalid upload.",400)}}
}
async function vImage(blob,max,maxDimension){
 if(!(blob instanceof Blob)||blob.size<32||blob.size>max)return null;
 const bytes=new Uint8Array(await blob.arrayBuffer()), dv=new DataView(bytes.buffer);
 let type,w,h;
 if(bytes[0]===0xff&&bytes[1]===0xd8){
  type="image/jpeg";let p=2;
  while(p+9<bytes.length){if(bytes[p]!==0xff){p++;continue;}while(bytes[p]===0xff)p++;const marker=bytes[p++];if(marker===0xd9||marker===0xda)break;if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;if(p+2>bytes.length)break;const n=dv.getUint16(p);if(n<2||p+n>bytes.length)break;
   if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&n>=7){h=dv.getUint16(p+3);w=dv.getUint16(p+5);break;}p+=n;
  }
 } else if(bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71&&bytes.length>=24){type="image/png";w=dv.getUint32(16);h=dv.getUint32(20)}
 else if(bytes[0]===82&&bytes[1]===73&&bytes[2]===70&&bytes[3]===70&&bytes[8]===87&&bytes[9]===69&&bytes[10]===66&&bytes[11]===80&&bytes.length>=30){
  type="image/webp";const four=String.fromCharCode(...bytes.slice(12,16));
  if(four==="VP8X"){w=1+(bytes[24]|bytes[25]<<8|bytes[26]<<16);h=1+(bytes[27]|bytes[28]<<8|bytes[29]<<16)}
  else if(four==="VP8L"&&bytes[20]===0x2f){const n=dv.getUint32(21,true);w=(n&0x3fff)+1;h=((n>>>14)&0x3fff)+1}
  else if(four==="VP8 "&&bytes[23]===0x9d&&bytes[24]===0x01&&bytes[25]===0x2a){w=dv.getUint16(26,true)&0x3fff;h=dv.getUint16(28,true)&0x3fff}
 }
 if(!type||!w||!h||Math.min(w,h)<32||Math.max(w,h)>maxDimension||blob.type!==type)return null;
 return {type,w,h,blob};
}
const noStore={"cache-control":"no-store","x-content-type-options":"nosniff","x-robots-tag":"noindex, nofollow"};
function json(value,status=200){return new Response(JSON.stringify(value),{status,headers:{...noStore,"content-type":"application/json; charset=utf-8"}})}
function ready(env){return !!(env.DB&&env.STONE_RATE_SALT&&/^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_AI_ACCOUNT_ID||"")&&env.CLOUDFLARE_AI_TOKEN&&env.STONE_AI_MODE==="live")}
async function reserve(env,key,expire,limit){
 const row=await env.DB.prepare("INSERT INTO stone_usage (bucket,count,expires) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 WHERE count < ? RETURNING count").bind(key,expire,limit).first();return !!row;
}
async function generate(req,env){
 if(!ready(env))return vFail("Live AI is awaiting activation. Instant material previews are available.",503);
 const parsed=await vForm(req,650000);if(parsed.error)return parsed.error;
 const f=parsed.form;if(f.get("consent")!=="yes")return vFail("Please agree to AI photo processing.");
 const space=f.get("space"),surface=f.get("surface"),material=f.get("material"),finish=f.get("finish"),notes=f.get("notes")||"";
 if(!SPACES.includes(space)||!SURFACES.includes(surface)||!Object.hasOwn(STONES,material)||!FINISHES.includes(finish)||typeof notes!=="string"||notes.length>400)return vFail("Select valid design options.");
 const image=await vImage(f.get("photo"),512*1024,512);
 if(!image||!["image/jpeg","image/png"].includes(image.type))return vFail("Select a valid JPEG or PNG reference photo.");
 try{
 const now=Math.floor(Date.now()/1000),day=new Date().toISOString().slice(0,10),expires=now+86400*2;
 const who=req.headers.get("oai-authenticated-user-id")||req.headers.get("cf-connecting-ip")||"anonymous";
 const hashed=(await vHmac(env.STONE_RATE_SALT,day+"|"+who)).slice(0,32);
 // Keep usage metadata briefly; no images, user names or descriptions are written to D1.
 await env.DB.prepare("DELETE FROM stone_usage WHERE expires < ?").bind(now).run();
 if(!await reserve(env,"visitor:"+day+":"+hashed,expires,5))return vFail("Daily concept limit reached. Please try tomorrow.",429);
 if(!await reserve(env,"global:"+day,expires,25))return vFail("Today's studio allowance has been reached. Please try tomorrow.",429);
 const result=await runVision({account:env.CLOUDFLARE_AI_ACCOUNT_ID,token:env.CLOUDFLARE_AI_TOKEN,image:image.blob,width:image.w,height:image.h,space,surface,material,finish,notes});
 const valid=await vImage(result,8*1024*1024,2048);if(!valid)return vFail("The AI returned an invalid image. Try a different reference.",502);
 return new Response(result,{headers:{...noStore,"content-type":result.type}});
 }catch(e){const msg=String(e?.message||"");if(msg.includes("capacity"))return vFail("The AI service is busy or its allowance is exhausted. Try again later.",429);if(msg.includes("flagged"))return vFail("The provider could not process this photo or request. Please try another.",422);return vFail("The AI could not create the concept. Try again later.",502)}
}
// Decode once per warm isolate. Avoid a per-byte JS callback on every asset request.
const decodedAssets = new Map();
function staticBytes(asset) {
 let bytes = decodedAssets.get(asset);
 if(!bytes){
  if(typeof Uint8Array.fromBase64==="function")bytes=Uint8Array.fromBase64(asset[1]);
  else {
   const raw=atob(asset[1]);bytes=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  }
  decodedAssets.set(asset,bytes);
 }
 return bytes;
}
const staticHeaders={"x-content-type-options":"nosniff","x-robots-tag":"noindex, nofollow","referrer-policy":"strict-origin-when-cross-origin","content-security-policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self' mailto:; frame-ancestors 'self'"};
export default {async fetch(req,env){
 const path=new URL(req.url).pathname;
 if(path.startsWith("/api/rjj/")){try{return await ops(req,env,path)}catch(e){return vFail("Request could not be completed. Check the fields or try again.",400)}}
 if(path==="/api/stone/status")return req.method==="GET"?json({available:ready(env),mock:false}):vFail("Method not allowed.",405);
 if(path==="/api/stone/generate")return generate(req,env);
 if(!["GET","HEAD"].includes(req.method))return vFail("Method not allowed.",405);
 const asset=ASSETS[path==="/index.html"?"/":path];if(!asset)return new Response("Not found",{status:404,headers:noStore});
 return new Response(req.method==="HEAD"?null:staticBytes(asset),{headers:{...staticHeaders,"content-type":asset[0],"cache-control":path.startsWith("/assets/")?"private, max-age=86400":"no-store"}});
}};
