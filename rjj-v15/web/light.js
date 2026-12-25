"use strict";
// Real-time light on stone. Two WebGL panes share this helper: the live hero island and
// the scroll film. Both draw only while something is changing, and both sit on top of the
// original CSS imagery, so a browser without WebGL 2 keeps the version 14 presentation.
(()=>{
 const reduced=matchMedia("(prefers-reduced-motion: reduce)"),fine=matchMedia("(hover:hover) and (pointer:fine)");
 const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 const VERT="#version 300 es\nout vec2 p;void main(){vec2 c=vec2((gl_VertexID<<1)&2,gl_VertexID&2);p=vec2(c.x,1.-c.y);gl_Position=vec4(c*2.-1.,0.,1.);}";
 const COMMON=`#version 300 es
precision highp float;in vec2 p;out vec4 o;uniform vec2 cover;
float hash(vec2 v){v=fract(v*vec2(123.34,456.21));v+=dot(v,v+45.32);return fract(v.x*v.y);}
float noise(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
float fbm(vec2 v){return noise(v)*.55+noise(v*2.1+7.)*.29+noise(v*4.3+19.)*.16;}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
`;
 const HERO=COMMON+`
uniform sampler2D room,from,to,map;uniform float mixing,power;uniform vec2 light,origin;
void main(){
 vec2 uv=(p-.5)*cover+.5;
 vec3 base=texture(room,uv).rgb,m=texture(map,uv).rgb;
 vec3 a=texture(from,uv).rgb,b=texture(to,uv).rgb;
 // The new stone grows out of the point nearest the control, along its own veining.
 vec2 away=(uv-origin)*vec2(1.,.7);
 float field=length(away)*.72+fbm(uv*vec2(9.,13.))*.24+lum(b)*.10;
 float front=mixing*1.28-.06,k=1.-smoothstep(front-.045,front,field);
 float seam=exp(-pow((field-front)/.013,2.))*step(.001,mixing)*step(mixing,.999);
 vec3 stone=mix(a,b,k);
 // Light falls differently on the top, the end panel and the long face.
 vec2 d=uv-light;
 float lit=light.x<.327?1.:.0,side=mix(mix(1.,.38,lit),mix(.38,1.,lit),m.b);
 float pool=exp(-dot(d*vec2(1.,.62),d*vec2(1.,.62))/.030)*mix(side,.75,m.g);
 float sheen=exp(-(d.x*d.x/.0035+d.y*d.y/.05))*m.g;
 vec2 e=vec2(1.6/1774.,0.);
 float grain=lum(stone)-.25*(lum(textureLod(to,uv+e.xy*3.,2.).rgb)+lum(textureLod(to,uv-e.xy*3.,2.).rgb)+lum(textureLod(to,uv+e.yx*3.,2.).rgb)+lum(textureLod(to,uv-e.yx*3.,2.).rgb));
 vec3 warm=vec3(1.,.83,.58);
 vec3 shade=stone*(1.+power*(pool*.62-.07));
 shade+=warm*power*(pool*(.035+max(grain,0.)*1.5)+sheen*(.16+max(grain,0.)*.8));
 shade=mix(shade,vec3(1.,.88,.68),seam*.8);
 o=vec4(mix(base,shade,m.r),1.);
}`;
 const FILM=COMMON+`
uniform sampler2D origin,cut,home;uniform float one,two,progress;
vec4 wipe(vec3 under,vec3 over,vec2 uv,float r){
 float field=(uv.x*.62+(1.-uv.y)*.2)+(1.-lum(under))*.09+fbm(uv*vec2(4.,9.))*.30;
 float front=r*1.36-.08,k=1.-smoothstep(front-.05,front,field);
 float seam=exp(-pow((field-front)/.011,2.))+.22*exp(-pow((field-front)/.055,2.));
 // Blend toward one warm tone. Adding light would clip to yellow on bright stone.
 return vec4(mix(mix(under,over,k),vec3(1.,.86,.66),clamp(seam*step(.001,r)*step(r,.999)*.72,0.,1.)),k);
}
void main(){
 vec2 uv=(p-.5)*cover/(1.02+progress*.07)+.5;
 vec3 c=texture(origin,uv).rgb;
 // Raking light crosses the raw slab as the visitor scrolls.
 float rake=uv.x+uv.y*.55-mix(.1,2.1,clamp(progress*2.2,0.,1.));
 c*=1.+.55*exp(-rake*rake/.03)*smoothstep(.12,.7,lum(c));
 if(one>0.)c=wipe(c,texture(cut,uv).rgb,uv,one).rgb;
 if(two>0.)c=wipe(c,texture(home,uv).rgb,uv,two).rgb;
 o=vec4(c,1.);
}`;
 function pane(host,fragment,className){
  const canvas=document.createElement("canvas");canvas.className=className;canvas.setAttribute("aria-hidden","true");
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,powerPreference:"low-power"});
  if(!gl)return null;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,VERT],[gl.FRAGMENT_SHADER,fragment]]){
   const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);gl.attachShader(program,s);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){console.warn("RJJ light unavailable",gl.getProgramInfoLog(program));return null}
  gl.useProgram(program);gl.bindVertexArray(gl.createVertexArray());
  const where=new Map(),at=n=>{if(!where.has(n))where.set(n,gl.getUniformLocation(program,n));return where.get(n)};
  const self={canvas,lost:false,
   texture(image){
    const t=gl.createTexture();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
    return t;
   },
   resize(){
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return false;
    const ratio=Math.min(devicePixelRatio||1,1.5,2200/w);
    const W=Math.round(w*ratio),H=Math.round(h*ratio);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    return true;
   },
   draw(textures,values,imageAspect){
    if(self.lost||!self.resize())return;
    gl.viewport(0,0,canvas.width,canvas.height);
    Object.entries(textures).forEach(([name,t],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(at(name),i)});
    for(const [name,v] of Object.entries(values))Array.isArray(v)?gl.uniform2f(at(name),...v):gl.uniform1f(at(name),v);
    // Same crop as background-size: cover at center.
    const a=canvas.width/canvas.height;
    gl.uniform2f(at("cover"),Math.min(1,a/imageAspect),Math.min(1,imageAspect/a));
    gl.drawArrays(gl.TRIANGLES,0,3);
   }};
  // Without a context the original imagery underneath is the correct picture again.
  canvas.addEventListener("webglcontextlost",()=>{self.lost=true;canvas.remove();self.onlost?.()});
  return self;
 }
 const images=new Map();
 function load(url){
  if(!images.has(url)){
   const image=new Image();image.src=url;
   images.set(url,image.decode().then(()=>image).catch(e=>{images.delete(url);throw e}));
  }
  return images.get(url);
 }
 const kitchen=id=>id==="qzite"?"assets/hero.webp":"assets/concept-"+id+".webp";
 const lite=navigator.connection?.saveData===true;

 // ── Live hero island ─────────────────────────────────────────────
 (()=>{
  const hero=document.querySelector(".hero"),host=hero.querySelector(".hero-img");
  const dock=document.getElementById("stoneDock");dock.hidden=false;dock.setAttribute("role","group");dock.setAttribute("aria-label","Change the stone on this island");
  dock.innerHTML='<p><span>Change the stone</span><strong id="dockName" aria-live="polite"></strong></p><div>'+materials.map(m=>'<button type="button" data-dock="'+m.id+'" aria-label="'+m.name+'"><span class="texture '+m.id+'"></span><b>'+m.type+'</b></button>').join("")+'</div>';
  const buttons=[...dock.querySelectorAll("button")],label=dock.querySelector("#dockName");
  const plain=document.createElement("div");plain.className="hero-alt";host.append(plain);
  let view=null,tex={},shown="qzite",target="qzite",asked=0,frame=0,last=0,near=true;
  let mixing=1,origin=[.6,.5],power=0,goalPower=1,light=[.12,.42],goal=[.62,.5],sweep=null;
  const settled=()=>mixing>=1&&!sweep&&Math.abs(power-goalPower)<.004&&Math.hypot(light[0]-goal[0],light[1]-goal[1])<.0008;
  function paint(time){
   frame=0;if(!view||view.lost)return;
   const dt=Math.min(60,time-last||16)/1000;last=time;
   if(mixing<1)mixing=Math.min(1,mixing+dt/1.5);
   if(mixing>=1&&shown!==target){shown=target}
   if(sweep!==null){
    sweep=Math.min(1,sweep+dt/2.1);const s=sweep*sweep*(3-2*sweep);
    light=[.12+.74*s,.42+.12*Math.sin(s*3.1)];if(sweep>=1){sweep=null}
   }else for(const i of [0,1])light[i]+=(goal[i]-light[i])*(1-Math.exp(-dt*5.5));
   power+=(goalPower-power)*(1-Math.exp(-dt*3));
   const eased=mixing<.5?2*mixing*mixing:1-Math.pow(-2*mixing+2,2)/2;
   view.draw({room:tex.qzite,from:tex[shown],to:tex[target],map:tex.map},{mixing:eased,power,light,origin},2);
   if(!settled())wake();
  }
  function wake(){if(view&&near&&!frame){frame=requestAnimationFrame(paint)}}
  function idle(){last=performance.now();wake()}
  function mark(id){
   buttons.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.dock===id)));
   label.textContent=materials.find(m=>m.id===id).name;
  }
  async function show(id,instant=false){
   mark(id);const turn=++asked;
   let image;
   try{image=await load(kitchen(id))}
   catch{if(turn===asked){mark(target);notify("That stone could not load. Check your connection and try again.")}return}
   if(turn!==asked)return;
   if(!view||view.lost){target=shown=id;plain.style.backgroundImage=id==="qzite"?"":'url("'+kitchen(id)+'")';plain.classList.toggle("on",id!=="qzite");return}
   tex[id]??=view.texture(image);
   if(id===target){idle();return}
   shown=target;target=id;mixing=instant||reduced.matches?1:0;if(mixing)shown=id;
   idle();
  }
  buttons.forEach(b=>b.addEventListener("click",()=>{
   const id=b.dataset.dock,r=hero.getBoundingClientRect(),q=b.getBoundingClientRect(),a=r.width/r.height;
   const x=(q.left+q.width/2-r.left)/r.width,y=(q.top-r.top)/r.height;
   origin=[clamp((x-.5)*Math.min(1,a/2)+.5,.2,.95),clamp((y-.5)*Math.min(1,2/a)+.5,.5,.95)];
   if(id!==target||id!==selected.id){window.RJJpicked=id;setMaterial(id)}
  }));
  // Selecting a stone anywhere on the page updates the island, and the reverse.
  document.addEventListener("rjj:stone",e=>show(e.detail));
  mark(selected.id);
  // Whatever stops the live layer, the photograph must still match the selected stone.
  const photograph=()=>{view=null;shown=target="qzite";show(selected.id)};
  function start(){
   if(lite){photograph();return}
   Promise.all([load("assets/hero.webp"),load("assets/hero-stone-map.webp")]).then(([room,map])=>{
    view=pane(hero,HERO,"stone-light");if(!view){photograph();return}
    view.onlost=photograph;
    tex={qzite:view.texture(room),map:view.texture(map)};
    if(reduced.matches){power=goalPower=0;light=goal.slice()}
    const ready=()=>{if(!reduced.matches)sweep=0;idle()};
    view.draw({room:tex.qzite,from:tex.qzite,to:tex.qzite,map:tex.map},{mixing:1,power:0,light,origin},2);
    host.append(view.canvas);
    plain.classList.remove("on");target=shown="qzite";
    if(selected.id!=="qzite")show(selected.id,true);
    if(document.documentElement.classList.contains("showing-intro")){
     const o=new MutationObserver(()=>{if(!document.documentElement.classList.contains("showing-intro")){o.disconnect();ready()}});
     o.observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
    }else ready();
   }).catch(photograph);
  }
  hero.addEventListener("pointermove",e=>{
   if(!view||!fine.matches||reduced.matches||e.pointerType!=="mouse")return;
   const r=hero.getBoundingClientRect(),a=r.width/r.height;sweep=null;
   goal=[((e.clientX-r.left)/r.width-.5)*Math.min(1,a/2)+.5,((e.clientY-r.top)/r.height-.5)*Math.min(1,2/a)+.5];
   if(!frame)idle();
  },{passive:true});
  hero.addEventListener("pointerleave",()=>{goal=[.62,.5];if(!frame)idle()});
  // Touch screens have no hover, so the light travels with the scroll instead.
  addEventListener("scroll",()=>{
   if(!view||!near||fine.matches||reduced.matches||sweep!==null)return;
   goal=[.62-.3*clamp(scrollY/hero.offsetHeight),.5+.2*clamp(scrollY/hero.offsetHeight)];if(!frame)idle();
  },{passive:true});
  reduced.addEventListener("change",()=>{goalPower=reduced.matches?0:1;if(reduced.matches){sweep=null;power=0;mixing=1}idle()});
  new IntersectionObserver(e=>{near=e.at(-1).isIntersecting;if(near)idle()}).observe(hero);
  new ResizeObserver(()=>idle()).observe(hero);
  start();
 })();

 // ── Scroll film: vein dissolve in place of the straight wipe ──────
 (()=>{
  const film=document.getElementById("stoneFilm"),stage=film.querySelector(".film-stage");
  let view=null,tex={},home="qzite",state=[0,0,0],now=null,frame=0,last=0,starting=false;
  function paint(time){
   frame=0;if(!view||view.lost)return;
   const dt=Math.min(60,time-last||16)/1000;last=time;
   if(!now)now=state.slice();
   let moving=false;
   now=now.map((v,i)=>{const next=v+(state[i]-v)*(1-Math.exp(-dt*11));if(Math.abs(state[i]-next)<.0006)return state[i];moving=true;return next});
   view.draw({origin:tex.origin,cut:tex.cut,home:tex[home]},{progress:now[0],one:now[1],two:now[2]},16/9);
   if(moving)frame=requestAnimationFrame(paint);
  }
  const wake=()=>{if(view&&!frame){last=performance.now();frame=requestAnimationFrame(paint)}};
  film.addEventListener("filmframe",e=>{state=e.detail;wake()});
  // The last scene is 2:1 and the others 16:9. Crop once so one sampler mapping serves all three.
  function widescreen(image){
   const c=document.createElement("canvas");c.width=1577;c.height=887;
   c.getContext("2d").drawImage(image,(image.naturalWidth-1577)/2,0,1577,887,0,0,1577,887);return c;
  }
  async function finish(id){
   try{const image=await load(kitchen(id));if(!view||view.lost||selected.id!==id)return;tex[id]??=view.texture(widescreen(image));home=id;wake()}catch{}
  }
  document.addEventListener("rjj:stone",e=>{if(view)finish(e.detail)});
  async function start(){
   if(view||starting||lite||reduced.matches)return;starting=true;
   try{
    const [a,b,c]=await Promise.all(["assets/film-macro.webp","assets/film-fabrication.webp","assets/hero.webp"].map(load));
    view=pane(stage,FILM,"film-light");if(!view)return;
    tex={origin:view.texture(a),cut:view.texture(b),qzite:view.texture(widescreen(c))};
    state=film.frameState||state;now=state.slice();
    view.draw({origin:tex.origin,cut:tex.cut,home:tex.qzite},{progress:now[0],one:now[1],two:now[2]},16/9);
    stage.querySelector(".film-shade").before(view.canvas);
    if(selected.id!=="qzite")finish(selected.id);
    new ResizeObserver(wake).observe(stage);
   }catch{}finally{starting=false}
  }
  const io=new IntersectionObserver(e=>{if(e.at(-1).isIntersecting){io.disconnect();start()}},{rootMargin:"900px 0px"});
  io.observe(film);
  const sync=()=>{if(reduced.matches){view?.canvas.setAttribute("hidden","")}else{view?.canvas.removeAttribute("hidden");start();wake()}};
  reduced.addEventListener("change",sync);
 })();

 // ── Wayfinding: the header knows where the visitor is ─────────────
 (()=>{
  const links=new Map([...document.querySelectorAll("#nav a")].map(a=>[a.hash.slice(1),a]));
  const seen=new Set();
  const io=new IntersectionObserver(entries=>{
   for(const e of entries)e.isIntersecting?seen.add(e.target.id):seen.delete(e.target.id);
   for(const [id,a] of links)seen.has(id)?a.setAttribute("aria-current","location"):a.removeAttribute("aria-current");
  },{rootMargin:"-45% 0px -54.9% 0px"});
  for(const id of links.keys())io.observe(document.getElementById(id));
 })();
 // Carry the kitchen across to Stone Studio Pro as one continuous picture.
 for(const a of document.querySelectorAll(".studio-tab,.studio-pro-link"))a.addEventListener("click",()=>{document.querySelector(".canvas-wrap").style.viewTransitionName="rjj-kitchen"});
})();
