/** Draws the church's stage wall. It knows nothing about the page, so it can run in a background thread (wall.worker.ts). */
const WAVES = 6;
const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
/* The marble of the church's stage screen, alive. Each pixel drawn here is one light, so a whole wall is a very small picture. */
const FRAGMENT = `precision highp float;uniform vec2 r;uniform float t;uniform vec3 q;uniform vec3 w[${WAVES}];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float b(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){vec2 k=gl_FragCoord.xy;float m=min(r.x,r.y);vec2 u=(k-.5*r)/m;float glow=0.;vec2 push=vec2(0.);
for(int i=0;i<${WAVES};i++){float age=t-w[i].z;if(age<0.||age>2.6)continue;vec2 d=(k-w[i].xy)/m;float l=length(d)+.0001;float ring=exp(-pow((l-age*.62)*9.,2.))*(1.-age/2.6);push+=d/l*ring*.16;glow+=ring;}
vec2 g=(k-q.xy)/m;float near=exp(-dot(g,g)*7.)*q.z;u-=push+g*near*.35;u.y*=1.7;
vec2 a=vec2(b(u*1.3+t*.05),b(u*1.3+vec2(5.2,1.3)-t*.04));vec2 v=vec2(b(u*1.5+2.6*a+t*.03),b(u*1.5+2.6*a+vec2(8.3,2.8)));float f=b(u*1.2+2.8*v);
vec3 o=mix(vec3(.055,.035,.17),vec3(.33,.10,.78),smoothstep(.25,.62,f));o=mix(o,vec3(.12,.36,.86),smoothstep(.42,.75,v.x));o=mix(o,vec3(.07,.05,.22),smoothstep(.52,.72,a.y));
float vein=smoothstep(.022,.0,abs(f-.5))+.55*smoothstep(.014,.0,abs(v.x-.47));o+=vein*vec3(.5,.53,.9)*(1.+near);
o+=glow*vec3(.18,.62,.66)+near*vec3(.10,.10,.30);o*=.9+.1*h(k+floor(t*3.));gl_FragColor=vec4(min(o,vec3(.82)),1.);}`;


export type Order = { to: "size"; w: number; h: number } | { to: "aim"; x: number; y: number; near: boolean } | { to: "wave"; x: number; y: number } | { to: "run"; on: boolean } | { to: "stop" };
type Canvas = HTMLCanvasElement | OffscreenCanvas;

/** `busy` lets the page ask for a rest. `drawn` is called once, when the first picture is ready. Returns null without WebGL. */
export function drawWall(canvas: Canvas, drawn: () => void, busy: () => boolean = () => false): ((o: Order) => void) | null {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power", preserveDrawingBuffer: true }) as WebGLRenderingContext | null;
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [kind, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program);
  const born = performance.now() - 20_000, clock = () => (performance.now() - born) / 1000;
  const waves = new Float32Array(WAVES * 3).fill(-99), pointer = [0, 0, 0], aim = [0, 0, 0];
  let at: Record<string, WebGLUniformLocation | null> = {}, frame = 0, last = 0, wave = 0, on = false, ready = false, gone = false, told = false;

  // The graphics card prepares the drawing in the background. Asking for the result too early would make everything wait.
  const background = gl.getExtension("KHR_parallel_shader_compile");
  const settle = () => {
    if (gone) return;
    if (background && !gl.getProgramParameter(program, background.COMPLETION_STATUS_KHR)) return void setTimeout(settle, 60);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    at = Object.fromEntries(["r", "t", "q", "w"].map((k) => [k, gl.getUniformLocation(program, k)]));
    ready = true;
    wake();
  };
  const paint = () => {
    for (let i = 0; i < 3; i++) pointer[i] += (aim[i] - pointer[i]) * 0.14;
    gl.uniform2f(at.r, canvas.width, canvas.height);
    gl.uniform1f(at.t, clock());
    gl.uniform3f(at.q, pointer[0], pointer[1], pointer[2]);
    gl.uniform3fv(at.w, waves);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!told) { told = true; drawn(); }
  };
  const draw = (now: number) => {
    frame = 0;
    if (!on || gone) return;
    frame = requestAnimationFrame(draw);
    // 30 pictures a second.
    if (now - last < 31 || busy()) return;
    last = now;
    paint();
  };
  const wake = () => { if (on && ready && !frame) frame = requestAnimationFrame(draw); };
  setTimeout(settle, 60);
  return (o) => {
    if (o.to === "size") { if (canvas.width !== o.w || canvas.height !== o.h) { canvas.width = o.w; canvas.height = o.h; gl.viewport(0, 0, o.w, o.h); if (told) paint(); } }
    else if (o.to === "aim") { if (o.near) { aim[0] = o.x; aim[1] = o.y; if (pointer[2] < 0.02) { pointer[0] = o.x; pointer[1] = o.y; } } aim[2] = o.near ? 1 : 0; }
    else if (o.to === "wave") { waves.set([o.x, o.y, clock()], wave * 3); wave = (wave + 1) % WAVES; }
    else if (o.to === "run") { on = o.on; wake(); }
    else { gone = true; on = false; cancelAnimationFrame(frame); gl.getExtension("WEBGL_lose_context")?.loseContext(); }
  };
}
