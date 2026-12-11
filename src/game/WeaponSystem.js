import * as THREE from 'three';
import { WEAPONS, WEAPON_ORDER } from './WeaponData.js';
import { TextureLibrary } from '../core/TextureLibrary.js';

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

    // Custom CoD / PUBG weapon skin textures per weapon class
    const skinMap = {
      pistol: TextureLibrary.getCarbonTexture('#27303f'),
      smg: TextureLibrary.getCamoTexture('smg_urban', '#1e293b', '#334155', '#0ea5e9', 2),
      ar: TextureLibrary.getCamoTexture('ar_tiger', '#27272a', '#44403c', '#d97706', 2),
      shotgun: TextureLibrary.getCamoTexture('sg_crimson', '#27272a', '#450a0a', '#dc2626', 2),
      sniper: TextureLibrary.getCamoTexture('snp_arctic', '#1e293b', '#475569', '#38bdf8', 2),
      lmg: TextureLibrary.getCamoTexture('lmg_olive', '#292524', '#3f6212', '#ca8a04', 2),
      heavy: TextureLibrary.getCamoTexture('hvy_synd', '#18181b', '#7f1d1d', '#ef4444', 2),
      burst: TextureLibrary.getCamoTexture('bst_viper', '#0f172a', '#14532d', '#22c55e', 2),
      rocket: TextureLibrary.getCamoTexture('rpg_desert', '#365314', '#4d7c0f', '#ca8a04', 2),
      rail: TextureLibrary.getCarbonTexture('#0f172a')
    };

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: skinMap[id] || TextureLibrary.getCarbonTexture('#27272a'),
      roughness: 0.36,
      metalness: 0.72
    });
    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: 0x181c24,
      roughness: 0.32,
      metalness: 0.85
    });
    const polymerMat = new THREE.MeshStandardMaterial({
      color: 0x0f141c,
      roughness: 0.75,
      metalness: 0.15
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: def.accentColor,
      emissive: def.accentColor,
      emissiveIntensity: 0.75,
      roughness: 0.25
    });

    // CoD / PUBG Tactical Sleeves, Carbon-Knuckle Gloves & Tactical Watch
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: TextureLibrary.getCamoTexture('pov_sleeve', '#1e242e', '#333d4d', '#11161f', 2),
      roughness: 0.85,
      metalness: 0.08
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: TextureLibrary.getCarbonTexture('#1c1f26'),
      roughness: 0.65,
      metalness: 0.25
    });

    // Right trigger forearm + wrist + armored glove
    const rArm = new THREE.Group();
    const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.34, 8), sleeveMat);
    rSleeve.rotation.x = Math.PI * 0.44;
    rSleeve.position.set(0.03, -0.11, 0.25);
    const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.068, 0.11), gloveMat);
    rGlove.position.set(0.008, -0.058, 0.085);
    rGlove.rotation.x = 0.28;
    const rKnuckle = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.022, 0.055), gunmetalMat);
    rKnuckle.position.set(0.008, -0.036, 0.072);
    rArm.add(rSleeve, rGlove, rKnuckle);
    gun.add(rArm);

    // Left support forearm + tactical watch + support glove
    const lArm = new THREE.Group();
    const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.38, 8), sleeveMat);
    lSleeve.rotation.set(1.12, 0, -0.58);
    lSleeve.position.set(-0.18, -0.135, 0.06);
    const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.024, 10), polymerMat);
    watchBand.rotation.set(1.12, 0, -0.58);
    watchBand.position.set(-0.105, -0.082, -0.045);
    const watchFace = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.026), accentMat);
    watchFace.position.set(-0.088, -0.062, -0.048);
    const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.058, 0.095), gloveMat);
    lGlove.position.set(id === 'pistol' ? -0.012 : -0.02, id === 'pistol' ? -0.07 : -0.042, id === 'pistol' ? 0.065 : -0.14);
    lArm.add(lSleeve, watchBand, watchFace, lGlove);
    gun.add(lArm);

    if (id === 'pistol') {
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.046, 0.25), bodyMat);
      slide.position.set(0, 0.014, -0.045);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.024, 0.22), polymerMat);
      frame.position.set(0, -0.015, -0.035);
      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 8), gunmetalMat);
      muzzle.rotation.x = Math.PI * 0.5;
      muzzle.position.set(0, 0.014, -0.185);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.054), polymerMat);
      grip.position.set(0, -0.06, 0.04);
      grip.rotation.x = 0.24;
      const sightFront = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.014), accentMat);
      sightFront.position.set(0, 0.042, -0.14);
      const sightRear = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.014), gunmetalMat);
      sightRear.position.set(0, 0.042, 0.055);
      gun.add(slide, frame, muzzle, grip, sightFront, sightRear);
      this.muzzleTip.position.set(0, 0.015, -0.22);
    } else if (id === 'rocket') {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.72, 12), bodyMat);
      tube.rotation.x = Math.PI * 0.5;
      tube.position.set(0, 0.02, -0.1);
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.24, 12), gunmetalMat);
      shield.rotation.x = Math.PI * 0.5;
      shield.position.set(0, 0.02, -0.16);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.052, 0.12, 12), polymerMat);
      cone.rotation.x = Math.PI * 0.5;
      cone.position.set(0, 0.02, -0.46);
      const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 10), accentMat);
      warhead.rotation.x = -Math.PI * 0.5;
      warhead.position.set(0, 0.02, -0.52);
      const optic = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.044, 0.08), gunmetalMat);
      optic.position.set(-0.045, 0.058, -0.12);
      gun.add(tube, shield, cone, warhead, optic);
      this.muzzleTip.position.set(0, 0.02, -0.56);
    } else {
      // Detailed CoD / PUBG tactical firearm
      const len = id === 'sniper' || id === 'rail' ? 0.64 : id === 'smg' ? 0.36 : 0.5;
      const width = id === 'lmg' || id === 'heavy' ? 0.072 : 0.052;

      const upperReceiver = new THREE.Mesh(new THREE.BoxGeometry(width, 0.054, len * 0.58), bodyMat);
      upperReceiver.position.set(0, 0.01, -0.04);
      const lowerReceiver = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.036, len * 0.44), polymerMat);
      lowerReceiver.position.set(0, -0.026, -0.01);

      // Handguard / shroud
      const handguard = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.9, 0.048, len * 0.46),
        id === 'rail' ? gunmetalMat : bodyMat
      );
      handguard.position.set(0, 0.012, -len * 0.44);

      // Picatinny top rail
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.01, len * 0.72), gunmetalMat);
      topRail.position.set(0, 0.041, -len * 0.18);

      // Barrel + Muzzle brake / suppressor
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, len * 0.68, 10), gunmetalMat);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.014, -len * 0.6);

      const muzzleBrake = new THREE.Mesh(
        new THREE.CylinderGeometry(0.021, 0.018, id === 'sniper' ? 0.11 : 0.065, 10),
        gunmetalMat
      );
      muzzleBrake.rotation.x = Math.PI * 0.5;
      muzzleBrake.position.set(0, 0.014, -len * 0.92);

      // Magazine + baseplate
      const mag = new THREE.Mesh(
        new THREE.BoxGeometry(id === 'lmg' ? 0.1 : 0.034, id === 'shotgun' ? 0.032 : 0.14, id === 'lmg' ? 0.115 : 0.056),
        polymerMat
      );
      mag.position.set(0, -0.085, -0.055);
      mag.rotation.x = -0.18;

      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.1, 0.048), polymerMat);
      grip.position.set(0, -0.068, 0.08);
      grip.rotation.x = 0.28;

      // Vertical foregrip under handguard
      const foregrip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.078, 8), polymerMat);
      foregrip.position.set(0, -0.045, -len * 0.36);

      // Tactical side PEQ laser module + glowing accent
      const peq = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.065), gunmetalMat);
      peq.position.set(-width * 0.62, 0.016, -len * 0.48);
      const peqLed = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), accentMat);
      peqLed.position.set(-width * 0.65, 0.018, -len * 0.52);

      const railGlow = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, len * 0.28), accentMat);
      railGlow.position.set(width * 0.46, 0.018, -0.05);

      gun.add(upperReceiver, lowerReceiver, handguard, topRail, barrel, muzzleBrake, mag, grip, foregrip, peq, peqLed, railGlow);

      if (id === 'sniper' || id === 'rail') {
        const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.25, 12), gunmetalMat);
        scopeTube.rotation.x = Math.PI * 0.5;
        scopeTube.position.set(0, 0.072, -0.04);
        const scopeObj = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 0.06, 12), gunmetalMat);
        scopeObj.rotation.x = Math.PI * 0.5;
        scopeObj.position.set(0, 0.072, -0.17);
        const scopeGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 12), accentMat);
        scopeGlow.rotation.x = Math.PI * 0.5;
        scopeGlow.position.set(0, 0.072, 0.07);
        gun.add(scopeTube, scopeObj, scopeGlow);
      } else {
        // Realistic holographic EOTech optic + clear glass lens + glowing reticle dot
        const holoBase = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.014, 0.056), gunmetalMat);
        holoBase.position.set(0, 0.05, 0.0);
        const holoHoodL = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.028, 0.044), gunmetalMat);
        holoHoodL.position.set(-0.016, 0.065, 0.0);
        const holoHoodR = holoHoodL.clone();
        holoHoodR.position.x = 0.016;
        const holoTop = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.005, 0.044), gunmetalMat);
        holoTop.position.set(0, 0.079, 0.0);
        const lens = new THREE.Mesh(
          new THREE.PlaneGeometry(0.028, 0.024),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.14, side: THREE.DoubleSide })
        );
        lens.position.set(0, 0.065, -0.01);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 6), accentMat);
        dot.position.set(0, 0.065, 0.0);
        gun.add(holoBase, holoHoodL, holoHoodR, holoTop, lens, dot);
      }

      this.muzzleTip.position.set(0, 0.014, -len * 0.98);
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
    if (this.onShotFired) this.onShotFired(def);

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
