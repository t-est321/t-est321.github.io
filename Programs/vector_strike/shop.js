import { SHIPS } from "./ships.js";
import { loadDataDoc, saveDataDoc } from "./storage.js";
export const RARITY_ORDER = { standard: 0, rare: 1, epic: 2, apex: 3 };
export const RARITY_LABELS = { standard: "STANDARD", rare: "RARE", epic: "EPIC", apex: "APEX" };
const EXTRA_SHIPS = [
  {
    id: "viper", name: "VIPER", role: "Hunter", shape: "viper",
    color: "#ff765e", secondary: "#ffd0c7", rarity: "rare",
    hull: 2, shield: 0, price: 1450,
    trait: "+17% speed · +11% fire rate",
    description: "Razor-fanged flanker built to outpace darters and shred splitters at close quarters.",
    stats: { moveSpeed: 315, fireRate: 8.3 }
  },
  {
    id: "nova", name: "NOVA", role: "Artillery", shape: "nova",
    color: "#ff70c6", secondary: "#ffd4ee", rarity: "rare",
    hull: 3, shield: 0, price: 1900,
    trait: "+50% round damage · heavy cadence",
    description: "Oversized plasma core trades rapid chatter for crushing armor-cracking blasts.",
    stats: { damage: 1.5, fireRate: 5.8 }
  },
  {
    id: "drift", name: "DRIFT", role: "Skirmisher", shape: "wing",
    color: "#78a9ff", secondary: "#d4e4ff", rarity: "rare",
    hull: 2, shield: 1, price: 2350,
    trait: "+26% speed · +1 shield · light rounds",
    description: "Featherweight intercept wing that glides through sweeping beams effortlessly.",
    stats: { moveSpeed: 340, damage: 0.85 }
  },
  {
    id: "pulse", name: "PULSE", role: "Interceptor", shape: "pulse",
    color: "#fff27a", secondary: "#fffad1", rarity: "rare",
    hull: 3, shield: 0, price: 2800,
    trait: "+21% fire rate · +19% shot speed",
    description: "Overclocked capacitor feeds crisp, high-velocity volleys down tight corridors.",
    stats: { fireRate: 9.1, bulletSpeed: 760 }
  },
  {
    id: "titan", name: "TITAN", role: "Bulwark", shape: "titan",
    color: "#ffad5c", secondary: "#ffe1c4", rarity: "epic",
    hull: 5, shield: 0, price: 3250,
    trait: "5 max hull · +35% damage · heavy frame",
    description: "Dreadnought-grade plating lets you hold center grid under ferocious pressure.",
    stats: { moveSpeed: 210, damage: 1.35 }
  },
  {
    id: "specter", name: "SPECTER", role: "Duelist", shape: "viper",
    color: "#b28aff", secondary: "#e6d9ff", rarity: "epic",
    hull: 2, shield: 2, price: 3700,
    trait: "-47% dash CD · 2 shields · +9% speed",
    description: "Twin phase barriers and a lightning-fast capacitor built for daring bullet clears.",
    stats: { dashCooldown: 0.92, moveSpeed: 295 }
  },
  {
    id: "comet", name: "COMET", role: "Racer", shape: "comet",
    color: "#62ffb1", secondary: "#ccffe5", rarity: "epic",
    hull: 2, shield: 0, price: 4150,
    trait: "+31% top speed · +31% shard magnet",
    description: "Fastest airframe in the archive. Turns wide arenas into effortless loops.",
    stats: { moveSpeed: 355, magnet: 190 }
  },
  {
    id: "ranger", name: "RANGER", role: "Marksman", shape: "blade",
    color: "#75caff", secondary: "#d4eeff", rarity: "epic",
    hull: 3, shield: 0, price: 4600,
    trait: "+41% velocity · 17% crit chance",
    description: "Hyper-velocity lance tailored for Precision Run snipes and distant menders.",
    stats: { bulletSpeed: 900, critChance: 0.17 }
  },
  {
    id: "ember", name: "EMBER", role: "Striker", shape: "pulse",
    color: "#ff5f67", secondary: "#ffd0d3", rarity: "epic",
    hull: 3, shield: 0, price: 5050,
    trait: "+30% damage · +8% fire rate",
    description: "Balanced siege striker tuned for sustained pressure against multi-phase bosses.",
    stats: { damage: 1.3, fireRate: 8.1 }
  },
  {
    id: "prism", name: "PRISM", role: "Sentry", shape: "prism",
    color: "#d08bff", secondary: "#f2dcff", rarity: "apex",
    hull: 4, shield: 0, price: 5500,
    trait: "Twin beam emitter · 4 hull · +18% velocity",
    description: "Refractive crystal hull splits every discharge into parallel emerald-violet bolts.",
    stats: { multishot: 2, fireRate: 5.9, damage: 0.82, bulletSpeed: 755 }
  },
  {
    id: "aurora", name: "AURORA", role: "Collector", shape: "aurora",
    color: "#8affca", secondary: "#e0fff2", rarity: "apex",
    hull: 3, shield: 1, price: 5950,
    trait: "+93% magnet · +1.5s combo · +1 shield",
    description: "Harmonic attractor sweeps shards across half the grid while locking multipliers sky-high.",
    stats: { magnet: 280, comboWindow: 4.5 }
  },
];
// Exactly 15 playable ships
export const SHOP_SHIPS = [
  ...SHIPS.map((ship, index) => ({ ...ship, price: index === 0 ? 0 : 700 + index * 350 })),
  ...EXTRA_SHIPS,
];
// Exactly 38 distinct, color-accurate bullet styles
const BULLET_DEFS = [
  ["ion", "Ion Rounds", "#5df6ff", "#dffeff", "line", 0, "standard"],
  ["lumen", "Lumen Rounds", "#f0fbff", "#ffffff", "needle", 150, "standard"],
  ["cinder", "Cinder Rounds", "#ff7847", "#ffd2bd", "diamond", 225, "standard"],
  ["violet", "Violet Rounds", "#a87bff", "#e6d9ff", "circle", 300, "standard"],
  ["mint", "Mint Rounds", "#62ffb1", "#d4ffea", "line", 375, "standard"],
  ["solar", "Solar Rounds", "#ffbe3b", "#fff1b8", "star", 450, "standard"],
  ["glacier", "Glacier Rounds", "#7ce2ff", "#e8f9ff", "diamond", 525, "standard"],
  ["pulse", "Pulse Rounds", "#5c9dff", "#d4e6ff", "ring", 600, "standard"],
  ["plasma", "Plasma Rounds", "#ff59c7", "#ffd4f1", "circle", 675, "standard"],
  ["rose", "Rose Rounds", "#ff7ea8", "#ffdce8", "crescent", 750, "rare"],
  ["nova", "Nova Rounds", "#ff9e57", "#ffe4cc", "star", 825, "rare"],
  ["acid", "Acid Rounds", "#b8ff3d", "#ecffbd", "bolt", 900, "rare"],
  ["ghost", "Ghost Rounds", "#c9e2f2", "#ffffff", "ring", 975, "rare"],
  ["gold", "Gold Rounds", "#ffd84d", "#fff6cc", "diamond", 1050, "rare"],
  ["ruby", "Ruby Rounds", "#ff3d5a", "#ffccd4", "needle", 1125, "rare"],
  ["pearl", "Pearl Rounds", "#f2ecff", "#ffffff", "circle", 1200, "rare"],
  ["arc", "Arc Rounds", "#4ce8ff", "#d9faff", "bolt", 1275, "rare"],
  ["pixel", "Pixel Rounds", "#7dff8a", "#dcffe0", "square", 1350, "rare"],
  ["comet", "Comet Rounds", "#63d2ff", "#fff0c2", "needle", 1425, "rare"],
  ["laser", "Laser Rounds", "#ff4769", "#ffd1da", "line", 1500, "rare"],
  ["sapphire", "Sapphire Rounds", "#3d7eff", "#c9dcff", "diamond", 1600, "epic"],
  ["amber", "Amber Rounds", "#ffaa2b", "#ffe7bd", "square", 1700, "epic"],
  ["opal", "Opal Rounds", "#b6f7f0", "#ffd9f2", "ring", 1800, "epic"],
  ["frost", "Frost Rounds", "#99ebff", "#ffffff", "star", 1900, "epic"],
  ["coral", "Coral Rounds", "#ff756b", "#ffdbd9", "crescent", 2000, "epic"],
  ["jade", "Jade Rounds", "#2ee699", "#c2ffe6", "diamond", 2100, "epic"],
  ["magenta", "Magenta Rounds", "#ff3be2", "#ffccf8", "bolt", 2200, "epic"],
  ["static", "Static Rounds", "#e8ff66", "#faffd1", "bolt", 2300, "epic"],
  ["prism", "Prism Rounds", "#7cf7ff", "#ff8ce8", "star", 2400, "epic", true],
  ["ember", "Ember Rounds", "#ff5926", "#ffd0b8", "crescent", 2500, "epic"],
  ["starlight", "Starlight Rounds", "#dbe8ff", "#fff5b8", "star", 2625, "apex", true],
  ["venom", "Venom Rounds", "#78ff2e", "#d6ffbd", "needle", 2750, "apex"],
  ["meteor", "Meteor Rounds", "#ff6d38", "#ffe680", "circle", 2875, "apex"],
  ["quartz", "Quartz Rounds", "#f7c2ff", "#ffffff", "square", 3000, "apex"],
  ["neon", "Neon Rounds", "#00ffd5", "#ccfff7", "ring", 3125, "apex"],
  ["void", "Void Rounds", "#9c5cff", "#ff66d9", "crescent", 3250, "apex"],
  ["radiant", "Radiant Rounds", "#fff08a", "#ffffff", "star", 3400, "apex"],
  ["singularity", "Singularity Rounds", "#c77dff", "#5df6ff", "ring", 3600, "apex", true],
];
export const BULLET_STYLES = BULLET_DEFS.map(([id, name, color, secondary, shape, price, rarity, prismatic = false]) => ({
  id, name, color, secondary, shape, price, rarity, prismatic,
}));
// Exactly 27 distinct, color-accurate trail styles
const TRAIL_DEFS = [
  ["ion-wake", "Ion Wake", "#5df6ff", "#c7fdff", "line", 0, "standard"],
  ["afterglow", "Afterglow", "#dff8ff", "#8cd9f5", "dash", 160, "standard"],
  ["pink-shift", "Pink Shift", "#ff6ec7", "#ffd1ee", "line", 250, "standard"],
  ["solar-dust", "Solar Dust", "#ffbe3b", "#fff0b3", "spark", 340, "standard"],
  ["ghostline", "Ghostline", "#b8d6eb", "#ffffff", "dash", 430, "standard"],
  ["aurora", "Aurora", "#52ffd8", "#b28aff", "wave", 540, "rare", true],
  ["flare", "Flare", "#ff6e3d", "#ffe08a", "orb", 640, "rare"],
  ["frost", "Frost", "#94ecff", "#ffffff", "spark", 740, "rare"],
  ["comet-tail", "Comet Tail", "#66c7ff", "#ffeeb8", "double", 850, "rare"],
  ["purple-haze", "Purple Haze", "#a86bff", "#e8d6ff", "orb", 960, "rare"],
  ["emberfall", "Emberfall", "#ff5233", "#ffbb66", "spark", 1070, "rare"],
  ["mint-spark", "Mint Spark", "#5effb0", "#d4ffea", "spark", 1180, "rare"],
  ["rainbow", "Rainbow", "#ff66c4", "#5df6ff", "wave", 1320, "epic", true],
  ["binary", "Binary", "#4dff7c", "#c9ffd6", "dash", 1450, "epic"],
  ["gold-rush", "Gold Rush", "#ffd84d", "#fff5c2", "double", 1580, "epic"],
  ["stardust", "Stardust", "#dce8ff", "#fff2a6", "spark", 1710, "epic"],
  ["neon-drip", "Neon Drip", "#00ffd5", "#78a9ff", "orb", 1840, "epic"],
  ["plasma", "Plasma", "#ff4fd8", "#8f6bff", "wave", 1970, "epic"],
  ["vapor", "Vapor", "#8cf5ff", "#ff8ad8", "ring", 2100, "epic"],
  ["electric", "Electric", "#70e8ff", "#f2ff7a", "double", 2240, "epic"],
  ["rose", "Rose", "#ff6b9d", "#ffd6e5", "ring", 2380, "epic"],
  ["meteor", "Meteor", "#ff7738", "#fff099", "double", 2520, "apex"],
  ["void", "Void", "#8f4dff", "#ff5cc8", "ring", 2680, "apex"],
  ["prism", "Prism", "#5df6ff", "#ffcc66", "double", 2850, "apex", true],
  ["crystal", "Crystal", "#c7f9ff", "#e8c7ff", "ring", 3020, "apex"],
  ["inferno", "Inferno", "#ff3b2e", "#ffd24d", "wave", 3200, "apex"],
  ["hyperdrive", "Hyperdrive", "#6efaff", "#ff66e0", "ring", 3450, "apex", true],
];
export const TRAIL_STYLES = TRAIL_DEFS.map(([id, name, color, secondary, kind, price, rarity, prismatic = false]) => ({
  id, name, color, secondary, kind, price, rarity, prismatic,
}));
export const SHOP_CATALOG = { ships: SHOP_SHIPS, bullets: BULLET_STYLES, trails: TRAIL_STYLES };
export const SHOP_KEYS = ["ships", "bullets", "trails"];
export function prismaticColor(clock, offset = 0) {
  const hue = Math.round((clock * 140 + offset * 45) % 360);
  return `hsl(${hue}, 96%, 68%)`;
}
function normalize(data) {
  const value = data && typeof data === "object" ? data : {};
  const owned = {};
  const equipped = {};
  for (const category of SHOP_KEYS) {
    const ids = new Set(SHOP_CATALOG[category].map((item) => item.id));
    const free = SHOP_CATALOG[category][0].id;
    owned[category] = [...new Set([free, ...(Array.isArray(value.owned?.[category]) ? value.owned[category] : [])])].filter((id) => ids.has(id));
    const requested = value.equipped?.[category];
    equipped[category] = owned[category].includes(requested) ? requested : free;
  }
  const rawPoints = Number(value.points);
  return { points: Number.isFinite(rawPoints) ? Math.max(0, Math.floor(rawPoints)) : 0, owned, equipped };
}
// Hangar unlocks persist inside the shared VectorStrike-data document.
export function loadShop() {
  return normalize(loadDataDoc().shop);
}
export function saveShop(state) {
  return saveDataDoc({ shop: normalize(state) });
}
export function awardPoints(state, score) {
  const earned = Math.max(0, Math.floor((Number(score) || 0) / 20));
  state.points += earned;
  saveShop(state);
  return earned;
}
export function buyOrEquip(state, category, id) {
  const item = SHOP_CATALOG[category]?.find((candidate) => candidate.id === id);
  if (!item) return { ok: false, purchased: false, alreadyEquipped: false, message: "Item not found." };
  if (state.equipped[category] === id && state.owned[category].includes(id)) {
    return { ok: true, purchased: false, alreadyEquipped: true, message: `${item.name} is already equipped.` };
  }
  let purchased = false;
  if (!state.owned[category].includes(id)) {
    if (state.points < item.price) {
      return { ok: false, purchased: false, alreadyEquipped: false, message: `Need ${(item.price - state.points).toLocaleString()} more pts for ${item.name}.` };
    }
    state.points -= item.price;
    state.owned[category].push(id);
    purchased = true;
  }
  state.equipped[category] = id;
  saveShop(state);
  return { ok: true, purchased, alreadyEquipped: false, message: purchased ? `Unlocked & equipped ${item.name}!` : `${item.name} equipped.` };
}
export function randomOwnedLoadout(state) {
  for (const category of SHOP_KEYS) {
    const owned = state.owned[category];
    if (owned.length > 1) {
      const choices = owned.filter((id) => id !== state.equipped[category]);
      state.equipped[category] = choices[Math.floor(Math.random() * choices.length)];
    }
  }
  saveShop(state);
}
export function countAffordable(state, category = "all") {
  const keys = SHOP_KEYS.includes(category) ? [category] : SHOP_KEYS;
  let count = 0;
  for (const key of keys) {
    for (const item of SHOP_CATALOG[key]) {
      if (!state.owned[key].includes(item.id) && state.points >= item.price) count += 1;
    }
  }
  return count;
}
export function equippedItem(state, category) {
  return SHOP_CATALOG[category].find((item) => item.id === state.equipped[category]) || SHOP_CATALOG[category][0];
}
