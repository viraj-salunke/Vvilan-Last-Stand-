import * as THREE from 'three';
import { WEAPONS } from './WeaponData.js';

export class HUD {
  constructor() {
    this.elHud = document.getElementById('hud');
    this.elMissionNum = document.getElementById('hud-mission-num');
    this.elObjective = document.getElementById('hud-objective-text');
    this.elSubProgress = document.getElementById('hud-sub-progress');
    this.elSquadCount = document.getElementById('hud-squad-count');
    this.elBuildingCount = document.getElementById('hud-building-count');
    this.elSquadList = document.getElementById('hud-squad-list');
    this.elKillfeed = document.getElementById('hud-killfeed');

    this.elHealthFill = document.getElementById('health-fill');
    this.elHealthNum = document.getElementById('health-num');
    this.elArmorFill = document.getElementById('armor-fill');
    this.elArmorNum = document.getElementById('armor-num');
    this.elStance = document.getElementById('hud-stance');
    this.elGrenades = document.getElementById('hud-grenades');

    this.elWeaponStrip = document.getElementById('weapon-strip');
    this.elWeaponName = document.getElementById('hud-weapon-name');
    this.elAmmoMag = document.getElementById('hud-ammo-mag');
    this.elAmmoReserve = document.getElementById('hud-ammo-reserve');

    this.elCrosshair = document.getElementById('crosshair-wrap');
    this.elHitMarker = document.getElementById('hit-marker');
    this.elReloadWrap = document.getElementById('reload-ring-wrap');
    this.elReloadArc = document.getElementById('reload-arc');
    this.elScope = document.getElementById('scope-overlay');

    this.elDamageVig = document.getElementById('damage-vignette');
    this.elHealVig = document.getElementById('heal-vignette');
    this.elLockHint = document.getElementById('lock-hint');

    this.elInteractPrompt = document.getElementById('interact-prompt');
    this.elInteractText = document.getElementById('interact-text');
    this.elInteractProgWrap = document.getElementById('interact-progress-wrap');
    this.elInteractProgBar = document.getElementById('interact-progress-bar');

    this.elDialogueBox = document.getElementById('dialogue-box');
    this.elDialogueSpeaker = document.getElementById('dialogue-speaker');
    this.elDialogueHint = document.getElementById('dialogue-hint');
    this.elDialogueText = document.getElementById('dialogue-text');

    this.elUnlockBanner = document.getElementById('unlock-banner');
    this.elUnlockKicker = document.getElementById('unlock-kicker');
    this.elUnlockTitle = document.getElementById('unlock-title');

    this.elBossWrap = document.getElementById('boss-bar-wrap');
    this.elBossPhase = document.getElementById('boss-phase-tag');
    this.elBossFill = document.getElementById('boss-bar-fill');

    this.elWaypoint = document.getElementById('waypoint-marker');
    this.elWaypointLabel = document.getElementById('waypoint-label');
    this.elWaypointDist = document.getElementById('waypoint-dist');

    this.hitTimer = 0;
    this.unlockTimer = 0;
    this.killFeedItems = [];
    this._projVec = new THREE.Vector3();
    this._camPos = new THREE.Vector3();
    this._camFwd = new THREE.Vector3();
    this._toWp = new THREE.Vector3();
    this._lastSquadKey = '';
    this._lastHp = -1;
    this._lastArmor = -1;
    this._lastSpread = -1;
    this.onSelectWeapon = null;

    this.elWeaponStrip.addEventListener('click', (e) => {
      const slot = e.target.closest('.weapon-slot');
      if (slot && slot.dataset.weapon && this.onSelectWeapon) {
        this.onSelectWeapon(slot.dataset.weapon);
      }
    });
  }

  setVisible(visible) {
    this.elHud.classList.toggle('hidden', !visible);
  }

  showHitMarker(isCrit = false) {
    this.hitTimer = 0.14;
    this.elHitMarker.classList.add('active');
    this.elHitMarker.classList.toggle('crit', isCrit);
  }

  showUnlockBanner(kicker, title, duration = 3.6) {
    this.elUnlockKicker.textContent = kicker;
    this.elUnlockTitle.textContent = title;
    this.elUnlockBanner.classList.remove('hidden');
    this.unlockTimer = duration;
  }

  pushKillFeed(text, kind = 'normal') {
    const div = document.createElement('div');
    div.className = `killfeed-item ${kind}`;
    div.textContent = text;
    this.elKillfeed.prepend(div);
    this.killFeedItems.push({ el: div, life: 4.0 });
    while (this.killFeedItems.length > 5) {
      const old = this.killFeedItems.shift();
      old.el.remove();
    }
  }

  setDialogue(speaker, text, hint = '') {
    if (!text) {
      this.elDialogueBox.classList.add('hidden');
      return;
    }
    this.elDialogueBox.classList.remove('hidden');
    this.elDialogueSpeaker.textContent = speaker;
    this.elDialogueHint.textContent = hint;
    this.elDialogueText.textContent = text;
  }

  setObjective(missionNum, title, objectiveText, subProgress = '') {
    this.elMissionNum.textContent = `MISSION ${String(missionNum).padStart(2, '0')} // ${title.toUpperCase()}`;
    this.elObjective.textContent = objectiveText;
    this.elSubProgress.textContent = subProgress;
  }

  setCampaignCounters(alliesCount, buildingsCount) {
    this.elSquadCount.textContent = `${alliesCount}/6`;
    this.elBuildingCount.textContent = `${buildingsCount}/8`;
  }

  update(dt, ctx) {
    const {
      player,
      weaponSystem,
      allies,
      boss,
      promptItem,
      waypoint, // { pos, label } or null
      camera,
      isLocked,
      touchEnabled
    } = ctx;

    // Pointer lock hint (desktop only)
    this.elLockHint.classList.toggle('hidden', isLocked || !!touchEnabled);

    // Hit marker fade
    if (this.hitTimer > 0) {
      this.hitTimer -= dt;
      if (this.hitTimer <= 0) {
        this.elHitMarker.classList.remove('active', 'crit');
      }
    }

    // Unlock banner fade
    if (this.unlockTimer > 0) {
      this.unlockTimer -= dt;
      if (this.unlockTimer <= 0) {
        this.elUnlockBanner.classList.add('hidden');
      }
    }

    // Kill feed decay
    for (let i = this.killFeedItems.length - 1; i >= 0; i--) {
      this.killFeedItems[i].life -= dt;
      if (this.killFeedItems[i].life <= 0) {
        this.killFeedItems[i].el.remove();
        this.killFeedItems.splice(i, 1);
      }
    }

    // Vitals (only mutate DOM when rounded values change)
    const hpInt = Math.ceil(player.health);
    if (hpInt !== this._lastHp) {
      this._lastHp = hpInt;
      this.elHealthFill.style.width = `${(player.health / player.maxHealth) * 100}%`;
      this.elHealthNum.textContent = hpInt;
    }
    const armInt = Math.ceil(player.armor);
    if (armInt !== this._lastArmor) {
      this._lastArmor = armInt;
      this.elArmorFill.style.width = `${(player.armor / player.maxArmor) * 100}%`;
      this.elArmorNum.textContent = armInt;
    }
    this.elDamageVig.style.opacity = player.damageFlash > 0.01 ? player.damageFlash.toFixed(2) : '0';
    this.elHealVig.style.opacity = player.healFlash > 0.01 ? player.healFlash.toFixed(2) : '0';

    const stance = player.crouched ? 'CROUCH' : player.sprinting ? 'SPRINT' : Math.abs(player.leanCurrent) > 0.25 ? (player.leanCurrent < 0 ? 'LEAN L' : 'LEAN R') : 'STAND';
    if (this.elStance.textContent !== stance) this.elStance.textContent = stance;
    const grenTxt = `GRENADES [G]: ${player.grenades}`;
    if (this.elGrenades.textContent !== grenTxt) this.elGrenades.textContent = grenTxt;

    // Weapon & ammo
    const wDef = weaponSystem.getCurrentDef();
    const wAmmo = weaponSystem.getCurrentAmmo();
    if (this.elWeaponName.textContent !== wDef.name) this.elWeaponName.textContent = wDef.name;
    const magStr = String(wAmmo.mag);
    if (this.elAmmoMag.textContent !== magStr) this.elAmmoMag.textContent = magStr;
    const resStr = Number.isFinite(wAmmo.reserve) ? String(wAmmo.reserve) : '∞';
    if (this.elAmmoReserve.textContent !== resStr) this.elAmmoReserve.textContent = resStr;

    // Weapon strip
    const stripKey = `${weaponSystem.unlockedIds.join(',')}|${weaponSystem.currentId}`;
    if (this.elWeaponStrip.dataset.key !== stripKey) {
      this.elWeaponStrip.dataset.key = stripKey;
      this.elWeaponStrip.innerHTML = weaponSystem.unlockedIds
        .map((id) => {
          const def = WEAPONS[id];
          const cls = id === weaponSystem.currentId ? 'weapon-slot active' : 'weapon-slot';
          return `<div class="${cls}" data-weapon="${id}">[${def.slot}] ${def.shortName}</div>`;
        })
        .join('');
    }

    // Crosshair & Sniper scope
    const scoped = !!wDef.hasScope && player.ads;
    this.elScope.classList.toggle('hidden', !scoped);
    this.elCrosshair.classList.toggle('hidden', scoped);
    const spreadPx = Math.min(44, Math.round(6 + weaponSystem.currentSpread * 520));
    if (spreadPx !== this._lastSpread) {
      this._lastSpread = spreadPx;
      this.elCrosshair.style.setProperty('--spread', `${spreadPx}px`);
    }

    // Reload ring
    if (weaponSystem.reloading) {
      this.elReloadWrap.classList.remove('hidden');
      const dash = 113.1 * (1 - Math.min(1, weaponSystem.reloadProgress));
      this.elReloadArc.style.strokeDashoffset = `${dash}`;
    } else {
      this.elReloadWrap.classList.add('hidden');
    }

    // Interact prompt (hidden on touch since mobile shows dedicated interact button)
    if (promptItem && !touchEnabled) {
      this.elInteractPrompt.classList.remove('hidden');
      const pTxt = promptItem.holdTime > 0 ? `HOLD [F] ${promptItem.label}` : promptItem.label;
      if (this.elInteractText.textContent !== pTxt) this.elInteractText.textContent = pTxt;
      if (promptItem.holdTime > 0) {
        this.elInteractProgWrap.classList.remove('hidden');
        this.elInteractProgBar.style.width = `${Math.round(promptItem.progress * 100)}%`;
      } else {
        this.elInteractProgWrap.classList.add('hidden');
      }
    } else {
      this.elInteractPrompt.classList.add('hidden');
    }

    // Squad panel (only rebuild DOM when squad HP or KIA status changes)
    const squadKey = allies.length === 0
      ? ''
      : allies.map((a) => `${a.id}:${a.alive ? 1 : 0}:${Math.round((a.hp / a.maxHp) * 50)}`).join('|');
    if (squadKey !== this._lastSquadKey) {
      this._lastSquadKey = squadKey;
      if (allies.length === 0) {
        this.elSquadList.innerHTML = '';
      } else {
        this.elSquadList.innerHTML = allies
          .map((a) => {
            const pct = a.alive ? Math.max(0, Math.round((a.hp / a.maxHp) * 100)) : 0;
            return `<div class="squad-card ${a.alive ? '' : 'dead'}">
              <span class="squad-card-name">${a.alive ? a.name : `${a.name} (KIA)`}</span>
              <div class="squad-hp-bar"><div class="squad-hp-fill" style="width:${pct}%"></div></div>
            </div>`;
          })
          .join('');
      }
    }

    // Boss Bar
    if (boss) {
      this.elBossWrap.classList.remove('hidden');
      const pct = Math.max(0, (boss.hp / boss.maxHp) * 100);
      this.elBossFill.style.width = `${pct}%`;
      this.elBossPhase.textContent = boss.rageTimer > 0 ? 'OVERDRIVE!' : `PHASE ${['I', 'II', 'III'][boss.bossPhase - 1] || 'I'}`;
    } else {
      this.elBossWrap.classList.add('hidden');
    }

    // Projected 3D objective waypoint (GPU transform, zero layout thrash)
    if (waypoint && waypoint.pos) {
      this._projVec.copy(waypoint.pos);
      const dist = Math.round(player.pos.distanceTo(waypoint.pos));
      camera.getWorldPosition(this._camPos);
      camera.getWorldDirection(this._camFwd);
      this._toWp.copy(this._projVec).sub(this._camPos);
      const inFront = this._toWp.dot(this._camFwd) > 0;

      this._projVec.project(camera);
      let sx = (this._projVec.x * 0.5 + 0.5) * window.innerWidth;
      let sy = (-this._projVec.y * 0.5 + 0.5) * window.innerHeight;

      if (!inFront) {
        sx = window.innerWidth - sx;
        sy = window.innerHeight - 84;
      }

      const pad = 46;
      sx = Math.round(Math.max(pad, Math.min(window.innerWidth - pad, sx)));
      sy = Math.round(Math.max(74, Math.min(window.innerHeight - 84, sy)));

      this.elWaypoint.classList.remove('hidden');
      this.elWaypoint.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
      const wpLabel = waypoint.label || 'OBJECTIVE';
      if (this.elWaypointLabel.textContent !== wpLabel) this.elWaypointLabel.textContent = wpLabel;
      const distStr = `${dist}m`;
      if (this.elWaypointDist.textContent !== distStr) this.elWaypointDist.textContent = distStr;
    } else {
      this.elWaypoint.classList.add('hidden');
    }
  }
}
