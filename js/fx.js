'use strict';

// Colores "r,g,b" para poder componer rgba() con la opacidad de cada partícula.
const PAL = {
  mine: { flash: '255,170,90', ring: '255,140,60', spark: '255,205,130', debris: '255,120,60', smoke: '90,70,110' },
  destroyer: { flash: '220,150,255', ring: '190,110,255', spark: '235,200,255', debris: '180,90,255', smoke: '80,60,120' },
  oppressor: { flash: '255,100,150', ring: '255,70,120', spark: '255,190,210', debris: '255,60,110', smoke: '110,50,80' },
  missile: { flash: '255,230,140', ring: '255,210,90', spark: '255,240,190', debris: '255,190,80', smoke: '90,90,110' },
  plasma: { flash: '120,230,255', ring: '90,210,255', spark: '200,245,255', debris: '90,200,255', smoke: '60,90,120' },
  player: { flash: '170,225,255', ring: '120,200,255', spark: '225,240,255', debris: '180,200,255', smoke: '80,90,130' },
};

class Particles {
  constructor() {
    this.list = [];
  }

  add(p) {
    if (this.list.length < 2000) this.list.push(p);
  }

  burst(x, y, { count = 12, speed = 200, angle = 0, spread = TAU, life = 0.6, size = 2, color = '255,255,255', kind = 'spark', drag = 3 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const v = speed * (0.3 + Math.random() * 0.7);
      const l = life * (0.5 + Math.random() * 0.5);
      this.add({
        kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: l, max: l,
        size: size * (0.6 + Math.random() * 0.8), color, drag, rot: Math.random() * TAU, vr: rand(-12, 12),
      });
    }
  }

  ring(x, y, radius, life, color, width = 3) {
    this.add({ kind: 'ring', x, y, vx: 0, vy: 0, life, max: life, size: radius, color, width, drag: 0 });
  }

  flash(x, y, radius, life, color) {
    this.add({ kind: 'flash', x, y, vx: 0, vy: 0, life, max: life, size: radius, color, drag: 0 });
  }

  explosion(x, y, scale, pal) {
    this.flash(x, y, 90 * scale, 0.3, pal.flash);
    this.ring(x, y, 70 * scale, 0.45, pal.ring, 3);
    this.burst(x, y, { count: Math.round(26 * scale), speed: 380 * scale, life: 0.7, size: 2.2, color: pal.spark, drag: 2.5 });
    this.burst(x, y, { count: Math.round(14 * scale), speed: 170 * scale, life: 1.1, size: 3, color: pal.debris, kind: 'debris', drag: 1.5 });
    this.burst(x, y, { count: Math.round(10 * scale), speed: 60 * scale, life: 1.2, size: 14 * scale, color: pal.smoke, kind: 'smoke', drag: 1 });
  }

  update(dt) {
    let j = 0;
    for (const p of this.list) {
      p.life -= dt;
      if (p.life <= 0) continue;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      this.list[j++] = p;
    }
    this.list.length = j;
  }

  draw(ctx) {
    ctx.save();
    // El humo va debajo y sin mezcla aditiva
    for (const p of this.list) {
      if (p.kind !== 'smoke') continue;
      const t = p.life / p.max;
      ctx.fillStyle = `rgba(${p.color},${0.28 * t})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - 0.6 * t), 0, TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      const t = p.life / p.max;
      switch (p.kind) {
        case 'spark':
          ctx.strokeStyle = `rgba(${p.color},${t})`;
          ctx.lineWidth = p.size * (0.4 + 0.6 * t);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
          ctx.stroke();
          break;
        case 'debris': {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = `rgba(${p.color},${t})`;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
          ctx.restore();
          break;
        }
        case 'dot':
          ctx.fillStyle = `rgba(${p.color},${t * 0.6})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * t, 0, TAU);
          ctx.fill();
          break;
        case 'ring': {
          const prog = 1 - t;
          const r = p.size * (0.15 + 0.85 * (1 - (1 - prog) * (1 - prog)));
          ctx.strokeStyle = `rgba(${p.color},${t})`;
          ctx.lineWidth = p.width * t + 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, TAU);
          ctx.stroke();
          break;
        }
        case 'flash': {
          const r = p.size * (0.6 + 0.4 * (1 - t));
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          g.addColorStop(0, `rgba(255,255,255,${t})`);
          g.addColorStop(0.3, `rgba(${p.color},${t * 0.7})`);
          g.addColorStop(1, `rgba(${p.color},0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, TAU);
          ctx.fill();
          break;
        }
      }
    }
    ctx.restore();
  }
}

// Fondo: degradado con nebulosas (precalculado), rejilla que avanza y estrellas con paralaje.
class Background {
  constructor() {
    this.t = 0;
    this.stars = Array.from({ length: 170 }, () => ({
      x: Math.random(), y: Math.random(), z: 0.1 + Math.random() ** 2 * 0.9, tw: Math.random() * TAU,
    }));
    this.nebulae = Array.from({ length: 4 }, (_, i) => ({
      x: Math.random(), y: Math.random() * 0.8, r: 0.35 + Math.random() * 0.3,
      color: ['70,40,140', '30,70,150', '120,40,110', '20,90,120'][i],
    }));
    this.base = document.createElement('canvas');
    this.vignette = document.createElement('canvas');
  }

  resize(w, h) {
    this.base.width = this.vignette.width = w;
    this.base.height = this.vignette.height = h;

    const b = this.base.getContext('2d');
    const g = b.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#04050c');
    g.addColorStop(0.6, '#080c1d');
    g.addColorStop(1, '#101634');
    b.fillStyle = g;
    b.fillRect(0, 0, w, h);
    for (const n of this.nebulae) {
      const r = n.r * Math.max(w, h);
      const rg = b.createRadialGradient(n.x * w, n.y * h, 0, n.x * w, n.y * h, r);
      rg.addColorStop(0, `rgba(${n.color},0.16)`);
      rg.addColorStop(1, `rgba(${n.color},0)`);
      b.fillStyle = rg;
      b.fillRect(0, 0, w, h);
    }

    const v = this.vignette.getContext('2d');
    const vg = v.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.6);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    v.fillStyle = vg;
    v.fillRect(0, 0, w, h);
  }

  update(dt) {
    this.t += dt;
  }

  draw(ctx, w, h) {
    ctx.drawImage(this.base, 0, 0, w, h);

    const cell = 56;
    const off = (this.t * 14) % cell;
    ctx.strokeStyle = 'rgba(90,120,230,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = (w / 2) % cell; x < w; x += cell) {
      ctx.moveTo(Math.round(x) + 0.5, 0);
      ctx.lineTo(Math.round(x) + 0.5, h);
    }
    for (let y = off - cell; y < h; y += cell) {
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(w, Math.round(y) + 0.5);
    }
    ctx.stroke();

    for (const s of this.stars) {
      const y = (s.y * h + this.t * 32 * s.z) % h;
      const a = s.z * (0.45 + 0.35 * Math.sin(this.t * 2 + s.tw));
      const r = 0.6 + s.z * 1.3;
      ctx.fillStyle = `rgba(200,215,255,${a})`;
      ctx.fillRect(s.x * w, y, r, r);
    }
  }

  drawVignette(ctx, w, h) {
    ctx.drawImage(this.vignette, 0, 0, w, h);
  }
}
