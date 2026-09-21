'use strict';

// Todo el sonido se sintetiza con Web Audio: no hay archivos de audio.
const Sound = (() => {
  const SFX_VOL = 0.5;
  const MUSIC_VOL = 0.3;
  const BPM = 112;
  const STEP = 60 / BPM / 4; // semicorchea

  // La menor: Am F C G | Am F Dm E  (raíz MIDI, calidad del acorde)
  const PROGRESSION = [[45, 'm'], [41, 'M'], [48, 'M'], [43, 'M'], [45, 'm'], [41, 'M'], [50, 'm'], [40, 'M']];
  const ARP = [0, 1, 2, 3, 2, 1, 2, 1];

  let ac = null;
  let sfxBus, musicBus, echoIn, noiseBuffer;
  let sfxOn = true;
  let musicOn = true;
  let intensity = 0;
  let lastExplosion = 0;

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (ac) {
      if (ac.state === 'suspended' && !document.hidden) ac.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();

    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.25;
    comp.connect(ac.destination);

    sfxBus = ac.createGain();
    sfxBus.gain.value = sfxOn ? SFX_VOL : 0;
    sfxBus.connect(comp);

    musicBus = ac.createGain();
    musicBus.gain.value = musicOn ? MUSIC_VOL : 0;
    musicBus.connect(comp);

    // Eco sincronizado al tempo para el arpegio
    echoIn = ac.createGain();
    echoIn.gain.value = 0.35;
    const delay = ac.createDelay(1);
    delay.delayTime.value = STEP * 3;
    const feedback = ac.createGain();
    feedback.gain.value = 0.4;
    const damp = ac.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2200;
    echoIn.connect(delay);
    delay.connect(damp);
    damp.connect(feedback);
    feedback.connect(delay);
    damp.connect(musicBus);

    noiseBuffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ac.suspend();
      else ac.resume();
    });

    music.start();
  }

  function envelope(g, t, vol, attack, dur, release) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    if (release) g.gain.setValueAtTime(vol, t + Math.max(attack, dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  function connectAll(node, dest) {
    for (const d of Array.isArray(dest) ? dest : [dest]) node.connect(d);
  }

  function tone(dest, { type = 'square', freq, to, dur, vol, t = ac.currentTime, attack = 0.004, release = 0, detune = 0, filter }) {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ac.createGain();
    envelope(g, t, vol, attack, dur, release);
    let node = osc;
    if (filter) {
      const f = ac.createBiquadFilter();
      f.type = filter.type || 'lowpass';
      f.frequency.value = filter.freq;
      f.Q.value = filter.q || 0.7;
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    connectAll(g, dest);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function noise(dest, { dur, vol, t = ac.currentTime, type = 'lowpass', freq = 3000, to, q = 0.8, attack = 0.002 }) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ac.createGain();
    envelope(g, t, vol, attack, dur, 0);
    src.connect(f);
    f.connect(g);
    connectAll(g, dest);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }

  const ready = () => ac && sfxOn && ac.state === 'running';

  const sfx = {
    shoot() {
      if (!ready()) return;
      tone(sfxBus, { type: 'square', freq: rand(1250, 1450), to: 360, dur: 0.07, vol: 0.05 });
      tone(sfxBus, { type: 'triangle', freq: 2600, to: 900, dur: 0.04, vol: 0.03 });
    },
    hit() {
      if (!ready()) return;
      noise(sfxBus, { type: 'highpass', freq: 4500, dur: 0.05, vol: 0.12 });
      tone(sfxBus, { type: 'sine', freq: 420, to: 160, dur: 0.07, vol: 0.08 });
    },
    lock() {
      if (!ready()) return;
      tone(sfxBus, { type: 'sine', freq: 1760, to: 2640, dur: 0.06, vol: 0.05 });
    },
    miss() {
      if (!ready()) return;
      tone(sfxBus, { type: 'square', freq: 150, to: 90, dur: 0.14, vol: 0.09, filter: { freq: 900 } });
    },
    launch() {
      if (!ready()) return;
      noise(sfxBus, { type: 'bandpass', freq: 800, to: 3000, dur: 0.25, vol: 0.08, q: 2 });
    },
    explode(size = 1) {
      if (!ready()) return;
      const now = ac.currentTime;
      if (now - lastExplosion < 0.035) return; // el EMP revienta muchas a la vez
      lastExplosion = now;
      noise(sfxBus, { type: 'lowpass', freq: 2800, to: 80, dur: 0.35 + size * 0.2, vol: 0.32 });
      tone(sfxBus, { type: 'sine', freq: 150, to: 35, dur: 0.3 + size * 0.1, vol: 0.45 });
    },
    emp() {
      if (!ready()) return;
      tone(sfxBus, { type: 'sawtooth', freq: 1800, to: 40, dur: 1.1, vol: 0.18, filter: { freq: 2500 } });
      tone(sfxBus, { type: 'sine', freq: 90, to: 30, dur: 0.9, vol: 0.5 });
      noise(sfxBus, { type: 'lowpass', freq: 9000, to: 150, dur: 1.2, vol: 0.3 });
    },
    empty() {
      if (!ready()) return;
      const t = ac.currentTime;
      tone(sfxBus, { type: 'square', freq: 220, dur: 0.07, vol: 0.06, t, filter: { freq: 1200 } });
      tone(sfxBus, { type: 'square', freq: 165, dur: 0.09, vol: 0.06, t: t + 0.09, filter: { freq: 1200 } });
    },
    wave() {
      if (!ready()) return;
      const t = ac.currentTime;
      [69, 72, 76, 81, 84].forEach((m, i) =>
        tone(sfxBus, { type: 'triangle', freq: mtof(m), dur: 0.35, vol: 0.09, t: t + i * 0.09 }));
    },
    start() {
      if (!ready()) return;
      tone(sfxBus, { type: 'sawtooth', freq: 110, to: 880, dur: 0.5, vol: 0.1, filter: { freq: 2000 } });
      noise(sfxBus, { type: 'bandpass', freq: 400, to: 6000, dur: 0.5, vol: 0.1, q: 1.5 });
    },
    gameOver() {
      if (!ready()) return;
      const t = ac.currentTime;
      noise(sfxBus, { type: 'lowpass', freq: 4000, to: 60, dur: 1.6, vol: 0.45 });
      tone(sfxBus, { type: 'sine', freq: 120, to: 25, dur: 1.2, vol: 0.6 });
      [64, 60, 57, 52].forEach((m, i) =>
        tone(sfxBus, { type: 'sawtooth', freq: mtof(m), dur: 0.45, vol: 0.06, t: t + 0.5 + i * 0.28, filter: { freq: 1400 } }));
    },
  };

  const music = {
    step: 0,
    next: 0,
    timer: null,

    start() {
      if (this.timer) return;
      this.next = ac.currentTime + 0.1;
      this.timer = setInterval(() => this.tick(), 25);
    },

    tick() {
      if (ac.state !== 'running') return;
      const now = ac.currentTime;
      if (this.next < now - 0.2) this.next = now + 0.05; // la pestaña estuvo congelada
      while (this.next < now + 0.12) {
        if (musicOn) this.play(this.step, this.next);
        this.next += STEP;
        this.step = (this.step + 1) % (PROGRESSION.length * 16);
      }
    },

    play(step, t) {
      const s = step % 16;
      const [root, quality] = PROGRESSION[Math.floor(step / 16)];
      const third = quality === 'm' ? 3 : 4;
      const chord = [0, third, 7];

      // Colchón
      if (s === 0) {
        for (const iv of chord) {
          for (const det of [-8, 8]) {
            tone(musicBus, {
              type: 'sawtooth', freq: mtof(root + 12 + iv), dur: STEP * 16, vol: 0.016,
              attack: 0.35, release: 0.5, detune: det, t, filter: { freq: 750 },
            });
          }
        }
      }

      // Arpegio (en el menú, a corcheas; jugando, a semicorcheas)
      if (intensity > 0 || s % 2 === 0) {
        const notes = [root + 24, root + 24 + third, root + 31, root + 36];
        const cutoff = 1600 + 900 * Math.sin(step / 24);
        tone([musicBus, echoIn], {
          type: 'square', freq: mtof(notes[ARP[s % 8]]), dur: STEP * 0.9, vol: 0.022, t,
          filter: { freq: cutoff },
        });
      }

      if (intensity === 0) {
        if (s === 0) tone(musicBus, { type: 'triangle', freq: mtof(root - 12), dur: STEP * 16, vol: 0.09, attack: 0.3, release: 1, t });
        return;
      }

      // Bajo
      if (s % 2 === 0) {
        const n = root - 12 + (s % 4 === 2 ? 12 : 0);
        tone(musicBus, { type: 'sawtooth', freq: mtof(n), dur: STEP * 1.7, vol: 0.09, t, filter: { freq: 520, q: 5 } });
      }
      // Bombo
      if (s % 4 === 0) tone(musicBus, { type: 'sine', freq: 150, to: 42, dur: 0.22, vol: 0.42, t });
      // Charles
      if (s % 4 === 2) noise(musicBus, { type: 'highpass', freq: 7500, dur: 0.06, vol: 0.05, t });
      else if (s % 2 === 1) noise(musicBus, { type: 'highpass', freq: 9000, dur: 0.025, vol: 0.018, t });
      // Caja, a partir de la oleada 3
      if (intensity >= 2 && (s === 4 || s === 12)) {
        noise(musicBus, { type: 'bandpass', freq: 1900, dur: 0.16, vol: 0.13, q: 0.6, t });
        tone(musicBus, { type: 'triangle', freq: 220, to: 120, dur: 0.08, vol: 0.07, t });
      }
    },
  };

  return {
    init,
    sfx,
    setIntensity(i) { intensity = i; },
    setSfx(on) {
      sfxOn = on;
      if (sfxBus) sfxBus.gain.setTargetAtTime(on ? SFX_VOL : 0, ac.currentTime, 0.02);
    },
    setMusic(on) {
      musicOn = on;
      if (musicBus) musicBus.gain.setTargetAtTime(on ? MUSIC_VOL : 0, ac.currentTime, 0.05);
    },
  };
})();
