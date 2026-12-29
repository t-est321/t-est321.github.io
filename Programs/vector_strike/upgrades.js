const DEFAULT_STATS = {
  fireRate: 7.5,
  damage: 1,
  bulletSpeed: 640,
  multishot: 1,
  pierce: 0,
  bounces: 0,
  moveSpeed: 270,
  dashCooldown: 1.75,
  magnet: 145,
  critChance: 0.05,
  blast: 0,
  comboWindow: 3,
  shieldPerWave: 0
};
const UPGRADES = [
  {
    id: "rapid",
    name: "Rapid Cycler",
    description: "+20% fire rate. Keep the vector stream saturated.",
    level: 0,
    max: 5,
    color: "#5df6ff",
    apply: (s) => {
      s.fireRate *= 1.2;
    }
  },
  {
    id: "heavy",
    name: "Heavy Rounds",
    description: "+35% projectile damage. Fewer hits, bigger bursts.",
    level: 0,
    max: 4,
    color: "#ffcc66",
    apply: (s) => {
      s.damage *= 1.35;
    }
  },
  {
    id: "split",
    name: "Split Vector",
    description: "+1 projectile per shot with a controlled spread.",
    level: 0,
    max: 3,
    color: "#ff70c6",
    apply: (s) => {
      s.multishot += 1;
    }
  },
  {
    id: "pierce",
    name: "Piercing Logic",
    description: "Shots pass through +1 additional target.",
    level: 0,
    max: 3,
    color: "#a892ff",
    apply: (s) => {
      s.pierce += 1;
    }
  },
  {
    id: "rail",
    name: "Rail Velocity",
    description: "+22% shot velocity and +12% damage.",
    level: 0,
    max: 4,
    color: "#78a9ff",
    apply: (s) => {
      s.bulletSpeed *= 1.22;
      s.damage *= 1.12;
    }
  },
  {
    id: "rebound",
    name: "Rebound Code",
    description: "Projectiles ricochet from arena walls +1 time.",
    level: 0,
    max: 2,
    color: "#62ffb1",
    apply: (s) => {
      s.bounces += 1;
    }
  },
  {
    id: "nova",
    name: "Nova Payload",
    description: "Hits gain a damaging 42px splash explosion.",
    level: 0,
    max: 3,
    color: "#ff895e",
    apply: (s) => {
      s.blast += 42;
    }
  },
  {
    id: "critical",
    name: "Critical Mass",
    description: "+12% critical chance. Critical hits deal double damage.",
    level: 0,
    max: 4,
    color: "#fff27a",
    apply: (s) => {
      s.critChance += 0.12;
    }
  },
  {
    id: "thrusters",
    name: "Ion Thrusters",
    description: "+14% movement speed for sharper evasive lines.",
    level: 0,
    max: 4,
    color: "#5df6ff",
    apply: (s) => {
      s.moveSpeed *= 1.14;
    }
  },
  {
    id: "phase",
    name: "Phase Drive",
    description: "-20% dash recharge. Dashing breaks bullets and rams foes.",
    level: 0,
    max: 4,
    color: "#c58aff",
    apply: (s) => {
      s.dashCooldown *= 0.8;
    }
  },
  {
    id: "hull",
    name: "Aegis Cell",
    description: "+1 maximum hull and immediately repair 1 hull.",
    level: 0,
    max: 3,
    color: "#62ffb1",
    apply: (_s, p) => {
      p.maxHp += 1;
      p.hp = Math.min(p.maxHp, p.hp + 1);
    }
  },
  {
    id: "aegis",
    name: "Shield Cache",
    description: "Gain 1 shield now and after every cleared sector.",
    level: 0,
    max: 3,
    color: "#75caff",
    apply: (s, p) => {
      s.shieldPerWave += 1;
      p.shield = Math.min(5, p.shield + 1);
    }
  },
  {
    id: "magnet",
    name: "Magnet Core",
    description: "+55% pickup attraction range and +1 combo second.",
    level: 0,
    max: 3,
    color: "#ff70c6",
    apply: (s) => {
      s.magnet *= 1.55;
      s.comboWindow += 1;
    }
  }
];
function rollUpgrades(levels, count = 3) {
  const eligible = UPGRADES.filter((upgrade) => (levels[upgrade.id] ?? 0) < upgrade.max);
  const pool = [...eligible];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map((upgrade) => ({
    ...upgrade,
    level: levels[upgrade.id] ?? 0
  }));
}
export {
  DEFAULT_STATS,
  UPGRADES,
  rollUpgrades
};
