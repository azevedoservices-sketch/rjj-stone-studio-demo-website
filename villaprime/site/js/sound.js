// The sound check: a small drum machine and bass, made in the browser, one groove per look.
// It only starts when the visitor asks for it, and it tells the stage when a beat lands.

// Sixteen steps to the bar. Numbers are loudness from 0 to 1; bass holds notes as semitones above A.
const GROOVES = {
  casa: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0.7, 0, 0, 1, 0, 0, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0.5, 0, 0.3, 0, 0.5, 0, 0.3, 0, 0.5, 0, 0.3, 0, 0.5, 0, 0.3, 0.2],
    bass: [0, null, null, null, null, null, null, 0, null, null, 3, null, null, null, 10, null],
  },
  latina: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0.9, 0, 0, 1, 0, 0, 0, 0, 0.9, 0, 0, 1, 0],
    hat: [0, 0, 0.4, 0, 0, 0, 0.4, 0, 0, 0, 0.4, 0, 0, 0, 0.4, 0],
    bass: [0, null, null, 0, null, null, 3, null, 0, null, null, 0, null, null, 7, null],
  },
  sertaneja: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0.5, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0.5, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0.5, 0],
    bass: [0, null, null, null, 7, null, null, null, 0, null, null, null, 7, null, 5, null],
  },
  prime: {
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    clap: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 0, 0.6, 0, 0, 0, 0.6, 0, 0, 0, 0.6, 0, 0, 0, 0.6, 0.3],
    bass: [null, null, 0, null, null, null, 0, null, null, null, 3, null, null, null, 10, null],
  },
  pagode: {
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 0.8, 0, 0, 0, 0.6, 0, 0, 0],
    clap: [0.7, 0, 0, 0.7, 0, 0, 0.7, 0, 0, 0.7, 0.5, 0, 0, 0.7, 0, 0],
    hat: [0.5, 0.25, 0.25, 0.4, 0.5, 0.25, 0.25, 0.4, 0.5, 0.25, 0.25, 0.4, 0.5, 0.25, 0.25, 0.4],
    bass: [0, null, null, null, null, null, 7, null, 0, null, null, null, null, null, 10, null],
  },
};

/** onBeat(strength) is called as each kick sounds. Returns null where the browser has no sound. */
export function createSound({ onBeat } = {}) {
  const Audio = self.AudioContext || self.webkitAudioContext;
  if (!Audio) return null;

  let context = null;
  let out = null;
  let noise = null;
  let timer = 0;
  let step = 0;
  let next = 0;
  let groove = GROOVES.casa;
  let tempo = 92;
  let playing = false;

  function prepare() {
    context = new Audio();
    const squeeze = context.createDynamicsCompressor();
    out = context.createGain();
    out.gain.value = 0;
    out.connect(squeeze);
    squeeze.connect(context.destination);
    // one second of hiss, reused by the clap and the hi-hat
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  function envelope(at, peak, length) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(peak, at);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + length);
    gain.connect(out);
    return gain;
  }

  function kick(at, loud) {
    const tone = context.createOscillator();
    tone.type = "sine";
    tone.frequency.setValueAtTime(140, at);
    tone.frequency.exponentialRampToValueAtTime(44, at + 0.11);
    tone.connect(envelope(at, 0.9 * loud, 0.3));
    tone.start(at);
    tone.stop(at + 0.32);
  }

  function hiss(at, loud, length, type, frequency) {
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    source.connect(filter);
    filter.connect(envelope(at, loud, length));
    source.start(at, Math.random() * 0.5, length + 0.02);
  }

  function bass(at, semitone, length) {
    const tone = context.createOscillator();
    tone.type = "triangle";
    tone.frequency.value = 55 * Math.pow(2, semitone / 12);
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    tone.connect(filter);
    filter.connect(envelope(at, 0.5, length));
    tone.start(at);
    tone.stop(at + length + 0.02);
  }

  function schedule() {
    const stepLength = 60 / tempo / 4;
    while (next < context.currentTime + 0.14) {
      const loud = groove.kick[step];
      if (loud) {
        kick(next, loud);
        if (onBeat) setTimeout(onBeat, Math.max(0, (next - context.currentTime) * 1000), loud);
      }
      if (groove.clap[step]) hiss(next, 0.34 * groove.clap[step], 0.13, "bandpass", 1700);
      if (groove.hat[step]) hiss(next, 0.16 * groove.hat[step], 0.045, "highpass", 7200);
      if (groove.bass[step] != null) bass(next, groove.bass[step], stepLength * 2.2);
      next += stepLength;
      step = (step + 1) % 16;
    }
  }

  function halt() {
    clearInterval(timer);
    timer = 0;
  }

  document.addEventListener("visibilitychange", () => {
    if (!context || !playing) return;
    if (document.hidden) {
      halt();
      context.suspend();
    } else {
      context.resume().then(() => {
        step = 0;
        next = context.currentTime + 0.08;
        if (!timer) timer = setInterval(schedule, 30);
      });
    }
  });

  return {
    /** Call from a click. Resolves true when sound is running. */
    async start() {
      try {
        if (!context) prepare();
        await context.resume();
      } catch {
        return false;
      }
      if (context.state !== "running") return false;
      playing = true;
      step = 0;
      next = context.currentTime + 0.08;
      out.gain.cancelScheduledValues(context.currentTime);
      out.gain.setTargetAtTime(0.55, context.currentTime, 0.08);
      if (!timer) timer = setInterval(schedule, 30);
      return true;
    },
    stop() {
      if (!context) return;
      playing = false;
      halt();
      out.gain.cancelScheduledValues(context.currentTime);
      out.gain.setTargetAtTime(0, context.currentTime, 0.06);
    },
    /** Changes groove and tempo with the look; an unknown look keeps the house groove. */
    setLook(name, bpm) {
      groove = GROOVES[name] || GROOVES.casa;
      tempo = bpm || 92;
    },
    get playing() {
      return playing;
    },
  };
}
