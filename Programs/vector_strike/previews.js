// Live interactive canvas widgets for the Hangar Shop preview bay and Joystick test studio.
import { SHIP_POLYS } from "./ships.js";
import { prismaticColor } from "./shop.js";

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function drawHull(ctx, shape, color, secondary, clock, overdrive = false, alpha = 1) {
  const pts = SHIP_POLYS[shape] || SHIP_POLYS.dart;
  const col = overdrive ? "#ff70c6" : color;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  // Soft radial glow
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, overdrive ? 38 : 28);
  glow.addColorStop(0, col);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = (overdrive ? 0.3 : 0.2) * alpha;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, overdrive ? 38 : 28, 0, TAU);
  ctx.fill();

  // Engine flame
  const flame = 10 + Math.sin(clock * 32) * 3.5 + (overdrive ? 6 : 0);
  ctx.globalAlpha = 0.42 * alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-8, -5);
  ctx.lineTo(-10 - flame, 0);
  ctx.lineTo(-8, 5);
  ctx.stroke();
  ctx.globalAlpha = 0.85 * alpha;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-8, -2.2);
  ctx.lineTo(-8 - flame * 0.68, 0);
  ctx.lineTo(-8, 2.2);
  ctx.stroke();

  const trace = () => {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
      else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
  };
  trace();
  ctx.globalAlpha = 0.22 * alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = 6.5;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.globalAlpha = 0.2 * alpha;
  ctx.fillStyle = col;
  ctx.fill();
  ctx.globalAlpha = 0.98 * alpha;
  ctx.strokeStyle = secondary || "#ecfeff";
  ctx.lineWidth = 1.9;
  ctx.stroke();

  ctx.globalAlpha = 0.9 * alpha;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(2, 0, 1.9, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawStyledBullet(ctx, b, clock) {
  const col = b.prismatic ? prismaticColor(clock, (b.x + b.y) * 0.02) : b.color;
  const heading = Math.atan2(b.vy, b.vx);
  const spin = clock * 4.8;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.globalAlpha = 0.32;
  ctx.lineWidth = b.r * 2.9;
  ctx.beginPath();
  ctx.moveTo(b.x - b.vx * 0.032, b.y - b.vy * 0.032);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  ctx.translate(b.x, b.y);
  ctx.globalAlpha = 0.95;
  if (b.shape === "diamond" || b.shape === "square") {
    ctx.rotate(b.shape === "square" ? spin + Math.PI / 4 : heading);
    const s = b.r + 2.4;
    ctx.beginPath();
    ctx.moveTo(s, 0); ctx.lineTo(0, s * 0.78); ctx.lineTo(-s, 0); ctx.lineTo(0, -s * 0.78);
    ctx.closePath();
    ctx.fill();
  } else if (b.shape === "star") {
    ctx.rotate(spin);
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? b.r + 3.8 : b.r + 0.6;
      const a = (i * Math.PI) / 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  } else if (b.shape === "circle") {
    ctx.beginPath();
    ctx.arc(0, 0, b.r + 2, 0, TAU);
    ctx.fill();
  } else if (b.shape === "bolt") {
    ctx.rotate(heading);
    const s = b.r + 3.4;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(s, 0); ctx.lineTo(-s * 0.65, -s * 0.7); ctx.lineTo(-s * 0.65, s * 0.7);
    ctx.closePath();
    ctx.stroke();
  } else if (b.shape === "ring") {
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, b.r + 1.8, 0, TAU);
    ctx.stroke();
  } else if (b.shape === "crescent") {
    ctx.rotate(heading);
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, b.r + 2.2, -1.15, 1.15);
    ctx.stroke();
  } else if (b.shape === "needle") {
    ctx.rotate(heading);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-14, 0); ctx.lineTo(6, 0);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = b.secondary || "#ffffff";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(b.x - b.vx * 0.022, b.y - b.vy * 0.022);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

function emitTrail(particles, rings, x, y, angle, vx, vy, trail, clock, overdrive = false) {
  const kind = trail.kind || "line";
  const primary = overdrive ? "#ff70c6" : trail.prismatic ? prismaticColor(clock) : trail.color;
  const secondary = overdrive ? "#ffd4f1" : trail.prismatic ? prismaticColor(clock, 3) : (trail.secondary || trail.color);
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const bx = x - ca * 13;
  const by = y - sa * 13;
  if (kind === "ring") {
    rings.push({ x: bx, y: by, r: 2.5, maxR: 17, life: 0.48, maxLife: 0.48, color: primary, vx: vx * 0.35, vy: vy * 0.35 });
    particles.push({ x: bx, y: by, vx: vx * 0.4, vy: vy * 0.4, life: 0.25, maxLife: 0.25, size: 2.1, color: secondary, line: false });
  } else if (kind === "double") {
    particles.push({ x: bx + sa * 7, y: by - ca * 7, vx, vy, life: 0.42, maxLife: 0.42, size: 3.1, color: primary, line: true });
    particles.push({ x: bx - sa * 7, y: by + ca * 7, vx, vy, life: 0.42, maxLife: 0.42, size: 3.1, color: secondary, line: true });
  } else if (kind === "wave") {
    const sway = Math.sin(clock * 14) * 8;
    particles.push({ x: bx + sa * sway, y: by - ca * sway, vx, vy, life: 0.44, maxLife: 0.44, size: 3.1, color: primary, line: false });
    particles.push({ x: bx - sa * sway, y: by + ca * sway, vx, vy, life: 0.38, maxLife: 0.38, size: 2.4, color: secondary, line: true });
  } else {
    particles.push({
      x: bx, y: by,
      vx: vx + (Math.random() - 0.5) * 20,
      vy: vy + (Math.random() - 0.5) * 20,
      life: kind === "orb" ? 0.5 : 0.38,
      maxLife: kind === "orb" ? 0.5 : 0.38,
      size: kind === "orb" ? 4.4 : kind === "spark" ? 2.6 : 3.0,
      color: primary,
      line: kind !== "orb" && kind !== "spark",
    });
    if (kind === "spark") {
      particles.push({
        x: bx + (Math.random() - 0.5) * 10,
        y: by + (Math.random() - 0.5) * 10,
        vx: vx * 0.85 + (Math.random() - 0.5) * 55,
        vy: vy * 0.85 + (Math.random() - 0.5) * 55,
        life: 0.36, maxLife: 0.36, size: 2.1, color: secondary, line: false,
      });
    }
  }
  if (particles.length > 140) particles.splice(0, particles.length - 140);
  if (rings.length > 26) rings.splice(0, rings.length - 26);
}

function drawParticlesAndRings(ctx, particles, rings, dt) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = rings.length - 1; i >= 0; i -= 1) {
    const r = rings[i];
    r.life -= dt;
    if (r.life <= 0) { rings.splice(i, 1); continue; }
    r.x += (r.vx || 0) * dt;
    r.y += (r.vy || 0) * dt;
    r.r += (r.maxR - r.r) * (1 - Math.exp(-dt * 8));
    ctx.globalAlpha = clamp(r.life / r.maxLife, 0, 1) * 0.72;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(r.x, r.y, Math.max(0.5, r.r), 0, TAU);
    ctx.stroke();
  }
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const pt = particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    const a = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.globalAlpha = a;
    if (pt.line) {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = Math.max(0.8, pt.size * a * 0.72);
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - pt.vx * 0.065, pt.y - pt.vy * 0.065);
      ctx.stroke();
    } else {
      const sz = Math.max(0.6, pt.size * a);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, sz, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function startShopPreview(canvas, getConfig) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { stop() {}, burst() {} };
  let width = 320;
  let height = 180;
  let dpr = 1;
  let raf = 0;
  let last = performance.now();
  let clock = 0;
  let fireTimer = 0.06;
  let trailTimer = 0;
  let bgGrad = null;
  let lastSnapshotKey = "";
  const bullets = [];
  const particles = [];
  const rings = [];

  const seedSnapshot = (cfg) => {
    bullets.length = 0;
    particles.length = 0;
    rings.length = 0;
    const sx = width * 0.42;
    const sy = height * 0.5;
    const { ship, bullet, trail, overdrive } = cfg;
    for (let i = 0; i < 6; i += 1) {
      emitTrail(particles, rings, sx - i * 16, sy + Math.sin(i * 0.9) * 3, 0, -140, 0, trail, i * 0.14, overdrive);
      if (rings.length) rings[rings.length - 1].r = 3 + i * 2;
    }
    const lanes = ship.stats?.multishot || 1;
    for (let step = 1; step <= 3; step += 1) {
      for (let l = 0; l < lanes; l += 1) {
        const a = (l - (lanes - 1) / 2) * 0.12;
        bullets.push({
          x: sx + 18 + step * Math.min(46, width * 0.14),
          y: sy + Math.sin(a) * step * 44,
          vx: Math.cos(a) * 340,
          vy: Math.sin(a) * 340,
          r: 3.1,
          color: overdrive ? "#ff70c6" : bullet.color,
          secondary: bullet.secondary || "#ffffff",
          prismatic: Boolean(bullet.prismatic) && !overdrive,
          shape: bullet.shape || "line",
          life: 1,
        });
      }
    }
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(100, rect.width || 300);
    height = Math.max(84, rect.height || 170);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    bgGrad = ctx.createRadialGradient(width * 0.42, height * 0.5, 8, width * 0.5, height * 0.5, Math.max(width, height) * 0.74);
    bgGrad.addColorStop(0, "#101b33");
    bgGrad.addColorStop(1, "#050914");
    lastSnapshotKey = "";
  };
  resize();
  // Seed immediate preview bullets + trail on frame 1 so the bay is never empty on open.
  seedSnapshot(getConfig());
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(canvas);

  const shipPos = () => ({
    x: width * 0.42,
    y: height * 0.5 + Math.sin(clock * 2.3) * Math.min(13, height * 0.11),
    angle: Math.cos(clock * 2.3) * 0.09,
  });

  const fireVolley = (extraSpread = false) => {
    const { ship, bullet, overdrive } = getConfig();
    const pos = shipPos();
    const count = extraSpread ? Math.max(3, (ship.stats?.multishot || 1) + 2) : (ship.stats?.multishot || 1);
    const speed = clamp((ship.stats?.bulletSpeed || 640) * 0.52, 260, 460);
    for (let i = 0; i < count; i += 1) {
      const a = pos.angle + (i - (count - 1) / 2) * (extraSpread ? 0.16 : 0.12);
      bullets.push({
        x: pos.x + Math.cos(a) * 20,
        y: pos.y + Math.sin(a) * 20,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: extraSpread ? 3.6 : 2.9,
        color: overdrive ? "#ff70c6" : bullet.color,
        secondary: bullet.secondary || "#ffffff",
        prismatic: Boolean(bullet.prismatic) && !overdrive,
        shape: bullet.shape || "line",
        life: 1.4,
      });
    }
    if (bullets.length > 48) bullets.splice(0, bullets.length - 48);
  };

  const burst = (color = "#ffcc66") => {
    const pos = shipPos();
    rings.push({ x: pos.x, y: pos.y, r: 6, maxR: Math.min(width, height) * 0.58, life: 0.55, maxLife: 0.55, color });
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * TAU + Math.random() * 0.25;
      const spd = 70 + Math.random() * 170;
      particles.push({ x: pos.x, y: pos.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 0.55, maxLife: 0.55, size: 2.8, color: i % 3 === 0 ? "#ffffff" : color, line: i % 2 === 0 });
    }
    fireVolley(true);
  };

  const tick = (now) => {
    const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
    last = now;
    const cfg = getConfig();
    const { ship, bullet, trail, overdrive } = cfg;
    const snapKey = `${ship.id}|${bullet.id}|${trail.id}|${overdrive}`;
    if (snapKey !== lastSnapshotKey) {
      lastSnapshotKey = snapKey;
      seedSnapshot(cfg);
    }
    if (!cfg.reducedMotion) clock += dt;
    const pos = shipPos();
    const rate = (ship.stats?.fireRate || 7.5) * (overdrive ? 1.55 : 0.65);
    fireTimer -= dt;
    if (fireTimer <= 0 && !cfg.reducedMotion) {
      fireTimer = clamp(1 / rate, 0.1, 0.45);
      fireVolley(false);
    }
    trailTimer -= dt;
    if (trailTimer <= 0 && !cfg.reducedMotion) {
      trailTimer = trail.kind === "ring" ? 0.085 : 0.032;
      emitTrail(particles, rings, pos.x, pos.y, pos.angle, -155 - (overdrive ? 60 : 0), Math.sin(clock * 5) * 14, trail, clock, overdrive);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = bgGrad || "#060b18";
    ctx.fillRect(0, 0, width, height);

    // Subtle moving grid
    const step = 28;
    const ox = -((clock * (overdrive ? 115 : 58)) % step);
    ctx.strokeStyle = "rgba(93,246,255,0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = ox; x < width; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    for (let y = 0; y < height; y += step) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
    ctx.stroke();

    // Subtle holographic reticle pedestal behind ship
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = ship.color;
    ctx.globalAlpha = 0.16;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 38, clock * 0.5, clock * 0.5 + TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    drawParticlesAndRings(ctx, particles, rings, cfg.reducedMotion ? 0 : dt);
    for (let i = bullets.length - 1; i >= 0; i -= 1) {
      const b = bullets[i];
      if (!cfg.reducedMotion) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
      }
      if (b.life <= 0 || b.x > width + 24 || b.y < -24 || b.y > height + 24) {
        bullets.splice(i, 1);
        continue;
      }
      drawStyledBullet(ctx, b, clock);
    }

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(pos.angle);
    drawHull(ctx, ship.shape, ship.color, ship.secondary, clock, overdrive, 1);
    ctx.restore();

    if (ship.shield > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "#75caff";
      ctx.lineWidth = 1.6;
      for (let i = 0; i < ship.shield; i += 1) {
        const st = clock * (i % 2 ? -1.4 : 1.4) + i;
        ctx.globalAlpha = 0.42 - i * 0.08;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 24 + i * 4, st, st + Math.PI * 1.45);
        ctx.stroke();
      }
      ctx.restore();
    }

    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return {
    burst,
    stop() {
      cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
    },
  };
}

export function startJoystickSandbox(canvas, getConfig, onTelemetry) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { stop() {}, dash() {} };
  let width = 460;
  let height = 220;
  let dpr = 1;
  let raf = 0;
  let last = performance.now();
  let clock = 0;
  let fireCooldown = 0;
  let trailTimer = 0;
  let teleTimer = 0;
  let lastTapRight = -1;
  const pointers = new Map();
  const bullets = [];
  const particles = [];
  const rings = [];
  const ghosts = [];
  const ship = { x: 230, y: 110, vx: 0, vy: 0, angle: 0, dashTime: 0, dashCd: 0, dx: 1, dy: 0 };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(220, rect.width || 440);
    height = Math.max(150, rect.height || 220);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ship.x = clamp(ship.x, 22, width - 22);
    ship.y = clamp(ship.y, 22, height - 22);
  };
  resize();
  ship.x = width * 0.5;
  ship.y = height * 0.5;
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(canvas);

  const metrics = (cfg) => {
    const s = clamp(cfg.joystickScale, 0.65, 1.45) * 0.82;
    const outerR = 38 * s;
    return { outerR, innerR: 26 * s, maxPull: 31 * s, knobR: 12 * s };
  };

  const anchorFor = (side, cfg) => {
    const { outerR } = metrics(cfg);
    const visualLeft = (side === "left") !== cfg.swapSticks;
    const mx = outerR + cfg.joystickMarginX * 0.55;
    const my = outerR + cfg.joystickMarginY * 0.48;
    return {
      x: visualLeft ? clamp(mx, outerR + 8, width * 0.36) : clamp(width - mx, width * 0.64, width - outerR - 8),
      y: clamp(height - my, outerR + 28, height - outerR - 8),
    };
  };

  const shapeMag = (raw, cfg) => {
    const dz = cfg.joystickDeadzone;
    if (raw <= dz) return 0;
    const norm = clamp((raw - dz) / Math.max(0.05, 1 - dz), 0, 1);
    const curved = cfg.joystickCurve === "smooth" ? norm * norm : cfg.joystickCurve === "snappy" ? Math.sqrt(norm) : norm;
    return clamp(curved * cfg.joystickSensitivity, 0, 1);
  };

  const triggerDash = () => {
    if (ship.dashCd > 0) return;
    const spd = Math.hypot(ship.vx, ship.vy);
    ship.dx = spd > 15 ? ship.vx / spd : Math.cos(ship.angle);
    ship.dy = spd > 15 ? ship.vy / spd : Math.sin(ship.angle);
    ship.dashTime = 0.17;
    ship.dashCd = 1.1;
    rings.push({ x: ship.x, y: ship.y, r: 4, maxR: 54, life: 0.28, maxLife: 0.28, color: "#b99aff" });
    const cfg = getConfig();
    if (cfg.haptics && navigator.vibrate) {
      try { navigator.vibrate(12); } catch { /* unsupported */ }
    }
    if (cfg.onDashSfx) cfg.onDashSfx();
  };

  const posOf = (e) => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const cfg = getConfig();
    const pt = posOf(e);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* optional */ }
    const side = (pt.x < width * 0.5) !== cfg.swapSticks ? "left" : "right";
    if (side === "right" && cfg.doubleTapDash) {
      const now = performance.now() / 1000;
      if (now - lastTapRight < 0.28) triggerDash();
      lastTapRight = now;
    }
    const base = cfg.joystickMode === "fixed" ? anchorFor(side, cfg) : pt;
    pointers.set(e.pointerId, { side, startX: base.x, startY: base.y, x: pt.x, y: pt.y });
  };

  const onMove = (e) => {
    const st = pointers.get(e.pointerId);
    if (!st) return;
    e.preventDefault();
    const pt = posOf(e);
    st.x = pt.x;
    st.y = pt.y;
  };

  const onUp = (e) => {
    pointers.delete(e.pointerId);
    try {
      if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    } catch { /* optional */ }
  };

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  window.addEventListener("pointerup", onUp);

  const tick = (now) => {
    const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
    last = now;
    clock += dt;
    const cfg = getConfig();
    const m = metrics(cfg);
    const pullSpan = Math.max(20, m.maxPull * 1.15);

    let mx = 0;
    let my = 0;
    let aiming = false;
    let firing = false;
    pointers.forEach((st) => {
      const dx = st.x - st.startX;
      const dy = st.y - st.startY;
      const len = Math.hypot(dx, dy);
      const raw = Math.min(1, len / pullSpan);
      const shaped = shapeMag(raw, cfg);
      if (st.side === "left" && shaped > 0 && len > 0.01) {
        mx = (dx / len) * shaped;
        my = (dy / len) * shaped;
      } else if (st.side === "right") {
        const pastDz = raw > Math.max(0.06, cfg.joystickDeadzone);
        aiming = true;
        firing = cfg.autoFireTouch ? pastDz : true;
        if (pastDz && len > 0.01) ship.angle = Math.atan2(dy, dx);
      }
    });
    if (!aiming && Math.hypot(mx, my) > 0.12) {
      ship.angle = Math.atan2(my, mx);
    }

    ship.dashCd = Math.max(0, ship.dashCd - dt);
    if (ship.dashTime > 0) {
      ship.dashTime -= dt;
      ship.vx = ship.dx * 540;
      ship.vy = ship.dy * 540;
      ghosts.push({ x: ship.x, y: ship.y, angle: ship.angle, life: 0.24 });
    } else {
      const blend = 1 - Math.exp(-dt * 14);
      ship.vx += (mx * 215 - ship.vx) * blend;
      ship.vy += (my * 215 - ship.vy) * blend;
    }
    ship.x = clamp(ship.x + ship.vx * dt, 18, width - 18);
    ship.y = clamp(ship.y + ship.vy * dt, 18, height - 18);

    trailTimer -= dt;
    if ((Math.hypot(ship.vx, ship.vy) > 22 || ship.dashTime > 0) && trailTimer <= 0) {
      trailTimer = cfg.trail.kind === "ring" ? 0.07 : 0.032;
      emitTrail(particles, rings, ship.x, ship.y, ship.angle, -ship.vx * 0.28, -ship.vy * 0.28, cfg.trail, clock, false);
    }

    fireCooldown = Math.max(0, fireCooldown - dt);
    if (firing && fireCooldown <= 0) {
      fireCooldown = 0.15;
      bullets.push({
        x: ship.x + Math.cos(ship.angle) * 16,
        y: ship.y + Math.sin(ship.angle) * 16,
        vx: Math.cos(ship.angle) * 390,
        vy: Math.sin(ship.angle) * 390,
        r: 2.7,
        color: cfg.bullet.color,
        secondary: cfg.bullet.secondary || "#ffffff",
        prismatic: Boolean(cfg.bullet.prismatic),
        shape: cfg.bullet.shape || "line",
        life: 1.2,
      });
    }

    // Draw mini sandbox arena
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#060c19";
    ctx.fillRect(0, 0, width, height);
    const step = 28;
    ctx.strokeStyle = "rgba(93,246,255,0.075)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < width; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    for (let y = 0; y < height; y += step) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
    ctx.stroke();

    // Subtle split divider indicating left/right touch half
    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = "rgba(155,205,230,0.16)";
    ctx.beginPath();
    ctx.moveTo(width * 0.5, 24);
    ctx.lineTo(width * 0.5, height - 10);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Laser aim sightline preview
    if (cfg.aimLine && aiming) {
      ctx.save();
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = cfg.ship.color;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ship.x + Math.cos(ship.angle) * 16, ship.y + Math.sin(ship.angle) * 16);
      ctx.lineTo(ship.x + Math.cos(ship.angle) * 360, ship.y + Math.sin(ship.angle) * 360);
      ctx.stroke();
      ctx.restore();
    }

    drawParticlesAndRings(ctx, particles, rings, dt);
    for (let i = ghosts.length - 1; i >= 0; i -= 1) {
      const g = ghosts[i];
      g.life -= dt;
      if (g.life <= 0) { ghosts.splice(i, 1); continue; }
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.angle);
      drawHull(ctx, cfg.ship.shape, "#b99aff", "#b99aff", clock, false, g.life * 1.4);
      ctx.restore();
    }

    for (let i = bullets.length - 1; i >= 0; i -= 1) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > width + 20 || b.y < -20 || b.y > height + 20) {
        bullets.splice(i, 1);
        continue;
      }
      drawStyledBullet(ctx, b, clock);
    }

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    drawHull(ctx, cfg.ship.shape, cfg.ship.color, cfg.ship.secondary, clock, false, 1);
    ctx.restore();

    // Draw both real interactive joysticks matching engine rendering
    const op = cfg.joystickOpacity;
    const dzR = m.outerR * cfg.joystickDeadzone;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 7.5px ui-monospace, SFMono-Regular, Menlo, monospace";
    for (const side of ["left", "right"]) {
      let active = null;
      pointers.forEach((st) => { if (st.side === side) active = st; });
      const base = active ? { x: active.startX, y: active.startY } : anchorFor(side, cfg);
      const color = side === "right" ? "#ff70c6" : (cfg.joystickSkin?.color || cfg.ship.color);
      const accent = side === "right" ? "#ffd6e8" : (cfg.joystickSkin?.secondary || color);
      const alpha = (active ? 0.85 : 0.45) * op;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = cfg.joystickStyle === "tactical" ? 2 : 1.5;
      ctx.beginPath();
      ctx.arc(base.x, base.y, m.outerR, 0, TAU);
      ctx.stroke();
      ctx.save(); ctx.strokeStyle = accent; ctx.globalAlpha = alpha * 0.65; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(base.x, base.y, m.innerR * 0.58, 0, TAU); ctx.stroke(); ctx.restore();

      if (cfg.joystickStyle === "vector") {
        ctx.globalAlpha = alpha * 0.55;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * TAU + (side === "left" ? clock * 0.35 : -clock * 0.35);
          const px = base.x + Math.cos(a) * m.innerR;
          const py = base.y + Math.sin(a) * m.innerR;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      } else if (cfg.joystickStyle === "tactical") {
        ctx.beginPath();
        for (let i = 0; i < 4; i += 1) {
          const a = (i * Math.PI) / 2;
          ctx.moveTo(base.x + Math.cos(a) * (m.outerR - 7), base.y + Math.sin(a) * (m.outerR - 7));
          ctx.lineTo(base.x + Math.cos(a) * (m.outerR + 3), base.y + Math.sin(a) * (m.outerR + 3));
        }
        ctx.stroke();
      }

      if (dzR > 2.5) {
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.globalAlpha = alpha * 0.55;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(base.x, base.y, dzR, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }

      let kx = base.x;
      let ky = base.y;
      if (active) {
        const dx = active.x - base.x;
        const dy = active.y - base.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const pull = Math.min(m.maxPull, len);
        kx += (dx / len) * pull;
        ky += (dy / len) * pull;
        if (cfg.joystickStyle === "tactical") {
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.globalAlpha = 0.5 * op;
          ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(kx, ky); ctx.stroke();
          ctx.restore();
        }
      }
      ctx.globalAlpha = (active ? 0.9 : 0.45) * op;
      if (cfg.joystickStyle === "minimal") {
        ctx.beginPath();
        ctx.arc(kx, ky, m.knobR * 0.85, 0, TAU);
        ctx.fill();
      } else if (cfg.joystickStyle === "tactical") {
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(kx, ky, m.knobR * 0.85, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(kx, ky, 2.4, 0, TAU);
        ctx.fill();
      } else {
        ctx.beginPath();
        for (let i = 0; i < 4; i += 1) {
          const a = (i / 4) * TAU + clock * 0.8;
          const px = kx + Math.cos(a) * m.knobR;
          const py = ky + Math.sin(a) * m.knobR;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
      if (cfg.showStickLabels) {
        ctx.globalAlpha = (active ? 0.8 : 0.55) * op;
        ctx.fillStyle = color;
        ctx.fillText(side === "left" ? "MOVE" : "AIM / FIRE", base.x, base.y + m.outerR + 11);
      }
    }
    ctx.restore();

    teleTimer -= dt;
    if (teleTimer <= 0 && onTelemetry) {
      teleTimer = 0.06;
      const deg = Math.round(((ship.angle * 180) / Math.PI + 360) % 360);
      onTelemetry({
        mx: mx.toFixed(2),
        my: my.toFixed(2),
        deg,
        firing,
        dashReady: ship.dashCd <= 0,
      });
    }

    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return {
    dash: triggerDash,
    stop() {
      cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      window.removeEventListener("pointerup", onUp);
    },
  };
}
