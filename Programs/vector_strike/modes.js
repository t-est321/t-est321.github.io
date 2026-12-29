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
const BOSS_CYCLE = ["boss", "obelisk", "hydra"];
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
};
function isBossKind(kind) {
  return kind === "boss" || kind === "obelisk" || kind === "hydra";
}
function bossForEncounter(index) {
  const safe = Math.max(0, Math.floor(index));
  return BOSS_CYCLE[safe % BOSS_CYCLE.length];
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
    name: "Swarm Tide",
    code: "04",
    accent: "#8affca",
    unlockWave: 3,
    description: "Seventy fast hostiles and wasps at once. Small targets, huge chains.",
    enemyCap: 70,
    spawnMult: 0.5
  },
  {
    ...base,
    id: "blackout",
    name: "Dark Sector",
    code: "05",
    accent: "#75caff",
    unlockWave: 5,
    description: "Sensors offline. Only the light around your hull reveals the grid.",
    bossEvery: 5,
    fog: 245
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
    name: "The Hunt",
    code: "08",
    accent: "#ff5f67",
    unlockWave: 10,
    description: "An elite Hunter locks onto you every sector. It leads shots and speeds up.",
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
      if (w >= 4 && roll > 0.92) return "splitter";
      if (w >= 2 && roll > 0.72) return "wasp";
      return roll > 0.36 ? "mini" : "chaser";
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
