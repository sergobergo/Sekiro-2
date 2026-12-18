'use strict';
/* ============================================================
   SEKIRO 2 — рендер: фон, мир, персонажи, HUD
   ============================================================ */
const Render = {
  ctx: null, W: 1280, H: 720,

  init(canvas) { this.ctx = canvas.getContext('2d'); },

  // псевдослучайность по позиции (для фона)
  hash(n) { const s = Math.sin(n * 127.1 + (World.level ? World.level.seed : 1) * 311.7) * 43758.5453; return s - Math.floor(s); },

  draw() {
    const ctx = this.ctx, L = World.level;
    if (!L) return;
    const cam = World.cam;
    ctx.save();
    ctx.translate(-cam.x + cam.sx, -cam.y + cam.sy);

    this.drawBackground(ctx, L);
    this.drawTiles(ctx, L);
    this.drawDecor(ctx, L);
    this.drawObjects(ctx, L);
    // сущности
    for (const e of G.enemies) if (!e.dead) this.drawEnemy(ctx, e);
    if (G.blacksmith && !G.blacksmith.transformed) this.drawBlacksmith(ctx, G.blacksmith);
    if (G.player && !G.player.dead) this.drawPlayer(ctx, G.player);
    this.drawProjectiles(ctx);
    this.drawParticles(ctx);
    ctx.restore();

    this.drawTexts(ctx);
    this.drawHUD(ctx);
  },

  // ---------- фон ----------
  drawBackground(ctx, L) {
    const pal = L.palette, cam = World.cam;
    const vw = this.W, vh = this.H;
    // небо
    const g = ctx.createLinearGradient(0, cam.y, 0, cam.y + vh);
    g.addColorStop(0, pal.sky1); g.addColorStop(1, pal.sky2);
    ctx.fillStyle = g;
    ctx.fillRect(cam.x - 20, cam.y - 20, vw + 40, vh + 40);
    // луна / солнце
    const mx = cam.x + vw * 0.78, my = cam.y + 110;
    ctx.fillStyle = 'rgba(240,235,210,0.9)';
    ctx.beginPath(); ctx.arc(mx, my, 34, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(240,235,210,0.15)';
    ctx.beginPath(); ctx.arc(mx, my, 52, 0, 7); ctx.fill();
    // дальний слой: горы / замок
    ctx.fillStyle = pal.far;
    const off1 = cam.x * 0.25;
    ctx.beginPath(); ctx.moveTo(cam.x - 20, cam.y + vh);
    for (let sx = -40; sx < vw + 80; sx += 40) {
      const wx = sx + off1;
      const h = 120 + this.hash(Math.floor(wx / 40)) * 180;
      ctx.lineTo(cam.x + sx, cam.y + vh - 160 - h);
      ctx.lineTo(cam.x + sx + 20, cam.y + vh - 160 - h - 30);
    }
    ctx.lineTo(cam.x + vw + 20, cam.y + vh); ctx.closePath(); ctx.fill();
    // замок на горизонте
    const cx = cam.x + vw * 0.35 - (cam.x * 0.1 % 200);
    ctx.fillStyle = pal.far;
    ctx.fillRect(cx, cam.y + vh - 380, 90, 220);
    ctx.fillRect(cx + 20, cam.y + vh - 430, 50, 60);
    ctx.beginPath(); ctx.moveTo(cx + 15, cam.y + vh - 430); ctx.lineTo(cx + 45, cam.y + vh - 470); ctx.lineTo(cx + 75, cam.y + vh - 430); ctx.fill();
    // средний слой: деревья / пагоды
    ctx.fillStyle = pal.mid;
    const off2 = cam.x * 0.5;
    for (let sx = -40; sx < vw + 80; sx += 90) {
      const wx = sx + off2;
      const r = this.hash(Math.floor(wx / 90));
      const bx = cam.x + sx, by = cam.y + vh - 120;
      if (r < 0.6) { // дерево
        ctx.fillRect(bx, by - 90, 8, 90);
        ctx.beginPath(); ctx.arc(bx + 4, by - 110, 34, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(bx - 18, by - 88, 24, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(bx + 26, by - 88, 24, 0, 7); ctx.fill();
      } else { // пагода
        ctx.fillRect(bx - 26, by - 70, 52, 70);
        ctx.beginPath(); ctx.moveTo(bx - 36, by - 70); ctx.lineTo(bx, by - 92); ctx.lineTo(bx + 36, by - 70); ctx.fill();
        ctx.fillRect(bx - 20, by - 120, 40, 50);
        ctx.beginPath(); ctx.moveTo(bx - 28, by - 120); ctx.lineTo(bx, by - 140); ctx.lineTo(bx + 28, by - 120); ctx.fill();
      }
    }
    // туман
    ctx.fillStyle = pal.fog;
    ctx.fillRect(cam.x - 20, cam.y + vh - 220, vw + 40, 120);
  },

  // ---------- тайлы ----------
  drawTiles(ctx, L) {
    const pal = L.palette;
    const x0 = Math.max(0, Math.floor(World.cam.x / TILE) - 1);
    const x1 = Math.min(L.W - 1, Math.ceil((World.cam.x + this.W) / TILE) + 1);
    const y0 = Math.max(0, Math.floor(World.cam.y / TILE) - 1);
    const y1 = Math.min(L.H - 1, Math.ceil((World.cam.y + this.H) / TILE) + 1);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const t = L.grid[ty][tx];
      const px = tx * TILE, py = ty * TILE;
      if (t === 1) {
        ctx.fillStyle = pal.ground;
        ctx.fillRect(px, py, TILE, TILE);
        // верхняя кромка
        if (L.grid[ty - 1] && L.grid[ty - 1][tx] !== 1) {
          ctx.fillStyle = pal.groundTop;
          ctx.fillRect(px, py, TILE, 8);
          ctx.fillStyle = pal.accent;
          ctx.globalAlpha = 0.25;
          ctx.fillRect(px, py, TILE, 2);
          ctx.globalAlpha = 1;
        }
        // текстура камня
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        if (this.hash(tx * 7 + ty * 13) > 0.6) ctx.fillRect(px + 8, py + 16, 10, 3);
      } else if (t === 2) {
        // односторонняя платформа — доски
        ctx.fillStyle = '#6a5232';
        ctx.fillRect(px, py, TILE, 8);
        ctx.fillStyle = '#8a6c42';
        ctx.fillRect(px, py, TILE, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(px, py + 8, TILE, 2);
      } else if (t === 3) {
        // шипы
        ctx.fillStyle = '#9aa4ae';
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(px + i * 10, py + TILE);
          ctx.lineTo(px + i * 10 + 5, py + 8);
          ctx.lineTo(px + i * 10 + 10, py + TILE);
          ctx.fill();
        }
        ctx.fillStyle = '#3a3f45';
        ctx.fillRect(px, py + TILE - 4, TILE, 4);
      }
    }
    // ворота арены
    if (L.gate && L.gate.closed) {
      const gt = L.gate;
      ctx.fillStyle = '#4a3a28';
      ctx.fillRect(gt.x, gt.y, gt.w, gt.h);
      ctx.fillStyle = '#6a5232';
      for (let i = 0; i < 4; i++) ctx.fillRect(gt.x, gt.y + i * TILE, gt.w, 4);
      ctx.fillStyle = '#c9a050';
      ctx.font = 'bold 20px serif'; ctx.textAlign = 'center';
      ctx.fillText('門', gt.x + gt.w/2, gt.y + 30);
    }
  },

  // ---------- декор ----------
  drawDecor(ctx, L) {
    for (const d of L.decor) {
      if (Math.abs(d.x - World.cam.x - this.W/2) > this.W) continue;
      const s = d.s || 1;
      ctx.save(); ctx.translate(d.x, d.y); ctx.scale(s, s);
      switch (d.type) {
        case 'tree':
          ctx.fillStyle = '#4a3826'; ctx.fillRect(-4, -70, 8, 70);
          ctx.fillStyle = L.palette.mid;
          ctx.beginPath(); ctx.arc(0, -88, 30, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.arc(-20, -70, 20, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.arc(20, -70, 20, 0, 7); ctx.fill();
          break;
        case 'bamboo':
          ctx.strokeStyle = '#5a7a3a'; ctx.lineWidth = 5;
          for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 12, 0); ctx.lineTo(i * 12, -90); ctx.stroke(); }
          ctx.strokeStyle = '#6a8a4a'; ctx.lineWidth = 3;
          for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 12, -60); ctx.lineTo(i * 12 + 14, -78); ctx.stroke(); }
          break;
        case 'lantern':
          ctx.fillStyle = '#3a3f45'; ctx.fillRect(-2, -44, 4, 44);
          ctx.fillStyle = '#e8d8a8';
          ctx.fillRect(-8, -58, 16, 14);
          ctx.fillStyle = 'rgba(255,200,90,0.25)';
          ctx.beginPath(); ctx.arc(0, -51, 16, 0, 7); ctx.fill();
          ctx.fillStyle = '#3a3f45'; ctx.fillRect(-10, -62, 20, 4);
          break;
        case 'rock':
          ctx.fillStyle = '#555a60';
          ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-8, -16); ctx.lineTo(6, -20); ctx.lineTo(16, 0); ctx.fill();
          break;
        case 'grass':
          ctx.strokeStyle = L.palette.accent; ctx.lineWidth = 2;
          for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-8 + i * 4, 0); ctx.lineTo(-10 + i * 5, -12 - (i % 3) * 4); ctx.stroke(); }
          break;
        case 'torii':
          ctx.fillStyle = '#a03a2e';
          ctx.fillRect(-26, -64, 7, 64); ctx.fillRect(19, -64, 7, 64);
          ctx.fillRect(-34, -72, 68, 8); ctx.fillRect(-28, -52, 56, 6);
          break;
      }
      ctx.restore();
    }
  },

  // ---------- объекты: сундуки, идолы, портал, дверь ----------
  drawObjects(ctx, L) {
    for (const ch of L.chests) {
      ctx.fillStyle = ch.opened ? '#5a4a34' : '#7a5c30';
      ctx.fillRect(ch.x - 16, ch.y - 20, 32, 20);
      ctx.fillStyle = ch.opened ? '#4a3d2c' : '#96703c';
      ctx.fillRect(ch.x - 16, ch.y - 26, 32, 8);
      ctx.fillStyle = '#c9a050'; ctx.fillRect(ch.x - 3, ch.y - 22, 6, 8);
      if (!ch.opened) { ctx.fillStyle = 'rgba(255,210,106,0.5)'; ctx.beginPath(); ctx.arc(ch.x, ch.y - 14, 3 + Math.sin(G.time * 4) * 1.5, 0, 7); ctx.fill(); }
      if (!ch.opened) this.interactMark(ctx, ch.x, ch.y - 62);
    }
    for (const id of L.idols) {
      ctx.fillStyle = '#6a7078';
      ctx.fillRect(id.x - 10, id.y - 44, 20, 44);
      ctx.beginPath(); ctx.arc(id.x, id.y - 52, 12, 0, 7); ctx.fill();
      ctx.fillStyle = '#565c64'; ctx.fillRect(id.x - 16, id.y - 6, 32, 6);
      if (id.lit) {
        ctx.fillStyle = 'rgba(140,200,255,0.85)';
        ctx.beginPath(); ctx.arc(id.x, id.y - 52, 5, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(140,200,255,0.18)';
        ctx.beginPath(); ctx.arc(id.x, id.y - 52, 18 + Math.sin(G.time * 3) * 3, 0, 7); ctx.fill();
      }
      this.interactMark(ctx, id.x, id.y - 92);
    }
    // ячейки на земле
    for (const c of L.cells) {
      if (c.taken) continue;
      const bob = Math.sin(G.time * 3 + c.bob) * 4;
      ctx.fillStyle = 'rgba(255,215,106,0.9)';
      ctx.beginPath(); ctx.arc(c.x, c.y + bob, 4, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,215,106,0.2)';
      ctx.beginPath(); ctx.arc(c.x, c.y + bob, 8, 0, 7); ctx.fill();
    }
    for (const c of G.drops) {
      const bob = Math.sin(G.time * 5 + c.x) * 3;
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.arc(c.x, c.y + bob, 5, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,215,106,0.25)';
      ctx.beginPath(); ctx.arc(c.x, c.y + bob, 10, 0, 7); ctx.fill();
    }
    if (G.portal) {
      const pt = G.portal;
      const t = G.time * 3;
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = `rgba(140,200,255,${0.7 - i * 0.2})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(pt.x, pt.y - 40, 22 - i * 5 + Math.sin(t + i) * 2, t * (i + 1), t * (i + 1) + 4); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(180,220,255,0.9)';
      ctx.beginPath(); ctx.arc(pt.x, pt.y - 40, 6, 0, 7); ctx.fill();
      this.interactMark(ctx, pt.x, pt.y - 95);
    }
    if (G.door) {
      const dr = G.door;
      ctx.fillStyle = '#a03a2e';
      ctx.fillRect(dr.x - 30, dr.y - 90, 8, 90); ctx.fillRect(dr.x + 22, dr.y - 90, 8, 90);
      ctx.fillRect(dr.x - 40, dr.y - 100, 80, 10); ctx.fillRect(dr.x - 34, dr.y - 78, 68, 7);
      ctx.fillStyle = 'rgba(255,200,90,0.2)';
      ctx.beginPath(); ctx.arc(dr.x, dr.y - 50, 26, 0, 7); ctx.fill();
      this.interactMark(ctx, dr.x, dr.y - 138);
    }
  },

  // пульсирующая метка над объектом рядом с игроком
  interactMark(ctx, x, y) {
    if (G.state !== 'play' || !G.player) return;
    const p = G.player;
    if (Math.hypot((p.x + p.w / 2) - x, (p.y + p.h / 2) - y) > 280) return;
    const yy = y + Math.sin(G.time * 3) * 4;
    ctx.fillStyle = 'rgba(255,215,106,0.95)';
    ctx.beginPath(); ctx.arc(x, yy, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,215,106,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, yy, 23 + Math.sin(G.time * 3) * 3, 0, 7); ctx.stroke();
    ctx.fillStyle = '#241a08'; ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('E', x, yy + 7);
  },

  // ---------- кузнец ----------
  drawBlacksmith(ctx, b) {
    const x = b.x, y = b.y;
    // кузница: наковальня, огонь
    ctx.fillStyle = '#3a3f45'; ctx.fillRect(x + 30, y - 18, 34, 18);
    ctx.fillStyle = '#565c64'; ctx.fillRect(x + 26, y - 24, 42, 8);
    ctx.fillStyle = '#2e2a26'; ctx.fillRect(x - 30, y - 30, 40, 30);
    if (Math.random() < 0.3) fireP(x - 10, y - 34, 1);
    // сам Генсай
    ctx.fillStyle = '#8a7a5a'; // фартук
    ctx.fillRect(x - 9, y - 34, 18, 34);
    ctx.fillStyle = '#d8b08a'; // голова
    ctx.beginPath(); ctx.arc(x, y - 42, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#c8c8c8'; // седина
    ctx.beginPath(); ctx.arc(x, y - 46, 8, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#6a5232'; // борода
    ctx.fillRect(x - 5, y - 38, 10, 6);
    // молот
    ctx.strokeStyle = '#8a6c42'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + 8, y - 26); ctx.lineTo(x + 20, y - 40); ctx.stroke();
    ctx.fillStyle = '#9aa4ae'; ctx.fillRect(x + 16, y - 46, 10, 7);
    // имя
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Генсай, кузнец', x, y - 60);
    this.interactMark(ctx, x, y - 98);
  },

  // ---------- персонаж (параметрический) ----------
  drawHumanoid(ctx, e, opt) {
    const sc = opt.scale || 1;
    const cx = e.x + e.w / 2, by = e.y + e.h; // низ
    const f = e.facing;
    ctx.save();
    ctx.translate(cx, by);
    ctx.scale(f * sc, sc);
    // тень
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(0, 2, 16, 4, 0, 0, 7); ctx.fill();

    const run = Math.abs(e.vx) > 20 && e.onGround;
    const air = !e.onGround;
    const crouch = opt.crouch ? 10 : 0;
    const bob = run ? Math.abs(Math.sin(e.animT * 10)) * 3 : Math.sin(e.animT * 2) * 1.5;
    const hipY = -26 + crouch + bob * 0.4;
    const chestY = hipY - 20;

    // ноги
    ctx.strokeStyle = opt.legColor; ctx.lineWidth = 6; ctx.lineCap = 'round';
    let l1, l2;
    if (air) { l1 = [-4, hipY, -8, hipY + 14]; l2 = [4, hipY, 10, hipY + 10]; }
    else if (run) {
      const s = Math.sin(e.animT * 10) * 12;
      l1 = [-3, hipY, -3 + s, hipY + 24]; l2 = [3, hipY, 3 - s, hipY + 24];
    } else if (crouch) { l1 = [-4, hipY, -10, hipY + 20]; l2 = [4, hipY, 12, hipY + 20]; }
    else { l1 = [-4, hipY, -5, hipY + 24]; l2 = [4, hipY, 5, hipY + 24]; }
    ctx.beginPath(); ctx.moveTo(l1[0], l1[1]); ctx.lineTo(l1[2], l1[3]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(l2[0], l2[1]); ctx.lineTo(l2[2], l2[3]); ctx.stroke();

    // торс (роба)
    ctx.fillStyle = opt.bodyColor;
    ctx.beginPath();
    ctx.moveTo(-8, hipY + 4); ctx.lineTo(-7, chestY); ctx.lineTo(7, chestY); ctx.lineTo(8, hipY + 4);
    ctx.closePath(); ctx.fill();
    // пояс
    ctx.fillStyle = opt.beltColor || '#3a2e22';
    ctx.fillRect(-8, hipY - 2, 16, 5);

    // голова
    const headY = chestY - 9 + (crouch ? 3 : 0);
    ctx.fillStyle = opt.skinColor || '#d8b08a';
    ctx.beginPath(); ctx.arc(1, headY, 7, 0, 7); ctx.fill();
    if (opt.hat) { ctx.fillStyle = opt.hat; ctx.fillRect(-6, headY - 9, 14, 4); ctx.fillRect(-2, headY - 13, 8, 5); }
    if (opt.topknot) { ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.arc(-2, headY - 8, 3, 0, 7); ctx.fill(); }
    if (opt.horns) { ctx.strokeStyle = '#e8e0d0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-4, headY - 6); ctx.lineTo(-9, headY - 14); ctx.moveTo(6, headY - 6); ctx.lineTo(11, headY - 14); ctx.stroke(); }
    if (opt.beast) { // морда обезьяны
      ctx.fillStyle = '#8a7a5e'; ctx.beginPath(); ctx.arc(4, headY + 2, 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#3a2e22'; ctx.beginPath(); ctx.arc(5, headY + 1, 1.6, 0, 7); ctx.fill();
    }
    // глаза
    ctx.fillStyle = opt.eyeColor || '#1a1a1a';
    ctx.fillRect(4, headY - 1, 3, 2);

    // шарф игрока
    if (opt.scarf) {
      ctx.strokeStyle = '#d06028'; ctx.lineWidth = 4;
      const wv = Math.sin(e.animT * 6) * 4;
      ctx.beginPath(); ctx.moveTo(-4, chestY + 2);
      ctx.quadraticCurveTo(-14, chestY + 6 + wv, -22 - Math.abs(e.vx) * 0.03, chestY + 12 + wv);
      ctx.stroke();
    }

    // рука + оружие
    const armA = opt.armAngle !== undefined ? opt.armAngle : 0.5;
    const hx = 8 + Math.cos(armA) * 12, hy = chestY + 8 + Math.sin(armA) * 12;
    ctx.strokeStyle = opt.armColor || opt.bodyColor; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(4, chestY + 6); ctx.lineTo(hx, hy); ctx.stroke();
    if (opt.prosthetic) { ctx.strokeStyle = '#9aa4ae'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 8, hy + 4); ctx.stroke(); }
    if (opt.weapon) this.drawWeapon(ctx, hx, hy, opt.weapon, armA, opt.weaponLen || 34);

    ctx.restore();
  },

  drawWeapon(ctx, hx, hy, kind, armA, len) {
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(armA);
    switch (kind) {
      case 'katana':
        ctx.strokeStyle = '#d8dde2'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, -4); ctx.stroke();
        ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(0, 0); ctx.stroke();
        break;
      case 'spear': case 'halberd': case 'glaive':
        ctx.strokeStyle = '#6a5232'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(len + 16, 0); ctx.stroke();
        ctx.strokeStyle = '#d8dde2'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(len + 4, 0); ctx.lineTo(len + 18, 0); ctx.stroke();
        break;
      case 'dagger': case 'claw':
        ctx.strokeStyle = '#c8ccd2'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * 0.5, -2); ctx.stroke();
        break;
      case 'rifle': case 'shotgun':
        ctx.strokeStyle = '#4a3826'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(len + 10, 0); ctx.stroke();
        ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(len - 4, 0); ctx.lineTo(len + 10, 0); ctx.stroke();
        break;
      case 'axe':
        ctx.strokeStyle = '#6a5232'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * 0.6, 0); ctx.stroke();
        ctx.fillStyle = '#c8ccd2';
        ctx.beginPath(); ctx.moveTo(len * 0.6, -8); ctx.lineTo(len * 0.6 + 12, 0); ctx.lineTo(len * 0.6, 8); ctx.fill();
        break;
    }
    ctx.restore();
  },

  armAngleFor(e, isPlayer) {
    // угол руки по состоянию
    if (e.state === 'attack') {
      const dur = isPlayer ? 0.40 / e.katana.speed : (e.atkDef ? e.atkDef.windup + (e.atkDef.strikeDur || 0.2) : 0.5);
      const k = Math.min(1, e.attackT !== undefined ? e.attackT / dur : e.atkT / dur);
      return -2.2 + k * 3.4; // взмах сверху вниз
    }
    if (e.state === 'windup') return -2.4;
    if (e.state === 'strike') return 0.6;
    if (e.blocking) return -1.2;
    if (e.state === 'broken') return 1.2;
    if (e.state === 'hurt') return 1.4;
    if (Math.abs(e.vx) > 20) return 0.4 + Math.sin(e.animT * 10) * 0.3;
    return 0.5 + Math.sin(e.animT * 2) * 0.08;
  },

  drawPlayer(ctx, p) {
    if (p.iframes > 0 && Math.floor(G.time * 20) % 2 === 0) ctx.globalAlpha = 0.45;
    const tool = p.tool;
    const weaponKind = p.state === 'tool' && tool.id === 'axe' ? 'axe' : (p.state === 'tool' && tool.id === 'spear' ? 'spear' : 'katana');
    this.drawHumanoid(ctx, p, {
      scale: 1, bodyColor: '#3a4a5a', legColor: '#2a3540', skinColor: '#d8b08a',
      hat: null, topknot: true, scarf: true, prosthetic: true,
      weapon: weaponKind, weaponLen: p.katana.id === 'odachi' ? 46 : 34,
      armAngle: this.armAngleFor(p, true), crouch: p.crouch,
    });
    ctx.globalAlpha = 1;
    // индикатор парирования
    if (p.blocking && p.blockAge <= p.stats.parryWindow) {
      ctx.strokeStyle = 'rgba(255,215,106,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x + p.w/2, p.y + p.h/2, 30, 0, 7); ctx.stroke();
    }
    // аура цепного парирования
    if (p.parryFlow > 0) {
      ctx.strokeStyle = `rgba(122,255,201,${0.3 + 0.45 * Math.abs(Math.sin(G.time * 6))})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x + p.w/2, p.y + p.h/2, 38 + Math.sin(G.time * 6) * 4, 0, 7); ctx.stroke();
    }
  },

  drawEnemy(ctx, e) {
    const d = e.def;
    const sc = d.scale || 1;
    // кандзи опасности
    if (e.state === 'windup' && e.atkDef && e.atkDef.perilous) {
      ctx.fillStyle = '#e03a2e';
      ctx.font = 'bold 26px serif'; ctx.textAlign = 'center';
      ctx.fillText('危', e.x + e.w/2, e.y - 16 + Math.sin(G.time * 10) * 2);
    }
    // телеграф удара: пульсирующее кольцо — момент для парирования
    if (e.state === 'windup') {
      ctx.strokeStyle = `rgba(255,225,140,${0.3 + 0.5 * Math.abs(Math.sin(G.time * 16))})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(e.x + e.w/2, e.y + e.h * 0.35, e.w * 0.95, 0, 7); ctx.stroke();
    }
    if (e.state === 'broken') {
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 26px serif'; ctx.textAlign = 'center';
      ctx.fillText('死', e.x + e.w/2, e.y - 16 + Math.sin(G.time * 8) * 2);
    }
    if (e.stunT > 0) {
      ctx.fillStyle = '#ffd76a'; ctx.font = '16px serif'; ctx.textAlign = 'center';
      ctx.fillText('✦', e.x + e.w/2 + Math.sin(G.time * 6) * 8, e.y - 12);
    }
    const isApe = e.bossId === 'ape';
    this.drawHumanoid(ctx, e, {
      scale: sc, bodyColor: d.color, legColor: '#2a2a2a', skinColor: isApe ? '#8a7a5e' : '#d8b08a',
      hat: d.hat, horns: !!d.demon, beast: !!d.beast,
      weapon: d.weapon, weaponLen: d.weapon === 'spear' ? 44 : 34,
      armAngle: this.armAngleFor(e, false),
    });
    // полоска HP над головой (обычные враги)
    if (!e.isBoss && e.alert && e.hp < e.maxHp) {
      const w = 40;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(e.x + e.w/2 - w/2, e.y - 10, w, 4);
      ctx.fillStyle = '#c03a30'; ctx.fillRect(e.x + e.w/2 - w/2, e.y - 10, w * Math.max(0, e.hp / e.maxHp), 4);
    }
    if (e.burnT > 0 && Math.random() < 0.4) fireP(e.x + e.w/2, e.y + 6, 1);
  },

  drawProjectiles(ctx) {
    for (const pr of G.projectiles) {
      ctx.save(); ctx.translate(pr.x, pr.y);
      switch (pr.kind) {
        case 'shuriken':
          ctx.rotate(pr.spin || 0);
          ctx.fillStyle = '#d8dde2';
          ctx.beginPath();
          for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI/2); ctx.moveTo(0, 0); ctx.lineTo(3, -7); ctx.lineTo(-3, -7); }
          ctx.fill(); break;
        case 'bullet': case 'pellet':
          ctx.fillStyle = '#ffd76a'; ctx.fillRect(-4, -1.5, 8, 3); break;
        case 'fireball':
          ctx.fillStyle = '#ff8a3a'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill();
          ctx.fillStyle = '#ffc93a'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill(); break;
        case 'wave':
          ctx.strokeStyle = 'rgba(160,220,200,0.8)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.stroke(); break;
        default:
          ctx.fillStyle = '#c8a050'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
  },

  drawParticles(ctx) {
    for (const pt of G.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size/2, pt.y - pt.size/2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  },

  drawTexts(ctx) {
    ctx.textAlign = 'center';
    for (const t of G.texts) {
      ctx.globalAlpha = Math.min(1, t.life * 2);
      ctx.font = 'bold 15px sans-serif';
      ctx.fillStyle = '#000'; ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  },

  // ---------- HUD ----------
  drawHUD(ctx) {
    const p = G.player;
    if (!p || G.state === 'title') return;
    const x = 24, y = 24;
    // здоровье
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x - 4, y - 4, 324, 20);
    ctx.fillStyle = '#5a1410'; ctx.fillRect(x, y, 316, 12);
    ctx.fillStyle = '#c03a30'; ctx.fillRect(x, y, 316 * Math.max(0, p.hp / p.maxHp), 12);
    ctx.fillStyle = '#fff'; ctx.font = '11px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(Math.ceil(p.hp) + ' / ' + p.maxHp, x + 6, y + 10);
    // стойка
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x - 4, y + 18, 324, 14);
    ctx.fillStyle = '#4a3a10'; ctx.fillRect(x, y + 20, 316, 8);
    ctx.fillStyle = '#e0b83a'; ctx.fillRect(x, y + 20, 316 * Math.min(1, p.posture / p.maxPosture), 8);
    ctx.fillStyle = '#e8d8a0'; ctx.font = '10px sans-serif';
    ctx.fillText('СТОЙКА', x + 6, y + 27);
    // эмблемы духа
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x - 4, y + 38, 324, 18);
    for (let i = 0; i < p.maxEmblems; i++) {
      ctx.fillStyle = i < p.emblems ? '#e8e8e8' : 'rgba(200,200,200,0.2)';
      ctx.beginPath(); ctx.arc(x + 12 + i * 16, y + 47, 5, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#b8c8d8'; ctx.font = '10px sans-serif';
    ctx.fillText('ЭМБЛЕМЫ ДУХА', x + 12 + p.maxEmblems * 16 + 6, y + 51);
    // тыква
    for (let i = 0; i < p.gourdMax; i++) {
      ctx.fillStyle = i < p.gourd ? '#e08a3a' : 'rgba(224,138,58,0.2)';
      ctx.beginPath(); ctx.ellipse(x + 12 + i * 18, y + 72, 7, 9, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#e0b080'; ctx.font = '10px sans-serif';
    ctx.fillText('ТЫКВА [F]', x + 12 + p.gourdMax * 18 + 6, y + 76);
    // ячейки
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x - 4, y + 86, 200, 20);
    ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(x + 10, y + 96, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(G.save.cells + ' ячеек', x + 22, y + 101);
    // оружие / инструмент
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x - 4, y + 110, 300, 34);
    ctx.fillStyle = '#d8d2c4'; ctx.font = '12px sans-serif';
    ctx.fillText('⚔ ' + p.katana.name, x + 8, y + 124);
    ctx.fillText('✋ ' + p.tool.name + '  [U — использовать, Q — сменить]', x + 8, y + 139);

    // полоса босса
    if (G.boss && !G.boss.dead) {
      const b = G.boss, bw = 700, bx = (this.W - bw) / 2, by = this.H - 46;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(bx - 6, by - 26, bw + 12, 52);
      ctx.fillStyle = '#e8d8c0'; ctx.font = 'bold 16px serif'; ctx.textAlign = 'center';
      ctx.fillText(b.def.name + ' — ' + b.def.title, this.W / 2, by - 8);
      ctx.fillStyle = '#3a0e0a'; ctx.fillRect(bx, by, bw, 12);
      ctx.fillStyle = '#c03a30'; ctx.fillRect(bx, by, bw * Math.max(0, b.hp / b.maxHp), 12);
      // сегменты полос
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      for (let i = 1; i < b.barsLeft; i++) ctx.fillRect(bx + bw * i / b.barsLeft - 1, by, 2, 12);
      // стойка босса
      ctx.fillStyle = '#4a3a10'; ctx.fillRect(bx, by + 15, bw, 5);
      ctx.fillStyle = '#e0b83a'; ctx.fillRect(bx, by + 15, bw * Math.min(1, b.posture / b.maxPosture), 5);
    }

    // подсказка взаимодействия
    const inter = G.interact;
    if (inter && G.state === 'play') {
      ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
      const tw = ctx.measureText('[E] ' + inter.label).width + 60;
      ctx.fillStyle = 'rgba(20,16,10,0.88)';
      ctx.fillRect(this.W/2 - tw/2, this.H - 160, tw, 48);
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2;
      ctx.strokeRect(this.W/2 - tw/2, this.H - 160, tw, 48);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText('[E] ' + inter.label, this.W/2, this.H - 126);
    }

    // тосты
    ctx.textAlign = 'center';
    G.toasts.forEach((t, i) => {
      ctx.globalAlpha = Math.min(1, t.life);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      const w = ctx.measureText(t.text).width + 40;
      ctx.fillRect(this.W/2 - w/2, 90 + i * 34, w, 26);
      ctx.fillStyle = '#e8d8a0'; ctx.font = '14px sans-serif';
      ctx.fillText(t.text, this.W/2, 108 + i * 34);
    });
    ctx.globalAlpha = 1;

    // название локации
    if (G.locBanner && G.locBanner.t > 0) {
      const a = Math.min(1, G.locBanner.t);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#e8d8c0'; ctx.font = 'bold 34px serif'; ctx.textAlign = 'center';
      ctx.fillText(G.locBanner.name, this.W/2, 200);
      ctx.font = '16px serif'; ctx.fillStyle = '#b8a888';
      ctx.fillText(G.locBanner.sub, this.W/2, 228);
      ctx.globalAlpha = 1;
    }
  },
};
