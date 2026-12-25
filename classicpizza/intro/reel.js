/* Plays our own MP4 without a <video>. It reads the file's index, decodes the pictures itself and draws the right one for each moment,
   so the film also runs where the phone refuses to start a video (Low Power Mode, some in-app browsers), and while the file is still arriving. */
const reel = (size, cv) => {
  let buf = new Uint8Array(size),
    D = new DataView(buf.buffer),
    got = 0,
    S = null,
    cfg = null,
    dec = null,
    next = 0,
    pics = [],
    at = -1,
    fin = false,
    flushed = false,
    bad = false,
    first = null;
  const u32 = a => D.getUint32(a),
    name = a => String.fromCharCode(buf[a], buf[a + 1], buf[a + 2], buf[a + 3]);
  const kids = (a, z) => {
    const o = [];
    while (a + 8 <= z) {
      const n = u32(a);
      if (n < 8) break;
      o.push({ t: name(a + 4), a: a + 8, z: a + n });
      a += n;
    }
    return o;
  };
  const into = (b, ...path) => path.reduce((q, n) => q && kids(q.a, q.z).find(k => k.t == n), b);
  // the index at the front of the file: where each picture is, when it is shown, and which ones stand on their own
  function index() {
    const m = kids(0, got).find(k => k.t == "moov");
    if (!m || m.z > got) return;
    const tr = kids(m.a, m.z).find(k => k.t == "trak" && name(into(k, "mdia", "hdlr").a + 8) == "vide"),
      md = into(tr, "mdia", "mdhd"),
      scale = u32(md.a + (buf[md.a] ? 20 : 12)),
      b = into(tr, "mdia", "minf", "stbl"),
      runs = (n, w) => {
        const x = into(b, n),
          o = [];
        if (x)
          for (let i = 0; i < u32(x.a + 4); i++) o.push(w.map((_, j) => D.getInt32(x.a + 8 + 4 * (i * w.length + j))));
        return o;
      },
      sd = into(b, "stsd"),
      e = kids(sd.a + 8, sd.z)[0],
      c = kids(e.a + 78, e.z).find(k => k.t == "avcC"),
      z = into(b, "stsz"),
      N = u32(z.a + 8),
      fixed = u32(z.a + 4),
      off = runs("stco", [0]).map(q => q[0] >>> 0),
      sc = runs("stsc", [0, 0, 0]),
      key = new Set(runs("stss", [0]).map(q => q[0] - 1)),
      dt = runs("stts", [0, 0]),
      ct = runs("ctts", [0, 0]);
    if (!c) throw Error("not H.264");
    cfg = {
      codec: "avc1." + [1, 2, 3].map(i => buf[c.a + i].toString(16).padStart(2, "0")).join(""),
      description: buf.slice(c.a, c.z),
      codedWidth: D.getUint16(e.a + 24),
      codedHeight: D.getUint16(e.a + 26),
    };
    const L = [];
    off.forEach((o, i) => {
      const k = sc.filter(q => q[0] <= i + 1).pop()[1];
      for (let j = 0; j < k && L.length < N; j++) {
        const n = fixed || u32(z.a + 12 + 4 * L.length);
        L.push({ o, n, k: key.has(L.length) });
        o += n;
      }
    });
    let i = 0,
      t = 0;
    for (const [n, d] of dt)
      for (let j = 0; j < n && i < N; j++) {
        L[i++].t = t;
        t += d;
      }
    i = 0;
    for (const [n, d] of ct) for (let j = 0; j < n && i < N; j++) L[i++].t += d;
    const t0 = Math.min(...L.map(q => q.t));
    for (const q of L) q.t = (q.t - t0) / scale;
    S = L;
  }
  const fail = () => {
    bad = true;
    first && first(0);
  };
  // hand the decoder only what is needed soon, so memory stays small
  function feed() {
    if (!S || !dec || dec.state != "configured") return;
    while (next < S.length && S[next].o + S[next].n <= got && pics.length + dec.decodeQueueSize < 8) {
      const q = S[next++];
      dec.decode(
        new EncodedVideoChunk({
          type: q.k ? "key" : "delta",
          timestamp: Math.round(q.t * 1e6),
          data: buf.subarray(q.o, q.o + q.n),
        }),
      );
    }
    if (next == S.length && !flushed) {
      flushed = true;
      dec.flush().then(() => {
        fin = true;
      }, fail);
    }
  }
  return {
    push(b) {
      if (got + b.length > buf.length) {
        const n = new Uint8Array((got + b.length) * 2);
        n.set(buf.subarray(0, got));
        buf = n;
        D = new DataView(buf.buffer);
      }
      buf.set(b, got);
      got += b.length;
      if (!S && !bad)
        try {
          index();
        } catch {
          bad = true;
        }
    },
    get bad() {
      return bad;
    },
    // at this many bytes a second, will every picture be here before it is due?
    enough: v => !!S && S.every(q => q.o + q.n <= got || (v > 0 && ((q.o + q.n - got) / v) * 1.25 < q.t)),
    // decode the opening picture and put it on the canvas
    async open() {
      if (bad || !S || !(await VideoDecoder.isConfigSupported(cfg)).supported) return 0;
      const ok = new Promise(k => {
        first = k;
        setTimeout(k, 2500, 0);
      });
      dec = new VideoDecoder({
        output(p) {
          if (p.timestamp / 1e6 <= at || bad) return p.close();
          let i = pics.length;
          while (i && pics[i - 1].timestamp > p.timestamp) i--;
          pics.splice(i, 0, p);
          first(1);
        },
        error: fail,
      });
      dec.configure(cfg);
      feed();
      if (!(await ok) || bad) return 0;
      this.draw(0);
      return at >= 0;
    },
    // draw the picture for film time t. -1: not here yet, 0: fine, 1: that was the last one
    draw(t) {
      if (bad) return -1;
      let p = null;
      while (pics.length && pics[0].timestamp / 1e6 <= t + 0.004) {
        p && p.close();
        p = pics.shift();
      }
      if (p) {
        cv.getContext("2d", { alpha: false }).drawImage(p, 0, 0, cv.width, cv.height);
        at = p.timestamp / 1e6;
        p.close();
      }
      feed();
      return pics.length ? 0 : fin ? 1 : t > at + 0.06 ? -1 : 0;
    },
    close() {
      bad = true;
      for (const p of pics) p.close();
      pics = [];
      if (dec && dec.state != "closed") dec.close();
    },
  };
};
