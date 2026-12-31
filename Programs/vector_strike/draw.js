// Vector Strike drawing bridge — powered by Drawing.js v2.0.0.
// The global DRAW singleton is loaded by index.html from the upstream Drawing.js website.
// Keeping this bridge free of a side-effect import ensures the game uses that shared singleton.

const HALF_PI = Math.PI / 2;
const RGB_CACHE = new Map();

function D() {
  return typeof window !== "undefined" ? window.DRAW || null : null;
}

export function hexToRgb(hex) {
  let cached = RGB_CACHE.get(hex);
  if (cached) return cached;
  const clean = String(hex || "#5df6ff").replace("#", "");
  const full = clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) {
    cached = "rgb(93,246,255)";
  } else {
    cached = `rgb(${(num >> 16) & 255},${(num >> 8) & 255},${num & 255})`;
  }
  RGB_CACHE.set(hex, cached);
  return cached;
}

// Bind an existing canvas + 2D context to the global DRAW singleton without appending a new element.
export function bindDraw(canvas, ctx) {
  const d = D();
  if (!d) return null;
  d._el = canvas;
  d._ctx = ctx;
  return d;
}

// Dual-pass neon regular polygon aligned so vertex 0 faces `rotation` (radians, +X = 0).
export function neonPoly(x, y, r, sides, color, rotation = 0, weight = 1.6, fillAlpha = 0.12, glow = true) {
  const radius = Math.max(0.5, r);
  const d = D();
  if (!d || !d._ctx) return;
  const rot = rotation + HALF_PI;
  if (glow) {
    d.poly(x, y, radius, sides, { fill: "transparent", stroke: color, weight: weight + 4.8, alpha: 0.18, join: "round" }, rot);
  }
  if (fillAlpha > 0) {
    d.poly(x, y, radius, sides, { fill: color, stroke: "transparent", alpha: fillAlpha }, rot);
  }
  d.poly(x, y, radius, sides, { fill: "transparent", stroke: color, weight, alpha: 0.96, join: "round" }, rot);
}

// Single-pass lightweight wireframe polygon using DRAW.poly.
export function wirePoly(x, y, r, sides, color, rotation = 0, weight = 1, alpha = 0.6, dash = null) {
  const radius = Math.max(0.5, r);
  const d = D();
  if (!d || !d._ctx) return;
  const style = { fill: "transparent", stroke: color, weight, alpha, join: "round" };
  if (dash) style.dash = dash;
  d.poly(x, y, radius, sides, style, rotation + HALF_PI);
}

// Dual-pass or crisp neon star using DRAW.star.
export function neonStar(x, y, r1, r2, points, color, rotation = 0, weight = 1.4, fillAlpha = 0.14, alpha = 0.92, glow = false) {
  const outer = Math.max(0.5, r1);
  const inner = Math.max(0.25, r2);
  const d = D();
  if (!d || !d._ctx) return;
  const rot = rotation + HALF_PI;
  if (glow) {
    d.star(x, y, outer, inner, points, { fill: "transparent", stroke: color, weight: weight + 4, alpha: 0.16, join: "round" }, rot);
  }
  if (fillAlpha > 0) {
    d.star(x, y, outer, inner, points, { fill: color, stroke: "transparent", alpha: fillAlpha }, rot);
  }
  if (weight > 0) {
    d.star(x, y, outer, inner, points, { fill: "transparent", stroke: color, weight, alpha, join: "round" }, rot);
  }
}

// Closed custom point-array neon shape using DRAW.polygon.
export function neonPolygon(pts, glowColor, coreColor, weight = 1.8, fillAlpha = 0.18, baseAlpha = 1) {
  const d = D();
  if (!d || !d._ctx) return;
  d.polygon(pts, { fill: "transparent", stroke: glowColor, weight: weight + 4.8, alpha: 0.2 * baseAlpha, join: "round" });
  if (fillAlpha > 0) {
    d.polygon(pts, { fill: glowColor, stroke: "transparent", alpha: fillAlpha * baseAlpha });
  }
  d.polygon(pts, { fill: "transparent", stroke: coreColor, weight, alpha: baseAlpha, join: "round" });
}

// Wireframe polygon from raw points via DRAW.polygon.
export function wirePolygon(pts, color, weight = 1.2, alpha = 0.6) {
  const d = D();
  if (!d || !d._ctx) return;
  d.polygon(pts, { fill: "transparent", stroke: color, weight, alpha, join: "round" });
}

// Filled annular arc band via DRAW.ring.
export function neonRing(x, y, r1, r2, a1, a2, color, alpha = 0.45) {
  const inner = Math.max(0, r1);
  const outer = Math.max(inner + 0.5, r2);
  const d = D();
  if (!d || !d._ctx) return;
  d.ring(x, y, inner, outer, a1, a2, { fill: color, stroke: "transparent", alpha });
}

// Radial ambient glow halo via DRAW.halo (always normalized to rgb(...) so addColorStop never throws).
export function glowHalo(x, y, r, color, alpha = 0.22) {
  const radius = Math.max(2, r);
  const d = D();
  if (!d || !d._ctx) return;
  const str = String(color || "#5df6ff");
  let rgb;
  if (str.startsWith("rgb(")) {
    rgb = str;
  } else if (str.startsWith("rgba(")) {
    const parts = str.slice(5, -1).split(",").slice(0, 3).map((v) => v.trim());
    rgb = parts.length === 3 ? `rgb(${parts.join(",")})` : "rgb(93,246,255)";
  } else if (str.startsWith("hsl")) {
    rgb = "rgb(140,220,255)";
  } else {
    rgb = hexToRgb(str);
  }
  d.halo(x, y, radius, rgb, alpha);
}

// Jagged electric arc via DRAW.lightning (keep roughness 2-3 in combat for smooth 60fps).
export function neonBolt(x1, y1, x2, y2, color, roughness = 3, weight = 1.6, alpha = 0.9) {
  const d = D();
  if (!d || !d._ctx) return;
  const steps = Math.max(1, Math.min(4, roughness));
  d.lightning(x1, y1, x2, y2, steps, { stroke: color, weight: Math.max(0.5, weight * alpha), shadow: 0.01, shadowColor: color });
}

// Crisp dashed vector line via DRAW.dashedLine.
export function dashLine(x1, y1, x2, y2, dash, color, alpha = 0.35, weight = 1.2) {
  const d = D();
  if (!d || !d._ctx) return;
  d.dashedLine(x1, y1, x2, y2, dash, { stroke: color, alpha, weight });
}

// Arena corner brackets using DRAW.lines.
export function cornerBrackets(width, height, pad, size, color, alpha = 0.55, weight = 2) {
  const d = D();
  if (!d || !d._ctx) return;
  const s = { fill: "transparent", stroke: color, weight, alpha, cap: "square", join: "miter" };
  d.lines([[pad, pad + size], [pad, pad], [pad + size, pad]], s);
  d.lines([[width - pad - size, pad], [width - pad, pad], [width - pad, pad + size]], s);
  d.lines([[pad, height - pad - size], [pad, height - pad], [pad + size, height - pad]], s);
  d.lines([[width - pad - size, height - pad], [width - pad, height - pad], [width - pad, height - pad - size]], s);
}

// Simple filled circle via DRAW.circle.
export function dot(x, y, r, color, alpha = 0.9) {
  const d = D();
  if (!d || !d._ctx) return;
  d.circle(x, y, Math.max(0.4, r), { fill: color, stroke: "transparent", alpha });
}

export function drawStatus() {
  const d = D();
  if (!d) return "native 2D fallback";
  return d._ctx ? "Drawing.js v2.0.0 · active" : "Drawing.js v2.0.0 · ready";
}

export function getDRAW() { return D(); }
