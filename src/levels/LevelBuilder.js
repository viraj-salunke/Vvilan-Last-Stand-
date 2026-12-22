import * as THREE from 'three';
import { TextureLibrary } from '../core/TextureLibrary.js';

export class LevelBuilder {
  constructor(scene, collisionWorld) {
    this.scene = scene;
    this.world = collisionWorld;
    this.levelGroup = new THREE.Group();
    this.scene.add(this.levelGroup);
    this.animatedProps = [];
    this.weatherPoints = null;
  }

  clear() {
    this.levelGroup.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          m.dispose();
        }
      }
    });
    while (this.levelGroup.children.length > 0) {
      this.levelGroup.remove(this.levelGroup.children[0]);
    }
    this.animatedProps.length = 0;
    this.weatherPoints = null;
    this.world.clear();
  }

  _makeGroundTexture(baseHex, lineHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = `#${baseHex.toString(16).padStart(6, '0')}`;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle noise speckle
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }

    ctx.strokeStyle = `#${lineHex.toString(16).padStart(6, '0')}`;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 256);
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(34, 34);
    return tex;
  }

  buildMissionEnvironment(missionCfg) {
    this.clear();
    const theme = missionCfg.theme;
    const coverPoints = [];

    // Sky dome gradient + atmospheric fog
    this.scene.background = new THREE.Color(theme.sky);
    this.scene.fog = new THREE.FogExp2(theme.fog, theme.fogDensity || 0.014);
    const skyTex = TextureLibrary.getSkyTexture(theme.sky, theme.fog);
    if (skyTex) {
      const skyDome = new THREE.Mesh(
        new THREE.SphereGeometry(195, 16, 12),
        new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
      );
      this.levelGroup.add(skyDome);
    }

    // Lighting
    const hemi = new THREE.HemisphereLight(theme.hemiSky, theme.hemiGround, theme.hemiIntensity ?? 0.9);
    this.levelGroup.add(hemi);

    const dir = new THREE.DirectionalLight(theme.sunColor, theme.sunIntensity ?? 1.25);
    dir.position.set(35, 55, 25);
    dir.castShadow = true;
    dir.shadow.mapSize.set(512, 512);
    dir.shadow.camera.near = 5;
    dir.shadow.camera.far = 140;
    const sBounds = 55;
    dir.shadow.camera.left = -sBounds;
    dir.shadow.camera.right = sBounds;
    dir.shadow.camera.top = sBounds;
    dir.shadow.camera.bottom = -sBounds;
    this.levelGroup.add(dir);

    // Ground plane with rich weathered aggregate texture
    const size = missionCfg.arenaSize || { w: 92, d: 92 };
    const groundTex = TextureLibrary.getGroundTexture(theme.ground, theme.groundGrid);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(size.w + 40, size.d + 40),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.9, metalness: 0.1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.levelGroup.add(ground);

    // Arena Perimeter Walls + Distant Skyline Silhouette
    const wallTex = TextureLibrary.getCrateTexture(theme.wallColor, theme.groundGrid);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: wallTex, roughness: 0.82, metalness: 0.18 });
    const hw = size.w * 0.5;
    const hd = size.d * 0.5;
    const wh = 8;

    this._addBoxBlock(0, wh * 0.5, -hd, size.w, wh, 2, wallMat);
    this._addBoxBlock(0, wh * 0.5, hd, size.w, wh, 2, wallMat);
    this._addBoxBlock(-hw, wh * 0.5, 0, 2, wh, size.d, wallMat);
    this._addBoxBlock(hw, wh * 0.5, 0, 2, wh, size.d, wallMat);

    // Surrounding cityscape silhouettes beyond perimeter with illuminated window facades
    const facadeTex = TextureLibrary.getBuildingFacadeTexture(theme.bgBuilding || 0x0f172a, theme.accent || 0xfbbf24);
    const bgMat = new THREE.MeshStandardMaterial({
      color: facadeTex ? 0xffffff : (theme.bgBuilding || 0x0f172a),
      map: facadeTex || undefined,
      roughness: 0.78,
      metalness: 0.22
    });
    for (let i = 0; i < 34; i++) {
      const ang = (i / 34) * Math.PI * 2;
      const dist = Math.max(hw, hd) + 14 + (i % 4) * 9;
      const bw = 7 + (i % 5) * 3;
      const bh = 14 + ((i * 7) % 24);
      const bx = Math.cos(ang) * dist;
      const bz = Math.sin(ang) * dist;
      const bg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), bgMat);
      bg.position.set(bx, bh * 0.5, bz);
      this.levelGroup.add(bg);
    }

    // Build custom blocks from mission config with stenciled military crate textures
    const crateTex = TextureLibrary.getCrateTexture(theme.coverColor || 0x475569, theme.accent || 0xf59e0b);
    const crateMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: crateTex, roughness: 0.68, metalness: 0.28 });
    const trimMat = new THREE.MeshStandardMaterial({ color: theme.accent, emissive: theme.accent, emissiveIntensity: 0.35 });

    for (const b of missionCfg.blocks || []) {
      const mat = b.accent ? trimMat : b.wall ? wallMat : crateMat;
      this._addBoxBlock(b.x, b.y ?? b.h * 0.5, b.z, b.w, b.h, b.d, mat);
      if (b.cover !== false && b.h >= 1.1 && b.h <= 3.5) {
        coverPoints.push(
          new THREE.Vector3(b.x, 0, b.z + b.d * 0.5 + 1.35),
          new THREE.Vector3(b.x, 0, b.z - b.d * 0.5 - 1.35)
        );
      }
    }

    // Accent lights / burning barrels / streetlamps (cap dynamic PointLights to keep shader fast)
    const lights = missionCfg.lights || [];
    lights.forEach((lp, idx) => {
      this._addLightProp(lp.x, lp.z, lp.color ?? theme.accent, lp.fire, idx < 2);
    });

    // Optional weather particles (snow / ash / embers)
    if (theme.weather) {
      this._buildWeather(theme.weather, size);
    }

    return { coverPoints };
  }

  _addBoxBlock(x, y, z, w, h, d, mat) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.levelGroup.add(mesh);
    this.world.addBox(x, y, z, w, h, d);
    return mesh;
  }

  _addLightProp(x, z, color, isFire = false, createRealLight = false) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, isFire ? 0.95 : 4.6, 8),
      new THREE.MeshStandardMaterial({ color: isFire ? 0x451a03 : 0x1e293b, roughness: 0.7 })
    );
    pole.position.set(x, isFire ? 0.48 : 2.3, z);
    this.levelGroup.add(pole);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(isFire ? 0.3 : 0.24, 8, 8),
      new THREE.MeshBasicMaterial({ color })
    );
    bulb.position.set(x, isFire ? 1.08 : 4.65, z);
    this.levelGroup.add(bulb);

    let light = null;
    if (createRealLight) {
      light = new THREE.PointLight(color, isFire ? 14 : 18, 22);
      light.position.set(x, isFire ? 1.35 : 4.5, z);
      this.levelGroup.add(light);
    }

    this.world.addBox(x, 0.5, z, 0.6, 1.2, 0.6);

    if (isFire) {
      this.animatedProps.push((t) => {
        const pulse = 1 + Math.sin(t * 11 + x) * 0.16;
        bulb.scale.setScalar(pulse);
        if (light) light.intensity = 12 + Math.sin(t * 11 + x) * 3.5;
      });
    }
  }

  _buildWeather(type, size) {
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * size.w;
      pos[i * 3 + 1] = Math.random() * 24;
      pos[i * 3 + 2] = (Math.random() - 0.5) * size.d;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const isSnow = type === 'snow';
    const mat = new THREE.PointsMaterial({
      color: isSnow ? 0xe0f2fe : 0xfb923c,
      size: isSnow ? 0.16 : 0.14,
      transparent: true,
      opacity: 0.72
    });
    this.weatherPoints = { pts: new THREE.Points(geo, mat), isSnow };
    this.levelGroup.add(this.weatherPoints.pts);
  }

  // Dying General prop for Mission 1 ("Last Orders")
  spawnDyingGeneral(pos) {
    const group = new THREE.Group();
    group.position.copy(pos);

    const uniMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.65, metalness: 0.18 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.45, metalness: 0.7 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd6b59c, roughness: 0.8 });

    // Grounded contact shadow disc
    const shadowTex = TextureLibrary.getContactShadowTexture();
    if (shadowTex) {
      const sDisc = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 2.0),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.82 })
      );
      sDisc.rotation.x = -Math.PI * 0.5;
      sDisc.position.set(0, 0.025, 0.15);
      group.add(sDisc);
    }

    // Kneeling / slumped General leaning against tactical crate
    const crateTex = TextureLibrary.getCrateTexture(0x334155, 0xf59e0b);
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.95, 1.1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: crateTex || undefined, roughness: 0.78 })
    );
    crate.position.set(0, 0.48, -0.7);
    group.add(crate);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.23, 0.72, 12), uniMat);
    torso.scale.set(1.1, 1, 0.76);
    torso.position.set(0, 0.62, 0);
    torso.rotation.x = 0.25;
    const epL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.12), goldMat);
    epL.position.set(-0.28, 0.92, 0.06);
    const epR = epL.clone();
    epR.position.x = 0.28;
    const medal = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.04), goldMat);
    medal.position.set(0.13, 0.72, 0.22);

    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.48, 8), uniMat);
    armL.position.set(-0.32, 0.54, 0.18);
    armL.rotation.set(0.75, 0, -0.35);
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.48, 8), uniMat);
    armR.position.set(0.32, 0.46, 0.22);
    armR.rotation.set(1.1, 0, 0.25);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), skinMat);
    head.scale.set(0.95, 1.06, 1.0);
    head.position.set(0, 1.12, 0.1);

    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.11, 14), uniMat);
    capCrown.position.set(0, 1.28, 0.1);
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.16), darkMat);
    capBrim.position.set(0, 1.23, 0.24);
    const capBadge = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), goldMat);
    capBadge.position.set(0, 1.29, 0.26);

    const legGeo = new THREE.CylinderGeometry(0.105, 0.09, 0.65, 10);
    const legL = new THREE.Mesh(legGeo, uniMat);
    legL.position.set(-0.15, 0.17, 0.34);
    legL.rotation.x = Math.PI * 0.48;
    const legR = new THREE.Mesh(legGeo, uniMat);
    legR.position.set(0.15, 0.17, 0.32);
    legR.rotation.set(Math.PI * 0.48, 0.18, 0);
    const sidearm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.09, 0.24), darkMat);
    sidearm.position.set(0.42, 0.06, 0.45);
    sidearm.rotation.set(0, -0.5, Math.PI * 0.45);

    // Emergency flare on ground
    const flare = new THREE.PointLight(0xf59e0b, 12, 12);
    flare.position.set(0.75, 0.5, 0.6);
    const flareMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.28, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    flareMesh.position.set(0.75, 0.14, 0.6);

    group.add(torso, epL, epR, medal, armL, armR, head, capCrown, capBrim, capBadge, legL, legR, sidearm, flare, flareMesh);
    this.levelGroup.add(group);
    this.world.addBox(pos.x, 0.5, pos.z - 0.7, 1.4, 1.0, 1.1);

    let isDead = false;
    this.animatedProps.push((t) => {
      if (!isDead) {
        head.rotation.x = 0.15 + Math.sin(t * 2.2) * 0.08;
        flare.intensity = 10 + Math.sin(t * 14) * 3;
      } else {
        head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, 0.75, 0.08);
        torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0.55, 0.08);
        flare.intensity = 3;
      }
    });

    return {
      group,
      markDead: () => {
        isDead = true;
      }
    };
  }

  // Shipping Container with animated swinging double doors (Missions 2-7)
  spawnLockedContainer(pos, yaw = 0, color = 0x0284c7) {
    const group = new THREE.Group();
    group.position.copy(pos);
    group.rotation.y = yaw;

    const contTex = TextureLibrary.getContainerTexture(color);
    const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: contTex, roughness: 0.58, metalness: 0.42 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });

    // Container walls (hollow front so player sees inside when opened!)
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.9, 0.22), cMat);
    back.position.set(0, 1.45, -2.9);
    const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.9, 6.0), cMat);
    leftW.position.set(-1.5, 1.45, 0);
    const rightW = leftW.clone();
    rightW.position.x = 1.5;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 6.0), cMat);
    roof.position.set(0, 2.9, 0);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.16, 5.9), darkMat);
    floor.position.set(0, 0.08, 0);

    // Doors pivoted at front corners
    const doorPivotL = new THREE.Group();
    doorPivotL.position.set(-1.45, 1.45, 2.95);
    const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.75, 0.16), cMat);
    doorL.position.x = 0.71;
    doorPivotL.add(doorL);

    const doorPivotR = new THREE.Group();
    doorPivotR.position.set(1.45, 1.45, 2.95);
    const doorR = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.75, 0.16), cMat);
    doorR.position.x = -0.71;
    doorPivotR.add(doorR);

    // Glowing lock panel
    const lockBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.45, 0.25),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    lockBeacon.position.set(0, 1.6, 3.08);

    const interiorLight = new THREE.PointLight(0x38bdf8, 8, 10);
    interiorLight.position.set(0, 2.3, 0);

    group.add(back, leftW, rightW, roof, floor, doorPivotL, doorPivotR, lockBeacon, interiorLight);
    this.levelGroup.add(group);

    // Collision box for the container body
    const cos = Math.abs(Math.cos(yaw));
    const sin = Math.abs(Math.sin(yaw));
    const bw = 3.2 * cos + 6.0 * sin;
    const bd = 6.0 * cos + 3.2 * sin;
    this.world.addBox(pos.x, 1.5, pos.z, bw, 3.0, bd);

    let opened = false;
    let openAmt = 0;

    this.animatedProps.push((_, dt) => {
      if (opened && openAmt < 1) {
        openAmt = Math.min(1, openAmt + dt * 2.2);
        doorPivotL.rotation.y = -openAmt * 2.1;
        doorPivotR.rotation.y = openAmt * 2.1;
      }
    });

    const frontDir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const interactPos = pos.clone().addScaledVector(frontDir, 3.8);
    const spawnAllyPos = pos.clone().addScaledVector(frontDir, 4.4);

    return {
      interactPos,
      spawnAllyPos,
      open: () => {
        opened = true;
        lockBeacon.material.color.setHex(0x22c55e);
        lockBeacon.visible = false;
      }
    };
  }

  // Fortified Building Stronghold with lockable gate & freed civilians (Missions 8-15)
  spawnFortifiedBuilding(pos, labelText, themeColor = 0x475569) {
    const group = new THREE.Group();
    group.position.copy(pos);

    const wallMat = new THREE.MeshStandardMaterial({ color: themeColor, roughness: 0.78, metalness: 0.2 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 });

    // Fortified compound hall: back wall, side walls, roof overhang, laser gate across front
    const back = new THREE.Mesh(new THREE.BoxGeometry(12, 6.2, 0.8), wallMat);
    back.position.set(0, 3.1, -4.5);
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.8, 6.2, 9.5), wallMat);
    left.position.set(-5.6, 3.1, 0);
    const right = left.clone();
    right.position.x = 5.6;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.6, 9.8), darkMat);
    roof.position.set(0, 6.2, 0);

    // Front gate laser barrier (disappears on liberation)
    const gate = new THREE.Mesh(
      new THREE.PlaneGeometry(10.4, 4.4),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    gate.position.set(0, 2.2, 4.5);

    // Terminal console outside gate
    const consoleMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 1.35, 0.55),
      darkMat
    );
    consoleMesh.position.set(3.2, 0.68, 5.4);
    const consoleScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.55, 0.42),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    consoleScreen.position.set(3.2, 1.08, 5.69);

    // Stylized Civilians waiting inside
    const civilians = [];
    const civColors = [0x38bdf8, 0xfbbf24, 0x4ade80, 0xc084fc];
    for (let i = 0; i < 4; i++) {
      const civ = new THREE.Group();
      civ.position.set(-3.0 + i * 2.0, 0, -1.8);
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.8, 0.3),
        new THREE.MeshStandardMaterial({ color: civColors[i % civColors.length], roughness: 0.8 })
      );
      body.position.y = 0.82;
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.3, 0.3),
        new THREE.MeshStandardMaterial({ color: 0xe2c7b3, roughness: 0.8 })
      );
      head.position.y = 1.42;
      const legs = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.45, 0.26),
        darkMat
      );
      legs.position.y = 0.22;
      civ.add(body, head, legs);
      group.add(civ);
      civilians.push(civ);
    }

    const intLight = new THREE.PointLight(0xf59e0b, 12, 16);
    intLight.position.set(0, 4.6, 0);

    group.add(back, left, right, roof, gate, consoleMesh, consoleScreen, intLight);
    this.levelGroup.add(group);

    // Wall collisions
    this.world.addBox(pos.x, 3.1, pos.z - 4.5, 12, 6.2, 0.8);
    this.world.addBox(pos.x - 5.6, 3.1, pos.z, 0.8, 6.2, 9.5);
    this.world.addBox(pos.x + 5.6, 3.1, pos.z, 0.8, 6.2, 9.5);
    this.world.addBox(pos.x + 3.2, 0.7, pos.z + 5.4, 0.9, 1.4, 0.6);

    let liberated = false;
    this.animatedProps.push((t) => {
      if (liberated) {
        civilians.forEach((c, idx) => {
          c.position.y = Math.abs(Math.sin(t * 6 + idx)) * 0.22;
        });
      }
    });

    return {
      terminalPos: new THREE.Vector3(pos.x + 3.2, 0, pos.z + 5.9),
      weaponPos: new THREE.Vector3(pos.x, 0, pos.z + 1.2),
      liberate: () => {
        liberated = true;
        gate.visible = false;
        consoleScreen.material.color.setHex(0x22c55e);
        intLight.color.setHex(0x22c55e);
      }
    };
  }

  // President Cell for Final Mission ("Zareo")
  spawnPresidentCell(pos) {
    const group = new THREE.Group();
    group.position.copy(pos);

    const cageMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.8, 4.2), cageMat);
    frame.position.y = 1.9;
    frame.visible = false; // reference bounds

    // Pillars + glowing containment field
    for (const sx of [-2.3, 2.3]) {
      for (const sz of [-1.8, 1.8]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.8, 0.35), cageMat);
        pillar.position.set(sx, 1.9, sz);
        group.add(pillar);
      }
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.3, 4.1), cageMat);
    roof.position.y = 3.8;
    const forceField = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 3.5, 3.4),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.22 })
    );
    forceField.position.y = 1.75;

    // President NPC (navy suit + crimson tie + golden Vvilan lapel)
    const pres = new THREE.Group();
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
    const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.34), suitMat);
    pBody.position.y = 1.0;
    const pTie = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.36), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
    pTie.position.y = 1.06;
    const pShirt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.25, 0.35), shirtMat);
    pShirt.position.y = 1.3;
    const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), new THREE.MeshStandardMaterial({ color: 0xdec2aa }));
    pHead.position.y = 1.62;
    const pLegs = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.3), suitMat);
    pLegs.position.y = 0.29;
    pres.add(pBody, pTie, pShirt, pHead, pLegs);

    const cellLight = new THREE.PointLight(0x38bdf8, 10, 12);
    cellLight.position.set(0, 3.0, 0);

    group.add(roof, forceField, pres, cellLight);
    this.levelGroup.add(group);
    this.world.addBox(pos.x, 1.8, pos.z, 4.6, 3.6, 3.6);

    return {
      interactPos: new THREE.Vector3(pos.x, 0, pos.z + 2.9),
      unlock: () => {
        forceField.material.color.setHex(0x22c55e);
        forceField.material.opacity = 0.08;
      },
      rescue: () => {
        forceField.visible = false;
        cellLight.color.setHex(0x22c55e);
      }
    };
  }

  update(dt, time) {
    for (const fn of this.animatedProps) {
      fn(time, dt);
    }
    if (this.weatherPoints) {
      const { pts, isSnow } = this.weatherPoints;
      const attr = pts.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i);
        let x = attr.getX(i);
        if (isSnow) {
          y -= dt * 3.4;
          x += Math.sin(time + i) * dt * 0.6;
          if (y < 0) y = 24;
        } else {
          y += dt * 1.4;
          x += Math.cos(time * 0.8 + i) * dt * 0.4;
          if (y > 24) y = 0;
        }
        attr.setXY(i, x, y);
      }
      attr.needsUpdate = true;
    }
  }
}
