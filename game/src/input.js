// input.js — keyboard and mouse state for the canvas. Keys are tracked as held (movement) and as
// freshly pressed (actions consumed once per frame); clicks and wheel notches are queued between
// frames so no quick tap is lost even when frames are slow.

const TRACKED_CODES = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyM', 'KeyR', 'KeyF',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight',
  'Enter', 'Space', 'Escape', 'Equal', 'Minus',
]);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 640, y: 400, inside: false };
    this.clicks = [];
    this.wheel = 0;
    this.anyInput = false;
    this._bind();
  }

  _bind() {
    const canvas = this.canvas;
    window.addEventListener('keydown', (event) => {
      if (TRACKED_CODES.has(event.code)) event.preventDefault();
      if (!event.repeat) {
        this.pressed.add(event.code);
        this.anyInput = true;
      }
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.clientWidth;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.clientHeight;
      this.mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => {
      this.mouse.inside = false;
    });
    canvas.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * canvas.clientWidth;
      const y = ((event.clientY - rect.top) / rect.height) * canvas.clientHeight;
      this.clicks.push({ x, y });
      this.anyInput = true;
    });
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.wheel += event.deltaY;
    }, { passive: false });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** True once per physical press of `code`. */
  consumePress(code) {
    if (!this.pressed.has(code)) return false;
    this.pressed.delete(code);
    return true;
  }

  /** True while `code` is held. */
  down(code) {
    return this.keys.has(code);
  }

  /** Mouse clicks queued since the previous call. */
  takeClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }

  /** Wheel notches accumulated since the previous call (positive scrolls down / zooms out). */
  takeWheel() {
    const out = this.wheel;
    this.wheel = 0;
    return out;
  }

  /** Clears one-shot presses at the end of a frame. */
  endFrame() {
    this.pressed.clear();
  }
}
