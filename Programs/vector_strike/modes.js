const base = {
  unlockWave: 0,
  scoreMult: 1,
  speedMult: 1,
  spawnMult: 1,
  enemyCap: 48,
  bossEvery: 0,
  time: null,
  fog: null,
  grazeMult: 1,
  regen: null,
  undying: false,
  hunter: false,
  custom: false,
  steep: false,
  upgradeEvery: 3
};

const BOSS_CYCLE = ["boss", "obelisk", "hydra", "eclipse", "chronarch"];
const EARLY_BOSS_CYCLE = ["boss", "obelisk", "hydra"];
const LATE_BOSS_CYCLE = ["boss", "obelisk", "hydra", "eclipse", "chronarch"];
const BOSS_META = {
  boss: {
    name: "VECTOR WARDEN",
    altName: "PRISM WARDEN",
    signal: "WARDEN SIGNAL",
    defeat: "WARDEN DISMANTLED",
    subtitle: "Hex citadel + escort wing",
    color: "#ff5fc8",
  },
  obelisk: {
    name: "SOLARIS OBELISK",
    altName: "APEX OBELISK",
    signal: "SOLARIS SIGNAL",
    defeat: "OBELISK SHATTERED",
    subtitle: "Rotating solar beam monolith",
    color: "#ffbd45",
  },
  hydra: {
    name: "HYDRA WEAVER",
    altName: "ABYSSAL HYDRA",
    signal: "HYDRA SIGNAL",
    defeat: "HYDRA SEVERED",
    subtitle: "Phase-blinking helix brooder",
    color: "#3effc8",
  },
  eclipse: {
    name: "UMBRA ENGINE",
    altName: "TOTALITY ENGINE",
    signal: "ECLIPSE SIGNATURE",
    defeat: "ECLIPSE BROKEN",
    subtitle: "Dark-core fan volleys and drifting mine rings",
    color: "#a275ff",
  },
  chronarch: {
    name: "CHRONARCH",
    altName: "PARADOX CHRONARCH",
    signal: "CHRONO DISTORTION",
    defeat: "TIMELINE RESTORED",
    subtitle: "Blink strikes and time-slice barrages",
    color: "#5edcff",
  },
};

function isBossKind(kind) {
  return BOSS_CYCLE.includes(kind);
}

function bossForEncounter(index, wave = 0) {
  const safe = Math.max(0, Math.floor(index));
  // The first four boss encounters teach the classic trio. Two new signatures enter
  // only after a long run; once introduced, the full roster rotates from encounter seven.
  if (safe === 4) return "eclipse";
  if (safe === 5) return "chronarch";
  if (safe >= 6 || wave >= 35) return LATE_BOSS_CYCLE[safe % LATE_BOSS_CYCLE.length];
  return EARLY_BOSS_CYCLE[safe % EARLY_BOSS_CYCLE.length];
}

const MODES = [
  {
    ...base,
    id: "survival",
    name: "Endless Protocol",
    code: "01",
    accent: "#5df6ff",
    description: "Escalating sectors. Rotating bosses every fifth wave. No time limit.",
    bossEvery: 5,
    upgradeEvery: 3
  },
  {
    ...base,
    id: "blitz",
    name: "Blitz // 90",
    code: "02",
    accent: "#ffcc66",
    description: "Ninety seconds of dense waves. Finish alive to bank the survival bonus.",
    time: 90,
    steep: true,
    upgradeEvery: 2
  },
  {
    ...base,
    id: "relay",
    name: "Relay Rush",
    code: "03",
    accent: "#62ffb1",
    description: "Fast rotating waves. Every cleared sector grants a shield and an overdrive burst.",
    spawnMult: 0.62,
    scoreMult: 1.2,
    bossEvery: 5,
    upgradeEvery: 2
  },
  {
    ...base,
    id: "swarm",
    name: "Iron Armada",
    code: "04",
    accent: "#ff9b67",
    unlockWave: 3,
    description: "Heavy armor columns, bastions, and siege tanks. Fewer targets, much tougher hulls.",
    enemyCap: 32,
    spawnMult: 0.82,
    speedMult: 0.88,
    enemyHpMult: 1.75,
    scoreMult: 1.45,
    bossEvery: 5,
    steep: true
  },
  {
    ...base,
    id: "blackout",
    name: "Dark Sector",
    code: "05",
    accent: "#75caff",
    unlockWave: 5,
    description: "Sensors offline. Darkness also swallows hostile fire and drifting rewards until they enter your light.",
    bossEvery: 5,
    fog: 228,
    darkEntities: true
  },
  {
    ...base,
    id: "precision",
    name: "Precision Run",
    code: "06",
    accent: "#ff5fc8",
    unlockWave: 6,
    description: "Fewer, tougher targets. Critical kills and grazes pay big bonuses.",
    bossEvery: 4,
    scoreMult: 1.8,
    grazeMult: 3,
    upgradeEvery: 2
  },
  {
    ...base,
    id: "storm",
    name: "Bullet Storm",
    code: "07",
    accent: "#b28aff",
    unlockWave: 8,
    description: "Artillery, orbiters and mines saturate the grid. Grazes pay 6×.",
    grazeMult: 6,
    spawnMult: 1.35
  },
  {
    ...base,
    id: "hunted",
    name: "Pursuit Protocol",
    code: "08",
    accent: "#ff5f67",
    unlockWave: 10,
    description: "An elite pursuer tracks your route each sector, leads shots, and escalates its speed.",
    hunter: true,
    scoreMult: 1.5
  },
  {
    ...base,
    id: "overdrive",
    name: "Overdrive",
    code: "09",
    accent: "#ff70c6",
    unlockWave: 5,
    description: "Faster hostiles, faster spawns, 1.5× kill score. Rotating bosses every 5.",
    bossEvery: 5,
    scoreMult: 1.5,
    speedMult: 1.18,
    spawnMult: 0.72
  },
  {
    ...base,
    id: "siege",
    name: "Siege Protocol",
    code: "10",
    accent: "#ff9a62",
    unlockWave: 12,
    description: "Armored lines and breach units press inward; a heavy command boss appears every fourth sector.",
    bossEvery: 4,
    enemyCap: 56,
    spawnMult: 0.82,
    speedMult: 0.92,
    scoreMult: 1.35,
    steep: true
  },
  {
    ...base,
    id: "rift",
    name: "Rift Protocol",
    code: "11",
    accent: "#b28aff",
    unlockWave: 15,
    description: "Unstable formations warp between lanes, mixing fast flankers with weaving fire.",
    enemyCap: 54,
    spawnMult: 0.76,
    speedMult: 1.12,
    scoreMult: 1.6,
    fog: 210,
    steep: true
  }
];

const MODE_MAP = Object.fromEntries(MODES.map((mode) => [mode.id, mode]));
const CUSTOM_MODE = {
  ...base,
  id: "custom",
  name: "Custom Protocol",
  code: "XX",
  accent: "#fff27a",
  description: "A wave sequence built in the protocol forge.",
  custom: true,
  upgradeEvery: 2
};

function getModeConfig(mode) {
  return mode === "custom" ? CUSTOM_MODE : (MODE_MAP[mode] || MODE_MAP.survival);
}

const MODE_LABELS = Object.fromEntries(
  [...MODES, CUSTOM_MODE].map((mode) => [mode.id, mode.name])
);

function enemyKindFor(mode, wave, roll) {
  const cfg = getModeConfig(mode);
  const w = cfg.steep ? wave + 2 : wave;
  switch (mode) {
    case "swarm":
      if (roll > 0.80) return "bastion";
      if (roll > 0.58) return "tank";
      if (roll > 0.39) return "bomber";
      if (roll > 0.20) return "shooter";
      return w >= 5 ? "lancer" : "darter";
    case "storm":
      if (roll > 0.84) return "tank";
      if (roll > 0.68) return "bomber";
      if (roll > 0.5) return "sniper";
      if (roll > 0.24) return "orbiter";
      return "shooter";
    case "blackout":
      if (w >= 6 && roll > 0.86) return "tank";
      if (w >= 5 && roll > 0.76) return "mender";
      if (w >= 4 && roll > 0.62) return "bomber";
      if (w >= 3 && roll > 0.44) return "orbiter";
      if (w >= 2 && roll > 0.22) return "wasp";
      return "chaser";
    case "relay":
      if (w >= 6 && roll > 0.88) return "mender";
      if (w >= 5 && roll > 0.76) return "tank";
      if (w >= 4 && roll > 0.62) return "bomber";
      if (w >= 3 && roll > 0.46) return "orbiter";
      if (w >= 2 && roll > 0.28) return "wasp";
      return roll > 0.14 ? "darter" : "chaser";
    case "hunted":
      if (roll > 0.72) return "wasp";
      return roll > 0.38 ? "darter" : "chaser";
    case "siege":
      if (roll > 0.91) return "bastion";
      if (roll > 0.80) return "lancer";
      if (roll > 0.68) return "tank";
      if (roll > 0.54) return "shooter";
      if (roll > 0.37) return "leech";
      return roll > 0.18 ? "chaser" : "darter";
    case "rift":
      if (roll > 0.90) return "weaver";
      if (roll > 0.78) return "ricochet";
      if (roll > 0.65) return "lancer";
      if (roll > 0.48) return "orbiter";
      if (roll > 0.30) return "wasp";
      return roll > 0.12 ? "leech" : "chaser";
    case "precision":
      if (roll > 0.82) return "mender";
      if (roll > 0.6) return "sniper";
      if (roll > 0.36) return "tank";
      return roll > 0.16 ? "orbiter" : "shooter";
    default:
      if (w >= 7 && roll > 0.91) return "sniper";
      if (w >= 6 && roll > 0.83) return "tank";
      if (w >= 5 && roll > 0.74) return "mender";
      if (w >= 4 && roll > 0.63) return "bomber";
      if (w >= 4 && roll > 0.53) return "splitter";
      if (w >= 3 && roll > 0.41) return "orbiter";
      if (w >= 3 && roll > 0.3) return "shooter";
      if (w >= 2 && roll > 0.18) return "wasp";
      if (w >= 2 && roll > 0.08) return "darter";
      return "chaser";
  }
}

export {
  BOSS_CYCLE,
  BOSS_META,
  CUSTOM_MODE,
  MODES,
  MODE_LABELS,
  MODE_MAP,
  bossForEncounter,
  enemyKindFor,
  getModeConfig,
  isBossKind
};
