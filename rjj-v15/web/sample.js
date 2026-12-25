"use strict";
// A stone sample to turn in the hand. Finish changes the surface physics, not only a label.
(()=>{
 const reduced=matchMedia("(prefers-reduced-motion: reduce)");
 const quarter={qzite:[0,0],marble:[1,0],granite:[0,1],quartz:[1,1]},FINISH=["Polished","Honed","Leathered"];
 const crops=new Map();let atlas=null;
 function crop(id){
  if(!crops.has(id)){
   atlas??=(()=>{const i=new Image();i.src="/assets/textures.webp";return i.decode().then(()=>i).catch(e=>{atlas=null;throw e})})();
   crops.set(id,atlas.then(i=>{
    const c=document.createElement("canvas"),n=i.naturalWidth/2,[x,y]=quarter[id];c.width=c.height=1024;
    const g=c.getContext("2d");g.imageSmoothingQuality="high";g.drawImage(i,x*n+5,y*n+5,n-10,n-10,0,0,1024,1024);return c;
   }).catch(e=>{crops.delete(id);throw e}));
  }
  return crops.get(id);
 }
 const VS=`#version 300 es
layout(location=0)in vec3 v;layout(location=1)in vec3 n;layout(location=2)in vec2 t;
uniform mat3 turn;uniform vec2 lens;out vec3 local,world;out vec2 uv;flat out vec3 face;
void main(){local=v;uv=t;face=n;world=turn*v;float z=3.1-world.z;gl_Position=vec4(world.xy*lens,(z-2.)*z/3.*.5,z);}`;
 const FS=`#version 300 es
precision highp float;in vec3 local,world;in vec2 uv;flat in vec3 face;out vec4 o;
uniform sampler2D stone;uniform mat3 turn;uniform vec3 finish;uniform vec2 light;uniform float dark;
float hash(vec2 v){v=fract(v*vec2(123.34,456.21));v+=dot(v,v+45.32);return fract(v.x*v.y);}
float noise(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
float relief(vec2 v){v=mat2(.8,.6,-.6,.8)*v;return noise(v*23.)*.55+noise(mat2(.6,-.8,.8,.6)*v*51.+3.)*.27+noise(v*9.+9.)*.6;}
float slot(float x,float h,float w){return smoothstep(-h-w,-h+w,x)-smoothstep(h-w,h+w,x);}
// A window, a side strip and a warm room. Roughness widens and softens every reflection.
vec3 room(vec3 d,float r){
 float w=.012+r*1.15;vec3 c=mix(vec3(.030,.028,.025),vec3(.17,.155,.135),smoothstep(-.7,1.,d.y));
 if(d.z>.02){
  vec2 q=d.xy/d.z-light;float key=slot(q.x,.36,w)*slot(q.y,.62,w);
  float bars=1.-(1.-smoothstep(.0,.35,r))*max(1.-smoothstep(.012,.026,abs(q.x)),1.-smoothstep(.012,.026,abs(q.y-.12)));
  c+=vec3(1.,.93,.82)*key*bars*mix(.55,1.1,smoothstep(-.62,.62,q.y))*mix(6.,3.4,smoothstep(.0,.5,r));
  c+=vec3(1.,.72,.42)*slot(q.x+1.75,.1,w)*slot(q.y,1.2,w)*3.;
 }
 return c;
}
void main(){
 float rough=finish.x,bump=finish.y;
 // Rounded-box normal: the edge is eased and catches light like a real piece.
 const float ease=.012;vec3 q=abs(local)-(vec3(.5,.5,.05)-ease);
 vec3 n=normalize(max(q,0.)*sign(local)+face*1e-4);
 vec3 al=pow(texture(stone,uv).rgb,vec3(2.2));
 if(bump>0.){
  vec2 s=uv;float e=.0035,h=relief(s);
  vec3 tx=abs(face.x)>.5?vec3(0,0,1):vec3(1,0,0),ty=abs(face.y)>.5?vec3(0,0,1):vec3(0,1,0);
  n=normalize(n-(tx*(relief(s+vec2(e,0))-h)-ty*(relief(s+vec2(0,e))-h))*bump);
  al*=mix(.72,1.08,h/1.42);
 }
 // Honing scatters light at the surface, which lifts dark stone toward charcoal.
 al=al*finish.z+.030*smoothstep(.3,.46,rough);
 vec3 N=normalize(turn*n),V=normalize(vec3(0,0,3.1)-world),R=reflect(-V,N);
 vec3 L=normalize(vec3(light,1.));
 float nl=max(dot(N,L),0.),f=.075+.925*pow(1.-max(dot(N,V),0.),5.)*(1.-rough*.75);
 vec3 c=al*(vec3(.24,.23,.21)+vec3(1.,.94,.85)*nl*1.05)+room(R,rough)*f*mix(1.,.62,smoothstep(.1,.6,rough));
 c+=vec3(1.,.9,.75)*pow(max(dot(N,normalize(L+V)),0.),mix(900.,26.,sqrt(rough)))*mix(.5,.05,sqrt(rough))*dark;
 c=c/(1.+max(max(c.r,c.g),c.b)*.22)*1.1;
 o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}`;
 // Physical surface constants per finish: roughness, relief, tone.
 const SURFACE={Polished:[.015,0,.85],Honed:[.46,0,1.04],Leathered:[.27,.95,.9]};
 let gl=null,canvas=null,program=null,failed=false,at={},textures=new Map();
 function engine(){
  if(gl||failed)return gl;
  canvas=document.createElement("canvas");canvas.className="sample-canvas";canvas.tabIndex=0;canvas.setAttribute("role","img");
  gl=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl){failed=true;return null}
  program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);gl.attachShader(program,s)}
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){console.warn("RJJ sample unavailable",gl.getProgramInfoLog(program));failed=true;gl=null;return null}
  gl.useProgram(program);for(const n of ["turn","lens","stone","finish","light","dark"])at[n]=gl.getUniformLocation(program,n);
  const data=[],T=.05,put=(p,n,t)=>data.push(...p,...n,...t);
  const quad=(c,n,t)=>{for(const i of [0,1,2,0,2,3])put(c[i],n,t[i])};
  // Edge faces continue the face pattern so veins turn the corner.
  const S=.5,B=.1;
  quad([[-S,-S,T],[S,-S,T],[S,S,T],[-S,S,T]],[0,0,1],[[0,1],[1,1],[1,0],[0,0]]);
  quad([[S,-S,-T],[-S,-S,-T],[-S,S,-T],[S,S,-T]],[0,0,-1],[[1,1],[0,1],[0,0],[1,0]]);
  quad([[S,-S,T],[S,-S,-T],[S,S,-T],[S,S,T]],[1,0,0],[[1,1],[1-B,1],[1-B,0],[1,0]]);
  quad([[-S,-S,-T],[-S,-S,T],[-S,S,T],[-S,S,-T]],[-1,0,0],[[B,1],[0,1],[0,0],[B,0]]);
  quad([[-S,S,T],[S,S,T],[S,S,-T],[-S,S,-T]],[0,1,0],[[0,0],[1,0],[1,B],[0,B]]);
  quad([[-S,-S,-T],[S,-S,-T],[S,-S,T],[-S,-S,T]],[0,-1,0],[[0,1-B],[1,1-B],[1,1],[0,1]]);
  gl.bindVertexArray(gl.createVertexArray());gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  [[3,0],[3,12],[2,24]].forEach(([n,offset],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset)});
  gl.enable(gl.CULL_FACE);
  canvas.addEventListener("webglcontextlost",()=>{failed=true;gl=null;stop();document.querySelector(".sample-stage")?.classList.remove("live")});
  controls();return gl;
 }
 // The resting window sits where a polished face reflects part of it.
 const REST=[-1.02,.78];
 let stage=null,stone=null,surface=SURFACE.Polished.slice(),goalSurface=surface,yaw=0,pitch=0,goalYaw=0,goalPitch=0,light=[0,0],goalLight=REST.slice(),frame=0,last=0,clock=0,held=false,touched=false;
 function stop(){cancelAnimationFrame(frame);frame=0}
 function wake(){if(gl&&stage?.isConnected&&!frame){last=performance.now();frame=requestAnimationFrame(paint)}}
 function paint(time){
  frame=0;if(!gl||!stage?.isConnected||!textures.has(stone))return;
  const dt=Math.min(60,time-last||16)/1000;last=time;clock+=dt;
  const w=stage.clientWidth,h=stage.clientHeight,ratio=Math.min(devicePixelRatio||1,2);
  if(!w||!h)return;
  const W=Math.round(w*ratio),H=Math.round(h*ratio);if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  const sway=!touched&&!reduced.matches,ty=goalYaw+(sway?Math.sin(clock*.6)*.11:0),tp=goalPitch+(sway?Math.sin(clock*.43+1)*.04:0);
  const k=reduced.matches?1:1-Math.exp(-dt*(held?22:7)),s=reduced.matches?1:1-Math.exp(-dt*6);
  yaw+=(ty-yaw)*k;pitch+=(tp-pitch)*k;light=light.map((v,i)=>v+(goalLight[i]-v)*s);surface=surface.map((v,i)=>v+(goalSurface[i]-v)*s);
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  // Column-major pitch * yaw.
  gl.uniformMatrix3fv(at.turn,false,[cy,sp*sy,-cp*sy, 0,cp,sp, sy,-sp*cy,cp*cy]);
  const scale=3.1*1.42*Math.min(1,w/h);gl.uniform2f(at.lens,scale*h/w,scale);
  gl.uniform3fv(at.finish,surface);gl.uniform2fv(at.light,light);gl.uniform1f(at.dark,stone==="granite"?1:.6);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,textures.get(stone));gl.uniform1i(at.stone,0);
  gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,36);
  const moving=sway||Math.abs(ty-yaw)+Math.abs(tp-pitch)>.0008||light.some((v,i)=>Math.abs(v-goalLight[i])>.001)||surface.some((v,i)=>Math.abs(v-goalSurface[i])>.001);
  if(moving&&!document.hidden)frame=requestAnimationFrame(paint);
 }
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)wake()});
 function controls(){
  let x=0,y=0;
  const hold=()=>{if(!touched){touched=true;goalYaw=yaw;goalPitch=pitch}};
  canvas.addEventListener("pointerdown",e=>{hold();held=true;x=e.clientX;y=e.clientY;canvas.setPointerCapture(e.pointerId);wake()});
  canvas.addEventListener("pointermove",e=>{
   const r=canvas.getBoundingClientRect();
   if(held){goalYaw+=(e.clientX-x)*.011;goalPitch=Math.max(-.95,Math.min(.95,goalPitch+(e.clientY-y)*.008));x=e.clientX;y=e.clientY}
   else if(e.pointerType==="mouse")goalLight=[REST[0]+((e.clientX-r.left)/r.width-.5)*2.2,REST[1]-((e.clientY-r.top)/r.height-.5)*1.9];
   wake();
  });
  for(const n of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(n,()=>{held=false;wake()});
  canvas.addEventListener("keydown",e=>{
   const step={ArrowLeft:[-.22,0],ArrowRight:[.22,0],ArrowUp:[0,-.16],ArrowDown:[0,.16]}[e.key];if(!step)return;
   e.preventDefault();hold();goalYaw+=step[0];goalPitch=Math.max(-.95,Math.min(.95,goalPitch+step[1]));wake();
  });
 }
 function mount(host,material,finish,onFinish){
  stage=host;stone=material.id;
  const bar=document.createElement("div");bar.className="sample-finish";bar.setAttribute("role","group");bar.setAttribute("aria-label","Finish");
  const choose=value=>{for(const b of bar.children)b.setAttribute("aria-pressed",String(b.textContent===value));goalSurface=SURFACE[value]||SURFACE.Polished;wake()};
  if(engine()){
   for(const value of FINISH){const b=document.createElement("button");b.type="button";b.textContent=value;b.onclick=()=>{choose(value);onFinish(value)};bar.append(b)}
   const note=document.createElement("p");note.className="sample-note";
   note.textContent="Turn the sample to see the light move. Illustrative rendering, not an exact slab.";
   canvas.setAttribute("aria-label","Three-dimensional sample of "+material.name+". Use the arrow keys to turn it.");
   const label=document.createElement("span");label.className="sample-hint";label.textContent=matchMedia("(pointer:coarse)").matches?"Swipe to turn":"Drag to turn";
   crop(stone).then(image=>{
    if(stage!==host||!gl)return;
    if(!textures.has(material.id)){
     const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.generateMipmap(gl.TEXTURE_2D);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
     const sharp=gl.getExtension("EXT_texture_filter_anisotropic");if(sharp)gl.texParameterf(gl.TEXTURE_2D,sharp.TEXTURE_MAX_ANISOTROPY_EXT,8);
     textures.set(material.id,t);
    }
    touched=reduced.matches;clock=0;goalYaw=-.31;goalPitch=-.16;yaw=reduced.matches?-.31:-1.9;pitch=-.16;light=[-2.6,.9];goalLight=REST.slice();
    choose(finish);surface=goalSurface.slice();
    host.append(canvas,label,bar);host.classList.add("live");host.parentElement.classList.add("has-sample");host.append(note);wake();
   }).catch(()=>{});
  }
  if(roomReady){const b=document.createElement("button");b.type="button";b.className="btn outline-dark full";b.textContent="See it in your room";b.onclick=()=>openRoom(material,b);document.getElementById("quoteMaterial").after(b);crop(material.id).catch(()=>{})}
 }

 // ── See it in your room (iPhone and iPad) ─────────────────────────
 // The island is written as a USDZ file on the device, at true scale, and opened in
 // Apple's own viewer. Nothing is uploaded. Browsers without the viewer never see the button.
 const roomReady=!!document.createElement("a").relList?.supports?.("ar");
 const table=(()=>{const t=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[i]=c>>>0}return t})();
 const crc=b=>{let c=~0;for(const x of b)c=table[(c^x)&255]^(c>>>8);return ~c>>>0};
 function pack(files){
  // USDZ is an uncompressed zip whose file data starts on 64-byte boundaries.
  const out=[],central=[],text=new TextEncoder();let offset=0;
  const add=b=>{out.push(b);offset+=b.length};
  for(const [name,data] of files){
   const n=text.encode(name),start=offset,sum=crc(data);let pad=(64-(offset+30+n.length)%64)%64;if(pad&&pad<4)pad+=64;
   const head=(sig,extra)=>{const v=new DataView(new ArrayBuffer(sig===0x04034b50?30:46));let p=0;const u2=x=>{v.setUint16(p,x,true);p+=2},u4=x=>{v.setUint32(p,x,true);p+=4};
    u4(sig);if(sig!==0x04034b50)u2(20);u2(20);u2(0);u2(0);u2(0);u2(0x5921);u4(sum);u4(data.length);u4(data.length);u2(n.length);u2(extra);
    if(sig!==0x04034b50){u2(0);u2(0);u2(0);u4(0);u4(start)}return new Uint8Array(v.buffer)};
   add(head(0x04034b50,pad));add(n);if(pad){const x=new Uint8Array(pad);new DataView(x.buffer).setUint16(0,0x1986,true);new DataView(x.buffer).setUint16(2,pad-4,true);add(x)}add(data);
   central.push(head(0x02014b50,0),n);
  }
  const begin=offset;central.forEach(add);const size=offset-begin,v=new DataView(new ArrayBuffer(22));
  v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,size,true);v.setUint32(16,begin,true);add(new Uint8Array(v.buffer));
  return new Blob(out,{type:"model/vnd.usdz+zip"});
 }
 function island(material){
  // Metres. 96 x 36 in top, 36 in high, 2 in mitered build-up, waterfall panel on both ends.
  const L=1.2192,D=.4572,H=.9144,t=.0508,span=2*L+2*H;
  const box=([x0,y0,z0],[x1,y1,z1],map)=>[
   [[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1]],[[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1]],
   [[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0]],[[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0]],
   [[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0]],[[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0]]
  ].map(f=>[f.slice(0,4),f[4],f.slice(0,4).map(p=>map(p,f[4]))]);
  // One unfolded strip: up the left panel, across the top, down the right, so veining is continuous.
  const strip=(p,n)=>{const along=n[0]?(p[0]<0?p[1]:2*H+2*L-p[1]):n[1]?H+p[0]+L:(Math.abs(p[0])>L-t-.001&&p[1]<H-t-.001?(p[0]<0?p[1]:2*H+2*L-p[1]):H+p[0]+L);
   const across=n[2]?D+(H-p[1])*.2:p[2]+D;return [along/span,.5+(across-D)/span*(n[2]?1:1)]};
  const stoneFaces=[...box([-L,H-t,-D],[L,H,D],strip),...box([-L,0,-D],[-L+t,H-t,D],strip),...box([L-t,0,-D],[L,H-t,D],strip)];
  const wood=box([-L+t,.09,-D+.03],[L-t,H-t,D-.3],()=>[0,0]);
  const num=a=>"("+a.map(x=>+x.toFixed(5)).join(", ")+")";
  const mesh=(name,faces,mat)=>`
    def Mesh "${name}" (prepend apiSchemas = ["MaterialBindingAPI"])
    {
        uniform bool doubleSided = 0
        uniform token subdivisionScheme = "none"
        float3[] extent = [${num([-L,0,-D])}, ${num([L,H,D])}]
        int[] faceVertexCounts = [${faces.map(()=>4).join(", ")}]
        int[] faceVertexIndices = [${faces.flatMap((_,i)=>[0,1,2,3].map(k=>i*4+k)).join(", ")}]
        point3f[] points = [${faces.flatMap(f=>f[0].map(num)).join(", ")}]
        normal3f[] normals = [${faces.flatMap(f=>f[0].map(()=>num(f[1]))).join(", ")}] (interpolation = "vertex")
        texCoord2f[] primvars:st = [${faces.flatMap(f=>f[2].map(num)).join(", ")}] (interpolation = "vertex")
        rel material:binding = </Island/Materials/${mat}>
    }`;
  const rough={Polished:.08,Honed:.45,Leathered:.35}[material.finish]??.2;
  return `#usda 1.0
(
    customLayerData = { string creator = "RJJ Stone Studio" }
    defaultPrim = "Island"
    metersPerUnit = 1
    upAxis = "Y"
)

def Xform "Island" (kind = "component")
{${mesh("Stone",stoneFaces,"Stone")}${mesh("Cabinet",wood,"Wood")}

    def Scope "Materials"
    {
        def Material "Stone"
        {
            token outputs:surface.connect = </Island/Materials/Stone/Surface.outputs:surface>
            def Shader "Surface"
            {
                uniform token info:id = "UsdPreviewSurface"
                color3f inputs:diffuseColor.connect = </Island/Materials/Stone/Pattern.outputs:rgb>
                float inputs:roughness = ${rough}
                float inputs:metallic = 0
                token outputs:surface
            }
            def Shader "Pattern"
            {
                uniform token info:id = "UsdUVTexture"
                asset inputs:file = @textures/stone.jpg@
                float2 inputs:st.connect = </Island/Materials/Stone/Reader.outputs:result>
                token inputs:sourceColorSpace = "sRGB"
                token inputs:wrapS = "clamp"
                token inputs:wrapT = "clamp"
                float3 outputs:rgb
            }
            def Shader "Reader"
            {
                uniform token info:id = "UsdPrimvarReader_float2"
                string inputs:varname = "st"
                float2 outputs:result
            }
        }
        def Material "Wood"
        {
            token outputs:surface.connect = </Island/Materials/Wood/Surface.outputs:surface>
            def Shader "Surface"
            {
                uniform token info:id = "UsdPreviewSurface"
                color3f inputs:diffuseColor = (0.075, 0.05, 0.035)
                float inputs:roughness = 0.6
                float inputs:metallic = 0
                token outputs:surface
            }
        }
    }
}
`;
 }
 async function roomFile(material){
  const image=await crop(material.id),jpg=await new Promise((ok,no)=>image.toBlob(b=>b?ok(b):no(Error("image")),"image/jpeg",.9));
  return pack([["island.usda",new TextEncoder().encode(island(material))],["textures/stone.jpg",new Uint8Array(await jpg.arrayBuffer())]]);
 }
 async function openRoom(material,button){
  const text=button.textContent;button.disabled=true;button.textContent="Preparing the island…";
  try{
   const url=URL.createObjectURL(await roomFile({...material,finish:finishes.get(material.id)||(material.id==="granite"?"Honed":"Polished")}));
   const a=document.createElement("a");a.rel="ar";a.append(document.createElement("img"));a.href=url;a.download="RJJ-island.usdz";a.click();
   setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch{notify("The room view could not open. Try again.")}
  finally{button.disabled=false;button.textContent=text}
 }
 const studioButton=document.getElementById("roomView");
 if(roomReady&&studioButton){studioButton.hidden=false;studioButton.onclick=()=>openRoom(selected,studioButton)}
 window.RJJsample={mount,roomFile};
})();
