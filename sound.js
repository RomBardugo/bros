// Game sounds, made in the browser with Web Audio (no audio files).
// Imposter never calls these: a sound would give the imposter away.
(function () {
  let ctx = null;
  let muted = false;
  try { muted = localStorage.getItem('bros.muted') === '1'; } catch (e) { /* storage blocked */ }

  function audio() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    if (!ctx) ctx = new C();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(ac, t, f, at, d, type, vol, f2) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t + at);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + at + d);
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + d);
    o.connect(g);
    g.connect(ac.destination);
    o.start(t + at);
    o.stop(t + at + d + 0.05);
  }

  const SOUNDS = {
    pop: (ac, t) => tone(ac, t, 420, 0, 0.09, 'sine', 0.2, 900),
    beep: (ac, t) => tone(ac, t, 660, 0, 0.18, 'square', 0.12),
    go: (ac, t) => { tone(ac, t, 880, 0, 0.12, 'square', 0.13); tone(ac, t, 1320, 0.1, 0.45, 'square', 0.13); },
    correct: (ac, t) => { tone(ac, t, 784, 0, 0.1, 'square', 0.12); tone(ac, t, 1175, 0.08, 0.3, 'square', 0.12); },
    skip: (ac, t) => tone(ac, t, 240, 0, 0.35, 'sawtooth', 0.14, 90),
    tick: (ac, t) => tone(ac, t, 1400, 0, 0.04, 'triangle', 0.14),
    timeup: (ac, t) => { tone(ac, t, 330, 0, 0.25, 'sawtooth', 0.16); tone(ac, t, 330, 0.3, 0.25, 'sawtooth', 0.16); tone(ac, t, 220, 0.6, 0.8, 'sawtooth', 0.16); },
    win: (ac, t) => {
      [523, 659, 784].forEach((f, i) => tone(ac, t, f, i * 0.13, 0.14, 'square', 0.12));
      tone(ac, t, 1047, 0.39, 0.7, 'square', 0.12); tone(ac, t, 784, 0.39, 0.7, 'triangle', 0.1); tone(ac, t, 523, 0.39, 0.7, 'triangle', 0.1);
    },
    move: (ac, t) => { tone(ac, t, 300, 0, 0.16, 'sine', 0.18, 1000); tone(ac, t, 1200, 0.12, 0.08, 'triangle', 0.12); },
    shuffle: (ac, t) => { for (let i = 0; i < 10; i++) tone(ac, t, 500 + Math.random() * 700, i * 0.05, 0.04, 'square', 0.07); },
    flip: (ac, t) => { tone(ac, t, 220, 0, 0.12, 'triangle', 0.16, 660); tone(ac, t, 990, 0.1, 0.06, 'square', 0.06); },
    miss: (ac, t) => { tone(ac, t, 392, 0, 0.16, 'triangle', 0.13); tone(ac, t, 311, 0.14, 0.28, 'triangle', 0.13); },
    yourturn: (ac, t) => { tone(ac, t, 988, 0, 0.1, 'sine', 0.16); tone(ac, t, 1319, 0.1, 0.22, 'sine', 0.16); },
    reveal: (ac, t) => { tone(ac, t, 523, 0, 0.12, 'sine', 0.15); tone(ac, t, 784, 0.1, 0.12, 'sine', 0.15); tone(ac, t, 1047, 0.2, 0.3, 'sine', 0.15); },
  };

  window.BrosSound = {
    play(name) {
      if (muted) return;
      try {
        const ac = audio();
        if (!ac || !SOUNDS[name]) return;
        SOUNDS[name](ac, ac.currentTime + 0.01);
      } catch (e) { /* sound is optional */ }
    },
    unlock() { try { audio(); } catch (e) { /* ignore */ } },
    isMuted() { return muted; },
    setMuted(value) {
      muted = !!value;
      try { localStorage.setItem('bros.muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
    },
  };
})();
