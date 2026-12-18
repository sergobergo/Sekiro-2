'use strict';
/* ============================================================
   SEKIRO 2 — мир: генерация уровней, физика, камера
   ============================================================ */
const TILE = 40;

const World = {
  level: null, // {w,h,grid,decor,spawns,...}
  cam: { x: 0, y: 0, shake: 0, sx: 0, sy: 0 },

  // ---------- генерация уровня ----------
  generate(locId, seed) {
    const loc = locById(locId);
    const rng = RNG(seed);
    const W = loc.len + rng.int(-8, 16);
    const H = 24;
    const grid = [];
    for (let y = 0; y < H; y++) { grid.push(new Array(W).fill(0)); }
    const decor = [], spawns = [], chests = [], hazards = [];
    const arenaStart = W - 26; // арена босса в конце
    const baseY = H - 4;       // базовая высота земли

    // сегменты земли: идём слева направо, высота гуляет
    let x = 0, gy = baseY, justGap = false;
    const segments = [];
    while (x < arenaStart - 4) {
      const len = rng.int(9, 17);
      const endX = Math.min(arenaStart - 2, x + len);
      // иногда — пропасть (не две подряд, иначе непроходимый провал)
      const gap = (x > 12 && !justGap && rng.chance(0.22)) ? rng.int(2, 4) : 0;
      if (gap > 0) {
        for (let gx = x; gx < x + gap; gx++) hazards.push({ x: gx * TILE, y: (H - 1) * TILE, w: TILE, h: TILE, type: 'pit' });
        x += gap;
        gy = Math.max(H - 8, Math.min(H - 3, gy + rng.int(-1, 1)));
        justGap = true;
        continue;
      }
      segments.push({ x0: x, x1: endX, gy });
      for (let sx = x; sx < endX; sx++) {
        for (let sy = gy; sy < H; sy++) grid[sy][sx] = 1;
        // шипы на земле
        if (rng.chance(0.10) && sx > x + 2 && sx < endX - 3) {
          const sw = rng.int(2, 3);
          for (let k = 0; k < sw && sx + k < endX; k++) { grid[gy][sx + k] = 3; hazards.push({ x: (sx + k) * TILE, y: gy * TILE, w: TILE, h: TILE, type: 'spikes' }); }
          sx += sw - 1;
        }
      }
      // парящие платформы (односторонние)
      const nPlat = rng.int(1, 3);
      for (let p = 0; p < nPlat; p++) {
        const pw = rng.int(3, 6);
        const px = x + rng.int(1, Math.max(2, len - pw - 1));
        const py = gy - rng.int(3, 6);
        if (py > 2) for (let k = 0; k < pw; k++) grid[py][px + k] = 2;
      }
      // декор
      const nDec = rng.int(1, 3);
      for (let d = 0; d < nDec; d++) {
        decor.push({ type: rng.pick(['tree','lantern','rock','bamboo','grass','torii']), x: (x + rng.int(0, len - 1)) * TILE + 20, y: gy * TILE, s: rng.range(0.8, 1.3) });
      }
      // враги на сегменте (не на шипах)
      const nE = rng.int(1, 2 + Math.min(2, loc.diff));
      for (let e = 0; e < nE; e++) {
        const pool = this.enemyPool(locId);
        for (let tries = 0; tries < 20; tries++) {
          const sx2 = x + rng.int(1, len - 2);
          if (grid[gy][sx2] !== 1) continue;
          spawns.push({ type: rng.pick(pool), x: sx2 * TILE + 20, y: gy * TILE });
          break;
        }
      }
      x = endX;
      gy = Math.max(H - 8, Math.min(H - 3, gy + rng.int(-2, 2)));
      justGap = false;
    }

    // --- арена босса: ровная площадка; вход слева ОТКРЫТ ---
    for (let ax = arenaStart - 4; ax < W; ax++) {
      for (let ay = baseY; ay < H; ay++) grid[ay][ax] = 1;
    }
    for (let ay = 0; ay < H; ay++) { grid[ay][W - 1] = 1; grid[ay][0] = 1; }
    // ворота арены: закрываются при входе босса, открываются после победы
    const gate = { x: arenaStart * TILE, y: (baseY - 4) * TILE, w: TILE, h: 4 * TILE, closed: false, triggered: false };

    // безопасный поиск поверхности: твёрдый тайл (НЕ шипы) с воздухом над ним
    const surfaceAt = tx => {
      if (tx < 1 || tx >= W - 1) return -1;
      for (let sy = 2; sy < H; sy++) {
        const t = grid[sy][tx];
        if (t === 1 && grid[sy - 1][tx] === 0 && grid[sy - 2][tx] === 0) return sy;
      }
      return -1;
    };

    // --- идолы (контрольные точки) ---
    const idols = [];
    [0.38, 0.72].forEach(f => {
      for (let tries = 0; tries < 40; tries++) {
        const ix = Math.floor(W * f) + rng.int(-6, 6);
        const iy = surfaceAt(ix);
        if (iy > 0) { idols.push({ x: ix * TILE + 20, y: iy * TILE, lit: false }); break; }
      }
    });

    // --- сундуки (только на твёрдой опоре) ---
    const chestSpots = [];
    for (let i = 0; i < 3; i++) {
      for (let tries = 0; tries < 40; tries++) {
        const cx = rng.int(10, arenaStart - 8);
        const cy = surfaceAt(cx);
        if (cy > 0) { chestSpots.push({ x: cx * TILE + 20, y: cy * TILE, opened: false, loot: this.rollLoot(locId, rng) }); break; }
      }
    }

    // --- ячейки-души разбросаны по уровню ---
    const cells = [];
    for (let i = 0; i < 14; i++) {
      for (let tries = 0; tries < 20; tries++) {
        const cx = rng.int(4, arenaStart - 4);
        const cy = surfaceAt(cx);
        if (cy > 0) { cells.push({ x: cx * TILE + 20, y: cy * TILE - 30, amt: rng.int(2, 5), taken: false, bob: rng.range(0, 6) }); break; }
      }
    }

    this.level = {
      locId, W, H, grid, decor, spawns, chests: chestSpots, idols, cells, hazards,
      gate, arenaStart, arenaX: arenaStart * TILE, groundY: baseY * TILE,
      startX: 3 * TILE, startY: baseY * TILE,
      seed, palette: loc.palette, rngState: rng.next(),
    };
    return this.level;
  },

  enemyPool(locId) {
    switch (locId) {
      case 'outskirts': return ['soldier','soldier','shadow'];
      case 'valley':    return ['monkey','monkey','soldier','gunner'];
      case 'fortress':  return ['gunner','gunner','snakeeye','soldier','nightjar'];
      case 'depths':    return ['mist','mist','headless','shadow'];
      case 'fountain':  return ['noble','okami','mist','noble'];
      case 'castle':    return ['nightjar','okami','snakeeye','headless'];
      default: return ['soldier'];
    }
  },

  rollLoot(locId, rng) {
    const r = rng.next();
    const diff = locById(locId).diff;
    if (r < 0.30) return { kind: 'cells', amt: rng.int(40, 70) * diff };
    if (r < 0.55) return { kind: 'emblems', amt: 5 };
    if (r < 0.75) return { kind: 'gourd', amt: 1 };
    // оружие или инструмент (если ещё нет)
    const save = G.save;
    const missingK = KATANAS.filter(k => !save.katanas.includes(k.id) && k.id !== 'kusabimaru');
    const missingT = TOOLS.filter(t => !save.tools.includes(t.id));
    if (missingK.length && rng.chance(0.5)) return { kind: 'katana', id: rng.pick(missingK).id };
    if (missingT.length) return { kind: 'tool', id: rng.pick(missingT).id };
    return { kind: 'cells', amt: rng.int(60, 100) * diff };
  },

  // ---------- хаб кузнеца ----------
  generateHub() {
    const W = 46, H = 24, baseY = H - 4;
    const grid = [];
    for (let y = 0; y < H; y++) grid.push(new Array(W).fill(0));
    for (let x = 0; x < W; x++) for (let y = baseY; y < H; y++) grid[y][x] = 1;
    for (let y = 0; y < H; y++) { grid[y][0] = 1; grid[y][W - 1] = 1; }
    // платформа над кузницей
    for (let x = 8; x < 16; x++) grid[baseY - 5][x] = 2;
    for (let x = 30; x < 38; x++) grid[baseY - 5][x] = 2;
    const decor = [
      { type:'torii', x: 4 * TILE, y: baseY * TILE, s: 1.2 },
      { type:'lantern', x: 12 * TILE, y: baseY * TILE, s: 1 },
      { type:'tree', x: 20 * TILE, y: baseY * TILE, s: 1.1 },
      { type:'lantern', x: 26 * TILE, y: baseY * TILE, s: 1 },
      { type:'bamboo', x: 34 * TILE, y: baseY * TILE, s: 1 },
      { type:'rock', x: 40 * TILE, y: baseY * TILE, s: 1 },
    ];
    this.level = {
      locId: 'hub', W, H, grid, decor, spawns: [], chests: [], cells: [], hazards: [],
      idols: [{ x: 6 * TILE, y: baseY * TILE, lit: true }],
      gate: null, arenaStart: W, arenaX: W * TILE, groundY: baseY * TILE,
      startX: 4 * TILE, startY: baseY * TILE, seed: 1,
      palette: { sky1:'#2e2a3a', sky2:'#0c0a12', far:'#221e30', mid:'#1a1626', ground:'#2c2632', groundTop:'#4d4356', accent:'#e0a050', fog:'rgba(220,180,120,0.08)' },
      rngState: 1,
    };
    return this.level;
  },

  // ---------- физика ----------
  tileAt(tx, ty) {
    const L = this.level;
    if (!L) return 0;
    if (ty >= L.H) return 0; // под картой пусто — падение в пропасть
    if (tx < 0 || ty < 0 || tx >= L.W) return 1;
    return L.grid[ty][tx];
  },
  rectHitsSolid(e, oneWayOk) {
    const x0 = Math.floor(e.x / TILE), x1 = Math.floor((e.x + e.w - 1) / TILE);
    const y0 = Math.floor(e.y / TILE), y1 = Math.floor((e.y + e.h - 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const t = this.tileAt(tx, ty);
      if (t === 1 || t === 3) return true; // шипы тоже твёрдые
      if (t === 2 && oneWayOk) return true;
    }
    return false;
  },
  move(e, dt) {
    const prevBottom = e.y + e.h;
    // --- X ---
    e.x += e.vx * dt;
    if (this.rectHitsSolid(e, false)) {
      if (e.vx > 0) e.x = Math.floor((e.x + e.w) / TILE) * TILE - e.w - 0.01;
      else if (e.vx < 0) e.x = Math.floor(e.x / TILE) * TILE + TILE + 0.01;
      e.vx = 0; e.hitWall = true;
    } else e.hitWall = false;
    // --- Y ---
    e.y += e.vy * dt;
    e.onGround = false;
    const x0 = Math.floor(e.x / TILE), x1 = Math.floor((e.x + e.w - 1) / TILE);
    const y0 = Math.floor(e.y / TILE), y1 = Math.floor((e.y + e.h) / TILE); // включая нижний край — без мерцания onGround
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const t = this.tileAt(tx, ty);
      if (t === 1 || t === 3) { // шипы тоже твёрдые
        if (e.vy > 0) { e.y = ty * TILE - e.h; e.vy = 0; e.onGround = true; }
        else if (e.vy < 0) { e.y = (ty + 1) * TILE; e.vy = 0; }
      } else if (t === 2 && e.vy >= 0 && prevBottom <= ty * TILE + 1) {
        e.y = ty * TILE - e.h; e.vy = 0; e.onGround = true;
      }
    }
    // шипы: проверяем тайл под ногами
    e.onSpikes = false;
    if (e.onGround) {
      const bx = Math.floor((e.x + e.w / 2) / TILE);
      const by = Math.floor((e.y + e.h + 4) / TILE);
      if (this.tileAt(bx, by) === 3) e.onSpikes = true;
    }
  },

  // ---------- камера ----------
  updateCamera(target, dt) {
    const L = this.level, c = this.cam;
    const vw = 1280, vh = 720;
    const tx = target.x + target.w / 2 - vw / 2 + target.facing * 60;
    const ty = target.y + target.h / 2 - vh / 2 - 40;
    c.x += (tx - c.x) * Math.min(1, dt * 6);
    c.y += (ty - c.y) * Math.min(1, dt * 4);
    c.x = Math.max(0, Math.min(L.W * TILE - vw, c.x));
    c.y = Math.max(0, Math.min(L.H * TILE - vh, c.y));
    if (c.shake > 0) {
      c.sx = (Math.random() - 0.5) * c.shake;
      c.sy = (Math.random() - 0.5) * c.shake;
      c.shake *= Math.pow(0.001, dt); // быстрое затухание
      if (c.shake < 0.3) { c.shake = 0; c.sx = 0; c.sy = 0; }
    }
  },
  addShake(v) { this.cam.shake = Math.max(this.cam.shake, v); },
  screenToWorld(sx, sy) { return { x: sx + this.cam.x - this.cam.sx, y: sy + this.cam.y - this.cam.sy }; },
};
