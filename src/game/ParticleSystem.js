import * as THREE from 'three';

// Pooled/zero-recompile visual effects: tracers, bursts, explosions, shell casings, persistent flash lights
export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.tracers = [];
    this.matCache = new Map();

    this._boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this._sphereGeo = new THREE.SphereGeometry(1, 8, 8);
    this._casingGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.045, 6);
    this._casingMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.85, roughness: 0.25 });

    // Unit cylinder oriented along +Z for zero-allocation tracer scaling
    this._tracerGeo = new THREE.CylinderGeometry(1, 0.4, 1, 5);
    this._tracerGeo.translate(0, 0.5, 0);
    this._tracerGeo.rotateX(Math.PI * 0.5);

    // Persistent flash lights kept in scene at intensity=0 to avoid WebGL shader recompiles on gunfire
    this.flashPool = [];
    for (let i = 0; i < 2; i++) {
      const light = new THREE.PointLight(0xfbbf24, 0, 14);
      this.scene.add(light);
      this.flashPool.push({ light, life: 0, maxLife: 0.06, baseIntensity: 0 });
    }
    this._flashCursor = 0;
  }

  _getBasicMat(color, additive = false) {
    const key = `${color}_${additive ? 1 : 0}`;
    let mat = this.matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial(
        additive
          ? {
              color,
              transparent: true,
              opacity: 0.85,
              blending: THREE.AdditiveBlending,
              depthWrite: false
            }
          : { color }
      );
      this.matCache.set(key, mat);
    }
    return mat;
  }

  clear() {
    for (const p of this.particles) this.scene.remove(p.mesh);
    for (const t of this.tracers) this.scene.remove(t.mesh);
    this.particles.length = 0;
    this.tracers.length = 0;
    for (const f of this.flashPool) {
      f.life = 0;
      f.light.intensity = 0;
    }
  }

  spawnTracer(start, end, color = 0xfef08a, width = 0.035, life = 0.09) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dz = end.z - start.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.1) return;

    const mat = this._getBasicMat(color, true);
    const mesh = new THREE.Mesh(this._tracerGeo, mat);
    mesh.position.copy(start);
    mesh.lookAt(end);
    mesh.scale.set(width, width, dist);
    this.scene.add(mesh);

    this.tracers.push({ mesh, width, dist, life, maxLife: life });
  }

  spawnBurst(pos, color, count = 6, speed = 5, scale = 0.08, life = 0.32, gravity = 12) {
    const mat = this._getBasicMat(color, false);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this._boxGeo, mat);
      mesh.position.copy(pos);
      const s = scale * (0.6 + Math.random() * 0.8);
      mesh.scale.set(s, s, s);
      this.scene.add(mesh);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.4 + 0.2,
        (Math.random() - 0.5) * 2
      ).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));

      this.particles.push({
        mesh,
        vel,
        baseScale: s,
        life: life * (0.7 + Math.random() * 0.5),
        maxLife: life,
        gravity,
        spin: 8 + Math.random() * 8
      });
    }
  }

  spawnShellCasing(origin, rightVec, upVec) {
    const mesh = new THREE.Mesh(this._casingGeo, this._casingMat);
    mesh.position.copy(origin);
    this.scene.add(mesh);

    const vel = new THREE.Vector3()
      .addScaledVector(rightVec, 2.4 + Math.random() * 1.2)
      .addScaledVector(upVec, 2.0 + Math.random() * 0.8);

    this.particles.push({
      mesh,
      vel,
      baseScale: 1,
      life: 0.7,
      maxLife: 0.7,
      gravity: 16,
      spin: 18
    });
  }

  spawnExplosion(pos, radius = 5) {
    this.spawnBurst(pos, 0xf97316, 14, 11, 0.28, 0.5, 7);
    this.spawnBurst(pos, 0xfef08a, 8, 7, 0.22, 0.32, 2);
    this.spawnBurst(pos, 0x334155, 10, 5, 0.4, 0.75, -1.8);

    const sphere = new THREE.Mesh(this._sphereGeo, this._getBasicMat(0xfb923c, true));
    sphere.position.copy(pos);
    sphere.scale.setScalar(0.5);
    this.scene.add(sphere);

    this.particles.push({
      mesh: sphere,
      vel: new THREE.Vector3(0, 0, 0),
      baseScale: 1,
      life: 0.26,
      maxLife: 0.26,
      gravity: 0,
      spin: 0,
      expandTo: radius * 0.75
    });

    this.spawnFlashLight(pos, 0xf97316, 40, 22, 0.22);
  }

  spawnFlashLight(pos, color = 0xfbbf24, intensity = 14, distance = 12, life = 0.06) {
    const slot = this.flashPool[this._flashCursor];
    this._flashCursor = (this._flashCursor + 1) % this.flashPool.length;
    slot.light.position.copy(pos);
    slot.light.color.setHex(color);
    slot.light.distance = distance;
    slot.light.intensity = intensity;
    slot.baseIntensity = intensity;
    slot.life = life;
    slot.maxLife = life;
  }

  update(dt) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        this.tracers.splice(i, 1);
      } else {
        const w = t.width * (t.life / t.maxLife);
        t.mesh.scale.set(w, w, t.dist);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }

      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.04) {
        p.mesh.position.y = 0.04;
        p.vel.y *= -0.35;
        p.vel.x *= 0.7;
        p.vel.z *= 0.7;
      }

      if (p.spin) {
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.y += p.spin * dt;
      }

      const ratio = p.life / p.maxLife;
      if (p.expandTo) {
        p.mesh.scale.setScalar(THREE.MathUtils.lerp(p.expandTo, 0.4, ratio));
      } else if (p.baseScale !== 1) {
        p.mesh.scale.setScalar(p.baseScale * ratio);
      }
    }

    for (const f of this.flashPool) {
      if (f.life > 0) {
        f.life -= dt;
        if (f.life <= 0) {
          f.light.intensity = 0;
        } else {
          f.light.intensity = f.baseIntensity * (f.life / f.maxLife);
        }
      }
    }
  }
}
