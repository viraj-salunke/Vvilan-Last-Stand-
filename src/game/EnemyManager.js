import * as THREE from 'three';
import { ENEMY_TYPES } from './EnemyData.js';
import { TextureLibrary } from '../core/TextureLibrary.js';

export class EnemyManager {
  constructor(scene, collisionWorld, particles, audio) {
    this.scene = scene;
    this.world = collisionWorld;
    this.particles = particles;
    this.audio = audio;

    this.enemies = [];
    this.hitMeshes = [];
    this.coverPoints = [];
    this.enemyProjectiles = [];

    this.onEnemyKilled = null; // (enemy, byPlayer, isHeadshot) => void
    this.onBossSpawnReinforcements = null; // (pos, count) => void
  }

  clear() {
    for (const e of this.enemies) {
      this.scene.remove(e.group);
      if (e.laserLine) this.scene.remove(e.laserLine);
    }
    for (const p of this.enemyProjectiles) {
      this.scene.remove(p.mesh);
    }
    this.enemies.length = 0;
    this.hitMeshes.length = 0;
    this.enemyProjectiles.length = 0;
    this.coverPoints.length = 0;
  }

  setCoverPoints(points) {
    this.coverPoints = points.map((p) => p.clone());
  }

  spawnEnemy(typeId, pos, opts = {}) {
    const def = ENEMY_TYPES[typeId] || ENEMY_TYPES.grunt;
    const scale = def.scale;

    const group = new THREE.Group();
    group.position.copy(pos);

    const enemyCamo = TextureLibrary.getCamoTexture(
      `enemy_${typeId}`,
      typeId === 'shotgunner' ? '#3f1d0b' : typeId === 'sniper' ? '#1e1b4b' : typeId === 'heavy' ? '#450a0a' : '#262f3d',
      '#111827',
      typeId === 'officer' ? '#78350f' : '#374151',
      2
    );
    const armorMat = new THREE.MeshStandardMaterial({
      color: def.isBoss ? 0x222229 : 0xffffff,
      map: def.isBoss ? TextureLibrary.getCarbonTexture('#1b1b22') : enemyCamo,
      roughness: 0.48,
      metalness: def.isBoss ? 0.65 : 0.35
    });
    const vestMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: TextureLibrary.getCarbonTexture('#151a24'),
      roughness: 0.55,
      metalness: 0.45
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78, metalness: 0.25 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: def.accent,
      emissive: def.accent,
      emissiveIntensity: 0.9
    });

    // Legs + armored kneepads
    const legGeo = new THREE.BoxGeometry(0.22 * scale, 0.72 * scale, 0.24 * scale);
    const leftLeg = new THREE.Mesh(legGeo, armorMat);
    leftLeg.position.set(-0.16 * scale, 0.36 * scale, 0);
    const rightLeg = new THREE.Mesh(legGeo, armorMat);
    rightLeg.position.set(0.16 * scale, 0.36 * scale, 0);
    group.add(leftLeg, rightLeg);

    // Torso (primary body hitbox) + tactical ballistic chest rig + shoulder pauldrons
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.62 * scale, 0.78 * scale, 0.36 * scale),
      armorMat
    );
    torso.position.set(0, 1.12 * scale, 0);
    torso.castShadow = true;
    group.add(torso);

    const chestRig = new THREE.Mesh(
      new THREE.BoxGeometry(0.56 * scale, 0.52 * scale, 0.42 * scale),
      vestMat
    );
    chestRig.position.set(0, 1.16 * scale, 0);
    group.add(chestRig);

    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.22 * scale, 0.22 * scale, 0.38 * scale), vestMat);
    pauldronL.position.set(-0.38 * scale, 1.38 * scale, 0);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.38 * scale;
    group.add(pauldronL, pauldronR);

    // Chest stripe / tactical rig glow
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.65 * scale, 0.1 * scale, 0.43 * scale),
      accentMat
    );
    stripe.position.set(0, 1.24 * scale, 0);
    group.add(stripe);

    // Detailed Rifle/Weapon Silhouette
    const gun = new THREE.Mesh(
      new THREE.BoxGeometry(0.11 * scale, 0.14 * scale, (def.isBoss ? 1.05 : typeId === 'sniper' ? 0.92 : 0.65) * scale),
      darkMat
    );
    gun.position.set(0.36 * scale, 1.16 * scale, 0.35 * scale);
    const gunBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03 * scale, 0.035 * scale, (typeId === 'sniper' ? 0.55 : 0.35) * scale, 6),
      darkMat
    );
    gunBarrel.rotation.x = Math.PI * 0.5;
    gunBarrel.position.set(0.36 * scale, 1.19 * scale, (typeId === 'sniper' ? 0.85 : 0.68) * scale);
    group.add(gun, gunBarrel);

    // Helmet + Tactical Chin Guard + Visor (headshot hitbox!)
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.38 * scale, 0.38 * scale, 0.38 * scale),
      vestMat
    );
    head.position.set(0, 1.72 * scale, 0);
    head.castShadow = true;
    group.add(head);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.32 * scale, 0.11 * scale, 0.09 * scale),
      accentMat
    );
    visor.position.set(0, 1.75 * scale, 0.17 * scale);
    group.add(visor);

    // Boss unique visual flair (cape & shoulder pauldrons & rage aura)
    let auraLight = null;
    if (def.isBoss) {
      const cape = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.75, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.7 })
      );
      cape.position.set(0, 1.15, -0.34);
      cape.rotation.x = 0.14;
      group.add(cape);

      const pLeft = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.28, 0.42), accentMat);
      pLeft.position.set(-0.58, 1.56, 0);
      const pRight = pLeft.clone();
      pRight.position.x = 0.58;
      group.add(pLeft, pRight);

      auraLight = new THREE.PointLight(0xef4444, 8, 12);
      auraLight.position.set(0, 1.8, 0);
      group.add(auraLight);
    }

    // Floating alert / health bar above head (subtle canvas or bar)
    const hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, 2.25 * scale, 0);
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75 * scale, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x090d14, side: THREE.DoubleSide })
    );
    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72 * scale, 0.05),
      new THREE.MeshBasicMaterial({ color: def.isBoss ? 0xf59e0b : 0xef4444, side: THREE.DoubleSide })
    );
    hpFill.position.z = 0.005;
    hpBarGroup.add(hpBg, hpFill);
    hpBarGroup.visible = false;
    group.add(hpBarGroup);

    this.scene.add(group);

    // Sniper laser sight
    let laserLine = null;
    if (def.hasLaser) {
      const lGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, 1)]);
      const lMat = new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.75 });
      laserLine = new THREE.Line(lGeo, lMat);
      laserLine.visible = false;
      this.scene.add(laserLine);
    }

    const enemy = {
      id: `${typeId}_${Math.random().toString(36).slice(2, 7)}`,
      typeId,
      def,
      group,
      torso,
      head,
      leftLeg,
      rightLeg,
      gun,
      hpBarGroup,
      hpFill,
      laserLine,
      auraLight,
      pos: group.position,
      vel: new THREE.Vector3(),
      hp: opts.hp || def.hp,
      maxHp: opts.hp || def.hp,
      alive: true,
      deathTimer: 0,
      state: opts.startAlert ? 'alert' : 'idle', // idle | alert | seek_cover | approach | fire | reposition | flee | die
      stateTimer: 0.4 + Math.random() * 0.6,
      fireCooldown: 0.7 + Math.random() * 0.7,
      burstLeft: 0,
      burstTimer: 0,
      aimCharge: 0,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      coverTarget: null,
      walkPhase: Math.random() * 6.28,
      alertRadius: opts.alertRadius || 32,
      // Boss state
      bossPhase: 1,
      mortarCooldown: 5.0,
      reinforceCalled2: false,
      reinforceCalled3: false,
      rageTimer: 0,
      hitFlash: 0,
      armorMat
    };

    // Tag hit meshes
    torso.userData = { enemy, isHead: false };
    head.userData = { enemy, isHead: true };
    leftLeg.userData = { enemy, isHead: false };
    rightLeg.userData = { enemy, isHead: false };

    group.updateMatrixWorld(true);
    this.hitMeshes.push(torso, head, leftLeg, rightLeg);
    this.enemies.push(enemy);
    return enemy;
  }

  getActiveHitMeshes() {
    return this.hitMeshes;
  }

  getAliveEnemies() {
    return this.enemies.filter((e) => e.alive);
  }

  getBoss() {
    return this.enemies.find((e) => e.def.isBoss && e.alive) || null;
  }

  damageEnemy(enemy, amount, byPlayer = true, isHeadshot = false) {
    if (!enemy || !enemy.alive) return false;
    const finalDmg = isHeadshot && !enemy.def.isBoss ? Math.max(amount, enemy.hp) : amount;
    enemy.hp -= finalDmg;
    enemy.hitFlash = 0.12;
    enemy.hpBarGroup.visible = !enemy.def.isBoss;

    // Alert enemy immediately when shot
    if (enemy.state === 'idle') {
      enemy.state = 'alert';
      enemy.stateTimer = 0.3;
    } else if (enemy.hp < enemy.maxHp * 0.38 && !enemy.def.isBoss && enemy.typeId !== 'shotgunner' && Math.random() < 0.45) {
      // Tactical retreat / seek cover when injured
      enemy.state = 'seek_cover';
      enemy.coverTarget = this._pickCoverPoint(enemy.pos);
      enemy.stateTimer = 2.4;
    }

    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    enemy.hpFill.scale.x = Math.max(0.001, ratio);
    enemy.hpFill.position.x = -(1 - ratio) * 0.36 * enemy.def.scale;

    if (enemy.hp <= 0) {
      this._killEnemy(enemy, byPlayer, isHeadshot);
      return true;
    }
    return false;
  }

  _killEnemy(enemy, byPlayer, isHeadshot) {
    enemy.alive = false;
    enemy.state = 'die';
    enemy.deathTimer = 1.6;
    enemy.hpBarGroup.visible = false;
    if (enemy.laserLine) enemy.laserLine.visible = false;

    // Remove from raycast hit list
    this.hitMeshes = this.hitMeshes.filter((m) => m.userData.enemy !== enemy);

    this.particles.spawnBurst(enemy.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), enemy.def.accent, 10, 5.5, 0.09, 0.42, 10);

    if (this.onEnemyKilled) {
      this.onEnemyKilled(enemy, byPlayer, isHeadshot);
    }
  }

  alertAll() {
    for (const e of this.enemies) {
      if (e.alive && e.state === 'idle') {
        e.state = 'alert';
        e.stateTimer = 0.25;
      }
    }
  }

  _pickCoverPoint(fromPos, avoidTargetPos = null) {
    if (this.coverPoints.length === 0) return null;
    let best = null;
    let bestScore = -Infinity;
    for (const c of this.coverPoints) {
      const dSelf = c.distanceTo(fromPos);
      if (dSelf < 2 || dSelf > 26) continue;
      let score = -dSelf;
      if (avoidTargetPos) {
        score += Math.min(20, c.distanceTo(avoidTargetPos) * 0.6);
      }
      score += Math.random() * 4;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best ? best.clone() : null;
  }

  update(dt, player, allies, camera) {
    const playerEye = player.getEyeWorldPosition();

    // Update enemy plasma/mortar projectiles
    this._updateEnemyProjectiles(dt, player, allies);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (!e.alive) {
        e.deathTimer -= dt;
        e.group.rotation.x = THREE.MathUtils.lerp(e.group.rotation.x, -Math.PI * 0.48, Math.min(1, dt * 10));
        if (e.deathTimer <= 0) {
          this.scene.remove(e.group);
          if (e.laserLine) this.scene.remove(e.laserLine);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Hit flash visual feedback
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        e.armorMat.emissive.setHex(0xffffff);
        e.armorMat.emissiveIntensity = 0.38;
      } else {
        e.armorMat.emissive.setHex(0x000000);
        e.armorMat.emissiveIntensity = 0;
      }

      // Face HP bar toward camera
      if (e.hpBarGroup.visible && camera) {
        e.hpBarGroup.quaternion.copy(camera.quaternion);
      }

      // Pick nearest valid target (player or active non-downed ally)
      let targetPos = playerEye;
      let targetObj = player;
      let targetIsPlayer = true;
      let minDist = e.pos.distanceTo(player.pos);

      for (const a of allies) {
        if (a.downed) continue;
        const d = e.pos.distanceTo(a.pos);
        // Prefer closer threat slightly
        if (d < minDist * 0.8) {
          minDist = d;
          targetPos = a.pos.clone().add(new THREE.Vector3(0, 1.35, 0));
          targetObj = a;
          targetIsPlayer = false;
        }
      }

      const enemyEye = e.pos.clone().add(new THREE.Vector3(0, 1.55 * e.def.scale, 0));
      const dist = e.pos.distanceTo(targetObj.pos);
      const hasLOS = dist < 56 && this.world.hasLineOfSight(enemyEye, targetPos);

      // Boss phase & special logic (Zareo)
      if (e.def.isBoss) {
        this._updateBossSpecials(e, dt, targetPos, dist);
      }

      // Face target smoothly when aware
      if (e.state !== 'idle') {
        const dx = targetPos.x - e.pos.x;
        const dz = targetPos.z - e.pos.z;
        const desiredYaw = Math.atan2(dx, dz);
        e.group.rotation.y = desiredYaw;
      }

      e.stateTimer -= dt;
      e.fireCooldown -= dt;

      let moveDir = new THREE.Vector3();
      const speedMult = e.def.isBoss && e.rageTimer > 0 ? 1.55 : 1.0;

      // STATE MACHINE: idle -> alert -> seek_cover / approach -> fire -> reposition
      if (e.state === 'idle') {
        if ((dist < e.alertRadius && hasLOS) || dist < 11) {
          e.state = 'alert';
          e.stateTimer = 0.28;
        }
      } else if (e.state === 'alert') {
        if (e.stateTimer <= 0) {
          e.state = hasLOS ? 'fire' : 'approach';
          e.stateTimer = 1.4;
        }
      } else if (e.state === 'approach') {
        moveDir.subVectors(targetObj.pos, e.pos);
        moveDir.y = 0;
        if (moveDir.lengthSq() > 0.01) moveDir.normalize();
        if (hasLOS && dist <= e.def.preferredMaxDist) {
          e.state = 'fire';
          e.stateTimer = 1.6 + Math.random();
        } else if (e.stateTimer <= 0 && !hasLOS) {
          // Strafe around obstacles
          const side = new THREE.Vector3(-moveDir.z, 0, moveDir.x).multiplyScalar(e.strafeDir * 0.7);
          moveDir.add(side).normalize();
          if (e.stateTimer < -1.5) {
            e.strafeDir *= -1;
            e.stateTimer = 1.4;
          }
        }
      } else if (e.state === 'seek_cover') {
        if (e.coverTarget) {
          moveDir.subVectors(e.coverTarget, e.pos);
          moveDir.y = 0;
          if (moveDir.length() < 1.3 || e.stateTimer <= 0) {
            e.state = 'fire';
            e.stateTimer = 1.5;
          } else {
            moveDir.normalize();
          }
        } else {
          e.state = 'reposition';
          e.stateTimer = 1.2;
        }
      } else if (e.state === 'reposition') {
        const toTarget = new THREE.Vector3().subVectors(targetObj.pos, e.pos).setY(0).normalize();
        const side = new THREE.Vector3(-toTarget.z, 0, toTarget.x).multiplyScalar(e.strafeDir);
        moveDir.copy(side);
        if (dist > e.def.preferredMaxDist) moveDir.addScaledVector(toTarget, 0.6);
        else if (dist < e.def.preferredMinDist) moveDir.addScaledVector(toTarget, -0.7);
        moveDir.normalize();
        if (e.stateTimer <= 0) {
          e.state = hasLOS ? 'fire' : 'approach';
          e.stateTimer = 1.4 + Math.random();
        }
      } else if (e.state === 'fire') {
        if (!hasLOS) {
          e.state = 'approach';
          e.stateTimer = 1.5;
          if (e.laserLine) e.laserLine.visible = false;
        } else {
          // Slight strafe while shooting for dynamic combat
          const toTarget = new THREE.Vector3().subVectors(targetObj.pos, e.pos).setY(0).normalize();
          const side = new THREE.Vector3(-toTarget.z, 0, toTarget.x).multiplyScalar(e.strafeDir * 0.45);
          if (dist < e.def.preferredMinDist) {
            moveDir.addScaledVector(toTarget, -0.8).add(side).normalize();
          } else if (dist > e.def.preferredMaxDist) {
            moveDir.addScaledVector(toTarget, 0.75).add(side).normalize();
          } else if (e.typeId !== 'sniper') {
            moveDir.copy(side);
          }

          // Sniper laser telegraph before firing
          if (e.def.hasLaser && e.laserLine) {
            e.laserLine.visible = true;
            const posAttr = e.laserLine.geometry.attributes.position;
            posAttr.setXYZ(0, enemyEye.x, enemyEye.y - 0.1, enemyEye.z);
            posAttr.setXYZ(1, targetPos.x, targetPos.y - 0.1, targetPos.z);
            posAttr.needsUpdate = true;
          }

          // Fire bursts
          if (e.burstLeft > 0) {
            e.burstTimer -= dt;
            if (e.burstTimer <= 0) {
              this._fireEnemyShot(e, enemyEye, targetPos, targetObj, targetIsPlayer);
              e.burstLeft -= 1;
              e.burstTimer = e.def.burstDelay;
            }
          } else if (e.fireCooldown <= 0) {
            e.burstLeft = e.def.burstSize;
            e.burstTimer = 0;
            const rateScale = e.def.isBoss && e.rageTimer > 0 ? 0.55 : 1.0;
            e.fireCooldown = e.def.fireRate * rateScale + Math.random() * 0.25;
            if (e.stateTimer <= 0) {
              e.strafeDir *= -1;
              e.state = 'reposition';
              e.stateTimer = 1.1;
            }
          }
        }
      }

      if (e.state !== 'fire' && e.laserLine) {
        e.laserLine.visible = false;
      }

      // Apply movement via CollisionWorld
      e.vel.x = moveDir.x * e.def.speed * speedMult;
      e.vel.z = moveDir.z * e.def.speed * speedMult;
      e.vel.y -= 20 * dt;
      this.world.moveEntity(e.pos, e.vel, 0.45 * e.def.scale, 1.85 * e.def.scale, dt);

      // Walk cycle animation
      const moving = moveDir.lengthSq() > 0.05;
      if (moving) {
        e.walkPhase += dt * 11;
        e.leftLeg.rotation.x = Math.sin(e.walkPhase) * 0.55;
        e.rightLeg.rotation.x = -Math.sin(e.walkPhase) * 0.55;
      } else {
        e.leftLeg.rotation.x = THREE.MathUtils.lerp(e.leftLeg.rotation.x, 0, Math.min(1, dt * 10));
        e.rightLeg.rotation.x = THREE.MathUtils.lerp(e.rightLeg.rotation.x, 0, Math.min(1, dt * 10));
      }
    }
  }

  _updateBossSpecials(e, dt, targetPos, dist) {
    const hpRatio = e.hp / e.maxHp;
    if (hpRatio < 0.65 && e.bossPhase < 2) {
      e.bossPhase = 2;
      if (!e.reinforceCalled2) {
        e.reinforceCalled2 = true;
        if (this.onBossSpawnReinforcements) this.onBossSpawnReinforcements(e.pos, 3);
      }
    }
    if (hpRatio < 0.35 && e.bossPhase < 3) {
      e.bossPhase = 3;
      e.rageTimer = 8.0;
      if (!e.reinforceCalled3) {
        e.reinforceCalled3 = true;
        if (this.onBossSpawnReinforcements) this.onBossSpawnReinforcements(e.pos, 4);
      }
    }

    if (e.rageTimer > 0) {
      e.rageTimer -= dt;
      if (e.auraLight) e.auraLight.intensity = 18 + Math.sin(performance.now() * 0.02) * 8;
    } else if (e.auraLight) {
      e.auraLight.intensity = 7;
    }

    // Zareo unique plasma mortar barrage
    e.mortarCooldown -= dt;
    if (e.mortarCooldown <= 0 && dist < 45) {
      e.mortarCooldown = e.bossPhase === 3 ? 3.8 : 5.6;
      const origin = e.pos.clone().add(new THREE.Vector3(0, 2.3, 0));
      const dir = new THREE.Vector3().subVectors(targetPos, origin).normalize();
      this._spawnEnemyMortar(origin, dir);
    }
  }

  _spawnEnemyMortar(origin, dir) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    mesh.position.copy(origin);
    this.scene.add(mesh);

    this.enemyProjectiles.push({
      mesh,
      vel: dir.multiplyScalar(22),
      life: 4.0,
      damage: 28,
      radius: 4.2
    });
    this.audio.playGunshot('rocket', 0.75);
  }

  _updateEnemyProjectiles(dt, player, allies) {
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const p = this.enemyProjectiles[i];
      p.life -= dt;
      const step = p.vel.clone().multiplyScalar(dt);
      const dir = step.clone().normalize();
      const dist = step.length();

      const wallD = this.world.raycast(p.mesh.position, dir, dist + 0.25);
      const hitPlayer = p.mesh.position.distanceTo(player.pos.clone().add(new THREE.Vector3(0, 1, 0))) < 1.1;

      if (wallD <= dist + 0.25 || hitPlayer || p.life <= 0) {
        const pos = p.mesh.position.clone();
        this.scene.remove(p.mesh);
        this.enemyProjectiles.splice(i, 1);

        this.particles.spawnExplosion(pos, p.radius);
        this.audio.playExplosion(0.65);

        const dPlayer = pos.distanceTo(player.pos.clone().add(new THREE.Vector3(0, 0.9, 0)));
        if (dPlayer < p.radius) {
          const dmg = Math.round(p.damage * (1 - dPlayer / p.radius));
          if (dmg > 2) player.takeDamage(dmg);
        }
        for (const a of allies) {
          if (a.downed) continue;
          const dA = pos.distanceTo(a.pos);
          if (dA < p.radius) {
            a.takeDamage(p.damage * 0.5);
          }
        }
      } else {
        p.mesh.position.add(step);
      }
    }
  }

  _fireEnemyShot(enemy, origin, targetPos, targetObj, targetIsPlayer) {
    const dir = new THREE.Vector3().subVectors(targetPos, origin).normalize();
    const spread = enemy.def.accuracy;
    dir.x += (Math.random() - 0.5) * 2 * spread;
    dir.y += (Math.random() - 0.5) * 2 * spread;
    dir.z += (Math.random() - 0.5) * 2 * spread;
    dir.normalize();

    const distToTarget = origin.distanceTo(targetPos);
    const wallDist = this.world.raycast(origin, dir, 70);
    const endPos = origin.clone().addScaledVector(dir, Math.min(wallDist, 65));

    const muzzlePos = origin.clone().addScaledVector(dir, 0.6);
    this.particles.spawnTracer(muzzlePos, endPos, enemy.def.accent, 0.032, 0.08);
    this.particles.spawnFlashLight(muzzlePos, enemy.def.accent, 10, 7, 0.05);

    const audScale = Math.max(0.15, 1 - distToTarget * 0.018);
    this.audio.playGunshot(enemy.def.weaponSound, audScale * 0.55);

    if (wallDist >= distToTarget - 0.45) {
      // Check perpendicular ray distance to target capsule
      const closestPt = origin.clone().addScaledVector(dir, distToTarget);
      const missDist = closestPt.distanceTo(targetPos);
      if (missDist < 0.72) {
        if (targetIsPlayer) {
          // Shotgunner falloff so it punishes close combat without sniping across the map
          let dmg = enemy.def.damage;
          if (enemy.typeId === 'shotgunner' && distToTarget > 11) {
            dmg = Math.max(4, Math.round(dmg * (11 / distToTarget)));
          }
          targetObj.takeDamage(dmg);
        } else {
          targetObj.takeDamage(enemy.def.damage * 0.7);
        }
      }
    }
  }
}
