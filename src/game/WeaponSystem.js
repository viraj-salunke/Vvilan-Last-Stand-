import * as THREE from 'three';
import { WEAPONS, WEAPON_ORDER } from './WeaponData.js';

export class WeaponSystem {
  constructor(scene, player, collisionWorld, particles, audio) {
    this.scene = scene;
    this.player = player;
    this.world = collisionWorld;
    this.particles = particles;
    this.audio = audio;

    this.unlockedIds = ['pistol'];
    this.ammoState = {};
    this._initAmmoState();

    this.currentId = 'pistol';
    this.fireTimer = 0;
    this.burstRemaining = 0;
    this.burstTimer = 0;
    this.reloading = false;
    this.reloadProgress = 0;
    this.reloadMidPlayed = false;
    this.autoReloadTimer = 0;
    this.equipProgress = 1;

    // Viewmodel rig attached to camera
    this.vmHolder = new THREE.Group();
    this.player.camera.add(this.vmHolder);

    this.weaponMesh = null;
    this.muzzleFlash = null;
    this.muzzleTip = new THREE.Object3D();

    this.kickZ = 0;
    this.kickPitch = 0;
    this.flashTimer = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.currentSpread = 0.01;

    // Active projectiles (rockets + grenades)
    this.projectiles = [];
    this.grenadeTimer = 0;

    // Callbacks wired by GameApp
    this.onHitEnemy = null; // (enemy, dmg, isHeadshot, hitPoint) => void
    this.onExplode = null;  // (pos, radius, maxDmg, fromPlayer) => void
    this.onShotFired = null;

    this._raycaster = new THREE.Raycaster();
    this._buildViewmodel(this.currentId);
  }

  _initAmmoState() {
    for (const id of WEAPON_ORDER) {
      const def = WEAPONS[id];
      this.ammoState[id] = {
        mag: def.magSize,
        reserve: def.startReserve
      };
    }
  }

  resetForCampaign(unlockedList = ['pistol']) {
    this.unlockedIds = [...unlockedList];
    this._initAmmoState();
    this.currentId = this.unlockedIds[0] || 'pistol';
    this.reloading = false;
    this.burstRemaining = 0;
    this.fireTimer = 0;
    this.clearProjectiles();
    this._buildViewmodel(this.currentId);
  }

  refillAmmoForMission() {
    for (const id of this.unlockedIds) {
      const def = WEAPONS[id];
      this.ammoState[id].mag = def.magSize;
      this.ammoState[id].reserve = def.startReserve;
    }
    this.reloading = false;
    this.burstRemaining = 0;
  }

  unlockWeapon(id, autoEquip = true) {
    if (!WEAPONS[id]) return false;
    const isNew = !this.unlockedIds.includes(id);
    if (isNew) {
      // Keep canonical slot order
      this.unlockedIds = WEAPON_ORDER.filter((w) => this.unlockedIds.includes(w) || w === id);
    }
    const def = WEAPONS[id];
    this.ammoState[id].mag = def.magSize;
    this.ammoState[id].reserve = def.maxReserve;
    if (autoEquip) {
      this.equip(id);
    }
    return isNew;
  }

  addReserveAmmo(fraction = 0.5) {
    for (const id of this.unlockedIds) {
      const def = WEAPONS[id];
      if (!Number.isFinite(def.maxReserve)) continue;
      const add = Math.max(def.magSize, Math.round(def.maxReserve * fraction));
      this.ammoState[id].reserve = Math.min(def.maxReserve, this.ammoState[id].reserve + add);
    }
    this.player.grenades = Math.min(4, this.player.grenades + 1);
  }

  getCurrentDef() {
    return WEAPONS[this.currentId];
  }

  getCurrentAmmo() {
    return this.ammoState[this.currentId];
  }

  equip(id) {
    if (!this.unlockedIds.includes(id) || id === this.currentId) return;
    this.currentId = id;
    this.reloading = false;
    this.burstRemaining = 0;
    this.equipProgress = 0;
    this.audio.playReload('end');
    this._buildViewmodel(id);
  }

  cycleWeapon(dir) {
    if (this.unlockedIds.length <= 1) return;
    const idx = this.unlockedIds.indexOf(this.currentId);
    const nextIdx = (idx + dir + this.unlockedIds.length) % this.unlockedIds.length;
    this.equip(this.unlockedIds[nextIdx]);
  }

  _buildViewmodel(id) {
    while (this.vmHolder.children.length > 0) {
      this.vmHolder.remove(this.vmHolder.children[0]);
    }

    const def = WEAPONS[id];
    const gun = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({ color: def.bodyColor, roughness: 0.45, metalness: 0.65 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.4 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: def.accentColor,
      emissive: def.accentColor,
      emissiveIntensity: 0.55,
      roughness: 0.3
    });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

    // Hand / forearm silhouette
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.28), gloveMat);
    forearm.position.set(0.01, -0.1, 0.2);
    forearm.rotation.x = 0.22;
    gun.add(forearm);

    if (id === 'pistol') {
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.052, 0.25), bodyMat);
      slide.position.set(0, 0.01, -0.04);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.055), darkMat);
      grip.position.set(0, -0.055, 0.04);
      grip.rotation.x = 0.24;
      const sight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.018), accentMat);
      sight.position.set(0, 0.04, 0.06);
      gun.add(slide, grip, sight);
      this.muzzleTip.position.set(0, 0.015, -0.18);
    } else if (id === 'rocket') {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.68, 12), bodyMat);
      tube.rotation.x = Math.PI * 0.5;
      tube.position.set(0, 0.02, -0.1);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.11, 12), darkMat);
      cone.rotation.x = Math.PI * 0.5;
      cone.position.set(0, 0.02, -0.45);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.04, 12), accentMat);
      band.rotation.x = Math.PI * 0.5;
      band.position.set(0, 0.02, -0.28);
      gun.add(tube, cone, band);
      this.muzzleTip.position.set(0, 0.02, -0.52);
    } else {
      // Modular tactical rifle / SMG / shotgun / sniper / LMG / rail
      const len = id === 'sniper' || id === 'rail' ? 0.62 : id === 'smg' ? 0.34 : 0.48;
      const width = id === 'lmg' || id === 'heavy' ? 0.072 : 0.052;
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(width, 0.075, len * 0.62), bodyMat);
      receiver.position.set(0, 0, -0.04);

      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.018, len * 0.65, 8),
        darkMat
      );
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.012, -len * 0.58);

      const mag = new THREE.Mesh(
        new THREE.BoxGeometry(id === 'lmg' ? 0.095 : 0.036, id === 'shotgun' ? 0.03 : 0.13, id === 'lmg' ? 0.11 : 0.058),
        darkMat
      );
      mag.position.set(0, -0.075, -0.05);
      mag.rotation.x = -0.15;

      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.1, 0.05), darkMat);
      grip.position.set(0, -0.068, 0.08);
      grip.rotation.x = 0.28;

      const railGlow = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.012, len * 0.32), accentMat);
      railGlow.position.set(0, 0.042, -0.06);

      gun.add(receiver, barrel, mag, grip, railGlow);

      if (id === 'sniper') {
        const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.22, 10), darkMat);
        scope.rotation.x = Math.PI * 0.5;
        scope.position.set(0, 0.068, -0.04);
        gun.add(scope);
      } else if (id === 'ar' || id === 'burst' || id === 'smg') {
        // Holo sight frame
        const holo = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.028, 0.045), darkMat);
        holo.position.set(0, 0.054, 0.01);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 6), accentMat);
        dot.position.set(0, 0.056, 0.01);
        gun.add(holo, dot);
      }

      this.muzzleTip.position.set(0, 0.014, -len * 0.92);
    }

    gun.add(this.muzzleTip);

    // Muzzle flash star
    const flashGroup = new THREE.Group();
    const flashMat = new THREE.MeshBasicMaterial({
      color: def.tracerColor,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    for (let i = 0; i < 3; i++) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.06), flashMat);
      plane.rotation.z = (i * Math.PI) / 3;
      flashGroup.add(plane);
    }
    flashGroup.position.copy(this.muzzleTip.position);
    flashGroup.visible = false;
    gun.add(flashGroup);
    this.muzzleFlash = flashGroup;

    this.weaponMesh = gun;
    this.vmHolder.add(gun);
  }

  clearProjectiles() {
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
    }
    this.projectiles.length = 0;
  }

  throwGrenade() {
    if (this.player.grenades <= 0 || this.grenadeTimer > 0) return false;
    this.player.grenades -= 1;
    this.grenadeTimer = 0.7;

    const origin = this.player.getEyeWorldPosition();
    const dir = this.player.getAimWorldDirection();
    origin.addScaledVector(dir, 0.7);

    const mesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.5, metalness: 0.4 })
    );
    const ring = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    ring.position.y = 0.09;
    mesh.add(body, ring);
    mesh.position.copy(origin);
    this.scene.add(mesh);

    const vel = dir.multiplyScalar(18.5);
    vel.y += 4.2;

    this.projectiles.push({
      type: 'grenade',
      mesh,
      ring,
      vel,
      fuse: 1.55,
      damage: 220,
      radius: 7.2,
      fromPlayer: true
    });

    this.audio.playReload('start');
    return true;
  }

  startReload() {
    const def = this.getCurrentDef();
    const ammo = this.getCurrentAmmo();
    if (this.reloading) return;
    if (ammo.mag >= def.magSize) return;
    if (ammo.reserve <= 0 && Number.isFinite(ammo.reserve)) return;

    this.reloading = true;
    this.reloadProgress = 0;
    this.reloadMidPlayed = false;
    this.burstRemaining = 0;
    this.audio.playReload('start');
  }

  _finishReload() {
    const def = this.getCurrentDef();
    const ammo = this.getCurrentAmmo();
    const needed = def.magSize - ammo.mag;
    if (!Number.isFinite(ammo.reserve)) {
      ammo.mag = def.magSize;
    } else {
      const take = Math.min(needed, ammo.reserve);
      ammo.mag += take;
      ammo.reserve -= take;
    }
    this.reloading = false;
    this.reloadProgress = 0;
    this.audio.playReload('end');
  }

  update(dt, input, locked, enemyMeshes, opts = {}) {
    this.fireTimer = Math.max(0, this.fireTimer - dt);
    this.grenadeTimer = Math.max(0, this.grenadeTimer - dt);
    this.equipProgress = Math.min(1, this.equipProgress + dt * 5.2);

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0 && this.muzzleFlash) {
        this.muzzleFlash.visible = false;
      }
    }

    // Weapon slot keys 1-9, 0 and mouse wheel
    if (locked) {
      const wheel = input.consumeWheel();
      if (wheel !== 0) {
        this.cycleWeapon(wheel > 0 ? 1 : -1);
      }

      for (let slot = 1; slot <= 9; slot++) {
        if (input.wasPressed(`Digit${slot}`)) {
          const match = WEAPON_ORDER.find((id) => WEAPONS[id].slot === slot);
          if (match) this.equip(match);
        }
      }
      if (input.wasPressed('Digit0')) {
        this.equip('rail');
      }

      if (input.wasPressed('KeyR')) {
        this.startReload();
      }

      if (input.wasPressed('KeyG')) {
        this.throwGrenade();
      }
    } else {
      input.consumeWheel();
    }

    const def = this.getCurrentDef();
    const ammo = this.getCurrentAmmo();

    // Reloading state
    if (this.autoReloadTimer > 0) {
      this.autoReloadTimer -= dt;
      if (this.autoReloadTimer <= 0 && !this.reloading && ammo.mag === 0) {
        this.startReload();
      }
    }

    if (this.reloading) {
      this.reloadProgress += dt / def.reloadTime;
      if (!this.reloadMidPlayed && this.reloadProgress >= 0.5) {
        this.reloadMidPlayed = true;
        this.audio.playUiBlip(540);
      }
      if (this.reloadProgress >= 1) {
        this._finishReload();
      }
    }

    // Optional mobile aim-friction & Auto-Fire check
    let autoFireOnTarget = false;
    if (locked && opts.touchAssist && enemyMeshes.length > 0) {
      const eye = this.player.getEyeWorldPosition();
      const dir = this.player.getAimWorldDirection();
      const wallD = this.world.raycast(eye, dir, Math.min(90, def.range));
      this._raycaster.set(eye, dir);
      this._raycaster.far = wallD;
      const aimHits = this._raycaster.intersectObjects(enemyMeshes, false);
      const onTarget = aimHits.length > 0 && aimHits[0].object.userData.enemy?.alive;
      this.player.touchAimSlowdown = onTarget ? 0.56 : 1.0;
      if (opts.autoFire && onTarget && def.projectile !== 'rocket') {
        autoFireOnTarget = true;
      }
    } else {
      this.player.touchAimSlowdown = 1.0;
    }

    // Firing logic (semi / auto / burst)
    if (locked && !this.reloading && this.equipProgress > 0.65) {
      if (this.burstRemaining > 0) {
        this.burstTimer -= dt;
        if (this.burstTimer <= 0) {
          this._fireRound(enemyMeshes);
          this.burstRemaining -= 1;
          this.burstTimer = 60 / def.rpm;
          if (this.burstRemaining === 0) {
            this.fireTimer = def.burstCooldown || 0.3;
          }
        }
      } else {
        const triggerHeld =
          autoFireOnTarget ||
          input.virtualFireDown ||
          (def.fireMode === 'auto' ? input.isMouseDown(0) : input.wasMousePressed(0));
        if (triggerHeld && this.fireTimer <= 0) {
          if (ammo.mag > 0) {
            if (def.fireMode === 'burst') {
              this._fireRound(enemyMeshes);
              this.burstRemaining = Math.min((def.burstCount || 3) - 1, ammo.mag);
              this.burstTimer = 60 / def.rpm;
            } else {
              this._fireRound(enemyMeshes);
              this.fireTimer = 60 / def.rpm;
            }
          } else {
            this.audio.playDryFire();
            this.fireTimer = 0.25;
            this.startReload();
          }
        }
      }
    }

    // Update projectiles (rockets & grenades)
    this._updateProjectiles(dt, enemyMeshes);

    // Update viewmodel transform, sway, recoil recovery, sniper scope visibility
    this._updateViewmodel(dt);
  }

  _fireRound(enemyMeshes) {
    const def = this.getCurrentDef();
    const ammo = this.getCurrentAmmo();
    if (ammo.mag <= 0) return;

    ammo.mag -= 1;
    this.audio.playGunshot(def.id, 1.0);
    if (this.onShotFired) this.onShotFired();

    // Kick & muzzle flash
    this.kickZ = Math.min(0.14, this.kickZ + (def.id === 'shotgun' || def.id === 'sniper' ? 0.11 : 0.055));
    this.kickPitch = Math.min(0.28, this.kickPitch + def.recoilPitch * 2.2);
    const yawRand = (Math.random() - 0.5) * 2 * def.recoilYaw;
    const adsScale = this.player.ads ? 0.65 : 1.0;
    this.player.addRecoil(def.recoilPitch * adsScale, yawRand * adsScale);

    if (this.muzzleFlash && !(def.hasScope && this.player.ads)) {
      this.muzzleFlash.visible = true;
      this.muzzleFlash.rotation.z = Math.random() * Math.PI;
      const s = def.id === 'shotgun' || def.id === 'sniper' ? 1.5 : 1.0;
      this.muzzleFlash.scale.setScalar(s);
      this.flashTimer = 0.045;
    }

    const muzzleWorld = new THREE.Vector3();
    this.muzzleTip.getWorldPosition(muzzleWorld);
    this.particles.spawnFlashLight(muzzleWorld, def.tracerColor, 18, 12, 0.06);

    if (def.id !== 'rocket' && def.id !== 'rail') {
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.player.camera.getWorldQuaternion(new THREE.Quaternion()));
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.player.camera.getWorldQuaternion(new THREE.Quaternion()));
      this.particles.spawnShellCasing(muzzleWorld.clone().addScaledVector(right, 0.06), right, up);
    }

    const eyeOrigin = this.player.getEyeWorldPosition();
    const aimDir = this.player.getAimWorldDirection();

    // Rocket projectile
    if (def.projectile === 'rocket') {
      this._spawnRocket(eyeOrigin.clone().addScaledVector(aimDir, 0.8), aimDir, def);
      if (ammo.mag === 0 && (ammo.reserve > 0 || !Number.isFinite(ammo.reserve))) {
        this.autoReloadTimer = 0.25;
      }
      return;
    }

    // Spread calculation
    const moveFactor = this.player.getMoveSpeedRatio() * (this.player.crouched ? 0.45 : 1.0);
    const crouchMult = this.player.crouched ? 0.72 : 1.0;
    const baseSpread = this.player.ads ? def.spreadAds : def.spreadHip;
    const spread = (baseSpread + moveFactor * (this.player.ads ? 0.004 : 0.018)) * crouchMult;
    this.currentSpread = spread;

    const hitEnemiesThisShot = new Map(); // enemy -> { dmg, isHead, point }

    for (let p = 0; p < def.pellets; p++) {
      const shotDir = aimDir.clone();
      shotDir.x += (Math.random() - 0.5) * 2 * spread;
      shotDir.y += (Math.random() - 0.5) * 2 * spread;
      shotDir.z += (Math.random() - 0.5) * 2 * spread;
      shotDir.normalize();

      const wallDist = this.world.raycast(eyeOrigin, shotDir, def.range);
      this._raycaster.set(eyeOrigin, shotDir);
      this._raycaster.far = wallDist;

      const hits = this._raycaster.intersectObjects(enemyMeshes, false);
      let tracerEnd = eyeOrigin.clone().addScaledVector(shotDir, wallDist);

      if (hits.length > 0) {
        if (def.pierce) {
          // Railgun pierces through all enemies along the line!
          const seen = new Set();
          for (const h of hits) {
            const enemy = h.object.userData.enemy;
            if (!enemy || !enemy.alive || seen.has(enemy)) continue;
            seen.add(enemy);
            const isHead = !!h.object.userData.isHead;
            const dmg = Math.round(def.damage * (isHead ? def.headMult : 1));
            this.particles.spawnBurst(h.point, 0x38bdf8, 8, 5, 0.08, 0.3, 4);
            if (this.onHitEnemy) this.onHitEnemy(enemy, dmg, isHead, h.point);
          }
        } else {
          const hit = hits[0];
          tracerEnd = hit.point.clone();
          const enemy = hit.object.userData.enemy;
          if (enemy && enemy.alive) {
            const isHead = !!hit.object.userData.isHead;
            // Distance falloff
            let dmg = def.damage;
            if (hit.distance > def.falloffStart) {
              const t = Math.min(1, (hit.distance - def.falloffStart) / Math.max(1, def.range - def.falloffStart));
              dmg *= THREE.MathUtils.lerp(1.0, 0.35, t);
            }
            if (isHead) dmg *= def.headMult;
            dmg = Math.round(dmg);

            const prev = hitEnemiesThisShot.get(enemy) || { dmg: 0, isHead: false, point: hit.point };
            prev.dmg += dmg;
            prev.isHead = prev.isHead || isHead;
            prev.point = hit.point;
            hitEnemiesThisShot.set(enemy, prev);

            this.particles.spawnBurst(hit.point, 0xdc2626, 5, 4.2, 0.07, 0.28, 10);
          }

          if (def.splashRadius && this.onExplode) {
            this.onExplode(hit.point, def.splashRadius, def.damage * 0.65, true);
            this.particles.spawnBurst(hit.point, 0xf97316, 6, 5, 0.1, 0.25, 6);
          }
        }
      } else if (wallDist < def.range) {
        // Wall spark impact
        this.particles.spawnBurst(tracerEnd, 0xfbbf24, def.pellets > 1 ? 2 : 5, 4.5, 0.055, 0.24, 12);
        if (def.splashRadius && this.onExplode) {
          this.onExplode(tracerEnd, def.splashRadius, def.damage * 0.65, true);
        }
      }

      const tracerStart = def.hasScope && this.player.ads ? eyeOrigin.clone().addScaledVector(shotDir, 0.6) : muzzleWorld;
      this.particles.spawnTracer(tracerStart, tracerEnd, def.tracerColor, def.id === 'rail' ? 0.065 : 0.026, def.id === 'rail' ? 0.22 : 0.075);
    }

    for (const [enemy, info] of hitEnemiesThisShot.entries()) {
      if (this.onHitEnemy) this.onHitEnemy(enemy, info.dmg, info.isHead, info.point);
    }
  }

  _spawnRocket(origin, dir, def) {
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.38, 8),
      new THREE.MeshStandardMaterial({ color: 0x3f6212, metalness: 0.5 })
    );
    body.rotation.x = Math.PI * 0.5;
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.14, 8),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    tip.rotation.x = Math.PI * 0.5;
    tip.position.z = -0.24;
    mesh.add(body, tip);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.scene.add(mesh);

    this.projectiles.push({
      type: 'rocket',
      mesh,
      vel: dir.clone().multiplyScalar(def.projectileSpeed),
      life: 4.5,
      damage: def.damage,
      radius: def.splashRadius,
      fromPlayer: true
    });
  }

  _updateProjectiles(dt, enemyMeshes) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.type === 'grenade') {
        p.fuse -= dt;
        p.vel.y -= 18 * dt;

        const next = p.mesh.position.clone().addScaledVector(p.vel, dt);
        const stepDir = next.clone().sub(p.mesh.position);
        const dist = stepDir.length();
        if (dist > 0.001) {
          stepDir.divideScalar(dist);
          const hitD = this.world.raycast(p.mesh.position, stepDir, dist + 0.14);
          if (hitD < dist + 0.14) {
            p.vel.x *= -0.45;
            p.vel.z *= -0.45;
            p.vel.y = Math.abs(p.vel.y) * 0.35;
          } else {
            p.mesh.position.copy(next);
          }
        }
        if (p.mesh.position.y < 0.11) {
          p.mesh.position.y = 0.11;
          p.vel.y = Math.abs(p.vel.y) * 0.42;
          p.vel.x *= 0.72;
          p.vel.z *= 0.72;
        }
        p.mesh.rotation.x += dt * 8;
        p.mesh.rotation.z += dt * 6;
        p.ring.visible = Math.floor(p.fuse * 10) % 2 === 0;

        if (p.fuse <= 0) {
          this._detonateProjectile(p, i);
        }
      } else if (p.type === 'rocket') {
        p.life -= dt;
        const stepDist = p.vel.length() * dt;
        const dir = p.vel.clone().normalize();
        const wallDist = this.world.raycast(p.mesh.position, dir, stepDist + 0.25);

        this._raycaster.set(p.mesh.position, dir);
        this._raycaster.far = Math.min(wallDist, stepDist + 0.35);
        const enemyHits = this._raycaster.intersectObjects(enemyMeshes, false);

        if (enemyHits.length > 0 || wallDist <= stepDist + 0.25 || p.life <= 0) {
          if (enemyHits.length > 0) p.mesh.position.copy(enemyHits[0].point);
          else if (wallDist <= stepDist + 0.25) p.mesh.position.addScaledVector(dir, wallDist);
          this._detonateProjectile(p, i);
        } else {
          p.mesh.position.addScaledVector(p.vel, dt);
          if (Math.random() < 0.65) {
            this.particles.spawnBurst(p.mesh.position, 0x94a3b8, 1, 1.2, 0.12, 0.28, -1.5);
          }
        }
      }
    }
  }

  _detonateProjectile(p, index) {
    const pos = p.mesh.position.clone();
    this.scene.remove(p.mesh);
    this.projectiles.splice(index, 1);

    this.particles.spawnExplosion(pos, p.radius);
    const playerDist = pos.distanceTo(this.player.pos);
    this.audio.playExplosion(Math.max(0.25, 1.2 - playerDist * 0.025));
    this.player.addShake(Math.max(0.02, 0.14 - playerDist * 0.005));

    if (this.onExplode) {
      this.onExplode(pos, p.radius, p.damage, p.fromPlayer);
    }
  }

  _updateViewmodel(dt) {
    if (!this.weaponMesh) return;
    const def = this.getCurrentDef();

    // Hide 3D gun while looking through Sniper scope
    this.vmHolder.visible = !(def.hasScope && this.player.ads);

    this.kickZ = THREE.MathUtils.lerp(this.kickZ, 0, Math.min(1, dt * 16));
    this.kickPitch = THREE.MathUtils.lerp(this.kickPitch, 0, Math.min(1, dt * 14));

    const speedRatio = this.player.getMoveSpeedRatio();
    const bobX = Math.cos(this.player.bobTime * 0.5) * 0.012 * speedRatio * (this.player.ads ? 0.2 : 1);
    const bobY = Math.abs(Math.sin(this.player.bobTime)) * 0.012 * speedRatio * (this.player.ads ? 0.2 : 1);

    const targetX = this.player.ads ? 0 : 0.22;
    const targetY = this.player.ads ? -0.145 : this.player.sprinting ? -0.24 : -0.19;
    const targetZ = this.player.ads ? -0.28 : -0.36;

    this.swayX = THREE.MathUtils.lerp(this.swayX, targetX + bobX, Math.min(1, dt * 14));
    this.swayY = THREE.MathUtils.lerp(this.swayY, targetY - bobY, Math.min(1, dt * 14));

    const reloadDip = this.reloading ? Math.sin(this.reloadProgress * Math.PI) * 0.16 : 0;
    const equipDip = (1 - this.equipProgress) * 0.22;
    const sprintRotY = this.player.sprinting && !this.player.ads ? 0.48 : 0;
    const sprintRotX = this.player.sprinting && !this.player.ads ? -0.28 : 0;

    this.weaponMesh.position.set(
      this.swayX,
      this.swayY - reloadDip - equipDip,
      targetZ + this.kickZ
    );

    this.weaponMesh.rotation.set(
      this.kickPitch + sprintRotX - (this.reloading ? Math.sin(this.reloadProgress * Math.PI) * 0.55 : 0),
      sprintRotY,
      this.reloading ? 0.35 : 0
    );

    const moveCross = (this.player.ads ? def.spreadAds : def.spreadHip) + speedRatio * 0.012;
    this.currentSpread = THREE.MathUtils.lerp(this.currentSpread, moveCross, Math.min(1, dt * 10));
  }
}
