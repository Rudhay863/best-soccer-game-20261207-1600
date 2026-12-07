// audio.js — every sound is synthesized with WebAudio, so the game ships
// no audio files: a kick thump, a whistle, a crowd swell and a goal horn.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freqStart, freqEnd, duration, type, gainValue, when = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  function noiseBurst(duration, gainValue, filterFreq) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    // A soft thump when a boot meets the ball.
    kick(power = 1) {
      tone(160, 55, 0.12, 'sine', 0.5 * power);
      noiseBurst(0.06, 0.25 * power, 900);
    },
    // A crisp pass: shorter and higher than a kick.
    pass() {
      tone(320, 180, 0.08, 'triangle', 0.3);
    },
    // The referee's whistle: two blasts, or one long blast for full time.
    whistle(long = false) {
      tone(2350, 2350, long ? 0.9 : 0.28, 'square', 0.12);
      tone(2350, 2350, long ? 0.9 : 0.28, 'square', 0.12, long ? 0 : 0.38);
    },
    // The crowd rises as a goal goes in: noise swells, then a horn.
    goalCheer() {
      noiseBurst(2.2, 0.55, 1200);
      tone(220, 220, 0.7, 'sawtooth', 0.1, 0.1);
      tone(277, 277, 0.7, 'sawtooth', 0.1, 0.1);
      tone(330, 330, 0.9, 'sawtooth', 0.12, 0.15);
    },
    // A save: a short gasp from the crowd.
    saveGasp() {
      noiseBurst(0.5, 0.3, 1800);
    },
  };
}
