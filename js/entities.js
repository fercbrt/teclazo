'use strict';

const LABEL_FONT = `18px ${FONT_WORD}`;
const LABEL_H = 24;
const LABEL_GAP = 8; // separación entre la nave y su etiqueta

class Player {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.angle = 0; // 0 = apuntando hacia arriba
    this.recoil = 0;
    this.alive = true;
    this.t = 0;
  }

  update(dt, target) {
    this.t += dt;
    const want = target ? Math.atan2(target.x - this.x, this.y - target.y) : 0;
    this.angle += wrapAngle(want - this.angle) * Math.min(1, dt * 22);
    this.recoil *= Math.exp(-dt * 16);
  }

  draw(ctx) {
    if (!this.alive) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.translate(0, this.recoil);

    // Llama del motor
    const flame = 12 + Math.sin(this.t * 40) * 3 + Math.random() * 4;
    ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createLinearGradient(0, 12, 0, 16 + flame);
    fg.addColorStop(0, 'rgba(140,210,255,0.95)');
    fg.addColorStop(1, 'rgba(60,120,255,0)');
    ctx.fillStyle = fg;
    polygon(ctx, [[-5, 12], [0, 16 + flame], [5, 12]]);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // Casco
    polygon(ctx, [
      [0, -26], [7, -8], [20, 9], [20, 15], [7, 11], [5, 15],
      [-5, 15], [-7, 11], [-20, 15], [-20, 9], [-7, -8],
    ]);
    const hull = ctx.createLinearGradient(-20, 0, 20, 0);
    hull.addColorStop(0, '#7f8bb5');
    hull.addColorStop(0.5, '#f1f4ff');
    hull.addColorStop(1, '#6f7aa3');
    ctx.fillStyle = hull;
    ctx.shadowColor = 'rgba(120,180,255,0.6)';
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Cabina
    ctx.fillStyle = '#2cc9ff';
    polygon(ctx, [[0, -15], [3.5, -4], [0, -1], [-3.5, -4]]);
    ctx.fill();
    ctx.restore();
  }
}

class Bullet {
  constructor(x, y, target) {
    this.x = x;
    this.y = y;
    this.target = target;
    this.speed = 1700;
    this.dead = false;
    const d = Math.hypot(target.x - x, target.y - y) || 1;
    this.dx = (target.x - x) / d;
    this.dy = (target.y - y) / d;
  }

  update(dt, game) {
    const t = this.target;
    if (t.dead) {
      this.dead = true;
      return;
    }
    const dx = t.x - this.x;
    const dy = t.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    this.dx = dx / d;
    this.dy = dy / d;
    const step = this.speed * dt;
    if (d <= step + t.radius * 0.6) {
      this.dead = true;
      this.x = t.x - this.dx * t.radius * 0.6;
      this.y = t.y - this.dy * t.radius * 0.6;
      game.bulletHit(this, t);
      return;
    }
    this.x += this.dx * step;
    this.y += this.dy * step;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,190,90,0.7)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.dx * 20, this.y - this.dy * 20);
    ctx.stroke();
    ctx.strokeStyle = '#fff6e0';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Enemigos
// ---------------------------------------------------------------------------

class Enemy {
  constructor(word, x, y) {
    this.word = word;
    this.chars = Array.from(word);
    this.norm = this.chars.map(normChar);
    this.typed = 0; // letras ya tecleadas (se borran de la etiqueta)
    this.hits = 0; // balas que ya han impactado
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.kx = 0; // empuje de los impactos
    this.ky = 0;
    this.angle = Math.PI / 2;
    this.speed = 50;
    this.speedFactor = 1;
    this.radius = 16;
    this.knock = 90;
    this.solid = true;
    this.flash = 0;
    this.labelShake = 0;
    this.labelDy = 0; // desplazamiento para no pisar otras etiquetas (lo calcula Game.layoutLabels)
    this.doomed = false; // palabra completa: las balas ya van de camino
    this.dead = false;
    this.t = 0;
    this.phase = Math.random() * TAU;
    this.palette = PAL.mine;
  }

  // Las letras ya tecleadas desaparecen de la etiqueta
  get labelText() {
    return this.typed ? this.chars.slice(this.typed).join('') : this.word;
  }

  labelBox(ctx) {
    const w = ctx.measureText(this.labelText).width + 14;
    return { x: clamp(this.x - w / 2, 4, view.w - w - 4), y: this.y + this.radius + LABEL_GAP, w };
  }

  // Por defecto, en línea recta hacia la nave
  steer(dt, game) {
    const p = game.player;
    const dx = p.x - this.x;
    const dy = p.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    this.vx = (dx / d) * this.speed;
    this.vy = (dy / d) * this.speed;
  }

  update(dt, game) {
    this.t += dt;
    this.steer(dt, game);
    this.x += (this.vx + this.kx) * dt;
    this.y += (this.vy + this.ky) * dt;
    const k = Math.exp(-7 * dt);
    this.kx *= k;
    this.ky *= k;
    if (this.vx || this.vy) this.angle = Math.atan2(this.vy, this.vx);
    this.flash = Math.max(0, this.flash - dt * 7);
    this.labelShake = Math.max(0, this.labelShake - dt * 3.5);
  }

  hit(bullet) {
    this.hits++;
    this.flash = 1;
    this.kx += bullet.dx * this.knock;
    this.ky += bullet.dy * this.knock;
  }

  // Rellena de blanco el trazado actual cuando le acaba de dar una bala
  flashFill(ctx) {
    if (this.flash <= 0) return;
    ctx.fillStyle = `rgba(255,255,255,${this.flash * 0.85})`;
    ctx.fill();
  }

  drawLabel(ctx, isTarget) {
    if (this.doomed) return;
    ctx.save();
    ctx.font = LABEL_FONT;
    const box = this.labelBox(ctx);
    const { w } = box;
    const h = LABEL_H;
    const shake = this.labelShake > 0 ? Math.sin(this.labelShake * 50) * 5 * this.labelShake : 0;
    const x = box.x + shake;
    const y = box.y + this.labelDy;

    if (Math.abs(this.labelDy) > 4) {
      ctx.strokeStyle = isTarget ? 'rgba(255,165,58,0.5)' : 'rgba(170,185,255,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y + this.radius);
      ctx.lineTo(clamp(this.x, x + 4, x + w - 4), y);
      ctx.stroke();
    }

    roundRect(ctx, x, y, w, h, 4);
    ctx.fillStyle = isTarget ? 'rgba(38,20,6,0.92)' : 'rgba(6,8,20,0.8)';
    ctx.fill();
    if (this.labelShake > 0) {
      ctx.strokeStyle = `rgba(255,70,70,${0.4 + 0.6 * this.labelShake})`;
      ctx.lineWidth = 1.5;
    } else if (isTarget) {
      ctx.strokeStyle = '#ffa53a';
      ctx.lineWidth = 1.5;
    } else {
      ctx.strokeStyle = 'rgba(170,185,255,0.22)';
      ctx.lineWidth = 1;
    }
    ctx.stroke();

    ctx.fillStyle = isTarget ? '#ffb95e' : '#e8edff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.labelText, x + 7, y + h / 2 + 1);
    ctx.restore();
  }
}

// Mina: la básica. Baja hacia la nave balanceándose un poco.
class Mine extends Enemy {
  constructor(word, x, y) {
    super(word, x, y);
    this.radius = 17;
    this.spin = rand(-1.5, 1.5);
  }

  steer(dt, game) {
    super.steer(dt, game);
    const sway = Math.sin(this.t * 1.7 + this.phase) * 24;
    const px = -this.vy / this.speed;
    const py = this.vx / this.speed;
    this.vx += px * sway;
    this.vy += py * sway;
  }

  draw(ctx) {
    const r = this.radius;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.t * this.spin);
    const pts = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const rr = i % 2 === 0 ? r : r * 0.62;
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    polygon(ctx, pts);
    ctx.fillStyle = '#2b2440';
    ctx.fill();
    this.flashFill(ctx);
    ctx.strokeStyle = '#ff8a3d';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45, 0, TAU);
    ctx.strokeStyle = 'rgba(255,138,61,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const pulse = 0.55 + 0.45 * Math.sin(this.t * 6 + this.phase);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,120,50,${pulse})`;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

// Destructor: lento, palabras largas, suelta misiles.
class Destroyer extends Enemy {
  constructor(word, x, y) {
    super(word, x, y);
    this.radius = 30;
    this.speedFactor = 0.45;
    this.knock = 45;
    this.palette = PAL.destroyer;
    this.fireTimer = rand(1, 2);
    this.fireRate = 3.5;
    this.maxLaunch = 2;
    this.launched = 0;
  }

  update(dt, game) {
    super.update(dt, game);
    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && !this.doomed && this.launched < this.maxLaunch &&
        this.y > 40 && this.y < game.player.y - 230) {
      game.spawnMissile(this);
      this.launched++;
      this.fireTimer = this.fireRate;
    }
  }

  draw(ctx) {
    const r = this.radius;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(200,120,255,${0.45 + Math.random() * 0.25})`;
    ctx.beginPath();
    ctx.arc(-r * 0.78, r * 0.38, r * 0.17, 0, TAU);
    ctx.arc(-r * 0.78, -r * 0.38, r * 0.17, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    polygon(ctx, [
      [r, 0], [r * 0.25, r * 0.42], [-r * 0.25, r * 0.95], [-r * 0.85, r * 0.62], [-r * 0.6, 0],
      [-r * 0.85, -r * 0.62], [-r * 0.25, -r * 0.95], [r * 0.25, -r * 0.42],
    ]);
    ctx.fillStyle = '#261c3a';
    ctx.fill();
    this.flashFill(ctx);
    ctx.strokeStyle = '#b26bff';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    polygon(ctx, [[r * 0.6, 0], [0, r * 0.25], [-r * 0.35, 0], [0, -r * 0.25]]);
    ctx.fillStyle = '#4a2f73';
    ctx.fill();

    ctx.fillStyle = `rgba(255,90,170,${0.6 + 0.4 * Math.sin(this.t * 5)})`;
    ctx.beginPath();
    ctx.arc(r * 0.15, 0, r * 0.1, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

// Opresor: el grande. Muy lento, palabra muy larga y dispara bolas de plasma de una letra.
class Oppressor extends Enemy {
  constructor(word, x, y) {
    super(word, x, y);
    this.radius = 44;
    this.speedFactor = 0.3;
    this.knock = 25;
    this.palette = PAL.oppressor;
    this.fireTimer = 2.5;
    this.fireRate = 2.2;
  }

  update(dt, game) {
    super.update(dt, game);
    this.fireTimer -= dt;
    if (this.fireTimer <= 0 && !this.doomed && this.y > 50 && this.y < game.player.y - 260) {
      game.spawnPlasma(this);
      this.fireTimer = this.fireRate;
    }
  }

  draw(ctx) {
    const r = this.radius;
    ctx.save();
    ctx.translate(this.x, this.y);

    ctx.save();
    ctx.rotate(this.t * 0.7);
    ctx.strokeStyle = '#ff4f8b';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, r, (i * TAU) / 6 + 0.15, ((i + 1) * TAU) / 6 - 0.15);
      ctx.stroke();
    }
    ctx.restore();

    ctx.rotate(-this.t * 0.35);
    const hex = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      hex.push([Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78]);
    }
    polygon(ctx, hex);
    ctx.fillStyle = '#2d1426';
    ctx.fill();
    this.flashFill(ctx);
    ctx.strokeStyle = '#ff6fa0';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (const [hx, hy] of hex) {
      ctx.beginPath();
      ctx.moveTo(hx * 0.45, hy * 0.45);
      ctx.lineTo(hx * 0.9, hy * 0.9);
      ctx.strokeStyle = 'rgba(255,111,160,0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    const pulse = 0.8 + 0.2 * Math.sin(this.t * 4);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.42 * pulse);
    g.addColorStop(0, 'rgba(255,230,240,1)');
    g.addColorStop(0.4, 'rgba(255,80,150,0.9)');
    g.addColorStop(1, 'rgba(255,40,110,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42 * pulse, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

// Misil: sale de un destructor por un costado y gira hasta ir a por la nave. Palabra corta.
class Missile extends Enemy {
  constructor(word, x, y, heading) {
    super(word, x, y);
    this.radius = 10;
    this.speedFactor = 2.1;
    this.knock = 110;
    this.solid = false;
    this.palette = PAL.missile;
    this.heading = heading;
    this.angle = heading;
    this.cur = 0;
    this.turn = 2.4;
    this.trail = 0;
  }

  steer(dt, game) {
    const p = game.player;
    const want = Math.atan2(p.y - this.y, p.x - this.x);
    const turn = this.turn * dt;
    this.heading += clamp(wrapAngle(want - this.heading), -turn, turn);
    this.cur = Math.min(this.speed, (this.cur || this.speed * 0.35) + this.speed * dt * 1.4);
    this.vx = Math.cos(this.heading) * this.cur;
    this.vy = Math.sin(this.heading) * this.cur;
  }

  update(dt, game) {
    super.update(dt, game);
    this.trail -= dt;
    if (this.trail <= 0) {
      this.trail = 0.025;
      const bx = this.x - Math.cos(this.angle) * this.radius * 1.3;
      const by = this.y - Math.sin(this.angle) * this.radius * 1.3;
      game.particles.add({
        kind: 'dot', x: bx, y: by, vx: rand(-15, 15), vy: rand(-15, 15),
        life: 0.4, max: 0.4, size: 3.5, color: '255,180,90', drag: 2, rot: 0, vr: 0,
      });
    }
  }

  draw(ctx) {
    const r = this.radius;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,200,100,0.85)';
    polygon(ctx, [[-r * 0.8, r * 0.3], [-r * (1.9 + Math.random() * 0.7), 0], [-r * 0.8, -r * 0.3]]);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    polygon(ctx, [
      [r * 1.25, 0], [r * 0.35, r * 0.38], [-r * 0.8, r * 0.38], [-r * 1.1, r * 0.85],
      [-r * 1.1, -r * 0.85], [-r * 0.8, -r * 0.38], [r * 0.35, -r * 0.38],
    ]);
    ctx.fillStyle = '#3a3346';
    ctx.fill();
    this.flashFill(ctx);
    ctx.strokeStyle = '#ffcf6a';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }
}

// Plasma: bola de energía de una sola letra que va derecha a la nave.
class Plasma extends Enemy {
  constructor(letter, x, y) {
    super(letter, x, y);
    this.radius = 9;
    this.speedFactor = 1.7;
    this.knock = 60;
    this.solid = false;
    this.palette = PAL.plasma;
  }

  draw(ctx) {
    const r = this.radius;
    const pulse = 1 + 0.18 * Math.sin(this.t * 14);
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.3 * pulse);
    g.addColorStop(0, 'rgba(230,252,255,1)');
    g.addColorStop(0.35, 'rgba(90,210,255,0.7)');
    g.addColorStop(1, 'rgba(40,140,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.3 * pulse, 0, TAU);
    ctx.fill();
    ctx.fillStyle = this.flash > 0 ? '#fff' : '#dff8ff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}
