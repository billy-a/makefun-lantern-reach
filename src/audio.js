// Small Web Audio synth: no sound files, everything is an oscillator.
// The context starts on the first input, and the master gain never drops to
// exactly zero, so a muted game still holds its audio graph.
export function createAudio() {
  let ctx = null;
  let master = null;
  let thrustOsc = null;
  let thrustGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0.0001 : 0.14;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0.0001 : 0.14;
      if (muted) this.thrustOff();
      return muted;
    },
    isMuted() {
      return muted;
    },
    thrustOn() {
      if (!ensure() || muted || thrustOsc) return;
      thrustOsc = ctx.createOscillator();
      thrustGain = ctx.createGain();
      thrustOsc.type = 'sawtooth';
      thrustOsc.frequency.value = 62;
      thrustGain.gain.value = 0.0001;
      thrustGain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.1);
      thrustOsc.connect(thrustGain);
      thrustGain.connect(master);
      thrustOsc.start();
    },
    thrustOff() {
      if (!thrustOsc) return;
      try {
        thrustGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
        thrustOsc.stop(ctx.currentTime + 0.12);
      } catch {
        // The oscillator already stopped: nothing to silence.
      }
      thrustOsc = null;
      thrustGain = null;
    },
    scanPing() {
      tone(880, 0.25, 'sine', 0.2, 0, 1320);
    },
    discover() {
      tone(523, 0.18, 'sine', 0.22);
      tone(659, 0.18, 'sine', 0.22, 0.09);
      tone(784, 0.3, 'sine', 0.22, 0.18);
    },
    hit() {
      tone(140, 0.25, 'square', 0.2, 0, 45);
    },
    buy() {
      tone(660, 0.12, 'triangle', 0.2);
      tone(990, 0.2, 'triangle', 0.2, 0.08);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'sine', 0.2, i * 0.12));
    },
    lose() {
      tone(220, 0.5, 'sawtooth', 0.15, 0, 110);
      tone(165, 0.7, 'sawtooth', 0.15, 0.2, 82);
    },
  };
}
