const TAU = Math.PI * 2;
const DEFAULT_FIRE = 7.5;
const DEFAULT_SPEED = 270;
const DEFAULT_DASH = 1.75;

const SHIP_POLYS = {
  dart: [[18, 0], [-11, -11], [-6, 0], [-11, 11]],
  blade: [[22, 0], [-5, -6.5], [-13, 0], [-5, 6.5]],
  wing: [[17, 0], [-4, -13.5], [-11.5, -5.5], [-6.5, 0], [-11.5, 5.5], [-4, 13.5]],
  hex: Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * TAU) * 12.8, Math.sin((i / 6) * TAU) * 12.8]),
  viper: [[21, 0], [3, -6], [-10, -12], [-6, -3], [-13, 0], [-6, 3], [-10, 12], [3, 6]],
  nova: [[16, 0], [7, -6], [10, -12], [-4, -9], [-12, -11], [-9, 0], [-12, 11], [-4, 9], [10, 12], [7, 6]],
  pulse: [[20, 0], [5, -9], [-1, -4], [-11, -8], [-8, 0], [-11, 8], [-1, 4], [5, 9]],
  titan: [[16, -5], [19, 0], [16, 5], [7, 12], [-10, 11], [-14, 5], [-11, 0], [-14, -5], [-10, -11], [7, -12]],
  comet: [[21, 0], [6, -5], [-6, -11], [-15, -3], [-10, 0], [-15, 3], [-6, 11], [6, 5]],
  prism: [[18, 0], [0, -13], [-12, -7], [-14, 0], [-12, 7], [0, 13]],
  aurora: [[19, 0], [8, -4], [0, -14], [-7, -7], [-13, -9], [-9, 0], [-13, 9], [-7, 7], [0, 14], [8, 4]],
  // Thirteen new hangar meshes: unique silhouettes, all centered for engine and SVG previews.
  kestrel: [[22, 0], [5, -5], [2, -14], [-3, -8], [-14, -12], [-10, -2], [-6, 0], [-10, 2], [-14, 12], [-3, 8], [2, 14], [5, 5]],
  manta: [[18, 0], [7, -3], [1, -12], [-5, -9], [-17, -15], [-12, -3], [-7, 0], [-12, 3], [-17, 15], [-5, 9], [1, 12], [7, 3]],
  trident: [[23, 0], [5, -4], [9, -13], [1, -8], [-8, -11], [-5, -2], [-13, 0], [-5, 2], [-8, 11], [1, 8], [9, 13], [5, 4]],
  falcon: [[22, 0], [5, -5], [-2, -13], [-1, -5], [-14, -10], [-8, -1], [-12, 0], [-8, 1], [-14, 10], [-1, 5], [-2, 13], [5, 5]],
  wraith: [[21, 0], [8, -5], [2, -12], [-4, -7], [-13, -12], [-10, -3], [-15, 0], [-10, 3], [-13, 12], [-4, 7], [2, 12], [8, 5]],
  scythe: [[22, 0], [5, -4], [0, -13], [-2, -5], [-12, -11], [-7, -1], [-14, 0], [-7, 1], [-12, 11], [-2, 5], [0, 13], [5, 4]],
  crown: [[18, 0], [8, -4], [7, -13], [1, -7], [-4, -13], [-7, -5], [-14, -8], [-10, 0], [-14, 8], [-7, 5], [-4, 13], [1, 7], [7, 13], [8, 4]],
  needlewing: [[24, 0], [0, -3], [-8, -13], [-5, -3], [-16, -8], [-10, 0], [-16, 8], [-5, 3], [-8, 13], [0, 3]],
  bastion: [[15, -7], [20, -4], [20, 4], [15, 7], [8, 13], [-10, 13], [-16, 7], [-12, 0], [-16, -7], [-10, -13], [8, -13]],
  cometWing: [[22, 0], [8, -4], [1, -13], [-3, -5], [-13, -10], [-9, -2], [-15, 0], [-9, 2], [-13, 10], [-3, 5], [1, 13], [8, 4]],
  helix: [[20, 0], [8, -6], [2, -12], [-4, -8], [-12, -12], [-8, -4], [-14, 0], [-8, 4], [-12, 12], [-4, 8], [2, 12], [8, 6]],
  eclipse: [[21, 0], [8, -4], [2, -13], [-2, -7], [-12, -10], [-8, -2], [-15, 0], [-8, 2], [-12, 10], [-2, 7], [2, 13], [8, 4]],
  starling: [[21, 0], [6, -4], [4, -13], [0, -6], [-8, -12], [-7, -4], [-15, -5], [-10, 0], [-15, 5], [-7, 4], [-8, 12], [0, 6], [4, 13], [6, 4]],
  // Replacement silhouettes remove six repeated Hangar hull outlines while preserving each ship's stats.
  ranger: [[24, 0], [5, -3], [1, -13], [-3, -7], [-17, -11], [-10, -2], [-14, 0], [-10, 2], [-17, 11], [-3, 7], [1, 13], [5, 3]],
  drift: [[20, 0], [8, -2], [2, -7], [-2, -15], [-8, -11], [-7, -4], [-13, -7], [-10, 0], [-13, 7], [-7, 4], [-8, 11], [-2, 15], [2, 7], [8, 2]],
  specter: [[22, 0], [8, -4], [2, -10], [-4, -6], [-9, -13], [-8, -5], [-15, -8], [-11, 0], [-15, 8], [-8, 5], [-9, 13], [-4, 6], [2, 10], [8, 4]],
  ember: [[23, 0], [10, -3], [6, -11], [2, -7], [-4, -14], [-5, -6], [-14, -11], [-10, -2], [-16, 0], [-10, 2], [-14, 11], [-5, 6], [-4, 14], [2, 7], [6, 11], [10, 3]],
  monarch: [[21, 0], [8, -3], [5, -12], [1, -7], [-3, -14], [-7, -6], [-14, -9], [-11, 0], [-14, 9], [-7, 6], [-3, 14], [1, 7], [5, 12], [8, 3]],
  afterburn: [[24, 0], [7, -4], [4, -12], [0, -5], [-4, -10], [-2, -3], [-14, -8], [-9, 0], [-14, 8], [-2, 3], [-4, 10], [0, 5], [4, 12], [7, 4]],
};

const SHIPS = [
  {
    id: "vector",
    name: "VECTOR",
    role: "Interceptor",
    shape: "dart",
    color: "#5df6ff",
    secondary: "#a7fbff",
    rarity: "standard",
    hull: 3,
    shield: 0,
    trait: "Balanced frame · adaptable in every sector",
    description: "Standard-issue arena interceptor. Crisp handling, steady output, zero bad habits.",
    stats: {}
  },
  {
    id: "lance",
    name: "LANCE",
    role: "Striker",
    shape: "blade",
    color: "#ffcc66",
    secondary: "#fff0b8",
    rarity: "standard",
    hull: 2,
    shield: 0,
    trait: "+35% fire rate · +25% damage · light hull",
    description: "A railgun bolted onto an ion spine. Deletes priority threats before they telegraph twice.",
    stats: { fireRate: DEFAULT_FIRE * 1.35, damage: 1.25, moveSpeed: DEFAULT_SPEED * 0.92 }
  },
  {
    id: "phantom",
    name: "PHANTOM",
    role: "Duelist",
    shape: "wing",
    color: "#c58aff",
    secondary: "#ead6ff",
    rarity: "rare",
    hull: 2,
    shield: 1,
    trait: "+22% speed · -40% dash CD · +1 shield",
    description: "Built to live inside Phase Dash. Slices cleanly across dense radial rings.",
    stats: { moveSpeed: DEFAULT_SPEED * 1.22, dashCooldown: DEFAULT_DASH * 0.6, damage: 0.85, magnet: 145 * 1.2 }
  },
  {
    id: "aegis",
    name: "AEGIS",
    role: "Bulwark",
    shape: "hex",
    color: "#62ffb1",
    secondary: "#c8ffe3",
    rarity: "rare",
    hull: 4,
    shield: 0,
    trait: "Twin cannons · 4 hull · +30% magnet",
    description: "Armored hexagonal cruiser with wide dual coverage and generous shard pull.",
    stats: { multishot: 2, fireRate: DEFAULT_FIRE * 0.7, damage: 0.75, moveSpeed: DEFAULT_SPEED * 0.85, magnet: 145 * 1.3 }
  }
];

const SHIP_MAP = Object.fromEntries(SHIPS.map((ship) => [ship.id, ship]));

function shipStatMetrics(ship) {
  const fireRate = ship.stats?.fireRate ?? DEFAULT_FIRE;
  const damage = ship.stats?.damage ?? 1;
  const multishot = ship.stats?.multishot ?? 1;
  const crit = ship.stats?.critChance ?? 0.05;
  const dps = fireRate * damage * multishot * (1 + crit);
  const speed = ship.stats?.moveSpeed ?? DEFAULT_SPEED;
  const dashCd = ship.stats?.dashCooldown ?? DEFAULT_DASH;
  return {
    hull: ship.hull / 5,
    shield: (ship.shield || 0) / 2,
    fire: Math.min(1, dps / 14),
    speed: Math.min(1, speed / 365),
    dash: Math.min(1, (DEFAULT_DASH / dashCd) / 2.0),
    raw: {
      hull: ship.hull,
      shield: ship.shield || 0,
      dps: Math.round(dps * 10) / 10,
      speed: Math.round(speed),
      dashCd: Math.round(dashCd * 100) / 100,
    }
  };
}

function shipStatBars(ship) {
  const m = shipStatMetrics(ship);
  return [
    { label: "HULL", value: m.hull, text: String(m.raw.hull) + (m.raw.shield ? `+${m.raw.shield}` : "") },
    { label: "FIRE", value: m.fire, text: `${m.raw.dps}` },
    { label: "SPD", value: m.speed, text: `${m.raw.speed}` },
    { label: "DASH", value: m.dash, text: `${m.raw.dashCd}s` }
  ];
}

function shipPolygonPoints(shape, scale = 1) {
  const poly = SHIP_POLYS[shape] || SHIP_POLYS.dart;
  // Normalize engine polygon space (centered at 0,0, ~[-15..22] x [-14..14]) into [0..22] x [0..20]
  return poly
    .map(([x, y]) => {
      const nx = (x * 0.54 + 10.2) * scale;
      const ny = (y * 0.54 + 10) * scale;
      return `${nx.toFixed(1)},${ny.toFixed(1)}`;
    })
    .join(" ");
}

export {
  DEFAULT_DASH,
  DEFAULT_FIRE,
  DEFAULT_SPEED,
  SHIPS,
  SHIP_MAP,
  SHIP_POLYS,
  shipPolygonPoints,
  shipStatBars,
  shipStatMetrics
};
