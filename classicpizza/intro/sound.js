/* The film's sound by itself, for when the page draws the film (reel.js). A small file, fetched the first time somebody taps Sound,
   and started at the very moment the picture is at. */
const soundtrack = url => {
  let context = null,
    volume = null,
    data = null,
    node = null,
    zero = 0,
    turn = 0;
  const silence = () => {
    if (node) node.disconnect();
    node = null;
  };
  const startAt = moment => {
    silence();
    node = context.createBufferSource();
    node.buffer = data;
    node.connect(volume);
    node.start(0, Math.max(0, moment));
    zero = context.currentTime - moment;
  };
  const tooLong = () => new Promise((_, no) => setTimeout(no, 2500));
  return {
    // has to be called during the tap itself, or a phone stays silent
    async wake() {
      if (!context) {
        // without this, an iPhone with its silent switch on would not play it, although it does play the sound of a video
        if (navigator.audioSession) navigator.audioSession.type = "playback";
        context = new (window.AudioContext || window.webkitAudioContext)();
        volume = context.createGain();
        volume.connect(context.destination);
      }
      await context.resume();
    },
    // now: gives the time in the film at this moment. Fails if there will be no sound, so the button never claims there is
    async play(now) {
      const mine = ++turn,
        awake = this.wake();
      if (!data) {
        const answer = await fetch(url);
        if (!answer.ok) throw Error("no sound file");
        data = await context.decodeAudioData(await answer.arrayBuffer());
      }
      await Promise.race([awake, tooLong()]);
      if (mine == turn) startAt(now());
    },
    stop() {
      turn++;
      silence();
    },
    // where the sound is that can be heard right now, or null
    time: () => (node && context.state == "running" ? context.currentTime - zero - (context.outputLatency || 0) : null),
    startAt,
    pause: () => context && context.suspend(),
    resume: () => context && context.resume(),
    fade() {
      if (!context) return;
      volume.gain.setValueAtTime(1, context.currentTime);
      volume.gain.linearRampToValueAtTime(0, context.currentTime + 0.35);
    },
    close() {
      this.stop();
      if (!context) return;
      context.close();
      if (navigator.audioSession) navigator.audioSession.type = "auto";
    },
  };
};
