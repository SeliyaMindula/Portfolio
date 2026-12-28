/**
 * Tiny synthesised sound engine (Web Audio), so no audio files are
 * downloaded: a looping filtered-noise waterfall, laser shots and hit chimes.
 * The AudioContext is created lazily on the first user gesture, as browsers
 * require, and everything is silent when sound is disabled.
 */
export const createAudio = () => {
  let ctx = null;
  let master = null;
  let waterGain = null;
  let enabled = true;

  const ensure = () => {
    if (ctx || typeof window === "undefined") return ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.8 : 0;
    master.connect(ctx.destination);

    // Brown noise → low-pass ≈ rushing water.
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    waterGain = ctx.createGain();
    waterGain.gain.value = 0;
    source.connect(filter).connect(waterGain).connect(master);
    source.start();
    return ctx;
  };

  const blip = ({ type = "sine", from, to, duration, volume }) => {
    if (!enabled || !ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(to, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  };

  return {
    /** Call from a click/key handler to unlock audio on iOS/Safari. */
    unlock: () => {
      if (!enabled) return;
      ensure();
      if (ctx?.state === "suspended") ctx.resume().catch(() => {});
    },
    setEnabled: (value) => {
      enabled = value;
      if (master) master.gain.setTargetAtTime(value ? 0.8 : 0, ctx.currentTime, 0.05);
    },
    /** 0..1 waterfall loudness (based on distance), smoothed. */
    setWaterfall: (level) => {
      if (!waterGain) return;
      waterGain.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.35, ctx.currentTime, 0.25);
    },
    shot: () => blip({ type: "sawtooth", from: 1400, to: 180, duration: 0.12, volume: 0.07 }),
    hit: (combo = 1) => blip({ type: "triangle", from: 660 + combo * 110, to: 1320 + combo * 160, duration: 0.16, volume: 0.12 }),
    end: () => blip({ type: "sine", from: 520, to: 1040, duration: 0.45, volume: 0.12 }),
    dispose: () => {
      if (ctx) ctx.close().catch(() => {});
      ctx = null;
    },
  };
};
