'use strict';
/* ============================================================
   SEKIRO 2 — данные: оружие, протезы, прокачка, локации, враги
   ============================================================ */

// ---------- Катаны ----------
const KATANAS = [
  { id:'kusabimaru', name:'Кусабимару', dmg:10, posture:15, speed:1.0, range:66,
    desc:'Клинок, выкованный кузнецом Генсаем. Надёжен и остер.', price:0 },
  { id:'uchigatana', name:'Учигатана', dmg:8, posture:11, speed:1.45, range:60,
    desc:'Лёгкий клинок. Быстрые взмахи, слабая стойка врага не держит.', price:350 },
  { id:'odachi', name:'Одати', dmg:18, posture:22, speed:0.62, range:82,
    desc:'Огромный клинок. Медленно, но каждый удар — как обвал.', price:600 },
  { id:'mortal', name:'Смертоносный клинок', dmg:13, posture:34, speed:0.9, range:68,
    desc:'Клинок, режущий саму стойку врага. Парирования им особенно болезненны.', price:1400 },
  { id:'dragon', name:'Клинок наследия дракона', dmg:22, posture:24, speed:1.0, range:72,
    desc:'Выкован из чешуи дракона. Режет всё — даже судьбу.', price:2800 },
];
const katanaById = id => KATANAS.find(k => k.id === id);

// ---------- Инструменты протеза ----------
const TOOLS = [
  { id:'shuriken', name:'Сюрикэн', cost:1, cd:0.35,
    desc:'Метательный нож. Быстрый, точный, бьёт на дистанции.' },
  { id:'firecracker', name:'Хлопушка', cost:1, cd:1.2,
    desc:'Громкий хлопок. Оглушает зверей и отвлекает врагов.' },
  { id:'spear', name:'Копьё протеза', cost:2, cd:0.8,
    desc:'Длинный выпад. Пробивает броню и щиты.' },
  { id:'flame', name:'Огнемёт', cost:2, cd:1.0,
    desc:'Струя пламени. Поджигает врагов, наносит урон со временем.' },
  { id:'raven', name:'Туманный ворон', cost:1, cd:1.5,
    desc:'Рывок назад в тумане. Неуязвимость на время исчезновения.' },
  { id:'axe', name:'Топор протеза', cost:2, cd:1.1,
    desc:'Тяжёлый удар. Ломает щиты и стойку одним махом.' },
];
const toolById = id => TOOLS.find(t => t.id === id);

// ---------- Прокачка у кузнеца (постоянная, между забегами) ----------
const UPGRADES = [
  { id:'vit',    name:'Витальность',      desc:'+15 к максимальному здоровью',        base:100, growth:1.55, max:10 },
  { id:'post',   name:'Стойка',           desc:'+12 к максимальной стойке',           base:100, growth:1.55, max:10 },
  { id:'atk',    name:'Сила атаки',       desc:'+1 к урону катаны',                   base:160, growth:1.65, max:10 },
  { id:'emb',    name:'Эмблемы духа',      desc:'+2 к максимальным эмблемам духа',       base:120, growth:1.55, max:5 },
  { id:'gourd',  name:'Заряды тыквы',     desc:'+1 заряд лечебной тыквы',             base:220, growth:1.75, max:4 },
  { id:'parry',  name:'Окно парирования', desc:'+8 мс к окну идеального парирования', base:150, growth:1.65, max:5 },
  { id:'dodge',  name:'Рывок тени',       desc:'+25 мс неуязвимости рывка',          base:150, growth:1.65, max:5 },
  { id:'speed',  name:'Скорость',         desc:'+4% к скорости бега',                 base:120, growth:1.55, max:5 },
  { id:'magnet', name:'Магнетизм ячеек',  desc:'+35% к радиусу сбора ячеек',         base:100, growth:1.5,  max:5 },
  { id:'regen',  name:'Регенерация',      desc:'+0.6 HP/сек вне боя',                base:260, growth:1.8,  max:5 },
];
const upgradeById = id => UPGRADES.find(u => u.id === id);
function upgradeCost(u, lvl) { return Math.round(u.base * Math.pow(u.growth, lvl)); }

// ---------- Локации (порядок прохождения; 3 и 4 — на выбор) ----------
const LOCATIONS = [
  { id:'outskirts', name:'Окраины Асины', sub:'Бамбуковый лес у подножия замка',
    boss:'gyoubu', diff:1, cellMul:1.0, len:120,
    palette:{ sky1:'#2b3a2e', sky2:'#0f1a12', far:'#1d2b1f', mid:'#16241a', ground:'#3a2f22', groundTop:'#5a4a30', accent:'#7fae5a', fog:'rgba(160,190,140,0.10)' } },
  { id:'valley', name:'Затонувшая долина', sub:'Туманы и дикие звери',
    boss:'ape', diff:2, cellMul:1.3, len:135,
    palette:{ sky1:'#3a3f2e', sky2:'#14160d', far:'#2a2e1e', mid:'#20241a', ground:'#33291c', groundTop:'#55452c', accent:'#c9b458', fog:'rgba(200,190,130,0.12)' } },
  { id:'fortress', name:'Оружейная крепость', sub:'Бастион стрелков',
    boss:'gunmonk', diff:3, cellMul:1.6, len:150,
    palette:{ sky1:'#3a2e26', sky2:'#120d0a', far:'#2b2019', mid:'#211a14', ground:'#2e241a', groundTop:'#4d3d28', accent:'#d08a4a', fog:'rgba(210,150,90,0.10)' } },
  { id:'depths', name:'Глубины Асины', sub:'Туман, в котором тонут тени',
    boss:'mistnoble', diff:3, cellMul:1.6, len:150,
    palette:{ sky1:'#232a3a', sky2:'#080b12', far:'#1a2233', mid:'#141b29', ground:'#23202a', groundTop:'#3d3a4d', accent:'#7a9fd0', fog:'rgba(140,170,220,0.16)' } },
  { id:'fountain', name:'Источник камня', sub:'Дворец вечной воды',
    boss:'truemonk', diff:4, cellMul:2.0, len:165,
    palette:{ sky1:'#2e3a3a', sky2:'#0a1214', far:'#22302f', mid:'#1a2624', ground:'#26302a', groundTop:'#42544a', accent:'#6fd0b8', fog:'rgba(140,220,200,0.12)' } },
  { id:'castle', name:'Замок Асины ночью', sub:'Луна, клинки и последняя честь',
    boss:'isshin', diff:5, cellMul:2.5, len:180,
    palette:{ sky1:'#1c1c34', sky2:'#05050d', far:'#14142a', mid:'#101020', ground:'#1e1c26', groundTop:'#38344a', accent:'#b88ad0', fog:'rgba(170,140,220,0.10)' } },
];
const locById = id => LOCATIONS.find(l => l.id === id);

// ---------- Типы обычных врагов ----------
const ENEMY_TYPES = {
  soldier: { name:'Солдат Асины', hp:46, dmg:8,  posture:34, speed:95,  range:58, atkCd:1.1, cells:[3,6],  weapon:'spear',  color:'#5a6a7a', hat:'#3a4652', scale:1.0, shield:true },
  shadow:  { name:'Одинокая тень', hp:34, dmg:6,  posture:26, speed:165, range:52, atkCd:0.8, cells:[4,7],  weapon:'dagger', color:'#3a3f4a', hat:'#23262e', scale:0.95 },
  nightjar:{ name:'Ночной ястреб', hp:40, dmg:7,  posture:30, speed:120, range:54, atkCd:0.9, cells:[4,8],  weapon:'katana', color:'#4a3a5a', hat:'#2e2438', scale:1.0 },
  monkey:  { name:'Обезьяна',      hp:30, dmg:6,  posture:22, speed:185, range:46, atkCd:0.7, cells:[3,6],  weapon:'claw',   color:'#6a5a42', hat:null,      scale:0.8, beast:true },
  gunner:  { name:'Стрелок',       hp:38, dmg:7,  posture:26, speed:80,  range:340, atkCd:1.6, cells:[5,9], weapon:'rifle',  color:'#6a5a3a', hat:'#453a24', scale:1.0, ranged:true },
  okami:   { name:'Воин Оками',    hp:70, dmg:11, posture:52, speed:130, range:62, atkCd:0.9, cells:[8,14], weapon:'katana', color:'#7a4a4a', hat:'#4a2e2e', scale:1.05 },
  noble:   { name:'Дворянин',      hp:60, dmg:9,  posture:48, speed:110, range:56, atkCd:1.0, cells:[7,12], weapon:'katana', color:'#4a6a7a', hat:'#2e4250', scale:1.0 },
  mist:    { name:'Дворянин тумана', hp:55, dmg:9, posture:44, speed:140, range:56, atkCd:0.9, cells:[7,13], weapon:'katana', color:'#5a7aa8', hat:'#364a68', scale:1.0, misty:true },
  headless:{ name:'Безголовый',    hp:90, dmg:12, posture:70, speed:75,  range:60, atkCd:1.3, cells:[10,16], weapon:'axe',   color:'#5a5a52', hat:null,      scale:1.15, armor:true },
  snakeeye:{ name:'Змеиный глаз',  hp:65, dmg:10, posture:50, speed:100, range:300, atkCd:1.4, cells:[8,13], weapon:'shotgun', color:'#6a7a3a', hat:'#42502a', scale:1.0, ranged:true },
};

// ---------- Боссы ----------
const BOSSES = {
  gyoubu: { name:'Гёбу Масатака Онива', title:'Генерал копья', bars:2, hp:260, dmg:13, posture:120, speed:120, scale:1.12,
    color:'#7a8a9a', hat:'#4a5866', weapon:'spear', cells:[120,160],
    intro:'«Волк. Я ждал тебя у врат замка.»' },
  ape: { name:'Страж-обезьяна', title:'Хранитель долины', bars:2, hp:340, dmg:15, posture:130, speed:105, scale:1.7,
    color:'#7a6a4e', hat:null, weapon:'claw', beast:true, cells:[150,200],
    intro:'«У-у-у! Гость в долине! Гость — это мясо!»' },
  gunmonk: { name:'Монах оружейной крепости', title:'Стрелок-отшельник', bars:2, hp:320, dmg:14, posture:140, speed:95, scale:1.1,
    color:'#8a7a4a', hat:'#5a4e2e', weapon:'halberd', cells:[170,220],
    intro:'«Здесь кончается дорога. Дальше — только свинец.»' },
  mistnoble: { name:'Дворянин тумана', title:'Тень глубин', bars:2, hp:330, dmg:15, posture:150, speed:150, scale:1.05,
    color:'#6a8ac0', hat:'#42567a', weapon:'katana', misty:true, cells:[190,240],
    intro:'«Ты видишь меня. Значит, ты уже мёртв.»' },
  truemonk: { name:'Истинная монахиня', title:'Стражиня источника', bars:3, hp:420, dmg:17, posture:180, speed:110, scale:1.12,
    color:'#6ac0a8', hat:'#3f7a68', weapon:'glaive', cells:[240,300],
    intro:'«Вода помнит всё. И я помню твою смерть.»' },
  isshin: { name:'Иссин Асина', title:'Герой войны', bars:3, hp:520, dmg:19, posture:220, speed:140, scale:1.1,
    color:'#a88ac0', hat:'#6a4e8a', weapon:'katana', cells:[320,400],
    intro:'«Асина не сдаётся. И я — тоже.»' },
  demon: { name:'Демон ненависти', title:'Генсай, кузнец', bars:3, hp:650, dmg:22, posture:260, speed:115, scale:2.1,
    color:'#c04a3a', hat:null, weapon:'claw', demon:true, cells:[0,0],
    intro:'«НЕНАВИСТЬ... ОНА СЪЕЛА МЕНЯ ИЗНУТРИ!»' },
};
const bossById = id => BOSSES[id];

// ---------- Сохранение ----------
const SAVE_KEY = 'sekiro2_save_v1';
function defaultSave() {
  return {
    cells: 0,
    upgrades: {},            // id -> level
    katanas: ['kusabimaru'],
    tools: ['shuriken'],
    katana: 'kusabimaru',
    tool: 'shuriken',
    bossesDefeated: [],      // id локаций
    finalDone: false,
    deaths: 0,
    playTime: 0,
    started: false,
  };
}
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const s = JSON.parse(raw);
    return Object.assign(defaultSave(), s);
  } catch (e) { return defaultSave(); }
}
function storeSave(s) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) {}
}

// ---------- Производные характеристики игрока ----------
function playerStats(save) {
  const u = id => save.upgrades[id] || 0;
  return {
    maxHp: 100 + 15 * u('vit'),
    maxPosture: 60 + 12 * u('post'),
    atkBonus: u('atk'),
    maxEmblems: 10 + 2 * u('emb'),
    gourdMax: 3 + u('gourd'),
    parryWindow: 0.22 + 0.012 * u('parry'),
    parryFlowTime: 1.5 + 0.1 * u('parry'),
    dodgeIframes: 0.22 + 0.025 * u('dodge'),
    speedMul: 1 + 0.04 * u('speed'),
    magnetMul: 1 + 0.35 * u('magnet'),
    regen: 0.6 * u('regen'),
  };
}

// ---------- Случайный генератор с сидом ----------
function RNG(seed) {
  let s = seed >>> 0 || 1;
  return {
    next() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; },
    range(a, b) { return a + this.next() * (b - a); },
    int(a, b) { return Math.floor(this.range(a, b + 1)); },
    pick(arr) { return arr[Math.floor(this.next() * arr.length)]; },
    chance(p) { return this.next() < p; },
  };
}
