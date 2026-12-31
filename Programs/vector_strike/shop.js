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
    id: "drift", name: "DRIFT", role: "Skirmisher", shape: "drift",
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
    id: "specter", name: "SPECTER", role: "Duelist", shape: "specter",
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
    id: "ranger", name: "RANGER", role: "Marksman", shape: "ranger",
    color: "#75caff", secondary: "#d4eeff", rarity: "epic",
    hull: 3, shield: 0, price: 4600,
    trait: "+41% velocity · 17% crit chance",
    description: "Hyper-velocity lance tailored for Precision Run snipes and distant menders.",
    stats: { bulletSpeed: 900, critChance: 0.17 }
  },
  {
    id: "ember", name: "EMBER", role: "Striker", shape: "ember",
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

const ADDED_HANGAR_SHIPS = [
  { id:"kestrel", name:"KESTREL", role:"Interceptor", shape:"kestrel", color:"#73e6ff", secondary:"#d5faff", rarity:"rare", hull:3, shield:0, price:6200, trait:"+10% speed · balanced burst", description:"A nimble courier-frame with swept fins for quick lane changes.", stats:{moveSpeed:292,fireRate:8.0} },
  { id:"manta", name:"MANTA", role:"Skirmisher", shape:"manta", color:"#79ffd4", secondary:"#d9fff2", rarity:"rare", hull:3, shield:1, price:6675, trait:"+1 shield · agile arc", description:"A broad manta silhouette tuned for graceful orbiting and clean escapes.", stats:{moveSpeed:305,shield:1} },
  { id:"trident", name:"TRIDENT", role:"Striker", shape:"trident", color:"#ff9f5e", secondary:"#ffe0c9", rarity:"rare", hull:3, shield:0, price:7150, trait:"+15% fire rate · tight spread", description:"Three-pronged ion fighter that rewards disciplined volley timing.", stats:{fireRate:8.6,bulletSpeed:710} },
  { id:"falcon", name:"FALCON", role:"Racer", shape:"falcon", color:"#ffe26b", secondary:"#fff8ca", rarity:"rare", hull:3, shield:0, price:7625, trait:"+14% shot speed · fast turn", description:"A pursuit craft with a razor nose and exceptional response.", stats:{moveSpeed:320,bulletSpeed:760} },
  { id:"wraith", name:"WRAITH", role:"Duelist", shape:"wraith", color:"#b994ff", secondary:"#e8dcff", rarity:"rare", hull:3, shield:1, price:8100, trait:"-20% dash cooldown · phase focus", description:"A phase duelist with a compact profile and reliable shield cycling.", stats:{dashCooldown:1.38,shield:1} },
  { id:"scythe", name:"SCYTHE", role:"Assault", shape:"scythe", color:"#ff72a8", secondary:"#ffd8e6", rarity:"epic", hull:3, shield:0, price:8575, trait:"+20% damage · heavier cadence", description:"A hooked assault hull designed to pressure priority targets.", stats:{damage:1.2,fireRate:7.2} },
  { id:"crown", name:"CROWN", role:"Sentry", shape:"crown", color:"#f4d66d", secondary:"#fff3c0", rarity:"epic", hull:3, shield:1, price:9050, trait:"+1 shield · precision volley", description:"A crowned sentinel that trades raw speed for dependable defenses.", stats:{shield:1,critChance:0.12} },
  { id:"needlewing", name:"NEEDLEWING", role:"Marksman", shape:"needlewing", color:"#7ca8ff", secondary:"#dce6ff", rarity:"epic", hull:3, shield:0, price:9525, trait:"+25% velocity · long-range", description:"A needle-thin marksman craft built for precise lines through dense fire.", stats:{bulletSpeed:840,critChance:0.14} },
  { id:"bastion", name:"BASTION", role:"Bulwark", shape:"bastion", color:"#7fe0a7", secondary:"#dcffeb", rarity:"epic", hull:5, shield:0, price:10000, trait:"5 hull · reinforced plating", description:"An armored bulwark with stable handling and a fortified nose.", stats:{hull:5,moveSpeed:230} },
  { id:"cometwing", name:"COMET WING", role:"Racer", shape:"cometWing", color:"#73f1ee", secondary:"#d6fffc", rarity:"epic", hull:3, shield:0, price:10475, trait:"+18% speed · shard draw", description:"A long-winged comet runner that sweeps shards into its wake.", stats:{moveSpeed:330,magnet:180} },
  { id:"helix", name:"HELIX", role:"Duelist", shape:"helix", color:"#d58aff", secondary:"#f0dbff", rarity:"epic", hull:3, shield:1, price:10950, trait:"+2 shields · measured fire", description:"A spiraled interceptor optimized for evasive turns and dash resets.", stats:{dashCooldown:1.25,shield:2} },
  { id:"eclipse", name:"ECLIPSE", role:"Sentry", shape:"eclipse", color:"#a7b5ff", secondary:"#e4e8ff", rarity:"apex", hull:3, shield:0, price:11425, trait:"+15% crit · stable handling", description:"A dark-glass sentry that pairs accurate shots with steady hull control.", stats:{critChance:0.15,fireRate:7.7} },
  { id:"starling", name:"STARLING", role:"Collector", shape:"starling", color:"#ff8cdb", secondary:"#ffe0f3", rarity:"apex", hull:3, shield:0, price:11900, trait:"+70% magnet · combo sustain", description:"A luminous collector with a wide shard field and controlled output.", stats:{magnet:240,comboWindow:4.0} },
  { id:"monarch", name:"MONARCH", role:"Commander", shape:"monarch", color:"#c2f26d", secondary:"#f0ffce", rarity:"apex", hull:3, shield:1, price:12375, trait:"Twin cannons · 4 hull · +1 shield", description:"A command frame with paired cannons and robust shielding.", stats:{multishot:2,hull:4,shield:1,fireRate:6.3} },
  { id:"afterburn", name:"AFTERBURN", role:"Striker", shape:"afterburn", color:"#ff7657", secondary:"#ffded3", rarity:"apex", hull:3, shield:0, price:12850, trait:"+28% damage · hot engine", description:"A hot-running striker with fast follow-up fire and punchy damage.", stats:{damage:1.28,fireRate:7.8} }
];
EXTRA_SHIPS.push(...ADDED_HANGAR_SHIPS);

// Thirty playable ships: four starter frames, eleven original unlocks, and fifteen new frames.
export const SHOP_SHIPS = [
  ...SHIPS.map((ship, index) => ({ ...ship, price: index === 0 ? 0 : 700 + index * 350 })),
  ...EXTRA_SHIPS,
];

// Original 38 distinct bullet styles, followed by 38 new additions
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

const ADDED_BULLET_DEFS = [
  ["pale-comet", "Pale Comet Rounds", "#d8f7ff", "#ffffff", "needle", 3700, "rare"],
  ["cryo-lance", "Cryo Lance Rounds", "#69cfff", "#d5f4ff", "diamond", 3795, "rare"],
  ["solar-flare", "Solar Flare Rounds", "#ff9b62", "#ffe0c6", "circle", 3890, "rare"],
  ["violet-arc", "Violet Arc Rounds", "#ae82ff", "#e6d9ff", "star", 3985, "rare"],
  ["verdant-needle", "Verdant Needle Rounds", "#69f0b2", "#d9ffec", "line", 4080, "rare"],
  ["amber-nova", "Amber Nova Rounds", "#ffd064", "#fff4c7", "ring", 4175, "rare"],
  ["arctic-star", "Arctic Star Rounds", "#83e8ff", "#effcff", "crescent", 4270, "rare"],
  ["rose-quartz", "Rose Quartz Rounds", "#ff7ab8", "#ffe3f0", "bolt", 4365, "rare"],
  ["blue-shift", "Blue Shift Rounds", "#668cff", "#dfe8ff", "square", 4460, "rare", true],
  ["ion-bloom", "Ion Bloom Rounds", "#f17fff", "#ffffff", "needle", 4555, "rare"],
  ["copperhead", "Copperhead Rounds", "#ff744f", "#d5f4ff", "diamond", 4650, "rare"],
  ["moonstone", "Moonstone Rounds", "#d8d5ff", "#ffe0c6", "circle", 4745, "rare"],
  ["cobalt-flash", "Cobalt Flash Rounds", "#4295ff", "#e6d9ff", "star", 4840, "epic"],
  ["reactor-core", "Reactor Core Rounds", "#64f7e4", "#d9ffec", "line", 4935, "epic"],
  ["saffron-edge", "Saffron Edge Rounds", "#ffdc7a", "#fff4c7", "ring", 5030, "epic"],
  ["deep-current", "Deep Current Rounds", "#2ec9d1", "#effcff", "crescent", 5125, "epic"],
  ["ultraviolet", "Ultraviolet Rounds", "#bd73ff", "#ffe3f0", "bolt", 5220, "epic"],
  ["jade-spear", "Jade Spear Rounds", "#36e69a", "#dfe8ff", "square", 5315, "epic", true],
  ["ruby-pulse", "Ruby Pulse Rounds", "#ff5974", "#ffffff", "needle", 5410, "epic"],
  ["silverline", "Silverline Rounds", "#eef7ff", "#d5f4ff", "diamond", 5505, "epic"],
  ["ghost-prism", "Ghost Prism Rounds", "#80e6ff", "#ffe0c6", "circle", 5600, "epic"],
  ["tidal-force", "Tidal Force Rounds", "#31ded0", "#e6d9ff", "star", 5695, "epic"],
  ["neon-crown", "Neon Crown Rounds", "#ff70d0", "#d9ffec", "line", 5790, "epic"],
  ["obsidian", "Obsidian Rounds", "#8f78bb", "#fff4c7", "ring", 5885, "epic"],
  ["aurora-ray", "Aurora Ray Rounds", "#6af7d2", "#effcff", "crescent", 5980, "epic"],
  ["sunstreak", "Sunstreak Rounds", "#ffac54", "#ffe3f0", "bolt", 6075, "epic"],
  ["frostbite", "Frostbite Rounds", "#a5edff", "#dfe8ff", "square", 6170, "apex", true],
  ["cherry-bomb", "Cherry Bomb Rounds", "#ff5d58", "#ffffff", "needle", 6265, "apex"],
  ["static-bloom", "Static Bloom Rounds", "#beff66", "#d5f4ff", "diamond", 6360, "apex"],
  ["quantum-pin", "Quantum Pin Rounds", "#74aeff", "#ffe0c6", "circle", 6455, "apex"],
  ["wildfire", "Wildfire Rounds", "#ff743c", "#e6d9ff", "star", 6550, "apex"],
  ["blue-nova", "Blue Nova Rounds", "#599bff", "#d9ffec", "line", 6645, "apex"],
  ["mint-circuit", "Mint Circuit Rounds", "#71efb3", "#fff4c7", "ring", 6740, "apex"],
  ["pink-comet", "Pink Comet Rounds", "#ff80c2", "#effcff", "crescent", 6835, "apex"],
  ["gold-helix", "Gold Helix Rounds", "#ffd14f", "#ffe3f0", "bolt", 6930, "apex"],
  ["nightglass", "Nightglass Rounds", "#9fa7de", "#dfe8ff", "square", 7025, "apex", true],
  ["radiant-arc", "Radiant Arc Rounds", "#fff08a", "#ffffff", "needle", 7120, "apex"],
  ["zero-point", "Zero Point Rounds", "#b68aff", "#d5f4ff", "diamond", 7215, "apex"]
];
BULLET_DEFS.push(...ADDED_BULLET_DEFS);

export const BULLET_STYLES = BULLET_DEFS.map(([id, name, color, secondary, shape, price, rarity, prismatic = false]) => ({
  id, name, color, secondary, shape, price, rarity, prismatic,
}));

// Original 27 distinct trail styles, followed by 24 new additions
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

const ADDED_TRAIL_DEFS = [
  ["blueglass-wake", "Blueglass Wake", "#79dfff", "#e6d9ff", "line", 3550, "rare"],
  ["solar-ribbon", "Solar Ribbon", "#ffc15e", "#d9ffec", "dash", 3660, "rare"],
  ["ion-serpent", "Ion Serpent", "#4fe6c1", "#fff4c7", "spark", 3770, "rare"],
  ["violet-drift", "Violet Drift", "#b489ff", "#effcff", "orb", 3880, "rare"],
  ["emerald-wake", "Emerald Wake", "#73f0aa", "#ffe3f0", "double", 3990, "rare"],
  ["copper-sparks", "Copper Sparks", "#ff8c61", "#dfe8ff", "wave", 4100, "rare"],
  ["arctic-ribbon", "Arctic Ribbon", "#bcefff", "#ffffff", "ring", 4210, "rare", true],
  ["rose-velocity", "Rose Velocity", "#ff77bc", "#d5f4ff", "line", 4320, "rare"],
  ["cobalt-stream", "Cobalt Stream", "#6994ff", "#ffe0c6", "dash", 4430, "epic"],
  ["prism-wake", "Prism Wake", "#64e9dc", "#e6d9ff", "spark", 4540, "epic"],
  ["saffron-comet", "Saffron Comet", "#ffe16b", "#d9ffec", "orb", 4650, "epic"],
  ["deepsea-trail", "Deepsea Trail", "#48c8cf", "#fff4c7", "double", 4760, "epic"],
  ["ultraviolet-wake", "Ultraviolet Wake", "#cf83ff", "#effcff", "wave", 4870, "epic"],
  ["jade-current", "Jade Current", "#47e69e", "#ffe3f0", "ring", 4980, "epic", true],
  ["ruby-afterburn", "Ruby Afterburn", "#ff687a", "#dfe8ff", "line", 5090, "epic"],
  ["silver-comet", "Silver Comet", "#f1f6ff", "#ffffff", "dash", 5200, "epic"],
  ["ghost-ribbon", "Ghost Ribbon", "#b7c9de", "#d5f4ff", "spark", 5310, "epic"],
  ["tidal-wake", "Tidal Wake", "#40ddcf", "#ffe0c6", "orb", 5420, "apex"],
  ["neon-spiral", "Neon Spiral", "#ff70d5", "#e6d9ff", "double", 5530, "apex"],
  ["obsidian-drift", "Obsidian Drift", "#9991c9", "#d9ffec", "wave", 5640, "apex"],
  ["aurora-stream", "Aurora Stream", "#7bffd7", "#fff4c7", "ring", 5750, "apex", true],
  ["sunflare-trail", "Sunflare Trail", "#ffad5b", "#effcff", "line", 5860, "apex"],
  ["frostline", "Frostline", "#bdeeff", "#ffe3f0", "dash", 5970, "apex"],
  ["wildfire-wake", "Wildfire Wake", "#ff6550", "#dfe8ff", "spark", 6080, "apex"]
];
TRAIL_DEFS.push(...ADDED_TRAIL_DEFS);

export const TRAIL_STYLES = TRAIL_DEFS.map(([id, name, color, secondary, kind, price, rarity, prismatic = false]) => ({
  id, name, color, secondary, kind, price, rarity, prismatic,
}));

const INTERFACE_PALETTES = [
  { id:"vector-cyan", name:"Vector Cyan", price:0, rarity:"standard", color:"#5df6ff", secondary:"#ff70c6", colors:{cyan:"#5df6ff",pink:"#ff70c6",green:"#62ffb1",gold:"#ffcc66",line:"rgba(93,246,255,.22)"} },
  { id:"solar-amber", name:"Solar Amber", price:650, rarity:"standard", color:"#ffbf5f", secondary:"#ff7a68", colors:{cyan:"#ffc76d",pink:"#ff7d76",green:"#a7e88c",gold:"#ffe29a",line:"rgba(255,190,95,.25)"} },
  { id:"emerald-drive", name:"Emerald Drive", price:950, rarity:"rare", color:"#55edaa", secondary:"#66d9ff", colors:{cyan:"#5be9ba",pink:"#73caff",green:"#9af18e",gold:"#f5d77c",line:"rgba(85,237,170,.24)"} },
  { id:"cobalt-night", name:"Cobalt Night", price:1350, rarity:"rare", color:"#76a4ff", secondary:"#b48dff", colors:{cyan:"#79adff",pink:"#b38dff",green:"#74e6c2",gold:"#ffd17d",line:"rgba(118,164,255,.25)"} },
  { id:"violet-matrix", name:"Violet Matrix", price:1750, rarity:"rare", color:"#ba8cff", secondary:"#ff74d2", colors:{cyan:"#b992ff",pink:"#ff7ed8",green:"#86e8c5",gold:"#ffd184",line:"rgba(186,140,255,.24)"} },
  { id:"rose-signal", name:"Rose Signal", price:2200, rarity:"rare", color:"#ff77b9", secondary:"#a7a2ff", colors:{cyan:"#ff83c2",pink:"#f28fff",green:"#82e5c3",gold:"#ffd47a",line:"rgba(255,119,185,.23)"} },
  { id:"arctic-glass", name:"Arctic Glass", price:2700, rarity:"epic", color:"#a6edff", secondary:"#8db2ff", colors:{cyan:"#a5efff",pink:"#93afff",green:"#9debd4",gold:"#f3e2a0",line:"rgba(166,237,255,.25)"} },
  { id:"crimson-alert", name:"Crimson Alert", price:3250, rarity:"epic", color:"#ff6578", secondary:"#ffad62", colors:{cyan:"#ff6f83",pink:"#ff9b74",green:"#a4de92",gold:"#ffd178",line:"rgba(255,101,120,.25)"} },
  { id:"jade-circuit", name:"Jade Circuit", price:3850, rarity:"epic", color:"#47ddc1", secondary:"#8cffce", colors:{cyan:"#55ddc8",pink:"#8bbfff",green:"#87f1b9",gold:"#f5d778",line:"rgba(71,221,193,.24)"} },
  { id:"ultraviolet", name:"Ultraviolet", price:4500, rarity:"epic", color:"#d284ff", secondary:"#7e9bff", colors:{cyan:"#ce8cff",pink:"#fb7ed5",green:"#8be5c7",gold:"#f5d27d",line:"rgba(210,132,255,.25)"} },
  { id:"golden-hour", name:"Golden Hour", price:5200, rarity:"apex", color:"#ffd36c", secondary:"#ff9d67", colors:{cyan:"#ffd36c",pink:"#ff9d77",green:"#a8e49a",gold:"#ffe49a",line:"rgba(255,211,108,.27)"} },
  { id:"mono-spectrum", name:"Mono Spectrum", price:6000, rarity:"apex", color:"#d3e5ef", secondary:"#94bdc9", colors:{cyan:"#d5e9f2",pink:"#a9bdcf",green:"#b3d2c5",gold:"#e5d8b0",line:"rgba(211,229,239,.25)"} },
];

const JOYSTICK_STYLES = [
  { id:"vector-circuit", name:"Vector Circuit", price:0, rarity:"standard", color:"#5df6ff", secondary:"#ff70c6", style:"vector", form:"octagon" },
  { id:"clean-orbit", name:"Clean Orbit", price:350, rarity:"standard", color:"#f0fbff", secondary:"#6edcff", style:"minimal", form:"double-ring" },
  { id:"tactical-grid", name:"Tactical Grid", price:550, rarity:"standard", color:"#76ffb0", secondary:"#ffbd58", style:"tactical", form:"crosshair" },
  { id:"hex-pulse", name:"Hex Pulse", price:800, rarity:"rare", color:"#70e8ff", secondary:"#c2f7ff", style:"vector", form:"hex" },
  { id:"rose-diamond", name:"Rose Diamond", price:1050, rarity:"rare", color:"#ff77bc", secondary:"#ffd6e8", style:"minimal", form:"diamond" },
  { id:"solar-radar", name:"Solar Radar", price:1300, rarity:"rare", color:"#ffd36c", secondary:"#fff0b9", style:"tactical", form:"radar" },
  { id:"violet-prism", name:"Violet Prism", price:1550, rarity:"rare", color:"#b38aff", secondary:"#e4d5ff", style:"vector", form:"prism" },
  { id:"mint-rings", name:"Mint Rings", price:1800, rarity:"rare", color:"#54e9ad", secondary:"#cbffe6", style:"minimal", form:"triple-ring" },
  { id:"crimson-cross", name:"Crimson Cross", price:2050, rarity:"rare", color:"#ff6878", secondary:"#ffd5d9", style:"tactical", form:"cross" },
  { id:"arctic-wave", name:"Arctic Wave", price:2300, rarity:"epic", color:"#9eeaff", secondary:"#d8f8ff", style:"vector", form:"wave" },
  { id:"cobalt-chevron", name:"Cobalt Chevron", price:2550, rarity:"epic", color:"#759cff", secondary:"#d9e3ff", style:"minimal", form:"chevron" },
  { id:"amber-target", name:"Amber Target", price:2800, rarity:"epic", color:"#ffae5d", secondary:"#ffe3c2", style:"tactical", form:"target" },
  { id:"orchid-spiral", name:"Orchid Spiral", price:3050, rarity:"epic", color:"#d386ff", secondary:"#f4ddff", style:"vector", form:"spiral" },
  { id:"jade-square", name:"Jade Square", price:3300, rarity:"epic", color:"#51d9bd", secondary:"#d0fff4", style:"minimal", form:"square" },
  { id:"gold-sunburst", name:"Gold Sunburst", price:3550, rarity:"epic", color:"#f6d86a", secondary:"#fff5c7", style:"tactical", form:"sunburst" },
  { id:"ice-circuit", name:"Ice Circuit", price:3800, rarity:"apex", color:"#a5dcff", secondary:"#e5f6ff", style:"vector", form:"circuit" },
  { id:"neon-bio", name:"Neon Bio", price:4100, rarity:"apex", color:"#9cff83", secondary:"#edffd8", style:"minimal", form:"bio" },
  { id:"void-lattice", name:"Void Lattice", price:4500, rarity:"apex", color:"#cc88ff", secondary:"#ff8bd9", style:"tactical", form:"lattice" },
];

export const SHOP_CATALOG = { ships: SHOP_SHIPS, bullets: BULLET_STYLES, trails: TRAIL_STYLES, interfaces: INTERFACE_PALETTES, joysticks: JOYSTICK_STYLES };
export const SHOP_KEYS = ["ships", "bullets", "trails", "interfaces", "joysticks"];
export const INTERFACE_PALETTES_LIST = INTERFACE_PALETTES;
export const JOYSTICK_STYLES_LIST = JOYSTICK_STYLES;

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
