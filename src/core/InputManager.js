export class InputManager {
  constructor() {
    this.keys = new Set();
    this.justPressed = new Set();
    this.mouseButtons = new Set();
    this.mouseJustPressed = new Set();
    this.wheelDelta = 0;

    // Virtual / Touch inputs unified cleanly alongside keyboard & mouse
    this.virtualKeys = new Set();
    this.virtualJustPressed = new Set();
    this.virtualFireDown = false;
    this.virtualFireJustPressed = false;
    this.virtualAdsToggled = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprint = false;
    this.touchLookDX = 0;
    this.touchLookDY = 0;

    this._onKeyDown = (e) => {
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onMouseDown = (e) => {
      if (!this.mouseButtons.has(e.button)) {
        this.mouseJustPressed.add(e.button);
      }
      this.mouseButtons.add(e.button);
    };

    this._onMouseUp = (e) => {
      this.mouseButtons.delete(e.button);
    };

    this._onWheel = (e) => {
      this.wheelDelta += Math.sign(e.deltaY);
    };

    this._onBlur = () => {
      this.clearAll();
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('wheel', this._onWheel, { passive: true });
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  clearAll() {
    this.keys.clear();
    this.justPressed.clear();
    this.mouseButtons.clear();
    this.mouseJustPressed.clear();
    this.virtualKeys.clear();
    this.virtualJustPressed.clear();
    this.virtualFireDown = false;
    this.virtualFireJustPressed = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprint = false;
    this.touchLookDX = 0;
    this.touchLookDY = 0;
  }

  setVirtualKey(code, down) {
    if (down) {
      if (!this.virtualKeys.has(code)) {
        this.virtualJustPressed.add(code);
      }
      this.virtualKeys.add(code);
    } else {
      this.virtualKeys.delete(code);
    }
  }

  triggerVirtualPress(code) {
    this.virtualJustPressed.add(code);
  }

  setVirtualFire(down) {
    if (down && !this.virtualFireDown) {
      this.virtualFireJustPressed = true;
    }
    this.virtualFireDown = !!down;
  }

  addTouchLook(dx, dy) {
    this.touchLookDX += dx;
    this.touchLookDY += dy;
  }

  consumeTouchLook() {
    const dx = this.touchLookDX;
    const dy = this.touchLookDY;
    this.touchLookDX = 0;
    this.touchLookDY = 0;
    return { dx, dy };
  }

  isDown(code) {
    return this.keys.has(code) || this.virtualKeys.has(code);
  }

  wasPressed(code) {
    return this.justPressed.has(code) || this.virtualJustPressed.has(code);
  }

  isMouseDown(btn = 0) {
    if (btn === 0 && this.virtualFireDown) return true;
    return this.mouseButtons.has(btn);
  }

  wasMousePressed(btn = 0) {
    if (btn === 0 && this.virtualFireJustPressed) return true;
    return this.mouseJustPressed.has(btn);
  }

  consumeWheel() {
    const d = this.wheelDelta;
    this.wheelDelta = 0;
    return d;
  }

  endFrame() {
    this.justPressed.clear();
    this.mouseJustPressed.clear();
    this.virtualJustPressed.clear();
    this.virtualFireJustPressed = false;
    this.wheelDelta = 0;
    this.touchLookDX = 0;
    this.touchLookDY = 0;
  }
}
