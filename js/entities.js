'use strict';
/* ============================================================
   SEKIRO 2 — сущности: игрок, враги, боссы, снаряды, частицы
   Боевка: здоровье + стойка, парирование, опасные (kanji) атаки
   ============================================================ */

function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
function meleeBox(e, range, h) {
  const x = e.facing > 0 ? e.x + e.w - 4 : e.x - range + 4;
  return { x, y: e.y + e.h / 2 - h / 2, w: range, h };
}
function dist(a, b) {
  const ax = a.x + (a.w ? a.w / 2 : 0), ay = a.y + (a.h ? a.h / 2 : 0);
  const bx = b.x + (b.w ? b.w / 2 : 0), by = b.y + (b.h ? b.h / 2 : 0);
  return Math.hypot(ax - bx, ay - by);
}

// ---------- частицы и тексты ----------
function spawnParticles(x, y, n, color, spd, life, size, grav) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = spd * (0.3 + Math.random() * 0.7);
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - spd * 0.3,
      life: life * (0.5 + Math.random() * 0.5), maxLife: life, color, size: size * (0.5 + Math.random()), grav: grav || 0 });
  }
}
function sparks(x, y, n) { spawnParticles(x, y, n || 10, '#ffd76a', 320, 0.35, 3, 500); spawnParticles(x, y, 4, '#ffffff', 200, 0.2, 2, 300); }
function blood(x, y, n) { spawnParticles(x, y, n || 8, '#b03030', 240, 0.5, 4, 700); }
function fireP(x, y, n) { spawnParticles(x, y, n || 6, '#ff8a3a', 120, 0.6, 6, -200); }
function mistP(x, y, n) { spawnParticles(x, y, n || 8, 'rgba(180,200,230,0.5)', 60, 0.8, 10, -40); }
function floatText(x, y, text, color) { G.texts.push({ x, y, text, color: color || '#fff', life: 1.1 }); }
function hitstop(t) { G.hitstop = Math.max(G.hitstop, t); }

// ============================================================
//  ИГРОК
// ============================================================
class Player {
  constructor(x, y) {
    const st = playerStats(G.save);
    this.w = 26; this.h = 50;
    this.x = x; this.y = y - this.h;
    this.vx = 0; this.vy = 0; this.facing = 1;
    this.maxHp = st.maxHp; this.hp = st.maxHp;
    this.maxPosture = st.maxPosture; this.posture = 0;
    this.emblems = st.maxEmblems; this.maxEmblems = st.maxEmblems;
    this.gourd = st.gourdMax; this.gourdMax = st.gourdMax;
    this.state = 'idle'; this.stateT = 0;
    this.combo = 0; this.attackT = 0; this.swingId = 0;
    this.blocking = false; this.blockAge = 99; this.parryFlow = 0;
    this.iframes = 0; this.invuln = 0;
    this.jumps = 0; this.coyote = 0; this.jumpBuf = 0;
    this.crouch = false; this.drinkT = 0; this.toolCd = 0;
    this.postureDelay = 0; this.dead = false; this.deadT = 0;
    this.respawn = { x, y: y - this.h };
    this.animT = 0; this.stepT = 0; this.inCombat = 0;
    this.stealthKill = null;
  }
  get katana() { return katanaById(G.save.katana); }
  get tool() { return toolById(G.save.tool); }
  get stats() { return playerStats(G.save); }
  center() { return { x: this.x + this.w / 2, y: this.y + this.h / 2 }; }

  update(dt) {
    const st = this.stats;
    this.animT += dt;
    this.stateT += dt;
    if (this.iframes > 0) this.iframes -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.parryFlow > 0) this.parryFlow -= dt;
    if (this.toolCd > 0) this.toolCd -= dt;
    if (this.postureDelay > 0) this.postureDelay -= dt;
    if (this.inCombat > 0) this.inCombat -= dt;

    // регенерация стойки
    if (this.postureDelay <= 0 && this.posture > 0 && this.state !== 'broken') {
      const rate = (this.onGround && Math.abs(this.vx) < 10) ? 16 : 8;
      this.posture = Math.max(0, this.posture - rate * dt);
    }
    // регенерация HP вне боя
    if (st.regen > 0 && this.inCombat <= 0 && this.hp > 0 && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + st.regen * dt);
    }
    if (this.dead) { this.deadT += dt; return; }

    const speed = 265 * st.speedMul * (this.crouch ? 0.45 : 1);
    const busy = ['attack','dodge','drink','tool','hurt','broken','deathblow'].includes(this.state);

    // --- движение ---
    let move = 0;
    if (!busy) {
      if (Input.left()) move -= 1;
      if (Input.right()) move += 1;
    }
    if (move !== 0) {
      this.facing = move;
      this.vx = move * speed;
      if (this.onGround) { this.stepT += dt; if (this.stepT > 0.28) { this.stepT = 0; spawnParticles(this.x + this.w/2, this.y + this.h, 2, 'rgba(200,190,160,0.35)', 40, 0.4, 3, 0); } }
    } else if (this.onGround && !busy) this.vx = 0; // мгновенная остановка — без скольжения
    if (this.state === 'attack') this.vx *= Math.pow(0.001, dt);

    // --- прыжки ---
    if (this.onGround) { this.jumps = 0; this.coyote = 0.1; } else if (this.coyote > 0) this.coyote -= dt;
    if (Input.jumpP()) this.jumpBuf = 0.12; else if (this.jumpBuf > 0) this.jumpBuf -= dt;
    if (this.jumpBuf > 0 && !busy && (this.onGround || this.coyote > 0 || this.jumps < 2)) {
      this.vy = -780; this.jumps++; this.jumpBuf = 0; this.coyote = 0;
      SFX.jump();
      spawnParticles(this.x + this.w/2, this.y + this.h, 5, 'rgba(200,190,160,0.4)', 60, 0.35, 3, 0);
    }
    // переменная высота прыжка
    if (!Input.jumpH() && this.vy < -300) this.vy = -300;

    // --- гравитация ---
    this.vy = Math.min(1500, this.vy + 2400 * dt);

    // --- блок / парирование (в том числе в воздухе) ---
    const blockPressed = Input.blockP();
    const wantBlock = (Input.blockH() || blockPressed) && !busy;
    // свежее нажатие всегда сбрасывает окно парирования — быстрые тапы не теряются
    if (wantBlock && (!this.blocking || blockPressed)) { this.blocking = true; this.blockAge = 0; }
    if (!wantBlock) this.blocking = false;
    if (this.blocking) this.blockAge += dt;

    // --- присед / скрытность ---
    this.crouch = Input.crouchH() && this.onGround && !busy;

    // --- рывок ---
    if (Input.dodgeP() && !busy && this.state !== 'dodge') {
      this.state = 'dodge'; this.stateT = 0;
      this.iframes = st.dodgeIframes;
      this.vx = this.facing * 620; this.vy = Math.min(this.vy, 0);
      SFX.dodge(); mistP(this.x + this.w/2, this.y + this.h/2, 5);
    }

    // --- атака / смертельный удар ---
    if (Input.atkP() && !busy) {
      const victim = this.findDeathblowTarget();
      if (victim) this.doDeathblow(victim);
      else this.startAttack();
    }

    // --- инструмент протеза ---
    if (Input.toolP() && !busy && this.toolCd <= 0) this.useTool();

    // --- тыква ---
    if (Input.healP() && !busy && this.gourd > 0 && this.hp < this.maxHp) {
      this.state = 'drink'; this.stateT = 0; this.drinkT = 0.9;
      this.gourd--; SFX.drink();
    }

    // --- состояния с таймерами ---
    if (this.state === 'attack') {
      this.attackT += dt;
      const dur = 0.40 / this.katana.speed;
      const k = this.katana;
      // активные кадры
      if (this.attackT > dur * 0.3 && this.attackT < dur * 0.8) {
        const box = meleeBox(this, k.range, 56);
        for (const e of G.enemies) {
          if (e.dead || e.lastSwing === this.swingId) continue;
          if (overlap(box, e)) { e.lastSwing = this.swingId; this.hitEnemy(e, k.dmg + st.atkBonus, k.posture, false); }
        }
      }
      if (this.attackT >= dur) {
        if (Input.atkP() && this.combo < 3) { this.combo++; this.startAttack(true); }
        else { this.state = 'idle'; this.combo = 0; }
      }
    }
    if (this.state === 'dodge' && this.stateT > 0.26) { this.state = 'idle'; this.vx *= 0.3; }
    if (this.state === 'drink') {
      this.drinkT -= dt;
      if (this.stateT > 0.35 && this.stateT < 0.4) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.55);
      if (this.drinkT <= 0) this.state = 'idle';
    }
    if (this.state === 'hurt' && this.stateT > 0.28) this.state = 'idle';
    if (this.state === 'broken' && this.stateT > 1.4) { this.state = 'idle'; this.posture = this.maxPosture * 0.5; }
    if (this.state === 'deathblow' && this.stateT > 0.5) this.state = 'idle';
    if (this.state === 'tool' && this.stateT > 0.3) this.state = 'idle';

    // шипы
    if (this.onSpikes && this.invuln <= 0) {
      this.takeHit(null, 6, 8, null, 0);
    }

    World.move(this, dt);
    if (this.y > World.level.H * TILE + 120 && !this.dead) this.die();

    // подбор ячеек
    const magnetR = 90 * st.magnetMul;
    for (const c of World.level.cells) {
      if (c.taken) continue;
      const d = dist(this, c);
      if (d < magnetR) { c.x += (this.x + this.w/2 - c.x) * dt * 8; c.y += (this.y + this.h/2 - c.y) * dt * 8; }
      if (d < 30) { c.taken = true; G.save.cells += c.amt; SFX.pickup(); floatText(this.x, this.y - 10, '+' + c.amt, '#ffd76a'); }
    }
    // подбор выброшенных ячеек врагов
    for (const c of G.drops) {
      if (c.taken) continue;
      const d = dist(this, c);
      if (d < magnetR) { c.x += (this.x + this.w/2 - c.x) * dt * 9; c.y += (this.y + this.h/2 - c.y) * dt * 9; }
      if (d < 30) { c.taken = true; G.save.cells += c.amt; SFX.pickup(); floatText(this.x, this.y - 10, '+' + c.amt, '#ffd76a'); }
    }
    G.drops = G.drops.filter(c => !c.taken);
  }

  startAttack(chain) {
    this.state = 'attack'; this.attackT = 0;
    this.swingId++;
    if (!chain) this.combo = 1;
    SFX.swing();
    // небольшой шаг вперёд
    this.vx = this.facing * 120;
  }

  findDeathblowTarget() {
    for (const e of G.enemies) {
      if (e.dead) continue;
      if (e.state === 'broken' && dist(this, e) < 80) return e;
      // скрытный удар в спину
      if ((e.state === 'idle' || e.state === 'patrol') && dist(this, e) < 62) {
        const behind = (e.facing > 0 && this.x + this.w < e.x) || (e.facing < 0 && this.x > e.x + e.w);
        if (behind) return e;
      }
    }
    return null;
  }

  doDeathblow(e) {
    this.state = 'deathblow'; this.stateT = 0;
    this.facing = (e.x > this.x) ? 1 : -1;
    G.slowmo = 0.35; G.slowmoT = 0.5;
    SFX.deathblow();
    World.addShake(10);
    sparks(e.x + e.w/2, e.y + e.h/2, 22);
    blood(e.x + e.w/2, e.y + e.h/2, 16);
    e.onDeathblow();
  }

  hitEnemy(e, dmg, postureDmg, fromTool) {
    const cx = e.x + e.w/2, cy = e.y + e.h/2;
    // щит солдата
    if (!fromTool && e.def && e.def.shield && Math.random() < 0.3 && ((e.facing > 0 && this.x < e.x) || (e.facing < 0 && this.x > e.x))) {
      postureDmg *= 0.4; dmg *= 0.3; SFX.block(); sparks(cx, cy, 6);
    }
    e.hp -= dmg;
    e.posture += postureDmg;
    e.postureDelay = 1.1;
    e.alert = true; e.inCombat = 4;
    blood(cx, cy, 6);
    SFX.hitFlesh();
    hitstop(0.03);
    floatText(cx, e.y - 8, Math.round(dmg), '#fff');
    e.vx += this.facing * 60;
    if (e.hp <= 0) { e.onHpEmpty(); return; }
    if (e.posture >= e.maxPosture) e.breakPosture();
  }

  useTool() {
    const t = this.tool, st = this.stats;
    if (this.emblems < t.cost) { SFX.denied(); floatText(this.x, this.y - 14, 'Нет эмблем духа', '#9ab'); return; }
    this.emblems -= t.cost;
    this.toolCd = t.cd;
    this.state = 'tool'; this.stateT = 0;
    const cx = this.x + this.w/2, cy = this.y + 20;
    switch (t.id) {
      case 'shuriken':
        G.projectiles.push({ x: cx, y: cy, vx: this.facing * 900, vy: 0, dmg: 12 + st.atkBonus, posture: 12, from: 'player', kind: 'shuriken', life: 1.2, spin: 0 });
        SFX.shuriken(); break;
      case 'firecracker': {
        const bx = cx + this.facing * 70;
        spawnParticles(bx, cy, 16, '#ffd76a', 260, 0.4, 4, 300);
        SFX.cracker(); World.addShake(4);
        for (const e of G.enemies) {
          if (e.dead || dist(e, { x: bx, y: cy }) > 130) continue;
          if (e.def && e.def.beast) { e.stun(2.2); floatText(e.x, e.y - 10, 'Оглушён!', '#ffd76a'); }
          else { e.hp -= 4; e.posture += 10; if (e.hp <= 0) e.onHpEmpty(); }
        }
        break; }
      case 'spear': {
        this.swingId++;
        const box = meleeBox(this, 120, 40);
        for (const e of G.enemies) {
          if (e.dead || e.lastSwing === this.swingId) continue;
          if (overlap(box, e)) { e.lastSwing = this.swingId; this.hitEnemy(e, 15 + st.atkBonus, 16, true); }
        }
        SFX.swing(); break; }
      case 'flame': {
        SFX.fire();
        for (let i = 0; i < 26; i++) {
          G.particles.push({ x: cx + this.facing * 20, y: cy + (Math.random()-0.5)*20,
            vx: this.facing * (260 + Math.random()*220), vy: (Math.random()-0.5)*90 - 30,
            life: 0.5 + Math.random()*0.4, maxLife: 0.9, color: Math.random()<0.5 ? '#ff8a3a' : '#ffc93a', size: 5 + Math.random()*5, grav: -150 });
        }
        for (const e of G.enemies) {
          if (e.dead) continue;
          const inFront = (this.facing > 0 && e.x > this.x && e.x < this.x + 190) || (this.facing < 0 && e.x + e.w < this.x + this.w && e.x + e.w > this.x - 190);
          if (inFront && Math.abs((e.y+e.h/2) - cy) < 60) { e.hp -= 10 + st.atkBonus; e.burnT = 3; e.alert = true; if (e.hp <= 0) e.onHpEmpty(); }
        }
        break; }
      case 'raven': {
        mistP(cx, cy, 14);
        this.x -= this.facing * 130;
        this.iframes = Math.max(this.iframes, 0.45);
        mistP(this.x + this.w/2, this.y + this.h/2, 14);
        SFX.dodge(); break; }
      case 'axe': {
        this.swingId++;
        const box = meleeBox(this, 80, 70);
        for (const e of G.enemies) {
          if (e.dead || e.lastSwing === this.swingId) continue;
          if (overlap(box, e)) { e.lastSwing = this.swingId; this.hitEnemy(e, 20 + st.atkBonus, 32, true); }
        }
        SFX.swing(); World.addShake(3); break; }
    }
  }

  takeHit(src, dmg, postureDmg, perilous, kb) {
    if (this.dead || this.iframes > 0 || this.invuln > 0) return false;
    const cx = this.x + this.w/2, cy = this.y + this.h/2;

    // опасная атака «размах» — перепрыгнуть
    if (perilous === 'sweep' && !this.onGround) { floatText(this.x, this.y - 12, 'Уклонение!', '#9fd0ff'); return false; }

    // мультипарирование: после парирования все атаки мобов короткое время парируются сами
    const flowP = this.parryFlow > 0 && !!src && perilous !== 'grab';

    if (!!src && ((this.blocking && this.state !== 'hurt') || flowP)) {
      if (perilous === 'grab') {
        // захват нельзя заблокировать
      } else if (flowP || this.blockAge <= this.stats.parryWindow) {
        // --- ПАРИРОВАНИЕ (ручное или цепное) ---
        const wasFlow = this.parryFlow > 0;
        SFX.parry(); sparks(cx + this.facing * 30, cy, 16);
        hitstop(0.09); World.addShake(3);
        if (wasFlow) floatText(this.x, this.y - 16, 'ПАРИРОВАНИЕ!', '#ffd76a');
        else floatText(this.x, this.y - 30, 'ЦЕПНОЕ ПАРИРОВАНИЕ!', '#7affc9');
        this.parryFlow = this.stats.parryFlowTime;
        if (src && !src.dead) {
          src.posture += postureDmg * 1.6;
          src.postureDelay = 1.1;
          if (src.posture >= src.maxPosture) src.breakPosture();
        }
        this.posture = Math.max(0, this.posture - 4);
        return true;
      } else {
        // --- блок ---
        SFX.block(); sparks(cx + this.facing * 30, cy, 6);
        dmg *= 0.12; postureDmg *= 0.75;
      }
    }

    this.hp -= dmg;
    this.posture += postureDmg;
    this.postureDelay = 1.1;
    this.invuln = 0.4;
    this.inCombat = 4;
    blood(cx, cy, 10);
    SFX.hurt(); hitstop(0.05); World.addShake(5);
    this.vx = (kb || 0) + (src ? (this.x < src.x ? -160 : 160) : 0);
    if (this.hp <= 0) { this.die(); return true; }
    if (this.posture >= this.maxPosture) {
      this.state = 'broken'; this.stateT = 0;
      SFX.breakPosture();
      floatText(this.x, this.y - 16, 'СТОЙКА ПРОРВАНА!', '#ff6a5a');
      this.posture = this.maxPosture;
    } else {
      this.state = 'hurt'; this.stateT = 0;
    }
    return true;
  }

  die() {
    this.dead = true; this.deadT = 0;
    this.hp = 0;
    SFX.die();
    blood(this.x + this.w/2, this.y + this.h/2, 24);
    G.save.deaths++;
    storeSave(G.save);
  }

  healFull() {
    this.hp = this.maxHp; this.posture = 0;
    this.gourd = this.gourdMax; this.emblems = this.maxEmblems;
    this.dead = false; this.state = 'idle';
  }
}

// ============================================================
//  ВРАГ
// ============================================================
class Enemy {
  constructor(type, x, y, bossId) {
    this.type = type;
    this.def = bossId ? bossById(bossId) : ENEMY_TYPES[type];
    this.bossId = bossId || null;
    this.isBoss = !!bossId;
    const d = this.def;
    const sc = d.scale || 1;
    this.w = Math.round(26 * sc); this.h = Math.round(50 * sc);
    this.x = x - this.w/2; this.y = y - this.h;
    this.vx = 0; this.vy = 0; this.facing = -1;
    this.maxHp = d.hp; this.hp = d.hp;
    this.maxPosture = d.posture; this.posture = 0;
    this.state = 'idle'; this.stateT = 0;
    this.homeX = x; this.dir = 1;
    this.alert = false; this.inCombat = 0;
    this.atkDef = null; this.atkT = 0; this.didHit = false;
    this.postureDelay = 0; this.lastSwing = -1;
    this.burnT = 0; this.stunT = 0; this.dead = false;
    this.animT = Math.random() * 10;
    this.barsLeft = d.bars || 1;
    this.barHp = this.maxHp / this.barsLeft;
    this.phase = 1;
    this.summoned = false;
    this.teleCd = 0;
  }
  center() { return { x: this.x + this.w/2, y: this.y + this.h/2 }; }

  stun(t) { this.stunT = Math.max(this.stunT, t); this.state = 'stunned'; this.stateT = 0; }

  breakPosture() {
    if (this.dead) return;
    this.state = 'broken'; this.stateT = 0;
    this.posture = this.maxPosture;
    SFX.breakPosture();
    floatText(this.x, this.y - 14, 'СТОЙКА ПРОРВАНА!', '#ffd76a');
    sparks(this.x + this.w/2, this.y + 20, 12);
  }

  onHpEmpty() {
    if (this.isBoss) {
      // каждая полоса босса заканчивается смертельным ударом
      this.hp = 0;
      this.breakPosture();
    } else {
      this.kill();
    }
  }

  onDeathblow() {
    if (this.isBoss) {
      if (this.barsLeft > 1) {
        this.barsLeft--;
        this.hp = this.barsLeft * this.barHp;
        this.posture = 0;
        this.state = 'staggered'; this.stateT = 0;
        this.phase++;
        SFX.roar(); World.addShake(14);
        floatText(this.x, this.y - 20, 'Смертельный удар!', '#ffd76a');
      } else {
        this.kill();
      }
    } else {
      this.kill();
    }
  }

  kill() {
    if (this.dead) return;
    this.dead = true;
    const c = this.center();
    blood(c.x, c.y, 20);
    // награда за убийство: ячейки сразу, без потерь
    if (!this.isBoss) {
      const [lo, hi] = this.def.cells || [2, 4];
      const diff = (G.locId && locById(G.locId)) ? locById(G.locId).diff : 1;
      const amt = Math.max(1, Math.round((lo + Math.random() * (hi - lo)) * diff));
      G.save.cells += amt;
      storeSave(G.save);
      floatText(c.x, c.y - 24, '+' + amt + ' ◉ ячеек', '#ffd76a');
      spawnParticles(c.x, c.y, 10, '#ffd76a', 180, 0.55, 3, -120);
      SFX.pickup();
    }
    if (this.isBoss) G.onBossKilled && G.onBossKilled(this);
  }

  update(dt) {
    if (this.dead) return;
    const p = G.player;
    this.animT += dt;
    this.stateT += dt;
    if (this.postureDelay > 0) this.postureDelay -= dt;
    if (this.inCombat > 0) this.inCombat -= dt;
    if (this.teleCd > 0) this.teleCd -= dt;

    // горение
    if (this.burnT > 0) {
      this.burnT -= dt;
      this.hp -= 4 * dt;
      if (Math.random() < dt * 8) fireP(this.x + this.w/2, this.y + 10, 1);
      if (this.hp <= 0) { this.onHpEmpty(); return; }
    }
    // оглушение
    if (this.stunT > 0) {
      this.stunT -= dt;
      this.vx *= Math.pow(0.001, dt);
      this.vy = Math.min(1500, this.vy + 2400 * dt);
      World.move(this, dt);
      if (this.stunT <= 0) { this.state = 'combat'; this.stateT = 0; }
      return;
    }
    // регенерация стойки
    if (this.postureDelay <= 0 && this.posture > 0 && this.state !== 'broken') {
      this.posture = Math.max(0, this.posture - 9 * dt);
    }

    const d = dist(this, p);
    const dx = (p.x + p.w/2) - (this.x + this.w/2);

    // --- обнаружение ---
    if (!this.alert && !p.dead) {
      const visRange = p.crouch ? 150 : 330;
      const facingPlayer = (this.facing > 0 && dx > 0) || (this.facing < 0 && dx < 0);
      if (d < visRange && (facingPlayer || d < 70) && Math.abs(p.y - this.y) < 160) {
        this.alert = true; this.inCombat = 4;
        if (this.isBoss) G.onBossAlert && G.onBossAlert(this);
      }
    }

    // --- состояния ---
    switch (this.state) {
      case 'idle': case 'patrol': {
        this.state = 'patrol';
        if (this.alert) { this.state = 'combat'; this.stateT = 0; break; }
        // патруль
        this.vx = this.dir * this.def.speed * 0.35;
        if (Math.abs(this.x - this.homeX) > 120) this.dir *= -1;
        if (Math.random() < dt * 0.3) this.dir *= -1;
        this.facing = this.dir;
        break;
      }
      case 'combat': {
        if (p.dead) { this.alert = false; this.state = 'idle'; break; }
        this.facing = dx > 0 ? 1 : -1;
        const atkRange = this.def.range || 58;
        if (this.def.ranged) {
          // стрелок держит дистанцию
          if (d < 180) this.vx = -this.facing * this.def.speed;
          else if (d > 320) this.vx = this.facing * this.def.speed;
          else this.vx *= Math.pow(0.001, dt);
          if (d < 420 && Math.random() < dt * 0.8) this.startAttack(this.rangedAttack());
        } else if (d > atkRange * 0.9) {
          this.vx = this.facing * this.def.speed;
        } else {
          this.vx *= Math.pow(0.001, dt);
          if (Math.random() < dt * 1.4) this.startAttack(this.meleeAttack());
        }
        // босс-особенности
        if (this.isBoss) this.bossThink(dt, d, dx);
        break;
      }
      case 'windup': {
        this.vx *= Math.pow(0.001, dt);
        this.atkT += dt;
        if (this.atkT >= this.atkDef.windup) { this.state = 'strike'; this.stateT = 0; this.didHit = false; this.execStrike(); }
        break;
      }
      case 'strike': {
        this.stateT += dt;
        if (this.atkDef.lunge) this.vx = this.facing * this.atkDef.lunge;
        if (this.stateT > (this.atkDef.strikeDur || 0.18)) { this.state = 'recover'; this.stateT = 0; }
        break;
      }
      case 'recover': {
        this.vx *= Math.pow(0.001, dt);
        if (this.stateT > (this.atkDef.recover || 0.5)) { this.state = 'combat'; this.stateT = 0; }
        break;
      }
      case 'broken': {
        this.vx *= Math.pow(0.001, dt);
        if (this.stateT > 2.2) { this.state = 'combat'; this.stateT = 0; this.posture = this.maxPosture * 0.4; }
        break;
      }
      case 'staggered': {
        this.vx *= Math.pow(0.001, dt);
        if (this.stateT > 1.4) { this.state = 'combat'; this.stateT = 0; }
        break;
      }
    }

    this.vy = Math.min(1500, this.vy + 2400 * dt);
    // не наступать на шипы и в пропасть (кроме боссов)
    if (!this.isBoss && this.onGround && Math.abs(this.vx) > 1) {
      const dirX = this.vx > 0 ? 1 : -1;
      const ahead = dirX > 0 ? this.x + this.w + 14 : this.x - 14;
      const fx = Math.floor(ahead / TILE), fy = Math.floor((this.y + this.h + 16) / TILE);
      const t1 = World.tileAt(fx, fy), t2 = World.tileAt(fx, fy + 1), t3 = World.tileAt(fx, fy + 2);
      const spike = t1 === 3 || t2 === 3 || t3 === 3;          // шипы на уровне или ниже (спуск)
      const voidDrop = t1 === 0 && t2 === 0 && t3 === 0;       // обрыв
      if (spike || voidDrop) {
        this.vx = 0;
        this.dir *= -1;
        if (this.state !== 'combat') this.facing *= -1;
      }
    }
    World.move(this, dt);
    // падение в пропасть — враг гибнет
    if (this.y > World.level.H * TILE + 120) { this.kill(); return; }
    // шипы ранят врагов
    if (this.onSpikes) {
      this.hp -= 25 * dt;
      if (Math.random() < dt * 8) sparks(this.x + this.w / 2, this.y + this.h - 4, 2);
      if (this.hp <= 0) { this.onHpEmpty(); return; }
    }
    // не уходить далеко от дома (кроме боссов)
    if (!this.isBoss && Math.abs(this.x - this.homeX) > 700) { this.alert = false; this.state = 'idle'; }
  }

  meleeAttack() {
    const d = this.def;
    const roll = Math.random();
    const perilous = roll < (this.isBoss ? 0.42 : 0.28) ? (Math.random() < 0.5 ? 'sweep' : 'thrust') : null;
    return { kind: 'melee', windup: 0.45, strikeDur: 0.16, recover: 0.55,
      dmg: d.dmg, posture: d.dmg * 1.4, perilous, range: (d.range || 58) + 14, lunge: d.speed * 1.6 };
  }
  rangedAttack() {
    const d = this.def;
    return { kind: 'shoot', windup: 0.6, strikeDur: 0.1, recover: 0.9,
      dmg: d.dmg, posture: d.dmg * 1.2, perilous: null, projSpeed: 520 };
  }

  startAttack(def) {
    this.atkDef = def; this.atkT = 0;
    this.state = 'windup'; this.stateT = 0;
  }

  execStrike() {
    const p = G.player, a = this.atkDef;
    if (a.kind === 'shoot') {
      const dir = (p.x > this.x) ? 1 : -1;
      G.projectiles.push({ x: this.x + this.w/2 + dir * 20, y: this.y + 18,
        vx: dir * a.projSpeed, vy: 0, dmg: a.dmg, posture: a.posture, from: 'enemy', kind: this.type === 'snakeeye' ? 'pellet' : 'bullet', life: 2, src: this });
      SFX.shoot();
      return;
    }
    // ближний удар
    const box = meleeBox(this, a.range, 60);
    if (overlap(box, p)) {
      p.takeHit(this, a.dmg, a.posture, a.perilous, 0);
    }
  }

  // --- поведение боссов ---
  bossThink(dt, d, dx) {
    const id = this.bossId;
    if (id === 'ape' && this.state === 'combat' && d > 200 && Math.random() < dt * 0.5) {
      // прыжок-обрушение
      this.startAttack({ kind: 'melee', windup: 0.5, strikeDur: 0.2, recover: 0.8, dmg: this.def.dmg + 4, posture: 26, perilous: 'sweep', range: 90, lunge: 520 });
    }
    if (id === 'ape' && this.phase >= 2 && Math.random() < dt * 0.3) {
      // бросок... экскрементами
      this.startAttack({ kind: 'shoot', windup: 0.55, strikeDur: 0.1, recover: 0.9, dmg: 10, posture: 14, perilous: null, projSpeed: 420, arc: true });
    }
    if (id === 'gunmonk' && this.phase >= 2 && !this.summoned && this.hp < this.maxHp * 0.6) {
      this.summoned = true;
      for (let i = 0; i < 2; i++) {
        const g = new Enemy('gunner', this.x + (i === 0 ? -120 : 120), this.y + this.h);
        g.alert = true; G.enemies.push(g);
      }
      floatText(this.x, this.y - 20, 'Монах зовёт стрелков!', '#ffd76a');
    }
    if (id === 'mistnoble' && this.teleCd <= 0 && d > 120 && Math.random() < dt * 0.7) {
      // телепорт за спину
      mistP(this.x + this.w/2, this.y + this.h/2, 12);
      this.x = p.x - this.facing * 0 + (dx > 0 ? -50 : 50);
      this.facing = dx > 0 ? 1 : -1;
      this.teleCd = 2.5;
      mistP(this.x + this.w/2, this.y + this.h/2, 12);
      this.startAttack({ kind: 'melee', windup: 0.3, strikeDur: 0.14, recover: 0.5, dmg: this.def.dmg, posture: 20, perilous: 'thrust', range: 70, lunge: 200 });
    }
    if (id === 'truemonk' && this.phase >= 2 && Math.random() < dt * 0.25) {
      // волна ужаса
      this.startAttack({ kind: 'shoot', windup: 0.7, strikeDur: 0.1, recover: 1.0, dmg: 12, posture: 18, perilous: null, projSpeed: 380, wave: true });
    }
    if (id === 'isshin' && this.phase >= 2 && Math.random() < dt * 0.4) {
      // молния Асины
      this.startAttack({ kind: 'melee', windup: 0.55, strikeDur: 0.16, recover: 0.7, dmg: this.def.dmg + 5, posture: 30, perilous: 'thrust', range: 80, lunge: 420 });
    }
    if (id === 'demon' && Math.random() < dt * 0.6) {
      // огненный шар
      this.startAttack({ kind: 'shoot', windup: 0.6, strikeDur: 0.1, recover: 0.9, dmg: 16, posture: 22, perilous: null, projSpeed: 460, fireball: true });
    }
    if (id === 'demon' && this.phase >= 2 && d > 260 && Math.random() < dt * 0.5) {
      // рывок демона
      this.startAttack({ kind: 'melee', windup: 0.45, strikeDur: 0.3, recover: 0.8, dmg: this.def.dmg + 6, posture: 34, perilous: 'sweep', range: 110, lunge: 640 });
    }
  }

  onPhaseChange() {
    if (this.bossId === 'ape' && this.phase === 2) {
      // крик: волна
      const p = G.player;
      G.projectiles.push({ x: this.x + this.w/2, y: this.y + 30, vx: (p.x > this.x ? 1 : -1) * 300, vy: 0, dmg: 12, posture: 16, from: 'enemy', kind: 'wave', life: 1.2, src: this });
      SFX.roar();
    }
  }
}

// ============================================================
//  СНАРЯДЫ
// ============================================================
function updateProjectiles(dt) {
  const p = G.player;
  for (const pr of G.projectiles) {
    pr.life -= dt;
    if (pr.kind === 'shuriken') pr.spin = (pr.spin || 0) + dt * 20;
    if (pr.arc) pr.vy = (pr.vy || 0) + 900 * dt;
    pr.x += pr.vx * dt; pr.y += (pr.vy || 0) * dt;
    // стена
    const tx = Math.floor(pr.x / TILE), ty = Math.floor(pr.y / TILE);
    if (World.tileAt(tx, ty) === 1) { pr.life = 0; spawnParticles(pr.x, pr.y, 4, '#ccc', 120, 0.3, 2, 300); continue; }
    if (pr.from === 'player') {
      for (const e of G.enemies) {
        if (e.dead) continue;
        if (pr.x > e.x && pr.x < e.x + e.w && pr.y > e.y && pr.y < e.y + e.h) {
          pr.life = 0;
          p.hitEnemy(e, pr.dmg, pr.posture, true);
          break;
        }
      }
    } else {
      if (!p.dead && pr.x > p.x && pr.x < p.x + p.w && pr.y > p.y && pr.y < p.y + p.h) {
        pr.life = 0;
        p.takeHit(pr.src || null, pr.dmg, pr.posture, null, 0);
      }
    }
    if (pr.fireball && Math.random() < dt * 30) fireP(pr.x, pr.y, 1);
    if (pr.wave && Math.random() < dt * 20) mistP(pr.x, pr.y, 1);
  }
  G.projectiles = G.projectiles.filter(pr => pr.life > 0);
}

// ============================================================
//  ЧАСТИЦЫ / ТЕКСТЫ
// ============================================================
function updateParticles(dt) {
  for (const pt of G.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += (pt.grav || 0) * dt;
  }
  G.particles = G.particles.filter(pt => pt.life > 0);
  for (const t of G.texts) { t.life -= dt; t.y -= 34 * dt; }
  G.texts = G.texts.filter(t => t.life > 0);
}

// ============================================================
//  ОБЪЕКТЫ МИРА: сундуки, идолы, портал, кузнец
// ============================================================
function nearestInteractable() {
  const p = G.player, L = World.level;
  const cands = [];
  for (const ch of L.chests) if (!ch.opened && dist(p, ch) < 130) cands.push({ kind: 'chest', obj: ch, label: 'Открыть сундук' });
  for (const id of L.idols) if (dist(p, id) < 130) cands.push({ kind: 'idol', obj: id, label: id.lit ? 'Отдохнуть у идола' : 'Зажечь идола' });
  if (G.blacksmith && !G.blacksmith.transformed && dist(p, G.blacksmith) < 150) cands.push({ kind: 'smith', obj: G.blacksmith, label: 'Говорить с Генсаем' });
  if (G.portal && dist(p, G.portal) < 130) cands.push({ kind: 'portal', obj: G.portal, label: 'Вернуться к кузнице' });
  if (G.door && dist(p, G.door) < 150) cands.push({ kind: 'door', obj: G.door, label: 'Выбрать локацию' });
  return cands[0] || null;
}

function openChest(ch) {
  ch.opened = true;
  const loot = ch.loot, save = G.save;
  SFX.chest();
  spawnParticles(ch.x, ch.y - 20, 18, '#ffd76a', 160, 0.7, 4, 200);
  switch (loot.kind) {
    case 'cells': save.cells += loot.amt; G.toast('Найдено ячеек: +' + loot.amt); break;
    case 'emblems': G.player.emblems = G.player.maxEmblems; G.toast('Эмблемы духа восстановлены'); break;
    case 'gourd': G.player.gourd = G.player.gourdMax; G.toast('Тыква наполнена'); break;
    case 'katana': {
      save.katanas.push(loot.id);
      const k = katanaById(loot.id);
      G.toast('Новая катана: ' + k.name + ' (Q — сменить в хабе у кузнеца)');
      G.pendingLoot = { kind: 'katana', id: loot.id };
      break; }
    case 'tool': {
      save.tools.push(loot.id);
      const t = toolById(loot.id);
      G.toast('Новый инструмент протеза: ' + t.name);
      G.pendingLoot = { kind: 'tool', id: loot.id };
      break; }
  }
  storeSave(save);
}

function restAtIdol(idol) {
  idol.lit = true;
  const p = G.player;
  p.healFull();
  p.respawn = { x: idol.x, y: idol.y };
  SFX.idol();
  G.toast('Отдых у идола. Здоровье и тыква восстановлены.');
  mistP(idol.x, idol.y - 30, 16);
}
