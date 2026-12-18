'use strict';
/* ============================================================
   SEKIRO 2 — ввод: клавиатура + мышь
   ============================================================ */
const Input = {
  keys: {}, pressed: {}, mouse: { x: 0, y: 0, down: false, rdown: false, clicked: false, rclicked: false },
  canvas: null,

  init(canvas) {
    this.canvas = canvas;
    window.addEventListener('keydown', e => {
      if (e.repeat) { this.keys[e.code] = true; return; }
      this.keys[e.code] = true;
      this.pressed[e.code] = true;
      if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', e => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; });

    const toGame = e => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
    };
    canvas.addEventListener('mousemove', e => { const p = toGame(e); this.mouse.x = p.x; this.mouse.y = p.y; });
    canvas.addEventListener('mousedown', e => {
      const p = toGame(e); this.mouse.x = p.x; this.mouse.y = p.y;
      if (e.button === 0) { this.mouse.down = true; this.mouse.clicked = true; }
      if (e.button === 2) { this.mouse.rdown = true; this.mouse.rclicked = true; }
      SFX.init(); SFX.resume();
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 0) this.mouse.down = false;
      if (e.button === 2) this.mouse.rdown = false;
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  },

  // --- семантические действия ---
  left()  { return this.keys['KeyA'] || this.keys['ArrowLeft']; },
  right() { return this.keys['KeyD'] || this.keys['ArrowRight']; },
  jumpP() { return this.pressed['Space'] || this.pressed['KeyW'] || this.pressed['ArrowUp']; },
  jumpH() { return this.keys['Space'] || this.keys['KeyW'] || this.keys['ArrowUp']; },
  atkP()  { return this.pressed['KeyJ'] || this.mouse.clicked; },
  blockH() { return this.keys['KeyK'] || this.mouse.rdown; },
  blockP() { return this.pressed['KeyK'] || this.mouse.rclicked; },
  dodgeP() { return this.pressed['KeyL'] || this.pressed['ShiftLeft'] || this.pressed['ShiftRight']; },
  toolP()  { return this.pressed['KeyU']; },
  swapToolP() { return this.pressed['KeyQ'] || this.pressed['Tab']; },
  healP()  { return this.pressed['KeyF']; },
  crouchH() { return this.keys['KeyC'] || this.keys['ControlLeft']; },
  useP()   { return this.pressed['KeyE'] || this.pressed['Enter']; },
  pauseP() { return this.pressed['Escape'] || this.pressed['KeyP']; },
  upP()    { return this.pressed['ArrowUp'] || this.pressed['KeyW']; },
  downP()  { return this.pressed['ArrowDown'] || this.pressed['KeyS']; },
  numP(n)  { return this.pressed['Digit' + n]; },

  endFrame() {
    this.pressed = {};
    this.mouse.clicked = false;
    this.mouse.rclicked = false;
  },
};
