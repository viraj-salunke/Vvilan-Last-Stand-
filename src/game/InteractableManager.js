import * as THREE from 'three';

export class InteractableManager {
  constructor(scene, audio, particles) {
    this.scene = scene;
    this.audio = audio;
    this.particles = particles;
    this.items = []; // { id, type, pos, radius, holdTime, progress, label, active, completed, mesh, onComplete }
  }

  clear() {
    for (const it of this.items) {
      if (it.mesh) this.scene.remove(it.mesh);
    }
    this.items.length = 0;
  }

  addInteractable(cfg) {
    const item = {
      id: cfg.id,
      type: cfg.type,
      pos: cfg.pos.clone(),
      radius: cfg.radius || 3.4,
      holdTime: cfg.holdTime ?? 0,
      progress: 0,
      label: cfg.label || 'INTERACT',
      active: cfg.active ?? true,
      completed: false,
      autoPickup: !!cfg.autoPickup,
      mesh: cfg.mesh || null,
      animateFn: cfg.animateFn || null,
      onComplete: cfg.onComplete || null
    };
    if (item.mesh && !item.mesh.parent) {
      this.scene.add(item.mesh);
    }
    this.items.push(item);
    return item;
  }

  spawnSupplyCrate(pos, type = 'ammo', onPickup) {
    const group = new THREE.Group();
    group.position.copy(pos);

    const isMed = type === 'medkit';
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.55, 0.65),
      new THREE.MeshStandardMaterial({ color: isMed ? 0xf8fafc : 0x365314, roughness: 0.55 })
    );
    base.position.y = 0.28;
    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.14, 0.68),
      new THREE.MeshBasicMaterial({ color: isMed ? 0x22c55e : 0xf59e0b })
    );
    accent.position.y = 0.42;

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.58, 12),
      new THREE.MeshBasicMaterial({ color: isMed ? 0x22c55e : 0xf59e0b, side: THREE.DoubleSide })
    );
    halo.rotation.x = -Math.PI * 0.5;
    halo.position.y = 0.04;

    group.add(base, accent, halo);
    this.scene.add(group);

    return this.addInteractable({
      id: `${type}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      pos,
      radius: 2.0,
      autoPickup: true,
      label: isMed ? 'MEDKIT' : 'AMMO SUPPLY',
      mesh: group,
      animateFn: (t) => {
        base.position.y = 0.28 + Math.sin(t * 3) * 0.05;
        accent.position.y = base.position.y + 0.14;
      },
      onComplete: (it) => {
        if (onPickup) onPickup();
        this.scene.remove(group);
        it.active = false;
      }
    });
  }

  spawnWeaponPickup(pos, weaponId, weaponName, onClaim) {
    const group = new THREE.Group();
    group.position.copy(pos);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.72, 0.85, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 })
    );
    pedestal.position.y = 0.42;

    const gunModel = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.95),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.5, metalness: 0.7 })
    );
    gunModel.position.y = 1.25;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.04, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.88;

    const light = new THREE.PointLight(0xfbbf24, 8, 9);
    light.position.y = 1.5;

    group.add(pedestal, gunModel, ring, light);
    this.scene.add(group);

    return this.addInteractable({
      id: `weapon_${weaponId}`,
      type: 'weapon',
      pos,
      radius: 3.0,
      holdTime: 0,
      label: `CLAIM ${weaponName}`,
      mesh: group,
      animateFn: (t) => {
        gunModel.rotation.y = t * 1.8;
        gunModel.position.y = 1.25 + Math.sin(t * 2.5) * 0.1;
      },
      onComplete: (it) => {
        gunModel.visible = false;
        ring.visible = false;
        light.intensity = 1;
        it.active = false;
        if (onClaim) onClaim();
      }
    });
  }

  spawnExtractionBeacon(pos, onExtract) {
    const group = new THREE.Group();
    group.position.copy(pos);

    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.4, 0.12, 20),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.35 })
    );
    pad.position.y = 0.08;

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.8, 26, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    beam.position.y = 13;

    const light = new THREE.PointLight(0x22c55e, 10, 14);
    light.position.y = 1.5;

    group.add(pad, beam, light);
    this.scene.add(group);

    return this.addInteractable({
      id: 'extraction',
      type: 'extraction',
      pos,
      radius: 2.8,
      autoPickup: true,
      label: 'EXTRACTION POINT',
      mesh: group,
      animateFn: (t) => {
        beam.rotation.y = t * 1.2;
        pad.scale.setScalar(1 + Math.sin(t * 4) * 0.06);
      },
      onComplete: (it) => {
        it.active = false;
        if (onExtract) onExtract();
      }
    });
  }

  update(dt, time, playerPos, input) {
    let promptCandidate = null;
    let bestDist = Infinity;

    for (const it of this.items) {
      if (!it.active || it.completed) continue;
      if (it.animateFn) it.animateFn(time, dt);

      const dx = playerPos.x - it.pos.x;
      const dz = playerPos.z - it.pos.z;
      const dy = Math.abs(playerPos.y - it.pos.y);
      const dist = Math.hypot(dx, dz);

      if (dist <= it.radius && dy < 3.0) {
        if (it.autoPickup) {
          it.completed = true;
          if (it.onComplete) it.onComplete(it);
          continue;
        }
        if (dist < bestDist) {
          bestDist = dist;
          promptCandidate = it;
        }
      } else {
        it.progress = Math.max(0, it.progress - dt * 0.9);
      }
    }

    if (promptCandidate) {
      const interacting = promptCandidate.holdTime > 0 ? input.isDown('KeyF') : input.wasPressed('KeyF');
      if (promptCandidate.holdTime <= 0) {
        if (interacting) {
          promptCandidate.completed = true;
          this.audio.playUiBlip(940);
          if (promptCandidate.onComplete) promptCandidate.onComplete(promptCandidate);
          return null;
        }
      } else {
        if (interacting) {
          promptCandidate.progress += dt / promptCandidate.holdTime;
          if (promptCandidate.progress >= 1) {
            promptCandidate.progress = 1;
            promptCandidate.completed = true;
            this.audio.playUnlockFanfare();
            if (promptCandidate.onComplete) promptCandidate.onComplete(promptCandidate);
            return null;
          }
        } else {
          promptCandidate.progress = Math.max(0, promptCandidate.progress - dt * 0.75);
        }
      }
    }

    return promptCandidate;
  }
}
