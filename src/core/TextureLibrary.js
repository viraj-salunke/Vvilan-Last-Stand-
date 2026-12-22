import * as THREE from 'three';

// Shared procedural PBR texture & skin generator (zero external asset dependencies, cached once)
class TextureLibraryImpl {
  constructor() {
    this.cache = new Map();
  }

  _makeCanvas(w, h, drawFn, repeatX = 1, repeatY = 1) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  getCamoTexture(key, c1, c2, c3, repeat = 2) {
    const id = `camo_${key}_${c1}_${c2}_${c3}_${repeat}`;
    if (this.cache.has(id)) return this.cache.get(id);

    const tex = this._makeCanvas(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = c1;
        ctx.fillRect(0, 0, w, h);

        // Tactical digital / Tiger-stripe blotches
        let seed = key.length * 97 + 13;
        const rand = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };

        for (let i = 0; i < 65; i++) {
          ctx.fillStyle = i % 2 === 0 ? c2 : c3;
          const bw = 18 + rand() * 44;
          const bh = 10 + rand() * 24;
          ctx.fillRect(rand() * (w - bw * 0.5), rand() * (h - bh * 0.5), bw, bh);
        }

        // Fabric micro-weave
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        for (let y = 0; y < h; y += 4) {
          ctx.fillRect(0, y, w, 1);
        }
        for (let x = 0; x < w; x += 4) {
          ctx.fillRect(x, 0, 1, h);
        }
      },
      repeat,
      repeat
    );

    this.cache.set(id, tex);
    return tex;
  }

  getCarbonTexture(tint = '#1e293b') {
    const id = `carbon_${tint}`;
    if (this.cache.has(id)) return this.cache.get(id);

    const tex = this._makeCanvas(
      128,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = tint;
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 8) {
          for (let x = 0; x < w; x += 8) {
            ctx.fillStyle = (x + y) % 16 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.28)';
            ctx.fillRect(x, y, 6, 4);
            ctx.fillStyle = 'rgba(255,255,255,0.04)';
            ctx.fillRect(x + 2, y + 4, 4, 4);
          }
        }
      },
      3,
      3
    );

    this.cache.set(id, tex);
    return tex;
  }

  getCrateTexture(baseHex, stripeHex) {
    const id = `crate_${baseHex}_${stripeHex}`;
    if (this.cache.has(id)) return this.cache.get(id);

    const base = `#${baseHex.toString(16).padStart(6, '0')}`;
    const stripe = `#${stripeHex.toString(16).padStart(6, '0')}`;

    const tex = this._makeCanvas(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);

        // Panel ribs / border
        ctx.strokeStyle = 'rgba(0,0,0,0.42)';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, w - 16, h - 16);

        // Diagonal military hazard stripe band
        ctx.fillStyle = stripe;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(14, h - 48, w - 28, 22);
        ctx.globalAlpha = 1.0;

        // Cross brace & rivet bolts
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(20, 20);
        ctx.lineTo(w - 20, h - 20);
        ctx.stroke();

        for (let i = 0; i < 320; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
          ctx.fillRect((i * 73) % w, (i * 137) % h, 3, 3);
        }
      },
      1,
      1
    );

    this.cache.set(id, tex);
    return tex;
  }

  getContainerTexture(colorHex) {
    const id = `cont_${colorHex}`;
    if (this.cache.has(id)) return this.cache.get(id);

    const base = `#${colorHex.toString(16).padStart(6, '0')}`;
    const tex = this._makeCanvas(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);

        // Corrugated steel vertical ribs
        for (let x = 0; x < w; x += 16) {
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(x, 0, 6, h);
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(x + 6, 0, 3, h);
        }
        // Rust/weathering bottom edge
        const grad = ctx.createLinearGradient(0, h - 60, 0, h);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(25,15,10,0.45)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, h - 60, w, 60);
      },
      2,
      1
    );

    this.cache.set(id, tex);
    return tex;
  }

  getGroundTexture(baseHex, lineHex) {
    const id = `ground_${baseHex}_${lineHex}`;
    if (this.cache.has(id)) return this.cache.get(id);

    const base = `#${baseHex.toString(16).padStart(6, '0')}`;
    const line = `#${lineHex.toString(16).padStart(6, '0')}`;

    const tex = this._makeCanvas(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);

        // Rich asphalt / concrete aggregate grain
        for (let i = 0; i < 3600; i++) {
          ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.075)';
          ctx.fillRect((i * 197) % w, (i * 313) % h, 2 + (i % 3), 2 + (i % 2));
        }

        // Subtle tactical slab seams
        ctx.strokeStyle = line;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 3;
        ctx.strokeRect(0, 0, w, h);
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 0);
        ctx.lineTo(w * 0.5, h);
        ctx.moveTo(0, h * 0.5);
        ctx.lineTo(w, h * 0.5);
        ctx.stroke();

        // Weathering cracks
        ctx.globalAlpha = 0.16;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(40, 90);
        ctx.lineTo(125, 145);
        ctx.lineTo(190, 130);
        ctx.moveTo(320, 380);
        ctx.lineTo(410, 440);
        ctx.stroke();
        ctx.globalAlpha = 1.0;
      },
      26,
      26
    );

    this.cache.set(id, tex);
    return tex;
  }

  getSkyTexture(topHex, bottomHex) {
    const id = `sky_${topHex}_${bottomHex}`;
    if (this.cache.has(id)) return this.cache.get(id);

    const top = `#${topHex.toString(16).padStart(6, '0')}`;
    const bot = `#${bottomHex.toString(16).padStart(6, '0')}`;

    const tex = this._makeCanvas(
      256,
      256,
      (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, top);
        g.addColorStop(0.45, bot);
        g.addColorStop(0.54, '#3b4a62');
        g.addColorStop(0.65, bot);
        g.addColorStop(1, bot);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // Subtle high-altitude wispy cloud bands
        ctx.globalAlpha = 0.08;
        ctx.fillStyle = '#e2e8f0';
        for (let i = 0; i < 18; i++) {
          const cx = ((i * 53) % w);
          const cy = 30 + ((i * 29) % 85);
          const cw = 36 + ((i * 17) % 64);
          ctx.fillRect(cx, cy, cw, 3 + (i % 4));
        }
        ctx.globalAlpha = 1.0;
      },
      1,
      1
    );
    if (tex) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
    }

    this.cache.set(id, tex);
    return tex;
  }

  getContactShadowTexture() {
    const id = 'contact_shadow';
    if (this.cache.has(id)) return this.cache.get(id);

    const tex = this._makeCanvas(
      128,
      128,
      (ctx, w, h) => {
        const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.5);
        g.addColorStop(0, 'rgba(0,0,0,0.68)');
        g.addColorStop(0.55, 'rgba(0,0,0,0.32)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      },
      1,
      1
    );
    if (tex) {
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
    }

    this.cache.set(id, tex);
    return tex;
  }

  getFabricBumpTexture() {
    const id = 'fabric_bump';
    if (this.cache.has(id)) return this.cache.get(id);

    const tex = this._makeCanvas(
      128,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 4) {
          for (let x = 0; x < w; x += 4) {
            ctx.fillStyle = (x + y) % 8 === 0 ? '#9c9c9c' : '#646464';
            ctx.fillRect(x, y, 2, 2);
          }
        }
      },
      3,
      3
    );

    this.cache.set(id, tex);
    return tex;
  }

  getBuildingFacadeTexture(baseHex = 0x0f172a, litHex = 0xfbbf24) {
    const id = `facade_${baseHex}_${litHex}`;
    if (this.cache.has(id)) return this.cache.get(id);

    const base = `#${baseHex.toString(16).padStart(6, '0')}`;
    const lit = `#${litHex.toString(16).padStart(6, '0')}`;

    const tex = this._makeCanvas(
      128,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);

        let seed = (baseHex % 997) + 41;
        const rand = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };

        // Distant tower windows grid
        for (let y = 10; y < h - 14; y += 14) {
          for (let x = 8; x < w - 10; x += 12) {
            const r = rand();
            if (r < 0.24) {
              ctx.fillStyle = r < 0.1 ? lit : '#7dd3fc';
              ctx.globalAlpha = 0.35 + rand() * 0.4;
              ctx.fillRect(x, y, 6, 8);
            } else {
              ctx.fillStyle = 'rgba(0,0,0,0.35)';
              ctx.globalAlpha = 1.0;
              ctx.fillRect(x, y, 6, 8);
            }
          }
        }
        ctx.globalAlpha = 1.0;
      },
      1,
      1
    );

    this.cache.set(id, tex);
    return tex;
  }
}

export const TextureLibrary = new TextureLibraryImpl();
