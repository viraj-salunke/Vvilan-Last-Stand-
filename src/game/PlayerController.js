import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

export class PlayerController {
  constructor(camera, domElement, collisionWorld, input, audio) {
    this.camera = camera;
    this.domElement = domElement;
    this.world = collisionWorld;
    this.input = input;
    this.audio = audio;

    // Hierarchy: playerHead -> aimNode (PointerLockControls) -> camera
    this.playerHead = new THREE.Group();
    this.aimNode = new THREE.Group();
    this.playerHead.add(this.aimNode);
    this.aimNode.add(this.camera);

    this.controls = new PointerLockControls(this.aimNode, domElement);
    this.controls.pointerSpeed = 1.0;
    this.pointerLockFailed = false;
    this._draggingLook = false;
    this._lastDragX = 0;
    this._lastDragY = 0;

    document.addEventListener('pointerlockerror', () => {
      this.pointerLockFailed = true;
    });

    domElement.addEventListener('mousemove', (e) => {
      if (!this.pointerLockFailed || this.controls.isLocked) return;
      if ((e.buttons & 1) === 0 && (e.buttons & 2) === 0) return;
      const dx = e.movementX || (e.clientX - this._lastDragX);
      const dy = e.movementY || (e.clientY - this._lastDragY);
      this._lastDragX = e.clientX;
      this._lastDragY = e.clientY;
      this._eulerTmp.setFromQuaternion(this.aimNode.quaternion, 'YXZ');
      this._eulerTmp.y -= dx * 0.0025 * this.controls.pointerSpeed;
      this._eulerTmp.x = Math.max(-1.45, Math.min(1.45, this._eulerTmp.x - dy * 0.0025 * this.controls.pointerSpeed));
      this.aimNode.quaternion.setFromEuler(this._eulerTmp);
    });

    // Physical state
    this.pos = new THREE.Vector3(0, 0, 0); // feet position
    this.vel = new THREE.Vector3(0, 0, 0);
    this.radius = 0.42;
    this.standHeight = 1.78;
    this.crouchHeight = 1.08;
    this.currentHeight = this.standHeight;
    this.eyeOffset = 0.14;

    this.grounded = true;
    this.coyoteTimer = 0;
    this.crouched = false;
    this.sprinting = false;
    this.ads = false;
    this.leanTarget = 0;
    this.leanCurrent = 0;
    this.touchAimSlowdown = 1.0;

    // Feel & juice
    this.bobTime = 0;
    this.footstepTimer = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.shakeAmount = 0;
    this.landDip = 0;
    this.baseFov = 76;
    this.currentFov = 76;
    this.sensitivity = 1.0;

    // Combat stats
    this.maxHealth = 100;
    this.health = 100;
    this.maxArmor = 50;
    this.armor = 50;
    this.grenades = 2;
    this.alive = true;
    this.damageFlash = 0;
    this.healFlash = 0;

    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._wishDir = new THREE.Vector3();
    this._eulerTmp = new THREE.Euler(0, 0, 0, 'YXZ');
  }

  attachToScene(scene) {
    scene.add(this.playerHead);
  }

  reset(spawnPos, yaw = 0) {
    this.pos.copy(spawnPos);
    this.vel.set(0, 0, 0);
    this.currentHeight = this.standHeight;
    this.crouched = false;
    this.sprinting = false;
    this.ads = false;
    this.leanCurrent = 0;
    this.leanTarget = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.shakeAmount = 0;
    this.landDip = 0;
    this.health = this.maxHealth;
    this.armor = this.maxArmor;
    this.alive = true;
    this.damageFlash = 0;
    this.healFlash = 0;

    this._eulerTmp.set(0, yaw, 0, 'YXZ');
    this.aimNode.quaternion.setFromEuler(this._eulerTmp);
    this._right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    this.camera.rotation.set(0, 0, 0, 'YXZ');
    this.camera.position.set(0, 0, 0);
    this._syncHeadTransform();
  }

  setSettings(settings) {
    this.sensitivity = settings.sensitivity ?? 1.0;
    this.baseFov = settings.fov ?? 76;
  }

  addRecoil(pitchKick, yawKick) {
    this.recoilPitch += pitchKick;
    this.recoilYaw += yawKick;
    // Slight permanent upward climb on aimNode so full-auto requires real mouse control
    this._eulerTmp.setFromQuaternion(this.aimNode.quaternion, 'YXZ');
    this._eulerTmp.x = Math.min(Math.PI * 0.47, this._eulerTmp.x + pitchKick * 0.32);
    this._eulerTmp.y += yawKick * 0.35;
    this.aimNode.quaternion.setFromEuler(this._eulerTmp);
  }

  addShake(amount) {
    this.shakeAmount = Math.min(0.18, this.shakeAmount + amount);
  }

  takeDamage(amount) {
    if (!this.alive) return;
    let remaining = amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, remaining * 0.55);
      this.armor = Math.max(0, this.armor - absorbed);
      remaining -= absorbed;
    }
    this.health = Math.max(0, this.health - remaining);
    this.damageFlash = 1.0;
    this.addShake(0.065);
    this.audio.playPlayerDamage();

    if (this.health <= 0) {
      this.alive = false;
    }
  }

  heal(healthAmt, armorAmt = 0) {
    this.health = Math.min(this.maxHealth, this.health + healthAmt);
    this.armor = Math.min(this.maxArmor, this.armor + armorAmt);
    this.healFlash = 1.0;
  }

  getEyeWorldPosition(out = new THREE.Vector3()) {
    return this.camera.getWorldPosition(out);
  }

  getAimWorldDirection(out = new THREE.Vector3()) {
    return this.camera.getWorldDirection(out).normalize();
  }

  getMoveSpeedRatio() {
    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    return Math.min(1.5, horizSpeed / 7.2);
  }

  update(dt, weaponAdsFovMult = 1.0) {
    if (!this.alive) return;

    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
    this.healFlash = Math.max(0, this.healFlash - dt * 2.4);

    // Crouch toggle or hold (C toggles, ControlLeft holds)
    if (this.input.wasPressed('KeyC')) {
      this.crouched = !this.crouched;
    }
    const wantCrouch = this.crouched || this.input.isDown('ControlLeft');
    const targetH = wantCrouch ? this.crouchHeight : this.standHeight;
    this.currentHeight = THREE.MathUtils.lerp(this.currentHeight, targetH, Math.min(1, dt * 14));

    // ADS (Right Mouse Button or Mobile Touch Toggle)
    this.ads = (this.controls.isLocked && this.input.isMouseDown(2)) || !!this.input.virtualAdsToggled;
    const adsScale = this.ads ? Math.max(0.35, weaponAdsFovMult) : 1.0;
    this.controls.pointerSpeed = this.sensitivity * adsScale;

    // Apply mobile touch look drag
    const touchLook = this.input.consumeTouchLook();
    if (touchLook.dx !== 0 || touchLook.dy !== 0) {
      const tSpeed = 0.0042 * this.sensitivity * adsScale * this.touchAimSlowdown;
      this._eulerTmp.setFromQuaternion(this.aimNode.quaternion, 'YXZ');
      this._eulerTmp.y -= touchLook.dx * tSpeed;
      this._eulerTmp.x = Math.max(-1.45, Math.min(1.45, this._eulerTmp.x - touchLook.dy * tSpeed));
      this.aimNode.quaternion.setFromEuler(this._eulerTmp);
    }

    // Lean (Q left, E right)
    let rawLean = 0;
    if (this.input.isDown('KeyQ')) rawLean -= 1;
    if (this.input.isDown('KeyE')) rawLean += 1;
    this.leanTarget = rawLean;
    this.leanCurrent = THREE.MathUtils.lerp(this.leanCurrent, this.leanTarget, Math.min(1, dt * 13));

    // Movement axes from aimNode yaw (XZ plane)
    this._eulerTmp.setFromQuaternion(this.aimNode.quaternion, 'YXZ');
    const yaw = this._eulerTmp.y;
    this._forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    this._right.set(Math.cos(yaw), 0, -Math.sin(yaw));

    let moveF = this.input.touchMoveY || 0;
    let moveR = this.input.touchMoveX || 0;
    if (this.input.isDown('KeyW') || this.input.isDown('ArrowUp')) moveF += 1;
    if (this.input.isDown('KeyS') || this.input.isDown('ArrowDown')) moveF -= 1;
    if (this.input.isDown('KeyD') || this.input.isDown('ArrowRight')) moveR += 1;
    if (this.input.isDown('KeyA') || this.input.isDown('ArrowLeft')) moveR -= 1;

    this._wishDir.set(0, 0, 0);
    if (Math.abs(moveF) > 0.01 || Math.abs(moveR) > 0.01) {
      this._wishDir.addScaledVector(this._forward, moveF);
      this._wishDir.addScaledVector(this._right, moveR);
      if (this._wishDir.lengthSq() > 1) {
        this._wishDir.normalize();
      }
    }

    const movingForward = moveF > 0.15;
    this.sprinting =
      (this.input.isDown('ShiftLeft') || this.input.touchSprint) &&
      movingForward &&
      !wantCrouch &&
      !this.ads &&
      this._wishDir.lengthSq() > 0.08;

    const maxSpeed = wantCrouch ? 4.0 : this.sprinting ? 10.6 : this.ads ? 4.8 : 7.3;
    const accel = this.grounded ? 56 : 16;
    const friction = this.grounded ? 11.5 : 1.2;

    // Apply friction
    const speed = Math.hypot(this.vel.x, this.vel.z);
    if (speed > 0.001) {
      const drop = speed * friction * dt;
      const newSpeed = Math.max(0, speed - drop) / speed;
      this.vel.x *= newSpeed;
      this.vel.z *= newSpeed;
    }

    // Apply acceleration
    if (this._wishDir.lengthSq() > 0) {
      this.vel.x += this._wishDir.x * accel * dt;
      this.vel.z += this._wishDir.z * accel * dt;
      const newHoriz = Math.hypot(this.vel.x, this.vel.z);
      if (newHoriz > maxSpeed) {
        const scale = maxSpeed / newHoriz;
        this.vel.x *= scale;
        this.vel.z *= scale;
      }
    }

    // Jump + coyote time
    if (this.grounded) {
      this.coyoteTimer = 0.11;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.input.wasPressed('Space') && this.coyoteTimer > 0) {
      this.vel.y = 7.6;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.crouched = false;
      this.audio.playFootstep(true, false);
    }

    // Gravity
    const wasGrounded = this.grounded;
    const prevVelY = this.vel.y;
    this.vel.y -= 21.5 * dt;

    this.grounded = this.world.moveEntity(this.pos, this.vel, this.radius, this.currentHeight, dt);

    if (!wasGrounded && this.grounded && prevVelY < -4) {
      this.landDip = Math.min(0.16, Math.abs(prevVelY) * 0.014);
      this.audio.playFootstep(false, false);
    }

    // Headbob & Footsteps
    const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded && horizSpeed > 0.8) {
      const bobRate = this.sprinting ? 14 : wantCrouch ? 7 : 10.5;
      this.bobTime += dt * bobRate;
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.audio.playFootstep(this.sprinting, wantCrouch);
        this.footstepTimer = this.sprinting ? 0.31 : wantCrouch ? 0.56 : 0.42;
      }
    } else {
      this.footstepTimer = 0.08;
    }

    // Spring recovery for recoil, shake, landDip, FOV
    this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, Math.min(1, dt * 16));
    this.recoilYaw = THREE.MathUtils.lerp(this.recoilYaw, 0, Math.min(1, dt * 16));
    this.shakeAmount = THREE.MathUtils.lerp(this.shakeAmount, 0, Math.min(1, dt * 12));
    this.landDip = THREE.MathUtils.lerp(this.landDip, 0, Math.min(1, dt * 14));

    const targetFov = this.ads
      ? this.baseFov * weaponAdsFovMult
      : this.sprinting
      ? this.baseFov + 7
      : this.baseFov;
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, Math.min(1, dt * 14));
    if (Math.abs(this.camera.fov - this.currentFov) > 0.02) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    this._syncHeadTransform(horizSpeed);
  }

  _syncHeadTransform(horizSpeed = 0) {
    const eyeY = this.pos.y + this.currentHeight - this.eyeOffset - this.landDip;
    const bobAmp = this.grounded && horizSpeed > 0.8 ? (this.ads ? 0.012 : this.sprinting ? 0.065 : 0.036) : 0.004;
    const bobY = Math.sin(this.bobTime) * bobAmp;
    const bobX = Math.cos(this.bobTime * 0.5) * bobAmp * 0.55;

    // Lateral lean check so camera doesn't clip through walls
    const leanDist = this.leanCurrent * 0.44;
    let safeLean = leanDist;
    if (Math.abs(leanDist) > 0.02) {
      const testPt = new THREE.Vector3(
        this.pos.x + this._right.x * leanDist,
        eyeY,
        this.pos.z + this._right.z * leanDist
      );
      if (this.world.isPointBlocked(testPt, 0.25)) {
        safeLean *= 0.2;
      }
    }

    this.playerHead.position.set(
      this.pos.x + this._right.x * safeLean,
      eyeY + bobY,
      this.pos.z + this._right.z * safeLean
    );

    const shakeX = (Math.random() - 0.5) * this.shakeAmount;
    const shakeY = (Math.random() - 0.5) * this.shakeAmount;
    this.camera.position.set(bobX + shakeX * 0.25, shakeY * 0.25, 0);
    this.camera.rotation.set(
      this.recoilPitch + shakeX,
      this.recoilYaw + shakeY,
      -this.leanCurrent * 0.16 + shakeY * 0.5,
      'YXZ'
    );
  }
}
