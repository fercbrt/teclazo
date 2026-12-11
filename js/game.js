'use strict';

const TEXT = {
  es: {
    subtitle: 'ESCRIBE PARA SOBREVIVIR',
    pressStart: 'PULSA  ENTER  PARA  EMPEZAR',
    words: 'PALABRAS',
    langName: 'ESPAÑOL',
    mode: 'MODO',
    modes: { normal: 'NORMAL', left: 'UNA MANO · IZQUIERDA', right: 'UNA MANO · DERECHA' },
    fingers: ['meñique', 'anular', 'corazón', 'índice'],
    best: 'RÉCORD',
    score: 'PUNTOS',
    wave: 'OLEADA',
    waveClear: 'OLEADA {n} SUPERADA',
    accuracy: 'PRECISIÓN',
    bonus: 'BONUS',
    streak: 'RACHA',
    paused: 'PAUSA',
    resume: 'ESC  continuar',
    sfx: 'S  efectos',
    music: 'M  música',
    quit: 'Q  salir al menú',
    on: 'sí',
    off: 'no',
    gameOver: 'FIN DE LA PARTIDA',
    retry: 'ENTER  jugar otra vez',
    toMenu: 'ESC  menú',
    wpm: 'PPM',
    kills: 'DERRIBOS',
    newBest: '¡NUEVO RÉCORD!',
    help: [
      'Escribe la palabra de cada nave para destruirla',
      '{emp}  lanza un EMP   ·   ESC  pausa',
    ],
    toggles: '↑ ↓  elegir   ·   ← →  cambiar   ·   S  efectos: {s}   ·   M  música: {m}',
  },
  en: {
    subtitle: 'TYPE TO SURVIVE',
    pressStart: 'PRESS  ENTER  TO  START',
    words: 'WORDS',
    langName: 'ENGLISH',
    mode: 'MODE',
    modes: { normal: 'NORMAL', left: 'ONE HAND · LEFT', right: 'ONE HAND · RIGHT' },
    fingers: ['pinky', 'ring', 'middle', 'index'],
    best: 'BEST',
    score: 'SCORE',
    wave: 'WAVE',
    waveClear: 'WAVE {n} CLEARED',
    accuracy: 'ACCURACY',
    bonus: 'BONUS',
    streak: 'STREAK',
    paused: 'PAUSED',
    resume: 'ESC  resume',
    sfx: 'S  sound fx',
    music: 'M  music',
    quit: 'Q  quit to menu',
    on: 'on',
    off: 'off',
    gameOver: 'GAME OVER',
    retry: 'ENTER  play again',
    toMenu: 'ESC  menu',
    wpm: 'WPM',
    kills: 'KILLS',
    newBest: 'NEW HIGH SCORE!',
    help: [
      'Type the word on each ship to destroy it',
      '{emp}  fires an EMP   ·   ESC  pause',
    ],
    toggles: '↑ ↓  select   ·   ← →  change   ·   S  sound: {s}   ·   M  music: {m}',
  },
};

const HUD_DIM = 'rgba(190,200,255,0.55)';
const ORANGE = '#ffb347';
const MAX_EMPS = 3;

const MODES = ['normal', 'left', 'right'];
// A una mano se escribe más despacio: los enemigos van un 20 % más lentos y salen más espaciados
const MODE_PACE = { normal: 1, left: 0.8, right: 0.8 };

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.settings = Object.assign({ lang: 'es', mode: 'normal', sfx: true, music: true }, Store.get('settings', {}));
    if (!MODES.includes(this.settings.mode)) this.settings.mode = 'normal';
    // Un récord por modo (antes se guardaba un único número: pasa a ser el del modo normal)
    const bests = Store.get('best', 0);
    this.bests = Object.assign({ normal: 0, left: 0, right: 0 }, typeof bests === 'number' ? { normal: bests } : bests);
    this.menuRow = 0;
    Sound.setSfx(this.settings.sfx);
    Sound.setMusic(this.settings.music);

    this.banks = {};
    this.player = new Player();
    this.particles = new Particles();
    this.bg = new Background();
    this.state = 'title';
    this.stateTime = 0;
    this.time = 0;
    this.shake = 0;
    this.screenFlash = 0;
    this.resetRun();
    this.resize();

    addEventListener('resize', () => this.resize());
    addEventListener('keydown', e => this.onKey(e));

    // Ratón: los menús apuntan sus zonas clicables en this.hits al dibujarse (ver button())
    this.hits = [];
    this.hover = null;
    this.mouse = null;
    addEventListener('mousemove', e => (this.mouse = { x: e.clientX, y: e.clientY }));
    document.addEventListener('mouseleave', () => (this.mouse = null));
    this.canvas.addEventListener('click', e => this.onClick(e));
    addEventListener('blur', () => {
      if (this.state === 'playing') this.setState('paused');
    });

    this.last = performance.now();
    requestAnimationFrame(t => this.frame(t));
  }

  get T() {
    return TEXT[this.settings.lang];
  }

  get bank() {
    const { lang, mode } = this.settings;
    const key = `${lang}:${mode}`;
    if (!this.banks[key]) {
      // El diccionario del idioma (js/dict-<idioma>.js); las listas cortas, sólo si falta
      const dict = DICTS[lang];
      const handOpts = { filter: norm => typableWith(norm, mode), letters: handLetters(mode) };
      if (dict) {
        this.banks[key] = mode === 'normal' ? new WordBank('', { groups: dict.byLen }) : new WordBank(dict[mode], handOpts);
      } else {
        this.banks[key] = mode === 'normal'
          ? new WordBank(WORD_LISTS[lang])
          : new WordBank(`${WORD_LISTS[lang]} ${HAND_WORDS[lang][mode]}`, handOpts);
      }
    }
    return this.banks[key];
  }

  get best() {
    return this.bests[this.settings.mode];
  }

  // Enter queda en la mano derecha: a la izquierda se usa el Tab (funcionan los dos siempre)
  get empKey() {
    return this.settings.mode === 'left' ? 'TAB' : 'ENTER';
  }

  get multiplier() {
    return 1 + Math.min(4, Math.floor(this.streak / 20));
  }

  get accuracy() {
    const total = this.stats.correct + this.stats.wrong;
    return total ? this.stats.correct / total : 1;
  }

  resetRun() {
    this.enemies = [];
    this.bullets = [];
    this.empWaves = [];
    this.popups = [];
    this.target = null;
    this.score = 0;
    this.wave = 0;
    this.emps = 1;
    this.streak = 0;
    this.stats = { correct: 0, wrong: 0, kills: 0, time: 0 };
    this.waveStats = { correct: 0, wrong: 0 };
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.clearTimer = 0;
    this.banner = null;
    this.newBest = false;
    this.player.alive = true;
    this.player.angle = 0;
  }

  setState(state) {
    this.state = state;
    this.stateTime = 0;
    this.canvas.classList.toggle('playing', state === 'playing');
    if (state === 'title') Sound.setIntensity(0);
  }

  saveSettings() {
    Store.set('settings', this.settings);
  }

  resize() {
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.w = window.innerWidth;
    view.h = window.innerHeight;
    // Los paneles de anuncios flotan sobre el fondo: el juego se queda entre ellos
    const panel = document.querySelector('.ad');
    const edge = panel && panel.getClientRects().length ? panel.getBoundingClientRect().right : 0;
    view.inset = edge ? Math.round(edge + 8) : 0;
    view.cw = view.w - 2 * view.inset;
    this.canvas.width = Math.round(view.w * view.dpr);
    this.canvas.height = Math.round(view.h * view.dpr);
    this.player.x = view.w / 2;
    this.player.y = view.h - 72;
    this.bg.resize(view.w, view.h);
  }

  // Franja central donde aparecen los enemigos (en pantallas muy anchas no se usa todo el ancho)
  playArea() {
    const w = Math.min(view.cw, Math.max(640, view.h * 1.15));
    return { left: (view.w - w) / 2, width: w };
  }

  baseSpeed() {
    return (view.h / 16) * Math.min(1 + (this.wave - 1) * 0.075, 2.3) * MODE_PACE[this.settings.mode];
  }

  spawnInterval() {
    return (Math.max(0.55, 2.3 - this.wave * 0.13) * rand(0.7, 1.3)) / MODE_PACE[this.settings.mode];
  }

  // ------------------------------------------------------------------ bucle

  frame(now) {
    const dt = clamp((now - this.last) / 1000, 0, 1 / 20);
    this.last = now;
    this.update(dt);
    this.draw();
    requestAnimationFrame(t => this.frame(t));
  }

  update(dt) {
    this.time += dt;
    this.stateTime += dt;
    if (this.state === 'paused') return;

    this.bg.update(dt);
    this.particles.update(dt);
    for (const p of this.popups) p.t += dt;
    this.popups = this.popups.filter(p => p.t < 1);
    this.shake *= Math.exp(-dt * 7);
    this.screenFlash = Math.max(0, this.screenFlash - dt * 1.8);

    if (this.state === 'playing') this.updatePlay(dt);
    else if (this.state === 'dying' && this.stateTime > 1.8) this.endGame();
    else if (this.state === 'title') this.player.update(dt, null);
  }

  updatePlay(dt) {
    this.stats.time += dt;
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t >= this.banner.dur) this.banner = null;
    }

    if (this.spawnQueue.length) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawn(this.spawnQueue.shift());
        this.spawnTimer = this.spawnInterval();
      }
    }

    this.player.update(dt, this.target);
    // Ojo: los destructores y opresores pueden añadir enemigos durante este bucle
    for (const e of this.enemies) e.update(dt, this);
    this.separate(dt);

    for (const b of this.bullets) b.update(dt, this);
    this.bullets = this.bullets.filter(b => !b.dead);

    this.updateEmp(dt);

    const p = this.player;
    for (const e of this.enemies) {
      if (e.dead || Math.hypot(e.x - p.x, e.y - p.y) > e.radius + 14) continue;
      if (e.doomed) {
        this.kill(e);
      } else {
        this.playerDestroyed(e);
        break;
      }
    }
    this.enemies = this.enemies.filter(e => !e.dead);
    if (this.state !== 'playing') return;
    this.layoutLabels(dt);

    if (this.clearTimer > 0) {
      this.clearTimer -= dt;
      if (this.clearTimer <= 0) this.startWave(this.wave + 1);
    } else if (!this.spawnQueue.length && !this.enemies.length) {
      this.waveCleared();
    }
  }

  // Empuja a los enemigos grandes para que no se amontonen unos encima de otros
  separate(dt) {
    const list = this.enemies;
    const k = Math.min(1, dt * 8);
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.solid) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.solid) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius + 16;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 < 0.01) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) * 0.5 * k;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
  }

  // Recoloca las etiquetas para que no se pisen: la del objetivo no se mueve, y el resto
  // (de arriba abajo) baja lo justo para librar las ya colocadas. El movimiento se suaviza.
  layoutLabels(dt) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = LABEL_FONT;
    const items = [];
    for (const e of this.enemies) {
      if (!e.doomed) items.push({ e, ...e.labelBox(ctx) });
    }
    ctx.restore();

    items.sort((a, b) => (a.e === this.target) ? -1 : (b.e === this.target) ? 1 : a.y - b.y);
    const pad = 3;
    const placed = [];
    for (const it of items) {
      const base = it.y;
      for (let tries = 0; tries < 10; tries++) {
        const hit = placed.find(p =>
          it.x < p.x + p.w + pad && it.x + it.w + pad > p.x && it.y < p.y + LABEL_H + pad && it.y + LABEL_H + pad > p.y);
        if (!hit) break;
        it.y = hit.y + LABEL_H + pad;
      }
      placed.push(it);
      it.e.labelDy += (it.y - base - it.e.labelDy) * Math.min(1, dt * 14);
    }
  }

  updateEmp(dt) {
    const maxR = Math.hypot(view.w, view.h);
    for (const w of this.empWaves) {
      w.r += 1400 * dt;
      for (const e of this.enemies) {
        if (!e.dead && Math.hypot(e.x - w.x, e.y - w.y) < w.r + e.radius) this.kill(e, true);
      }
    }
    this.empWaves = this.empWaves.filter(w => w.r < maxR);
  }

  // ------------------------------------------------------------------ oleadas

  startGame() {
    this.resetRun();
    this.setState('playing');
    Sound.sfx.start();
    this.startWave(1);
  }

  startWave(n) {
    this.wave = n;
    this.waveStats = { correct: 0, wrong: 0 };

    const queue = [];
    const mines = Math.min(4 + n * 2, 28);
    const destroyers = n < 2 ? 0 : Math.min(Math.floor(n / 2), 6);
    const oppressors = n >= 4 && n % 4 === 0 ? 1 + Math.floor(n / 12) : 0;
    for (let i = 0; i < mines; i++) queue.push('mine');
    for (let i = 0; i < destroyers; i++) queue.push('destroyer');
    shuffle(queue);
    if (queue[0] !== 'mine') {
      const k = queue.indexOf('mine');
      [queue[0], queue[k]] = [queue[k], queue[0]];
    }
    for (let i = 0; i < oppressors; i++) {
      queue.splice(Math.floor(queue.length * (0.3 + 0.3 * i)), 0, 'oppressor');
    }

    this.spawnQueue = queue;
    this.spawnTimer = 1.6;
    this.clearTimer = 0;
    this.banner = { title: `${this.T.wave} ${n}`, sub: '', t: 0, dur: 2.2 };
    Sound.setIntensity(n >= 3 ? 2 : 1);
  }

  waveCleared() {
    const ws = this.waveStats;
    const total = ws.correct + ws.wrong;
    const acc = total ? ws.correct / total : 1;
    const bonus = Math.round(acc * 100) * this.wave;
    this.score += bonus;
    const gotEmp = this.emps < MAX_EMPS;
    this.emps = Math.min(MAX_EMPS, this.emps + 1);
    this.clearTimer = 3.4;
    const parts = [`${this.T.accuracy} ${Math.round(acc * 100)}%`, `${this.T.bonus} +${bonus}`];
    if (gotEmp) parts.push('+1 EMP');
    this.banner = { title: this.T.waveClear.replace('{n}', this.wave), sub: parts.join('   ·   '), t: 0, dur: 3.2 };
    Sound.sfx.wave();
  }

  // ------------------------------------------------------------------ aparición de enemigos

  firstLetters() {
    const set = new Set();
    for (const e of this.enemies) if (!e.dead && !e.doomed) set.add(e.norm[0]);
    return set;
  }

  wordsInPlay() {
    return new Set(this.enemies.map(e => e.norm.join('')));
  }

  pickWord(min, max) {
    return this.bank.pick(min, max, this.firstLetters(), this.wordsInPlay());
  }

  spawn(type) {
    const n = this.wave;
    const area = this.playArea();
    const x = area.left + rand(60, area.width - 60);
    let e;
    if (type === 'destroyer') {
      e = new Destroyer(this.pickWord(clamp(6 + Math.floor(n / 5), 6, 10), clamp(8 + Math.floor(n / 3), 9, 15)), x, -50);
      e.maxLaunch = Math.min(2 + Math.floor(n / 4), 5);
      e.fireRate = Math.max(1.6, 4 - n * 0.15);
    } else if (type === 'oppressor') {
      e = new Oppressor(this.pickWord(11, 18), view.w / 2 + rand(-80, 80), -70);
      e.fireRate = Math.max(0.9, 2.2 - n * 0.05);
    } else {
      e = new Mine(this.pickWord(clamp(3 + Math.floor((n - 1) / 4), 3, 6), clamp(4 + Math.floor(n / 2), 5, 11)), x, -30);
    }
    e.speed = e.speedFactor * this.baseSpeed();
    this.enemies.push(e);
  }

  spawnMissile(parent) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const heading = parent.angle + side * rand(1.0, 1.6);
    const m = new Missile(this.pickWord(3, this.wave < 6 ? 4 : 5), parent.x, parent.y, heading);
    m.speed = m.speedFactor * this.baseSpeed();
    this.enemies.push(m);
    this.particles.burst(parent.x, parent.y, { count: 8, speed: 140, angle: heading, spread: 0.8, life: 0.3, color: '255,210,120' });
    Sound.sfx.launch();
  }

  spawnPlasma(parent) {
    const p = new Plasma(this.bank.pickLetter(this.firstLetters()), parent.x, parent.y + parent.radius * 0.5);
    p.speed = p.speedFactor * this.baseSpeed();
    this.enemies.push(p);
    this.particles.flash(p.x, p.y, 40, 0.25, PAL.plasma.flash);
    Sound.sfx.launch();
  }

  // ------------------------------------------------------------------ disparos y bajas

  findTarget(ch) {
    let best = null;
    let bestDist = Infinity;
    for (const e of this.enemies) {
      if (e.dead || e.doomed || e.y < -e.radius || e.norm[0] !== ch) continue;
      const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  typeChar(key) {
    const ch = normChar(key);
    if (!/^[a-z]$/.test(ch)) return; // espacios, números y signos no cuentan

    let t = this.target;
    if (!t) {
      t = this.findTarget(ch);
      if (!t) return this.miss(null);
      this.target = t;
      Sound.sfx.lock();
    }
    if (t.norm[t.typed] !== ch) return this.miss(t);

    t.typed++;
    this.stats.correct++;
    this.waveStats.correct++;
    this.streak++;
    this.shoot(t);
    if (t.typed >= t.norm.length) {
      t.doomed = true;
      this.target = null;
    }
  }

  miss(target) {
    this.stats.wrong++;
    this.waveStats.wrong++;
    this.streak = 0;
    if (target) target.labelShake = 1;
    Sound.sfx.miss();
  }

  shoot(target) {
    const p = this.player;
    const a = Math.atan2(target.x - p.x, p.y - target.y);
    const x = p.x + Math.sin(a) * 26;
    const y = p.y - Math.cos(a) * 26;
    this.bullets.push(new Bullet(x, y, target));
    p.recoil = 6;
    this.particles.burst(x, y, { count: 4, speed: 180, angle: a - Math.PI / 2, spread: 0.9, life: 0.15, size: 1.5, color: '255,220,150' });
    Sound.sfx.shoot();
  }

  bulletHit(b, e) {
    e.hit(b);
    this.particles.burst(b.x, b.y, {
      count: 6, speed: 240, angle: Math.atan2(-b.dy, -b.dx), spread: 1.8, life: 0.25, size: 1.6, color: e.palette.spark,
    });
    Sound.sfx.hit();
    if (e.doomed && e.hits >= e.norm.length) this.kill(e);
  }

  kill(e, byEmp = false) {
    if (e.dead) return;
    e.dead = true;
    if (this.target === e) this.target = null;
    const scale = clamp(e.radius / 17, 0.6, 2.6);
    this.particles.explosion(e.x, e.y, scale, e.palette);
    this.shake = Math.min(18, this.shake + 2 + e.radius * 0.12);
    Sound.sfx.explode(scale);
    this.stats.kills++;
    if (!byEmp) {
      const pts = e.norm.length * 10 * this.multiplier;
      this.score += pts;
      this.popups.push({ x: e.x, y: e.y - e.radius - 6, text: '+' + pts, t: 0 });
    }
  }

  fireEmp() {
    if (this.emps <= 0 || this.clearTimer > 0) {
      Sound.sfx.empty();
      return;
    }
    this.emps--;
    this.empWaves.push({ x: this.player.x, y: this.player.y, r: 0 });
    this.screenFlash = 0.6;
    this.shake = Math.max(this.shake, 12);
    Sound.sfx.emp();
  }

  playerDestroyed(enemy) {
    this.kill(enemy, true);
    const p = this.player;
    p.alive = false;
    this.target = null;
    this.particles.explosion(p.x, p.y, 2.4, PAL.player);
    this.particles.ring(p.x, p.y, 260, 0.9, PAL.player.ring, 5);
    this.shake = 24;
    this.screenFlash = 0.9;
    Sound.sfx.gameOver();
    this.setState('dying');
  }

  endGame() {
    if (this.score > this.best) {
      this.bests[this.settings.mode] = this.score;
      this.newBest = true;
      Store.set('best', this.bests);
    }
    this.setState('gameover');
  }

  // ------------------------------------------------------------------ teclado

  toggleLang() {
    this.settings.lang = this.settings.lang === 'es' ? 'en' : 'es';
    document.documentElement.lang = this.settings.lang;
    this.saveSettings();
  }

  changeOption(dir) {
    if (this.menuRow === 0) {
      this.toggleLang();
    } else {
      const i = MODES.indexOf(this.settings.mode);
      this.settings.mode = MODES[(i + dir + MODES.length) % MODES.length];
      this.saveSettings();
    }
  }

  toggleSfx() {
    this.settings.sfx = !this.settings.sfx;
    Sound.setSfx(this.settings.sfx);
    this.saveSettings();
  }

  toggleMusic() {
    this.settings.music = !this.settings.music;
    Sound.setMusic(this.settings.music);
    this.saveSettings();
  }

  onKey(e) {
    Sound.init();
    if ((e.ctrlKey || e.metaKey) && !e.altKey) return; // deja pasar los atajos del navegador
    const k = e.key;
    const lower = k.length === 1 ? k.toLowerCase() : k;
    let handled = true;

    switch (this.state) {
      case 'title':
        if (k === 'Enter' || k === ' ') this.startGame();
        else if (k === 'ArrowUp' || k === 'ArrowDown') this.menuRow = 1 - this.menuRow;
        else if (k === 'ArrowLeft' || k === 'ArrowRight') this.changeOption(k === 'ArrowRight' ? 1 : -1);
        else if (lower === 's') this.toggleSfx();
        else if (lower === 'm') this.toggleMusic();
        else handled = false;
        break;

      case 'playing':
        if (k === 'Escape') this.setState('paused');
        else if (k === 'Enter' || k === 'Tab') this.fireEmp();
        else if (k.length === 1) {
          if (!e.repeat) this.typeChar(k);
        } else handled = k === 'Backspace';
        break;

      case 'paused':
        if (k === 'Escape' || k === 'Enter') this.setState('playing');
        else if (lower === 's') this.toggleSfx();
        else if (lower === 'm') this.toggleMusic();
        else if (lower === 'q') this.quitToTitle();
        else handled = k.length === 1;
        break;

      case 'gameover':
        if (this.stateTime < 0.8) break;
        if (k === 'Enter' || k === ' ') this.startGame();
        else if (k === 'Escape') this.quitToTitle();
        else handled = false;
        break;

      default:
        handled = k.length === 1;
    }

    // Evita que el navegador reaccione (p. ej. la búsqueda rápida de Firefox con ' o /)
    if (handled || k.length === 1) e.preventDefault();
  }

  quitToTitle() {
    this.resetRun();
    this.setState('title');
  }

  // ------------------------------------------------------------------ ratón

  hitAt(x, y) {
    return this.hits.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
  }

  onClick(e) {
    Sound.init();
    const b = this.hitAt(e.clientX, e.clientY);
    if (b) b.action();
  }

  // Apunta como clicable un texto centrado en (x, y), su línea base, de ancho w y cuerpo size.
  // Devuelve si el ratón está encima (del fotograma anterior), para resaltarlo.
  button(id, x, y, w, size, action) {
    this.hits.push({ id, x: x - w / 2 - 10, y: y - size - 6, w: w + 20, h: size * 1.4 + 12, action });
    return this.hover === id;
  }

  updateHover() {
    const b = this.mouse && this.hitAt(this.mouse.x, this.mouse.y);
    this.hover = b ? b.id : null;
    this.canvas.style.cursor = b ? 'pointer' : '';
  }

  // ------------------------------------------------------------------ dibujo

  draw() {
    const ctx = this.ctx;
    const w = view.w;
    const h = view.h;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    this.hits.length = 0;
    this.bg.draw(ctx, w, h);

    ctx.save();
    if (this.shake > 0.3 && this.state !== 'paused') {
      ctx.translate(rand(-1, 1) * this.shake, rand(-1, 1) * this.shake);
    }
    this.drawEmp(ctx);
    for (const e of this.enemies) e.draw(ctx);
    for (const b of this.bullets) b.draw(ctx);
    this.particles.draw(ctx);
    this.player.draw(ctx);
    for (const e of this.enemies) if (e !== this.target) e.drawLabel(ctx, false);
    if (this.target) {
      this.drawReticle(ctx, this.target);
      this.target.drawLabel(ctx, true);
    }
    this.drawPopups(ctx);
    ctx.restore();

    this.bg.drawVignette(ctx, w, h);
    if (this.screenFlash > 0) {
      ctx.fillStyle = `rgba(180,220,255,${this.screenFlash * 0.35})`;
      ctx.fillRect(0, 0, w, h);
    }

    switch (this.state) {
      case 'title':
        this.drawTitle(ctx);
        break;
      case 'playing':
        this.drawHud(ctx);
        this.drawBanner(ctx);
        break;
      case 'paused':
        this.drawHud(ctx);
        this.drawPause(ctx);
        break;
      case 'dying':
        this.drawHud(ctx);
        break;
      case 'gameover':
        this.drawGameOver(ctx);
        break;
    }
    this.updateHover();
  }

  drawReticle(ctx, e) {
    const r = e.radius + 10;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(this.time * 3);
    ctx.strokeStyle = 'rgba(255,170,60,0.9)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, r, (i * TAU) / 4 + 0.3, ((i + 1) * TAU) / 4 - 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawEmp(ctx) {
    const maxR = Math.hypot(view.w, view.h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const w of this.empWaves) {
      const fade = 1 - w.r / maxR;
      ctx.strokeStyle = `rgba(110,200,255,${fade * 0.8})`;
      ctx.lineWidth = 4 + 18 * fade;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = `rgba(225,245,255,${fade})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPopups(ctx) {
    for (const p of this.popups) {
      drawText(ctx, p.text, p.x, p.y - p.t * 40, {
        size: 14, color: '#ffd27a', align: 'center', alpha: 1 - p.t, glow: 8, glowColor: 'rgba(255,160,60,0.8)',
      });
    }
  }

  drawHud(ctx) {
    const T = this.T;
    const w = view.w;
    const h = view.h;

    drawText(ctx, T.score, view.inset + 22, 28, { size: 11, color: HUD_DIM, spacing: 3 });
    const scoreStr = String(this.score).padStart(6, '0');
    drawText(ctx, scoreStr, view.inset + 22, 58, { size: 26, spacing: 2 });
    if (this.multiplier > 1) {
      const sw = measureText(ctx, scoreStr, 26, 700, 2);
      drawText(ctx, 'x' + this.multiplier, view.inset + 22 + sw + 10, 58, { size: 18, color: ORANGE, glow: 10, glowColor: 'rgba(255,150,50,0.8)' });
    }

    drawText(ctx, T.wave, w - view.inset - 22, 28, { size: 11, color: HUD_DIM, spacing: 3, align: 'right' });
    drawText(ctx, String(this.wave), w - view.inset - 22, 58, { size: 26, align: 'right' });

    if (this.settings.mode !== 'normal' && view.cw > 560) {
      drawText(ctx, T.modes[this.settings.mode], w / 2, 28, { size: 11, color: HUD_DIM, spacing: 3, align: 'center' });
    }

    drawText(ctx, `EMP  ·  ${this.empKey}`, view.inset + 22, h - 50, { size: 11, color: HUD_DIM, spacing: 2 });
    for (let i = 0; i < MAX_EMPS; i++) {
      const x = view.inset + 32 + i * 26;
      const y = h - 28;
      polygon(ctx, [[x, y - 9], [x + 9, y], [x, y + 9], [x - 9, y]]);
      if (i < this.emps) {
        ctx.fillStyle = '#6cd4ff';
        ctx.shadowColor = 'rgba(100,200,255,0.9)';
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        ctx.strokeStyle = 'rgba(120,160,220,0.4)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    drawText(ctx, T.accuracy, w - view.inset - 22, h - 50, { size: 11, color: HUD_DIM, spacing: 2, align: 'right' });
    drawText(ctx, Math.round(this.accuracy * 100) + '%', w - view.inset - 22, h - 20, { size: 22, align: 'right' });
  }

  drawBanner(ctx) {
    const b = this.banner;
    if (!b) return;
    const a = clamp(Math.min(b.t / 0.25, (b.dur - b.t) / 0.5), 0, 1);
    const cx = view.w / 2;
    const y = view.h * 0.4;
    drawText(ctx, b.title, cx, y, {
      size: clamp(view.cw * 0.05, 24, 46), weight: 900, spacing: 6, align: 'center', alpha: a,
      glow: 24, glowColor: 'rgba(255,150,50,0.9)',
    });
    if (b.sub) {
      drawText(ctx, b.sub, cx, y + 42, { size: 14, spacing: 2, align: 'center', alpha: a, color: 'rgba(215,225,255,0.9)' });
    }
  }

  drawTitle(ctx) {
    const T = this.T;
    const cx = view.w / 2;
    // Todo se escala con la altura para que quepa también en portátiles pequeños
    const k = clamp((view.h - 110) / 690, 0.7, 1.15);
    const fs = n => Math.max(11, Math.round(n * k));
    let y = 40 * k;

    const size = Math.min(clamp(view.cw * 0.11, 46, 104), 100 * k);
    y += size * 0.6;
    ctx.save();
    ctx.font = uiFont(size, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const spacing = size * 0.08;
    if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
    const g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
    g.addColorStop(0, '#fff4da');
    g.addColorStop(0.55, '#ffb347');
    g.addColorStop(1, '#ff5e3a');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(255,130,40,0.75)';
    ctx.shadowBlur = 36;
    ctx.fillText('TECLAZO', cx + spacing / 2, y);
    ctx.restore();

    y += size * 0.55 + 18 * k;
    drawText(ctx, T.subtitle, cx, y, { size: fs(14), spacing: 8, align: 'center', color: 'rgba(200,212,255,0.75)' });
    y += 44 * k;

    // Opciones: la fila elegida se resalta en naranja
    const rows = [[T.words, T.langName], [T.mode, T.modes[this.settings.mode]]];
    rows.forEach(([label, value], i) => {
      const sel = i === this.menuRow;
      drawText(ctx, label, cx, y, { size: fs(11), spacing: 4, align: 'center', color: sel ? ORANGE : HUD_DIM });
      let vs = fs(19);
      const vw = measureText(ctx, value, vs, 700, 3);
      if (vw > view.cw - 100) vs = Math.floor((vs * (view.cw - 100)) / vw);
      const half = measureText(ctx, value, vs, 700, 3) / 2;
      const vy = y + 28 * k;
      const pick = dir => () => {
        this.menuRow = i;
        this.changeOption(dir);
      };
      const hotValue = this.button(`value${i}`, cx, vy, half * 2, vs, pick(1));
      const hotPrev = this.button(`prev${i}`, cx - half - 24, vy, vs * 1.2, vs, pick(-1));
      const hotNext = this.button(`next${i}`, cx + half + 24, vy, vs * 1.2, vs, pick(1));
      drawText(ctx, value, cx, vy, { size: vs, spacing: 3, align: 'center', color: sel || hotValue ? '#fff' : 'rgba(230,235,255,0.55)' });
      const arrow = hot => ({ size: vs, align: 'center', color: hot ? '#ffd27a' : sel ? ORANGE : 'rgba(190,200,255,0.25)' });
      drawText(ctx, '◂', cx - half - 24, vy, arrow(hotPrev));
      drawText(ctx, '▸', cx + half + 24, vy, arrow(hotNext));
      y += 60 * k;
    });

    y = this.drawKeyboard(ctx, cx, y + 4 * k, k) + 44 * k;

    const blink = 0.5 + 0.5 * Math.sin(this.time * 4);
    const hotStart = this.button('start', cx, y, measureText(ctx, T.pressStart, fs(18), 700, 3), fs(18), () => this.startGame());
    drawText(ctx, T.pressStart, cx, y, {
      size: fs(18), spacing: 3, align: 'center', color: ORANGE, alpha: hotStart ? 1 : 0.45 + 0.55 * blink,
      glow: 16, glowColor: 'rgba(255,150,50,0.7)',
    });
    y += 32 * k;
    if (this.best > 0) {
      drawText(ctx, `${T.best}  ${this.best}`, cx, y, { size: fs(13), spacing: 3, align: 'center', color: HUD_DIM });
    }
    y += 42 * k;

    const help = [...T.help.map(l => l.replace('{emp}', this.empKey)), T.toggles
      .replace('{s}', this.settings.sfx ? T.on : T.off)
      .replace('{m}', this.settings.music ? T.on : T.off)];
    help.forEach((line, i) => {
      drawText(ctx, line, cx, y + i * 21 * k, {
        size: fs(15), weight: 400, family: FONT_WORD, align: 'center',
        color: i === help.length - 1 ? 'rgba(210,220,255,0.45)' : 'rgba(210,220,255,0.7)',
      });
    });

    // En la última línea ("… · S efectos: sí · M música: sí") se puede hacer clic en los dos
    // interruptores: se miden sus trozos para saber dónde caen
    const line = help[help.length - 1];
    const ly = y + (help.length - 1) * 21 * k;
    const ts = fs(15);
    const width = str => measureText(ctx, str, ts, 400, 0, FONT_WORD);
    const parts = line.split('·');
    const left = cx - width(line) / 2;
    let offset = 0;
    parts.forEach((part, i) => {
      const toggle = [this.toggleSfx, this.toggleMusic][i - (parts.length - 2)];
      if (toggle) {
        const text = part.trim();
        const x = left + offset + width(part.slice(0, part.indexOf(text)));
        if (this.button(`toggle${i}`, x + width(text) / 2, ly, width(text), ts, () => toggle.call(this))) {
          drawText(ctx, text, x, ly, { size: ts, weight: 400, family: FONT_WORD, color: '#fff' });
        }
      }
      offset += width(part + '·');
    });
  }

  // Teclado con la digitación estándar: cada tecla en el color de su dedo y, en el modo
  // a una mano, la otra mano apagada. Devuelve la y de la leyenda de dedos.
  drawKeyboard(ctx, cx, top, k) {
    const mode = this.settings.mode;
    const gap = Math.max(3, 4 * k);
    const key = Math.min(30 * k, (view.cw - 40) / 10.25 - gap);
    const unit = key + gap;
    const left = cx - (10.25 * unit - gap) / 2;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = uiFont(Math.round(key * 0.42), 700);
    KEYBOARD_ROWS.forEach((row, r) => {
      [...row.keys].forEach((ch, i) => {
        const x = left + (row.offset + i) * unit;
        const y = top + r * unit;
        const { hand, finger } = KEY_FINGER[ch];
        const on = mode === 'normal' || hand === mode;
        const col = FINGER_COLORS[finger];
        roundRect(ctx, x, y, key, key, key * 0.18);
        ctx.fillStyle = on ? `rgba(${col},0.16)` : 'rgba(120,130,170,0.05)';
        ctx.fill();
        ctx.strokeStyle = on ? `rgba(${col},0.85)` : 'rgba(120,130,170,0.18)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = on ? `rgb(${col})` : 'rgba(150,160,200,0.25)';
        ctx.fillText(ch.toUpperCase(), x + key / 2, y + key / 2 + 1);
        // Muescas de la fila guía
        if (ch === 'f' || ch === 'j') ctx.fillRect(x + key * 0.35, y + key * 0.8, key * 0.3, Math.max(1.5, key * 0.05));
      });
    });

    // Leyenda: ■ meñique  ■ anular  ■ corazón  ■ índice
    const y = top + 3 * unit - gap + 20 * k;
    const fsz = Math.max(11, Math.round(13 * k));
    ctx.font = uiFont(fsz, 400, FONT_WORD);
    ctx.textAlign = 'left';
    const sw = fsz * 0.7;
    const sep = fsz * 1.4;
    const names = this.T.fingers;
    const widths = names.map(n => sw + 6 + ctx.measureText(n).width);
    let x = cx - (widths.reduce((a, b) => a + b, 0) + sep * (names.length - 1)) / 2;
    names.forEach((name, i) => {
      ctx.fillStyle = `rgb(${FINGER_COLORS[FINGERS[i]]})`;
      roundRect(ctx, x, y - sw / 2, sw, sw, 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(210,220,255,0.7)';
      ctx.fillText(name, x + sw + 6, y + 1);
      x += widths[i] + sep;
    });
    ctx.restore();
    return y;
  }

  drawOverlay(ctx, alpha) {
    ctx.fillStyle = `rgba(4,6,14,${alpha})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  drawPause(ctx) {
    const T = this.T;
    const cx = view.w / 2;
    const y = view.h * 0.38;
    this.drawOverlay(ctx, 0.72);
    drawText(ctx, T.paused, cx, y, { size: 44, weight: 900, spacing: 8, align: 'center', glow: 20, glowColor: 'rgba(120,180,255,0.8)' });
    const lines = [
      [T.resume, () => this.setState('playing')],
      [`${T.sfx}: ${this.settings.sfx ? T.on : T.off}`, () => this.toggleSfx()],
      [`${T.music}: ${this.settings.music ? T.on : T.off}`, () => this.toggleMusic()],
      [T.quit, () => this.quitToTitle()],
    ];
    lines.forEach(([line, action], i) => {
      const ly = y + 60 + i * 30;
      const hot = this.button(`pause${i}`, cx, ly, measureText(ctx, line, 18, 400, 0, FONT_WORD), 18, action);
      drawText(ctx, line, cx, ly, { size: 18, weight: 400, family: FONT_WORD, align: 'center', color: hot ? '#fff' : 'rgba(220,228,255,0.85)' });
    });
  }

  drawGameOver(ctx) {
    const T = this.T;
    const cx = view.w / 2;
    const y = view.h * 0.26;
    this.drawOverlay(ctx, Math.min(0.86, this.stateTime * 1.5));

    drawText(ctx, T.gameOver, cx, y, {
      size: clamp(view.cw * 0.055, 26, 52), weight: 900, spacing: 6, align: 'center', color: '#ff6a5a',
      glow: 26, glowColor: 'rgba(255,60,60,0.8)',
    });
    if (this.settings.mode !== 'normal') {
      drawText(ctx, T.modes[this.settings.mode], cx, y + 32, { size: 12, spacing: 4, align: 'center', color: HUD_DIM });
    }

    const minutes = this.stats.time / 60;
    const wpm = minutes > 0 ? Math.round(this.stats.correct / 5 / minutes) : 0;
    const rows = [
      [T.score, String(this.score)],
      [T.wave, String(this.wave)],
      [T.accuracy, Math.round(this.accuracy * 100) + '%'],
      [T.wpm, String(wpm)],
      [T.kills, String(this.stats.kills)],
    ];
    // En fila; en pantallas estrechas, en columna
    const colW = 150;
    const top = y + 60;
    const narrow = view.cw < rows.length * colW + 40;
    rows.forEach(([label, value], i) => {
      const rx = narrow ? cx : cx + (i - (rows.length - 1) / 2) * colW;
      const ry = narrow ? top + i * 52 : top;
      drawText(ctx, label, rx, ry, { size: 11, spacing: 3, align: 'center', color: HUD_DIM });
      drawText(ctx, value, rx, ry + 30, { size: 24, align: 'center' });
    });

    let yNext = narrow ? top + rows.length * 52 + 20 : top + 90;
    if (this.newBest) {
      const pulse = 0.6 + 0.4 * Math.sin(this.time * 6);
      drawText(ctx, T.newBest, cx, yNext, { size: 20, spacing: 4, align: 'center', color: ORANGE, alpha: pulse, glow: 18, glowColor: 'rgba(255,150,50,0.9)' });
    } else if (this.best > 0) {
      drawText(ctx, `${T.best}  ${this.best}`, cx, yNext, { size: 13, spacing: 3, align: 'center', color: HUD_DIM });
    }

    if (this.stateTime > 0.8) {
      yNext += 56;
      const width = str => measureText(ctx, str, 18, 400, 0, FONT_WORD);
      const hotRetry = this.button('retry', cx, yNext, width(T.retry), 18, () => this.startGame());
      const hotMenu = this.button('menu', cx, yNext + 28, width(T.toMenu), 18, () => this.quitToTitle());
      drawText(ctx, T.retry, cx, yNext, { size: 18, weight: 400, family: FONT_WORD, align: 'center', color: hotRetry ? '#fff' : 'rgba(230,236,255,0.9)' });
      drawText(ctx, T.toMenu, cx, yNext + 28, { size: 18, weight: 400, family: FONT_WORD, align: 'center', color: hotMenu ? '#fff' : 'rgba(230,236,255,0.55)' });
    }
  }
}

// Las fuentes de Google sólo se descargan si alguien las pide; el lienzo no cuenta.
if (document.fonts) {
  for (const f of ['900 40px Orbitron', '700 20px Orbitron', '18px "Share Tech Mono"']) document.fonts.load(f).catch(() => {});
}

const game = new Game(document.getElementById('game'));
document.documentElement.lang = game.settings.lang;
