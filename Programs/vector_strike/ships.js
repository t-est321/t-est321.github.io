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
