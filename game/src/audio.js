// audio.js — procedural sound, no files: a scan that answers, a survey that
// lands, a dock that clunks. All synthesized with WebAudio, all mutable.

export function createAudio() {
  let ctx = null;
  let master = null;
  let enabled = true;
  let thrustNode = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!enabled || !ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain || 0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggle() { enabled = !enabled; if (!enabled && thrustNode) { try { thrustNode.stop(); } catch (e) {} thrustNode = null; } return enabled; },
    isEnabled() { return enabled; },
    scan() { tone(880, 0.5, 'sine', 0.14, 1760); tone(440, 0.7, 'sine', 0.07, 880); },
    reveal() { tone(1320, 0.18, 'triangle', 0.12); setTimeout(() => tone(1760, 0.22, 'triangle', 0.1), 70); },
    surveyTick(progress) { tone(520 + progress * 500, 0.09, 'sine', 0.05); },
    discovery() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.14), i * 90)); },
    perfectSurvey() { [784, 1046, 1318, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.13), i * 70)); },
    comet() { tone(1400, 0.9, 'sine', 0.09, 320); tone(700, 0.9, 'triangle', 0.05, 160); },
    cometDone() { [659, 880, 1174, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'triangle', 0.13), i * 80)); },
    fanfare() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.13), i * 120)); },
    dock() { tone(140, 0.25, 'square', 0.1, 90); setTimeout(() => tone(220, 0.2, 'triangle', 0.1), 120); },
    buy() { tone(990, 0.12, 'triangle', 0.12); setTimeout(() => tone(1480, 0.16, 'triangle', 0.1), 60); },
    hit() { tone(110, 0.22, 'sawtooth', 0.16, 55); },
    alarm() { tone(740, 0.16, 'square', 0.07); setTimeout(() => tone(740, 0.16, 'square', 0.07), 200); },
    win() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.15), i * 130)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'sine', 0.14), i * 160)); },
    thrust(on, boost) {
      if (!enabled || !ensure()) return;
      if (on && !thrustNode) {
        const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buffer; src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = boost ? 900 : 480;
        const g = ctx.createGain(); g.gain.value = 0.05;
        src.connect(filter); filter.connect(g); g.connect(master);
        src.start();
        thrustNode = src;
      } else if (!on && thrustNode) {
        try { thrustNode.stop(); } catch (e) {}
        thrustNode = null;
      }
    },
  };
}
