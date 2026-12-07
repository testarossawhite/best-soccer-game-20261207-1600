// Golden Hour Derby — WebAudio synth sound effects.
// One job: every sound in the game, synthesized live, no audio files.
// A kick thump, a referee whistle, and a crowd cheer; nothing here can
// throw — audio is decoration, so a missing AudioContext just silences it.

export function createAudio() {
  let ctx = null;
  let cheerGain = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      cheerGain = ctx.createGain();
      cheerGain.gain.value = 0.0;
      cheerGain.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  // Short low thump: a sine that falls from 160 Hz to 55 Hz.
  function kick(power = 1) {
    const c = ensure();
    if (!c || c.state === 'suspended') return;
    try {
      const t = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
      gain.gain.setValueAtTime(0.5 * power, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    } catch { /* sound is optional */ }
  }

  // Referee whistle: two sharp square-wave bursts at ~2350 Hz.
  function whistle(long = false) {
    const c = ensure();
    if (!c || c.state === 'suspended') return;
    try {
      const t = c.currentTime;
      const bursts = long ? [0, 0.28, 0.56] : [0, 0.22];
      for (const off of bursts) {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2350, t + off);
        osc.frequency.setValueAtTime(2480, t + off + 0.08);
        gain.gain.setValueAtTime(0.0001, t + off);
        gain.gain.exponentialRampToValueAtTime(0.12, t + off + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + off + 0.2);
        osc.connect(gain).connect(c.destination);
        osc.start(t + off);
        osc.stop(t + off + 0.22);
      }
    } catch { /* sound is optional */ }
  }

  // Crowd cheer: filtered noise that swells, then fades over ~1.6 s.
  function cheer() {
    const c = ensure();
    if (!c || c.state === 'suspended') return;
    try {
      const t = c.currentTime;
      const len = Math.floor(c.sampleRate * 1.6);
      const buffer = c.createBuffer(1, len, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 1.5;
      }
      const src = c.createBufferSource();
      src.buffer = buffer;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const gain = c.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.5, t + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
      src.connect(filter).connect(gain).connect(c.destination);
      src.start(t);
    } catch { /* sound is optional */ }
  }

  return {
    unlock() { ensure(); },
    kick,
    whistle,
    cheer,
  };
}
