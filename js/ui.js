'use strict';
/* ============================================================
   SEKIRO 2 — интерфейс: меню, магазин, карта, диалоги
   ============================================================ */
const UI = {
  hover: null, sel: 0,

  button(x, y, w, h, label, cb, opts) {
    const ctx = Render.ctx, m = Input.mouse;
    const hov = m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
    const dis = opts && opts.disabled;
    ctx.fillStyle = dis ? 'rgba(60,60,60,0.5)' : hov ? 'rgba(160,60,40,0.85)' : 'rgba(30,28,24,0.85)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = hov && !dis ? '#ffd76a' : '#6a5c40';
    ctx.lineWidth = hov ? 2 : 1;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = dis ? '#888' : '#e8d8c0';
    ctx.font = (opts && opts.font) || '15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w/2, y + h/2 + 5);
    if (hov && !dis && m.clicked) { SFX.uiOk(); cb(); return true; }
    return false;
  },

  panel(x, y, w, h) {
    const ctx = Render.ctx;
    ctx.fillStyle = 'rgba(12,11,10,0.92)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#6a5c40'; ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(201,160,80,0.3)'; ctx.lineWidth = 1;
    ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
  },

  // ---------- титульный экран ----------
  drawTitle() {
    const ctx = Render.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, 720);
    g.addColorStop(0, '#1a1410'); g.addColorStop(0.6, '#0c0a08'); g.addColorStop(1, '#050404');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
    // луна
    ctx.fillStyle = 'rgba(240,235,210,0.9)'; ctx.beginPath(); ctx.arc(980, 150, 46, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(240,235,210,0.12)'; ctx.beginPath(); ctx.arc(980, 150, 70, 0, 7); ctx.fill();
    // силуэт замка
    ctx.fillStyle = '#14100c';
    ctx.fillRect(560, 420, 160, 300);
    ctx.fillRect(590, 360, 100, 70);
    ctx.beginPath(); ctx.moveTo(580, 360); ctx.lineTo(640, 300); ctx.lineTo(700, 360); ctx.fill();
    ctx.fillRect(610, 470, 60, 250);
    // бамбук
    ctx.strokeStyle = '#1e2a1a'; ctx.lineWidth = 8;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(80 + i * 30, 720); ctx.lineTo(60 + i * 34, 380 + (i % 3) * 40); ctx.stroke(); }
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(1150 + i * 26, 720); ctx.lineTo(1170 + i * 22, 400 + (i % 2) * 50); ctx.stroke(); }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#c9a050'; ctx.font = '20px serif';
    ctx.fillText('— хроники однорукого волка —', 640, 150);
    ctx.fillStyle = '#e8d8c0'; ctx.font = 'bold 84px serif';
    ctx.fillText('SEKIRO 2', 640, 240);
    ctx.fillStyle = '#a03a2e'; ctx.font = '28px serif';
    ctx.fillText('Тень над Асиной', 640, 285);
    ctx.fillStyle = '#8a8272'; ctx.font = '15px sans-serif';
    ctx.fillText('Рогалик о парировании, стойке и демоне, что живёт в сердце кузнеца', 640, 320);

    const bx = 540, bw = 200;
    let y = 380;
    const save = G.save;
    if (save.started && !save.finalDone) {
      this.button(bx, y, bw, 44, 'Продолжить', () => G.newGame(false)); y += 56;
    }
    this.button(bx, y, bw, 44, save.started ? 'Новая игра' : 'Начать игру', () => G.newGame(true)); y += 56;
    this.button(bx, y, bw, 44, 'Как играть', () => { G.state = 'help'; }); y += 56;
    if (save.started) {
      this.button(bx, y, bw, 44, 'Стереть сохранение', () => { localStorage.removeItem(SAVE_KEY); G.save = defaultSave(); storeSave(G.save); }); y += 56;
    }
    ctx.fillStyle = '#6a6458'; ctx.font = '12px sans-serif';
    ctx.fillText('Побеждённые боссы: ' + save.bossesDefeated.length + ' / 6 · Смертей: ' + save.deaths, 640, y + 30);
  },

  drawHelp() {
    const ctx = Render.ctx;
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(0, 0, 1280, 720);
    this.panel(240, 60, 800, 600);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8d8c0'; ctx.font = 'bold 26px serif';
    ctx.fillText('Как играть', 280, 110);
    ctx.font = '15px sans-serif'; ctx.fillStyle = '#c8c0b0';
    const lines = [
      'A / D — движение · Space — прыжок (двойной) · C — присесть (скрытность)',
      'J / ЛКМ — атака (комбо из трёх ударов)',
      'K / ПКМ — блок. Нажми в момент удара врага — ПАРИРОВАНИЕ: без урона,',
      '          врагу наносится урон стойке. Дальше атаки ~1.5 сек парируются сами (ЦЕПЬ!).',
      'L / Shift — рывок с неуязвимостью · U — инструмент протеза · Q — сменить',
      'F — лечебная тыква · E — действие (сундуки, идолы, кузнец)',
      '',
      'Боевка построена на СТОЙКЕ: удары и блоки наполняют шкалу стойки врага.',
      'Когда стойка врага полна — он сломлен: подойди и нажми атаку для',
      'СМЕРТЕЛЬНОГО УДАРА. У боссов несколько полос здоровья.',
      '',
      'Красный знак 危 над врагом — опасная атака:',
      '  размах (круговой) — перепрыгни · выпад — парируй или рывком · захват — только рывок!',
      '',
      'Между уровнями возвращайся к кузнецу Генсаю: там прокачка, оружие и протезы.',
      'Ячейки врагов — валюта. Смерть отбрасывает к кузнице, но прокачка остаётся.',
      '',
      'Победи всех шестерых боссов... и узнай, что скрывает сердце кузнеца.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, 280, 150 + i * 24));
    this.button(540, 610, 200, 40, 'Назад', () => { G.state = 'title'; });
  },

  // ---------- пауза ----------
  drawPause() {
    const ctx = Render.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0, 0, 1280, 720);
    this.panel(490, 200, 300, 320);
    ctx.fillStyle = '#e8d8c0'; ctx.font = 'bold 28px serif'; ctx.textAlign = 'center';
    ctx.fillText('Пауза', 640, 250);
    let y = 280;
    this.button(540, y, 200, 40, 'Продолжить', () => { G.state = 'play'; }); y += 52;
    this.button(540, y, 200, 40, 'К кузнице', () => { G.toHub(); }); y += 52;
    this.button(540, y, 200, 40, 'В главное меню', () => { G.state = 'title'; }); y += 52;
    this.button(540, y, 200, 40, SFX.muted ? 'Звук: выкл' : 'Звук: вкл', () => { SFX.muted = !SFX.muted; }); y += 52;
  },

  // ---------- смерть ----------
  drawDead() {
    const ctx = Render.ctx;
    ctx.fillStyle = 'rgba(20,0,0,0.55)'; ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c03a30'; ctx.font = 'bold 120px serif';
    ctx.fillText('死', 640, 320);
    ctx.fillStyle = '#e8d8c0'; ctx.font = 'bold 40px serif';
    ctx.fillText('ТЫ УМЕР', 640, 390);
    ctx.fillStyle = '#8a8272'; ctx.font = '15px sans-serif';
    ctx.fillText('Генсай подберёт тебя у кузницы. Прокачка и ячейки сохранены.', 640, 425);
    this.button(540, 470, 200, 44, 'Встать', () => { G.toHub(); });
  },

  // ---------- магазин кузнеца ----------
  drawShop() {
    const ctx = Render.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, 1280, 720);
    this.panel(90, 50, 1100, 620);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8d8c0'; ctx.font = 'bold 26px serif';
    ctx.fillText('Кузница Генсая', 120, 92);
    ctx.fillStyle = '#ffd76a'; ctx.font = '16px sans-serif';
    ctx.fillText('◉ ' + G.save.cells + ' ячеек', 120, 118);

    // вкладки
    const tabs = [['upg','Прокачка'], ['kat','Катаны'], ['tool','Протезы']];
    tabs.forEach((t, i) => {
      const x = 420 + i * 130;
      const sel = G.shopTab === t[0];
      ctx.fillStyle = sel ? 'rgba(160,60,40,0.9)' : 'rgba(40,38,34,0.9)';
      ctx.fillRect(x, 66, 120, 34);
      ctx.strokeStyle = sel ? '#ffd76a' : '#6a5c40'; ctx.strokeRect(x, 66, 120, 34);
      ctx.fillStyle = '#e8d8c0'; ctx.font = '14px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(t[1], x + 60, 88);
      if (Input.mouse.clicked && Input.mouse.x >= x && Input.mouse.x <= x + 120 && Input.mouse.y >= 66 && Input.mouse.y <= 100) {
        G.shopTab = t[0]; SFX.uiMove();
      }
    });

    const listX = 120, listY = 140, rowH = 52;
    if (G.shopTab === 'upg') {
      UPGRADES.forEach((u, i) => {
        const lvl = G.save.upgrades[u.id] || 0;
        const y = listY + i * rowH;
        if (y > 620) return;
        ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fillRect(listX, y, 1040, rowH - 6);
        ctx.fillStyle = '#e8d8c0'; ctx.font = '15px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(u.name + '  ' + '●'.repeat(lvl) + '○'.repeat(u.max - lvl), listX + 10, y + 20);
        ctx.fillStyle = '#9a9488'; ctx.font = '12px sans-serif';
        ctx.fillText(u.desc, listX + 10, y + 38);
        if (lvl >= u.max) {
          ctx.fillStyle = '#7a7468'; ctx.font = '13px sans-serif'; ctx.textAlign = 'right';
          ctx.fillText('МАКС', listX + 1030, y + 28);
        } else {
          const cost = upgradeCost(u, lvl);
          const afford = G.save.cells >= cost;
          this.button(listX + 830, y + 6, 200, 34, 'Улучшить — ' + cost + ' ◉', () => {
            if (G.save.cells < cost) { SFX.denied(); return; }
            G.save.cells -= cost;
            G.save.upgrades[u.id] = lvl + 1;
            storeSave(G.save); SFX.buy();
            G.player.maxHp = playerStats(G.save).maxHp; G.player.hp = G.player.maxHp;
            G.player.maxPosture = playerStats(G.save).maxPosture;
            G.player.maxEmblems = playerStats(G.save).maxEmblems; G.player.emblems = G.player.maxEmblems;
            G.player.gourdMax = playerStats(G.save).gourdMax; G.player.gourd = G.player.gourdMax;
          }, { disabled: !afford });
        }
      });
    } else if (G.shopTab === 'kat') {
      KATANAS.forEach((k, i) => {
        const y = listY + i * rowH;
        const owned = G.save.katanas.includes(k.id);
        const equipped = G.save.katana === k.id;
        ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fillRect(listX, y, 1040, rowH - 6);
        ctx.fillStyle = '#e8d8c0'; ctx.font = '15px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(k.name + (equipped ? '  [в руках]' : ''), listX + 10, y + 20);
        ctx.fillStyle = '#9a9488'; ctx.font = '12px sans-serif';
        ctx.fillText('Урон ' + k.dmg + ' · Стойка ' + k.posture + ' · Скорость ' + Math.round(k.speed * 100) + '% · ' + k.desc, listX + 10, y + 38);
        if (owned) {
          if (!equipped) this.button(listX + 830, y + 6, 200, 34, 'Взять в руки', () => { G.save.katana = k.id; storeSave(G.save); SFX.uiOk(); });
        } else {
          const afford = G.save.cells >= k.price;
          this.button(listX + 830, y + 6, 200, 34, 'Купить — ' + k.price + ' ◉', () => {
            if (G.save.cells < k.price) { SFX.denied(); return; }
            G.save.cells -= k.price; G.save.katanas.push(k.id); G.save.katana = k.id;
            storeSave(G.save); SFX.buy();
          }, { disabled: !afford });
        }
      });
    } else {
      TOOLS.forEach((t, i) => {
        const y = listY + i * rowH;
        const owned = G.save.tools.includes(t.id);
        const equipped = G.save.tool === t.id;
        ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fillRect(listX, y, 1040, rowH - 6);
        ctx.fillStyle = '#e8d8c0'; ctx.font = '15px sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(t.name + (equipped ? '  [установлен]' : ''), listX + 10, y + 20);
        ctx.fillStyle = '#9a9488'; ctx.font = '12px sans-serif';
        ctx.fillText('Цена: ' + t.cost + ' эмблемы духа · ' + t.desc, listX + 10, y + 38);
        if (owned) {
          if (!equipped) this.button(listX + 830, y + 6, 200, 34, 'Установить', () => { G.save.tool = t.id; storeSave(G.save); SFX.uiOk(); });
        } else {
          const price = 250 + i * 150;
          const afford = G.save.cells >= price;
          this.button(listX + 830, y + 6, 200, 34, 'Купить — ' + price + ' ◉', () => {
            if (G.save.cells < price) { SFX.denied(); return; }
            G.save.cells -= price; G.save.tools.push(t.id); G.save.tool = t.id;
            storeSave(G.save); SFX.buy();
          }, { disabled: !afford });
        }
      });
    }

    this.button(490, 630, 300, 36, 'В путь (закрыть)', () => { G.state = 'play'; });
    ctx.fillStyle = '#8a8272'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Генсай: «Клинок помнит руку. Выбери тот, что помнит тебя.»', 640, 690);
  },

  // ---------- карта локаций ----------
  drawMap() {
    const ctx = Render.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, 1280, 720);
    this.panel(190, 90, 900, 540);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8d8c0'; ctx.font = 'bold 28px serif';
    ctx.fillText('Куда отправится Волк?', 640, 140);
    ctx.fillStyle = '#8a8272'; ctx.font = '14px sans-serif';
    ctx.fillText('Побеждённые боссы: ' + G.save.bossesDefeated.length + ' / 6', 640, 166);

    const avail = G.availableLocations();
    avail.forEach((loc, i) => {
      const x = 240 + i * 310, y = 210, w = 280, h = 300;
      const pal = loc.palette;
      ctx.fillStyle = pal.sky2; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#6a5c40'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      // превью: силуэты
      ctx.fillStyle = pal.far;
      ctx.fillRect(x, y + 150, w, 150);
      ctx.beginPath(); ctx.moveTo(x, y + 150);
      for (let sx = 0; sx <= w; sx += 20) ctx.lineTo(x + sx, y + 150 - 30 - Render.hash(sx + loc.diff * 100) * 60);
      ctx.lineTo(x + w, y + 150); ctx.fill();
      ctx.fillStyle = pal.mid;
      ctx.beginPath(); ctx.arc(x + w * 0.3, y + 130, 26, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x + w * 0.7, y + 140, 20, 0, 7); ctx.fill();
      ctx.fillStyle = pal.accent;
      ctx.beginPath(); ctx.arc(x + w * 0.75, y + 50, 20, 0, 7); ctx.fill();
      // текст
      ctx.fillStyle = '#e8d8c0'; ctx.font = 'bold 20px serif';
      ctx.fillText(loc.name, x + w/2, y + 200);
      ctx.fillStyle = '#9a9488'; ctx.font = '13px sans-serif';
      ctx.fillText(loc.sub, x + w/2, y + 222);
      ctx.fillStyle = '#c9a050';
      ctx.fillText('Сложность: ' + '◆'.repeat(loc.diff) + '◇'.repeat(5 - loc.diff), x + w/2, y + 246);
      ctx.fillStyle = '#a03a2e'; ctx.font = 'bold 14px serif';
      ctx.fillText('Босс: ' + bossById(loc.boss).name, x + w/2, y + 270);
      // кнопка
      const hov = Input.mouse.x >= x && Input.mouse.x <= x + w && Input.mouse.y >= y && Input.mouse.y <= y + h;
      if (hov) { ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h); }
      if (hov && Input.mouse.clicked) { SFX.uiOk(); G.startLevel(loc.id); }
    });

    this.button(540, 560, 200, 40, 'Назад', () => { G.state = 'play'; });
  },

  // ---------- диалог ----------
  drawDialog() {
    const ctx = Render.ctx;
    const d = G.dialog;
    if (!d || !d.lines) return;
    const cur = d.lines[d.idx] || d.lines[d.lines.length - 1];
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, 1280, 720);
    this.panel(190, 520, 900, 150);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c9a050'; ctx.font = 'bold 17px serif';
    ctx.fillText(cur.speaker, 220, 552);
    ctx.fillStyle = '#e8d8c0'; ctx.font = '16px sans-serif';
    // перенос строк
    const words = d.shown.split(' ');
    let line = '', ly = 584;
    for (const w of words) {
      if (ctx.measureText(line + w).width > 820) { ctx.fillText(line, 220, ly); ly += 24; line = ''; }
      line += w + ' ';
    }
    ctx.fillText(line, 220, ly);
    ctx.fillStyle = '#8a8272'; ctx.font = '12px sans-serif'; ctx.textAlign = 'right';
    ctx.fillText('[E] далее', 1060, 656);
  },

  // ---------- финал ----------
  drawEnding() {
    const ctx = Render.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, 720);
    g.addColorStop(0, '#2a2018'); g.addColorStop(1, '#0c0a08');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = 'rgba(240,235,210,0.9)'; ctx.beginPath(); ctx.arc(640, 180, 40, 0, 7); ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8d8c0'; ctx.font = 'bold 44px serif';
    ctx.fillText('Демон повержен. Но не убит.', 640, 300);
    ctx.font = '17px sans-serif'; ctx.fillStyle = '#c8c0b0';
    const lines = [
      'Клинок Волка замер в сантиметре от сердца Генсая.',
      'Вместо смертельного удара Волк вложил в рану всю ненависть,',
      'что копилась в демоне, — и выжег её изнутри.',
      '',
      'Демон ненависти рухнул на колени. Из пепла и чешуи',
      'поднялся старик-кузнец — тот самый Генсай, что выковал Кусабимару.',
      '',
      '«Ты... не убил меня, Волк.»',
      '«Ты выковал мой клинок. Я лишь вернул тебе сердце.»',
      '',
      'Асина снова спит под луной. А в кузнице, как прежде,',
      'стучит молот — и в этом стуке больше нет ненависти.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, 640, 350 + i * 26));
    ctx.fillStyle = '#8a8272'; ctx.font = '14px sans-serif';
    const mins = Math.floor(G.save.playTime / 60), secs = Math.floor(G.save.playTime % 60);
    ctx.fillText('Время: ' + mins + ' мин ' + secs + ' сек · Смертей: ' + G.save.deaths + ' · Ячеек собрано: ' + G.save.cells, 640, 350 + lines.length * 26 + 20);
    this.button(540, 660, 200, 40, 'В главное меню', () => { G.state = 'title'; });
  },
};
