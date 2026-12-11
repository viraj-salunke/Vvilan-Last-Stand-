// Multi-touch virtual joystick, look pad, aim-while-firing, and action buttons for mobile browsers
export class TouchControls {
  constructor(input) {
    this.input = input;
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches);

    this.mode = 'auto'; // 'auto' | 'on' | 'off'
    this.enabled = this.isTouchDevice;

    this.rootEl = document.getElementById('touch-controls');
    this.lookZone = document.getElementById('touch-look-zone');
    this.moveZone = document.getElementById('touch-move-zone');
    this.stickBase = document.getElementById('touch-stick-base');
    this.stickKnob = document.getElementById('touch-stick-knob');
    this.sprintTag = document.getElementById('touch-sprint-tag');

    this.fireBase = document.getElementById('touch-fire-base');
    this.btnFire = document.getElementById('btn-touch-fire');
    this.btnFireLeft = document.getElementById('btn-touch-fire-left');
    this.btnAds = document.getElementById('btn-touch-ads');
    this.btnJump = document.getElementById('btn-touch-jump');
    this.btnCrouch = document.getElementById('btn-touch-crouch');
    this.btnReload = document.getElementById('btn-touch-reload');
    this.btnGrenade = document.getElementById('btn-touch-grenade');
    this.btnWeapon = document.getElementById('btn-touch-weapon');
    this.btnInteract = document.getElementById('btn-touch-interact');
    this.btnInteractFill = document.getElementById('btn-touch-interact-fill');
    this.btnInteractLabel = document.getElementById('btn-touch-interact-label');

    this.moveTouchId = null;
    this.moveOriginX = 0;
    this.moveOriginY = 0;

    this.lookTouchId = null;
    this.lookLastX = 0;
    this.lookLastY = 0;

    this.fireTouchId = null;
    this.fireLeftTouchId = null;
    this.fireOriginX = 0;
    this.fireOriginY = 0;
    this.fireLastX = 0;
    this.fireLastY = 0;
    this._lastVibrateMs = 0;
    this._lastInteractLabel = '';
    this._lastInteractPct = -1;
    this._clearInteractHold = null;

    this._wireEvents();
    this.syncVisibility();
  }

  vibrateFire(weaponId) {
    if ((!this.enabled && !this.isTouchDevice) || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    const now = performance.now();
    if (now - this._lastVibrateMs < 35) return;
    this._lastVibrateMs = now;

    const durations = {
      pistol: 24,
      smg: 14,
      ar: 18,
      shotgun: 52,
      sniper: 56,
      lmg: 20,
      heavy: 28,
      burst: 16,
      rocket: 65,
      rail: 52
    };
    const ms = durations[weaponId] || 20;
    try {
      navigator.vibrate(ms);
    } catch {}
  }

  setMode(mode) {
    this.mode = mode || 'auto';
    if (this.mode === 'on') this.enabled = true;
    else if (this.mode === 'off') this.enabled = false;
    else this.enabled = this.isTouchDevice;
    this.syncVisibility();
  }

  syncVisibility() {
    if (!this.rootEl) return;
    this.rootEl.classList.toggle('hidden', !this.enabled);
    document.body.classList.toggle('touch-active', this.enabled);
  }

  resetTouches() {
    this.moveTouchId = null;
    this.lookTouchId = null;
    this.fireTouchId = null;
    this.fireLeftTouchId = null;
    this.input.setVirtualFire(false);
    this.input.setVirtualKey('KeyF', false);
    this.input.setVirtualKey('KeyQ', false);
    this.input.setVirtualKey('KeyE', false);
    this.input.touchMoveX = 0;
    this.input.touchMoveY = 0;
    this.input.touchSprint = false;
    this.stickBase?.classList.remove('active');
    this.sprintTag?.classList.add('hidden');
    if (this.stickKnob) this.stickKnob.style.transform = 'translate3d(0px, 0px, 0)';
    this.btnFire?.classList.remove('active');
    this.btnFireLeft?.classList.remove('active');
    this.fireBase?.classList.remove('active');
    if (this.btnFire) this.btnFire.style.transform = '';
    if (this._clearInteractHold) this._clearInteractHold();
  }

  _wireEvents() {
    if (!this.rootEl) return;

    // Auto-enable touch controls if user touches screen while in 'auto' mode
    window.addEventListener(
      'touchstart',
      () => {
        if (!this.isTouchDevice) {
          this.isTouchDevice = true;
          if (this.mode === 'auto') {
            this.enabled = true;
            this.syncVisibility();
          }
        }
      },
      { passive: true }
    );

    // Virtual Joystick (left thumb)
    const maxRadius = 46;
    const updateStick = (tx, ty) => {
      let dx = tx - this.moveOriginX;
      let dy = ty - this.moveOriginY;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      this.stickKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;

      const nx = dx / maxRadius;
      const ny = -dy / maxRadius; // up is positive forward
      const mag = Math.hypot(nx, ny);
      if (mag < 0.14) {
        this.input.touchMoveX = 0;
        this.input.touchMoveY = 0;
        this.input.touchSprint = false;
        this.sprintTag.classList.add('hidden');
      } else {
        this.input.touchMoveX = nx;
        this.input.touchMoveY = ny;
        this.input.touchSprint = ny > 0.78;
        this.sprintTag.classList.toggle('hidden', !this.input.touchSprint);
      }
    };

    this.moveZone.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        if (this.moveTouchId !== null) return;
        const t = e.changedTouches[0];
        this.moveTouchId = t.identifier;
        const rect = this.stickBase.getBoundingClientRect();
        this.moveOriginX = rect.left + rect.width * 0.5;
        this.moveOriginY = rect.top + rect.height * 0.5;
        this.stickBase.classList.add('active');
        updateStick(t.clientX, t.clientY);
      },
      { passive: false }
    );

    this.moveZone.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === this.moveTouchId) {
            updateStick(t.clientX, t.clientY);
          }
        }
      },
      { passive: false }
    );

    const endMove = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.moveTouchId) {
          this.moveTouchId = null;
          this.input.touchMoveX = 0;
          this.input.touchMoveY = 0;
          this.input.touchSprint = false;
          this.stickBase.classList.remove('active');
          this.sprintTag.classList.add('hidden');
          this.stickKnob.style.transform = 'translate3d(0px, 0px, 0)';
        }
      }
    };
    this.moveZone.addEventListener('touchend', endMove, { passive: false });
    this.moveZone.addEventListener('touchcancel', endMove, { passive: false });

    // Right-Side Look Drag Pad
    this.lookZone.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        if (this.lookTouchId !== null) return;
        const t = e.changedTouches[0];
        this.lookTouchId = t.identifier;
        this.lookLastX = t.clientX;
        this.lookLastY = t.clientY;
      },
      { passive: false }
    );

    this.lookZone.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === this.lookTouchId) {
            const dx = t.clientX - this.lookLastX;
            const dy = t.clientY - this.lookLastY;
            this.lookLastX = t.clientX;
            this.lookLastY = t.clientY;
            this.input.addTouchLook(dx, dy);
          }
        }
      },
      { passive: false }
    );

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) this.lookTouchId = null;
      }
    };
    this.lookZone.addEventListener('touchend', endLook, { passive: false });
    this.lookZone.addEventListener('touchcancel', endLook, { passive: false });

    // Primary Fire Joystick (PUBG-style movable fire button + aim-while-firing)
    const maxFireRadius = 30;
    this.btnFire.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.fireTouchId !== null) return;
        const t = e.changedTouches[0];
        this.fireTouchId = t.identifier;
        this.fireOriginX = t.clientX;
        this.fireOriginY = t.clientY;
        this.fireLastX = t.clientX;
        this.fireLastY = t.clientY;
        this.input.setVirtualFire(true);
        this.btnFire.classList.add('active');
        this.fireBase?.classList.add('active');
        this.btnFire.style.transform = 'scale(0.94)';
      },
      { passive: false }
    );

    this.btnFire.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        for (const t of e.changedTouches) {
          if (t.identifier === this.fireTouchId) {
            const dx = t.clientX - this.fireLastX;
            const dy = t.clientY - this.fireLastY;
            this.fireLastX = t.clientX;
            this.fireLastY = t.clientY;
            this.input.addTouchLook(dx, dy);

            let ox = t.clientX - this.fireOriginX;
            let oy = t.clientY - this.fireOriginY;
            const dist = Math.hypot(ox, oy);
            if (dist > maxFireRadius) {
              ox = (ox / dist) * maxFireRadius;
              oy = (oy / dist) * maxFireRadius;
            }
            this.btnFire.style.transform = `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0) scale(0.94)`;
          }
        }
      },
      { passive: false }
    );

    const endFire = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.fireTouchId) {
          this.fireTouchId = null;
          this.input.setVirtualFire(this.fireLeftTouchId !== null);
          this.btnFire.classList.remove('active');
          this.fireBase?.classList.remove('active');
          this.btnFire.style.transform = '';
        }
      }
    };
    this.btnFire.addEventListener('touchend', endFire, { passive: false });
    this.btnFire.addEventListener('touchcancel', endFire, { passive: false });

    // Secondary Smaller Left-Side Fire Button (PUBG-style left fire button)
    if (this.btnFireLeft) {
      this.btnFireLeft.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.fireLeftTouchId !== null) return;
          this.fireLeftTouchId = e.changedTouches[0].identifier;
          this.input.setVirtualFire(true);
          this.btnFireLeft.classList.add('active');
        },
        { passive: false }
      );
      const endFireLeft = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.fireLeftTouchId) {
            this.fireLeftTouchId = null;
            this.input.setVirtualFire(this.fireTouchId !== null);
            this.btnFireLeft.classList.remove('active');
          }
        }
      };
      this.btnFireLeft.addEventListener('touchend', endFireLeft, { passive: false });
      this.btnFireLeft.addEventListener('touchcancel', endFireLeft, { passive: false });
    }

    // Tap / Hold Helpers
    const bindTap = (el, onTap) => {
      el.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          onTap();
        },
        { passive: false }
      );
    };

    const bindHoldKey = (el, code) => {
      let holdTouchId = null;
      let mouseHolding = false;

      const startHold = () => {
        this.input.setVirtualKey(code, true);
        el.classList.add('active');
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try { navigator.vibrate(14); } catch {}
        }
      };

      const stopHold = () => {
        holdTouchId = null;
        mouseHolding = false;
        this.input.setVirtualKey(code, false);
        el.classList.remove('active');
      };

      this._clearInteractHold = stopHold;

      el.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (holdTouchId !== null) return;
          holdTouchId = e.changedTouches[0].identifier;
          startHold();
        },
        { passive: false }
      );

      el.addEventListener(
        'touchmove',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
        },
        { passive: false }
      );

      const releaseTouch = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (holdTouchId === null) return;
        for (const t of e.changedTouches) {
          if (t.identifier === holdTouchId) {
            stopHold();
            break;
          }
        }
      };
      el.addEventListener('touchend', releaseTouch, { passive: false });
      el.addEventListener('touchcancel', releaseTouch, { passive: false });

      // Mouse fallback for DevTools testing / hybrid devices
      el.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        mouseHolding = true;
        startHold();
      });
      const releaseMouse = () => {
        if (mouseHolding) stopHold();
      };
      el.addEventListener('mouseup', releaseMouse);
      el.addEventListener('mouseleave', releaseMouse);
    };

    bindTap(this.btnAds, () => {
      this.input.virtualAdsToggled = !this.input.virtualAdsToggled;
    });
    bindTap(this.btnJump, () => this.input.triggerVirtualPress('Space'));
    bindTap(this.btnCrouch, () => this.input.triggerVirtualPress('KeyC'));
    bindTap(this.btnReload, () => this.input.triggerVirtualPress('KeyR'));
    bindTap(this.btnGrenade, () => this.input.triggerVirtualPress('KeyG'));
    bindTap(this.btnWeapon, () => {
      this.input.wheelDelta += 1;
    });

    bindHoldKey(this.btnInteract, 'KeyF');
  }

  updateHudState({ player, promptItem, hasDialogue }) {
    if (!this.enabled) return;
    this.btnAds.classList.toggle('active', this.input.virtualAdsToggled);
    this.btnCrouch.classList.toggle('active', player.crouched);
    this.btnGrenade.textContent = `FRAG (${player.grenades})`;

    const showInteract = !!(promptItem || hasDialogue);
    this.btnInteract.classList.toggle('hidden', !showInteract);
    if (!showInteract) {
      if (this._clearInteractHold) this._clearInteractHold();
      if (this._lastInteractPct !== 0 && this.btnInteractFill) {
        this._lastInteractPct = 0;
        this.btnInteractFill.style.width = '0%';
      }
      return;
    }

    let nextLabel = '';
    let nextPct = 0;
    if (promptItem) {
      nextLabel = promptItem.holdTime > 0 ? `HOLD: ${promptItem.label}` : promptItem.label;
      nextPct = promptItem.holdTime > 0 ? Math.min(100, Math.max(0, Math.round((promptItem.progress || 0) * 100))) : 0;
    } else if (hasDialogue) {
      nextLabel = 'NEXT LINE';
    }

    if (nextLabel !== this._lastInteractLabel) {
      this._lastInteractLabel = nextLabel;
      const target = this.btnInteractLabel || this.btnInteract;
      target.textContent = nextLabel;
    }
    if (nextPct !== this._lastInteractPct && this.btnInteractFill) {
      this._lastInteractPct = nextPct;
      this.btnInteractFill.style.width = `${nextPct}%`;
    }
  }
}
