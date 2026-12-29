// The live picture of the house. Each light circuit was rendered on its own, and this adds them
// together the way light adds, with the colour and level the visitor sets. Same sums as render/post.py.
import { CHANNELS, VIEWS } from "./looks.js";

const MAX_BEAMS = 14;

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = (precision) => `
precision ${precision} float;
varying vec2 vUv;
uniform sampler2D uP0, uP1, uP2, uP3, uP4, uP5, uDepth;
uniform vec3 uMix[6];
uniform vec2 uSpan, uCentre, uPointer;
uniform float uAspect, uFar, uTime, uCurtain, uGrain, uHaze;
uniform vec4 uBeam[${MAX_BEAMS}];
uniform vec2 uBeamZ[${MAX_BEAMS}];
uniform vec3 uBeamC[${MAX_BEAMS}];
uniform int uBeams;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 light(sampler2D pass, vec2 uv) {
  return pow(texture2D(pass, uv).rgb, vec3(2.2));
}

void main() {
  // which part of the picture this pixel shows, and a small shift by depth so near things move more
  vec2 base = uCentre + (vUv - 0.5) * uSpan;
  float near = texture2D(uDepth, base).r;
  vec2 uv = base + uPointer * (0.42 - near);
  float d = texture2D(uDepth, uv).r;
  float z = d * d * uFar;

  vec3 c = uMix[0] * light(uP0, uv) + uMix[1] * light(uP1, uv) + uMix[2] * light(uP2, uv)
         + uMix[3] * light(uP3, uv) + uMix[4] * light(uP4, uv) + uMix[5] * light(uP5, uv);

  // the beams of the stage lamps in the haze, hidden behind whatever stands in front of them
  vec2 p = vec2(uv.x * uAspect, uv.y);
  float haze = 0.5 + 0.5 * noise(vec2(p.x * 3.1 + uTime * 0.035, p.y * 2.3 - uTime * 0.05))
             * (0.6 + 0.8 * noise(vec2(p.x * 9.0 - uTime * 0.08, p.y * 7.0 + uTime * 0.03)));
  vec3 beams = vec3(0.0);
  for (int i = 0; i < ${MAX_BEAMS}; i++) {
    if (i >= uBeams) break;
    vec2 a = uBeam[i].xy;
    vec2 ab = uBeam[i].zw - a;
    float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
    float off = length(p - (a + ab * t));
    float w = mix(0.007, 0.05, t);
    float body = exp(-off * off / (w * w)) * pow(0.007 / w, 0.75);
    float along = smoothstep(0.0, 0.03, t) * smoothstep(1.0, 0.7, t);
    float front = smoothstep(-0.1, 0.5, z - mix(uBeamZ[i].x, uBeamZ[i].y, t));
    beams += uBeamC[i] * (body * along * front);
  }
  c += beams * haze * uHaze;
  c *= uCurtain;

  // from light to screen: bright parts roll off softly instead of clipping
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));

  vec2 q = vUv - 0.5;
  c *= 1.0 - 0.5 * dot(q, q);
  c += (hash(gl_FragCoord.xy + fract(uTime * 0.37) * 91.7) - 0.5) * uGrain;
  gl_FragColor = vec4(c, 1.0);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || "shader");
  return shader;
}

function picture(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // so the graphics card may read it inside a locked-down frame too
    img.decoding = "async";
    img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => resolve(img));
    img.onerror = () => reject(new Error("picture " + src));
    img.src = src;
  });
}

/**
 * Starts the live picture on a canvas. Returns null when this browser has no WebGL.
 * views: the contents of media/views.json. still: no drifting haze, grain or parallax (reduced motion).
 */
export function createStage(canvas, { media = "media/", views, still = false, small = false, onReady, onFail, onView } = {}) {
  const options = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" };
  let gl = null;
  try {
    gl = canvas.getContext("webgl", options) || canvas.getContext("experimental-webgl", options);
  } catch {
    gl = null;
  }
  if (!gl) return null;

  const cache = {}; // view name -> { ready, images, promise }
  const now = {}; // what is on screen, eased toward `to`
  const to = {};
  for (const ch of CHANNELS) {
    now[ch] = { level: 0, color: [1, 1, 1] };
    to[ch] = { level: 0, color: [1, 1, 1] };
  }
  const curtain = { now: 0, to: 1 }; // closes while the picture changes room
  const dim = { now: 1, to: 1 }; // the blackout button
  const pointer = { now: [0, 0], to: [0, 0] };
  const flicker = {}; // channel -> { start, length }

  let program, uniform, textures, scratch;
  let current = null; // the room on screen
  let want = null; // the room asked for
  let ready = false;
  let lost = false;
  let active = true;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let beat = 0;
  let quality = 1;
  let slow = 0;
  let frames = 0;
  let failed = false;

  function build() {
    const high = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG(high && high.precision > 0 ? "highp" : "mediump")));
    gl.bindAttribLocation(program, 0, "aPos");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "link");
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    uniform = {};
    for (const name of ["uMix", "uSpan", "uCentre", "uPointer", "uAspect", "uFar", "uTime", "uCurtain", "uGrain", "uHaze", "uBeam", "uBeamZ", "uBeamC", "uBeams"]) {
      uniform[name] = gl.getUniformLocation(program, name);
    }
    textures = [];
    for (let i = 0; i < 7; i++) {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(program, i < 6 ? "uP" + i : "uDepth"), i);
      textures.push(texture);
    }
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }

  function load(name) {
    if (!cache[name]) {
      const entry = (cache[name] = { ready: false, images: null, promise: null });
      const files = [...CHANNELS.map((ch) => `${media}${name}-${ch}.webp`), `${media}${name}-depth.webp`];
      entry.promise = Promise.all(files.map(picture)).then(
        (images) => {
          entry.images = images;
          entry.ready = true;
          wake();
          return entry;
        },
        (error) => {
          delete cache[name]; // so the next visit to this room tries again
          throw error;
        },
      );
    }
    return cache[name].promise;
  }

  // Puts one room's pictures on the graphics card. Phones with little memory get them smaller.
  function upload(name) {
    const [width, height] = views[name].size;
    const limit = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), small && (navigator.deviceMemory || 4) < 4 ? 1024 : 2048);
    const scale = Math.min(1, limit / Math.max(width, height));
    cache[name].images.forEach((image, i) => {
      let source = image;
      if (scale < 1) {
        scratch = scratch || document.createElement("canvas");
        scratch.width = Math.round(width * scale);
        scratch.height = Math.round(height * scale);
        const pen = scratch.getContext("2d");
        pen.drawImage(image, 0, 0, scratch.width, scratch.height);
        source = scratch;
      }
      const format = i === 6 ? gl.LUMINANCE : gl.RGB;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, textures[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, source);
    });
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return false;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.75) * quality;
    let W = Math.round(w * ratio);
    let H = Math.round(h * ratio);
    const most = 1.8e6;
    if (W * H > most) {
      const k = Math.sqrt(most / (W * H));
      W = Math.round(W * k);
      H = Math.round(H * k);
    }
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    gl.viewport(0, 0, W, H);
    return true;
  }

  function ease(from, target, k) {
    return from + (target - from) * k;
  }

  function draw(dt) {
    if (!current || !resize()) return;
    const view = views[current];
    const [width, height] = view.size;
    const shape = width / height;
    const screen = canvas.width / canvas.height;
    const place = VIEWS[current] || VIEWS.palco;
    const upright = screen < 1;
    const zoom = upright ? place.zoom : 1.04;
    const span = screen > shape ? [1 / zoom, shape / screen / zoom] : [screen / shape / zoom, 1 / zoom];
    const at = upright ? place.tall : place.at;
    const centre = [at[0] * (1 - span[0]) + span[0] / 2, at[1] * (1 - span[1]) + span[1] / 2];

    const mix = new Float32Array(18);
    const shown = {};
    const breath = still ? 0 : Math.sin(clock * 1.1) * 0.05;
    CHANNELS.forEach((ch, i) => {
      let level = now[ch].level;
      const f = flicker[ch];
      if (f) {
        const k = (clock - f.start) / f.length;
        if (k >= 1) delete flicker[ch];
        else level *= (Math.abs(Math.sin(Math.floor(k * 16) * 12.9898) * 43758.5453) % 1 > 0.5 - k * 0.6 ? 1 : 0.12);
      }
      if (ch === "stageA") level *= 1 + breath + beat * 0.5;
      if (ch === "stageB") level *= 1 - breath + beat * 0.5;
      const gain = view.gain[ch] * level;
      // a lamp at half shows far less than half a beam in the haze
      const glow = Math.pow(level, 1.6);
      shown[ch] = [now[ch].color[0] * glow, now[ch].color[1] * glow, now[ch].color[2] * glow];
      mix[i * 3] = now[ch].color[0] * gain;
      mix[i * 3 + 1] = now[ch].color[1] * gain;
      mix[i * 3 + 2] = now[ch].color[2] * gain;
    });

    const count = Math.min(view.beams.length, MAX_BEAMS);
    const beam = new Float32Array(MAX_BEAMS * 4);
    const beamZ = new Float32Array(MAX_BEAMS * 2);
    const beamC = new Float32Array(MAX_BEAMS * 3);
    for (let i = 0; i < count; i++) {
      const b = view.beams[i];
      beam.set([b.from[0] * shape, b.from[1], b.to[0] * shape, b.to[1]], i * 4);
      beamZ.set([b.from[2], b.to[2]], i * 2);
      beamC.set(shown[b.group] || [0, 0, 0], i * 3);
    }

    gl.uniform3fv(uniform.uMix, mix);
    gl.uniform2f(uniform.uSpan, span[0], span[1]);
    gl.uniform2f(uniform.uCentre, centre[0], centre[1]);
    gl.uniform2f(uniform.uPointer, pointer.now[0] * 0.012 * span[0], pointer.now[1] * 0.008 * span[1]);
    gl.uniform1f(uniform.uAspect, shape);
    gl.uniform1f(uniform.uFar, view.far);
    gl.uniform1f(uniform.uTime, clock);
    gl.uniform1f(uniform.uCurtain, curtain.now * dim.now);
    gl.uniform1f(uniform.uGrain, still ? 0.016 : 0.03);
    gl.uniform1f(uniform.uHaze, 0.4);
    gl.uniform4fv(uniform.uBeam, beam);
    gl.uniform2fv(uniform.uBeamZ, beamZ);
    gl.uniform3fv(uniform.uBeamC, beamC);
    gl.uniform1i(uniform.uBeams, count);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // a slow machine gets a smaller picture instead of a stuttering one
    if (dt > 0 && frames < 90) {
      frames += 1;
      if (dt > 0.045) slow += 1;
      if (frames === 90 && slow > 45 && quality > 0.45) {
        quality *= 0.7;
        frames = 0;
        slow = 0;
      }
    }
  }

  function frame(ms) {
    raf = 0;
    if (lost || failed) return;
    const t = ms / 1000;
    const dt = last ? Math.min(0.1, t - last) : 0;
    last = t;
    if (!still) clock += dt;

    if (want && want !== current) {
      curtain.to = 0;
      if ((curtain.now < 0.02 || !current) && cache[want] && cache[want].ready) {
        try {
          upload(want);
        } catch (error) {
          fail(error);
          return;
        }
        current = want;
        curtain.now = 0;
        curtain.to = 1;
        if (!ready) {
          ready = true;
          if (onReady) onReady();
        }
        if (onView) onView(current);
      }
    } else {
      curtain.to = 1;
    }

    const fast = 1 - Math.exp(-dt / 0.11);
    const soft = 1 - Math.exp(-dt / 0.4);
    let moving = 0;
    for (const ch of CHANNELS) {
      moving += Math.abs(to[ch].level - now[ch].level);
      now[ch].level = ease(now[ch].level, to[ch].level, fast);
      for (let i = 0; i < 3; i++) {
        moving += Math.abs(to[ch].color[i] - now[ch].color[i]);
        now[ch].color[i] = ease(now[ch].color[i], to[ch].color[i], fast);
      }
    }
    moving += Math.abs(curtain.to - curtain.now) + Math.abs(dim.to - dim.now) + beat;
    curtain.now = ease(curtain.now, curtain.to, 1 - Math.exp(-dt / (curtain.to ? 0.22 : 0.09)));
    dim.now = ease(dim.now, dim.to, fast);
    pointer.now[0] = ease(pointer.now[0], pointer.to[0], soft);
    pointer.now[1] = ease(pointer.now[1], pointer.to[1], soft);
    beat *= Math.exp(-dt / 0.16);
    if (beat < 0.003) beat = 0;

    draw(dt);

    // with motion reduced, the picture is only redrawn while something is changing
    if (!still || moving > 0.002 || Object.keys(flicker).length || (want && want !== current)) wake();
    else last = 0;
  }

  function wake() {
    if (!raf && active && !lost && !failed && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function fail(error) {
    if (failed) return;
    failed = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (onFail) onFail(error);
  }

  let giveUp = 0;
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    lost = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    // a browser that does not hand the graphics back gets the still picture
    clearTimeout(giveUp);
    giveUp = setTimeout(() => lost && fail(new Error("graphics lost")), 5000);
  });
  canvas.addEventListener("webglcontextrestored", () => {
    clearTimeout(giveUp);
    try {
      build();
      if (current) upload(current);
      lost = false;
      last = 0;
      wake();
    } catch (error) {
      fail(error);
    }
  });
  document.addEventListener("visibilitychange", () => {
    last = 0;
    wake();
  });
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(wake).observe(canvas);
  else window.addEventListener("resize", wake);

  try {
    build();
  } catch (error) {
    return null;
  }

  return {
    /** Shows a room; the lights dip while the picture changes. */
    setView(name) {
      if (!views[name] || failed) return;
      want = name;
      load(name).catch((error) => {
        // a room that will not load leaves the one on show; with nothing on show yet, the still picture takes over
        if (!current) fail(error);
        else if (want === name) want = current;
      });
      wake();
    },
    /** Fetches a room's pictures ahead of time. */
    preload(name) {
      if (views[name] && !failed) load(name).catch(() => {});
    },
    /** Level 0 to 1 and colour [r, g, b] of one circuit. instant skips the fade. */
    setChannel(ch, level, color, instant = false) {
      if (!to[ch]) return;
      to[ch].level = level;
      if (color) to[ch].color = color.slice();
      if (instant) {
        now[ch].level = level;
        if (color) now[ch].color = color.slice();
      }
      wake();
    },
    /** A lamp that stutters as it comes on. */
    flick(ch, seconds = 0.9) {
      if (still) return;
      flicker[ch] = { start: clock, length: seconds };
      wake();
    },
    setDim(value) {
      dim.to = value;
      wake();
    },
    /** A beat from the sound check: the stage lamps jump with it. */
    kick(amount = 1) {
      if (still) return;
      beat = Math.max(beat, amount);
      wake();
    },
    /** Where the pointer is over the picture, each from -1 to 1. */
    setPointer(x, y) {
      if (still) return;
      pointer.to = [x, y];
    },
    /** Draws again, after the framing in looks.js changed. */
    refresh() {
      last = 0;
      wake();
    },
    /** Stops drawing while the picture is off screen. */
    setActive(value) {
      active = value;
      last = 0;
      if (value) wake();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    get view() {
      return current;
    },
  };
}
