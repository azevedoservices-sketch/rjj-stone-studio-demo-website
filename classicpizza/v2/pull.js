/* Draws the photograph of the pizza with a slice you can lift.
   The photograph is cut into the room without the slice (shot), the lifted slice and ten strands of cheese (atlas, laid out as parts says;
   made by render/hero). Every position is in the photograph's own units, 832 across the pizza's picture. "u" is how far the slice is above
   the place it has in the photograph: at 0 you see the photograph itself. */
function cheesePull(canvas, shot, atlas, parts) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: true });
  if (!gl) return null;
  const compile = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const link = (vertex, fragment) => {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vertex));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fragment));
    gl.bindAttribLocation(p, 0, "at");
    gl.bindAttribLocation(p, 1, "uv");
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  };
  // at: place in the photograph and nearness (0 is the middle of the pizza). view: left, top, width and height of what is on screen.
  const place = `attribute vec3 at;attribute vec2 uv;uniform vec4 view;uniform vec2 eye;varying vec2 v;
void main(){v=uv;vec2 q=(at.xy+eye*at.z-view.xy)/view.zw;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}`;
  // Phones really do round "mediump" to 16 bits, too coarse to point at one pixel of a photograph this large
  const FINE = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
  const photo = link(place, `${FINE}uniform sampler2D pic;varying vec2 v;void main(){gl_FragColor=texture2D(pic,v);}`),
    vapour = link(
      place,
      `${FINE}uniform sampler2D pic;uniform float time;uniform float much;varying vec2 v;
void main(){vec2 e=v*2.-1.;float m=(1.-smoothstep(.2,1.,abs(e.x+.25*sin(v.y*3.+time*.3))))*smoothstep(0.,.35,v.y)*(1.-smoothstep(.55,1.,v.y));
float w=texture2D(pic,vec2(v.x*.5+.06*sin(v.y*5.-time*.5),v.y*.42+time*.05)).r*texture2D(pic,vec2(v.x*.9+.3,v.y*.7+time*.085)).r;
float a=smoothstep(.16,.62,w)*m*much;gl_FragColor=vec4(vec3(.93,.9,.86)*a,a);}`,
    );
  if (!photo || !vapour) return null;
  const texture = (image, repeat) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (image.data)
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.LUMINANCE,
        image.size,
        image.size,
        0,
        gl.LUMINANCE,
        gl.UNSIGNED_BYTE,
        image.data,
      );
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, side, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return t;
  };
  // cloudy grey that repeats without a seam, for the steam
  function clouds(size) {
    const data = new Uint8Array(size * size);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
      sum = new Float32Array(size * size);
    let total = 0;
    for (let cells = 4, weight = 1; cells <= 32; cells *= 2, weight *= 0.55) {
      const g = Float32Array.from({ length: cells * cells }, rnd);
      total += weight;
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const a = (x / size) * cells,
            b = (y / size) * cells,
            i = a | 0,
            j = b | 0,
            s = (a - i) * (a - i) * (3 - 2 * (a - i)),
            t = (b - j) * (b - j) * (3 - 2 * (b - j)),
            p = (c, d) => g[(d % cells) * cells + (c % cells)];
          sum[y * size + x] +=
            weight *
            ((p(i, j) * (1 - s) + p(i + 1, j) * s) * (1 - t) + (p(i, j + 1) * (1 - s) + p(i + 1, j + 1) * s) * t);
        }
    }
    sum.forEach((v, i) => (data[i] = (255 * v) / total));
    return { data, size };
  }
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const room = texture(shot),
    cut = texture(atlas),
    cloud = texture(clouds(64), true),
    where = [photo, vapour].map(p => ({
      p,
      view: gl.getUniformLocation(p, "view"),
      eye: gl.getUniformLocation(p, "eye"),
      time: gl.getUniformLocation(p, "time"),
      much: gl.getUniformLocation(p, "much"),
    }));

  // how near things are: the wall is far, the table comes towards you
  const near = y => (Math.max(366, y) - 545) / 845,
    SLICE = 0.1;
  const [AW, AH] = parts.size,
    STEP = 5,
    RIGID = 16; // the top of every strand is still the slice's own cheese and moves exactly like it
  const between = (rows, y, k) => {
    let i = 1;
    while (i < rows.length - 1 && rows[i][0] < y) i++;
    const a = rows[i - 1],
      b = rows[i];
    return a[k] + (b[k] - a[k]) * Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
  };
  const strands = parts.strands.map((q, i) => {
    const [bx, by, , bh, ax, ay] = q.box,
      n = Math.round(bh / STEP),
      rows = Array.from({ length: n + 1 }, (_, j) => {
        const y = by + (bh * j) / n,
          l = between(q.rows, y, 1),
          r = between(q.rows, y, 2),
          c = (l + r) / 2;
        return {
          y,
          c,
          w: r - l,
          l: l - 3 - c,
          r: r + 3 - c,
          v: (ay + y - by) / AH,
          ul: (ax + l - 3 - bx) / AW,
          ur: (ax + r + 3 - bx) / AW,
        };
      });
    // Which part gives how much. Pulled apart, thin parts give far more than thick ones; pushed together, all give about the same.
    const share = give => {
      const e = rows.map(o => (o.y < by + RIGID ? 0 : give(o.w))),
        s = [];
      let sum = 0;
      for (let j = n; j >= 0; j--) s[j] = sum += j == n ? 0 : (e[j] + e[j + 1]) / 2;
      return s.map(v => v / sum);
    };
    const apart = share(w => 1 / (w * w + 9)),
      together = share(w => 1 / (w + 14));
    let weak = 0,
      thin = 1e9;
    rows.forEach((o, j) => {
      o.apart = apart[j];
      o.together = together[j];
      if (o.apart > 0.35 && o.apart < 0.75 && o.w < thin) {
        thin = o.w;
        weak = j;
      }
    });
    // cut: 0 whole, up to 1 snapped and sprung back. swing: the loose end, bend: how far the middle lags behind the slice
    return {
      rows,
      weak,
      limit: q.limit,
      side: i % 2 ? 1 : -1,
      cut: 0,
      snapped: false,
      swing: 0,
      swingV: 0,
      bend: 0,
      bendV: 0,
    };
  });

  const data = new Float32Array(5 * (strands.reduce((n, q) => n + (q.rows.length - 1) * 6, 0) + 12 + 6 * 48));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let o = 0;
  const corner = (x, y, z, u, v) => {
    data[o++] = x;
    data[o++] = y;
    data[o++] = z;
    data[o++] = u;
    data[o++] = v;
  };
  const four = (a, b, c, d) => {
    corner(...a);
    corner(...b);
    corner(...c);
    corner(...b);
    corner(...d);
    corner(...c);
  };

  // The room never changes: rows of the photograph, each with its own nearness
  const [sx, sy, sw, sh] = parts.area[shot.naturalWidth > shot.naturalHeight ? "wide" : "tall"],
    ROWS = 48;
  // and it goes on a little beyond its own edges, so that no camera movement shows where it ends
  const MORE = 40,
    left = -MORE / sw;
  for (let i = 0; i < ROWS; i++) {
    const a = i ? i / ROWS : -MORE / sh,
      b = i < ROWS - 1 ? (i + 1) / ROWS : 1 + MORE / sh,
      y0 = sy + sh * a,
      y1 = sy + sh * b,
      l = sx - MORE,
      r = sx + sw + MORE;
    four(
      [l, y0, near(y0), left, a],
      [r, y0, near(y0), 1 - left, a],
      [l, y1, near(y1), left, b],
      [r, y1, near(y1), 1 - left, b],
    );
  }
  four([60, 60, -0.1, 0, 1], [700, 60, -0.1, 1, 1], [60, 520, -0.1, 0, 0], [700, 520, -0.1, 1, 0]);
  const FIXED = o,
    ROOM = ROWS * 6;
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, o));

  // Where the slice takes a point of the photograph: it turns a little around the hand that holds the server, and comes closer as it rises
  const PX = 826,
    PY = 204;
  let cos = 1,
    sin = 0,
    tx = PX,
    ty = PY;
  function pose({ u, side, tilt }) {
    const a = tilt - u * 0.00055,
      z = 1 + u * 0.00035;
    cos = Math.cos(a) * z;
    sin = Math.sin(a) * z;
    tx = PX + side + Math.max(0, u) * 0.1;
    ty = PY - u;
  }
  const carryX = (x, y) => tx + (x - PX) * cos - (y - PY) * sin,
    carryY = (x, y) => ty + (x - PX) * sin + (y - PY) * cos;

  const X = [],
    Y = [],
    wide = [];
  function strand(q, u) {
    const r = q.rows,
      n = r.length - 1,
      foot = near(r[n].y);
    for (let j = 0; j <= n; j++) {
      const k = r[j],
        s = u < 0 ? k.together : k.apart;
      X[j] =
        k.c +
        (carryX(k.c, k.y) - k.c) * s +
        Math.sin(Math.PI * Math.min(1, s)) * (q.bend + (u < 0 ? q.side * -u * 0.05 : 0));
      Y[j] = k.y + (carryY(k.c, k.y) - k.y) * s;
    }
    // it gets thinner as it gets longer: the same cheese has to do
    for (let j = 0; j <= n; j++) {
      const a = Math.max(0, j - 1),
        b = Math.min(n, j + 1);
      wide[j] =
        r[j].apart > 0.999
          ? 1
          : Math.min(
              1.35,
              Math.max(
                0.4,
                Math.sqrt(
                  Math.hypot(r[b].c - r[a].c, r[b].y - r[a].y) / Math.max(0.01, Math.hypot(X[b] - X[a], Y[b] - Y[a])),
                ),
              ),
            );
    }
    if (q.cut > 0) {
      // snapped: both ends spring back, thicken and round off; the lower one sinks into the pizza
      const back = 1 - (1 - q.cut) ** 3,
        ends = [
          [X[0], Y[0], 1 - 0.72 * back],
          [X[n], Y[n], 1 - 0.92 * back],
        ],
        bx = X[q.weak],
        by = Y[q.weak],
        reach = ends.map(([x, y, f]) => Math.hypot(bx - x, by - y) * f);
      for (let j = 0; j <= n; j++) {
        const low = j > q.weak ? 1 : 0,
          [ex, ey, f] = ends[low],
          d = Math.hypot(X[j] - ex, Y[j] - ey) * f;
        X[j] = ex + (X[j] - ex) * f + (low ? q.side * back * (d / 30) ** 2 * 6 : q.swing * (d / 60) ** 2 * 10);
        Y[j] = ey + (Y[j] - ey) * f + (low ? back * Math.min(4, d * 0.2) : 0);
        wide[j] *= f ** -0.3;
        const round = (r[j].w * wide[j]) / 2 + 1.5,
          left = Math.min(1, Math.max(0, (reach[low] - d) / round));
        wide[j] *= Math.sqrt(1 - (1 - left) ** 2);
      }
    }
    for (let j = 0; j < n; j++) {
      if (q.cut > 0 && j == q.weak) continue;
      const a = r[j],
        b = r[j + 1],
        z0 = foot + (SLICE - foot) * a.apart,
        z1 = foot + (SLICE - foot) * b.apart;
      four(
        [X[j] + a.l * wide[j], Y[j], z0, a.ul, a.v],
        [X[j] + a.r * wide[j], Y[j], z0, a.ur, a.v],
        [X[j + 1] + b.l * wide[j + 1], Y[j + 1], z1, b.ul, b.v],
        [X[j + 1] + b.r * wide[j + 1], Y[j + 1], z1, b.ur, b.v],
      );
    }
  }

  /** view: [left, top, width, height] in the photograph; eye: how far the camera has moved sideways and down */
  function draw(slice, view, eye, time, steam) {
    o = FIXED;
    pose(slice);
    for (const q of strands) strand(q, slice.u);
    const [x, y, w, h, ax, ay] = parts.slice,
      at = (a, b) => [carryX(x + a, y + b), carryY(x + a, y + b), SLICE, (ax + a) / AW, (ay + b) / AH];
    four(at(0, 0), at(w, 0), at(0, h), at(w, h));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.07, 0.04, 0.035, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferSubData(gl.ARRAY_BUFFER, FIXED * 4, data.subarray(FIXED, o));
    const use = i => {
      gl.useProgram(where[i].p);
      gl.uniform4fv(where[i].view, view);
      gl.uniform2fv(where[i].eye, eye);
    };
    use(0);
    gl.bindTexture(gl.TEXTURE_2D, room);
    gl.drawArrays(gl.TRIANGLES, 0, ROOM);
    if (steam > 0) {
      use(1);
      gl.uniform1f(where[1].time, time);
      gl.uniform1f(where[1].much, steam);
      gl.bindTexture(gl.TEXTURE_2D, cloud);
      gl.drawArrays(gl.TRIANGLES, ROOM, 6);
      use(0);
    }
    gl.bindTexture(gl.TEXTURE_2D, cut);
    gl.drawArrays(gl.TRIANGLES, FIXED / 5, (o - FIXED) / 5);
  }

  /** lets time pass for the cheese. v: how fast the slice moves sideways */
  function step(dt, slice, v) {
    for (const q of strands) {
      if (!q.snapped && slice.u > q.limit) {
        q.snapped = true;
        q.cut = 0.02;
        q.swingV += q.side * 5;
      } else if (q.snapped && slice.u < -52) q.snapped = false; // back on the pizza, the cheese melts together again
      q.cut = q.snapped ? Math.min(1, q.cut + dt * 2.8) : Math.max(0, q.cut - dt * 5);
      q.swingV += (-q.swing * 46 - q.swingV * 2.6 - v * 0.05) * dt;
      q.swing += q.swingV * dt;
      q.bendV += (-q.bend * 90 - q.bendV * 7 - v * 2.2) * dt;
      q.bend += q.bendV * dt;
    }
  }
  /** no movement in between: every strand is either whole or gone */
  function settle(slice) {
    for (const q of strands) {
      q.snapped = slice.u > q.limit || (q.snapped && slice.u >= -52);
      q.cut = q.snapped ? 1 : 0;
      q.swing = q.swingV = q.bend = q.bendV = 0;
    }
  }
  return { draw, step, settle, strands, gl };
}
