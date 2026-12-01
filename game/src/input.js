// NOVA HARVEST — keyboard + mouse input, in canvas coordinates.
// Movement keys, firing on mouse hold or Space, dash on Shift or right
// click, P pause, M mute, Enter to start / restart. Touch drag moves
// the ship and auto-fires, so the game is still playable by touch.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseX = canvas.width / 2;
    this.mouseY = canvas.height / 2 - 120;
    this.mouseDown = false;
    this.touching = false;
    this.touchX = 0;
    this.touchY = 0;
    this.pressed = new Set(); // edge-triggered keys, consumed by the game
    this.attach();
  }

  attach() {
    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
      this.touching = false;
    });
    this.canvas.addEventListener('mousemove', (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = ((event.clientX - rect.left) / rect.width) * this.canvas.width;
      this.mouseY = ((event.clientY - rect.top) / rect.height) * this.canvas.height;
    });
    this.canvas.addEventListener('mousedown', (event) => {
      if (event.button === 0) this.mouseDown = true;
      if (event.button === 2) this.pressed.add('Dash');
      this.canvas.focus();
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) this.mouseDown = false;
    });
    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    this.canvas.addEventListener('touchstart', (event) => {
      event.preventDefault();
      this.touching = true;
      this.updateTouch(event);
    }, { passive: false });
    this.canvas.addEventListener('touchmove', (event) => {
      event.preventDefault();
      this.updateTouch(event);
    }, { passive: false });
    this.canvas.addEventListener('touchend', (event) => {
      event.preventDefault();
      this.touching = false;
    }, { passive: false });
  }

  updateTouch(event) {
    const rect = this.canvas.getBoundingClientRect();
    const touch = event.touches[0];
    this.touchX = ((touch.clientX - rect.left) / rect.width) * this.canvas.width;
    this.touchY = ((touch.clientY - rect.top) / rect.height) * this.canvas.height;
    this.mouseX = this.touchX;
    this.mouseY = this.touchY;
  }

  // Movement vector from WASD / arrows, normalized.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const len = Math.hypot(x, y);
    return { x: x / len, y: y / len };
  }

  firing() {
    return this.mouseDown || this.keys.has('Space') || this.touching;
  }

  dashing() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  // True once for a key pressed since the last check, then consumed.
  consume(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  consumeAny(codes) {
    return codes.some((code) => this.consume(code));
  }

  endFrame() {
    this.pressed.clear();
  }
}
