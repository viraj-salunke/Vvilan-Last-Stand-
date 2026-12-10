import * as THREE from 'three';
import { TextureLibrary } from '../core/TextureLibrary.js';

export const ALLY_ROSTER = [
  { id: 'vance', name: 'SGT. VANCE', specialty: 'Rifleman', damage: 16, fireRate: 0.42 },
  { id: 'kael', name: 'CPL. KAEL', specialty: 'Breacher', damage: 20, fireRate: 0.55 },
  { id: 'mara', name: 'PVT. MARA', specialty: 'Marksman', damage: 24, fireRate: 0.72 },
  { id: 'rook', name: 'SPEC. ROOK', specialty: 'Support', damage: 17, fireRate: 0.36 },
  { id: 'orin', name: 'LT. ORIN', specialty: 'Tactical', damage: 21, fireRate: 0.44 },
  { id: 'sera', name: 'TECH. SERA', specialty: 'Heavy', damage: 26, fireRate: 0.52 }
];

export class AllyManager {
  constructor(scene, collisionWorld, particles, audio) {
    this.scene = scene;
    this.world = collisionWorld;
    this.particles = particles;
    this.audio = audio;
    this.allies = [];
    this.onAllyKilled = null;
  }

  getAliveAllies() {
    return this.allies.filter((a) => a.alive);
  }

  getDeadAllyIds() {
    return this.allies.filter((a) => !a.alive).map((a) => a.id);
  }

  clear() {
    for (const a of this.allies) {
      this.scene.remove(a.group);
    }
    this.allies.length = 0;
  }

  spawnSquad(allyIds, spawnOrigin, forwardYaw = 0) {
    this.clear();
    const right = new THREE.Vector3(Math.cos(forwardYaw), 0, -Math.sin(forwardYaw));
    const back = new THREE.Vector3(Math.sin(forwardYaw), 0, Math.cos(forwardYaw));

    allyIds.forEach((id, idx) => {
      const side = (idx % 2 === 0 ? -1 : 1) * (1.8 + Math.floor(idx / 2) * 1.4);
      const backDist = 2.2 + Math.floor(idx / 2) * 1.8;
      const p = spawnOrigin
        .clone()
        .addScaledVector(right, side)
        .addScaledVector(back, backDist);
      p.y = spawnOrigin.y;
      this.addAlly(id, p);
    });
  }

  addAlly(id, pos) {
    const def = ALLY_ROSTER.find((r) => r.id === id) || ALLY_ROSTER[0];
    if (this.allies.some((a) => a.id === def.id)) return null;

    const group = new THREE.Group();
    group.position.copy(pos);

    const allyCamo = TextureLibrary.getCamoTexture('ally_navy', '#1e3a5f', '#0f172a', '#2563eb', 2);
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: allyCamo,
      roughness: 0.48,
      metalness: 0.35
    });
    const vestMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: TextureLibrary.getCarbonTexture('#141c28'),
      roughness: 0.55,
      metalness: 0.4
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
    const cyanMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.9
    });

    const legGeo = new THREE.BoxGeometry(0.21, 0.72, 0.22);
    const leftLeg = new THREE.Mesh(legGeo, armorMat);
    leftLeg.position.set(-0.15, 0.36, 0);
    const rightLeg = new THREE.Mesh(legGeo, armorMat);
    rightLeg.position.set(0.15, 0.36, 0);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.76, 0.34), armorMat);
    torso.position.set(0, 1.1, 0);

    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.4), vestMat);
    vest.position.set(0, 1.14, 0);

    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.35), vestMat);
    pauldronL.position.set(-0.35, 1.34, 0);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.35;

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.41), cyanMat);
    stripe.position.set(0, 1.24, 0);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), vestMat);
    head.position.set(0, 1.68, 0);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.08), cyanMat);
    visor.position.set(0, 1.7, 0.16);

    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.62), darkMat);
    gun.position.set(0.32, 1.16, 0.28);

    // Subtle floating ally chevron diamond above head
    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    marker.position.set(0, 2.25, 0);

    group.add(leftLeg, rightLeg, torso, vest, pauldronL, pauldronR, stripe, head, visor, gun, marker);
    this.scene.add(group);

    const manager = this;
    const ally = {
      id: def.id,
      name: def.name,
      def,
      group,
      leftLeg,
      rightLeg,
      marker,
      cyanMat,
      pos: group.position,
      vel: new THREE.Vector3(),
      hp: 130,
      maxHp: 130,
      alive: true,
      fireCooldown: Math.random() * 0.4,
      walkPhase: Math.random() * 6.28,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      takeDamage(amt) {
        if (!this.alive) return;
        this.hp = Math.max(0, this.hp - amt);
        if (this.hp <= 0) {
          this.alive = false;
          this.vel.set(0, 0, 0);
          this.marker.visible = false;
          this.cyanMat.color.setHex(0x475569);
          this.cyanMat.emissive.setHex(0x1f2937);
          this.cyanMat.emissiveIntensity = 0.2;
          manager._handleAllyDeath(this);
        }
      }
    };

    this.allies.push(ally);
    return ally;
  }

  _handleAllyDeath(ally) {
    this.particles.spawnBurst(
      ally.pos.clone().add(new THREE.Vector3(0, 1.1, 0)),
      0xdc2626,
      14,
      5.2,
      0.08,
      0.45,
      10
    );
    if (this.onAllyKilled) {
      this.onAllyKilled(ally);
    }
  }

  update(dt, player, enemyManager) {
    const aliveEnemies = enemyManager.getAliveEnemies();
    const aliveAllies = this.getAliveAllies();

    this.allies.forEach((a) => {
      if (!a.alive) {
        a.group.rotation.x = THREE.MathUtils.lerp(a.group.rotation.x, -Math.PI * 0.48, Math.min(1, dt * 8));
        return;
      }

      a.marker.rotation.y += dt * 2.5;
      a.group.rotation.x = THREE.MathUtils.lerp(a.group.rotation.x, 0, Math.min(1, dt * 10));
      a.marker.material.color.setHex(0x38bdf8);

      const idx = aliveAllies.indexOf(a);

      // Acquire nearest visible enemy within 42m
      let targetEnemy = null;
      let bestDist = 42;
      const allyEye = a.pos.clone().add(new THREE.Vector3(0, 1.48, 0));

      for (const e of aliveEnemies) {
        const d = a.pos.distanceTo(e.pos);
        if (d < bestDist) {
          const eEye = e.pos.clone().add(new THREE.Vector3(0, 1.3 * e.def.scale, 0));
          if (this.world.hasLineOfSight(allyEye, eEye)) {
            bestDist = d;
            targetEnemy = e;
          }
        }
      }

      // Desired formation slot around player
      const angle = ((idx + 1) / (aliveAllies.length + 1)) * Math.PI * 1.4 - Math.PI * 0.7;
      const pEuler = new THREE.Euler().setFromQuaternion(player.aimNode.quaternion, 'YXZ');
      const formAngle = pEuler.y + Math.PI + angle;
      const formRadius = 2.8 + Math.floor(idx / 2) * 1.6;
      const slotPos = new THREE.Vector3(
        player.pos.x - Math.sin(formAngle) * formRadius,
        player.pos.y,
        player.pos.z - Math.cos(formAngle) * formRadius
      );

      let moveDir = new THREE.Vector3();
      const distToPlayer = a.pos.distanceTo(player.pos);

      if (distToPlayer > 28) {
        // Teleport/catch-up safety if stuck far behind geometry
        const dirToPlayer = new THREE.Vector3().subVectors(player.pos, a.pos).setY(0).normalize();
        moveDir.copy(dirToPlayer);
      } else if (targetEnemy && distToPlayer < 18) {
        // Combat strafe & engage
        const toEnemy = new THREE.Vector3().subVectors(targetEnemy.pos, a.pos).setY(0);
        const dE = toEnemy.length();
        toEnemy.normalize();
        const side = new THREE.Vector3(-toEnemy.z, 0, toEnemy.x).multiplyScalar(a.strafeDir * 0.65);
        moveDir.copy(side);
        if (dE > 17) moveDir.addScaledVector(toEnemy, 0.55);
        else if (dE < 7) moveDir.addScaledVector(toEnemy, -0.65);
        if (moveDir.lengthSq() > 0.01) moveDir.normalize();
      } else {
        const toSlot = new THREE.Vector3().subVectors(slotPos, a.pos).setY(0);
        if (toSlot.length() > 1.2) {
          moveDir.copy(toSlot.normalize());
        }
      }

      // Face enemy when shooting, else face movement/player direction
      if (targetEnemy) {
        const dx = targetEnemy.pos.x - a.pos.x;
        const dz = targetEnemy.pos.z - a.pos.z;
        a.group.rotation.y = Math.atan2(dx, dz);

        a.fireCooldown -= dt;
        if (a.fireCooldown <= 0) {
          a.fireCooldown = a.def.fireRate + Math.random() * 0.16;
          this._fireAtEnemy(a, allyEye, targetEnemy, enemyManager);
        }
      } else if (moveDir.lengthSq() > 0.05) {
        a.group.rotation.y = Math.atan2(moveDir.x, moveDir.z);
      }

      const speed = distToPlayer > 14 ? 7.6 : 5.4;
      a.vel.x = moveDir.x * speed;
      a.vel.z = moveDir.z * speed;
      a.vel.y -= 20 * dt;
      this.world.moveEntity(a.pos, a.vel, 0.4, 1.78, dt);

      if (moveDir.lengthSq() > 0.05) {
        a.walkPhase += dt * 11;
        a.leftLeg.rotation.x = Math.sin(a.walkPhase) * 0.5;
        a.rightLeg.rotation.x = -Math.sin(a.walkPhase) * 0.5;
      } else {
        a.leftLeg.rotation.x = THREE.MathUtils.lerp(a.leftLeg.rotation.x, 0, Math.min(1, dt * 10));
        a.rightLeg.rotation.x = THREE.MathUtils.lerp(a.rightLeg.rotation.x, 0, Math.min(1, dt * 10));
      }
    });
  }

  _fireAtEnemy(ally, origin, enemy, enemyManager) {
    const targetPt = enemy.pos.clone().add(new THREE.Vector3(
      (Math.random() - 0.5) * 0.4,
      1.25 * enemy.def.scale + (Math.random() - 0.5) * 0.35,
      (Math.random() - 0.5) * 0.4
    ));

    const dir = new THREE.Vector3().subVectors(targetPt, origin).normalize();
    const muzzle = origin.clone().addScaledVector(dir, 0.55);

    this.particles.spawnTracer(muzzle, targetPt, 0x38bdf8, 0.025, 0.075);
    this.particles.spawnFlashLight(muzzle, 0x38bdf8, 8, 6, 0.04);
    this.audio.playGunshot('ar', 0.28);

    // 78% hit accuracy for steady ally support without stealing every kill
    if (Math.random() < 0.78) {
      enemyManager.damageEnemy(enemy, ally.def.damage, false, false);
      this.particles.spawnBurst(targetPt, 0xdc2626, 3, 3, 0.06, 0.22, 10);
    }
  }
}
