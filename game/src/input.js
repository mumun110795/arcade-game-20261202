// input.js — keyboard and mouse state for the game, with edge detection so a
// single key tap (dash, pause, restart) fires once instead of every frame.
// Touch is folded into the same shape: drag on the left half steers the ship,
// drag on the right half aims and fires.

export class Input {
  constructor(canvas, view) {
    this.canvas = canvas;
    this.view = view;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: view.width / 2, y: view.height / 3, down: false };
    this.clicked = false; // a fresh mouse press this frame
    this.touchMove = null; // {x, y} target while a steering touch is down
    this.touchAim = null; // {x, y} while an aiming touch is down
    this._touches = new Map();
    this._bind();
  }

  _toView(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * this.view.width,
      y: ((clientY - rect.top) / rect.height) * this.view.height,
    };
  }

  _bind() {
    const c = this.canvas;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });
    c.addEventListener('mousemove', (e) => {
      const p = this._toView(e.clientX, e.clientY);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
    });
    c.addEventListener('mousedown', (e) => {
      const p = this._toView(e.clientX, e.clientY);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      if (!this.mouse.down) this.clicked = true;
      this.mouse.down = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    c.addEventListener('touchstart', (e) => this._touch(e), { passive: false });
    c.addEventListener('touchmove', (e) => this._touch(e), { passive: false });
    c.addEventListener('touchend', (e) => this._touch(e), { passive: false });
    c.addEventListener('touchcancel', (e) => this._touch(e), { passive: false });
  }

  _touch(e) {
    e.preventDefault();
    this._touches.clear();
    for (const t of e.touches) this._touches.set(t.identifier, this._toView(t.clientX, t.clientY));
    this.touchMove = null;
    this.touchAim = null;
    for (const p of this._touches.values()) {
      if (p.x < this.view.width / 2 && this.touchMove === null) this.touchMove = p;
      else if (this.touchAim === null) this.touchAim = p;
    }
    if (this.touchAim) {
      this.mouse.x = this.touchAim.x;
      this.mouse.y = this.touchAim.y;
      if (!this.mouse.down) this.clicked = true;
      this.mouse.down = true;
    } else if (e.type === 'touchstart' && this.touchMove) {
      this.clicked = true; // a lone tap doubles as "confirm / play"
    } else {
      this.mouse.down = false;
    }
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  // Movement direction from WASD / arrow keys, normalised; {x:0,y:0} when idle.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) x -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) x += 1;
    if (this.isDown('KeyW') || this.isDown('ArrowUp')) y -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = Math.SQRT1_2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  // Called once at the end of each frame: last frame's edges are spent.
  endFrame() {
    this.pressed.clear();
    this.clicked = false;
  }
}
