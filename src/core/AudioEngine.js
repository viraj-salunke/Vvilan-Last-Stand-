// Procedural Web Audio API sound engine for Vvilan: Last Stand
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.volume = 0.8;
    this.unlocked = false;
    this.droneNodes = null;
    this.ambientTimer = null;
    this.muted = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = this.ctx.state === 'running';
      return this.unlocked;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    this.ctx = new AudioCtx();
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 6;

    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;

    this.compressor.connect(this.master);
    this.master.connect(this.ctx.destination);

    // Pre-generate 2 seconds of white noise
    const sr = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    return true;
  }

  unlock() {
    const ok = this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        this.unlocked = true;
      }).catch(() => {});
    }
    return ok;
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
    if (this.voiceAudio) {
      this.voiceAudio.muted = this.muted;
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
    if (this.voiceAudio) {
      this.voiceAudio.volume = Math.min(1, this.volume * 0.95);
    }
  }

  _ready() {
    if (!this.ctx || this.ctx.state !== 'running') return false;
    return true;
  }

  _noiseSource(duration) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = duration > 1.8;
    return src;
  }

  startIntroDrone() {
    if (!this._ready() || this.droneNodes) return;
    const now = this.ctx.currentTime;

    const droneGain = this.ctx.createGain();
    droneGain.gain.setValueAtTime(0.001, now);
    droneGain.gain.exponentialRampToValueAtTime(0.11, now + 1.8);
    droneGain.connect(this.compressor);

    // Rich detuned sub-bass + cinematic minor pad (A1, E2, C3, B3)
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(210, now);
    lp.frequency.linearRampToValueAtTime(420, now + 22);
    lp.connect(droneGain);

    const oscs = [];
    const voiceDefs = [
      { type: 'sawtooth', freq: 55.0, gain: 0.42 },
      { type: 'sawtooth', freq: 55.35, gain: 0.32 },
      { type: 'triangle', freq: 82.41, gain: 0.35 },
      { type: 'sine', freq: 130.81, gain: 0.22 }, // C3 minor third
      { type: 'triangle', freq: 246.94, gain: 0.11 } // B3 suspended tension
    ];
    for (const vd of voiceDefs) {
      const o = this.ctx.createOscillator();
      o.type = vd.type;
      o.frequency.value = vd.freq;
      const g = this.ctx.createGain();
      g.gain.value = vd.gain;
      o.connect(g);
      g.connect(lp);
      o.start(now);
      oscs.push(o);
    }

    // Subtle radio static texture
    const staticSrc = this._noiseSource(10);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1550;
    bp.Q.value = 2.6;
    const sg = this.ctx.createGain();
    sg.gain.value = 0.018;
    staticSrc.connect(bp);
    bp.connect(sg);
    sg.connect(droneGain);
    staticSrc.start(now);

    // Subtle rhythmic war-tension heartbeat pulse
    const pulseTimer = setInterval(() => {
      if (!this._ready() || this.muted) return;
      const t = this.ctx.currentTime;
      const pOsc = this.ctx.createOscillator();
      pOsc.type = 'sine';
      pOsc.frequency.setValueAtTime(62, t);
      pOsc.frequency.exponentialRampToValueAtTime(28, t + 0.45);
      const pg = this.ctx.createGain();
      pg.gain.setValueAtTime(0.085, t);
      pg.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      pOsc.connect(pg);
      pg.connect(this.compressor);
      pOsc.start(t);
      pOsc.stop(t + 0.55);
    }, 2000);

    this.droneNodes = { droneGain, oscs, staticSrc, pulseTimer };
  }

  stopIntroDrone() {
    if (!this.droneNodes || !this.ctx) return;
    const { droneGain, oscs, staticSrc, pulseTimer } = this.droneNodes;
    if (pulseTimer) clearInterval(pulseTimer);
    const now = this.ctx.currentTime;
    try {
      droneGain.gain.setTargetAtTime(0.0001, now, 0.25);
      setTimeout(() => {
        try {
          for (const o of oscs) o.stop();
          staticSrc.stop();
          droneGain.disconnect();
        } catch {}
      }, 900);
    } catch {}
    this.droneNodes = null;
  }

  // Play/sync the spoken voiceover track (/assets/intro-voiceover.mp3)
  playIntroVoiceover(currentSec = 0) {
    if (!this.voiceAudio) {
      this.voiceAudio = new Audio('/assets/intro-voiceover.mp3');
      this.voiceAudio.preload = 'auto';
      this.voiceAudio.volume = Math.min(1, this.volume * 0.95);
      this.voiceAudio.muted = this.muted;
      this.voiceAudio.addEventListener('error', () => {
        this.voiceUnavailable = true;
      });
    }
    if (this.voiceUnavailable) return Promise.resolve(false);
    try {
      if (Math.abs((this.voiceAudio.currentTime || 0) - currentSec) > 0.35) {
        this.voiceAudio.currentTime = Math.max(0, currentSec);
      }
      return this.voiceAudio.play().then(() => true).catch(() => false);
    } catch {
      return Promise.resolve(false);
    }
  }

  stopIntroVoiceover() {
    if (this.voiceAudio) {
      try {
        this.voiceAudio.pause();
        this.voiceAudio.currentTime = 0;
      } catch {}
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  speakFallbackLine(text) {
    if (this.muted || typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.95;
      u.pitch = 0.85;
      u.volume = Math.min(1, this.volume);
      window.speechSynthesis.speak(u);
    } catch {}
  }

  startAmbientWar() {
    this.stopAmbientWar();
    const tick = () => {
      if (this._ready()) {
        // Distant muffled artillery thump
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(70 + Math.random() * 25, now);
        osc.frequency.exponentialRampToValueAtTime(24, now + 0.55);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(g);
        g.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 0.68);
      }
      this.ambientTimer = setTimeout(tick, 4500 + Math.random() * 6500);
    };
    this.ambientTimer = setTimeout(tick, 2200);
  }

  stopAmbientWar() {
    if (this.ambientTimer) {
      clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
  }

  playGunshot(weaponId, distanceScale = 1.0) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.04, Math.min(1, distanceScale));

    const presets = {
      pistol:  { dur: 0.14, freq: 1100, q: 1.0, punch: 190, gain: 0.42 },
      smg:     { dur: 0.09, freq: 1450, q: 1.1, punch: 210, gain: 0.34 },
      ar:      { dur: 0.13, freq: 1200, q: 0.9, punch: 175, gain: 0.42 },
      shotgun: { dur: 0.28, freq: 720,  q: 0.6, punch: 115, gain: 0.68 },
      sniper:  { dur: 0.38, freq: 1600, q: 0.7, punch: 140, gain: 0.72 },
      lmg:     { dur: 0.14, freq: 980,  q: 0.85, punch: 155, gain: 0.45 },
      heavy:   { dur: 0.22, freq: 620,  q: 0.8, punch: 110, gain: 0.56 },
      burst:   { dur: 0.11, freq: 1500, q: 1.2, punch: 205, gain: 0.38 },
      rocket:  { dur: 0.42, freq: 450,  q: 0.6, punch: 95,  gain: 0.60 },
      rail:    { dur: 0.35, freq: 2400, q: 2.2, punch: 340, gain: 0.62 }
    };
    const p = presets[weaponId] || presets.ar;

    // Noise burst
    const nSrc = this._noiseSource(p.dur);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(p.freq * (distanceScale < 0.8 ? 0.75 : 1), now);
    filter.frequency.exponentialRampToValueAtTime(220, now + p.dur);
    filter.Q.value = p.q;

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(p.gain * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + p.dur);

    nSrc.connect(filter);
    filter.connect(ng);
    ng.connect(this.compressor);
    nSrc.start(now);
    nSrc.stop(now + p.dur + 0.02);

    // Sub punch body
    const osc = this.ctx.createOscillator();
    osc.type = weaponId === 'rail' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(p.punch, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + Math.min(0.16, p.dur));

    const og = this.ctx.createGain();
    og.gain.setValueAtTime(p.gain * 0.85 * vol, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.18, p.dur));

    osc.connect(og);
    og.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.2);

    // Shell casing clink for player shots
    if (distanceScale >= 0.95 && weaponId !== 'rocket' && weaponId !== 'rail') {
      setTimeout(() => this._playCasingPing(), 160 + Math.random() * 80);
    }
  }

  _playCasingPing() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 3400 + Math.random() * 900;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.025, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.055);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playDryFire() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(600, now + 0.03);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  playReload(stage = 'start') {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const freq = stage === 'start' ? 520 : 880;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.4, now + 0.05);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playHitMarker(headshot = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = headshot ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(headshot ? 1950 : 1250, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 950 : 700, now + 0.055);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(headshot ? 0.24 : 0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playKillConfirm() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    [680, 1020].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, now + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.09);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.1);
    });
  }

  playPlayerDamage() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playFootstep(sprinting = false, crouched = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const vol = crouched ? 0.035 : sprinting ? 0.12 : 0.075;
    const nSrc = this._noiseSource(0.07);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320 + Math.random() * 120;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    nSrc.connect(lp);
    lp.connect(g);
    g.connect(this.compressor);
    nSrc.start(now);
    nSrc.stop(now + 0.08);
  }

  playExplosion(distanceScale = 1.0) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.12, Math.min(1, distanceScale));

    const nSrc = this._noiseSource(0.9);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(950, now);
    lp.frequency.exponentialRampToValueAtTime(90, now + 0.85);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.75 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    nSrc.connect(lp);
    lp.connect(ng);
    ng.connect(this.compressor);
    nSrc.start(now);
    nSrc.stop(now + 0.92);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + 0.55);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.8 * vol, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(og);
    og.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  playRadioChirp() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const nSrc = this._noiseSource(0.08);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2100;
    bp.Q.value = 3;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    nSrc.connect(bp);
    bp.connect(g);
    g.connect(this.compressor);
    nSrc.start(now);
    nSrc.stop(now + 0.09);
  }

  playUiBlip(pitch = 780) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = pitch;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playHeartFlatline() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 980;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.setValueAtTime(0.09, now + 0.9);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 1.5);
  }

  playUnlockFanfare() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const notes = [330, 440, 554.37, 659.25];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      const t = now + i * 0.09;
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }
}
