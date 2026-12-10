import * as THREE from 'three';

// Live atmospheric 3D backdrop rendered behind the pre-game story intro crawl
export class IntroScene {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050811);
    this.scene.fog = new THREE.FogExp2(0x0a0f1d, 0.018);

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 260);
    this.time = 0;
    this.embers = null;
    this.spotlights = [];
    this.fireLights = [];

    this._buildSkyline();
  }

  _buildSkyline() {
    const hemi = new THREE.HemisphereLight(0x334155, 0x1e1b18, 0.7);
    this.scene.add(hemi);

    const moon = new THREE.DirectionalLight(0x64748b, 0.75);
    moon.position.set(-40, 60, -30);
    this.scene.add(moon);

    // Ground plane
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);

    const bldgMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.15 });
    const winLitMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const winRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    // Generate dense dramatic skyline silhouettes
    for (let i = 0; i < 65; i++) {
      const w = 4 + Math.random() * 7;
      const d = 4 + Math.random() * 7;
      const h = 10 + Math.random() * 44;
      const x = (Math.random() - 0.5) * 140;
      const z = -15 - Math.random() * 95;
      if (Math.abs(x) < 6 && z > -28) continue;

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bldgMat);
      mesh.position.set(x, h / 2, z);
      this.scene.add(mesh);

      // Subtle scattered lit/burning windows
      if (Math.random() < 0.7) {
        const count = 3 + Math.floor(Math.random() * 6);
        for (let k = 0; k < count; k++) {
          const isFire = Math.random() < 0.35;
          const win = new THREE.Mesh(
            new THREE.PlaneGeometry(0.65, 0.9),
            isFire ? winRedMat : winLitMat
          );
          win.position.set(
            x + (Math.random() - 0.5) * (w * 0.7),
            3 + Math.random() * (h - 5),
            z + d * 0.5 + 0.05
          );
          this.scene.add(win);
        }
      }
    }

    // Distant fire glow pools (2 key lights for fast rendering)
    for (let i = 0; i < 2; i++) {
      const fl = new THREE.PointLight(i % 2 === 0 ? 0xf97316 : 0xef4444, 48, 56);
      fl.position.set((i === 0 ? -24 : 24), 6, -42);
      this.scene.add(fl);
      this.fireLights.push({ light: fl, base: 48, phase: i * 2.1 });
    }

    // Sweeping Backwalls searchlight beams
    const beamGeo = new THREE.ConeGeometry(4.5, 58, 16, 1, true);
    beamGeo.translate(0, 29, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.06,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    [-26, 22].forEach((bx, idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(bx, 0, -52);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.rotation.z = 0.28;
      pivot.add(beam);
      this.scene.add(pivot);
      this.spotlights.push({ pivot, speed: 0.35 + idx * 0.14, offset: idx * 2.1 });
    });

    // Rising ash & embers
    const count = 380;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 80;
      pos[i * 3 + 1] = Math.random() * 32;
      pos[i * 3 + 2] = -5 - Math.random() * 70;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfb923c,
      size: 0.22,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending
    });
    this.embers = new THREE.Points(geo, mat);
    this.scene.add(this.embers);
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update(dt, renderer) {
    this.time += dt;

    // Slow cinematic pan over ruined city
    this.camera.position.set(
      Math.sin(this.time * 0.08) * 14,
      11 + Math.sin(this.time * 0.15) * 1.4,
      18 - Math.sin(this.time * 0.05) * 6
    );
    this.camera.lookAt(Math.sin(this.time * 0.06) * 5, 8.5, -45);

    for (const s of this.spotlights) {
      s.pivot.rotation.y = Math.sin(this.time * s.speed + s.offset) * 0.7;
    }

    for (const f of this.fireLights) {
      f.light.intensity = f.base + Math.sin(this.time * 7.5 + f.phase) * 10 + Math.cos(this.time * 13 + f.phase) * 5;
    }

    if (this.embers) {
      const attr = this.embers.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) + dt * (1.1 + (i % 5) * 0.25);
        let x = attr.getX(i) + Math.sin(this.time + i) * dt * 0.4;
        if (y > 32) y = 0;
        attr.setXY(i, x, y);
      }
      attr.needsUpdate = true;
    }

    renderer.render(this.scene, this.camera);
  }
}
