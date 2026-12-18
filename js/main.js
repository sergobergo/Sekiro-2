'use strict';
/* ============================================================
   SEKIRO 2 — главный цикл и состояния игры
   ============================================================ */
const G = {
  state: 'title',       // title | help | play | shop | map | dialog | pause | dead | ending | cutscene
  save: loadSave(),
  player: null, enemies: [], projectiles: [], particles: [], texts: [], drops: [],
  boss: null, blacksmith: null, portal: null, door: null,
  dialog: null, toasts: [], interact: null,
  time: 0, hitstop: 0, slowmo: 1, slowmoT: 0,
  locBanner: null, shopTab: 'upg', pendingLoot: null,
  cutscene: null, demonTriggered: false, locId: null,

  toast(text) { this.toasts.push({ text, life: 3.2 }); },

  // ---------- старт ----------
  newGame(fresh) {
    if (fresh) { this.save = defaultSave(); this.save.started = true; storeSave(this.save); }
    else this.save.started = true;
    this.demonTriggered = false;
    this.toHub();
    if (fresh) this.startDialog(Story.intro, null);
    SFX.init(); SFX.startMusic('calm');
  },

  toHub() {
    World.generateHub();
    const L = World.level;
    this.enemies = []; this.projectiles = []; this.drops = [];
    this.boss = null; this.portal = null;
    this.blacksmith = { x: 14 * TILE, y: L.groundY, scale: 1, transformed: false };
    this.door = { x: 40 * TILE, y: L.groundY };
    this.player = new Player(L.startX, L.startY);
    this.player.healFull();
    this.player.respawn = { x: L.startX, y: L.startY };
    World.cam.x = 0; World.cam.y = 0;
    this.state = 'play';
    this.locId = 'hub';
    SFX.startMusic('calm');
    // финал: все боссы повержены — кузнец становится демоном
    if (this.save.bossesDefeated.length >= 6 && !this.save.finalDone && !this.demonTriggered) {
      this.demonTriggered = true;
      setTimeout(() => { if (this.state === 'play') Story.startDemonCutscene(); }, 1200);
    }
  },

  availableLocations() {
    const done = this.save.bossesDefeated;
    const has = id => done.includes(id);
    if (!has('outskirts')) return [locById('outskirts')];
    if (!has('valley')) return [locById('valley')];
    const mid = ['fortress', 'depths'].filter(id => !has(id)).map(locById);
    if (mid.length) return mid;
    if (!has('fountain')) return [locById('fountain')];
    if (!has('castle')) return [locById('castle')];
    return [];
  },

  startLevel(locId) {
    const seed = (Math.random() * 1e9) | 0;
    World.generate(locId, seed);
    const L = World.level;
    this.locId = locId;
    this.enemies = []; this.projectiles = []; this.drops = [];
    this.boss = null; this.portal = null; this.blacksmith = null; this.door = null;
    for (const s of L.spawns) {
      const e = new Enemy(s.type, s.x, s.y);
      // масштабирование по сложности локации
      const mul = 1 + (locById(locId).diff - 1) * 0.18;
      e.maxHp = Math.round(e.maxHp * mul); e.hp = e.maxHp;
      e.def = Object.assign({}, e.def, { dmg: Math.round(e.def.dmg * (1 + (locById(locId).diff - 1) * 0.12)) });
      this.enemies.push(e);
    }
    this.player = new Player(L.startX, L.startY);
    this.player.healFull();
    this.player.respawn = { x: L.startX, y: L.startY };
    World.cam.x = 0; World.cam.y = 0;
    this.state = 'play';
    const loc = locById(locId);
    this.locBanner = { name: loc.name, sub: loc.sub, t: 3 };
    SFX.startMusic('calm');
  },

  // ---------- диалоги ----------
  startDialog(lines, cb) {
    this.dialog = { lines, idx: 0, shown: '', cb: cb || null, prevState: this.state };
    this.state = 'dialog';
  },
  updateDialog(dt) {
    const d = this.dialog;
    const full = d.lines[d.idx].text;
    if (d.shown.length < full.length) {
      d.shown = full.slice(0, d.shown.length + dt * 60);
    }
    if (Input.useP() || Input.mouse.clicked) {
      if (d.shown.length < full.length) d.shown = full;
      else {
        d.idx++; d.shown = '';
        SFX.uiMove();
        if (d.idx >= d.lines.length) {
          const cb = d.cb;
          this.dialog = null;
          this.state = 'play';
          if (cb) cb();
        }
      }
    }
  },

  // ---------- боссы ----------
  triggerBoss() {
    const L = World.level;
    const loc = locById(this.locId);
    const bossId = loc.boss;
    const cx = (L.arenaStart + 10) * TILE;
    const boss = new Enemy(null, cx, L.groundY, bossId);
    boss.alert = true;
    this.enemies.push(boss);
    this.boss = boss;
    // закрыть ворота
    L.gate.closed = true;
    for (let ay = 0; ay < L.H; ay++) L.grid[ay][L.arenaStart] = 1;
    SFX.roar(); World.addShake(14);
    SFX.startMusic('boss');
    this.locBanner = { name: boss.def.name, sub: boss.def.title, t: 3.5 };
    this.startDialog([{ speaker: boss.def.name, text: boss.def.intro }], null);
  },

  onBossAlert(boss) {
    this.locBanner = { name: boss.def.name, sub: boss.def.title, t: 3 };
    SFX.startMusic('boss');
  },

  onBossKilled(boss) {
    if (boss.bossId === 'demon') { Story.onDemonDefeated(boss); return; }
    this.boss = null;
    const L = World.level;
    // открыть ворота, портал
    if (L.gate) {
      L.gate.closed = false;
      for (let ay = 0; ay < L.H; ay++) L.grid[ay][L.arenaStart] = 0;
    }
    this.portal = { x: (L.arenaStart + 10) * TILE, y: L.groundY };
    SFX.victory(); SFX.startMusic('calm');
    // награда
    const [lo, hi] = boss.def.cells;
    this.save.cells += Math.round((lo + hi) / 2);
    if (!this.save.bossesDefeated.includes(this.locId)) this.save.bossesDefeated.push(this.locId);
    storeSave(this.save);
    this.toast('Босс повержен! +' + Math.round((lo + hi) / 2) + ' ячеек');
    const lines = Story.afterBoss[this.locId];
    if (lines) this.startDialog(lines, null);
  },

  // ---------- обновление ----------
  update(dt) {
    this.time += dt;
    // тосты
    for (const t of this.toasts) t.life -= dt;
    this.toasts = this.toasts.filter(t => t.life > 0);
    if (this.locBanner && this.locBanner.t > 0) this.locBanner.t -= dt;

    switch (this.state) {
      case 'play': this.updatePlay(dt); break;
      case 'dialog': this.updateDialog(dt); break;
      case 'pause': case 'shop': case 'map':
        if (Input.pauseP()) { this.state = 'play'; SFX.uiMove(); }
        break;
      case 'cutscene':
        if (this.cutscene.kind === 'transform') Story.updateDemonCutscene(dt);
        else Story.updateDemonDefeated(dt);
        break;
      case 'dead':
        if (Input.useP() || Input.mouse.clicked) { /* ждём кнопку */ }
        break;
    }
    if (this.state === 'play') {
      this.save.playTime += dt;
      this.saveTimer = (this.saveTimer || 0) + dt;
      if (this.saveTimer > 5) { this.saveTimer = 0; storeSave(this.save); }
    }
  },

  updatePlay(dt) {
    const p = this.player, L = World.level;
    if (!p) return;

    // пауза
    if (Input.pauseP()) { this.state = 'pause'; return; }

    // смена инструмента
    if (Input.swapToolP()) {
      const owned = this.save.tools;
      const i = owned.indexOf(this.save.tool);
      this.save.tool = owned[(i + 1) % owned.length];
      storeSave(this.save);
      this.toast('Инструмент: ' + toolById(this.save.tool).name);
      SFX.uiMove();
    }

    p.update(dt);
    for (const e of this.enemies) e.update(dt);
    this.enemies = this.enemies.filter(e => !e.dead);
    updateProjectiles(dt);
    updateParticles(dt);

    // триггер босса
    if (L.gate && !L.gate.triggered && p.x > L.arenaX + TILE) {
      L.gate.triggered = true;
      this.triggerBoss();
    }

    // взаимодействия
    this.interact = nearestInteractable();
    if (this.interact && Input.useP()) this.doInteract(this.interact);

    World.updateCamera(p, dt);

    // смерть игрока
    if (p.dead && p.deadT > 1.4) this.state = 'dead';
  },

  doInteract(inter) {
    switch (inter.kind) {
      case 'chest': openChest(inter.obj); break;
      case 'idol': restAtIdol(inter.obj); break;
      case 'smith': this.state = 'shop'; SFX.uiOk(); break;
      case 'portal': this.toHub(); break;
      case 'door': this.state = 'map'; SFX.uiOk(); break;
    }
  },

  // ---------- рендер ----------
  render() {
    const ctx = Render.ctx;
    ctx.clearRect(0, 0, 1280, 720);
    switch (this.state) {
      case 'title': UI.drawTitle(); break;
      case 'help': UI.drawHelp(); break;
      case 'play': case 'dialog': case 'pause': case 'shop': case 'map': case 'dead': case 'cutscene':
        Render.draw();
        if (this.state === 'dialog') UI.drawDialog();
        if (this.state === 'pause') UI.drawPause();
        if (this.state === 'shop') UI.drawShop();
        if (this.state === 'map') UI.drawMap();
        if (this.state === 'dead') UI.drawDead();
        if (this.state === 'cutscene') this.drawCutscene();
        break;
      case 'ending': UI.drawEnding(); break;
    }
  },

  drawCutscene() {
    const ctx = Render.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, 0, 1280, 720);
    if (this.cutscene.phase === 0 && this.blacksmith) {
      ctx.fillStyle = '#e8d8c0'; ctx.font = 'bold 22px serif'; ctx.textAlign = 'center';
      ctx.fillText('Что-то не так с Генсаем...', 640, 200);
    }
  },
};

// ---------- главный цикл ----------
(function main() {
  const canvas = document.getElementById('game');
  Render.init(canvas);
  Input.init(canvas);
  let last = performance.now();
  function frame(now) {
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // хит-стоп и замедление
    if (G.hitstop > 0) { G.hitstop -= dt; dt *= 0.05; }
    if (G.slowmoT > 0) { G.slowmoT -= dt; dt *= G.slowmo; if (G.slowmoT <= 0) G.slowmo = 1; }
    G.update(dt);
    G.render();
    Input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
