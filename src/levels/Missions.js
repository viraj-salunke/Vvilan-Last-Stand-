// Complete 16-Mission Campaign for Vvilan: Last Stand
// Mission 01: Tutorial ("Last Orders")
// Missions 02-07: 6 Container Rescues (distinct regions -> frees permanent AI Soldier Allies)
// Missions 08-15: 8 Building Liberations (distinct fortified buildings -> frees civilians + unlocks weapon pickups)
// Mission 16: Final Boss ("Zareo" -> Boss Fight + Rescue the President)

export const MISSIONS = [
  // =========================================================================
  // MISSION 01 — TUTORIAL ("LAST ORDERS")
  // =========================================================================
  {
    id: 1,
    act: 'ACT I // FALLEN CAPITAL',
    type: 'tutorial',
    title: 'Last Orders',
    region: 'FALLEN COMMAND PLAZA',
    objectiveSummary: 'Find General Vane and survive the Backwalls breach',
    rewardLabel: 'Campaign Objectives & Extraction',
    briefing:
      '04:18 HRS — Vvilan Command Plaza fell before dawn. Bribed officials turned our own defenses inward, and Backwalls mercenaries are sweeping the courtyard.\n\nLocate General Vane near the central barricade, receive his final orders, and fight your way to extraction.',
    debrief:
      'General Vane is gone, but his final orders endure. Head to Vvilan Port to breach Container #01 and rescue your first squadmate.',
    theme: {
      sky: 0x0b101b, fog: 0x101726, fogDensity: 0.014,
      hemiSky: 0x64748b, hemiGround: 0x1e293b, hemiIntensity: 1.0,
      sunColor: 0xfdba74, sunIntensity: 1.15,
      ground: 0x1e2430, groundGrid: 0x334155, wallColor: 0x262f40, coverColor: 0x475569,
      bgBuilding: 0x090d16, accent: 0xf59e0b, weather: 'embers'
    },
    arenaSize: { w: 74, d: 82 },
    playerSpawn: { x: 0, y: 0, z: 27, yaw: 0 },
    generalPos: { x: 0, y: 0, z: 14 },
    extractPos: { x: 0, y: 0, z: -28 },
    blocks: [
      { x: -6, z: 10, w: 3.4, h: 1.3, d: 1.2 },
      { x: 6, z: 10, w: 3.4, h: 1.3, d: 1.2 },
      { x: -13, z: 4, w: 2.8, h: 2.2, d: 2.8 },
      { x: 13, z: 4, w: 2.8, h: 2.2, d: 2.8 },
      { x: 0, z: 1, w: 4.5, h: 1.35, d: 1.4 },
      { x: -9, z: -6, w: 3.8, h: 1.4, d: 1.5 },
      { x: 9, z: -6, w: 3.8, h: 1.4, d: 1.5 },
      { x: -17, z: -13, w: 4.5, h: 4.5, d: 4.5, wall: true },
      { x: 17, z: -13, w: 4.5, h: 4.5, d: 4.5, wall: true },
      { x: 0, z: -16, w: 5.5, h: 2.4, d: 2.2 },
      { x: -10, z: -24, w: 6.0, h: 5.5, d: 3.0, wall: true },
      { x: 10, z: -24, w: 6.0, h: 5.5, d: 3.0, wall: true }
    ],
    lights: [
      { x: -10, z: 18, color: 0xf97316, fire: true },
      { x: 11, z: 16, color: 0xf97316, fire: true },
      { x: -12, z: -4, color: 0x38bdf8 },
      { x: 12, z: -4, color: 0xf59e0b, fire: true },
      { x: 0, z: -23, color: 0x22c55e }
    ],
    supplies: [
      { x: -11, z: 9, type: 'ammo' },
      { x: 11, z: 9, type: 'medkit' },
      { x: -10, z: -14, type: 'medkit' },
      { x: 10, z: -14, type: 'ammo' }
    ],
    waves: [
      [
        { type: 'grunt', x: -8, z: -8 },
        { type: 'grunt', x: 8, z: -8 },
        { type: 'grunt', x: 0, z: -12 },
        { type: 'shotgunner', x: -4, z: -19 }
      ],
      [
        { type: 'grunt', x: -14, z: -20 },
        { type: 'grunt', x: 14, z: -20 },
        { type: 'grunt', x: 4, z: -26 },
        { type: 'officer', x: 0, z: -29 }
      ]
    ]
  },

  // =========================================================================
  // MISSIONS 02-07 — CONTAINER RESCUE (6 MISSIONS -> 6 PERMANENT SOLDIER ALLIES)
  // =========================================================================
  {
    id: 2,
    act: 'ACT II // CONTAINER RESCUE (1/6)',
    type: 'container',
    title: 'Harbor Blockade',
    region: 'VVILAN PORT — SHIPPING YARD A',
    objectiveSummary: 'Eliminate dock guards and unlock Container #01',
    rewardLabel: 'Permanent Ally: Sgt. Vance',
    allyId: 'vance',
    briefing:
      '06:10 HRS — Backwalls patrol squads locked captured Vvilan soldiers inside commercial freight containers along the foggy waterfront.\n\nClear the pier guards and breach Container #01 to bring Sgt. Vance into your squad.',
    debrief:
      'Sgt. Vance is free and covering your flank! Move inland to the Rust & Ash Rail Yard for Container #02.',
    theme: {
      sky: 0x091622, fog: 0x0e2233, fogDensity: 0.015,
      hemiSky: 0x7dd3fc, hemiGround: 0x1e293b, hemiIntensity: 0.95,
      sunColor: 0xbae6fd, sunIntensity: 1.05,
      ground: 0x1a2634, groundGrid: 0x2c4257, wallColor: 0x1e3a5f, coverColor: 0x0284c7,
      bgBuilding: 0x07111c, accent: 0x38bdf8, weather: null
    },
    arenaSize: { w: 80, d: 92 },
    playerSpawn: { x: 0, y: 0, z: 36, yaw: 0 },
    container: { x: 0, y: 0, z: -26, yaw: 0, color: 0x0284c7 },
    blocks: [
      { x: -14, z: 22, w: 3.2, h: 3.0, d: 6.5 },
      { x: 14, z: 20, w: 3.2, h: 3.0, d: 6.5 },
      { x: -5, z: 16, w: 3.2, h: 1.3, d: 1.3 },
      { x: 6, z: 13, w: 3.2, h: 1.3, d: 1.3 },
      { x: -16, z: 4, w: 6.4, h: 3.0, d: 3.2 },
      { x: 16, z: 4, w: 6.4, h: 3.0, d: 3.2 },
      { x: 0, z: 2, w: 3.2, h: 2.9, d: 6.0 },
      { x: -9, z: -10, w: 3.4, h: 1.4, d: 1.4 },
      { x: 9, z: -10, w: 3.4, h: 1.4, d: 1.4 },
      { x: -18, z: -18, w: 3.2, h: 5.8, d: 6.5 },
      { x: 18, z: -18, w: 3.2, h: 5.8, d: 6.5 }
    ],
    lights: [
      { x: -12, z: 26, color: 0x38bdf8 },
      { x: 12, z: 12, color: 0xf59e0b, fire: true },
      { x: -12, z: -14, color: 0x38bdf8 },
      { x: 12, z: -22, color: 0x38bdf8 }
    ],
    supplies: [
      { x: -7, z: 18, type: 'ammo' },
      { x: 8, z: 4, type: 'medkit' },
      { x: -9, z: -14, type: 'ammo' },
      { x: 10, z: -16, type: 'medkit' }
    ],
    waves: [
      [
        { type: 'grunt', x: -8, z: 10 },
        { type: 'grunt', x: 8, z: 10 },
        { type: 'shotgunner', x: 0, z: -4 },
        { type: 'grunt', x: -12, z: -12 },
        { type: 'grunt', x: 12, z: -12 }
      ],
      [
        { type: 'grunt', x: -10, z: -24 },
        { type: 'grunt', x: 10, z: -24 },
        { type: 'shotgunner', x: 0, z: -18 }
      ]
    ]
  },

  {
    id: 3,
    act: 'ACT II // CONTAINER RESCUE (2/6)',
    type: 'container',
    title: 'Rust & Ash',
    region: 'EASTERN RAIL & SCRAP YARD',
    objectiveSummary: 'Defeat the Backwalls Officer and unlock Container #02',
    rewardLabel: 'Ally: Cpl. Kael + Field SMG Drop',
    allyId: 'kael',
    officerDropWeapon: 'smg',
    briefing:
      '07:45 HRS — Rust-choked freight lines east of the capital now serve as a Backwalls staging yard. A Backwalls Officer carrying a Kestrel-9 SMG commands the guard detail.\n\nTake down the officer to scavenge automatic firepower and rescue Cpl. Kael from Container #02.',
    debrief:
      'Cpl. Kael has joined your squad — you now fight as a three-operator fireteam. Push deeper into the industrial district.',
    theme: {
      sky: 0x24140d, fog: 0x2b1810, fogDensity: 0.014,
      hemiSky: 0xfdba74, hemiGround: 0x291810, hemiIntensity: 0.95,
      sunColor: 0xfb923c, sunIntensity: 1.25,
      ground: 0x2a1f1a, groundGrid: 0x4b362b, wallColor: 0x3e2723, coverColor: 0x7c2d12,
      bgBuilding: 0x160d0a, accent: 0xf97316, weather: 'embers'
    },
    arenaSize: { w: 82, d: 94 },
    playerSpawn: { x: 0, y: 0, z: 38, yaw: 0 },
    container: { x: -12, y: 0, z: -28, yaw: 0.35, color: 0xb45309 },
    blocks: [
      // Long rusted railcar silhouettes
      { x: -11, z: 16, w: 3.4, h: 3.2, d: 13.0 },
      { x: 12, z: 12, w: 3.4, h: 3.2, d: 13.0 },
      { x: 0, z: 22, w: 4.0, h: 1.3, d: 1.4 },
      { x: -18, z: -2, w: 5.0, h: 3.2, d: 5.0 },
      { x: 0, z: -4, w: 3.6, h: 3.2, d: 12.0 },
      { x: 18, z: -8, w: 5.5, h: 3.6, d: 5.5 }, // Sniper perch!
      { x: -6, z: -16, w: 3.6, h: 1.4, d: 1.4 },
      { x: 10, z: -19, w: 4.0, h: 2.2, d: 2.5 }
    ],
    lights: [
      { x: -6, z: 26, color: 0xf97316, fire: true },
      { x: 8, z: 4, color: 0xf59e0b, fire: true },
      { x: -12, z: -18, color: 0x38bdf8 },
      { x: 14, z: -22, color: 0xf97316, fire: true }
    ],
    supplies: [
      { x: -6, z: 24, type: 'ammo' },
      { x: 7, z: 6, type: 'medkit' },
      { x: -15, z: -12, type: 'medkit' },
      { x: 12, z: -14, type: 'ammo' }
    ],
    waves: [
      [
        { type: 'grunt', x: -7, z: 8 },
        { type: 'grunt', x: 7, z: 6 },
        { type: 'shotgunner', x: 0, z: 12 },
        { type: 'sniper', x: 18, y: 3.6, z: -8 }
      ],
      [
        { type: 'officer', x: -2, z: -15 },
        { type: 'grunt', x: -16, z: -18 },
        { type: 'grunt', x: 12, z: -22 },
        { type: 'shotgunner', x: -8, z: -24 }
      ]
    ]
  },

  {
    id: 4,
    act: 'ACT II // CONTAINER RESCUE (3/6)',
    type: 'container',
    title: 'Silent Refinery',
    region: 'SECTOR 4 CHEMICAL PLANT',
    objectiveSummary: 'Neutralize refinery patrol and breach Container #03',
    rewardLabel: 'Permanent Ally: Pvt. Mara',
    allyId: 'mara',
    briefing:
      '09:20 HRS — Toxic steam drifts across the shut-down Silent Refinery. Pvt. Mara — one of Vvilan’s sharpest marksmen — is sealed inside Container #03 between the storage silos.\n\nWatch for Backwalls Snipers perched on the chemical tanks.',
    debrief:
      'Pvt. Mara brings long-range precision to your growing squad. Proceed toward Downtown Crossfire Avenue.',
    theme: {
      sky: 0x0b1c17, fog: 0x102922, fogDensity: 0.016,
      hemiSky: 0x6ee7b7, hemiGround: 0x132a23, hemiIntensity: 0.9,
      sunColor: 0x34d399, sunIntensity: 0.95,
      ground: 0x162421, groundGrid: 0x26423c, wallColor: 0x1e3a34, coverColor: 0x0f766e,
      bgBuilding: 0x07120f, accent: 0x10b981, weather: null
    },
    arenaSize: { w: 86, d: 96 },
    playerSpawn: { x: 0, y: 0, z: 38, yaw: 0 },
    container: { x: 14, y: 0, z: -28, yaw: -0.35, color: 0x0d9488 },
    blocks: [
      { x: -15, z: 20, w: 6.0, h: 5.5, d: 6.0 }, // Chemical tank 1
      { x: 15, z: 18, w: 6.0, h: 5.5, d: 6.0 },  // Chemical tank 2
      { x: 0, z: 18, w: 4.5, h: 1.35, d: 1.5 },
      { x: -8, z: 6, w: 3.5, h: 2.0, d: 2.2 },
      { x: 8, z: 4, w: 3.5, h: 2.0, d: 2.2 },
      { x: -18, z: -6, w: 6.0, h: 4.2, d: 6.0 }, // Sniper tank 3
      { x: 0, z: -6, w: 5.0, h: 1.4, d: 2.0 },
      { x: 18, z: -8, w: 6.0, h: 4.2, d: 6.0 },  // Sniper tank 4
      { x: -9, z: -20, w: 4.0, h: 2.4, d: 2.4 },
      { x: 4, z: -22, w: 3.6, h: 1.4, d: 1.4 }
    ],
    lights: [
      { x: -10, z: 26, color: 0x10b981 },
      { x: 10, z: 10, color: 0x34d399 },
      { x: -10, z: -12, color: 0xf59e0b, fire: true },
      { x: 10, z: -22, color: 0x10b981 }
    ],
    supplies: [
      { x: 0, z: 22, type: 'ammo' },
      { x: -10, z: 4, type: 'medkit' },
      { x: 10, z: 2, type: 'ammo' },
      { x: -6, z: -22, type: 'medkit' }
    ],
    waves: [
      [
        { type: 'grunt', x: -8, z: 12 },
        { type: 'grunt', x: 8, z: 12 },
        { type: 'shotgunner', x: 0, z: 0 },
        { type: 'sniper', x: -18, y: 4.2, z: -6 },
        { type: 'sniper', x: 18, y: 4.2, z: -8 }
      ],
      [
        { type: 'grunt', x: -10, z: -18 },
        { type: 'grunt', x: 8, z: -24 },
        { type: 'shotgunner', x: 16, z: -18 },
        { type: 'officer', x: 2, z: -28 }
      ]
    ]
  },

  {
    id: 5,
    act: 'ACT II // CONTAINER RESCUE (4/6)',
    type: 'container',
    title: 'Crossfire Avenue',
    region: 'MIDTOWN COMMERCIAL BOULEVARD',
    objectiveSummary: 'Push down the boulevard and unlock Container #04',
    rewardLabel: 'Permanent Ally: Spec. Rook',
    allyId: 'rook',
    briefing:
      '22:40 HRS — Neon streetlights flicker over burned-out police cruisers along Crossfire Avenue. Spec. Rook is trapped inside Container #04 at the northern intersection.\n\nUse vehicles and concrete barriers for cover against overlapping crossfire.',
    debrief:
      'Spec. Rook adds heavy suppression fire to your unit. Next stop: the Frozen Overpass.',
    theme: {
      sky: 0x0c0b1d, fog: 0x14122b, fogDensity: 0.015,
      hemiSky: 0x818cf8, hemiGround: 0x1e1b4b, hemiIntensity: 0.9,
      sunColor: 0xc084fc, sunIntensity: 0.9,
      ground: 0x181826, groundGrid: 0x312e81, wallColor: 0x262442, coverColor: 0x4c1d95,
      bgBuilding: 0x090814, accent: 0xa855f7, weather: null
    },
    arenaSize: { w: 72, d: 102 },
    playerSpawn: { x: 0, y: 0, z: 42, yaw: 0 },
    container: { x: 0, y: 0, z: -34, yaw: 0, color: 0x6d28d9 },
    blocks: [
      { x: -18, z: 24, w: 6, h: 6, d: 10, wall: true },
      { x: 18, z: 24, w: 6, h: 6, d: 10, wall: true },
      { x: -6, z: 28, w: 4.2, h: 1.4, d: 2.0 },
      { x: 7, z: 20, w: 4.2, h: 1.4, d: 2.0 },
      { x: -9, z: 8, w: 4.2, h: 1.5, d: 2.1 },
      { x: 8, z: 4, w: 4.2, h: 1.5, d: 2.1 },
      { x: -18, z: 0, w: 6, h: 6, d: 10, wall: true },
      { x: 18, z: 0, w: 6, h: 6, d: 10, wall: true },
      { x: 0, z: -8, w: 5.5, h: 1.5, d: 1.6 },
      { x: -10, z: -18, w: 4.0, h: 2.2, d: 2.4 },
      { x: 10, z: -18, w: 4.0, h: 2.2, d: 2.4 }
    ],
    lights: [
      { x: -12, z: 32, color: 0xec4899 },
      { x: 12, z: 16, color: 0x38bdf8 },
      { x: -12, z: -4, color: 0xf97316, fire: true },
      { x: 12, z: -22, color: 0xa855f7 }
    ],
    supplies: [
      { x: -8, z: 32, type: 'ammo' },
      { x: 9, z: 10, type: 'medkit' },
      { x: -8, z: -14, type: 'ammo' },
      { x: 8, z: -22, type: 'medkit' }
    ],
    waves: [
      [
        { type: 'grunt', x: -7, z: 14 },
        { type: 'grunt', x: 7, z: 14 },
        { type: 'shotgunner', x: -4, z: 2 },
        { type: 'shotgunner', x: 4, z: 2 }
      ],
      [
        { type: 'sniper', x: -10, z: -22 },
        { type: 'sniper', x: 10, z: -22 },
        { type: 'grunt', x: -6, z: -14 },
        { type: 'grunt', x: 6, z: -14 },
        { type: 'officer', x: 0, z: -26 }
      ]
    ]
  },

  {
    id: 6,
    act: 'ACT II // CONTAINER RESCUE (5/6)',
    type: 'container',
    title: 'Frozen Overpass',
    region: 'NORTHERN HIGHWAY UNDERPASS',
    objectiveSummary: 'Break through the winter checkpoint and open Container #05',
    rewardLabel: 'Permanent Ally: Lt. Orin',
    allyId: 'orin',
    briefing:
      '01:15 HRS — Snow sweeps beneath the shattered northern highway overpass. Backwalls Breachers and Heavies fortified the concrete bridge piers around Container #05.\n\nRescue Lt. Orin to bring your squad near full strength.',
    debrief:
      'Lt. Orin is back in command. Only one container remains — the Blackout Sub-Station.',
    theme: {
      sky: 0x0f1d2e, fog: 0x1a2e45, fogDensity: 0.016,
      hemiSky: 0xe0f2fe, hemiGround: 0x1e293b, hemiIntensity: 1.15,
      sunColor: 0xbae6fd, sunIntensity: 1.15,
      ground: 0x29384a, groundGrid: 0x475f7a, wallColor: 0x334155, coverColor: 0x64748b,
      bgBuilding: 0x0c1624, accent: 0x7dd3fc, weather: 'snow'
    },
    arenaSize: { w: 86, d: 96 },
    playerSpawn: { x: 0, y: 0, z: 38, yaw: 0 },
    container: { x: -16, y: 0, z: -26, yaw: 0.25, color: 0x0369a1 },
    blocks: [
      // Massive concrete bridge support pillars
      { x: -12, z: 18, w: 3.6, h: 7.5, d: 3.6, wall: true },
      { x: 12, z: 18, w: 3.6, h: 7.5, d: 3.6, wall: true },
      { x: -12, z: -2, w: 3.6, h: 7.5, d: 3.6, wall: true },
      { x: 12, z: -2, w: 3.6, h: 7.5, d: 3.6, wall: true },
      { x: -12, z: -20, w: 3.6, h: 7.5, d: 3.6, wall: true },
      { x: 12, z: -20, w: 3.6, h: 7.5, d: 3.6, wall: true },
      // Convoy barriers
      { x: 0, z: 22, w: 4.8, h: 1.4, d: 1.4 },
      { x: -4, z: 8, w: 4.5, h: 1.5, d: 1.5 },
      { x: 5, z: 4, w: 4.5, h: 1.5, d: 1.5 },
      { x: 0, z: -12, w: 5.5, h: 1.8, d: 2.0 }
    ],
    lights: [
      { x: 0, z: 26, color: 0x7dd3fc },
      { x: -8, z: 8, color: 0xf97316, fire: true },
      { x: 8, z: -8, color: 0x38bdf8 },
      { x: -12, z: -22, color: 0x7dd3fc }
    ],
    supplies: [
      { x: -6, z: 24, type: 'ammo' },
      { x: 7, z: 10, type: 'medkit' },
      { x: -6, z: -10, type: 'ammo' },
      { x: 8, z: -18, type: 'medkit' }
    ],
    waves: [
      [
        { type: 'grunt', x: -8, z: 10 },
        { type: 'grunt', x: 8, z: 10 },
        { type: 'shotgunner', x: -5, z: 0 },
        { type: 'shotgunner', x: 5, z: 0 },
        { type: 'sniper', x: 0, z: -18 }
      ],
      [
        { type: 'heavy', x: -4, z: -16 },
        { type: 'grunt', x: -16, z: -14 },
        { type: 'grunt', x: 16, z: -14 },
        { type: 'officer', x: -8, z: -26 }
      ]
    ]
  },

  {
    id: 7,
    act: 'ACT II // CONTAINER RESCUE (6/6)',
    type: 'container',
    title: 'Blackout Sub-Station',
    region: 'SECTOR 9 POWER GRID',
    objectiveSummary: 'Eliminate the high-voltage garrison and free Container #06',
    rewardLabel: 'Final Ally: Tech. Sera (6/6 Squad)',
    allyId: 'sera',
    briefing:
      '03:30 HRS — Tech. Sera, Vvilan’s heavy weapons specialist, is imprisoned behind the transformer banks of the Blackout Sub-Station.\n\nClear the grid and breach Container #06 to unite all six rescued soldiers into a full tactical platoon.',
    debrief:
      'All six captured soldiers are freed! Your full squad stands ready. Now begins Act III: liberating the 8 Backwalls-occupied buildings and seizing their hidden arsenal.',
    theme: {
      sky: 0x100b1e, fog: 0x17112e, fogDensity: 0.015,
      hemiSky: 0xa78bfa, hemiGround: 0x1e1b4b, hemiIntensity: 0.95,
      sunColor: 0xfbbf24, sunIntensity: 1.0,
      ground: 0x1a1829, groundGrid: 0x3b2f63, wallColor: 0x2e2352, coverColor: 0x4338ca,
      bgBuilding: 0x090712, accent: 0xfbbf24, weather: null
    },
    arenaSize: { w: 88, d: 96 },
    playerSpawn: { x: 0, y: 0, z: 38, yaw: 0 },
    container: { x: 0, y: 0, z: -30, yaw: 0, color: 0xd97706 },
    blocks: [
      { x: -16, z: 18, w: 5.5, h: 4.0, d: 5.5 }, // Transformer bank (sniper perch)
      { x: 16, z: 18, w: 5.5, h: 4.0, d: 5.5 },
      { x: -6, z: 16, w: 3.5, h: 1.4, d: 1.4 },
      { x: 6, z: 16, w: 3.5, h: 1.4, d: 1.4 },
      { x: 0, z: 2, w: 5.5, h: 2.5, d: 3.5 },
      { x: -14, z: -6, w: 5.5, h: 4.0, d: 5.5 },
      { x: 14, z: -6, w: 5.5, h: 4.0, d: 5.5 },
      { x: -7, z: -18, w: 3.8, h: 1.5, d: 1.5 },
      { x: 7, z: -18, w: 3.8, h: 1.5, d: 1.5 }
    ],
    lights: [
      { x: -16, z: 12, color: 0xfbbf24 },
      { x: 16, z: 12, color: 0x8b5cf6 },
      { x: -14, z: -14, color: 0xfbbf24 },
      { x: 14, z: -14, color: 0x38bdf8 }
    ],
    supplies: [
      { x: 0, z: 26, type: 'ammo' },
      { x: -9, z: 4, type: 'medkit' },
      { x: 9, z: 4, type: 'ammo' },
      { x: 0, z: -16, type: 'medkit' }
    ],
    waves: [
      [
        { type: 'grunt', x: -8, z: 8 },
        { type: 'grunt', x: 8, z: 8 },
        { type: 'sniper', x: -16, y: 4.0, z: 18 },
        { type: 'sniper', x: 16, y: 4.0, z: 18 },
        { type: 'shotgunner', x: 0, z: -4 }
      ],
      [
        { type: 'heavy', x: -6, z: -14 },
        { type: 'heavy', x: 6, z: -14 },
        { type: 'grunt', x: -14, z: -22 },
        { type: 'grunt', x: 14, z: -22 },
        { type: 'officer', x: 0, z: -24 }
      ]
    ]
  },

  // =========================================================================
  // MISSIONS 08-15 — BUILDING LIBERATION (8 BUILDINGS -> CIVILIANS + WEAPONS)
  // =========================================================================
  {
    id: 8,
    act: 'ACT III // BUILDING LIBERATION (1/8)',
    type: 'building',
    title: 'City Hall Ruins',
    region: 'CIVIC CENTER — FORTIFIED COUNCIL HALL',
    objectiveSummary: 'Clear Civic Plaza, disable lockdown, and claim the Valkyrie AR-15',
    rewardLabel: 'Civilians Freed + Valkyrie AR-15',
    weaponUnlock: 'ar',
    briefing:
      '06:00 HRS — Backwalls garrisoned Vvilan City Hall and locked dozens of civilians inside the council wing. Inside the armory cage sits a rack of military-grade Valkyrie AR-15 Assault Rifles.\n\nLead your 6-soldier squad to crush the perimeter and liberate Building #01.',
    debrief:
      'City Hall civilians are safe and the Valkyrie AR-15 is in your hands. Next target: Mercy Ward Hospital.',
    theme: {
      sky: 0x1a1621, fog: 0x241e2e, fogDensity: 0.013,
      hemiSky: 0xfde68a, hemiGround: 0x292524, hemiIntensity: 1.05,
      sunColor: 0xfbbf24, sunIntensity: 1.2,
      ground: 0x29252e, groundGrid: 0x453e4d, wallColor: 0x57534e, coverColor: 0x78716c,
      bgBuilding: 0x120f17, accent: 0xf59e0b, weather: 'embers'
    },
    arenaSize: { w: 86, d: 98 },
    playerSpawn: { x: 0, y: 0, z: 40, yaw: 0 },
    building: { x: 0, y: 0, z: -26 },
    blocks: [
      { x: -10, z: 24, w: 2.0, h: 5.5, d: 2.0 }, // Colonnade pillars
      { x: 10, z: 24, w: 2.0, h: 5.5, d: 2.0 },
      { x: -10, z: 6, w: 2.0, h: 5.5, d: 2.0 },
      { x: 10, z: 6, w: 2.0, h: 5.5, d: 2.0 },
      { x: 0, z: 20, w: 5.0, h: 1.35, d: 1.5 },
      { x: -15, z: 14, w: 4.0, h: 1.6, d: 2.0 },
      { x: 15, z: 14, w: 4.0, h: 1.6, d: 2.0 },
      { x: 0, z: 0, w: 6.0, h: 1.5, d: 1.8 },
      { x: -13, z: -10, w: 4.5, h: 2.2, d: 2.2 },
      { x: 13, z: -10, w: 4.5, h: 2.2, d: 2.2 }
    ],
    lights: [
      { x: -10, z: 26, color: 0xf59e0b, fire: true },
      { x: 10, z: 26, color: 0xf59e0b, fire: true },
      { x: -8, z: -12, color: 0x38bdf8 },
      { x: 8, z: -12, color: 0xfbbf24 }
    ],
    supplies: [
      { x: -7, z: 22, type: 'ammo' },
      { x: 7, z: 22, type: 'medkit' },
      { x: -8, z: -8, type: 'medkit' },
      { x: 8, z: -8, type: 'ammo' }
    ],
    waves: [
      [
        { type: 'grunt', x: -8, z: 12 },
        { type: 'grunt', x: 8, z: 12 },
        { type: 'grunt', x: 0, z: 6 },
        { type: 'shotgunner', x: -12, z: 0 },
        { type: 'shotgunner', x: 12, z: 0 }
      ],
      [
        { type: 'heavy', x: 0, z: -10 },
        { type: 'sniper', x: -14, z: -16 },
        { type: 'sniper', x: 14, z: -16 },
        { type: 'grunt', x: -6, z: -18 },
        { type: 'grunt', x: 6, z: -18 }
      ]
    ]
  },

  {
    id: 9,
    act: 'ACT III // BUILDING LIBERATION (2/8)',
    type: 'building',
    title: 'Mercy Ward',
    region: 'DISTRICT 3 CENTRAL HOSPITAL',
    objectiveSummary: 'Eliminate hospital occupiers and claim the Breacher M8 Shotgun',
    rewardLabel: 'Civilians Freed + Breacher M8 Shotgun',
    weaponUnlock: 'shotgun',
    briefing:
      '08:15 HRS — Backwalls Breachers turned Mercy Ward Hospital into a tight-quarters fortress, holding patients and doctors hostage.\n\nPush through the ambulance bay, watch your corners, and recover the Breacher M8 Shotgun.',
    debrief:
      'Medical staff and patients are evacuated safely. With the Breacher M8 Shotgun unlocked, prepare for high-altitude combat at The Spire Relay.',
    theme: {
      sky: 0x101822, fog: 0x162230, fogDensity: 0.015,
      hemiSky: 0xf1f5f9, hemiGround: 0x1e293b, hemiIntensity: 1.1,
      sunColor: 0xe2e8f0, sunIntensity: 1.1,
      ground: 0x222d38, groundGrid: 0x3b4d5e, wallColor: 0x64748b, coverColor: 0x94a3b8,
      bgBuilding: 0x0b1118, accent: 0xef4444, weather: null
    },
    arenaSize: { w: 80, d: 94 },
    playerSpawn: { x: 0, y: 0, z: 38, yaw: 0 },
    building: { x: 0, y: 0, z: -26 },
    blocks: [
      { x: -12, z: 22, w: 6.5, h: 2.6, d: 2.8 }, // Ambulance bay shells
      { x: 12, z: 22, w: 6.5, h: 2.6, d: 2.8 },
      { x: 0, z: 16, w: 4.5, h: 1.3, d: 1.4 },
      { x: -9, z: 4, w: 5.5, h: 2.6, d: 2.4 },
      { x: 9, z: 4, w: 5.5, h: 2.6, d: 2.4 },
      { x: 0, z: -4, w: 4.0, h: 2.2, d: 2.2 },
      { x: -14, z: -12, w: 4.5, h: 3.0, d: 3.5 },
      { x: 14, z: -12, w: 4.5, h: 3.0, d: 3.5 }
    ],
    lights: [
      { x: -10, z: 26, color: 0xef4444 },
      { x: 10, z: 26, color: 0x38bdf8 },
      { x: -8, z: -8, color: 0xef4444 },
      { x: 8, z: -8, color: 0xf8fafc }
    ],
    supplies: [
      { x: -5, z: 24, type: 'medkit' },
      { x: 5, z: 24, type: 'ammo' },
      { x: -10, z: -8, type: 'medkit' },
      { x: 10, z: -8, type: 'ammo' }
    ],
    waves: [
      [
        { type: 'shotgunner', x: -7, z: 12 },
        { type: 'shotgunner', x: 7, z: 12 },
        { type: 'grunt', x: -15, z: 4 },
        { type: 'grunt', x: 15, z: 4 },
        { type: 'officer', x: 0, z: 0 }
      ],
      [
        { type: 'shotgunner', x: -5, z: -12 },
        { type: 'shotgunner', x: 5, z: -12 },
        { type: 'heavy', x: 0, z: -16 },
        { type: 'grunt', x: -12, z: -18 },
        { type: 'grunt', x: 12, z: -18 }
      ]
    ]
  },

  {
    id: 10,
    act: 'ACT III // BUILDING LIBERATION (3/8)',
    type: 'building',
    title: 'The Spire Relay',
    region: 'ROOFTOP BROADCAST SKYBRIDGE',
    objectiveSummary: 'Eliminate rooftop snipers and claim the Longshot .50 Sniper',
    rewardLabel: 'Civilians Freed + Longshot .50 Sniper',
    weaponUnlock: 'sniper',
    briefing:
      '11:30 HRS — Engineers are trapped inside the Spire Relay penthouse atop Vvilan’s communications skyscraper. Backwalls Marksmen watch every lane across the skybridge.\n\nUse Q/E lean behind rooftop HVAC units and claim the Longshot .50 Sniper.',
    debrief:
      'The Spire Relay is liberated and the Longshot .50 Sniper is yours — press Right-Click to look through its scope!',
    theme: {
      sky: 0x0c1b2e, fog: 0x162c47, fogDensity: 0.011,
      hemiSky: 0x7dd3fc, hemiGround: 0x1e293b, hemiIntensity: 1.15,
      sunColor: 0xbae6fd, sunIntensity: 1.25,
      ground: 0x202b3a, groundGrid: 0x3b526e, wallColor: 0x334155, coverColor: 0x475569,
      bgBuilding: 0x091322, accent: 0x38bdf8, weather: null
    },
    arenaSize: { w: 70, d: 112 },
    playerSpawn: { x: 0, y: 0, z: 48, yaw: 0 },
    building: { x: 0, y: 0, z: -38 },
    blocks: [
      { x: -10, z: 34, w: 3.6, h: 1.6, d: 2.0 },
      { x: 10, z: 34, w: 3.6, h: 1.6, d: 2.0 },
      { x: 0, z: 22, w: 5.5, h: 2.2, d: 2.4 },
      { x: -16, z: 10, w: 5.0, h: 4.0, d: 5.0 }, // Elevated sniper tower L
      { x: 16, z: 10, w: 5.0, h: 4.0, d: 5.0 },  // Elevated sniper tower R
      { x: -7, z: -4, w: 4.0, h: 1.5, d: 1.8 },
      { x: 7, z: -4, w: 4.0, h: 1.5, d: 1.8 },
      { x: -16, z: -18, w: 5.0, h: 4.5, d: 5.0 },
      { x: 16, z: -18, w: 5.0, h: 4.5, d: 5.0 },
      { x: 0, z: -22, w: 5.0, h: 1.5, d: 1.5 }
    ],
    lights: [
      { x: -14, z: 30, color: 0x38bdf8 },
      { x: 14, z: 30, color: 0x38bdf8 },
      { x: -14, z: -12, color: 0x38bdf8 },
      { x: 14, z: -12, color: 0x38bdf8 }
    ],
    supplies: [
      { x: 0, z: 34, type: 'ammo' },
      { x: -9, z: 12, type: 'medkit' },
      { x: 9, z: 12, type: 'ammo' },
      { x: 0, z: -18, type: 'medkit' }
    ],
    waves: [
      [
        { type: 'sniper', x: -16, y: 4.0, z: 10 },
        { type: 'sniper', x: 16, y: 4.0, z: 10 },
        { type: 'grunt', x: -6, z: 12 },
        { type: 'grunt', x: 6, z: 12 },
        { type: 'shotgunner', x: 0, z: 4 }
      ],
      [
        { type: 'sniper', x: -16, y: 4.5, z: -18 },
        { type: 'sniper', x: 16, y: 4.5, z: -18 },
        { type: 'heavy', x: 0, z: -16 },
        { type: 'grunt', x: -8, z: -26 },
        { type: 'grunt', x: 8, z: -26 }
      ]
    ]
  },

  {
    id: 11,
    act: 'ACT III // BUILDING LIBERATION (4/8)',
    type: 'building',
    title: 'Iron Foundry',
    region: 'INDUSTRIAL SMELTER WAREHOUSE',
    objectiveSummary: 'Break the Foundry Heavy Enforcers and claim the Bastion LMG',
    rewardLabel: 'Civilians Freed + Bastion M240 LMG',
    weaponUnlock: 'lmg',
    briefing:
      '14:05 HRS — Inside the blazing Iron Foundry, workers are held behind lockdown gates while Backwalls Enforcers guard an 80-round Bastion M240 LMG.\n\nUse your Sniper or grenades to crack heavy armor.',
    debrief:
      'Foundry workers are free and you now carry the Bastion M240 LMG — relentless suppressing power for your squad.',
    theme: {
      sky: 0x1a0c08, fog: 0x26120b, fogDensity: 0.015,
      hemiSky: 0xfb923c, hemiGround: 0x1c1917, hemiIntensity: 0.9,
      sunColor: 0xf97316, sunIntensity: 1.25,
      ground: 0x1c1715, groundGrid: 0x3b2a22, wallColor: 0x292524, coverColor: 0x57534e,
      bgBuilding: 0x100806, accent: 0xf97316, weather: 'embers'
    },
    arenaSize: { w: 84, d: 94 },
    playerSpawn: { x: 0, y: 0, z: 38, yaw: 0 },
    building: { x: 0, y: 0, z: -26 },
    blocks: [
      { x: -14, z: 20, w: 4.5, h: 5.0, d: 8.0 },
      { x: 14, z: 20, w: 4.5, h: 5.0, d: 8.0 },
      { x: 0, z: 18, w: 5.0, h: 1.8, d: 2.2 },
      { x: -10, z: 4, w: 3.5, h: 2.2, d: 3.5 },
      { x: 10, z: 4, w: 3.5, h: 2.2, d: 3.5 },
      { x: -18, z: -8, w: 5.5, h: 4.5, d: 6.0 },
      { x: 18, z: -8, w: 5.5, h: 4.5, d: 6.0 },
      { x: 0, z: -10, w: 6.0, h: 1.6, d: 2.0 }
    ],
    lights: [
      { x: -12, z: 26, color: 0xf97316, fire: true },
      { x: 12, z: 26, color: 0xf97316, fire: true },
      { x: -12, z: -8, color: 0xf59e0b, fire: true },
      { x: 12, z: -8, color: 0xf59e0b, fire: true }
    ],
    supplies: [
      { x: -7, z: 24, type: 'ammo' },
      { x: 7, z: 24, type: 'medkit' },
      { x: -9, z: -14, type: 'ammo' },
      { x: 9, z: -14, type: 'medkit' }
    ],
    waves: [
      [
        { type: 'heavy', x: -6, z: 8 },
        { type: 'grunt', x: 8, z: 8 },
        { type: 'shotgunner', x: -12, z: 0 },
        { type: 'shotgunner', x: 12, z: 0 },
        { type: 'grunt', x: 0, z: 2 }
      ],
      [
        { type: 'heavy', x: -8, z: -16 },
        { type: 'heavy', x: 8, z: -16 },
        { type: 'officer', x: 0, z: -20 },
        { type: 'grunt', x: -14, z: -22 },
        { type: 'grunt', x: 14, z: -22 }
      ]
    ]
  },

  {
    id: 12,
    act: 'ACT III // BUILDING LIBERATION (5/8)',
    type: 'building',
    title: 'Blackwalls Depot',
    region: 'ARMORED LOGISTICS BUNKER',
    objectiveSummary: 'Storm the Backwalls Depot and seize the Heavy Cannon',
    rewardLabel: 'Civilians Freed + Backwalls Heavy Cannon',
    weaponUnlock: 'heavy',
    briefing:
      '16:30 HRS — Halfway through the Backwalls strongholds. Forced laborers inside the Logistics Bunker are guarded by elite Heavy Enforcers wielding explosive-tipped Heavy Cannons.\n\nTake their own heavy weaponry and turn it against them.',
    debrief:
      'Logistics Bunker liberated! The Backwalls Heavy Cannon tears through clustered squads with micro-explosive shells.',
    theme: {
      sky: 0x160a0d, fog: 0x210e13, fogDensity: 0.014,
      hemiSky: 0xfca5a5, hemiGround: 0x1f1215, hemiIntensity: 0.95,
      sunColor: 0xef4444, sunIntensity: 1.05,
      ground: 0x1f171a, groundGrid: 0x45272f, wallColor: 0x3b1821, coverColor: 0x572430,
      bgBuilding: 0x0f0709, accent: 0xef4444, weather: null
    },
    arenaSize: { w: 88, d: 98 },
    playerSpawn: { x: 0, y: 0, z: 40, yaw: 0 },
    building: { x: 0, y: 0, z: -28 },
    blocks: [
      { x: -14, z: 24, w: 6, h: 3.2, d: 3.5 },
      { x: 14, z: 24, w: 6, h: 3.2, d: 3.5 },
      { x: 0, z: 20, w: 4.5, h: 1.4, d: 1.5 },
      { x: -16, z: 6, w: 5.0, h: 4.2, d: 5.0 },
      { x: 16, z: 6, w: 5.0, h: 4.2, d: 5.0 },
      { x: 0, z: 4, w: 6.0, h: 2.2, d: 2.2 },
      { x: -10, z: -10, w: 4.5, h: 1.5, d: 1.5 },
      { x: 10, z: -10, w: 4.5, h: 1.5, d: 1.5 },
      { x: 0, z: -18, w: 4.8, h: 2.0, d: 2.0 }
    ],
    lights: [
      { x: -12, z: 26, color: 0xef4444 },
      { x: 12, z: 26, color: 0xef4444 },
      { x: -12, z: -12, color: 0xf59e0b, fire: true },
      { x: 12, z: -12, color: 0xef4444 }
    ],
    supplies: [
      { x: -6, z: 26, type: 'ammo' },
      { x: 6, z: 26, type: 'medkit' },
      { x: -10, z: -16, type: 'medkit' },
      { x: 10, z: -16, type: 'ammo' }
    ],
    waves: [
      [
        { type: 'heavy', x: -7, z: 10 },
        { type: 'heavy', x: 7, z: 10 },
        { type: 'sniper', x: -16, y: 4.2, z: 6 },
        { type: 'sniper', x: 16, y: 4.2, z: 6 },
        { type: 'shotgunner', x: 0, z: 0 }
      ],
      [
        { type: 'heavy', x: 0, z: -14 },
        { type: 'officer', x: -10, z: -18 },
        { type: 'officer', x: 10, z: -18 },
        { type: 'shotgunner', x: -6, z: -24 },
        { type: 'shotgunner', x: 6, z: -24 }
      ]
    ]
  },

  {
    id: 13,
    act: 'ACT III // BUILDING LIBERATION (6/8)',
    type: 'building',
    title: 'The Vault Annex',
    region: 'VVILAN CENTRAL BANK ATRIUM',
    objectiveSummary: 'Clear the Bank Atrium and recover the Viper Burst Carbine',
    rewardLabel: 'Civilians Freed + Viper Burst Carbine',
    weaponUnlock: 'burst',
    briefing:
      '19:00 HRS — Backwalls looters sealed bank employees inside the Vvilan Central Bank Annex while stripping the reserve vaults.\n\nEliminate the garrison and recover the precision Viper Burst Carbine.',
    debrief:
      'Bank staff are free and the lethal 3-round Viper Burst Carbine is armed. Two more buildings remain before Zareo.',
    theme: {
      sky: 0x0b1718, fog: 0x122626, fogDensity: 0.013,
      hemiSky: 0x86efac, hemiGround: 0x1e293b, hemiIntensity: 1.05,
      sunColor: 0x4ade80, sunIntensity: 1.05,
      ground: 0x1a2626, groundGrid: 0x2d4a47, wallColor: 0x334155, coverColor: 0x475569,
      bgBuilding: 0x081010, accent: 0x22c55e, weather: null
    },
    arenaSize: { w: 86, d: 96 },
    playerSpawn: { x: 0, y: 0, z: 40, yaw: 0 },
    building: { x: 0, y: 0, z: -28 },
    blocks: [
      { x: -12, z: 22, w: 2.4, h: 6.0, d: 2.4 }, // Bank marble columns
      { x: 12, z: 22, w: 2.4, h: 6.0, d: 2.4 },
      { x: -12, z: 4, w: 2.4, h: 6.0, d: 2.4 },
      { x: 12, z: 4, w: 2.4, h: 6.0, d: 2.4 },
      { x: -12, z: -14, w: 2.4, h: 6.0, d: 2.4 },
      { x: 12, z: -14, w: 2.4, h: 6.0, d: 2.4 },
      { x: 0, z: 16, w: 7.5, h: 1.35, d: 1.5 }, // Teller desks
      { x: -6, z: -2, w: 5.0, h: 1.35, d: 1.5 },
      { x: 6, z: -2, w: 5.0, h: 1.35, d: 1.5 },
      { x: 0, z: -14, w: 5.5, h: 2.2, d: 2.2 }
    ],
    lights: [
      { x: -12, z: 26, color: 0x22c55e },
      { x: 12, z: 26, color: 0xfbbf24 },
      { x: -12, z: -10, color: 0x22c55e },
      { x: 12, z: -10, color: 0xfbbf24 }
    ],
    supplies: [
      { x: 0, z: 26, type: 'ammo' },
      { x: -16, z: 8, type: 'medkit' },
      { x: 16, z: 8, type: 'ammo' },
      { x: 0, z: -18, type: 'medkit' }
    ],
    waves: [
      [
        { type: 'grunt', x: -8, z: 10 },
        { type: 'grunt', x: 8, z: 10 },
        { type: 'sniper', x: -16, z: -8 },
        { type: 'sniper', x: 16, z: -8 },
        { type: 'shotgunner', x: 0, z: 4 }
      ],
      [
        { type: 'heavy', x: -6, z: -16 },
        { type: 'heavy', x: 6, z: -16 },
        { type: 'officer', x: 0, z: -22 },
        { type: 'shotgunner', x: -14, z: -22 },
        { type: 'shotgunner', x: 14, z: -22 }
      ]
    ]
  },

  {
    id: 14,
    act: 'ACT III // BUILDING LIBERATION (7/8)',
    type: 'building',
    title: 'Barracks Zero',
    region: 'OCCUPIED VVILAN MILITARY GARRISON',
    objectiveSummary: 'Retake the Garrison and claim the Hellfire Rocket Launcher',
    rewardLabel: 'Civilians Freed + Hellfire RPG',
    weaponUnlock: 'rocket',
    briefing:
      '21:10 HRS — Vvilan’s own military garrison is swarming with Backwalls elites holding support personnel captive. Inside the ordnance locker lies the Hellfire Rocket Launcher.\n\nSmash through the parade yard and reclaim our base.',
    debrief:
      'Barracks Zero flies the Vvilan banner again — and with the Hellfire Launcher, Zareo’s armor won’t save him.',
    theme: {
      sky: 0x131710, fog: 0x1c2116, fogDensity: 0.014,
      hemiSky: 0xd9f99d, hemiGround: 0x1c1f17, hemiIntensity: 1.0,
      sunColor: 0xfacc15, sunIntensity: 1.15,
      ground: 0x22261e, groundGrid: 0x3b4232, wallColor: 0x3f4735, coverColor: 0x4d5940,
      bgBuilding: 0x0c0e09, accent: 0xeab308, weather: 'embers'
    },
    arenaSize: { w: 92, d: 102 },
    playerSpawn: { x: 0, y: 0, z: 42, yaw: 0 },
    building: { x: 0, y: 0, z: -30 },
    blocks: [
      { x: -16, z: 24, w: 6, h: 3.5, d: 6 },
      { x: 16, z: 24, w: 6, h: 3.5, d: 6 },
      { x: -5, z: 24, w: 4.0, h: 1.4, d: 1.5 },
      { x: 5, z: 24, w: 4.0, h: 1.4, d: 1.5 },
      { x: 0, z: 8, w: 6.5, h: 2.5, d: 3.0 },
      { x: -18, z: 0, w: 5.5, h: 4.5, d: 5.5 },
      { x: 18, z: 0, w: 5.5, h: 4.5, d: 5.5 },
      { x: -9, z: -12, w: 4.5, h: 1.6, d: 1.6 },
      { x: 9, z: -12, w: 4.5, h: 1.6, d: 1.6 },
      { x: 0, z: -20, w: 5.0, h: 2.2, d: 2.2 }
    ],
    lights: [
      { x: -14, z: 28, color: 0xeab308 },
      { x: 14, z: 28, color: 0xf97316, fire: true },
      { x: -14, z: -10, color: 0xf97316, fire: true },
      { x: 14, z: -10, color: 0xeab308 }
    ],
    supplies: [
      { x: -8, z: 28, type: 'ammo' },
      { x: 8, z: 28, type: 'medkit' },
      { x: -10, z: -16, type: 'ammo' },
      { x: 10, z: -16, type: 'medkit' }
    ],
    waves: [
      [
        { type: 'grunt', x: -10, z: 14 },
        { type: 'grunt', x: 10, z: 14 },
        { type: 'sniper', x: -18, y: 4.5, z: 0 },
        { type: 'sniper', x: 18, y: 4.5, z: 0 },
        { type: 'heavy', x: 0, z: 2 }
      ],
      [
        { type: 'heavy', x: -8, z: -16 },
        { type: 'heavy', x: 8, z: -16 },
        { type: 'shotgunner', x: -5, z: -8 },
        { type: 'shotgunner', x: 5, z: -8 },
        { type: 'officer', x: 0, z: -24 }
      ]
    ]
  },

  {
    id: 15,
    act: 'ACT III // BUILDING LIBERATION (8/8)',
    type: 'building',
    title: 'Parliament Siege',
    region: 'VVILAN CAPITOL HALL',
    objectiveSummary: 'Liberate Parliament Hall and claim the Aegis Rail-Rifle',
    rewardLabel: 'Final Building Freed + Aegis Rail-Rifle',
    weaponUnlock: 'rail',
    briefing:
      '23:45 HRS — The last fortified building before Zareo’s Citadel: Vvilan Parliament Hall. Parliamentary hostages are pinned inside while Backwalls veterans guard the prototype Aegis Rail-Rifle.\n\nLiberate the Capitol and prepare for the final assault on Zareo.',
    debrief:
      'All 6 soldiers rescued. All 8 buildings liberated. Every weapon in Vvilan’s arsenal is yours. Now: storm Zareo’s Citadel and bring home the President!',
    theme: {
      sky: 0x0c1322, fog: 0x132038, fogDensity: 0.013,
      hemiSky: 0x93c5fd, hemiGround: 0x1e293b, hemiIntensity: 1.05,
      sunColor: 0x38bdf8, sunIntensity: 1.2,
      ground: 0x1b2333, groundGrid: 0x334463, wallColor: 0x334155, coverColor: 0x475569,
      bgBuilding: 0x070d18, accent: 0x38bdf8, weather: 'embers'
    },
    arenaSize: { w: 94, d: 106 },
    playerSpawn: { x: 0, y: 0, z: 44, yaw: 0 },
    building: { x: 0, y: 0, z: -32 },
    blocks: [
      { x: -14, z: 26, w: 3.0, h: 6.5, d: 3.0 },
      { x: 14, z: 26, w: 3.0, h: 6.5, d: 3.0 },
      { x: 0, z: 24, w: 6.0, h: 1.5, d: 1.6 },
      { x: -18, z: 8, w: 5.5, h: 4.5, d: 5.5 },
      { x: 18, z: 8, w: 5.5, h: 4.5, d: 5.5 },
      { x: -8, z: 6, w: 4.5, h: 1.6, d: 1.8 },
      { x: 8, z: 6, w: 4.5, h: 1.6, d: 1.8 },
      { x: 0, z: -6, w: 7.0, h: 2.6, d: 2.6 },
      { x: -14, z: -16, w: 4.5, h: 2.0, d: 2.5 },
      { x: 14, z: -16, w: 4.5, h: 2.0, d: 2.5 }
    ],
    lights: [
      { x: -14, z: 30, color: 0x38bdf8 },
      { x: 14, z: 30, color: 0x38bdf8 },
      { x: -12, z: -10, color: 0xf59e0b, fire: true },
      { x: 12, z: -10, color: 0x38bdf8 }
    ],
    supplies: [
      { x: -7, z: 30, type: 'ammo' },
      { x: 7, z: 30, type: 'medkit' },
      { x: -10, z: -12, type: 'medkit' },
      { x: 10, z: -12, type: 'ammo' }
    ],
    waves: [
      [
        { type: 'heavy', x: -6, z: 12 },
        { type: 'heavy', x: 6, z: 12 },
        { type: 'sniper', x: -18, y: 4.5, z: 8 },
        { type: 'sniper', x: 18, y: 4.5, z: 8 },
        { type: 'shotgunner', x: 0, z: 10 }
      ],
      [
        { type: 'heavy', x: 0, z: -14 },
        { type: 'officer', x: -10, z: -20 },
        { type: 'officer', x: 10, z: -20 },
        { type: 'grunt', x: -16, z: -24 },
        { type: 'grunt', x: 16, z: -24 },
        { type: 'shotgunner', x: 0, z: -24 }
      ]
    ]
  },

  // =========================================================================
  // MISSION 16 — FINAL BOSS ("ZAREO")
  // =========================================================================
  {
    id: 16,
    act: 'FINALE // OPERATION LAST STAND',
    type: 'boss',
    title: 'Zareo',
    region: "ZAREO'S CITADEL — THRONE STRONGHOLD",
    objectiveSummary: 'Defeat Zareo and rescue the President of Vvilan',
    rewardLabel: 'Campaign Victory & Liberation of Vvilan',
    briefing:
      '05:00 HRS — Dawn breaks over Vvilan as your 6-soldier squad breaches the Obsidian Citadel. Inside waits Zareo — mastermind of the mercenary coup — holding our President behind a containment grid.\n\nUse everything you’ve earned. End Zareo. Save Vvilan.',
    debrief:
      'Zareo has fallen and the President is safe. Vvilan endures.',
    theme: {
      sky: 0x120508, fog: 0x1c080d, fogDensity: 0.012,
      hemiSky: 0xfca5a5, hemiGround: 0x18181b, hemiIntensity: 0.95,
      sunColor: 0xf59e0b, sunIntensity: 1.25,
      ground: 0x141218, groundGrid: 0x3b1822, wallColor: 0x271319, coverColor: 0x3f232c,
      bgBuilding: 0x0a0406, accent: 0xef4444, weather: 'embers'
    },
    arenaSize: { w: 92, d: 108 },
    playerSpawn: { x: 0, y: 0, z: 42, yaw: 0 },
    presidentCell: { x: 0, y: 0, z: -38 },
    blocks: [
      // Grand Citadel cover pillars & tactical barricades
      { x: -16, z: 24, w: 3.4, h: 7.0, d: 3.4 },
      { x: 16, z: 24, w: 3.4, h: 7.0, d: 3.4 },
      { x: -16, z: 4, w: 3.4, h: 7.0, d: 3.4 },
      { x: 16, z: 4, w: 3.4, h: 7.0, d: 3.4 },
      { x: -16, z: -16, w: 3.4, h: 7.0, d: 3.4 },
      { x: 16, z: -16, w: 3.4, h: 7.0, d: 3.4 },
      { x: 0, z: 24, w: 5.5, h: 1.5, d: 1.6 },
      { x: -8, z: 10, w: 4.5, h: 1.6, d: 1.8 },
      { x: 8, z: 10, w: 4.5, h: 1.6, d: 1.8 },
      { x: 0, z: -4, w: 6.0, h: 1.8, d: 2.0 },
      { x: -9, z: -22, w: 4.5, h: 1.6, d: 1.8 },
      { x: 9, z: -22, w: 4.5, h: 1.6, d: 1.8 }
    ],
    lights: [
      { x: -13, z: 24, color: 0xf97316, fire: true },
      { x: 13, z: 24, color: 0xf97316, fire: true },
      { x: -13, z: 4, color: 0xef4444, fire: true },
      { x: 13, z: 4, color: 0xef4444, fire: true },
      { x: -13, z: -16, color: 0xf59e0b, fire: true },
      { x: 13, z: -16, color: 0xf59e0b, fire: true },
      { x: 0, z: -32, color: 0x38bdf8 }
    ],
    supplies: [
      { x: -10, z: 28, type: 'ammo' },
      { x: 10, z: 28, type: 'medkit' },
      { x: -18, z: -4, type: 'ammo' },
      { x: 18, z: -4, type: 'medkit' },
      { x: -10, z: -26, type: 'ammo' },
      { x: 10, z: -26, type: 'medkit' }
    ],
    waves: [
      [
        { type: 'grunt', x: -10, z: -6 },
        { type: 'grunt', x: 10, z: -6 },
        { type: 'shotgunner', x: -10, z: -18 },
        { type: 'shotgunner', x: 10, z: -18 }
      ]
    ]
  }
];
