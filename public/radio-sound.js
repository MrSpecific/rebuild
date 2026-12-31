/** The small noises a two-way radio makes, built from filtered static. Nothing plays until the page has been touched. */
export function radioSound(isMuted) {
  let ctx, out, noise;
  const start = () => {
    const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Ctx || globalThis.navigator?.userActivation?.hasBeenActive === false) return false;
    if (!ctx) {
      ctx = new Ctx(); out = ctx.createGain(); out.gain.value = .3; out.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return true;
  };
  /** Static through a small speaker. */
  const hiss = (at, length, level, tone = 1700, sharp = .6) => {
    const from = ctx.currentTime + at, source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = noise; source.loop = true; filter.type = "bandpass"; filter.frequency.value = tone; filter.Q.value = sharp;
    gain.gain.setValueAtTime(0, from); gain.gain.linearRampToValueAtTime(level, from + .004);
    gain.gain.setValueAtTime(level, from + length * .6); gain.gain.linearRampToValueAtTime(0, from + length);
    source.connect(filter).connect(gain).connect(out); source.start(from, Math.random() * .5); source.stop(from + length + .02);
  };
  const click = (at = 0, level = .7) => { hiss(at, .012, level, 3200, 1.2); hiss(at, .02, level * .8, 260, 1.5); };
  const sounds = {
    click: () => click(),
    tuned: () => hiss(0, .09, .22),
    on: () => { click(); hiss(.05, .5, .4); },
    off: () => click(0, .9),
    listen: () => { click(0, .5); hiss(.03, .6, .28); },
    scan: () => hiss(0, .03, .16, 2200, 1),
    talk: () => { click(); hiss(.45, .14, .35); },
    clear: () => { hiss(0, .1, .5); hiss(.75, .16, .4); },
    scratchy: () => { hiss(0, .12, .5); hiss(.12, .75, .2, 1200); hiss(.87, .2, .45); },
  };
  return function play(name) {
    if (isMuted() || !start()) return;
    if (ctx.state === "running") return sounds[name]();
    // A sleeping speaker shouldn't save noises up for later.
    const asked = Date.now();
    ctx.resume().then(() => { if (Date.now() - asked < 300 && !isMuted()) sounds[name](); }).catch(() => {});
  };
}
