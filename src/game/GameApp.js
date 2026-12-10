import * as THREE from 'three';
import { AudioEngine } from '../core/AudioEngine.js';
import { CollisionWorld } from '../core/Collision.js';
import { InputManager } from '../core/InputManager.js';
import { TouchControls } from '../core/TouchControls.js';
import { SaveManager } from '../core/SaveManager.js';
import { IntroScene } from './IntroScene.js';
import { PlayerController } from './PlayerController.js';
import { ParticleSystem } from './ParticleSystem.js';
import { WeaponSystem } from './WeaponSystem.js';
import { WEAPONS } from './WeaponData.js';
import { EnemyManager } from './EnemyManager.js';
import { AllyManager, ALLY_ROSTER } from './AllyManager.js';
import { InteractableManager } from './InteractableManager.js';
import { HUD } from './HUD.js';
import { LevelBuilder } from '../levels/LevelBuilder.js';
import { MISSIONS } from '../levels/Missions.js';
import { INTRO_PANELS } from './introCues.js';

export class GameApp {
  constructor(canvas) {
    this.canvas = canvas;
    this.audio = new AudioEngine();
    this.input = new InputManager();
    this.touchControls = new TouchControls(this.input);
    this.world = new CollisionWorld();
    this.settings = SaveManager.loadSettings();
    this.audio.setVolume(this.settings.volume);
    this.touchControls.setMode(this.settings.touchMode);

    const isMobileGpu = this.touchControls.isTouchDevice;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobileGpu && window.devicePixelRatio <= 1.25,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileGpu ? 1.15 : 1.35));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = !isMobileGpu;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.08, 280);

    this.introScene = new IntroScene();
    this.player = new PlayerController(this.camera, canvas, this.world, this.input, this.audio);
    this.player.setSettings(this.settings);
    this.player.attachToScene(this.scene);

    this.particles = new ParticleSystem(this.scene);
    this.weapons = new WeaponSystem(this.scene, this.player, this.world, this.particles, this.audio);
    this.enemies = new EnemyManager(this.scene, this.world, this.particles, this.audio);
    this.allies = new AllyManager(this.scene, this.world, this.particles, this.audio);
    this.interactables = new InteractableManager(this.scene, this.audio, this.particles);
    this.levelBuilder = new LevelBuilder(this.scene, this.world);
    this.hud = new HUD();

    // State
    this.state = 'INTRO'; // INTRO | BRIEFING | PLAYING | PAUSED | DEBRIEF | GAMEOVER | VICTORY
    this.time = 0;
    this.lastFrame = performance.now();
    this.deployGraceTimer = 0;

    // Campaign progression
    this.campaign = {
      missionIndex: 0,
      highestUnlockedIndex: 0,
      unlockedWeapons: ['pistol'],
      rescuedAllies: [],
      liberatedBuildings: 0,
      totalKills: 0,
      totalHeadshots: 0
    };

    // Per-mission runtime
    this.currentMission = null;
    this.missionPhase = '';
    this.waveIndex = 0;
    this.missionTimer = 0;
    this.missionKills = 0;
    this.missionHeadshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.waypoint = null;
    this.generalHandle = null;
    this.containerHandle = null;
    this.buildingHandle = null;
    this.presidentHandle = null;
    this.dialogueQueue = [];
    this.dialogueTimer = 0;
    this.dialogueCallback = null;
    this.missionCompleteDelay = 0;
    this.officerDropSpawned = false;

    // Intro runtime (5-panel comic sequence)
    this.introPanelIdx = 0;
    this.introPanelElapsed = 0;
    this.introUseImgA = true;
    this.introEnded = false;
    this.introAudioEnabled = false;
    this._lastProgressPct = -1;

    // Preload panel images silently
    for (const p of INTRO_PANELS) {
      const pre = new Image();
      pre.src = p.image;
    }

    this._wireCallbacks();
    this._wireUI();
    this._startIntroSequence();
  }

  _wireCallbacks() {
    this.weapons.onShotFired = () => {
      this.shotsFired += 1;
    };

    this.weapons.onHitEnemy = (enemy, dmg, isHeadshot) => {
      this.shotsHit += 1;
      this.hud.showHitMarker(isHeadshot);
      this.audio.playHitMarker(isHeadshot);
      this.enemies.damageEnemy(enemy, dmg, true, isHeadshot);
    };

    this.weapons.onExplode = (pos, radius, maxDmg, fromPlayer) => {
      for (const e of this.enemies.getAliveEnemies()) {
        const d = e.pos.distanceTo(pos);
        if (d <= radius) {
          const dmg = Math.round(maxDmg * (1 - d / (radius * 1.15)));
          if (dmg > 0) {
            if (fromPlayer) this.hud.showHitMarker(false);
            this.enemies.damageEnemy(e, dmg, fromPlayer, false);
          }
        }
      }
      if (!fromPlayer) return;
      const dp = this.player.pos.distanceTo(pos);
      if (dp < radius * 0.6) {
        this.player.takeDamage(Math.round(32 * (1 - dp / (radius * 0.65))));
      }
    };

    this.enemies.onEnemyKilled = (enemy, byPlayer, isHeadshot) => {
      if (byPlayer) {
        this.missionKills += 1;
        this.campaign.totalKills += 1;
        if (isHeadshot) {
          this.missionHeadshots += 1;
          this.campaign.totalHeadshots += 1;
        }
        this.audio.playKillConfirm();
        this.hud.pushKillFeed(
          `${isHeadshot ? 'HEADSHOT // ' : ''}${enemy.def.label.toUpperCase()}`,
          isHeadshot ? 'headshot' : 'normal'
        );
      } else {
        this.hud.pushKillFeed(`ALLY ELIMINATED ${enemy.def.label.toUpperCase()}`, 'ally');
      }

      // Mission 3: Officer drops Kestrel-9 SMG if not yet unlocked
      if (
        this.currentMission?.officerDropWeapon &&
        enemy.typeId === 'officer' &&
        !this.officerDropSpawned &&
        !this.weapons.unlockedIds.includes(this.currentMission.officerDropWeapon)
      ) {
        this.officerDropSpawned = true;
        const wId = this.currentMission.officerDropWeapon;
        const wDef = WEAPONS[wId];
        this.interactables.spawnWeaponPickup(enemy.pos.clone(), wId, wDef.name, () => {
          this.weapons.unlockWeapon(wId, true);
          if (!this.campaign.unlockedWeapons.includes(wId)) {
            this.campaign.unlockedWeapons.push(wId);
          }
          this.audio.playUnlockFanfare();
          this.hud.showUnlockBanner('FIELD WEAPON SCAVENGED', wDef.name);
        });
      }
    };

    this.enemies.onBossSpawnReinforcements = (bossPos, count) => {
      this.hud.setDialogue('ZAREO', 'Backwalls! Converge on the Citadel floor — leave no survivors!', '');
      this.dialogueTimer = 4.0;
      const offsets = [
        new THREE.Vector3(-10, 0, -14),
        new THREE.Vector3(10, 0, -14),
        new THREE.Vector3(-11, 0, 14),
        new THREE.Vector3(11, 0, 14)
      ];
      for (let i = 0; i < count; i++) {
        const type = i % 3 === 0 ? 'shotgunner' : 'grunt';
        this.enemies.spawnEnemy(type, offsets[i % offsets.length], { startAlert: true });
      }
    };

    this.player.controls.addEventListener('unlock', () => {
      if (this.state === 'PLAYING' && this.deployGraceTimer <= 0) {
        this.pauseGame();
      }
    });
  }

  _wireUI() {
    this.screens = {
      intro: document.getElementById('intro-screen'),
      briefing: document.getElementById('briefing-screen'),
      pause: document.getElementById('pause-screen'),
      gameover: document.getElementById('gameover-screen'),
      victory: document.getElementById('victory-screen')
    };

    // Intro controls (5-panel comic sequence)
    this.introScreenEl = document.getElementById('intro-screen');
    this.comicFrameEl = document.getElementById('comic-panel-frame');
    this.comicImgA = document.getElementById('comic-panel-img-a');
    this.comicImgB = document.getElementById('comic-panel-img-b');
    this.introSubtitleEl = document.getElementById('intro-subtitle-line');
    this.introChapterEl = document.getElementById('intro-chapter-tag');
    this.introProgressEl = document.getElementById('intro-progress-fill');
    this.introAudioBtn = document.getElementById('btn-intro-audio');
    this.comicPipsEl = document.getElementById('comic-pips');

    // Graceful gradient fallback if an image fails to load
    [this.comicImgA, this.comicImgB].forEach((imgEl) => {
      imgEl.addEventListener('error', () => {
        imgEl.style.opacity = '0';
      });
    });

    // Build 5 clickable panel pips
    this.comicPipsEl.innerHTML = INTRO_PANELS.map(
      (p, idx) => `<button type="button" class="comic-pip" data-panel="${idx}" aria-label="Panel ${idx + 1}"></button>`
    ).join('');
    this.comicPipsEl.addEventListener('click', (e) => {
      const pip = e.target.closest('.comic-pip');
      if (!pip) return;
      e.stopPropagation();
      if (!this.introAudioEnabled) activateIntroAudio();
      this._showIntroPanel(parseInt(pip.dataset.panel, 10), true);
    });

    const activateIntroAudio = () => {
      this.audio.unlock();
      this.introAudioEnabled = true;
      this.audio.setMuted(false);
      if (this.state === 'INTRO') {
        this.audio.startIntroDrone();
        if (!this.introEnded) {
          const curPanel = INTRO_PANELS[this.introPanelIdx];
          this.audio.playIntroVoiceover(curPanel ? curPanel.voStart : 0);
        }
      }
      this.introAudioBtn.textContent = 'AUDIO: ON';
      this.introAudioBtn.classList.remove('audio-cta');
    };

    this.introAudioBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.introAudioEnabled) {
        activateIntroAudio();
        return;
      }
      const muted = this.audio.toggleMute();
      this.introAudioBtn.textContent = muted ? 'AUDIO: MUTED' : 'AUDIO: ON';
    });

    // Clicking panel or Next advances cleanly (and enables audio on first click)
    const advanceManual = () => {
      if (!this.introAudioEnabled) activateIntroAudio();
      if (this.introEnded) {
        this._leaveIntro();
        this.startNewCampaign();
        return;
      }
      if (this.introPanelIdx + 1 < INTRO_PANELS.length) {
        this._showIntroPanel(this.introPanelIdx + 1, true);
      } else {
        this._finishIntroSequence();
      }
    };

    document.getElementById('btn-intro-next').addEventListener('click', (e) => {
      e.stopPropagation();
      advanceManual();
    });

    this.comicFrameEl.addEventListener('click', () => {
      if (this.state === 'INTRO') advanceManual();
    });

    window.addEventListener('keydown', (e) => {
      if (this.state !== 'INTRO') return;
      if (e.code === 'ArrowRight' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        advanceManual();
      }
    });

    // SKIP INTRO immediately jumps to Mission 1 regardless of active panel
    document.getElementById('btn-intro-skip').addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.unlock();
      this.audio.playUiBlip(880);
      this._leaveIntro();
      this.startNewCampaign();
    });

    document.getElementById('btn-begin-mission').addEventListener('click', () => {
      if (!this.introAudioEnabled) activateIntroAudio();
      this.audio.playUiBlip(880);
      this._leaveIntro();
      this.startNewCampaign();
    });

    document.getElementById('btn-continue-campaign').addEventListener('click', () => {
      if (!this.introAudioEnabled) activateIntroAudio();
      this.audio.playUiBlip(880);
      this._leaveIntro();
      const saved = SaveManager.loadCampaign();
      if (saved) {
        this.campaign = { ...this.campaign, ...saved };
        this.weapons.resetForCampaign(this.campaign.unlockedWeapons);
      }
      this.showMissionBriefing(this.campaign.missionIndex);
    });

    // Briefing Deploy / Debrief Next
    document.getElementById('btn-deploy').addEventListener('click', () => {
      this.audio.playUiBlip(940);
      if (this.state === 'DEBRIEF') {
        const nextIdx = this.campaign.missionIndex + 1;
        if (nextIdx < MISSIONS.length) {
          this.campaign.missionIndex = nextIdx;
          this.campaign.highestUnlockedIndex = Math.max(this.campaign.highestUnlockedIndex, nextIdx);
          this._saveProgress();
          this.showMissionBriefing(nextIdx);
        } else {
          this.showVictory();
        }
      } else {
        this.deployMission(this.campaign.missionIndex);
      }
    });

    // Briefing text click completes typewriter fast
    const briefingTextEl = document.getElementById('briefing-text');
    briefingTextEl.addEventListener('click', () => {
      if (this._typeTimer && this._typeFullText) {
        clearInterval(this._typeTimer);
        this._typeTimer = null;
        briefingTextEl.textContent = this._typeFullText;
      }
    });

    // Pause menu
    document.getElementById('btn-resume').addEventListener('click', () => {
      this.resumeGame();
    });
    document.getElementById('btn-restart-mission').addEventListener('click', () => {
      this.deployMission(this.campaign.missionIndex);
    });
    document.getElementById('btn-return-title').addEventListener('click', () => {
      this.returnToTitle();
    });

    this.hud.onSelectWeapon = (id) => {
      this.weapons.equip(id);
    };

    document.getElementById('btn-hud-pause').addEventListener('click', (e) => {
      e.stopPropagation();
      this.pauseGame();
    });

    const toggleFullscreen = () => {
      try {
        if (!document.fullscreenElement) {
          const el = document.documentElement;
          const req = el.requestFullscreen || el.webkitRequestFullscreen;
          if (req) Promise.resolve(req.call(el)).catch(() => {});
        } else {
          const exit = document.exitFullscreen || document.webkitExitFullscreen;
          if (exit) Promise.resolve(exit.call(document)).catch(() => {});
        }
      } catch {}
    };

    const btnHudFs = document.getElementById('btn-hud-fullscreen');
    const btnPauseFs = document.getElementById('btn-pause-fullscreen');
    btnHudFs.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFullscreen();
    });
    btnPauseFs.addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', () => {
      const isFs = !!document.fullscreenElement;
      btnHudFs.textContent = isFs ? '✕' : '⛶';
      btnPauseFs.textContent = isFs ? 'FULLSCREEN: ON' : 'FULLSCREEN: OFF';
    });

    // Settings sliders & mobile options
    const optSens = document.getElementById('opt-sensitivity');
    const optFov = document.getElementById('opt-fov');
    const optVol = document.getElementById('opt-volume');
    const optTouchMode = document.getElementById('opt-touch-mode');
    const optAutoFire = document.getElementById('opt-autofire');
    optSens.value = this.settings.sensitivity;
    optFov.value = this.settings.fov;
    optVol.value = this.settings.volume;
    optTouchMode.value = this.settings.touchMode || 'auto';
    optAutoFire.checked = !!this.settings.autoFire;
    document.getElementById('val-sensitivity').textContent = this.settings.sensitivity.toFixed(2);
    document.getElementById('val-fov').textContent = `${this.settings.fov}°`;
    document.getElementById('val-volume').textContent = `${Math.round(this.settings.volume * 100)}%`;

    optSens.addEventListener('input', (e) => {
      this.settings.sensitivity = parseFloat(e.target.value);
      document.getElementById('val-sensitivity').textContent = this.settings.sensitivity.toFixed(2);
      this.player.setSettings(this.settings);
      SaveManager.saveSettings(this.settings);
    });
    optFov.addEventListener('input', (e) => {
      this.settings.fov = parseInt(e.target.value, 10);
      document.getElementById('val-fov').textContent = `${this.settings.fov}°`;
      this.player.setSettings(this.settings);
      SaveManager.saveSettings(this.settings);
    });
    optVol.addEventListener('input', (e) => {
      this.settings.volume = parseFloat(e.target.value);
      document.getElementById('val-volume').textContent = `${Math.round(this.settings.volume * 100)}%`;
      this.audio.setVolume(this.settings.volume);
      SaveManager.saveSettings(this.settings);
    });
    optTouchMode.addEventListener('change', (e) => {
      this.settings.touchMode = e.target.value;
      this.touchControls.setMode(this.settings.touchMode);
      SaveManager.saveSettings(this.settings);
    });
    optAutoFire.addEventListener('change', (e) => {
      this.settings.autoFire = !!e.target.checked;
      SaveManager.saveSettings(this.settings);
    });

    // Game over
    document.getElementById('btn-retry').addEventListener('click', () => {
      this.deployMission(this.campaign.missionIndex);
    });
    document.getElementById('btn-gameover-title').addEventListener('click', () => {
      this.returnToTitle();
    });

    // Victory
    document.getElementById('btn-play-again').addEventListener('click', () => {
      this.startNewCampaign();
    });
    document.getElementById('btn-victory-menu').addEventListener('click', () => {
      this._refreshMissionSelectList();
      this._showScreen('pause');
    });

    window.addEventListener('resize', () => {
      const aspect = window.innerWidth / window.innerHeight;
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
      this.introScene.resize(aspect);
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Click canvas to lock pointer when playing without lock (desktop only)
    this.canvas.addEventListener('click', () => {
      if (this.state === 'PLAYING' && !this.touchControls.enabled && !this.player.controls.isLocked) {
        try { this.player.controls.lock(); } catch {}
      }
    });
  }

  _showScreen(name) {
    Object.entries(this.screens).forEach(([k, el]) => {
      el.classList.toggle('hidden', k !== name);
    });
    this.hud.setVisible(name === null);
  }

  _startIntroSequence() {
    this.state = 'INTRO';
    this._showScreen('intro');
    this.canvas.style.visibility = 'hidden';

    // Show Continue button if campaign saved
    const saved = SaveManager.loadCampaign();
    const contBtn = document.getElementById('btn-continue-campaign');
    if (saved && saved.missionIndex > 0 && saved.missionIndex < MISSIONS.length) {
      contBtn.classList.remove('hidden');
      document.getElementById('continue-mission-label').textContent = `MISSION ${saved.missionIndex + 1}`;
    } else {
      contBtn.classList.add('hidden');
    }

    this.introPanelIdx = 0;
    this.introPanelElapsed = 0;
    this.introEnded = false;
    this._lastProgressPct = -1;

    this.introScreenEl.classList.remove('cta-ready');
    document.getElementById('intro-cta').classList.add('hidden');
    document.getElementById('comic-caption-dock').classList.remove('hidden');
    this.introProgressEl.style.transform = 'scaleX(0)';

    this._showIntroPanel(0, false);

    if (this.introAudioEnabled) {
      this.audio.startIntroDrone();
      this.audio.playIntroVoiceover(INTRO_PANELS[0].voStart);
    }
  }

  _showIntroPanel(idx, seekVoice = false) {
    const safeIdx = Math.max(0, Math.min(INTRO_PANELS.length - 1, idx));
    const panel = INTRO_PANELS[safeIdx];
    this.introPanelIdx = safeIdx;
    this.introPanelElapsed = 0;
    this.introEnded = false;

    this.introScreenEl.classList.remove('cta-ready');
    document.getElementById('intro-cta').classList.add('hidden');
    document.getElementById('comic-caption-dock').classList.remove('hidden');

    // Double-buffered crossfade + Ken Burns motion
    const incoming = this.introUseImgA ? this.comicImgA : this.comicImgB;
    const outgoing = this.introUseImgA ? this.comicImgB : this.comicImgA;
    this.introUseImgA = !this.introUseImgA;

    this.comicFrameEl.style.background = panel.fallbackGradient;
    incoming.className = `comic-panel-img motion-${panel.motion}`;
    incoming.src = panel.image;
    incoming.style.opacity = '';
    void incoming.offsetWidth;
    incoming.classList.add('active');
    outgoing.classList.remove('active');

    // Update caption & pips
    this.introChapterEl.textContent = panel.actTag;
    this.introSubtitleEl.className = `intro-subtitle-line ${panel.style === 'normal' ? '' : panel.style}`;
    this.introSubtitleEl.textContent = panel.text;
    requestAnimationFrame(() => {
      this.introSubtitleEl.classList.add('visible');
    });

    const pips = this.comicPipsEl.querySelectorAll('.comic-pip');
    pips.forEach((pip, i) => {
      pip.classList.toggle('active', i === safeIdx);
      pip.classList.toggle('done', i < safeIdx);
    });

    this.audio.playRadioChirp();
    if (seekVoice && this.introAudioEnabled) {
      if (this.audio.voiceUnavailable) {
        this.audio.speakFallbackLine(panel.text);
      } else {
        this.audio.playIntroVoiceover(panel.voStart);
      }
    } else if (this.introAudioEnabled && this.audio.voiceUnavailable) {
      this.audio.speakFallbackLine(panel.text);
    }
  }

  _updateIntroSync(dt) {
    if (this.introEnded) return;

    const panel = INTRO_PANELS[this.introPanelIdx];
    if (!panel) return;

    this.introPanelElapsed += dt;

    // Progress bar spans across all 5 panels smoothly
    const panelProgress = Math.min(1, this.introPanelElapsed / panel.duration);
    const totalRatio = (this.introPanelIdx + panelProgress) / INTRO_PANELS.length;
    const pctRounded = Math.round(totalRatio * 500);
    if (pctRounded !== this._lastProgressPct) {
      this._lastProgressPct = pctRounded;
      this.introProgressEl.style.transform = `scaleX(${Math.min(1, totalRatio).toFixed(4)})`;
    }

    // Fade caption subtly right before auto-advancing
    if (this.introPanelElapsed >= panel.duration - 0.35 && this.introPanelIdx + 1 < INTRO_PANELS.length) {
      this.introSubtitleEl.classList.remove('visible');
      this.introSubtitleEl.classList.add('fading-out');
    }

    if (this.introPanelElapsed >= panel.duration) {
      if (this.introPanelIdx + 1 < INTRO_PANELS.length) {
        this._showIntroPanel(this.introPanelIdx + 1, false);
      } else {
        this._finishIntroSequence();
      }
    }
  }

  _finishIntroSequence() {
    if (this.introEnded) return;
    this.introEnded = true;
    this.introProgressEl.style.transform = 'scaleX(1)';
    this.introSubtitleEl.classList.remove('visible');
    this.introSubtitleEl.classList.add('fading-out');
    document.getElementById('comic-caption-dock').classList.add('hidden');
    this.introScreenEl.classList.add('cta-ready');
    this.introChapterEl.textContent = 'READY // DEPLOY';
    document.getElementById('intro-cta').classList.remove('hidden');
    this.audio.playUiBlip(620);
  }

  _leaveIntro() {
    this.canvas.style.visibility = 'visible';
    this.audio.stopIntroVoiceover();
    this.audio.stopIntroDrone();
  }

  returnToTitle() {
    this.audio.stopAmbientWar();
    if (this.player.controls.isLocked) this.player.controls.unlock();
    this._startIntroSequence();
  }

  startNewCampaign() {
    this.campaign = {
      missionIndex: 0,
      highestUnlockedIndex: 0,
      unlockedWeapons: ['pistol'],
      rescuedAllies: [],
      liberatedBuildings: 0,
      totalKills: 0,
      totalHeadshots: 0
    };
    this.weapons.resetForCampaign(['pistol']);
    this._saveProgress();
    this.showMissionBriefing(0);
  }

  _saveProgress() {
    SaveManager.saveCampaign(this.campaign);
  }

  showMissionBriefing(index) {
    this.state = 'BRIEFING';
    this.audio.stopAmbientWar();
    if (this.player.controls.isLocked) this.player.controls.unlock();

    const m = MISSIONS[index];
    this._showScreen('briefing');
    document.getElementById('debrief-stats').classList.add('hidden');
    document.getElementById('briefing-kicker').textContent = 'TACTICAL TRANSMISSION // BRIEFING';
    document.getElementById('briefing-title').textContent = `MISSION ${String(m.id).padStart(2, '0')} // ${m.title.toUpperCase()}`;
    document.getElementById('briefing-region').textContent = `SECTOR: ${m.region}`;
    document.getElementById('briefing-badge').textContent = m.act;
    document.getElementById('briefing-objective').textContent = m.objectiveSummary;
    document.getElementById('briefing-squad').textContent =
      this.campaign.rescuedAllies.length === 0
        ? '0 ALLIES (SOLO)'
        : `${this.campaign.rescuedAllies.length} / 6 SOLDIERS`;
    document.getElementById('briefing-weapons').textContent = this.campaign.unlockedWeapons
      .map((id) => WEAPONS[id]?.shortName || id)
      .join(', ');
    document.getElementById('briefing-reward').textContent = m.rewardLabel;
    document.getElementById('btn-deploy-label').textContent = 'DEPLOY TO SECTOR';

    this._runTypewriter(document.getElementById('briefing-text'), m.briefing);
  }

  showMissionDebrief() {
    this.state = 'DEBRIEF';
    this.audio.stopAmbientWar();
    if (this.player.controls.isLocked) this.player.controls.unlock();

    const m = this.currentMission;
    this._showScreen('briefing');
    document.getElementById('debrief-stats').classList.remove('hidden');
    document.getElementById('briefing-kicker').textContent = 'MISSION COMPLETE // DEBRIEF';
    document.getElementById('briefing-title').textContent = `SECTOR SECURED // ${m.title.toUpperCase()}`;
    document.getElementById('briefing-region').textContent = `SECTOR: ${m.region}`;
    document.getElementById('briefing-badge').textContent = 'CLEARED';

    const acc = this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0;
    const mins = String(Math.floor(this.missionTimer / 60)).padStart(2, '0');
    const secs = String(Math.floor(this.missionTimer % 60)).padStart(2, '0');
    document.getElementById('stat-kills').textContent = this.missionKills;
    document.getElementById('stat-headshots').textContent = this.missionHeadshots;
    document.getElementById('stat-accuracy').textContent = `${acc}%`;
    document.getElementById('stat-time').textContent = `${mins}:${secs}`;

    const hasNext = this.campaign.missionIndex + 1 < MISSIONS.length;
    document.getElementById('btn-deploy-label').textContent = hasNext ? 'NEXT MISSION BRIEFING' : 'CAMPAIGN EPILOGUE';

    this._runTypewriter(document.getElementById('briefing-text'), m.debrief);
  }

  _runTypewriter(el, text) {
    if (this._typeTimer) clearInterval(this._typeTimer);
    this._typeFullText = text;
    el.textContent = '';
    let i = 0;
    this.audio.playRadioChirp();
    this._typeTimer = setInterval(() => {
      i += 2;
      el.textContent = text.slice(0, i);
      if (i % 10 === 0) this.audio.playUiBlip(620 + Math.random() * 140);
      if (i >= text.length) {
        clearInterval(this._typeTimer);
        this._typeTimer = null;
      }
    }, 16);
  }

  deployMission(index) {
    if (this._typeTimer) {
      clearInterval(this._typeTimer);
      this._typeTimer = null;
    }

    this.campaign.missionIndex = index;
    const m = MISSIONS[index];
    this.currentMission = m;

    // Reset subsystems
    this.particles.clear();
    this.enemies.clear();
    this.interactables.clear();
    this.weapons.resetForCampaign(this.campaign.unlockedWeapons);
    this.weapons.refillAmmoForMission();

    const { coverPoints } = this.levelBuilder.buildMissionEnvironment(m);
    this.enemies.setCoverPoints(coverPoints);

    // Reset player
    const sp = m.playerSpawn;
    this.player.reset(new THREE.Vector3(sp.x, sp.y || 0, sp.z), sp.yaw || 0);
    this.player.grenades = Math.max(2, this.player.grenades);

    // Spawn rescued squad allies
    this.allies.spawnSquad(this.campaign.rescuedAllies, this.player.pos, sp.yaw || 0);

    // Spawn supplies
    for (const s of m.supplies || []) {
      this.interactables.spawnSupplyCrate(new THREE.Vector3(s.x, 0, s.z), s.type, () => {
        if (s.type === 'medkit') {
          this.player.heal(45, 25);
          this.audio.playUiBlip(1050);
          this.hud.pushKillFeed('MEDKIT ACQUIRED (+45 HP)', 'ally');
        } else {
          this.weapons.addReserveAmmo(0.6);
          this.audio.playReload('end');
          this.hud.pushKillFeed('AMMO & GRENADE RESUPPLIED', 'ally');
        }
      });
    }

    // Per-mission metrics
    this.waveIndex = 0;
    this.missionTimer = 0;
    this.missionKills = 0;
    this.missionHeadshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.missionCompleteDelay = 0;
    this.officerDropSpawned = false;
    this.dialogueQueue = [];
    this.dialogueTimer = 0;
    this.hud.setDialogue('', '');
    this.generalHandle = null;
    this.containerHandle = null;
    this.buildingHandle = null;
    this.presidentHandle = null;

    // Setup mission type specifics
    if (m.type === 'tutorial') {
      this._setupTutorialMission(m);
    } else if (m.type === 'container') {
      this._setupContainerMission(m);
    } else if (m.type === 'building') {
      this._setupBuildingMission(m);
    } else if (m.type === 'boss') {
      this._setupBossMission(m);
    }

    this.hud.setCampaignCounters(this.campaign.rescuedAllies.length, this.campaign.liberatedBuildings);
    this._refreshMissionSelectList();

    this.touchControls.resetTouches();
    this.input.virtualAdsToggled = false;
    this.state = 'PLAYING';
    this.deployGraceTimer = 0.35;
    this._showScreen(null);
    this.audio.startAmbientWar();

    if (!this.touchControls.enabled) {
      try {
        this.player.controls.lock();
      } catch {}
    } else if (!document.fullscreenElement) {
      try {
        const el = document.documentElement;
        const req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (req) Promise.resolve(req.call(el)).catch(() => {});
      } catch {}
    }
  }

  _setupTutorialMission(m) {
    this.missionPhase = 'FIND_GENERAL';
    const gPos = new THREE.Vector3(m.generalPos.x, 0, m.generalPos.z);
    this.generalHandle = this.levelBuilder.spawnDyingGeneral(gPos);
    this.waypoint = { pos: gPos.clone().add(new THREE.Vector3(0, 1.9, 0)), label: 'GENERAL VANE' };
    this.hud.setObjective(m.id, m.title, 'Locate wounded General Vane', 'Follow waypoint ahead');

    const startBriefing = () => {
      if (this.missionPhase !== 'FIND_GENERAL') return;
      this.missionPhase = 'GENERAL_DIALOGUE';
      this.waypoint = null;
      this.hud.setObjective(m.id, m.title, 'Receive Last Orders from General Vane', 'Listen closely');

      this._startDialogueSequence(
        [
          {
            speaker: 'GENERAL VANE',
            text: 'Soldier... thank god you made it. The Backwalls bribed our own council... turned the institutions against us in a single night.',
            dur: 4.5
          },
          {
            speaker: 'GENERAL VANE',
            text: 'These are my last orders. Unlock the 6 sealed shipping containers across the districts — each frees a captured Vvilan soldier to fight beside you.',
            dur: 5.0
          },
          {
            speaker: 'GENERAL VANE',
            text: 'Liberate the 8 fortified buildings held by the Backwalls — free the civilians inside and seize every locked weapon cache.',
            dur: 4.8
          },
          {
            speaker: 'GENERAL VANE',
            text: 'Only after both are complete... storm Zareo’s stronghold and rescue the President. Vvilan... is counting on you...',
            dur: 4.6
          }
        ],
        () => {
          this.generalHandle.markDead();
          this.audio.playHeartFlatline();
          this.audio.playRadioChirp();
          this.missionPhase = 'COMBAT';
          this._spawnWave(0);
          this.hud.setObjective(m.id, m.title, 'Survive the Backwalls courtyard breach', 'Eliminate all hostiles');
          this.hud.setDialogue('TACTICAL COMMS', 'General Vane is KIA! Hostile breach incoming from the north arches!', '');
          this.dialogueTimer = 4.2;
        }
      );
    };

    this.interactables.addInteractable({
      id: 'general_vane',
      type: 'npc',
      pos: gPos,
      radius: 3.6,
      autoPickup: true, // seamlessly starts briefing when approaching General Vane
      label: 'SPEAK TO GENERAL VANE',
      onComplete: startBriefing
    });
  }

  _setupContainerMission(m) {
    this.missionPhase = 'COMBAT';
    const c = m.container;
    const cPos = new THREE.Vector3(c.x, 0, c.z);
    this.containerHandle = this.levelBuilder.spawnLockedContainer(cPos, c.yaw || 0, c.color || 0x0284c7);
    this._spawnWave(0);
    this.waypoint = { pos: this.containerHandle.interactPos.clone().add(new THREE.Vector3(0, 2.2, 0)), label: 'CONTAINER' };
    this.hud.setObjective(m.id, m.title, 'Clear Backwalls forces guarding the container', `Squad: ${this.campaign.rescuedAllies.length}/6`);
  }

  _setupBuildingMission(m) {
    this.missionPhase = 'COMBAT';
    const bPos = new THREE.Vector3(m.building.x, 0, m.building.z);
    this.buildingHandle = this.levelBuilder.spawnFortifiedBuilding(bPos, m.title, m.theme.wallColor);
    this._spawnWave(0);
    this.waypoint = { pos: this.buildingHandle.terminalPos.clone().add(new THREE.Vector3(0, 2.0, 0)), label: 'STRONGHOLD' };
    this.hud.setObjective(m.id, m.title, 'Clear all defenders outside the fortified building', `Unlock: ${WEAPONS[m.weaponUnlock].shortName}`);
  }

  _setupBossMission(m) {
    this.missionPhase = 'COMBAT_BOSS';
    const cellPos = new THREE.Vector3(m.presidentCell.x, 0, m.presidentCell.z);
    this.presidentHandle = this.levelBuilder.spawnPresidentCell(cellPos);

    // Spawn Zareo + Honor Guard
    this.enemies.spawnEnemy('zareo', new THREE.Vector3(0, 0, -14), { startAlert: true });
    for (const g of m.waves[0]) {
      this.enemies.spawnEnemy(g.type, new THREE.Vector3(g.x, g.y || 0, g.z), { startAlert: true });
    }

    this.waypoint = { pos: new THREE.Vector3(0, 2.5, -14), label: 'ZAREO' };
    this.hud.setObjective(m.id, m.title, 'Defeat Zareo and free the President of Vvilan', 'Full Squad Engaged');
    this.hud.setDialogue('ZAREO', 'So the last stray from Vvilan survived the purge. Come — let me finish what I started!', '');
    this.dialogueTimer = 5.0;
  }

  _spawnWave(idx) {
    const wave = this.currentMission?.waves?.[idx];
    if (!wave) return;
    for (const s of wave) {
      this.enemies.spawnEnemy(s.type, new THREE.Vector3(s.x, s.y || 0, s.z), {
        startAlert: idx > 0 || this.currentMission.type === 'tutorial'
      });
    }
  }

  _startDialogueSequence(lines, onDone) {
    this.dialogueQueue = [...lines];
    this.dialogueCallback = onDone;
    this._advanceDialogue();
  }

  _advanceDialogue() {
    if (this.dialogueQueue.length === 0) {
      this.hud.setDialogue('', '');
      const cb = this.dialogueCallback;
      this.dialogueCallback = null;
      if (cb) cb();
      return;
    }
    const line = this.dialogueQueue.shift();
    this.audio.playRadioChirp();
    this.hud.setDialogue(line.speaker, line.text, '[ENTER / F] SKIP LINE');
    this.dialogueTimer = line.dur || 4.2;
  }

  pauseGame() {
    if (this.state !== 'PLAYING') return;
    this.state = 'PAUSED';
    this.touchControls.resetTouches();
    this.input.virtualAdsToggled = false;
    if (this.player.controls.isLocked) this.player.controls.unlock();
    this._refreshMissionSelectList();
    this._showScreen('pause');
  }

  resumeGame() {
    if (this.state !== 'PAUSED') return;
    this.state = 'PLAYING';
    this.deployGraceTimer = 0.25;
    this._showScreen(null);
    if (!this.touchControls.enabled) {
      try { this.player.controls.lock(); } catch {}
    }
  }

  _refreshMissionSelectList() {
    const list = document.getElementById('mission-select-list');
    list.innerHTML = '';
    MISSIONS.forEach((m, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mission-select-btn ${idx === this.campaign.missionIndex ? 'current' : ''}`;
      btn.innerHTML = `<span>${String(m.id).padStart(2, '0')}. ${m.title}</span><span class="tag">${m.type.toUpperCase()}</span>`;
      btn.addEventListener('click', () => {
        this.audio.playUiBlip(820);
        // Grant appropriate squad/weapons up to selected mission so every sector is cleanly playable
        this._syncGearForMissionIndex(idx);
        this.deployMission(idx);
      });
      list.appendChild(btn);
    });
  }

  _syncGearForMissionIndex(idx) {
    const targetMission = MISSIONS[idx];
    const unlocked = new Set(['pistol']);
    const allies = [];
    let buildings = 0;

    for (let i = 0; i < idx; i++) {
      const m = MISSIONS[i];
      if (m.officerDropWeapon) unlocked.add(m.officerDropWeapon);
      if (m.allyId && !allies.includes(m.allyId)) allies.push(m.allyId);
      if (m.weaponUnlock) {
        unlocked.add(m.weaponUnlock);
        buildings += 1;
      }
    }
    this.campaign.unlockedWeapons = Array.from(unlocked);
    this.campaign.rescuedAllies = allies;
    this.campaign.liberatedBuildings = buildings;
    this.campaign.missionIndex = idx;
    if (targetMission) {
      this.campaign.highestUnlockedIndex = Math.max(this.campaign.highestUnlockedIndex, idx);
    }
  }

  showGameOver() {
    this.state = 'GAMEOVER';
    this.touchControls.resetTouches();
    this.input.virtualAdsToggled = false;
    this.audio.stopAmbientWar();
    if (this.player.controls.isLocked) this.player.controls.unlock();
    this._showScreen('gameover');
  }

  showVictory() {
    this.state = 'VICTORY';
    this.touchControls.resetTouches();
    this.input.virtualAdsToggled = false;
    this.audio.stopAmbientWar();
    this.audio.playUnlockFanfare();
    if (this.player.controls.isLocked) this.player.controls.unlock();
    document.getElementById('vic-kills').textContent = this.campaign.totalKills;
    document.getElementById('vic-headshots').textContent = this.campaign.totalHeadshots;
    document.getElementById('vic-allies').textContent = `${this.campaign.rescuedAllies.length} / 6`;
    document.getElementById('vic-buildings').textContent = `${this.campaign.liberatedBuildings} / 8`;
    this._showScreen('victory');
  }

  _updateMissionLogic(dt) {
    const m = this.currentMission;
    if (!m) return;

    if (this.missionCompleteDelay > 0) {
      this.missionCompleteDelay -= dt;
      if (this.missionCompleteDelay <= 0) {
        if (m.type === 'boss') {
          this.showVictory();
        } else {
          this.showMissionDebrief();
        }
      }
      return;
    }

    // Dialogue queue progression
    if (this.dialogueTimer > 0) {
      this.dialogueTimer -= dt;
      if (this.dialogueQueue.length > 0 && (this.input.wasPressed('Enter') || this.input.wasPressed('KeyF'))) {
        this._advanceDialogue();
      } else if (this.dialogueTimer <= 0) {
        if (this.dialogueQueue.length > 0 || this.dialogueCallback) {
          this._advanceDialogue();
        } else {
          this.hud.setDialogue('', '');
        }
      }
    }

    const aliveEnemies = this.enemies.getAliveEnemies();

    if (m.type === 'tutorial') {
      if (this.missionPhase === 'COMBAT') {
        const nextWave = this.waveIndex + 1;
        if (aliveEnemies.length <= 1 && nextWave < m.waves.length) {
          this.waveIndex = nextWave;
          this._spawnWave(nextWave);
          this.hud.pushKillFeed('BACKWALLS REINFORCEMENTS BREACHING!', 'headshot');
        } else if (aliveEnemies.length === 0 && this.waveIndex >= m.waves.length - 1) {
          this.missionPhase = 'EXTRACTION';
          const exPos = new THREE.Vector3(m.extractPos.x, 0, m.extractPos.z);
          this.waypoint = { pos: exPos.clone().add(new THREE.Vector3(0, 2.0, 0)), label: 'EXTRACT' };
          this.hud.setObjective(m.id, m.title, 'Reach the Extraction Point', 'Courtyard Secured');
          this.interactables.spawnExtractionBeacon(exPos, () => {
            this.audio.playUnlockFanfare();
            this.showMissionDebrief();
          });
        }
      }
    } else if (m.type === 'container') {
      if (this.missionPhase === 'COMBAT') {
        const nextWave = this.waveIndex + 1;
        if (aliveEnemies.length <= 1 && nextWave < m.waves.length) {
          this.waveIndex = nextWave;
          this._spawnWave(nextWave);
        } else if (aliveEnemies.length === 0 && this.waveIndex >= m.waves.length - 1) {
          this.missionPhase = 'UNLOCK_CONTAINER';
          this.hud.setObjective(m.id, m.title, 'Unlock Shipping Container', 'Hold [F] at container door');
          this.interactables.addInteractable({
            id: 'locked_container',
            type: 'container',
            pos: this.containerHandle.interactPos,
            radius: 3.8,
            holdTime: 1.35,
            label: 'BREACH SHIPPING CONTAINER',
            onComplete: () => {
              this.containerHandle.open();
              const allyDef = ALLY_ROSTER.find((a) => a.id === m.allyId);
              if (!this.campaign.rescuedAllies.includes(m.allyId)) {
                this.campaign.rescuedAllies.push(m.allyId);
              }
              this.allies.addAlly(m.allyId, this.containerHandle.spawnAllyPos);
              this.hud.setCampaignCounters(this.campaign.rescuedAllies.length, this.campaign.liberatedBuildings);
              this.hud.showUnlockBanner('SOLDIER RESCUED — SQUAD GROWS', `${allyDef?.name || 'ALLY'} JOINED YOUR SQUAD`);
              this.hud.setDialogue(allyDef?.name || 'SOLDIER', 'Thanks for pulling me out! I’m locked, loaded, and right behind you!', '');
              this.waypoint = null;
              this.missionPhase = 'COMPLETE_WAIT';
              this.missionCompleteDelay = 2.6;
            }
          });
        }
      }
    } else if (m.type === 'building') {
      if (this.missionPhase === 'COMBAT') {
        const nextWave = this.waveIndex + 1;
        if (aliveEnemies.length <= 1 && nextWave < m.waves.length) {
          this.waveIndex = nextWave;
          this._spawnWave(nextWave);
        } else if (aliveEnemies.length === 0 && this.waveIndex >= m.waves.length - 1) {
          this.missionPhase = 'LIBERATE_BUILDING';
          this.hud.setObjective(m.id, m.title, 'Disable Lockdown & Free Civilians', 'Press [F] at building terminal');
          this.interactables.addInteractable({
            id: 'building_terminal',
            type: 'terminal',
            pos: this.buildingHandle.terminalPos,
            radius: 3.6,
            holdTime: 1.25,
            label: 'OVERRIDE BUILDING LOCKDOWN',
            onComplete: () => {
              this.buildingHandle.liberate();
              this.campaign.liberatedBuildings = Math.min(8, this.campaign.liberatedBuildings + 1);
              this.hud.setCampaignCounters(this.campaign.rescuedAllies.length, this.campaign.liberatedBuildings);
              this.missionPhase = 'CLAIM_WEAPON';
              const wDef = WEAPONS[m.weaponUnlock];
              this.waypoint = { pos: this.buildingHandle.weaponPos.clone().add(new THREE.Vector3(0, 1.5, 0)), label: wDef.shortName };
              this.hud.setObjective(m.id, m.title, `Claim ${wDef.name} inside the building`, 'Civilians Liberated!');
              this.hud.setDialogue('CIVILIAN SURVIVOR', 'The barrier is down! Thank you — check the armory cache inside!', '');
              this.dialogueTimer = 4.0;

              this.interactables.spawnWeaponPickup(this.buildingHandle.weaponPos, m.weaponUnlock, wDef.name, () => {
                this.weapons.unlockWeapon(m.weaponUnlock, true);
                if (!this.campaign.unlockedWeapons.includes(m.weaponUnlock)) {
                  this.campaign.unlockedWeapons.push(m.weaponUnlock);
                }
                this.audio.playUnlockFanfare();
                this.hud.showUnlockBanner('BUILDING LIBERATED — NEW WEAPON', wDef.name);
                this.waypoint = null;
                this.missionPhase = 'COMPLETE_WAIT';
                this.missionCompleteDelay = 2.5;
              });
            }
          });
        }
      }
    } else if (m.type === 'boss') {
      const boss = this.enemies.getBoss();
      if (this.missionPhase === 'COMBAT_BOSS') {
        if (boss) {
          this.waypoint = { pos: boss.pos.clone().add(new THREE.Vector3(0, 3.0, 0)), label: 'ZAREO' };
        } else {
          // Zareo defeated! Clean up leftover guards or unlock cell immediately
          this.missionPhase = 'RESCUE_PRESIDENT';
          this.presidentHandle.unlock();
          this.audio.playUnlockFanfare();
          this.waypoint = { pos: this.presidentHandle.interactPos.clone().add(new THREE.Vector3(0, 2.0, 0)), label: 'PRESIDENT' };
          this.hud.setObjective(m.id, m.title, 'Rescue the President of Vvilan', 'Press [F] at containment cell');
          this.hud.setDialogue('PRESIDENT OF VVILAN', 'Zareo is down! Release the containment lock!', '');
          this.dialogueTimer = 5.0;

          this.interactables.addInteractable({
            id: 'rescue_president',
            type: 'president',
            pos: this.presidentHandle.interactPos,
            radius: 3.8,
            holdTime: 1.4,
            label: 'RESCUE THE PRESIDENT',
            onComplete: () => {
              this.presidentHandle.rescue();
              this.waypoint = null;
              this.missionPhase = 'VICTORY_WAIT';
              this.missionCompleteDelay = 1.6;
              this._saveProgress();
            }
          });
        }
      }
    }
  }

  _tryRallyNearbyAlly() {
    if (!this.input.wasPressed('KeyF')) return;
    for (const a of this.allies.allies) {
      if (a.downed && a.pos.distanceTo(this.player.pos) < 3.4) {
        this.allies.rallyAlly(a);
        this.hud.pushKillFeed(`RALLIED ${a.name}`, 'ally');
        break;
      }
    }
  }

  tick = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.time += dt;

    if (this.state === 'INTRO') {
      this._updateIntroSync(dt);
    } else if (this.state === 'PLAYING') {
      this.deployGraceTimer = Math.max(0, this.deployGraceTimer - dt);
      this.missionTimer += dt;

      if (this.input.wasPressed('KeyP')) {
        this.pauseGame();
        this.input.endFrame();
        requestAnimationFrame(this.tick);
        return;
      }

      const wDef = this.weapons.getCurrentDef();
      this.player.update(dt, wDef.adsFovMult || 0.8);

      const enemyHitMeshes = this.enemies.getActiveHitMeshes();
      const canAimFire =
        this.player.controls.isLocked || this.player.pointerLockFailed || this.touchControls.enabled;
      this.weapons.update(dt, this.input, canAimFire, enemyHitMeshes, {
        touchAssist: this.touchControls.enabled,
        autoFire: !!this.settings.autoFire
      });
      this.enemies.update(dt, this.player, this.allies.allies, this.camera);
      this.allies.update(dt, this.player, this.enemies);
      this.particles.update(dt);
      this.levelBuilder.update(dt, this.time);

      this._tryRallyNearbyAlly();
      const promptItem = this.interactables.update(dt, this.time, this.player.pos, this.input);
      this._updateMissionLogic(dt);

      let nearbyDownedAlly = null;
      for (const a of this.allies.allies) {
        if (a.downed && a.pos.distanceTo(this.player.pos) < 3.4) {
          nearbyDownedAlly = a;
          break;
        }
      }
      this.touchControls.updateHudState({
        player: this.player,
        promptItem,
        hasDialogue: this.dialogueQueue.length > 0 && this.dialogueTimer > 0,
        nearbyDownedAlly
      });

      if (!this.player.alive) {
        this.showGameOver();
      } else {
        this.hud.update(dt, {
          player: this.player,
          weaponSystem: this.weapons,
          allies: this.allies.allies,
          boss: this.enemies.getBoss(),
          promptItem,
          waypoint: this.waypoint,
          camera: this.camera,
          isLocked: canAimFire,
          touchEnabled: this.touchControls.enabled
        });
      }

      this.renderer.render(this.scene, this.camera);
    } else if (!this.currentMission) {
      this.introScene.update(dt, this.renderer);
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.input.endFrame();
    requestAnimationFrame(this.tick);
  };

  start() {
    requestAnimationFrame(this.tick);
  }
}
