var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
import { VectorAudio } from "./audio.js";
import { EnemyAPI, BUILTIN_ENEMIES } from "./EnemyAPI.js";
import { BOSS_META, bossForEncounter, enemyKindFor, getModeConfig, isBossKind } from "./modes.js";
import { SHIP_MAP, SHIP_POLYS } from "./ships.js";
import { SHOP_SHIPS, BULLET_STYLES, TRAIL_STYLES, prismaticColor } from "./shop.js";
import { DEFAULT_STATS, rollUpgrades } from "./upgrades.js";
import {
  bindDraw, cornerBrackets, dashLine, dot, glowHalo,
  neonBolt, neonPoly, neonPolygon, neonRing, neonStar, wirePoly, wirePolygon
} from "./draw.js";
const TAU = Math.PI * 2;
function compact(list, keep) {
  let write = 0;
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    if (keep(item)) list[write++] = item;
  }
  list.length = write;
}
// Hull silhouettes shared from ./ships.js (11 unique shapes for 15 frames).
const ALL_SHIPS = Object.fromEntries(SHOP_SHIPS.map((ship) => [ship.id, ship]));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const random = (min, max) => min + Math.random() * (max - min);
function dimColor(value, factor = 0.36) {
  const match = /^#([0-9a-f]{6})$/i.exec(String(value || ""));
  if (!match) return "#303942";
  const hex = match[1];
  const channel = (offset) => Math.round(parseInt(hex.slice(offset, offset + 2), 16) * clamp(factor, 0, 1)).toString(16).padStart(2, "0");
  return `#${channel(0)}${channel(2)}${channel(4)}`;
}
const segmentDistanceSq = (ax, ay, bx, by, px, py) => {
  const dx = bx - ax;
  const dy = by - ay;
  const denominator = dx * dx + dy * dy;
  const t = denominator === 0 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / denominator, 0, 1);
  const x = ax + dx * t - px;
  const y = ay + dy * t - py;
  return x * x + y * y;
};
const ENEMY_DATA = {
  ...Object.fromEntries(BUILTIN_ENEMIES.map((enemy) => [enemy.id, enemy])),
  chaser: { hp: 1, speed: 112, r: 13, color: "#ff4f9a", score: 100 },
  darter: { hp: 2, speed: 95, r: 14, color: "#ffad5c", score: 180 },
  wasp: { hp: 2, speed: 178, r: 11, color: "#b6ff4d", score: 170 },
  shooter: { hp: 3, speed: 82, r: 16, color: "#b28aff", score: 240 },
  orbiter: { hp: 4, speed: 118, r: 15, color: "#3de6ff", score: 280 },
  splitter: { hp: 4, speed: 74, r: 19, color: "#62ffb1", score: 300 },
  mini: { hp: 1, speed: 155, r: 8, color: "#8affca", score: 60 },
  bomber: { hp: 6, speed: 66, r: 18, color: "#ff9233", score: 340 },
  mender: { hp: 5, speed: 88, r: 15, color: "#52ffd8", score: 380 },
  tank: { hp: 14, speed: 48, r: 25, color: "#ff765e", score: 650 },
  sniper: { hp: 5, speed: 62, r: 17, color: "#ff5f67", score: 420 },
  hunter: { hp: 90, speed: 105, r: 27, color: "#ff5f67", score: 3e3 },
  boss: { hp: 110, speed: 65, r: 45, color: "#ff5fc8", score: 5e3 },
  obelisk: { hp: 135, speed: 58, r: 48, color: "#ffbd45", score: 6500 },
  hydra: { hp: 145, speed: 74, r: 46, color: "#3effc8", score: 7200 },
  eclipse: { hp: 175, speed: 61, r: 49, color: "#a275ff", score: 8200 },
  chronarch: { hp: 185, speed: 82, r: 44, color: "#5edcff", score: 8800 }
};
const STREAKS = { 2: "DOUBLE KILL", 3: "TRIPLE KILL", 5: "MULTI KILL", 8: "FRENZY", 12: "UNSTOPPABLE" };
const MILESTONES = [10, 25, 50, 100, 200];
class VectorGame {
  constructor(canvas, callbacks, muted) {
    __publicField(this, "canvas");
    __publicField(this, "ctx");
    __publicField(this, "callbacks");
    __publicField(this, "audio", new VectorAudio());
    __publicField(this, "width", 800);
    __publicField(this, "height", 600);
    __publicField(this, "dpr", 1);
    __publicField(this, "animation", 0);
    __publicField(this, "lastTime", 0);
    __publicField(this, "clock", 0);
    __publicField(this, "hudTimer", 0);
    __publicField(this, "status", "menu");
    __publicField(this, "mode", "survival");
    __publicField(this, "lastMode", "survival");
    __publicField(this, "lastOptions", null);
    __publicField(this, "cfg", getModeConfig("survival"));
    __publicField(this, "ship", SHIP_MAP.vector);
    __publicField(this, "bulletStyle", BULLET_STYLES[0]);
    __publicField(this, "trailStyle", TRAIL_STYLES[0]);
    __publicField(this, "joystickScale", 1);
    __publicField(this, "joystickOpacity", 0.78);
    __publicField(this, "joystickDeadzone", 0.1);
    __publicField(this, "joystickSensitivity", 1);
    __publicField(this, "joystickCurve", "smooth");
    __publicField(this, "joystickMode", "floating");
    __publicField(this, "joystickStyle", "vector");
    __publicField(this, "joystickColor", "#5df6ff");
    __publicField(this, "joystickSecondaryColor", "#ff70c6");
    __publicField(this, "joystickForm", "octagon");
    __publicField(this, "joystickMarginX", 28);
    __publicField(this, "joystickMarginY", 32);
    __publicField(this, "swapSticks", false);
    __publicField(this, "autoFireTouch", true);
    __publicField(this, "doubleTapDash", true);
    __publicField(this, "aimLine", false);
    __publicField(this, "showStickLabels", true);
    __publicField(this, "haptics", true);
    __publicField(this, "alwaysShowSticks", false);
    __publicField(this, "mines", []);
    __publicField(this, "bossEncounter", 0);
    __publicField(this, "touchAimActive", false);
    __publicField(this, "customWaves", null);
    __publicField(this, "player", this.createPlayer());
    __publicField(this, "stats", { ...DEFAULT_STATS });
    __publicField(this, "enemies", []);
    __publicField(this, "bullets", []);
    __publicField(this, "particles", []);
    __publicField(this, "shockwaves", []);
    __publicField(this, "pickups", []);
    __publicField(this, "shards", []);
    __publicField(this, "ghosts", []);
    __publicField(this, "texts", []);
    __publicField(this, "spawnQueue", []);
    __publicField(this, "upgradeLevels", {});
    __publicField(this, "currentUpgrades", []);
    __publicField(this, "wave", 1);
    __publicField(this, "wavePhase", "intro");
    __publicField(this, "waveTimer", 0);
    __publicField(this, "spawnTimer", 0);
    __publicField(this, "waveTotal", 0);
    __publicField(this, "waveDefeated", 0);
    __publicField(this, "pendingUpgrade", false);
    __publicField(this, "score", 0);
    __publicField(this, "bestScore", 0);
    __publicField(this, "recordAnnounced", false);
    __publicField(this, "autoPause", true);
    __publicField(this, "aimAssist", false);
    __publicField(this, "showFps", false);
    __publicField(this, "highContrast", false);
    __publicField(this, "fps", 60);
    __publicField(this, "flashFx", true);
    __publicField(this, "animatedBg", true);
    __publicField(this, "backgroundStars", true);
    __publicField(this, "arenaGrid", true);
    __publicField(this, "arenaFrame", true);
    __publicField(this, "showEnemyHealthBars", false);
    __publicField(this, "showPickupLabels", true);
    __publicField(this, "showAimReticle", true);
    __publicField(this, "screenShake", true);
    __publicField(this, "damageNumbers", true);
    __publicField(this, "bgGradient", null);
    __publicField(this, "lowHpGradient", null);
    __publicField(this, "overdriveGradient", null);
    __publicField(this, "bolts", []);
    __publicField(this, "meteors", []);
    __publicField(this, "meteorTimer", 1.8);
    __publicField(this, "radarRadius", 0);
    __publicField(this, "radarAlpha", 0);
    __publicField(this, "radarCooldown", 3.5);
    __publicField(this, "nebulae", [
      { x: 0.24, y: 0.3, r: 0.42, sx: 0.14, sy: 0.11, phase: 0, color: "rgb(45,195,255)", alpha: 0.065 },
      { x: 0.78, y: 0.68, r: 0.46, sx: -0.11, sy: 0.13, phase: 2.1, color: "rgb(155,92,255)", alpha: 0.06 },
      { x: 0.56, y: 0.22, r: 0.34, sx: 0.09, sy: -0.12, phase: 4.3, color: "rgb(255,88,186)", alpha: 0.042 },
    ]);
    __publicField(this, "hitAngle", 0);
    __publicField(this, "hitDirTimer", 0);
    __publicField(this, "lowHpTimer", 0);
    __publicField(this, "lastTapRight", -1);
    __publicField(this, "panFor", (x) => Math.max(-0.8, Math.min(0.8, (x / Math.max(1, this.width) - 0.5) * 1.6)));
    __publicField(this, "kills", 0);
    __publicField(this, "shots", 0);
    __publicField(this, "hits", 0);
    __publicField(this, "shardsCollected", 0);
    __publicField(this, "combo", 0);
    __publicField(this, "maxCombo", 0);
    __publicField(this, "comboTimer", 0);
    __publicField(this, "streakCount", 0);
    __publicField(this, "streakTimer", 0);
    __publicField(this, "elapsed", 0);
    __publicField(this, "timeLeft", null);
    __publicField(this, "heartbeatTimer", 0);
    __publicField(this, "regenTimer", 0);
    __publicField(this, "dmgTextTimer", 0);
    __publicField(this, "shardTextTimer", 0);
    __publicField(this, "shardTextAccum", 0);
    __publicField(this, "nextEnemyId", 1);
    __publicField(this, "shake", 0);
    __publicField(this, "shakeScale", 1);
    __publicField(this, "flash", 0);
    __publicField(this, "borderFlash", 0);
    __publicField(this, "gridPulse", 0);
    __publicField(this, "hitStop", 0);
    __publicField(this, "banner", null);
    __publicField(this, "keys", /* @__PURE__ */ new Set());
    __publicField(this, "mouseDown", false);
    __publicField(this, "mouseAim", false);
    __publicField(this, "mouseX", 0);
    __publicField(this, "mouseY", 0);
    __publicField(this, "queuedDash", false);
    __publicField(this, "touches", /* @__PURE__ */ new Map());
    __publicField(this, "touchMode", false);
    __publicField(this, "particleLimit", 600);
    __publicField(this, "effectsEnabled", true);
    __publicField(this, "lowPower", false);
    __publicField(this, "showBanners", true);
    __publicField(this, "nebulaCount", 3);
    __publicField(this, "reducedMotionPref", false);
    __publicField(this, "stars", Array.from({ length: window.matchMedia("(pointer: coarse)").matches ? 56 : 92 }, () => ({ x: Math.random(), y: Math.random(), a: random(0.1, 0.46), s: random(0.6, 1.8), z: random(0.3, 1.25), p: random(0, TAU), tint: Math.random() > 0.8 ? "#ffd7f0" : "#9bc9e8" })));
    __publicField(this, "ambient", Array.from({ length: window.matchMedia("(pointer: coarse)").matches ? 9 : 14 }, (_, idx) => ({ x: Math.random(), y: Math.random(), r: random(10, 30), speed: random(0.04, 0.15), sides: Math.floor(random(3, 7)), star: idx % 3 === 0, spin: random(-0.45, 0.45), color: idx % 3 === 0 ? "#5df6ff" : idx % 3 === 1 ? "#b28aff" : "#ff70c6" })));
    // Fifty quiet vector motifs add depth without competing with combat readability.
    __publicField(this, "backdropDetails", Array.from({ length: 50 }, (_, i) => ({
      type: i % 10,
      x: ((i * 37 + 11) % 101) / 101,
      y: ((i * 61 + 23) % 97) / 97,
      size: 3.5 + ((i * 7) % 9),
      alpha: 0.035 + ((i * 3) % 5) * 0.009,
      phase: i * 2.399,
      speed: 0.0015 + (i % 4) * 0.0008,
      color: ["#75dfff", "#b69cff", "#ff8fcf", "#9debd1", "#ffda8a"][i % 5],
    })));
    __publicField(this, "resizeObserver");
    __publicField(this, "resize", () => {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(1, rect.width || window.innerWidth);
      this.height = Math.max(1, rect.height || window.innerHeight);
      const lowCores = typeof navigator !== "undefined" && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4;
      const maxDpr = this.lowPower ? 1 : this.touchMode ? (lowCores ? 1.35 : 1.6) : 2;
      this.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.rebuildGradients();
      this.player.x = clamp(this.player.x, 30, Math.max(30, this.width - 30));
      this.player.y = clamp(this.player.y, 30, Math.max(30, this.height - 30));
      for (const enemy of this.enemies) {
        const m = 16 + enemy.r;
        enemy.x = clamp(enemy.x, m, Math.max(m, this.width - m));
        enemy.y = clamp(enemy.y, m, Math.max(m, this.height - m));
      }
      for (const pickup of this.pickups) {
        pickup.x = clamp(pickup.x, 26, Math.max(26, this.width - 26));
        pickup.y = clamp(pickup.y, 26, Math.max(26, this.height - 26));
      }
      for (const shard of this.shards) {
        shard.x = clamp(shard.x, 20, Math.max(20, this.width - 20));
        shard.y = clamp(shard.y, 20, Math.max(20, this.height - 20));
      }
      for (const mine of this.mines) {
        mine.x = clamp(mine.x, 26, Math.max(26, this.width - 26));
        mine.y = clamp(mine.y, 26, Math.max(26, this.height - 26));
      }
    });
    __publicField(this, "loop", (timestamp) => {
      const stamp = Number.isFinite(timestamp) ? timestamp : performance.now();
      const rawDt = this.lastTime === 0 || !Number.isFinite(this.lastTime) ? 0.016 : (stamp - this.lastTime) / 1e3;
      const dt = Math.min(0.033, Math.max(0, Number.isFinite(rawDt) ? rawDt : 0));
      this.lastTime = stamp;
      // Keep animation phases precise in multi-hour sessions; gameplay timers remain run-relative.
      this.clock = (this.clock + dt) % 3600;
      if (rawDt > 0 && rawDt < 0.25 && Number.isFinite(rawDt)) this.fps += (1 / rawDt - this.fps) * 0.05;
      if (this.status === "playing") this.update(dt);
      else if (this.status === "menu") this.updateAmbient(dt);
      else if (this.status === "gameover") {
        this.updateParticles(dt);
        this.updateBackgroundFx(dt, false);
        this.updateShockwaves(dt);
        compact(this.bolts, (b) => (b.life -= dt) > 0);
        this.updateTexts(dt);
        this.shake *= Math.exp(-dt * 8);
        this.flash = Math.max(0, this.flash - dt * 2.5);
        this.borderFlash = Math.max(0, this.borderFlash - dt * 2);
      }
      this.render();
      this.animation = requestAnimationFrame(this.loop);
    });
    __publicField(this, "onKeyDown", (event) => {
      const target = event.target;
      if (target && (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable)) return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault();
      if (["Escape", "KeyP", "Pause"].includes(event.code) && !event.repeat) {
        event.preventDefault();
        this.togglePause();
        return;
      }
      if (this.status === "upgrade" && !event.repeat && ["Digit1", "Digit2", "Digit3"].includes(event.code)) {
        const index = Number(event.code.slice(-1)) - 1;
        const upgrade = this.currentUpgrades[index];
        if (upgrade) this.chooseUpgrade(upgrade.id);
        return;
      }
      if ((event.code === "ShiftLeft" || event.code === "ShiftRight") && !event.repeat) this.queuedDash = true;
      this.keys.add(event.code);
    });
    __publicField(this, "onKeyUp", (event) => {
      this.keys.delete(event.code);
    });
    __publicField(this, "onBlur", () => {
      this.keys.clear();
      this.mouseDown = false;
      this.touches.clear();
      this.queuedDash = false;
      if (this.autoPause && this.status === "playing") this.pause();
    });
    __publicField(this, "onVisibility", () => {
      if (this.autoPause && document.hidden && this.status === "playing") this.pause();
    });
    __publicField(this, "onContextMenu", (event) => event.preventDefault());
    __publicField(this, "onWindowPointerUp", (event) => {
      if (event.pointerType === "touch") this.touches.delete(event.pointerId);
      else if (event.button === 0 || event.type === "pointercancel") this.mouseDown = false;
    });
    __publicField(this, "onPointerDown", (event) => {
      if (this.status !== "playing") return;
      this.audio.resume();
      const position = this.pointerPosition(event);
      if (event.pointerType === "touch") {
        event.preventDefault();
        this.touchMode = true;
        try {
          this.canvas.setPointerCapture(event.pointerId);
        } catch {
        }
        const side = (position.x < this.width * 0.5) !== this.swapSticks ? "left" : "right";
        if (side === "right" && this.doubleTapDash) {
          const now = performance.now() / 1e3;
          if (now - this.lastTapRight < 0.28) this.queuedDash = true;
          this.lastTapRight = now;
        }
        const anchor = this.joystickMode === "fixed" ? this.stickAnchor(side) : { x: position.x, y: position.y };
        this.touches.set(event.pointerId, { side, startX: anchor.x, startY: anchor.y, x: position.x, y: position.y });
      } else if (event.button === 0) {
        try {
          this.canvas.setPointerCapture(event.pointerId);
        } catch {
        }
        this.mouseDown = true;
        this.mouseAim = true;
        this.mouseX = position.x;
        this.mouseY = position.y;
      } else if (event.button === 2) this.queuedDash = true;
    });
    __publicField(this, "onPointerMove", (event) => {
      const position = this.pointerPosition(event);
      this.mouseX = position.x;
      this.mouseY = position.y;
      if (event.pointerType === "touch") {
        const stick = this.touches.get(event.pointerId);
        if (stick) {
          stick.x = position.x;
          stick.y = position.y;
        }
      } else {
        this.mouseAim = true;
        if (this.touches.size === 0) this.touchMode = false;
      }
    });
    __publicField(this, "onPointerUp", (event) => {
      try {
        if (this.canvas.hasPointerCapture && this.canvas.hasPointerCapture(event.pointerId)) {
          this.canvas.releasePointerCapture(event.pointerId);
        }
      } catch {
      }
      if (event.pointerType === "touch") this.touches.delete(event.pointerId);
      else if (event.button === 0) this.mouseDown = false;
    });
    this.canvas = canvas;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Canvas 2D is unavailable");
    this.ctx = context;
    this.callbacks = callbacks;
    this.audio.setMuted(muted);
    this.touchMode = window.matchMedia("(pointer: coarse)").matches;
    this.reducedMotionPref = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.applyPerformanceProfile();
    bindDraw(this.canvas, this.ctx);
    this.resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(this.resize) : null;
    if (this.resizeObserver) this.resizeObserver.observe(canvas);
    this.resize();
    window.addEventListener("resize", this.resize);
    window.addEventListener("keydown", this.onKeyDown, { passive: false });
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("visibilitychange", this.onVisibility);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointercancel", this.onPointerUp);
    canvas.addEventListener("contextmenu", this.onContextMenu);
    window.addEventListener("pointerup", this.onWindowPointerUp);
    window.addEventListener("pointercancel", this.onWindowPointerUp);
    this.animation = requestAnimationFrame(this.loop);
  }
  destroy() {
    cancelAnimationFrame(this.animation);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerUp);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);
    window.removeEventListener("pointerup", this.onWindowPointerUp);
    window.removeEventListener("pointercancel", this.onWindowPointerUp);
  }
  createPlayer() {
    return {
      x: this.width / 2,
      y: this.height / 2,
      vx: 0,
      vy: 0,
      r: 12,
      angle: -Math.PI / 2,
      hp: 3,
      maxHp: 3,
      shield: 0,
      invulnerable: 0,
      fireCooldown: 0,
      dashCooldown: 0,
      dashTime: 0,
      dashX: 0,
      dashY: -1,
      dashId: 0,
      overdrive: 0,
      trailTimer: 0,
      ghostTimer: 0
    };
  }
  rebuildGradients() {
    const ctx = this.ctx;
    if (!ctx) return;
    const maxDim = Math.max(this.width, this.height);
    const minDim = Math.min(this.width, this.height);
    const bg = ctx.createRadialGradient(this.width * 0.5, this.height * 0.45, 10, this.width * 0.5, this.height * 0.45, maxDim * 0.78);
    bg.addColorStop(0, "#0c1429");
    bg.addColorStop(0.55, "#070b18");
    bg.addColorStop(1, "#03050b");
    this.bgGradient = bg;
    const low = ctx.createRadialGradient(this.width * 0.5, this.height * 0.5, minDim * 0.3, this.width * 0.5, this.height * 0.5, maxDim * 0.74);
    low.addColorStop(0, "rgba(255,40,70,0)");
    low.addColorStop(1, "rgba(255,40,70,0.28)");
    this.lowHpGradient = low;
    const ovr = ctx.createRadialGradient(this.width * 0.5, this.height * 0.5, minDim * 0.38, this.width * 0.5, this.height * 0.5, maxDim * 0.74);
    ovr.addColorStop(0, "rgba(255,112,198,0)");
    ovr.addColorStop(1, "rgba(255,112,198,0.12)");
    this.overdriveGradient = ovr;
  }
  setMuted(muted) {
    this.audio.setMuted(muted);
  }
  setVolume(volume) {
    this.audio.setVolume(volume);
  }
  setOptions(options = {}) {
    if (typeof options.autoPause === "boolean") this.autoPause = options.autoPause;
    if (typeof options.aimAssist === "boolean") this.aimAssist = options.aimAssist;
    if (typeof options.showFps === "boolean") this.showFps = options.showFps;
    if (typeof options.highContrast === "boolean") this.highContrast = options.highContrast;
    if (typeof options.flashFx === "boolean") this.flashFx = options.flashFx;
    if (typeof options.backgroundStars === "boolean") this.backgroundStars = options.backgroundStars;
    if (typeof options.arenaGrid === "boolean") this.arenaGrid = options.arenaGrid;
    if (typeof options.arenaFrame === "boolean") this.arenaFrame = options.arenaFrame;
    if (typeof options.showEnemyHealthBars === "boolean") this.showEnemyHealthBars = options.showEnemyHealthBars;
    if (typeof options.showPickupLabels === "boolean") this.showPickupLabels = options.showPickupLabels;
    if (typeof options.showAimReticle === "boolean") this.showAimReticle = options.showAimReticle;
    if (typeof options.screenShake === "boolean") { this.screenShake = options.screenShake; if (!this.screenShake) this.shake = 0; this.applyPerformanceProfile(); }
    if (typeof options.animatedBg === "boolean") {
      this.animatedBg = options.animatedBg;
      if (!this.animatedBg) { this.meteors.length = 0; this.radarAlpha = 0; }
    }
    if (typeof options.damageNumbers === "boolean") this.damageNumbers = options.damageNumbers;
    if (Number.isFinite(options.joystickScale)) this.joystickScale = clamp(options.joystickScale, 0.65, 1.45);
    if (Number.isFinite(options.joystickOpacity)) this.joystickOpacity = clamp(options.joystickOpacity, 0.2, 1);
    if (Number.isFinite(options.joystickDeadzone)) this.joystickDeadzone = clamp(options.joystickDeadzone, 0, 0.3);
    if (Number.isFinite(options.joystickSensitivity)) this.joystickSensitivity = clamp(options.joystickSensitivity, 0.6, 1.8);
    if (options.joystickCurve === "linear" || options.joystickCurve === "smooth" || options.joystickCurve === "snappy") this.joystickCurve = options.joystickCurve;
    if (options.joystickMode === "floating" || options.joystickMode === "fixed") this.joystickMode = options.joystickMode;
    if (options.joystickStyle === "vector" || options.joystickStyle === "minimal" || options.joystickStyle === "tactical") this.joystickStyle = options.joystickStyle;
    if (typeof options.joystickColor === "string" && /^#[0-9a-f]{6}$/i.test(options.joystickColor)) this.joystickColor = options.joystickColor;
    if (typeof options.joystickSecondaryColor === "string" && /^#[0-9a-f]{6}$/i.test(options.joystickSecondaryColor)) this.joystickSecondaryColor = options.joystickSecondaryColor;
    if (typeof options.joystickForm === "string") this.joystickForm = options.joystickForm;
    if (Number.isFinite(options.joystickMarginX)) this.joystickMarginX = clamp(options.joystickMarginX, 12, 84);
    if (Number.isFinite(options.joystickMarginY)) this.joystickMarginY = clamp(options.joystickMarginY, 12, 96);
    if (typeof options.swapSticks === "boolean") this.swapSticks = options.swapSticks;
    if (typeof options.autoFireTouch === "boolean") this.autoFireTouch = options.autoFireTouch;
    if (typeof options.doubleTapDash === "boolean") this.doubleTapDash = options.doubleTapDash;
    if (typeof options.aimLine === "boolean") this.aimLine = options.aimLine;
    if (typeof options.showStickLabels === "boolean") this.showStickLabels = options.showStickLabels;
    if (typeof options.haptics === "boolean") this.haptics = options.haptics;
    if (typeof options.alwaysShowSticks === "boolean") this.alwaysShowSticks = options.alwaysShowSticks;
    if (typeof options.effects === "boolean") {
      this.effectsEnabled = options.effects;
      this.applyPerformanceProfile();
    }
    if (typeof options.lowPower === "boolean") {
      const changed = this.lowPower !== options.lowPower;
      this.lowPower = options.lowPower;
      this.applyPerformanceProfile();
      if (changed) {
        this.meteors.length = 0;
        this.radarAlpha = 0;
        this.resize();
      }
    }
    if (typeof options.showBanners === "boolean") this.showBanners = options.showBanners;
  }
  applyPerformanceProfile() {
    const touch = this.touchMode;
    const effectsOn = this.effectsEnabled !== false;
    let particles = effectsOn ? (touch ? 280 : 560) : (touch ? 120 : 220);
    if (this.lowPower) particles = Math.max(60, Math.round(particles * 0.5));
    this.particleLimit = particles;
    let shake = this.screenShake ? (effectsOn ? 1 : 0.18) : 0;
    if (this.lowPower) shake *= 0.6;
    if (this.reducedMotionPref) shake *= 0.25;
    this.shakeScale = shake;
    this.nebulaCount = this.lowPower ? 1 : touch ? 2 : 3;
  }
  vibrate(pattern) {
    if (this.haptics && this.touchMode && typeof navigator !== "undefined" && navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch { /* unsupported */ }
    }
  }
  setBanner(banner, priority = false) {
    if (!priority && banner.low && this.banner && !this.banner.low) return;
    this.banner = banner;
  }
  stickMetrics() {
    const tight = this.width < 400 || this.height < 480;
    const outerR = (tight ? 36 : 44) * this.joystickScale;
    const innerR = (tight ? 24 : 30) * this.joystickScale;
    const maxPull = (tight ? 29 : 37) * this.joystickScale;
    const knobR = (tight ? 12 : 14) * this.joystickScale;
    return { outerR, innerR, maxPull, knobR };
  }
  stickAnchor(side) {
    const { outerR } = this.stickMetrics();
    const isVisualLeft = (side === "left") !== this.swapSticks;
    const minEdge = outerR + this.joystickMarginX;
    const x = isVisualLeft ? clamp(minEdge, outerR + 12, this.width * 0.38) : clamp(this.width - minEdge, this.width * 0.62, this.width - outerR - 12);
    const y = clamp(this.height - outerR - this.joystickMarginY, outerR + 90, this.height - outerR - 10);
    return { x, y };
  }
  shapeStickInput(rawMag) {
    const dz = this.joystickDeadzone;
    if (rawMag <= dz) return 0;
    const norm = clamp((rawMag - dz) / Math.max(0.05, 1 - dz), 0, 1);
    const curved = this.joystickCurve === "smooth" ? norm * norm : this.joystickCurve === "snappy" ? Math.sqrt(norm) : norm;
    return clamp(curved * this.joystickSensitivity, 0, 1);
  }
  start(mode, options) {
    this.audio.resume();
    this.audio.stopAll();
    this.audio.select();
    this.mode = mode;
    this.lastMode = mode;
    if (options) this.lastOptions = options;
    this.cfg = getModeConfig(mode);
    this.ship = ALL_SHIPS[this.lastOptions?.ship ?? "vector"] ?? SHIP_MAP.vector;
    this.bulletStyle = BULLET_STYLES.find((item) => item.id === this.lastOptions?.bullet) || BULLET_STYLES[0];
    this.trailStyle = TRAIL_STYLES.find((item) => item.id === this.lastOptions?.trail) || TRAIL_STYLES[0];
    this.customWaves = this.lastOptions?.customWaves ?? null;
    this.bestScore = this.lastOptions?.best ?? 0;
    this.recordAnnounced = false;
    this.waveTotal = 0;
    this.waveDefeated = 0;
    this.enemies = [];
    this.bullets = [];
    this.particles = [];
    this.shockwaves = [];
    this.pickups = [];
    this.shards = [];
    this.ghosts = [];
    this.bolts = [];
    this.mines = [];
    this.bossEncounter = 0;
    this.touchAimActive = false;
    this.texts = [];
    this.queuedDash = false;
    this.spawnQueue = [];
    this.currentUpgrades = [];
    this.upgradeLevels = {};
    this.stats = { ...DEFAULT_STATS, ...this.ship.stats };
    this.player = this.createPlayer();
    this.player.x = this.width / 2;
    this.player.y = this.height / 2;
    this.player.maxHp = this.ship.hull;
    this.player.hp = this.ship.hull;
    this.player.shield = this.ship.shield;
    this.player.invulnerable = 1.15;
    this.wave = 1;
    this.score = 0;
    this.kills = 0;
    this.shots = 0;
    this.hits = 0;
    this.shardsCollected = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.streakCount = 0;
    this.streakTimer = 0;
    this.elapsed = 0;
    this.regenTimer = 0;
    this.heartbeatTimer = 0;
    this.dmgTextTimer = 0;
    this.shardTextTimer = 0;
    this.shardTextAccum = 0;
    this.pendingUpgrade = false;
    this.hitDirTimer = 0;
    this.lowHpTimer = 0;
    this.lastTapRight = -1;
    this.timeLeft = this.cfg.time;
    this.shake = 0;
    this.flash = 0;
    this.borderFlash = 0;
    this.gridPulse = 0;
    this.hitStop = 0;
    this.mouseDown = false;
    this.keys.clear();
    this.touches.clear();
    this.setStatus("playing");
    this.beginWave();
    this.emitHud(true);
  }
  restart() {
    this.start(this.lastMode, this.lastOptions ?? void 0);
  }
  pause() {
    if (this.status !== "playing") return;
    this.mouseDown = false;
    this.queuedDash = false;
    this.keys.clear();
    this.touches.clear();
    this.setStatus("paused");
  }
  resume() {
    if (this.status !== "paused") return;
    this.audio.resume();
    this.setStatus("playing");
    this.lastTime = performance.now();
  }
  togglePause() {
    if (this.status === "playing") this.pause();
    else if (this.status === "paused") this.resume();
  }
  toMenu() {
    this.audio.stopAll();
    this.setStatus("menu");
    this.enemies = [];
    this.bullets = [];
    this.pickups = [];
    this.shards = [];
    this.mines = [];
    this.bolts = [];
    this.ghosts = [];
    this.texts = [];
    this.banner = null;
    this.touchAimActive = false;
    this.touches.clear();
  }
  triggerDash() {
    this.queuedDash = true;
  }
  chooseUpgrade(id) {
    if (this.status !== "upgrade") return;
    const upgrade = this.currentUpgrades.find((option) => option.id === id);
    if (!upgrade) return;
    upgrade.apply(this.stats, this.player);
    this.upgradeLevels[id] = (this.upgradeLevels[id] ?? 0) + 1;
    this.audio.resume();
    this.audio.upgrade();
    this.addShockwave(this.player.x, this.player.y, 130, upgrade.color, 0.5, 3);
    this.burst(this.player.x, this.player.y, upgrade.color, 22, 210);
    this.currentUpgrades = [];
    this.setStatus("playing");
    this.wave = Math.min(1000000, this.wave + 1);
    this.beginWave();
  }
  setStatus(status) {
    this.status = status;
    this.callbacks.onState(status);
  }
  beginWave() {
    this.wavePhase = "intro";
    this.waveTimer = this.wave === 1 ? 0.45 : 1.15;
    this.spawnQueue = this.generateWave(this.wave);
    this.waveTotal = this.spawnQueue.length;
    this.waveDefeated = 0;
    this.spawnTimer = 0;
    this.wavePreview = this.waveComposition();
    const bossKind = this.spawnQueue.find((kind) => isBossKind(kind));
    const hasHunter = this.spawnQueue.includes("hunter");
    const bossInfo = bossKind ? BOSS_META[bossKind] : null;
    this.setBanner({
      title: bossInfo ? bossInfo.signal : hasHunter ? "THE HUNT" : `SECTOR ${String(this.wave).padStart(2, "0")}`,
      subtitle: bossInfo ? `${bossInfo.name} · ${bossInfo.subtitle}` : hasHunter ? "Elite signature closing fast" : this.waveComposition(),
      color: bossInfo ? bossInfo.color : hasHunter ? "#ff5f67" : this.cfg.accent,
      life: 2.0,
      maxLife: 2.0
    }, true);
    if (this.wave > 1) this.audio.wave();
    if (bossKind) this.audio.boss();
    if (hasHunter) this.audio.hunter();
  }
  waveComposition() {
    if (this.spawnQueue.length === 0) return "Grid silent";
    const counts = /* @__PURE__ */ new Map();
    for (const kind of this.spawnQueue) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([kind, count]) => `${count}\xD7 ${kind.toUpperCase()}`).join("  \xB7  ");
  }
  generateWave(wave) {
    const cfg = this.cfg;
    if (cfg.custom && this.customWaves && this.customWaves.length > 0) {
      const def = this.customWaves[Math.min(wave - 1, this.customWaves.length - 1)];
      const list = [];
      if (def.boss) list.push(isBossKind(def.boss) ? def.boss : "boss");
      for (const [kind, count2] of Object.entries(def.enemies)) {
        for (let i = 0; i < Math.max(0, count2 ?? 0); i += 1) list.push(kind);
      }
      if (list.length === 0) list.push("chaser");
      for (let i = list.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    }
    if (cfg.bossEvery > 0 && wave % cfg.bossEvery === 0) {
      const bossKind = bossForEncounter(this.bossEncounter, wave);
      this.bossEncounter += 1;
      const escortCount = 2 + Math.min(4, Math.floor(wave / 3));
      const escortPool = bossKind === "obelisk" ? ["wasp", "orbiter"]
        : bossKind === "hydra" ? ["wasp", "splitter", "chaser"]
        : bossKind === "eclipse" ? ["shooter", "orbiter", "mender"]
        : bossKind === "chronarch" ? ["sniper", "wasp", "darter"]
        : ["chaser", "darter"];
      const escorts = Array.from({ length: escortCount }, (_, idx) => escortPool[idx % escortPool.length]);
      return [bossKind, ...escorts];
    }
    if (cfg.hunter) {
      const escortCount = Math.min(2 + Math.floor(wave / 2), 6);
      const escorts = Array.from({ length: escortCount }, () => Math.random() > 0.5 ? "chaser" : "darter");
      return ["hunter", ...escorts];
    }
    const baseCount = Math.floor(cfg.id === "swarm" ? 5 + wave * 1.5 : cfg.id === "precision" ? 5 + wave : 10 + wave * 2);
    const cap = cfg.id === "swarm" ? 22 : cfg.id === "blitz" ? 24 : 38;
    const count = Math.min(baseCount, cap);
    return Array.from({ length: count }, () => this.enemyKindForWave(wave));
  }
  enemyKindForWave(wave) {
    return enemyKindFor(this.mode, wave, Math.random());
  }
  openUpgrade() {
    this.currentUpgrades = rollUpgrades(this.upgradeLevels);
    if (this.currentUpgrades.length === 0) {
      this.wave = Math.min(1000000, this.wave + 1);
      this.beginWave();
      return;
    }
    this.keys.clear();
    this.mouseDown = false;
    this.touches.clear();
    this.queuedDash = false;
    const options = this.currentUpgrades.map(({ id, name, description, level, max, color }) => ({ id, name, description, level, max, color }));
    this.setStatus("upgrade");
    this.callbacks.onUpgrade(options);
  }
  updateBackgroundFx(dt, inCombat) {
    if (!this.animatedBg) return;
    const drift = inCombat ? 0.0085 : 0.0055;
    for (const star of this.stars) {
      star.x -= dt * drift * star.z;
      star.y += dt * drift * 0.45 * star.z;
      if (star.x < -0.02) star.x += 1.04;
      if (star.y > 1.02) star.y -= 1.04;
    }
    if (this.lowPower) return;
    this.radarCooldown -= dt;
    if (this.radarCooldown <= 0 && this.radarAlpha <= 0.001) {
      this.radarRadius = 18;
      this.radarAlpha = inCombat ? 0.14 : 0.2;
      this.radarCooldown = inCombat ? 7.5 : 6.0;
    }
    if (this.radarAlpha > 0) {
      const maxR = Math.hypot(this.width, this.height) * 0.62;
      this.radarRadius += dt * Math.max(210, maxR * 0.44);
      this.radarAlpha = Math.max(0, (1 - this.radarRadius / maxR) * (inCombat ? 0.14 : 0.2));
    }
    this.meteorTimer -= dt;
    if (this.meteorTimer <= 0 && this.meteors.length < (this.touchMode ? 2 : 3)) {
      this.meteorTimer = random(2.4, 5.2);
      const speed = random(420, 680);
      const angle = random(2.35, 2.75);
      this.meteors.push({
        x: random(this.width * 0.25, this.width + 60),
        y: random(-40, this.height * 0.45),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: random(48, 105),
        life: 0,
        maxLife: random(0.55, 1.05),
        color: Math.random() > 0.35 ? "#5df6ff" : "#c58aff",
      });
    }
    compact(this.meteors, (m) => {
      m.life += dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      return m.life < m.maxLife && m.x > -140 && m.y < this.height + 140;
    });
  }
  addBolt(x1, y1, x2, y2, color, life = 0.2, roughness = 3, weight = 1.6) {
    if (this.bolts.length >= 16) this.bolts.shift();
    this.bolts.push({ x1, y1, x2, y2, color, life, maxLife: life, roughness, weight });
  }
  updateAmbient(dt) {
    this.updateBackgroundFx(dt, false);
    this.updateParticles(dt);
    this.updateShockwaves(dt);
    if (this.animatedBg && Math.random() < dt * 1.3 && this.particles.length < 36) {
      this.addParticle(random(0, this.width), this.height + 5, random(-6, 6), random(-38, -16), random(2, 4.6), Math.random() > 0.25 ? "#5df6ff" : "#b28aff", random(1, 2.1), false);
    }
  }
  update(dt) {
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.updateParticles(dt * 0.25);
      this.updateShockwaves(dt * 0.25);
      return;
    }
    this.elapsed += dt;
    if (this.timeLeft !== null) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft < 10 && this.timeLeft > 0) {
        this.heartbeatTimer -= dt;
        if (this.heartbeatTimer <= 0) {
          this.heartbeatTimer = this.timeLeft < 5 ? 0.5 : 1;
          this.audio.heartbeat();
          this.shake = Math.max(this.shake, 1.5 * this.shakeScale);
        }
      }
      if (this.timeLeft <= 0) {
        this.endRun(true);
        return;
      }
    }
    if (this.cfg.regen !== null && this.player.hp < this.player.maxHp) {
      this.regenTimer += dt;
      if (this.regenTimer >= this.cfg.regen) {
        this.regenTimer = 0;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
        this.addText(this.player.x, this.player.y - 28, "HULL MENDED", "#62ffb1", 12, true);
        this.burst(this.player.x, this.player.y, "#62ffb1", 10, 120);
        this.audio.pickup();
      }
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.streakTimer > 0) {
      this.streakTimer -= dt;
      if (this.streakTimer <= 0) this.streakCount = 0;
    }
    this.hitDirTimer = Math.max(0, this.hitDirTimer - dt);
    if (this.player.hp === 1 && this.player.maxHp > 1) {
      this.lowHpTimer -= dt;
      if (this.lowHpTimer <= 0) {
        this.lowHpTimer = 1.15;
        this.audio.heartbeatSoft();
      }
    }
    this.dmgTextTimer = Math.max(0, this.dmgTextTimer - dt);
    this.shardTextTimer = Math.max(0, this.shardTextTimer - dt);
    this.player.invulnerable = Math.max(0, this.player.invulnerable - dt);
    this.player.fireCooldown = Math.max(0, this.player.fireCooldown - dt);
    this.player.dashCooldown = Math.max(0, this.player.dashCooldown - dt);
    this.player.overdrive = Math.max(0, this.player.overdrive - dt);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.borderFlash = Math.max(0, this.borderFlash - dt * 2);
    this.gridPulse = Math.max(0, this.gridPulse - dt * 1.6);
    this.shake *= Math.exp(-dt * 10);
    if (this.banner) {
      this.banner.life -= dt;
      if (this.banner.life <= 0) this.banner = null;
    }
    this.updateBackgroundFx(dt, true);
    this.updatePlayer(dt);
    this.updateSpawning(dt);
    this.updateEnemies(dt);
    if (this.status !== "playing") {
      this.emitHud(true);
      return;
    }
    this.updateBullets(dt);
    if (this.status !== "playing") {
      this.emitHud(true);
      return;
    }
    this.updateMines(dt);
    if (this.status !== "playing") {
      this.emitHud(true);
      return;
    }
    this.updatePickups(dt);
    this.updateShards(dt);
    this.updateParticles(dt);
    this.updateShockwaves(dt);
    this.updateTexts(dt);
    compact(this.ghosts, (g) => (g.life -= dt) > 0);
    compact(this.bolts, (b) => (b.life -= dt) > 0);
    compact(this.enemies, (enemy) => !enemy.dead);
    compact(this.bullets, (bullet) => !bullet.dead && bullet.life > 0);
    this.updateWaveCompletion(dt);
    this.hudTimer -= dt;
    if (this.hudTimer <= 0) this.emitHud();
  }
  updatePlayer(dt) {
    const p = this.player;
    let moveX = (this.keys.has("KeyD") ? 1 : 0) - (this.keys.has("KeyA") ? 1 : 0);
    let moveY = (this.keys.has("KeyS") ? 1 : 0) - (this.keys.has("KeyW") ? 1 : 0);
    let touchFiring = false;
    let touchAiming = false;
    const { maxPull } = this.stickMetrics();
    const pullSpan = Math.max(24, maxPull * 1.18);
    this.touches.forEach((stick) => {
      const dx = stick.x - stick.startX;
      const dy = stick.y - stick.startY;
      const len = Math.hypot(dx, dy);
      const rawMag = Math.min(1, len / pullSpan);
      const shaped = this.shapeStickInput(rawMag);
      if (stick.side === "left" && shaped > 0 && len > 0.01) {
        moveX = (dx / len) * shaped;
        moveY = (dy / len) * shaped;
      } else if (stick.side === "right") {
        const activeAim = rawMag > Math.max(0.06, this.joystickDeadzone);
        touchAiming = true;
        touchFiring = this.autoFireTouch ? activeAim : true;
        if (activeAim && len > 0.01) p.angle = Math.atan2(dy, dx);
      }
    });
    this.touchAimActive = touchAiming;
    const moveLength = Math.hypot(moveX, moveY);
    if (moveLength > 1) {
      moveX /= moveLength;
      moveY /= moveLength;
    }
    let arrowX = (this.keys.has("ArrowRight") ? 1 : 0) - (this.keys.has("ArrowLeft") ? 1 : 0);
    let arrowY = (this.keys.has("ArrowDown") ? 1 : 0) - (this.keys.has("ArrowUp") ? 1 : 0);
    if (arrowX !== 0 || arrowY !== 0) {
      const aimLength = Math.hypot(arrowX, arrowY);
      arrowX /= aimLength;
      arrowY /= aimLength;
      p.angle = Math.atan2(arrowY, arrowX);
    } else if (this.mouseAim && !this.touchMode) {
      p.angle = Math.atan2(this.mouseY - p.y, this.mouseX - p.x);
    } else if (!touchFiring && moveLength > 0.1 && !this.mouseAim) {
      p.angle = Math.atan2(moveY, moveX);
    }
    if (this.queuedDash) {
      this.queuedDash = false;
      if (p.dashCooldown <= 0) {
        const dashLength = Math.hypot(moveX, moveY);
        p.dashX = dashLength > 0.1 ? moveX / dashLength : Math.cos(p.angle);
        p.dashY = dashLength > 0.1 ? moveY / dashLength : Math.sin(p.angle);
        p.dashTime = 0.19;
        p.dashCooldown = this.stats.dashCooldown;
        p.invulnerable = Math.max(p.invulnerable, 0.3);
        p.dashId += 1;
        this.shake = Math.max(this.shake, 5 * this.shakeScale);
        this.addShockwave(p.x, p.y, 65, "#a892ff", 0.28, 2);
        this.burst(p.x, p.y, "#a892ff", 14, 180);
        this.audio.dash();
        this.vibrate(12);
      }
    }
    if (p.dashTime > 0) {
      p.dashTime -= dt;
      p.vx = p.dashX * 790;
      p.vy = p.dashY * 790;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.ghostTimer -= dt;
      if (p.ghostTimer <= 0) {
        p.ghostTimer = 0.022;
        if (this.ghosts.length < 14) this.ghosts.push({ x: p.x, y: p.y, angle: p.angle, life: 0.3, color: this.ship.color });
      }
      const clearSq = 54 * 54;
      for (const bullet of this.bullets) {
        if (!bullet.enemy || bullet.dead) continue;
        const bx = bullet.x - p.x;
        const by = bullet.y - p.y;
        if (bx * bx + by * by < clearSq) {
          bullet.dead = true;
          this.addScore(5);
          this.burst(bullet.x, bullet.y, "#a892ff", 3, 80);
        }
      }
      for (const enemy of this.enemies) {
        if (enemy.dead || enemy.spawn > 0 || enemy.slipMark === p.dashId) continue;
        const ex = enemy.x - p.x;
        const ey = enemy.y - p.y;
        const sr = enemy.r + p.r + 46;
        if (ex * ex + ey * ey < sr * sr) {
          enemy.slipMark = p.dashId;
          const bonus = 25 * this.multiplier();
          this.addScore(bonus);
          this.addText(p.x, p.y - 34, `SLIPSTREAM +${bonus}`, "#c58aff", 12);
          this.burst(p.x, p.y, "#c58aff", 6, 140);
        }
      }
    } else {
      const responsiveness = 1 - Math.exp(-dt * 15);
      p.vx += (moveX * this.stats.moveSpeed - p.vx) * responsiveness;
      p.vy += (moveY * this.stats.moveSpeed - p.vy) * responsiveness;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    p.x = clamp(p.x, 18 + p.r, this.width - 18 - p.r);
    p.y = clamp(p.y, 18 + p.r, this.height - 18 - p.r);
    p.trailTimer -= dt;
    if ((moveLength > 0.15 || p.dashTime > 0) && p.trailTimer <= 0) {
      const ts = this.trailStyle;
      const kind = ts.kind;
      p.trailTimer = p.dashTime > 0 ? 0.012 : kind === "ring" ? 0.068 : kind === "dash" ? 0.024 : 0.032;
      const speed = Math.hypot(p.vx, p.vy);
      const primary = p.overdrive > 0 ? "#ff70c6" : ts.prismatic ? prismaticColor(this.clock) : ts.color;
      const secondary = p.overdrive > 0 ? "#ffd4f1" : ts.prismatic ? prismaticColor(this.clock, 3) : (ts.secondary || ts.color);
      const ca = Math.cos(p.angle);
      const sa = Math.sin(p.angle);
      const bx = p.x - ca * 11;
      const by = p.y - sa * 11;
      if (kind === "ring") {
        this.addShockwave(bx, by, 14 + speed * 0.02, primary, 0.28, 1.5);
        this.addParticle(bx, by, -p.vx * 0.12, -p.vy * 0.12, 0.2, secondary, 1.8, false);
      } else if (kind === "double") {
        this.addParticle(bx + sa * 6.5, by - ca * 6.5, -p.vx * 0.18, -p.vy * 0.18, 0.26, primary, 2.2 + speed / 420, true);
        this.addParticle(bx - sa * 6.5, by + ca * 6.5, -p.vx * 0.18, -p.vy * 0.18, 0.26, secondary, 2.2 + speed / 420, true);
      } else if (kind === "wave") {
        const sway = Math.sin(this.clock * 18) * 7.5;
        this.addParticle(bx + sa * sway, by - ca * sway, -p.vx * 0.14, -p.vy * 0.14, 0.3, primary, 2.6 + speed / 450, false);
        this.addParticle(bx - sa * sway, by + ca * sway, -p.vx * 0.14, -p.vy * 0.14, 0.26, secondary, 1.9, true);
      } else {
        this.addParticle(
          bx, by,
          -p.vx * 0.18 + random(-22, 22), -p.vy * 0.18 + random(-22, 22),
          p.dashTime > 0 ? 0.35 : kind === "orb" ? 0.34 : 0.23,
          primary,
          random(kind === "spark" ? 1.8 : 1.1, kind === "orb" ? 4.2 : 3) + speed / 420,
          kind !== "orb" && kind !== "spark"
        );
        if (kind === "spark") {
          this.addParticle(bx + random(-6, 6), by + random(-6, 6), -p.vx * 0.24 + random(-45, 45), -p.vy * 0.24 + random(-45, 45), 0.24, secondary, random(1.2, 2.4), false);
        }
      }
    }
    // Assisted touch aiming: softly snaps to the nearest hostile within a forgiving cone.
    if (this.aimAssist && touchFiring) {
      let target = null;
      let bestDiff = 0.3;
      for (const enemy of this.enemies) {
        if (enemy.dead || enemy.spawn > 0) continue;
        const dx = enemy.x - p.x;
        const dy = enemy.y - p.y;
        if (dx * dx + dy * dy > 520 * 520) continue;
        const angle = Math.atan2(dy, dx);
        const diff = Math.abs(Math.atan2(Math.sin(angle - p.angle), Math.cos(angle - p.angle)));
        if (diff < bestDiff) { bestDiff = diff; target = angle; }
      }
      if (target !== null) p.angle += Math.atan2(Math.sin(target - p.angle), Math.cos(target - p.angle)) * 0.55;
    }
    const firing = this.mouseDown || this.keys.has("Space") || arrowX !== 0 || arrowY !== 0 || touchFiring;
    if (firing && p.fireCooldown <= 0) this.firePlayerWeapon();
  }
  firePlayerWeapon() {
    const p = this.player;
    const overdrive = p.overdrive > 0;
    p.fireCooldown = 1 / (this.stats.fireRate * (overdrive ? 1.65 : 1));
    const count = Math.max(1, Math.min(12, Math.floor(Number(this.stats.multishot) || 1)));
    const playerBulletCount = this.bullets.reduce((total, bullet) => total + (!bullet.enemy && !bullet.dead ? 1 : 0), 0);
    if (playerBulletCount + count > 180) return;
    const spread = count === 1 ? 0 : 0.13;
    const pitch = Math.min(1.35, 1 + (this.multiplier() - 1) * 0.05);
    for (let i = 0; i < count; i += 1) {
      const angle = p.angle + (i - (count - 1) / 2) * spread;
      const critical = Math.random() < this.stats.critChance + (this.mode === "precision" ? 0.18 : 0);
      const speed = this.stats.bulletSpeed;
      this.bullets.push({
        x: p.x + Math.cos(angle) * 18,
        y: p.y + Math.sin(angle) * 18,
        px: p.x,
        py: p.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: critical ? 4 : 2.8,
        damage: this.stats.damage * (critical ? 2 : 1),
        life: 1.7,
        enemy: false,
        color: critical ? "#fff27a" : overdrive ? "#ff70c6" : this.bulletStyle.prismatic ? prismaticColor(this.clock, i) : this.bulletStyle.color,
        secondary: critical ? "#ffffff" : (this.bulletStyle.secondary || "#ffffff"),
        prismatic: Boolean(this.bulletStyle.prismatic) && !critical && !overdrive,
        style: this.bulletStyle.shape,
        pierce: this.stats.pierce,
        bounces: this.stats.bounces,
        blast: this.stats.blast,
        critical,
        dead: false,
        grazed: false,
        countedHit: false,
        sparkTimer: 0,
        hitIds: []
      });
      this.shots += 1;
    }
    p.vx -= Math.cos(p.angle) * 5;
    p.vy -= Math.sin(p.angle) * 5;
    this.addParticle(
      p.x + Math.cos(p.angle) * 20,
      p.y + Math.sin(p.angle) * 20,
      Math.cos(p.angle) * 60,
      Math.sin(p.angle) * 60,
      0.09,
      "#ffffff",
      5,
      true
    );
    this.addParticle(
      p.x + Math.cos(p.angle) * 16,
      p.y + Math.sin(p.angle) * 16,
      Math.cos(p.angle + Math.PI / 2) * 40,
      Math.sin(p.angle + Math.PI / 2) * 40,
      0.07,
      this.ship.color,
      2.5,
      true
    );
    this.addParticle(
      p.x + Math.cos(p.angle) * 16,
      p.y + Math.sin(p.angle) * 16,
      Math.cos(p.angle - Math.PI / 2) * 40,
      Math.sin(p.angle - Math.PI / 2) * 40,
      0.07,
      this.ship.color,
      2.5,
      true
    );
    this.audio.shoot(pitch, this.panFor(p.x));
  }
  updateSpawning(dt) {
    if (this.wavePhase === "intro") {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) this.wavePhase = "active";
      return;
    }
    if (this.wavePhase !== "active" || this.spawnQueue.length === 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < this.cfg.enemyCap) {
      const kind = this.spawnQueue.shift();
      if (kind) this.spawnEnemy(kind);
      const pace = Math.max(0.2, 0.64 - this.wave * 0.018) * this.cfg.spawnMult;
      this.spawnTimer = pace * (this.wave === 1 && this.kills < 3 ? 0.55 : 1);
    }
  }
  spawnEnemy(kind, x, y) {
    if ((x !== void 0 || y !== void 0) && (!Number.isFinite(x) || !Number.isFinite(y))) {
      EnemyAPI.logger.warn("Invalid enemy coordinates; using a safe edge spawn.", { requested: String(kind) });
      x = void 0;
      y = void 0;
    }
    const registered = EnemyAPI.get(kind);
    const safeKind = ENEMY_DATA[kind] || registered ? kind : "chaser";
    const data = ENEMY_DATA[safeKind] || registered;
    if (!data) {
      EnemyAPI.logger.error("Enemy spawn failed; unknown type fell back to chaser.", { requested: String(kind) });
      return this.spawnEnemy("chaser", x, y);
    }
    const bossFlag = isBossKind(safeKind);
    const isDynamic = x !== void 0 && y !== void 0;
    if (!isDynamic) {
      if (bossFlag) {
        x = this.width / 2;
        y = Math.max(105, this.height * 0.2);
      } else if (safeKind === "hunter") {
        x = Math.random() > 0.5 ? 60 : this.width - 60;
        y = 75;
      } else {
        for (let attempt = 0; attempt < 8; attempt += 1) {
          const edge = Math.floor(Math.random() * 4);
          const margin = 34;
          if (edge === 0) {
            x = random(margin, this.width - margin);
            y = margin;
          } else if (edge === 1) {
            x = this.width - margin;
            y = random(80, this.height - margin);
          } else if (edge === 2) {
            x = random(margin, this.width - margin);
            y = this.height - margin;
          } else {
            x = margin;
            y = random(80, this.height - margin);
          }
          if (Math.hypot(x - this.player.x, (y ?? 0) - this.player.y) > 230) break;
        }
      }
    }
    if (isDynamic && this.wavePhase === "active") this.waveTotal += 1;
    const safety = bossFlag || safeKind === "hunter" ? 185 : isDynamic ? 118 : 130;
    const px = x - this.player.x;
    const py = y - this.player.y;
    const distance = Math.hypot(px, py);
    if (distance < safety) {
      const angle = distance > 0.01 ? Math.atan2(py, px) : Math.random() * Math.PI * 2;
      x = clamp(this.player.x + Math.cos(angle) * safety, 26 + data.r, Math.max(26 + data.r, this.width - 26 - data.r));
      y = clamp(this.player.y + Math.sin(angle) * safety, 26 + data.r, Math.max(26 + data.r, this.height - 26 - data.r));
    }
    const healthScale = bossFlag ? 1 + Math.max(0, this.wave - 5) * 0.055 : 1 + Math.max(0, this.wave - 6) * 0.035;
    const bossPerWave = safeKind === "chronarch" ? 15 : safeKind === "eclipse" ? 14 : safeKind === "hydra" ? 12 : safeKind === "obelisk" ? 11 : 9;
    const modeHp = Number.isFinite(this.cfg.enemyHpMult) ? this.cfg.enemyHpMult : 1;
    const hp = (bossFlag ? data.hp + this.wave * bossPerWave : safeKind === "hunter" ? data.hp + this.wave * 22 : data.hp) * healthScale * modeHp * (this.mode === "precision" ? 1.4 : 1);
    const enemy = {
      id: this.nextEnemyId++,
      kind: safeKind,
      x: x ?? 60,
      y: y ?? 60,
      vx: 0,
      vy: 0,
      r: data.r,
      hp,
      maxHp: hp,
      speed: data.speed * this.cfg.speedMult,
      angle: 0,
      color: data.color,
      score: data.score,
      spawn: bossFlag ? 1.3 : safeKind === "hunter" ? 1 : 0.62,
      flash: 0,
      dead: false,
      state: "roam",
      stateTimer: bossFlag ? 1.1 : random(0.7, 1.5),
      attack: 0,
      attackAngle: 0,
      attackTick: 0,
      attackCount: 0,
      phase: 1,
      seed: Math.random() * 1e3,
      dashMark: 0,
      slipMark: 0,
      beamAngle: 0,
      beamHit: false,
      healTargetId: 0,
      custom: Boolean(data.custom || registered?.behavior),
      behavior: data.behavior || "",
      meshSides: data.sides || 5,
      blinkX: 0,
      blinkY: 0,
    };
    this.enemies.push(enemy);
    this.addShockwave(enemy.x, enemy.y, bossFlag ? 125 : 42, data.color, bossFlag ? 1.15 : 0.55, bossFlag ? 3 : 2);
  }
  updateEnemies(dt) {
    const p = this.player;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      enemy.flash = Math.max(0, enemy.flash - dt);
      if (enemy.spawn > 0) {
        const wasSpawning = enemy.spawn;
        enemy.spawn -= dt;
        enemy.angle += dt * 2;
        if (wasSpawning > 0 && enemy.spawn <= 0) this.audio.spawnBlip();
        continue;
      }
      const dx = p.x - enemy.x;
      const dy = p.y - enemy.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const nx = dx / dist;
      const ny = dy / dist;
      enemy.stateTimer -= dt;
      enemy.healTargetId = 0;
      if (enemy.custom) this.updateCustomEnemy(enemy, dt, nx, ny, dist);
      else if (enemy.kind === "boss") this.updateBoss(enemy, dt, nx, ny, dist);
      else if (enemy.kind === "obelisk") this.updateObelisk(enemy, dt, nx, ny, dist);
      else if (enemy.kind === "hydra") this.updateHydra(enemy, dt, nx, ny, dist);
      else if (enemy.kind === "eclipse") this.updateEclipse(enemy, dt, nx, ny, dist);
      else if (enemy.kind === "chronarch") this.updateChronarch(enemy, dt, nx, ny, dist);
      else if (enemy.kind === "hunter") this.updateHunter(enemy, dt, nx, ny, dist);
      else if (enemy.kind === "chaser" || enemy.kind === "mini" || enemy.kind === "splitter") {
        const wobble = enemy.kind === "splitter" ? Math.sin(this.clock * 3 + enemy.seed) * 0.45 : 0;
        const targetAngle = Math.atan2(ny, nx) + wobble;
        const blend = 1 - Math.exp(-dt * (enemy.kind === "mini" ? 7 : 3.5));
        enemy.vx += (Math.cos(targetAngle) * enemy.speed - enemy.vx) * blend;
        enemy.vy += (Math.sin(targetAngle) * enemy.speed - enemy.vy) * blend;
        enemy.angle = Math.atan2(enemy.vy, enemy.vx);
      } else if (enemy.kind === "wasp") this.updateWasp(enemy, dt, nx, ny);
      else if (enemy.kind === "orbiter") this.updateOrbiter(enemy, dt, nx, ny, dist);
      else if (enemy.kind === "bomber") this.updateBomber(enemy, dt, nx, ny, dist);
      else if (enemy.kind === "mender") this.updateMender(enemy, dt, nx, ny, dist);
      else if (enemy.kind === "darter") this.updateDarter(enemy, dt, nx, ny);
      else if (enemy.kind === "shooter") this.updateShooter(enemy, dt, nx, ny, dist);
      else if (enemy.kind === "tank") this.updateTank(enemy, dt, nx, ny);
      else if (enemy.kind === "sniper") this.updateSniper(enemy, dt, nx, ny, dist);
      if (enemy.kind !== "sniper" || enemy.state !== "beam") {
        enemy.x += enemy.vx * dt;
        enemy.y += enemy.vy * dt;
      }
      const margin = 14 + enemy.r;
      if (enemy.x < margin || enemy.x > this.width - margin) enemy.vx *= -0.65;
      if (enemy.y < margin || enemy.y > this.height - margin) enemy.vy *= -0.65;
      enemy.x = clamp(enemy.x, margin, this.width - margin);
      enemy.y = clamp(enemy.y, margin, this.height - margin);
      const touchDistance = Math.hypot(p.x - enemy.x, p.y - enemy.y);
      if (touchDistance < p.r + enemy.r + 2) {
        if (p.dashTime > 0) {
          if (enemy.dashMark !== p.dashId) {
            enemy.dashMark = p.dashId;
            this.damageEnemy(enemy, 3.2, false);
            enemy.vx += p.dashX * 220;
            enemy.vy += p.dashY * 220;
          }
        } else {
          this.damagePlayer(enemy.x, enemy.y);
          if (enemy.behavior === "leech") enemy.hp = Math.min(enemy.maxHp, enemy.hp + 0.65);
          enemy.vx -= nx * 180;
          enemy.vy -= ny * 180;
        }
      }
    }
    const alive = this.enemies;
    for (let i = 0; i < alive.length; i += 1) {
      const a = alive[i];
      if (a.dead || a.spawn > 0 || isBossKind(a.kind)) continue;
      for (let j = i + 1; j < alive.length; j += 1) {
        const b = alive[j];
        if (b.dead || b.spawn > 0 || isBossKind(b.kind)) continue;
        const minDist = a.r + b.r;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq > 0.01 && distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const push = (minDist - dist) / dist * 0.3;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
    }
  }
  steer(enemy, vx, vy, dt, response = 3) {
    const blend = 1 - Math.exp(-dt * response);
    enemy.vx += (vx - enemy.vx) * blend;
    enemy.vy += (vy - enemy.vy) * blend;
  }
  updateCustomEnemy(enemy, dt, nx, ny, dist) {
    const behavior = enemy.behavior || "pursue";
    if (behavior === "charge") {
      if (enemy.state === "roam") {
        this.steer(enemy, 0, 0, dt, 5);
        if (enemy.stateTimer <= 0) {
          enemy.state = "aim"; enemy.stateTimer = 0.48; enemy.attackAngle = Math.atan2(ny, nx);
        }
      } else if (enemy.state === "aim") {
        this.steer(enemy, 0, 0, dt, 8); enemy.angle = enemy.attackAngle;
        if (enemy.stateTimer <= 0) {
          enemy.state = "charge"; enemy.stateTimer = 0.52;
          enemy.vx = Math.cos(enemy.attackAngle) * enemy.speed * 3.1;
          enemy.vy = Math.sin(enemy.attackAngle) * enemy.speed * 3.1;
        }
      } else if (enemy.stateTimer <= 0) { enemy.state = "roam"; enemy.stateTimer = 1.05; }
    } else if (behavior === "guard") {
      const dir = dist < 165 ? -0.62 : dist > 270 ? 0.42 : 0;
      this.steer(enemy, nx * dir * enemy.speed, ny * dir * enemy.speed, dt, 2.2);
      enemy.angle += dt * 0.34;
    } else if (behavior === "leech") {
      this.steer(enemy, nx * enemy.speed * 1.15, ny * enemy.speed * 1.15, dt, 3.8);
      enemy.angle = Math.atan2(enemy.vy, enemy.vx);
      if (enemy.stateTimer <= 0 && dist < 340) {
        const aim = Math.atan2(ny, nx);
        this.fireEnemyBullet(enemy.x, enemy.y, aim, 175, 4, enemy.color);
        enemy.stateTimer = 2.3;
      }
    } else if (behavior === "weave") {
      const side = Math.sin(this.clock * 1.65 + enemy.seed) >= 0 ? 1 : -1;
      const range = dist < 180 ? -0.7 : dist > 320 ? 0.5 : 0;
      this.steer(enemy, (nx * range - ny * side * 0.85) * enemy.speed, (ny * range + nx * side * 0.85) * enemy.speed, dt, 3.2);
      enemy.angle += dt * 1.1;
      if (enemy.stateTimer <= 0) {
        const aim = Math.atan2(ny, nx);
        this.fireEnemyBullet(enemy.x, enemy.y, aim - 0.075, 205, 4, enemy.color);
        this.fireEnemyBullet(enemy.x, enemy.y, aim + 0.075, 205, 4, enemy.color);
        enemy.stateTimer = 1.65;
      }
    } else if (behavior === "bounce") {
      const wobble = Math.sin(this.clock * 5.2 + enemy.seed) * 0.7;
      const angle = Math.atan2(ny, nx) + wobble;
      this.steer(enemy, Math.cos(angle) * enemy.speed, Math.sin(angle) * enemy.speed, dt, 6.5);
      enemy.angle = Math.atan2(enemy.vy, enemy.vx);
    } else if (behavior === "orbit") {
      const sign = Math.sin(enemy.seed) > 0 ? 1 : -1;
      const radial = dist < 145 ? -0.75 : dist > 255 ? 0.65 : 0;
      this.steer(enemy, (nx * radial - ny * sign) * enemy.speed, (ny * radial + nx * sign) * enemy.speed, dt, 3.5);
      enemy.angle += dt * 1.6 * sign;
    } else if (behavior === "sentry") {
      this.steer(enemy, nx * (dist < 230 ? -0.55 : 0.3) * enemy.speed, ny * (dist < 230 ? -0.55 : 0.3) * enemy.speed, dt, 2.8);
      enemy.angle = Math.atan2(ny, nx);
      if (enemy.stateTimer <= 0 && dist < 620) {
        this.fireEnemyBullet(enemy.x, enemy.y, Math.atan2(ny, nx), 230, 4.5, enemy.color);
        enemy.stateTimer = 1.35;
      }
    } else {
      const angle = Math.atan2(ny, nx) + (behavior === "orbit" ? Math.sin(this.clock * 2 + enemy.seed) * 0.45 : 0);
      this.steer(enemy, Math.cos(angle) * enemy.speed, Math.sin(angle) * enemy.speed, dt, 3.5);
      enemy.angle = Math.atan2(enemy.vy, enemy.vx);
    }
  }
  updateHunter(enemy, dt, nx, ny, dist) {
    const aggression = 1 + (1 - enemy.hp / enemy.maxHp) * 0.65 + Math.min(0.5, this.wave * 0.03);
    const speed = Math.min(235, enemy.speed * aggression);
    if (enemy.state === "roam") enemy.state = "chase";
    if (enemy.state === "chase") {
      const lead = clamp(dist / speed, 0, 0.45);
      const tx = this.player.x + this.player.vx * lead;
      const ty = this.player.y + this.player.vy * lead;
      const angle = Math.atan2(ty - enemy.y, tx - enemy.x);
      this.steer(enemy, Math.cos(angle) * speed, Math.sin(angle) * speed, dt, 3.2);
      enemy.angle = Math.atan2(enemy.vy, enemy.vx);
      if (Math.random() < dt * 24) this.addParticle(enemy.x, enemy.y, -enemy.vx * 0.2, -enemy.vy * 0.2, 0.22, enemy.color, 2.5, true);
      if (enemy.stateTimer <= 0) {
        enemy.state = "aim";
        enemy.stateTimer = 0.42;
        enemy.attackAngle = Math.atan2(ny, nx);
        enemy.attackCount += 1;
      }
    } else if (enemy.state === "aim") {
      this.steer(enemy, 0, 0, dt, 8);
      enemy.angle = enemy.attackAngle;
      if (enemy.stateTimer <= 0) {
        for (let i = -1; i <= 1; i += 1) {
          this.fireEnemyBullet(enemy.x, enemy.y, enemy.attackAngle + i * 0.22, 305, 5.5, enemy.color);
        }
        this.addShockwave(enemy.x, enemy.y, 45, enemy.color, 0.2, 2);
        if (enemy.attackCount % 3 === 0 && dist > 300) {
          enemy.state = "dash";
          enemy.stateTimer = 0.4;
          enemy.vx = Math.cos(enemy.attackAngle) * 470;
          enemy.vy = Math.sin(enemy.attackAngle) * 470;
        } else {
          enemy.state = "chase";
          enemy.stateTimer = Math.max(1.1, 2.2 - this.wave * 0.05);
        }
      }
    } else if (enemy.state === "dash") {
      enemy.angle = Math.atan2(enemy.vy, enemy.vx);
      if (Math.random() < dt * 50) this.addParticle(enemy.x, enemy.y, -enemy.vx * 0.25, -enemy.vy * 0.25, 0.25, enemy.color, 4, true);
      if (enemy.stateTimer <= 0) {
        enemy.state = "chase";
        enemy.stateTimer = Math.max(1.1, 2.2 - this.wave * 0.05);
      }
    }
  }
  updateDarter(enemy, dt, nx, ny) {
    if (enemy.state === "roam") {
      this.steer(enemy, nx * enemy.speed, ny * enemy.speed, dt, 4);
      enemy.angle = Math.atan2(enemy.vy, enemy.vx);
      if (enemy.stateTimer <= 0) {
        enemy.state = "aim";
        enemy.stateTimer = 0.48;
        enemy.attackAngle = Math.atan2(ny, nx);
      }
    } else if (enemy.state === "aim") {
      this.steer(enemy, 0, 0, dt, 9);
      enemy.angle = enemy.attackAngle;
      if (enemy.stateTimer <= 0) {
        enemy.state = "charge";
        enemy.stateTimer = 0.42;
        enemy.vx = Math.cos(enemy.attackAngle) * 540;
        enemy.vy = Math.sin(enemy.attackAngle) * 540;
        this.addShockwave(enemy.x, enemy.y, 38, enemy.color, 0.22, 2);
      }
    } else {
      enemy.angle = Math.atan2(enemy.vy, enemy.vx);
      if (Math.random() < dt * 35) this.addParticle(enemy.x, enemy.y, -enemy.vx * 0.2, -enemy.vy * 0.2, 0.2, enemy.color, 2, true);
      if (enemy.stateTimer <= 0) {
        enemy.state = "roam";
        enemy.stateTimer = random(0.8, 1.35);
      }
    }
  }
  updateShooter(enemy, dt, nx, ny, dist) {
    const direction = dist < 210 ? -1 : dist > 330 ? 1 : 0;
    const strafe = Math.sin(enemy.seed) > 0 ? 1 : -1;
    if (enemy.state !== "aim") {
      this.steer(enemy, (nx * direction - ny * strafe * 0.65) * enemy.speed, (ny * direction + nx * strafe * 0.65) * enemy.speed, dt, 3);
      enemy.angle += dt * 0.8;
      if (enemy.stateTimer <= 0) {
        enemy.state = "aim";
        enemy.stateTimer = 0.5;
        enemy.attackAngle = Math.atan2(ny, nx);
      }
    } else {
      this.steer(enemy, 0, 0, dt, 8);
      enemy.angle = enemy.attackAngle;
      if (enemy.stateTimer <= 0) {
        this.fireEnemyBullet(enemy.x, enemy.y, enemy.attackAngle, 245 + this.wave * 3, 5, enemy.color);
        enemy.state = "roam";
        enemy.stateTimer = Math.max(0.85, 1.8 - this.wave * 0.035);
      }
    }
  }
  updateTank(enemy, dt, nx, ny) {
    this.steer(enemy, nx * enemy.speed, ny * enemy.speed, dt, 2);
    enemy.angle += dt * 0.45;
    if (enemy.state === "aim") {
      this.steer(enemy, 0, 0, dt, 5);
      if (enemy.stateTimer <= 0) {
        const count = 10;
        for (let i = 0; i < count; i += 1) this.fireEnemyBullet(enemy.x, enemy.y, i / count * TAU + enemy.angle, 170, 5, enemy.color);
        this.addShockwave(enemy.x, enemy.y, 70, enemy.color, 0.35, 3);
        enemy.state = "roam";
        enemy.stateTimer = 3.2;
      }
    } else if (enemy.stateTimer <= 0) {
      enemy.state = "aim";
      enemy.stateTimer = 0.72;
    }
  }
  updateSniper(enemy, dt, nx, ny, dist) {
    const direction = dist < 300 ? -1 : dist > 440 ? 1 : 0;
    if (enemy.state === "roam") {
      this.steer(enemy, (nx * direction - ny * 0.45) * enemy.speed, (ny * direction + nx * 0.45) * enemy.speed, dt, 3);
      enemy.angle += dt;
      if (enemy.stateTimer <= 0) {
        enemy.state = "aim";
        enemy.stateTimer = 1;
        enemy.beamAngle = Math.atan2(ny, nx);
        enemy.beamHit = false;
      }
    } else if (enemy.state === "aim") {
      this.steer(enemy, 0, 0, dt, 8);
      if (enemy.stateTimer <= 0) {
        enemy.state = "beam";
        enemy.stateTimer = 0.2;
        enemy.beamHit = false;
        this.shake = Math.max(this.shake, 6 * this.shakeScale);
        this.audio.explode(false);
      }
    } else if (enemy.state === "beam") {
      if (!enemy.beamHit) {
        const px = this.player.x - enemy.x;
        const py = this.player.y - enemy.y;
        const along = px * Math.cos(enemy.beamAngle) + py * Math.sin(enemy.beamAngle);
        const across = Math.abs(-px * Math.sin(enemy.beamAngle) + py * Math.cos(enemy.beamAngle));
        if (along > 0 && across < this.player.r + 5) {
          enemy.beamHit = true;
          this.damagePlayer(enemy.x, enemy.y);
        }
      }
      if (enemy.stateTimer <= 0) {
        enemy.state = "roam";
        enemy.stateTimer = random(2.2, 3.2);
      }
    }
  }
  updateBoss(enemy, dt, nx, ny, dist) {
    const healthRatio = enemy.hp / enemy.maxHp;
    const nextPhase = healthRatio > 0.66 ? 1 : healthRatio > 0.33 ? 2 : 3;
    if (nextPhase !== enemy.phase) {
      enemy.phase = nextPhase;
      enemy.state = "idle";
      enemy.stateTimer = 1.1;
      this.bullets.forEach((bullet) => {
        if (bullet.enemy) bullet.dead = true;
      });
      this.mines.length = 0;
      this.addShockwave(enemy.x, enemy.y, 230, enemy.color, 0.75, 5);
      this.addShockwave(enemy.x, enemy.y, 130, "#ffffff", 0.4, 2);
      for (let b = 0; b < 6; b += 1) {
        const ba = (b / 6) * TAU + random(-0.2, 0.2);
        this.addBolt(enemy.x, enemy.y, enemy.x + Math.cos(ba) * 195, enemy.y + Math.sin(ba) * 195, enemy.color, 0.32, 3, 2);
      }
      this.burst(enemy.x, enemy.y, enemy.color, 40, 330);
      this.setBanner({ title: `WARDEN PHASE ${nextPhase}`, subtitle: nextPhase === 2 ? "Attack patterns escalating" : "Core integrity critical", color: enemy.color, life: 1.5, maxLife: 1.5 }, true);
      this.shake = Math.max(this.shake, 15 * this.shakeScale);
      this.gridPulse = 0.6;
      this.audio.boss();
    }
    enemy.angle += dt * (0.35 + enemy.phase * 0.18);
    if (enemy.state === "idle" || enemy.state === "roam") {
      enemy.state = "idle";
      const desiredX = this.width / 2 + Math.cos(this.clock * 0.55 + enemy.seed) * this.width * 0.23;
      const desiredY = this.height * 0.28 + Math.sin(this.clock * 0.7) * this.height * 0.1;
      const dx = desiredX - enemy.x;
      const dy = desiredY - enemy.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      this.steer(enemy, dx / len * enemy.speed, dy / len * enemy.speed, dt, 2);
      if (dist < 120) this.steer(enemy, -nx * enemy.speed, -ny * enemy.speed, dt, 4);
      if (enemy.stateTimer <= 0) {
        enemy.attack = (enemy.attack + 1) % (enemy.phase === 1 ? 2 : 4);
        enemy.state = "telegraph";
        enemy.stateTimer = enemy.attack === 1 ? 0.82 : 0.65;
        enemy.attackAngle = Math.atan2(ny, nx);
        enemy.attackCount = 0;
        enemy.attackTick = 0;
      }
    } else if (enemy.state === "telegraph") {
      this.steer(enemy, 0, 0, dt, 6);
      if (enemy.stateTimer <= 0) {
        enemy.state = ["radial", "charge", "spiral", "summon"][enemy.attack];
        enemy.attackTick = 0;
        if (enemy.state === "radial") enemy.stateTimer = 1.05;
        else if (enemy.state === "charge") {
          enemy.stateTimer = 0.52;
          enemy.vx = Math.cos(enemy.attackAngle) * (600 + enemy.phase * 45);
          enemy.vy = Math.sin(enemy.attackAngle) * (600 + enemy.phase * 45);
        } else if (enemy.state === "spiral") enemy.stateTimer = 2;
        else enemy.stateTimer = 0.55;
        if (enemy.state === "summon") {
          const amount = 2 + enemy.phase;
          for (let i = 0; i < amount; i += 1) {
            const a = i / amount * TAU;
            this.spawnEnemy(i % 2 === 0 ? "mini" : "chaser", enemy.x + Math.cos(a) * 70, enemy.y + Math.sin(a) * 70);
          }
          this.addShockwave(enemy.x, enemy.y, 150, enemy.color, 0.55, 3);
        }
      }
    } else if (enemy.state === "radial") {
      this.steer(enemy, 0, 0, dt, 5);
      enemy.attackTick -= dt;
      if (enemy.attackTick <= 0 && enemy.attackCount < 3 + (enemy.phase === 3 ? 1 : 0)) {
        const count = 10 + enemy.phase * 2;
        const offset = enemy.attackCount * 0.19 + enemy.angle;
        for (let i = 0; i < count; i += 1) this.fireEnemyBullet(enemy.x, enemy.y, i / count * TAU + offset, 180 + enemy.phase * 18, 6, enemy.color);
        this.addShockwave(enemy.x, enemy.y, 75, enemy.color, 0.25, 2);
        enemy.attackCount += 1;
        enemy.attackTick = 0.3;
      }
      if (enemy.stateTimer <= 0) this.bossRecover(enemy);
    } else if (enemy.state === "charge") {
      if (Math.random() < dt * 50) this.addParticle(enemy.x, enemy.y, -enemy.vx * 0.2, -enemy.vy * 0.2, 0.25, enemy.color, 4, true);
      if (enemy.stateTimer <= 0) {
        enemy.attackCount += 1;
        if (enemy.attackCount < enemy.phase) {
          enemy.state = "telegraph";
          enemy.stateTimer = 0.55;
          enemy.attackAngle = Math.atan2(ny, nx);
        } else this.bossRecover(enemy);
      }
    } else if (enemy.state === "spiral") {
      this.steer(enemy, 0, 0, dt, 4);
      enemy.attackTick -= dt;
      if (enemy.attackTick <= 0) {
        const arms = enemy.phase + 1;
        const base = this.clock * 4.5;
        for (let i = 0; i < arms; i += 1) this.fireEnemyBullet(enemy.x, enemy.y, base + i / arms * TAU, 205, 5, enemy.color);
        enemy.attackTick = enemy.phase === 3 ? 0.085 : 0.12;
      }
      if (enemy.stateTimer <= 0) this.bossRecover(enemy);
    } else if (enemy.state === "summon" && enemy.stateTimer <= 0) this.bossRecover(enemy);
  }
  triggerBossPhase(enemy, label) {
    const healthRatio = enemy.hp / enemy.maxHp;
    const nextPhase = healthRatio > 0.66 ? 1 : healthRatio > 0.33 ? 2 : 3;
    if (nextPhase === enemy.phase) return;
    enemy.phase = nextPhase;
    enemy.state = "idle";
    enemy.stateTimer = 1.05;
    this.bullets.forEach((bullet) => { if (bullet.enemy) bullet.dead = true; });
    this.mines.length = 0;
    this.addShockwave(enemy.x, enemy.y, 240, enemy.color, 0.78, 5);
    this.addShockwave(enemy.x, enemy.y, 135, "#ffffff", 0.42, 2);
    for (let b = 0; b < 6; b += 1) {
      const ba = (b / 6) * TAU + random(-0.2, 0.2);
      this.addBolt(enemy.x, enemy.y, enemy.x + Math.cos(ba) * 210, enemy.y + Math.sin(ba) * 210, enemy.color, 0.34, 3, 2);
    }
    this.burst(enemy.x, enemy.y, enemy.color, 44, 340);
    this.setBanner({
      title: `${label} PHASE ${nextPhase}`,
      subtitle: nextPhase === 2 ? "Weapon lattice overclocked" : "Final containment failure",
      color: enemy.color,
      life: 1.6,
      maxLife: 1.6
    }, true);
    this.shake = Math.max(this.shake, 15 * this.shakeScale);
    this.gridPulse = 0.65;
    this.audio.boss();
  }
  updateWasp(enemy, dt, nx, ny) {
    const zig = Math.sin(this.clock * 8.2 + enemy.seed) * 0.92;
    const baseAngle = Math.atan2(ny, nx) + zig;
    this.steer(enemy, Math.cos(baseAngle) * enemy.speed, Math.sin(baseAngle) * enemy.speed, dt, 6.2);
    enemy.angle = Math.atan2(enemy.vy, enemy.vx);
    if (Math.random() < dt * 10) {
      this.addParticle(enemy.x, enemy.y, -enemy.vx * 0.14, -enemy.vy * 0.14, 0.16, enemy.color, 1.5, true);
    }
  }
  updateOrbiter(enemy, dt, nx, ny, dist) {
    const dir = dist < 165 ? -0.9 : dist > 235 ? 0.9 : 0;
    const spinDir = Math.sin(enemy.seed) >= 0 ? 1 : -1;
    const tx = (nx * dir - ny * spinDir * 1.05) * enemy.speed;
    const ty = (ny * dir + nx * spinDir * 1.05) * enemy.speed;
    this.steer(enemy, tx, ty, dt, 4.2);
    enemy.angle += dt * 2.4 * spinDir;
    if (enemy.state === "aim") {
      enemy.attackAngle = Math.atan2(ny, nx);
      if (enemy.stateTimer <= 0) {
        const perpX = -Math.sin(enemy.attackAngle) * 8;
        const perpY = Math.cos(enemy.attackAngle) * 8;
        const spd = 235 + this.wave * 2.5;
        this.fireEnemyBullet(enemy.x + perpX, enemy.y + perpY, enemy.attackAngle, spd, 4.5, enemy.color);
        this.fireEnemyBullet(enemy.x - perpX, enemy.y - perpY, enemy.attackAngle, spd, 4.5, enemy.color);
        enemy.state = "roam";
        enemy.stateTimer = Math.max(1.1, 2.05 - this.wave * 0.03);
      }
    } else if (enemy.stateTimer <= 0) {
      enemy.state = "aim";
      enemy.stateTimer = 0.45;
      enemy.attackAngle = Math.atan2(ny, nx);
    }
  }
  updateBomber(enemy, dt, nx, ny, dist) {
    const dir = dist < 180 ? -0.8 : dist > 360 ? 0.8 : 0.15;
    const drift = Math.sin(this.clock * 1.3 + enemy.seed);
    this.steer(enemy, (nx * dir - ny * drift * 0.85) * enemy.speed, (ny * dir + nx * drift * 0.85) * enemy.speed, dt, 2.4);
    enemy.angle += dt * 0.9;
    if (enemy.stateTimer <= 0) {
      this.spawnMine(enemy.x, enemy.y, random(-38, 38), random(-38, 38), enemy.color, 3.4);
      this.addShockwave(enemy.x, enemy.y, 34, enemy.color, 0.25, 2);
      enemy.stateTimer = Math.max(2.1, 3.3 - this.wave * 0.04);
    }
  }
  updateMender(enemy, dt, nx, ny, dist) {
    let bestAlly = null;
    let bestNeed = 0;
    for (const ally of this.enemies) {
      if (ally === enemy || ally.dead || ally.spawn > 0 || ally.hp >= ally.maxHp) continue;
      const adx = ally.x - enemy.x;
      const ady = ally.y - enemy.y;
      if (adx * adx + ady * ady > 320 * 320) continue;
      const need = (1 - ally.hp / ally.maxHp) * (isBossKind(ally.kind) ? 2.2 : ally.maxHp);
      if (need > bestNeed) { bestNeed = need; bestAlly = ally; }
    }
    enemy.angle += dt * 1.8;
    if (bestAlly) {
      const adx = bestAlly.x - enemy.x;
      const ady = bestAlly.y - enemy.y;
      const ad = Math.max(1, Math.hypot(adx, ady));
      const desired = ad > 120 ? 1 : ad < 80 ? -0.7 : 0;
      const awayPlayer = dist < 190 ? 0.9 : 0;
      this.steer(enemy, ((adx / ad) * desired - nx * awayPlayer) * enemy.speed, ((ady / ad) * desired - ny * awayPlayer) * enemy.speed, dt, 3.2);
      if (ad < 230) {
        const rate = isBossKind(bestAlly.kind) ? 1.8 : 1.5;
        bestAlly.hp = Math.min(bestAlly.maxHp, bestAlly.hp + rate * dt);
        enemy.healTargetId = bestAlly.id;
      }
      return;
    }
    const dir = dist < 240 ? -0.85 : dist > 360 ? 0.65 : 0;
    this.steer(enemy, (nx * dir + ny * 0.6) * enemy.speed, (ny * dir - nx * 0.6) * enemy.speed, dt, 2.8);
    if (enemy.stateTimer <= 0) {
      this.fireEnemyBullet(enemy.x, enemy.y, Math.atan2(ny, nx), 200, 4.5, enemy.color);
      enemy.stateTimer = 2.1;
    }
  }
  updateObelisk(enemy, dt, nx, ny, dist) {
    this.triggerBossPhase(enemy, "OBELISK");
    enemy.angle += dt * (enemy.state === "beams" ? 0.52 + enemy.phase * 0.14 : 0.28 + enemy.phase * 0.12);
    if (enemy.state === "idle" || enemy.state === "roam") {
      enemy.state = "idle";
      const desiredX = this.width * 0.5 + Math.sin(this.clock * 0.42 + enemy.seed) * this.width * 0.2;
      const desiredY = this.height * 0.34 + Math.cos(this.clock * 0.58) * this.height * 0.09;
      const dx = desiredX - enemy.x;
      const dy = desiredY - enemy.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      this.steer(enemy, (dx / len) * enemy.speed, (dy / len) * enemy.speed, dt, 2.2);
      if (enemy.stateTimer <= 0) {
        const cycle = enemy.phase === 1 ? [0, 1, 2] : [0, 1, 2, 3];
        enemy.attack = cycle[enemy.attackCount % cycle.length];
        enemy.attackCount += 1;
        enemy.state = "telegraph";
        enemy.stateTimer = enemy.attack === 0 ? 0.95 : 0.65;
        enemy.beamAngle = enemy.angle;
        enemy.attackAngle = Math.atan2(ny, nx);
        enemy.attackTick = 0;
      }
    } else if (enemy.state === "telegraph") {
      this.steer(enemy, 0, 0, dt, 7);
      if (enemy.attack === 2) enemy.attackAngle = Math.atan2(ny, nx);
      if (enemy.stateTimer <= 0) {
        enemy.attackTick = 0;
        if (enemy.attack === 0) {
          enemy.state = "beams";
          enemy.stateTimer = 1.9 + enemy.phase * 0.25;
          this.audio.laserSweep();
          this.shake = Math.max(this.shake, 7 * this.shakeScale);
        } else if (enemy.attack === 1) {
          enemy.state = "flare";
          enemy.stateTimer = 1.15;
        } else if (enemy.attack === 2) {
          enemy.state = "fan";
          enemy.stateTimer = 1.1;
        } else {
          enemy.state = "summon";
          enemy.stateTimer = 0.55;
          const kinds = ["orbiter", "wasp", "wasp"];
          const total = Math.min(4, enemy.phase + 1);
          for (let i = 0; i < total; i += 1) {
            const a = (i / total) * TAU;
            this.spawnEnemy(kinds[i % kinds.length], enemy.x + Math.cos(a) * 82, enemy.y + Math.sin(a) * 82);
          }
          this.addShockwave(enemy.x, enemy.y, 165, enemy.color, 0.6, 3);
        }
      }
    } else if (enemy.state === "beams") {
      this.steer(enemy, 0, 0, dt, 8);
      const arms = enemy.phase === 1 ? 4 : enemy.phase === 2 ? 6 : 8;
      const dir = enemy.attackCount % 2 === 0 ? 1 : -1;
      enemy.beamAngle += dir * dt * (0.46 + enemy.phase * 0.08);
      const px = this.player.x - enemy.x;
      const py = this.player.y - enemy.y;
      for (let i = 0; i < arms; i += 1) {
        const a = enemy.beamAngle + (i / arms) * TAU;
        const along = px * Math.cos(a) + py * Math.sin(a);
        const across = Math.abs(-px * Math.sin(a) + py * Math.cos(a));
        if (along > enemy.r * 0.6 && across < this.player.r + 5) {
          this.damagePlayer(enemy.x, enemy.y);
          break;
        }
      }
      if (enemy.stateTimer <= 0) this.bossRecover(enemy);
    } else if (enemy.state === "flare") {
      this.steer(enemy, 0, 0, dt, 5);
      enemy.attackTick -= dt;
      if (enemy.attackTick <= 0) {
        const count = 12 + enemy.phase * 2;
        const baseA = this.clock * 1.6;
        for (let i = 0; i < count; i += 1) {
          const a = baseA + (i / count) * TAU;
          this.fireEnemyBullet(enemy.x, enemy.y, a, 215 + enemy.phase * 15, 5.5, "#ffbd45");
          this.fireEnemyBullet(enemy.x, enemy.y, a + Math.PI / count, 145 + enemy.phase * 10, 4.5, "#fff0a6");
        }
        this.addShockwave(enemy.x, enemy.y, 92, enemy.color, 0.3, 2.5);
        enemy.attackTick = 0.56;
      }
      if (enemy.stateTimer <= 0) this.bossRecover(enemy);
    } else if (enemy.state === "fan") {
      this.steer(enemy, -ny * enemy.speed * 0.7, nx * enemy.speed * 0.7, dt, 3);
      enemy.attackTick -= dt;
      if (enemy.attackTick <= 0) {
        const aim = Math.atan2(ny, nx);
        const half = enemy.phase >= 2 ? 2 : 1;
        for (let i = -half; i <= half; i += 1) {
          this.fireEnemyBullet(enemy.x, enemy.y, aim + i * 0.19, 275 + enemy.phase * 15, 5, enemy.color);
        }
        enemy.attackTick = 0.34;
      }
      if (enemy.stateTimer <= 0) this.bossRecover(enemy);
    } else if (enemy.stateTimer <= 0) {
      this.bossRecover(enemy);
    }
    if (dist < 110 && enemy.state === "idle") this.steer(enemy, -nx * enemy.speed, -ny * enemy.speed, dt, 4);
  }
  updateHydra(enemy, dt, nx, ny, dist) {
    this.triggerBossPhase(enemy, "HYDRA");
    enemy.angle = Math.atan2(ny, nx);
    if (enemy.state === "idle" || enemy.state === "roam") {
      enemy.state = "idle";
      const desiredX = this.width * 0.5 + Math.cos(this.clock * 0.7 + enemy.seed) * this.width * 0.27;
      const desiredY = this.height * 0.3 + Math.sin(this.clock * 1.05 + enemy.seed) * this.height * 0.14;
      const dx = desiredX - enemy.x;
      const dy = desiredY - enemy.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      this.steer(enemy, (dx / len) * enemy.speed, (dy / len) * enemy.speed, dt, 3);
      if (enemy.stateTimer <= 0) {
        const cycle = enemy.phase === 1 ? [0, 1, 2] : [0, 1, 2, 3];
        enemy.attack = cycle[enemy.attackCount % cycle.length];
        enemy.attackCount += 1;
        enemy.state = "telegraph";
        enemy.stateTimer = enemy.attack === 1 ? 0.75 : 0.58;
        enemy.attackAngle = Math.atan2(ny, nx);
        enemy.attackTick = 0;
        if (enemy.attack === 1) {
          let bx = this.width * 0.5;
          let by = this.height * 0.25;
          for (let t = 0; t < 10; t += 1) {
            const cx = random(90, Math.max(91, this.width - 90));
            const cy = random(95, Math.max(96, this.height - 95));
            if (Math.hypot(cx - this.player.x, cy - this.player.y) > 210) { bx = cx; by = cy; break; }
          }
          enemy.blinkX = bx;
          enemy.blinkY = by;
        }
      }
    } else if (enemy.state === "telegraph") {
      this.steer(enemy, 0, 0, dt, 7);
      if (enemy.stateTimer <= 0) {
        enemy.attackTick = 0;
        if (enemy.attack === 0) {
          enemy.state = "helix";
          enemy.stateTimer = 1.9;
        } else if (enemy.attack === 1) {
          const ox = enemy.x;
          const oy = enemy.y;
          const ring = 8 + enemy.phase * 2;
          for (let i = 0; i < ring; i += 1) {
            this.fireEnemyBullet(ox, oy, (i / ring) * TAU, 175, 5, "#3effc8");
          }
          enemy.x = clamp(enemy.blinkX, 60, Math.max(60, this.width - 60));
          enemy.y = clamp(enemy.blinkY, 75, Math.max(75, this.height - 75));
          this.addBolt(ox, oy, enemy.x, enemy.y, "#3effc8", 0.38, 4, 2.4);
          this.addShockwave(ox, oy, 95, "#3effc8", 0.35, 3);
          this.addShockwave(enemy.x, enemy.y, 130, "#a8ffe9", 0.45, 3);
          this.audio.blink(this.panFor(enemy.x));
          enemy.state = "recover";
          enemy.stateTimer = 0.48;
        } else if (enemy.attack === 2) {
          const count = 4 + enemy.phase;
          for (let i = 0; i < count; i += 1) {
            const a = (i / count) * TAU + this.clock;
            this.spawnMine(enemy.x, enemy.y, Math.cos(a) * 145, Math.sin(a) * 145, "#3effc8", 2.9);
          }
          this.addShockwave(enemy.x, enemy.y, 120, enemy.color, 0.4, 3);
          enemy.state = "recover";
          enemy.stateTimer = 0.55;
        } else {
          this.spawnEnemy("splitter", enemy.x - 62, enemy.y + 30);
          for (let i = 0; i < enemy.phase + 1; i += 1) {
            const a = (i / (enemy.phase + 1)) * TAU;
            this.spawnEnemy(i % 2 === 0 ? "wasp" : "mini", enemy.x + Math.cos(a) * 70, enemy.y + Math.sin(a) * 70);
          }
          this.addShockwave(enemy.x, enemy.y, 150, enemy.color, 0.5, 3);
          enemy.state = "recover";
          enemy.stateTimer = 0.5;
        }
      }
    } else if (enemy.state === "helix") {
      this.steer(enemy, -ny * enemy.speed * 0.45, nx * enemy.speed * 0.45, dt, 3);
      enemy.attackTick -= dt;
      if (enemy.attackTick <= 0) {
        const aim = Math.atan2(ny, nx);
        const wave = Math.sin(this.clock * 11) * 0.34;
        this.fireEnemyBullet(enemy.x, enemy.y, aim + wave, 250 + enemy.phase * 15, 5, "#3effc8");
        this.fireEnemyBullet(enemy.x, enemy.y, aim - wave, 250 + enemy.phase * 15, 5, "#8ef6ff");
        if (enemy.phase === 3) {
          this.fireEnemyBullet(enemy.x, enemy.y, aim, 290, 4.2, "#ffffff");
        }
        enemy.attackTick = enemy.phase === 3 ? 0.13 : 0.16;
      }
      if (enemy.stateTimer <= 0) this.bossRecover(enemy);
    } else if (enemy.stateTimer <= 0) {
      this.bossRecover(enemy);
    }
    if (dist < 115 && enemy.state === "idle") this.steer(enemy, -nx * enemy.speed, -ny * enemy.speed, dt, 4);
  }
  updateEclipse(enemy, dt, nx, ny, dist) {
    this.triggerBossPhase(enemy, "UMBRA ENGINE");
    enemy.angle += dt * (0.34 + enemy.phase * 0.2);
    if (enemy.state === "idle" || enemy.state === "roam") {
      enemy.state = "idle";
      const tx = this.width * 0.5 + Math.sin(this.clock * 0.38 + enemy.seed) * this.width * 0.22;
      const ty = this.height * 0.27 + Math.cos(this.clock * 0.53 + enemy.seed) * this.height * 0.1;
      const dx = tx - enemy.x; const dy = ty - enemy.y; const len = Math.max(1, Math.hypot(dx, dy));
      this.steer(enemy, dx / len * enemy.speed, dy / len * enemy.speed, dt, 2.5);
      if (enemy.stateTimer <= 0) {
        const cycle = enemy.phase === 1 ? [0, 1, 2] : [0, 1, 2, 3];
        enemy.attack = cycle[enemy.attackCount % cycle.length]; enemy.attackCount += 1;
        enemy.state = "telegraph"; enemy.stateTimer = 0.72; enemy.attackTick = 0;
        enemy.attackAngle = Math.atan2(ny, nx);
      }
    } else if (enemy.state === "telegraph") {
      this.steer(enemy, 0, 0, dt, 7);
      enemy.attackAngle = Math.atan2(ny, nx);
      if (enemy.stateTimer <= 0) {
        enemy.attackTick = 0;
        if (enemy.attack === 0) { enemy.state = "fan"; enemy.stateTimer = 1.45; }
        else if (enemy.attack === 1) { enemy.state = "orbit"; enemy.stateTimer = 2.05; }
        else if (enemy.attack === 2) {
          const count = 6 + enemy.phase * 2;
          for (let i = 0; i < count; i += 1) {
            const a = i / count * TAU + enemy.angle;
            this.spawnMine(enemy.x + Math.cos(a) * 60, enemy.y + Math.sin(a) * 60, Math.cos(a) * 95, Math.sin(a) * 95, enemy.color, 3.2);
          }
          this.addShockwave(enemy.x, enemy.y, 165, enemy.color, 0.62, 3);
          enemy.state = "recover"; enemy.stateTimer = 0.62;
        } else { enemy.state = "collapse"; enemy.stateTimer = 1.65; }
      }
    } else if (enemy.state === "fan") {
      this.steer(enemy, -ny * enemy.speed * 0.45, nx * enemy.speed * 0.45, dt, 3);
      enemy.attackTick -= dt;
      if (enemy.attackTick <= 0) {
        const count = 5 + enemy.phase * 2;
        const spread = 0.14 + enemy.phase * 0.025;
        const aim = Math.atan2(ny, nx) + Math.sin(this.clock * 2.2) * 0.12;
        for (let i = 0; i < count; i += 1) this.fireEnemyBullet(enemy.x, enemy.y, aim + (i - (count - 1) / 2) * spread, 220 + enemy.phase * 16, 5, i % 2 ? "#d9c7ff" : enemy.color);
        enemy.attackTick = 0.46;
      }
      if (enemy.stateTimer <= 0) this.bossRecover(enemy);
    } else if (enemy.state === "orbit" || enemy.state === "collapse") {
      this.steer(enemy, 0, 0, dt, 5);
      enemy.attackTick -= dt;
      if (enemy.attackTick <= 0) {
        if (enemy.state === "orbit") {
          const arms = enemy.phase + 2; const base = enemy.angle + this.clock * (enemy.phase === 3 ? 2.8 : 1.8);
          for (let i = 0; i < arms; i += 1) this.fireEnemyBullet(enemy.x, enemy.y, base + i / arms * TAU, 178 + enemy.phase * 18, 5, enemy.color);
          enemy.attackTick = enemy.phase === 3 ? 0.12 : 0.17;
        } else {
          const count = 10 + enemy.phase * 2; const base = this.clock * (enemy.phase % 2 ? 0.45 : -0.45);
          for (let i = 0; i < count; i += 1) this.fireEnemyBullet(enemy.x, enemy.y, base + i / count * TAU, 145 + enemy.phase * 14, 4.6, i % 2 ? "#e9e0ff" : enemy.color);
          enemy.attackTick = 0.58;
        }
      }
      if (enemy.stateTimer <= 0) this.bossRecover(enemy);
    } else if (enemy.state === "recover" && enemy.stateTimer <= 0) this.bossRecover(enemy);
    if (dist < 118 && enemy.state === "idle") this.steer(enemy, -nx * enemy.speed, -ny * enemy.speed, dt, 4);
  }
  updateChronarch(enemy, dt, nx, ny, dist) {
    this.triggerBossPhase(enemy, "CHRONARCH");
    enemy.angle += dt * (enemy.phase === 3 ? 1.5 : 0.92);
    if (enemy.state === "idle" || enemy.state === "roam") {
      enemy.state = "idle";
      const tx = this.width * 0.5 + Math.sin(this.clock * 0.75 + enemy.seed) * this.width * 0.27;
      const ty = this.height * 0.29 + Math.sin(this.clock * 1.08 + enemy.seed * 0.5) * this.height * 0.13;
      const dx = tx - enemy.x; const dy = ty - enemy.y; const len = Math.max(1, Math.hypot(dx, dy));
      this.steer(enemy, dx / len * enemy.speed, dy / len * enemy.speed, dt, 3.5);
      if (enemy.stateTimer <= 0) {
        const cycle = enemy.phase === 1 ? [0, 1] : [0, 1, 2];
        enemy.attack = cycle[enemy.attackCount % cycle.length]; enemy.attackCount += 1;
        enemy.state = "telegraph"; enemy.stateTimer = enemy.attack === 1 ? 0.82 : 0.62;
        enemy.attackTick = 0; enemy.attackAngle = Math.atan2(ny, nx);
        if (enemy.attack === 1) {
          let bx = this.width * 0.5; let by = this.height * 0.24;
          for (let i = 0; i < 12; i += 1) {
            const tx2 = random(85, Math.max(86, this.width - 85)); const ty2 = random(95, Math.max(96, this.height - 95));
            if (Math.hypot(tx2 - this.player.x, ty2 - this.player.y) > 225) { bx = tx2; by = ty2; break; }
          }
          enemy.blinkX = bx; enemy.blinkY = by;
        }
      }
    } else if (enemy.state === "telegraph") {
      this.steer(enemy, 0, 0, dt, 8);
      if (enemy.stateTimer <= 0) {
        enemy.attackTick = 0;
        if (enemy.attack === 0) { enemy.state = "slice"; enemy.stateTimer = 1.35; }
        else if (enemy.attack === 1) {
          const ox = enemy.x; const oy = enemy.y; const count = 8 + enemy.phase * 2;
          for (let i = 0; i < count; i += 1) this.fireEnemyBullet(ox, oy, i / count * TAU + enemy.angle, 172 + enemy.phase * 12, 4.8, enemy.color);
          enemy.x = clamp(enemy.blinkX, 65, Math.max(65, this.width - 65)); enemy.y = clamp(enemy.blinkY, 80, Math.max(80, this.height - 80));
          this.addBolt(ox, oy, enemy.x, enemy.y, "#b5f3ff", 0.42, 4, 2.6);
          this.addShockwave(ox, oy, 90, enemy.color, 0.32, 3); this.addShockwave(enemy.x, enemy.y, 120, "#c9f7ff", 0.42, 3);
          this.audio.blink(this.panFor(enemy.x)); enemy.state = "recover"; enemy.stateTimer = 0.56;
        } else { enemy.state = "crossfire"; enemy.stateTimer = 1.8; }
      }
    } else if (enemy.state === "slice") {
      this.steer(enemy, 0, 0, dt, 6); enemy.attackTick -= dt;
      if (enemy.attackTick <= 0) {
        const aim = Math.atan2(ny, nx); const half = enemy.phase === 3 ? 2 : 1;
        for (let i = -half; i <= half; i += 1) this.fireEnemyBullet(enemy.x, enemy.y, aim + i * 0.115, 280 + enemy.phase * 18, 4.7, i === 0 ? "#ffffff" : enemy.color);
        enemy.attackTick = enemy.phase === 3 ? 0.27 : 0.38;
      }
      if (enemy.stateTimer <= 0) this.bossRecover(enemy);
    } else if (enemy.state === "crossfire") {
      this.steer(enemy, -ny * enemy.speed * 0.38, nx * enemy.speed * 0.38, dt, 3.2); enemy.attackTick -= dt;
      if (enemy.attackTick <= 0) {
        const arms = enemy.phase === 3 ? 8 : 4; const offset = enemy.angle + this.clock * 0.32;
        for (let i = 0; i < arms; i += 1) this.fireEnemyBullet(enemy.x, enemy.y, offset + i / arms * TAU, 190 + enemy.phase * 18, 4.6, i % 2 ? "#d3f7ff" : enemy.color);
        enemy.attackTick = enemy.phase === 3 ? 0.35 : 0.52;
      }
      if (enemy.stateTimer <= 0) this.bossRecover(enemy);
    } else if (enemy.state === "recover" && enemy.stateTimer <= 0) this.bossRecover(enemy);
    if (dist < 110 && enemy.state === "idle") this.steer(enemy, -nx * enemy.speed, -ny * enemy.speed, dt, 4);
  }
  spawnMine(x, y, vx, vy, color = "#ff9233", fuse = 3.2) {
    if (this.mines.length >= 22) this.mines.shift();
    this.mines.push({ x, y, vx, vy, r: 10, hp: 1, fuse, maxFuse: fuse, arm: 0.45, color, dead: false, angle: random(0, TAU) });
    this.audio.mineDrop(this.panFor(x));
  }
  detonateMine(mine, disarmed = false) {
    if (mine.dead) return;
    mine.dead = true;
    this.burst(mine.x, mine.y, disarmed ? "#a892ff" : mine.color, disarmed ? 10 : 18, disarmed ? 150 : 230);
    this.addShockwave(mine.x, mine.y, disarmed ? 44 : 74, disarmed ? "#a892ff" : mine.color, 0.3, 2.5);
    if (disarmed) {
      const pts = 40 * this.multiplier();
      this.addScore(pts);
      this.addText(mine.x, mine.y - 16, `DISARM +${pts}`, "#c58aff", 11);
      this.audio.hit(1.3, this.panFor(mine.x));
      return;
    }
    const pellets = 6;
    for (let i = 0; i < pellets; i += 1) {
      this.fireEnemyBullet(mine.x, mine.y, mine.angle + (i / pellets) * TAU, 185, 4.5, mine.color);
    }
    this.audio.minePop(this.panFor(mine.x));
    this.shake = Math.max(this.shake, 4 * this.shakeScale);
  }
  updateMines(dt) {
    if (this.mines.length === 0) return;
    const p = this.player;
    const drag = Math.exp(-2.8 * dt);
    compact(this.mines, (mine) => {
      if (mine.dead) return false;
      mine.vx *= drag;
      mine.vy *= drag;
      mine.x = clamp(mine.x + mine.vx * dt, 24, Math.max(24, this.width - 24));
      mine.y = clamp(mine.y + mine.vy * dt, 24, Math.max(24, this.height - 24));
      mine.angle += dt * (mine.fuse < 1 ? 6.5 : 2.2);
      mine.arm = Math.max(0, mine.arm - dt);
      mine.fuse -= dt;
      const dx = p.x - mine.x;
      const dy = p.y - mine.y;
      const distSq = dx * dx + dy * dy;
      if (p.dashTime > 0 && distSq < 56 * 56) {
        this.detonateMine(mine, true);
        return false;
      }
      if (mine.arm <= 0 && distSq < 46 * 46) {
        this.detonateMine(mine, false);
        return false;
      }
      if (mine.fuse <= 0) {
        this.detonateMine(mine, false);
        return false;
      }
      return true;
    });
  }
  bossRecover(enemy) {
    enemy.state = "idle";
    enemy.stateTimer = Math.max(0.65, 1.5 - enemy.phase * 0.2);
    enemy.attackTick = 0;
  }
  fireEnemyBullet(x, y, angle, speed, radius, color) {
    if (this.bullets.length >= 380 || ![x, y, angle, speed, radius].every(Number.isFinite)) return;
    const adjustedSpeed = speed * (this.cfg.id === "overdrive" ? 1.14 : 1);
    this.bullets.push({
      x,
      y,
      px: x,
      py: y,
      vx: Math.cos(angle) * adjustedSpeed,
      vy: Math.sin(angle) * adjustedSpeed,
      r: radius,
      damage: 1,
      life: 7,
      enemy: true,
      color,
      pierce: 0,
      bounces: 0,
      blast: 0,
      critical: false,
      dead: false,
      grazed: false,
      countedHit: false,
      sparkTimer: 0,
      hitIds: []
    });
  }
  updateBullets(dt) {
    for (const bullet of this.bullets) {
      if (bullet.dead) continue;
      bullet.life -= dt;
      bullet.px = bullet.x;
      bullet.py = bullet.y;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      const outX = bullet.x < 16 + bullet.r || bullet.x > this.width - 16 - bullet.r;
      const outY = bullet.y < 16 + bullet.r || bullet.y > this.height - 16 - bullet.r;
      if (outX || outY) {
        if (!bullet.enemy && bullet.bounces > 0) {
          if (outX) {
            bullet.vx *= -1;
            bullet.x = clamp(bullet.x, 17 + bullet.r, this.width - 17 - bullet.r);
          }
          if (outY) {
            bullet.vy *= -1;
            bullet.y = clamp(bullet.y, 17 + bullet.r, this.height - 17 - bullet.r);
          }
          bullet.bounces -= 1;
          this.burst(bullet.x, bullet.y, bullet.color, 3, 70);
        } else {
          bullet.dead = true;
        }
      }
      if (bullet.dead) continue;
      if (bullet.enemy) {
        const gdx = bullet.x - this.player.x;
        const gdy = bullet.y - this.player.y;
        const hitRadius = bullet.r + this.player.r;
        const grazeR = hitRadius + 17;
        if (segmentDistanceSq(bullet.px, bullet.py, bullet.x, bullet.y, this.player.x, this.player.y) < hitRadius * hitRadius) {
          bullet.dead = true;
          this.damagePlayer(bullet.x, bullet.y);
        } else if (!bullet.grazed && gdx * gdx + gdy * gdy < grazeR * grazeR) {
          bullet.grazed = true;
          const grazePoints = 10 * this.cfg.grazeMult * this.multiplier();
          this.addScore(grazePoints);
          this.addText(this.player.x, this.player.y - 22, `GRAZE +${grazePoints}`, "#a892ff", 11);
          this.addShockwave(this.player.x, this.player.y, 24, "#a892ff", 0.16, 1.5);
          this.audio.graze();
        }
      } else {
        if ((bullet.critical || this.player.overdrive > 0) && this.particles.length < this.particleLimit - 20) {
          bullet.sparkTimer -= dt;
          if (bullet.sparkTimer <= 0) {
            bullet.sparkTimer = 0.03;
            this.addParticle(bullet.x, bullet.y, random(-15, 15), random(-15, 15), 0.14, bullet.color, 1.6, false);
          }
        }
        for (const mine of this.mines) {
          if (mine.dead) continue;
          const mr = bullet.r + mine.r + 3;
          if (segmentDistanceSq(bullet.px, bullet.py, bullet.x, bullet.y, mine.x, mine.y) < mr * mr) {
            if (!bullet.countedHit) { this.hits += 1; bullet.countedHit = true; }
            this.detonateMine(mine, true);
            if (bullet.pierce > 0) bullet.pierce -= 1;
            else { bullet.dead = true; break; }
          }
        }
        if (bullet.dead) continue;
        for (const enemy of this.enemies) {
          if (enemy.dead || enemy.spawn > 0 || bullet.hitIds.includes(enemy.id)) continue;
          const hitRadius = bullet.r + enemy.r;
          if (segmentDistanceSq(bullet.px, bullet.py, bullet.x, bullet.y, enemy.x, enemy.y) < hitRadius * hitRadius) {
            bullet.hitIds.push(enemy.id);
            if (!bullet.countedHit) {
              this.hits += 1;
              bullet.countedHit = true;
            }
            this.damageEnemy(enemy, bullet.damage, bullet.critical);
            this.burst(bullet.x, bullet.y, bullet.color, bullet.critical ? 8 : 4, 110);
            if (bullet.blast > 0) {
              this.addShockwave(bullet.x, bullet.y, bullet.blast, "#ffad5c", 0.25, 2);
              for (const other of this.enemies) {
                if (other === enemy || other.dead || other.spawn > 0) continue;
                const sdx = other.x - bullet.x;
                const sdy = other.y - bullet.y;
                const sr = bullet.blast + other.r;
                if (sdx * sdx + sdy * sdy < sr * sr) {
                  this.damageEnemy(other, bullet.damage * 0.45, false);
                }
              }
            }
            if (bullet.pierce > 0) bullet.pierce -= 1;
            else {
              bullet.dead = true;
              break;
            }
          }
        }
      }
    }
  }
  damageEnemy(enemy, amount, critical) {
    if (enemy.dead || enemy.spawn > 0) return;
    const applied = enemy.behavior === "guard" ? amount * 0.58 : amount;
    enemy.hp -= applied;
    amount = applied;
    enemy.flash = 0.09;
    this.audio.hit(Math.min(1.35, 1 + (this.multiplier() - 1) * 0.05), this.panFor(enemy.x));
    if (critical) {
      this.addText(enemy.x, enemy.y - enemy.r, `CRIT ${Math.ceil(amount)}`, "#fff27a", 13);
      this.addShockwave(enemy.x, enemy.y, 30, "#fff27a", 0.16, 2);
    } else if (this.dmgTextTimer <= 0) {
      this.dmgTextTimer = 0.055;
      this.addText(enemy.x + random(-8, 8), enemy.y - enemy.r - 4, `${Math.ceil(amount)}`, "#bfe3ef", 10);
    }
    if (enemy.hp <= 0) this.killEnemy(enemy, critical);
  }
  killEnemy(enemy, criticalFinish = false) {
    if (enemy.dead) return;
    enemy.dead = true;
    this.kills += 1;
    this.waveDefeated += 1;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = this.stats.comboWindow;
    this.streakCount += 1;
    this.streakTimer = 0.9;
    if (STREAKS[this.streakCount]) {
      this.setBanner({ title: STREAKS[this.streakCount], subtitle: "", color: "#ffcc66", life: 0.8, maxLife: 0.8, low: true });
      this.audio.streak();
    }
    for (const milestone of MILESTONES) {
      if (this.combo === milestone) {
        this.setBanner({ title: `CHAIN ${milestone}`, subtitle: `${this.multiplier()}\xD7 MULTIPLIER ENGAGED`, color: "#5df6ff", life: 1.2, maxLife: 1.2, low: true });
        this.audio.milestone();
        break;
      }
    }
    const totalPoints = Math.round(enemy.score * this.multiplier() * this.cfg.scoreMult * (this.mode === "precision" && criticalFinish ? 1.5 : 1));
    if (this.mode === "precision" && criticalFinish) this.addText(enemy.x, enemy.y - enemy.r - 14, "PRECISION +50%", "#ffcc66", 11);
    const directPoints = Math.round(totalPoints * 0.4);
    this.addScore(directPoints);
    const bossKill = isBossKind(enemy.kind);
    this.addText(enemy.x, enemy.y - enemy.r, `+${directPoints}`, this.scoreColor(), bossKill ? 24 : 13);
    this.dropShards(enemy.x, enemy.y, totalPoints - directPoints, bossKill ? 10 : enemy.kind === "tank" ? 5 : 3);
    const big = bossKill || enemy.kind === "tank" || enemy.kind === "hunter" || enemy.kind === "bomber";
    this.burst(enemy.x, enemy.y, enemy.color, bossKill ? 90 : big ? 35 : 16, bossKill ? 430 : 250);
    this.burst(enemy.x, enemy.y, "#ffffff", big ? 10 : 4, 160);
    this.addShockwave(enemy.x, enemy.y, bossKill ? 310 : big ? 105 : 55, enemy.color, bossKill ? 1 : 0.35, big ? 4 : 2);
    this.shake = Math.max(this.shake, (bossKill ? 24 : big ? 10 : 4) * this.shakeScale * (1 + (this.multiplier() - 1) * 0.06));
    this.hitStop = Math.max(this.hitStop, bossKill ? 0.14 : big ? 0.055 : 0.018);
    if (big) this.gridPulse = 0.5;
    this.audio.explode(big, this.panFor(enemy.x));
    if (big) this.vibrate(isBossKind(enemy.kind) ? [30, 30, 60] : 25);
    if (enemy.kind === "splitter") {
      for (let i = 0; i < 2; i += 1) {
        const angle = i * Math.PI + Math.random();
        this.spawnEnemy("mini", enemy.x + Math.cos(angle) * 12, enemy.y + Math.sin(angle) * 12);
      }
    }
    if (enemy.kind === "bomber" && (this.spawnQueue.length > 0 || this.enemies.some((other) => other !== enemy && !other.dead))) {
      this.spawnMine(enemy.x, enemy.y, 0, 0, enemy.color, 1.35);
    }
    if (bossKill) {
      this.bullets.forEach((bullet) => { if (bullet.enemy) bullet.dead = true; });
      this.mines.length = 0;
      const meta = BOSS_META[enemy.kind] || BOSS_META.boss;
      this.addScore(Math.round(2500 * Math.max(1, this.wave / 4.5) * this.cfg.scoreMult));
      this.setBanner({ title: meta.defeat, subtitle: "Grid control restored", color: "#62ffb1", life: 2.1, maxLife: 2.1 }, true);
    }
    if (enemy.kind === "hunter") {
      this.bullets.forEach((bullet) => { if (bullet.enemy) bullet.dead = true; });
      this.setBanner({ title: "HUNTER DOWN", subtitle: "The grid exhales", color: "#62ffb1", life: 1.8, maxLife: 1.8 }, true);
    }
    const repairNeed = this.player.hp < this.player.maxHp ? 0.07 : 0;
    if (enemy.kind !== "mini" && Math.random() < (bossKill ? 1 : big ? 0.35 : 0.065 + repairNeed)) this.dropPickup(enemy.x, enemy.y, bossKill);
  }
  scoreColor() {
    const mult = this.multiplier();
    if (mult >= 8) return "#ff70c6";
    if (mult >= 4) return "#ffcc66";
    if (mult >= 2) return "#62ffb1";
    return "#9fd8e8";
  }
  dropShards(x, y, totalValue, count) {
    if (!Number.isFinite(totalValue) || totalValue <= 0 || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const capped = Math.max(1, Math.min(count, 8));
    const per = Math.floor(totalValue / capped);
    let remainder = totalValue - per * capped;
    let delivered = 0;
    for (let i = 0; i < capped; i += 1) {
      const angle = i / capped * TAU + random(-0.4, 0.4);
      const value = per + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
      if (this.shards.length >= 140) break;
      this.shards.push({ x, y, vx: Math.cos(angle) * random(60, 150), vy: Math.sin(angle) * random(60, 150), value, life: 8, angle: random(0, TAU) });
      delivered += value;
    }
    // Never silently discard score when the visual shard cap is reached during long runs.
    if (delivered < totalValue && this.shards.length) this.shards[this.shards.length - 1].value += totalValue - delivered;
  }
  updateShards(dt) {
    const p = this.player;
    const magnetRadius = this.stats.magnet * 1.8;
    for (let i = this.shards.length - 1; i >= 0; i -= 1) {
      const shard = this.shards[i];
      shard.life -= dt;
      shard.angle += dt * 3;
      const dx = p.x - shard.x;
      const dy = p.y - shard.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      if (dist < magnetRadius) {
        const force = (1 - dist / magnetRadius) * 1200 + 180;
        shard.vx += dx / dist * force * dt;
        shard.vy += dy / dist * force * dt;
        if (Math.random() < dt * 8) this.addParticle(shard.x, shard.y, random(-20, 20), random(-20, 20), 0.2, "#5df6ff", 1.4, false);
      }
      shard.vx *= Math.exp(-dt * 2);
      shard.vy *= Math.exp(-dt * 2);
      shard.x += shard.vx * dt;
      shard.y += shard.vy * dt;
      if (dist < p.r + 15) {
        this.collectShard(shard.value, false);
        this.shards.splice(i, 1);
      } else if (shard.life <= 0) {
        this.collectShard(shard.value, true);
        this.shards.splice(i, 1);
      }
    }
    if (this.shardTextTimer <= 0 && this.shardTextAccum > 0) {
      this.addText(p.x, p.y - 30, `+${this.shardTextAccum}`, "#5df6ff", 12);
      this.shardTextAccum = 0;
      this.shardTextTimer = 0.25;
    }
  }
  collectShard(value, expired) {
    this.addScore(value);
    this.shardsCollected += 1;
    this.shardTextAccum += value;
    this.audio.shard(this.shardsCollected);
    if (!expired) this.burst(this.player.x, this.player.y, "#5df6ff", 2, 60);
  }
  addScore(points) {
    const value = Number(points);
    if (!Number.isFinite(value) || value <= 0) return this.score;
    this.score = Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Number(this.score) || 0) + value);
    return this.score;
  }
  multiplier() {
    return Math.min(8, 1 + Math.floor(this.combo / 5));
  }
  damagePlayer(sourceX, sourceY) {
    const p = this.player;
    if (p.invulnerable > 0 || p.hp <= 0 || this.status !== "playing") return;
    p.invulnerable = 1.05;
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = Math.max(this.shake, 16 * this.shakeScale);
    if (this.flashFx) {
      this.flash = 0.65;
      this.borderFlash = 0.5;
    }
    this.hitAngle = Math.atan2(sourceY - p.y, sourceX - p.x);
    this.hitDirTimer = 0.7;
    this.hitStop = Math.max(this.hitStop, 0.07);
    const angle = Math.atan2(p.y - sourceY, p.x - sourceX);
    p.vx += Math.cos(angle) * 250;
    p.vy += Math.sin(angle) * 250;
    this.burst(p.x, p.y, p.shield > 0 ? "#75caff" : "#ff5f67", 28, 300);
    this.addShockwave(p.x, p.y, 100, p.shield > 0 ? "#75caff" : "#ff5f67", 0.45, 4);
    if (p.shield > 0) {
      p.shield -= 1;
      this.addText(p.x, p.y - 25, "SHIELD BREAK", "#75caff", 13, true);
    } else {
      p.hp -= 1;
      this.addText(p.x, p.y - 25, "HULL BREACH", "#ff5f67", 13, true);
    }
    this.audio.hurt();
    this.vibrate(45);
    if (p.hp <= 0) {
      if (this.cfg.undying) p.hp = 1;
      else this.endRun(false);
    }
  }
  endRun(completed) {
    if (this.status === "gameover") return;
    if (!completed) {
      this.burst(this.player.x, this.player.y, this.ship.color, 70, 380);
      this.burst(this.player.x, this.player.y, "#ffffff", 20, 240);
      this.addShockwave(this.player.x, this.player.y, 240, "#ff5f67", 0.8, 5);
      this.audio.explode(true);
    } else {
      this.addScore(Math.round(this.player.hp * 1e3 + this.wave * 250));
      this.addShockwave(this.player.x, this.player.y, 260, "#62ffb1", 0.8, 5);
    }
    const newBest = this.bestScore > 0 ? this.score > this.bestScore : this.score > 0;
    if (newBest) {
      const colors = ["#5df6ff", "#ff70c6", "#ffcc66", "#62ffb1", "#b28aff"];
      for (let i = 0; i < 5; i += 1) this.burst(this.player.x, this.player.y, colors[i], 18, 320);
      this.banner = { title: "NEW LOCAL RECORD", subtitle: "Archive updated", color: "#ffcc66", life: 2.2, maxLife: 2.2 };
      this.audio.fanfare();
    }
    this.mouseDown = false;
    this.queuedDash = false;
    this.keys.clear();
    this.touches.clear();
    this.setStatus("gameover");
    if (completed && !newBest) this.audio.victory();
    else if (!completed && !newBest) this.audio.gameOver();
    const stats = {
      score: Math.round(this.score),
      wave: this.wave,
      kills: this.kills,
      shots: this.shots,
      hits: this.hits,
      maxCombo: this.maxCombo,
      shards: this.shardsCollected,
      elapsed: this.elapsed,
      mode: this.mode,
      ship: this.ship.id,
      completed
    };
    this.callbacks.onGameOver(stats);
    this.emitHud(true);
  }
  dropPickup(x, y, boss) {
    if (this.pickups.length >= 32 || !Number.isFinite(x) || !Number.isFinite(y)) return;
    let kind;
    const roll = Math.random();
    if (this.player.hp < this.player.maxHp && (boss || roll < 0.35)) kind = "repair";
    else if (roll < 0.5) kind = "shield";
    else if (roll < 0.78) kind = "overdrive";
    else kind = "nova";
    this.pickups.push({ x, y, vx: random(-35, 35), vy: random(-35, 35), kind, life: boss ? 16 : 11, angle: 0 });
  }
  updatePickups(dt) {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const pickup = this.pickups[i];
      pickup.life -= dt;
      pickup.angle += dt * 1.7;
      const dx = p.x - pickup.x;
      const dy = p.y - pickup.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      if (dist < this.stats.magnet) {
        const force = (1 - dist / this.stats.magnet) * 900 + 120;
        pickup.vx += dx / dist * force * dt;
        pickup.vy += dy / dist * force * dt;
        if (Math.random() < dt * 6) this.addParticle(pickup.x, pickup.y, random(-15, 15), random(-15, 15), 0.2, "#ffffff", 1.2, false);
      }
      pickup.vx *= Math.exp(-dt * 2.2);
      pickup.vy *= Math.exp(-dt * 2.2);
      pickup.x += pickup.vx * dt;
      pickup.y += pickup.vy * dt;
      if (dist < p.r + 15) {
        this.collectPickup(pickup.kind);
        this.pickups.splice(i, 1);
      } else if (pickup.life <= 0) this.pickups.splice(i, 1);
    }
  }
  collectPickup(kind) {
    const p = this.player;
    if (kind === "repair") {
      const repaired = p.hp < p.maxHp;
      if (repaired) p.hp += 1;
      else this.addScore(300);
      this.addText(p.x, p.y - 30, repaired ? "HULL RESTORED" : "+300", "#62ffb1", 14, true);
    } else if (kind === "shield") {
      p.shield = Math.min(5, p.shield + 1);
      this.addText(p.x, p.y - 30, "SHIELD +1", "#75caff", 14, true);
    } else if (kind === "overdrive") {
      p.overdrive = Math.min(14, p.overdrive + 8);
      this.addText(p.x, p.y - 30, "OVERDRIVE", "#ff70c6", 14, true);
    } else {
      for (const bullet of this.bullets) {
        if (bullet.enemy && !bullet.dead) {
          bullet.dead = true;
          this.burst(bullet.x, bullet.y, "#ff70c6", 2, 60);
        }
      }
      this.mines.forEach((m) => this.detonateMine(m, true));
      this.mines.length = 0;
      for (const enemy of this.enemies) {
        if (!enemy.dead && enemy.spawn <= 0) this.damageEnemy(enemy, isBossKind(enemy.kind) ? 6 : 2.8, false);
      }
      this.addShockwave(p.x, p.y, Math.max(this.width, this.height), "#ff70c6", 0.8, 5);
      for (let b = 0; b < 5; b += 1) {
        const ba = (b / 5) * TAU + random(-0.25, 0.25);
        this.addBolt(p.x, p.y, p.x + Math.cos(ba) * 260, p.y + Math.sin(ba) * 260, "#ff8bd4", 0.28, 3, 1.8);
      }
      this.shake = Math.max(this.shake, 14 * this.shakeScale);
      this.addText(p.x, p.y - 30, "NOVA DISCHARGE", "#ff70c6", 15, true);
    }
    this.burst(p.x, p.y, kind === "repair" ? "#62ffb1" : kind === "shield" ? "#75caff" : "#ff70c6", 18, 180);
    this.audio.pickup();
    this.emitHud(true);
  }
  updateWaveCompletion(dt) {
    if (this.wavePhase === "active" && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.wavePhase = "clear";
      this.waveTimer = 1.8;
      this.bullets.forEach((bullet) => { if (bullet.enemy) bullet.dead = true; });
      this.mines.length = 0;
      this.player.shield = Math.min(5, this.player.shield + this.stats.shieldPerWave);
      if (this.mode === "relay") {
        this.player.shield = Math.min(5, this.player.shield + 1);
        this.player.overdrive = Math.min(14, this.player.overdrive + 4);
      }
      const bonus = this.wave * 250 + this.player.hp * 100;
      this.addScore(bonus);
      this.addText(this.width / 2, this.height * 0.42, `SECTOR BONUS +${bonus}`, "#62ffb1", 15, true);
      const isCustomEnd = this.cfg.custom && this.customWaves !== null && this.wave >= this.customWaves.length;
      this.pendingUpgrade = !isCustomEnd && (this.wave % this.cfg.upgradeEvery === 0 || this.cfg.bossEvery > 0 && this.wave % this.cfg.bossEvery === 0);
      this.setBanner({ title: "SECTOR CLEAR", subtitle: isCustomEnd ? "Custom protocol complete" : `Integrity bonus +${bonus}`, color: "#62ffb1", life: 1.7, maxLife: 1.7 }, true);
      this.audio.waveClear();
      if (isCustomEnd) { this.endRun(true); return; }
      this.emitHud(true);
    } else if (this.wavePhase === "clear") {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        if (this.pendingUpgrade) this.openUpgrade();
        else {
          this.wave = Math.min(1000000, this.wave + 1);
          this.beginWave();
        }
      }
    }
  }
  addParticle(x, y, vx, vy, life, color, size, line) {
    if (this.particles.length >= this.particleLimit) return;
    this.particles.push({ x, y, vx, vy, life, maxLife: life, size, color, drag: 2.8, line });
  }
  burst(x, y, color, count, speed) {
    const adjusted = this.touchMode ? Math.ceil(count * 0.65) : count;
    for (let i = 0; i < adjusted; i += 1) {
      const angle = Math.random() * TAU;
      const velocity = random(speed * 0.25, speed);
      this.addParticle(x, y, Math.cos(angle) * velocity, Math.sin(angle) * velocity, random(0.2, 0.65), color, random(1.2, 4.2), Math.random() > 0.25);
    }
  }
  updateParticles(dt) {
    const drag = Math.exp(-2.8 * dt);
    compact(this.particles, (particle) => {
      particle.life -= dt;
      if (particle.life <= 0) return false;
      particle.vx *= drag;
      particle.vy *= drag;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      return true;
    });
  }
  addShockwave(x, y, maxR, color, life, width) {
    if (this.shockwaves.length >= 42) this.shockwaves.shift();
    this.shockwaves.push({ x, y, r: 2, maxR: Math.max(4, maxR), life, maxLife: life, color, width });
  }
  updateShockwaves(dt) {
    const ease = 1 - Math.exp(-dt * 9);
    compact(this.shockwaves, (wave) => {
      wave.life -= dt;
      wave.r += (wave.maxR - wave.r) * ease;
      return wave.life > 0;
    });
  }
  addText(x, y, text, color, size, important = false) {
    if (!important && !this.damageNumbers) return;
    if (![x, y, size].every(Number.isFinite)) return;
    if (this.texts.length >= 36) this.texts.shift();
    this.texts.push({ x, y, text, color, life: 0.85, maxLife: 0.85, size });
  }
  updateTexts(dt) {
    compact(this.texts, (text) => {
      text.life -= dt;
      text.y -= dt * 28 * (0.4 + text.life / text.maxLife);
      return text.life > 0;
    });
  }
  emitHud(force = false) {
    if (!force && this.hudTimer > 0) return;
    this.hudTimer = 0.08;
    if (!this.recordAnnounced && this.bestScore > 0 && this.score > this.bestScore) {
      this.recordAnnounced = true;
      this.setBanner({ title: "NEW LOCAL RECORD", subtitle: "Keep flying", color: "#ffcc66", life: 1.6, maxLife: 1.6, low: true });
      this.audio.fanfare();
    }
    const boss = this.enemies.find((enemy) => (isBossKind(enemy.kind) || enemy.kind === "hunter") && !enemy.dead);
    const hud = {
      score: Math.round(this.score),
      best: Math.round(this.bestScore),
      wave: this.wave,
      totalWaves: this.cfg.custom && this.customWaves ? this.customWaves.length : null,
      hp: Math.max(0, this.player.hp),
      maxHp: this.player.maxHp,
      shield: this.player.shield,
      combo: this.combo,
      maxCombo: this.maxCombo,
      multiplier: this.multiplier(),
      comboProgress: this.combo > 0 ? clamp(this.comboTimer / this.stats.comboWindow, 0, 1) : 0,
      dashProgress: 1 - clamp(this.player.dashCooldown / this.stats.dashCooldown, 0, 1),
      overdrive: this.player.overdrive,
      timeLeft: this.timeLeft,
      elapsed: this.elapsed,
      enemies: this.enemies.length + this.spawnQueue.length,
      kills: this.kills,
      shots: this.shots,
      hits: this.hits,
      shards: this.shardsCollected,
      preview: this.wavePreview ?? "",
      waveTotal: Math.max(this.waveTotal, this.waveDefeated),
      waveDefeated: this.waveDefeated,
      newBest: this.bestScore > 0 && this.score > this.bestScore,
      fps: Math.round(this.fps),
      boss: boss ? {
        kind: boss.kind,
        color: boss.color,
        name: boss.kind === "hunter" ? "THE HUNTER" : ((BOSS_META[boss.kind] || BOSS_META.boss)[this.wave >= 15 ? "altName" : "name"]),
        hp: Math.max(0, boss.hp),
        maxHp: boss.maxHp,
        phase: boss.phase,
        segments: 3
      } : null
    };
    this.callbacks.onHud(hud);
  }
  render() {
    const ctx = this.ctx;
    bindDraw(this.canvas, ctx);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.shadowBlur = 0;
    this.drawBackground();
    if (this.status === "menu") this.drawAmbient(0.14);
    else {
      if (this.animatedBg) this.drawAmbient(0.042, false);
      ctx.save();
      if (this.shake > 0.15) ctx.translate(random(-this.shake, this.shake), random(-this.shake, this.shake));
      this.drawShockwaves();
      this.drawBolts();
      this.drawTelegraphs();
      this.drawMines();
      this.drawEnemies();
      this.drawBullets(false);
      this.drawGhosts();
      if (this.player.hp > 0) this.drawPlayer();
      if (this.hitDirTimer > 0 && this.player.hp > 0) this.drawDamageDir();
      if (this.cfg.fog !== null && this.status !== "gameover") {
        this.drawFog();
        this.drawBossLocator();
      }
      this.drawPickups();
      this.drawShards();
      this.drawBullets(true);
      this.drawParticles();
      this.drawTexts();
      ctx.restore();
      this.drawBanner();
      if (this.showAimReticle && this.mouseAim && !this.touchMode && this.status === "playing") this.drawCrosshair();
      if ((this.touchMode || this.alwaysShowSticks) && (this.status === "playing" || this.status === "paused")) this.drawTouchControls();
    }
    this.drawScreenFx();
    if (this.showFps) this.drawFps();
  }
  drawDamageDir() {
    const ctx = this.ctx;
    const p = this.player;
    const alpha = Math.max(0, Math.min(1, this.hitDirTimer / 0.7));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = "#ff5f67";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 30, this.hitAngle - 0.55, this.hitAngle + 0.55);
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.3;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 30, this.hitAngle - 0.55, this.hitAngle + 0.55);
    ctx.stroke();
    ctx.restore();
  }
  drawFps() {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = "#8fd6e6";
    ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "right";
    ctx.fillText(`${this.fps.toFixed(0)} FPS · ${(1000 / Math.max(1, this.fps)).toFixed(1)}ms · ${this.bullets.length + this.enemies.length + this.particles.length} OBJ`, this.width - 28, this.height - 26);
    ctx.restore();
  }
  drawBolts() {
    if (this.bolts.length === 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const b of this.bolts) {
      const ratio = clamp(b.life / b.maxLife, 0, 1);
      ctx.globalAlpha = ratio * 0.9;
      neonBolt(b.x1, b.y1, b.x2, b.y2, b.color, b.roughness, b.weight * ratio);
    }
    ctx.restore();
  }
  drawScreenFx() {
    const ctx = this.ctx;
    if (this.flash > 0 && this.flashFx) {
      ctx.fillStyle = `rgba(255,55,95,${this.flash * 0.2})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }
    if (this.borderFlash > 0 && this.flashFx) {
      ctx.strokeStyle = `rgba(255,95,103,${this.borderFlash * 0.8})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(15.5, 15.5, this.width - 31, this.height - 31);
    }
    if (this.player.hp === 1 && this.status === "playing" && this.lowHpGradient) {
      const pulse = 0.45 + Math.sin(this.clock * 5) * 0.4;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = this.lowHpGradient;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }
    if (this.player.overdrive > 0 && this.status === "playing" && this.overdriveGradient) {
      ctx.save();
      ctx.globalAlpha = 0.7 + Math.sin(this.clock * 7) * 0.2;
      ctx.fillStyle = this.overdriveGradient;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }
  }
  drawFog() {
    const ctx = this.ctx;
    const p = this.player;
    const fogR = Math.max(80, (this.cfg.fog ?? 240) + Math.sin(this.clock * 1.6) * 14);
    const gradient = ctx.createRadialGradient(p.x, p.y, fogR * 0.3, p.x, p.y, fogR);
    gradient.addColorStop(0, "rgba(3,6,12,0)");
    gradient.addColorStop(1, "rgba(3,6,12,0.96)");
    ctx.save();
    ctx.fillStyle = gradient;
    ctx.fillRect(-60, -60, this.width + 120, this.height + 120);
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = "#75caff";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 9]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, fogR, this.clock * 0.4, this.clock * 0.4 + TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  drawBackground() {
    const ctx = this.ctx;
    ctx.fillStyle = this.bgGradient || "#050811";
    ctx.fillRect(0, 0, this.width, this.height);
    // Soft drifting nebula halos rendered via Drawing.js halo().
    if (this.animatedBg) {
      const maxDim = Math.max(this.width, this.height);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const nebCount = Math.min(this.nebulae.length, this.nebulaCount);
      for (let i = 0; i < nebCount; i += 1) {
        const n = this.nebulae[i];
        const nx = (n.x + Math.sin(this.clock * n.sx + n.phase) * 0.08) * this.width;
        const ny = (n.y + Math.cos(this.clock * n.sy + n.phase) * 0.07) * this.height;
        const nr = n.r * maxDim * (0.94 + Math.sin(this.clock * 0.35 + n.phase) * 0.06);
        const alpha = n.alpha * (this.status === "menu" ? 1.25 : 0.85);
        glowHalo(nx, ny, nr, n.color, alpha);
      }
      ctx.restore();
    }
    // Parallax starfield (batch fillStyle by tint).
    const px = this.animatedBg ? (this.status === "menu" ? (this.mouseX - this.width * 0.5) * 0.01 : (this.width * 0.5 - this.player.x) * 0.014) : 0;
    const py = this.animatedBg ? (this.status === "menu" ? (this.mouseY - this.height * 0.5) * 0.01 : (this.height * 0.5 - this.player.y) * 0.014) : 0;
    if (this.backgroundStars) for (const star of this.stars) {
      const wave = Math.sin(this.clock * (1.1 + star.s) + star.p);
      const twinkle = this.animatedBg ? 0.68 + wave * 0.32 : 0.85;
      const sx = (star.x * this.width + px * star.z + this.width) % this.width;
      const sy = (star.y * this.height + py * star.z + this.height) % this.height;
      ctx.fillStyle = star.tint;
      ctx.globalAlpha = star.a * twinkle;
      ctx.fillRect(sx, sy, star.s, star.s);
      // The larger stars catch the light for a moment: a thin cross that breathes with the
      // twinkle. Two hairlines per bright star, nowhere else, so the field stays quiet.
      if (this.animatedBg && star.s > 1.35 && wave > 0.55) {
        const glint = (wave - 0.55) / 0.45;
        const arm = 1.6 + star.s * 1.7 * glint;
        ctx.globalAlpha = star.a * glint * 0.55;
        ctx.fillRect(sx + star.s * 0.5 - arm, sy + star.s * 0.5 - 0.35, arm * 2, 0.7);
        ctx.fillRect(sx + star.s * 0.5 - 0.35, sy + star.s * 0.5 - arm, 0.7, arm * 2);
      }
    }
    // Faint drifting vector shooting stars.
    if (this.animatedBg && this.meteors.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineWidth = 1.2;
      for (const m of this.meteors) {
        const prog = m.life / m.maxLife;
        const alpha = Math.sin(prog * Math.PI) * (this.status === "menu" ? 0.42 : 0.22);
        const spd = Math.hypot(m.vx, m.vy) || 1;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = m.color;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x - (m.vx / spd) * m.len, m.y - (m.vy / spd) * m.len);
        ctx.stroke();
      }
      ctx.restore();
    }
    this.drawBackdropDetails();
    ctx.globalAlpha = 1;
    if (this.arenaGrid) {
    // Batched scrolling vector arena grid. A second, far thinner lattice drifts at a fifth of
    // the speed underneath it, which gives the floor depth instead of one flat scan of lines.
    const grid = this.width < 500 ? 44 : 56;
    const offsetX = this.animatedBg ? (this.clock * 4.5) % grid : 0;
    const offsetY = this.animatedBg ? (this.clock * 2.6) % grid : 0;
    if (!this.lowPower || this.highContrast) {
      const farGrid = grid * 2;
      const farX = this.animatedBg ? (this.clock * 0.9 + farGrid * 0.5) % farGrid : farGrid * 0.5;
      const farY = this.animatedBg ? (this.clock * 0.52 + farGrid * 0.25) % farGrid : farGrid * 0.25;
      ctx.strokeStyle = `rgba(82,132,184,${0.035 + (this.highContrast ? 0.05 : 0)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = farX; x < this.width; x += farGrid) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, this.height);
      }
      for (let y = farY; y < this.height; y += farGrid) {
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(71,145,190,${0.075 + this.gridPulse * 0.18 + (this.highContrast ? 0.12 : 0)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = offsetX; x < this.width; x += grid) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = offsetY; y < this.height; y += grid) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();
    // Subtle expanding radar sweep ring rendered via Drawing.js ring().
    if (this.animatedBg && this.radarAlpha > 0.002) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      neonRing(this.width * 0.5, this.height * 0.5, Math.max(0, this.radarRadius - 2.2), this.radarRadius, 0, TAU, this.cfg.accent || "#5df6ff", this.radarAlpha);
      ctx.restore();
    }
    }
    // Crisp arena perimeter & Drawing.js corner brackets.
    if (this.arenaFrame) {
    const borderAlpha = 0.18 + this.gridPulse * 0.32 + (this.highContrast ? 0.16 : 0);
    ctx.strokeStyle = `rgba(93,246,255,${borderAlpha})`;
    ctx.lineWidth = 1;
    ctx.strokeRect(15.5, 15.5, Math.max(1, this.width - 31), Math.max(1, this.height - 31));
    // A second, fainter hairline just inside the perimeter, so the arena reads as a framed
    // display rather than a single stroke around the edge.
    ctx.strokeStyle = `rgba(93,246,255,${borderAlpha * 0.4})`;
    ctx.strokeRect(20.5, 20.5, Math.max(1, this.width - 41), Math.max(1, this.height - 41));
    const pulseBracket = 0.48 + (this.animatedBg ? Math.sin(this.clock * 2.2) * 0.12 : 0) + this.gridPulse * 0.35;
    cornerBrackets(this.width, this.height, 15, this.width < 480 ? 18 : 24, "#5df6ff", Math.min(1, pulseBracket), 2);
    }
    ctx.globalAlpha = 1;
  }
  drawBackdropDetails() {
    const ctx = this.ctx;
    const detailCount = this.lowPower ? 18 : this.touchMode ? 30 : this.backdropDetails.length;
    const focusX = this.status === "menu" ? this.mouseX : this.player.x;
    const focusY = this.status === "menu" ? this.mouseY : this.player.y;
    const parallaxX = this.animatedBg ? (this.width * 0.5 - focusX) * 0.002 : 0;
    const parallaxY = this.animatedBg ? (this.height * 0.5 - focusY) * 0.002 : 0;
    const t = this.animatedBg ? this.clock : 0;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineWidth = 0.72;
    for (let i = 0; i < detailCount; i += 1) {
      const item = this.backdropDetails[i];
      const x = (item.x * this.width + t * item.speed * 18 + parallaxX * item.size + this.width) % this.width;
      const y = item.y * this.height + Math.sin(t * 0.16 + item.phase) * item.size * 0.22 + parallaxY * item.size;
      const r = item.size;
      const pulse = this.animatedBg ? 0.78 + 0.22 * Math.sin(t * 0.42 + item.phase) : 0.9;
      ctx.globalAlpha = item.alpha * pulse * (this.lowPower ? 0.72 : 1);
      ctx.strokeStyle = item.color;
      ctx.fillStyle = item.color;
      ctx.setLineDash([]);
      ctx.beginPath();
      switch (item.type) {
        case 0: // three-point dust constellation
          ctx.fillRect(x - r * 0.6, y, 1.2, 1.2);
          ctx.fillRect(x + r * 0.25, y - r * 0.4, 1, 1);
          ctx.fillRect(x + r * 0.55, y + r * 0.35, 0.8, 0.8);
          ctx.moveTo(x - r * 0.6, y); ctx.lineTo(x + r * 0.25, y - r * 0.4); ctx.lineTo(x + r * 0.55, y + r * 0.35); ctx.stroke();
          break;
        case 1: // open diamond beacon
          ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.62, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.62, y); ctx.closePath(); ctx.stroke();
          ctx.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
          break;
        case 2: // partial orbital arc with a satellite pin
          ctx.arc(x, y, r * 0.72, item.phase, item.phase + Math.PI * 1.32); ctx.stroke();
          ctx.beginPath(); ctx.arc(x + Math.cos(item.phase) * r * 0.72, y + Math.sin(item.phase) * r * 0.72, 1.1, 0, TAU); ctx.fill();
          break;
        case 3: // four quiet corner brackets
          for (let q = 0; q < 4; q += 1) {
            const sx = q % 2 ? 1 : -1; const sy = q > 1 ? 1 : -1;
            ctx.moveTo(x + sx * r, y + sy * r * 0.55); ctx.lineTo(x + sx * r, y + sy * r); ctx.lineTo(x + sx * r * 0.55, y + sy * r);
          }
          ctx.stroke();
          break;
        case 4: // fine scanline telemetry bars
          ctx.moveTo(x - r, y - r * 0.35); ctx.lineTo(x + r * 0.45, y - r * 0.35);
          ctx.moveTo(x - r * 0.5, y); ctx.lineTo(x + r, y);
          ctx.moveTo(x - r * 0.75, y + r * 0.35); ctx.lineTo(x + r * 0.2, y + r * 0.35); ctx.stroke();
          break;
        case 5: // tiny polygonal asteroid
          for (let q = 0; q < 6; q += 1) {
            const a = item.phase + q * TAU / 6; const px = x + Math.cos(a) * r * 0.72; const py = y + Math.sin(a) * r * 0.72;
            if (q === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.stroke();
          break;
        case 6: // four-ray navigation star
          ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
          ctx.moveTo(x - r * 0.58, y - r * 0.58); ctx.lineTo(x + r * 0.58, y + r * 0.58);
          ctx.moveTo(x + r * 0.58, y - r * 0.58); ctx.lineTo(x - r * 0.58, y + r * 0.58); ctx.stroke();
          break;
        case 7: // nested signal rings
          ctx.arc(x, y, r * 0.34, 0, TAU); ctx.moveTo(x + r * 0.62, y); ctx.arc(x, y, r * 0.62, 0, TAU); ctx.stroke();
          break;
        case 8: // paired drifting chevrons
          for (let q = 0; q < 2; q += 1) {
            const ox = (q - 0.5) * r * 0.72;
            ctx.moveTo(x + ox - r * 0.28, y - r * 0.35); ctx.lineTo(x + ox + r * 0.16, y); ctx.lineTo(x + ox - r * 0.28, y + r * 0.35);
          }
          ctx.stroke();
          break;
        default: // target reticle with four separated ticks
          ctx.arc(x, y, r * 0.38, 0, TAU); ctx.moveTo(x - r, y); ctx.lineTo(x - r * 0.62, y);
          ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y - r * 0.62);
          ctx.moveTo(x, y + r * 0.62); ctx.lineTo(x, y + r); ctx.stroke();
      }
    }
    ctx.restore();
  }
  drawAmbient(baseAlpha = 0.14, includeParticles = true) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const parallaxX = this.animatedBg ? (this.mouseX - this.width / 2) * 0.014 : 0;
    const parallaxY = this.animatedBg ? (this.mouseY - this.height / 2) * 0.014 : 0;
    const t = this.animatedBg ? this.clock : 0;
    for (const shape of this.ambient) {
      const x = ((shape.x + t * shape.speed * 0.016) % 1.12 - 0.06) * this.width + parallaxX * shape.r;
      const y = (shape.y + Math.sin(t * shape.speed + shape.x * 8) * 0.045) * this.height + parallaxY * shape.r;
      const rot = t * shape.spin;
      if (shape.star) {
        neonStar(x, y, shape.r, shape.r * 0.45, shape.sides + 1, shape.color, rot, 1, 0, baseAlpha, false);
      } else {
        wirePoly(x, y, shape.r, shape.sides, shape.color, rot, 1, baseAlpha);
      }
    }
    ctx.restore();
    if (includeParticles) this.drawParticles();
  }
  polygon(x, y, radius, sides, rotation) {
    const r = Math.max(0.5, radius);
    const ctx = this.ctx;
    ctx.beginPath();
    for (let i = 0; i < sides; i += 1) {
      const angle = rotation + (i / sides) * TAU;
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  drawGhosts() {
    if (this.ghosts.length === 0) return;
    const ctx = this.ctx;
    const pts = SHIP_POLYS[this.ship.shape] || SHIP_POLYS.dart;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const ghost of this.ghosts) {
      ctx.save();
      ctx.translate(ghost.x, ghost.y);
      ctx.rotate(ghost.angle);
      wirePolygon(pts, ghost.color, 1.3, clamp(ghost.life * 0.95, 0, 1));
      ctx.restore();
    }
    ctx.restore();
  }
  drawPlayer() {
    const ctx = this.ctx;
    const p = this.player;
    const blinking = p.invulnerable > 0 && p.dashTime <= 0 && Math.floor(p.invulnerable * 18) % 2 === 0;
    const alpha = blinking ? 0.35 : 1;
    const color = p.overdrive > 0 ? "#ff70c6" : this.ship.color;
    const pts = SHIP_POLYS[this.ship.shape] || SHIP_POLYS.dart;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalCompositeOperation = "lighter";
    // Soft ambient hull glow via Drawing.js halo().
    glowHalo(0, 0, p.overdrive > 0 ? 40 : 30, color, (p.overdrive > 0 ? 0.24 : 0.16) * alpha);
    ctx.rotate(p.angle);
    // Animated dual-layer engine flame.
    const flame = 9 + Math.sin(this.clock * 36) * 3.2 + Math.hypot(p.vx, p.vy) * 0.024;
    wirePolygon([[-8, -5.2], [-9 - flame, 0], [-8, 5.2]], color, 3.6, 0.34 * alpha);
    wirePolygon([[-8, -2.5], [-8 - flame * 0.72, 0], [-8, 2.5]], "#ffffff", 1.4, 0.75 * alpha);
    // Primary ship hull via Drawing.js polygon().
    neonPolygon(pts, color, "#ecfeff", 1.9, 0.2, alpha);
    // Distinct cockpit / reactor core geometry per hull using Drawing.js.
    if (this.ship.shape === "hex") {
      neonStar(0, 0, 7.2, 3.5, 6, color, this.clock * 2.2, 1.1, 0.18, 0.85 * alpha, false);
    } else if (this.ship.shape === "blade") {
      wirePolygon([[13, 0], [-4, -2.4], [-4, 2.4]], "#fff4c2", 1.1, 0.8 * alpha);
      dot(1, 0, 2, "#ffffff", 0.85 * alpha);
    } else if (this.ship.shape === "wing") {
      neonStar(-1, 0, 5.2, 2.2, 4, color, this.clock * 3.6, 1, 0.2, 0.85 * alpha, false);
    } else {
      wirePolygon([[9, 0], [-1, -4], [-3, 0], [-1, 4]], color, 1.1, 0.78 * alpha);
      dot(2, 0, 1.8, "#ffffff", 0.9 * alpha);
    }
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    // Subtle diegetic dash recharge arc around the player when cooling down.
    if (p.dashCooldown > 0) {
      const ready = 1 - clamp(p.dashCooldown / this.stats.dashCooldown, 0, 1);
      neonRing(p.x, p.y, 17, 18.6, -Math.PI / 2, -Math.PI / 2 + ready * TAU, "#b99aff", 0.34);
    }
    // Layered spinning shield bands via Drawing.js ring().
    if (p.shield > 0) {
      for (let i = 0; i < p.shield; i += 1) {
        const start = this.clock * (i % 2 ? -1.15 : 1.15) + i * 1.1;
        const r = 21 + i * 3.4;
        neonRing(p.x, p.y, r, r + 1.8, start, start + Math.PI * 1.45, "#75caff", Math.max(0.14, 0.42 - i * 0.05));
      }
    }
    if (p.invulnerable > 0.45) {
      wirePoly(p.x, p.y, 26, 8, "#e8feff", this.clock * 2.5, 1, clamp((p.invulnerable - 0.45) * 0.85, 0, 0.75));
    }
    ctx.restore();
  }
  drawEnemies() {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      if (enemy.spawn > 0) {
        const bossFlag = isBossKind(enemy.kind);
        const total = bossFlag ? 1.3 : enemy.kind === "hunter" ? 1 : 0.62;
        const progress = clamp(1 - enemy.spawn / total, 0.04, 1);
        const alpha = 0.26 + progress * 0.56;
        const outer = enemy.r + 24 * (1 - progress);
        wirePoly(enemy.x, enemy.y, outer, enemy.kind === "obelisk" ? 8 : bossFlag ? 6 : 8, enemy.color, -enemy.angle, 1.4, alpha, [5, 6]);
        if (bossFlag || enemy.kind === "hunter") {
          neonStar(enemy.x, enemy.y, Math.max(2, enemy.r * progress), Math.max(1, enemy.r * 0.5 * progress), 6, enemy.color, enemy.angle, 1.4, 0.08, alpha, false);
        } else {
          wirePoly(enemy.x, enemy.y, Math.max(2, enemy.r * progress), 4, enemy.color, enemy.angle, 1.4, alpha);
        }
        continue;
      }
      const color = enemy.flash > 0 ? "#ffffff" : enemy.color;
      const x = enemy.x;
      const y = enemy.y;
      const r = Math.max(2, enemy.r);
      const a = enemy.angle;
      const kind = enemy.kind;
      if (enemy.custom) {
        glowHalo(x, y, r * 1.55, enemy.color, 0.2);
        neonPoly(x, y, r, enemy.meshSides || 5, color, a, 2, 0.12, true);
        wirePoly(x, y, r * 0.48, Math.max(3, (enemy.meshSides || 5) - 1), "#f1feff", -a * 1.35, 1.1, 0.7);
        if (enemy.behavior === "charge" && enemy.state === "aim") {
          const aim = enemy.attackAngle;
          dashLine(x, y, x + Math.cos(aim) * 560, y + Math.sin(aim) * 560, [7, 7], enemy.color, 0.38, 1.4);
        }
      } else if (kind === "boss") {
        glowHalo(x, y, r * 1.65, enemy.color, 0.22);
        neonPoly(x, y, r, 6, color, a, 2.4, 0.1, true);
        neonRing(x, y, r + 6, r + 8.5, a * 1.4, a * 1.4 + Math.PI * 1.2, color, 0.42);
        neonRing(x, y, r + 6, r + 8.5, a * 1.4 + Math.PI, a * 1.4 + Math.PI * 1.7, "#ffffff", 0.25);
        neonStar(x, y, r * 0.72, r * 0.36, 6, color, -a * 1.6, 1.5, 0.14, 0.85, false);
        wirePoly(x, y, r * 0.32, 6, "#ffffff", a * 2.4, 1.2, 0.75);
        const sats = enemy.phase + 2;
        for (let i = 0; i < sats; i += 1) {
          const sa = -this.clock * (1.2 + enemy.phase * 0.3) + (i / sats) * TAU;
          dot(x + Math.cos(sa) * (r + 12), y + Math.sin(sa) * (r + 12), 2.8, "#ffe4f7", 0.88);
        }
      } else if (kind === "obelisk") {
        glowHalo(x, y, r * 1.8, enemy.color, 0.26);
        neonPoly(x, y, r, 8, color, a, 2.5, 0.12, true);
        wirePoly(x, y, r * 0.82, 4, "#fff2bd", -a * 1.35, 1.5, 0.78);
        wirePoly(x, y, r * 0.82, 4, color, -a * 1.35 + Math.PI / 4, 1.4, 0.68);
        neonStar(x, y, r * 0.58, r * 0.26, 8, enemy.state === "beams" ? "#ffffff" : color, a * 2.2, 1.4, 0.24, 0.94, false);
        neonRing(x, y, r + 7, r + 10, -a * 1.6, -a * 1.6 + Math.PI * 1.45, color, 0.45);
        const pillars = enemy.phase === 1 ? 4 : enemy.phase === 2 ? 6 : 8;
        for (let i = 0; i < pillars; i += 1) {
          const pa = (enemy.state === "beams" ? enemy.beamAngle : a) + (i / pillars) * TAU;
          neonPoly(x + Math.cos(pa) * (r + 12), y + Math.sin(pa) * (r + 12), 4.2, 4, "#fff4c7", pa, 1, 0.8, false);
        }
      } else if (kind === "hydra") {
        glowHalo(x, y, r * 1.75, enemy.color, 0.24);
        const tendrils = enemy.phase + 2;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.72;
        for (let i = 0; i < tendrils; i += 1) {
          const baseA = a + Math.PI + ((i - (tendrils - 1) / 2) * 0.52);
          const sway = Math.sin(this.clock * 6 + i * 1.3) * 0.36;
          const mx = x + Math.cos(baseA + sway) * (r * 0.95);
          const my = y + Math.sin(baseA + sway) * (r * 0.95);
          const ex = x + Math.cos(baseA - sway * 0.7) * (r * 1.42);
          const ey = y + Math.sin(baseA - sway * 0.7) * (r * 1.42);
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(baseA) * (r * 0.45), y + Math.sin(baseA) * (r * 0.45));
          ctx.quadraticCurveTo(mx, my, ex, ey);
          ctx.stroke();
          dot(ex, ey, 3.2, "#ccfff2", 0.9);
        }
        neonPoly(x, y, r * 0.88, 3, color, a, 2.5, 0.14, true);
        neonPoly(x, y, r * 0.88, 3, "#8ef6ff", a + Math.PI, 1.5, 0.06, false);
        neonStar(x, y, r * 0.46, r * 0.22, 6, color, -this.clock * 3.1, 1.2, 0.3, 0.95, false);
        dot(x + Math.cos(a) * (r * 0.52), y + Math.sin(a) * (r * 0.52), 4.2, "#ffffff", 0.95);
      } else if (kind === "eclipse") {
        glowHalo(x, y, r * 1.92, enemy.color, 0.26);
        neonRing(x, y, r * 1.02, r * 1.12, a, a + Math.PI * 1.7, "#e5d8ff", 0.72);
        neonRing(x, y, r * 1.28, r * 1.34, -a * 0.72, -a * 0.72 + Math.PI * 1.28, enemy.color, 0.48);
        neonPoly(x, y, r * 0.82, 8, color, a * 0.35, 2.2, 0.12, true);
        ctx.fillStyle = "#090814"; ctx.globalAlpha = 0.92; ctx.beginPath(); ctx.arc(x, y, r * 0.46, 0, TAU); ctx.fill();
        neonRing(x, y, r * 0.44, r * 0.5, a * 1.7, a * 1.7 + Math.PI * 1.5, "#f2ecff", 0.72);
        const satellites = 4 + enemy.phase;
        for (let i = 0; i < satellites; i += 1) {
          const sa = -a * 1.25 + i / satellites * TAU;
          const sx = x + Math.cos(sa) * (r + 13); const sy = y + Math.sin(sa) * (r + 13);
          neonPoly(sx, sy, 4.5, 4, i % 2 ? "#e5d8ff" : enemy.color, sa, 1.1, 0.82, false);
        }
      } else if (kind === "chronarch") {
        glowHalo(x, y, r * 1.85, enemy.color, 0.22);
        neonRing(x, y, r * 1.12, r * 1.2, a, a + Math.PI * 1.55, enemy.color, 0.68);
        neonRing(x, y, r * 0.88, r * 0.94, -a * 1.4, -a * 1.4 + Math.PI * 1.2, "#d8f8ff", 0.56);
        neonPoly(x, y, r * 0.72, 6, color, -a * 0.65, 2.3, 0.14, true);
        for (let i = 0; i < 12; i += 1) {
          const tick = a + i / 12 * TAU; const outer = r * (i % 3 === 0 ? 1.2 : 1.08); const inner = r * 0.95;
          ctx.strokeStyle = i % 3 === 0 ? "#e9fbff" : enemy.color; ctx.globalAlpha = i % 3 === 0 ? 0.76 : 0.38;
          ctx.lineWidth = i % 3 === 0 ? 1.7 : 1; ctx.beginPath(); ctx.moveTo(x + Math.cos(tick) * inner, y + Math.sin(tick) * inner); ctx.lineTo(x + Math.cos(tick) * outer, y + Math.sin(tick) * outer); ctx.stroke();
        }
        neonStar(x, y, r * 0.42, r * 0.19, 4, "#ffffff", a * 2.1, 1.3, 0.2, 0.88, false);
        dot(x, y, 4.4, enemy.color, 0.9);
      } else if (kind === "wasp") {
        const c = Math.cos(a);
        const sn = Math.sin(a);
        const wingFlick = 0.72 + Math.sin(this.clock * 38 + enemy.seed) * 0.28;
        const pts = [
          [x + c * (r + 5), y + sn * (r + 5)],
          [x - c * (r * 0.3) - sn * (r * wingFlick), y - sn * (r * 0.3) + c * (r * wingFlick)],
          [x - c * r, y - sn * r],
          [x - c * (r * 0.3) + sn * (r * wingFlick), y - sn * (r * 0.3) - c * (r * wingFlick)],
        ];
        neonPolygon(pts, color, "#f2ffd6", 1.5, 0.2, 1);
      } else if (kind === "orbiter") {
        neonPoly(x, y, r * 0.86, 4, color, a, 1.7, 0.16, true);
        wirePoly(x, y, r + 5, 8, color, -a * 0.7, 0.9, 0.35);
        for (let i = 0; i < 2; i += 1) {
          const ma = this.clock * 4.5 + enemy.seed + i * Math.PI;
          dot(x + Math.cos(ma) * (r + 5), y + Math.sin(ma) * (r + 5), 2.8, "#dffaff", 0.92);
        }
      } else if (kind === "bomber") {
        neonPoly(x, y, r, 8, color, a, 2, 0.15, true);
        const pulse = 0.75 + Math.sin(this.clock * 8 + enemy.seed) * 0.25;
        neonStar(x, y, r * 0.52 * pulse, r * 0.25 * pulse, 4, "#ffe0b8", -a * 1.5, 1.2, 0.34, 0.95, false);
      } else if (kind === "mender") {
        neonRing(x, y, r + 2, r + 3.6, a, a + Math.PI * 1.5, color, 0.42);
        neonPoly(x, y, r, 4, color, a, 1.7, 0.14, true);
        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = 0.92;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y);
        ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 5);
        ctx.stroke();
      } else if (kind === "hunter") {
        glowHalo(x, y, r * 1.5, enemy.color, 0.2);
        const c = Math.cos(a);
        const sn = Math.sin(a);
        const pts = [
          [x + c * (r + 5), y + sn * (r + 5)],
          [x - c * (r * 0.82) - sn * (r * 0.9), y - sn * (r * 0.82) + c * (r * 0.9)],
          [x - c * (r * 0.38), y - sn * (r * 0.38)],
          [x - c * (r * 0.82) + sn * (r * 0.9), y - sn * (r * 0.82) - c * (r * 0.9)],
        ];
        neonPolygon(pts, color, enemy.flash > 0 ? "#ffffff" : "#ffd6d9", 2.1, 0.18, 1);
        // Properly rotated internal lance spine aligned to hunter heading.
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x - c * (r * 0.35), y - sn * (r * 0.35));
        ctx.lineTo(x + c * (r * 0.9), y + sn * (r * 0.9));
        ctx.stroke();
        neonStar(x, y, 7, 3.2, 4, color, this.clock * 4, 1.1, 0.3, 0.9, false);
      } else if (kind === "tank") {
        neonPoly(x, y, r, 5, color, a, 2.2, 0.14, true);
        wirePoly(x, y, r * 0.64, 5, color, -a * 1.4, 1.3, 0.72);
        const pulse = enemy.state === "aim" ? 1.2 + Math.sin(this.clock * 22) * 0.25 : 1;
        neonStar(x, y, r * 0.38 * pulse, r * 0.19 * pulse, 5, enemy.state === "aim" ? "#fff1c9" : color, a * 2, 1.1, 0.28, 0.9, false);
      } else if (kind === "sniper") {
        neonPoly(x, y, r, 3, color, enemy.state === "aim" || enemy.state === "beam" ? enemy.beamAngle : a, 1.7, 0.12, true);
        const starR = enemy.state === "aim" ? 7.5 + Math.sin(this.clock * 28) * 1.8 : 5.5;
        neonStar(x, y, starR, starR * 0.4, 4, enemy.state === "aim" ? "#ffffff" : color, this.clock * 3.8, 1.1, 0.35, 0.92, false);
      } else if (kind === "shooter") {
        neonPoly(x, y, r, 6, color, a, 1.7, 0.12, true);
        wirePoly(x, y, r * 0.56, 3, color, -a * 1.9, 1.1, 0.72);
        dot(x, y, enemy.state === "aim" ? 4.8 : 3.2, enemy.state === "aim" ? "#ffffff" : color, 0.95);
      } else if (kind === "splitter") {
        neonPoly(x, y, r, 4, color, a, 1.7, 0.12, true);
        // Properly rotated internal crystalline fracture seam + twin mini cores.
        const c = Math.cos(a + Math.PI / 4);
        const sn = Math.sin(a + Math.PI / 4);
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = "#e6fff3";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x - c * r * 0.72, y - sn * r * 0.72);
        ctx.lineTo(x + c * r * 0.72, y + sn * r * 0.72);
        ctx.stroke();
        const pc = Math.cos(a - Math.PI / 4) * (r * 0.34);
        const ps = Math.sin(a - Math.PI / 4) * (r * 0.34);
        dot(x + pc, y + ps, 2.3, color, 0.9);
        dot(x - pc, y - ps, 2.3, color, 0.9);
      } else if (kind === "darter") {
        const stretch = enemy.state === "charge" ? 1.22 : 1;
        neonStar(x, y, r * 1.12 * stretch, r * 0.56, 4, color, a, 1.65, 0.16, 0.96, true);
        if (enemy.state === "aim") {
          dot(x, y, 3.6 + Math.sin(this.clock * 28), "#ffffff", 0.95);
        }
      } else if (kind === "mini") {
        neonPoly(x, y, r, 3, color, a, 1.3, 0.18, false);
      } else {
        // Chaser
        neonPoly(x, y, r, 3, color, a, 1.65, 0.14, !this.touchMode || this.enemies.length < 40);
        wirePoly(x, y, r * 0.44, 3, "#ffe3f1", a, 0.9, 0.6);
      }
      if ((this.showEnemyHealthBars || enemy.custom || kind === "tank" || kind === "bomber" || isBossKind(kind) || kind === "hunter") && enemy.hp < enemy.maxHp) {
        const ratio = clamp(enemy.hp / enemy.maxHp, 0, 1);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = "#0e1628";
        ctx.fillRect(x - r, y + r + 10, r * 2, 3.5);
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = enemy.color;
        ctx.fillRect(x - r, y + r + 10, r * 2 * ratio, 3.5);
        ctx.globalCompositeOperation = "lighter";
      }
    }
    ctx.restore();
  }
  drawTelegraphs() {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const enemy of this.enemies) {
      if (enemy.dead || enemy.spawn > 0) continue;
      if (enemy.kind === "mender" && enemy.healTargetId) {
        const ally = this.enemies.find((other) => other.id === enemy.healTargetId && !other.dead);
        if (ally) {
          dashLine(enemy.x, enemy.y, ally.x, ally.y, [5, 5], "#52ffd8", 0.58, 2);
          glowHalo(ally.x, ally.y, ally.r + 12, "#52ffd8", 0.16);
        }
      }
      if (enemy.kind === "orbiter" && enemy.state === "aim") {
        dashLine(enemy.x, enemy.y, enemy.x + Math.cos(enemy.attackAngle) * 520, enemy.y + Math.sin(enemy.attackAngle) * 520, [5, 7], enemy.color, 0.28, 1);
      }
      if (enemy.kind === "obelisk" && ((enemy.state === "telegraph" && enemy.attack === 0) || enemy.state === "beams")) {
        const arms = enemy.phase === 1 ? 4 : enemy.phase === 2 ? 6 : 8;
        const reach = Math.hypot(this.width, this.height) + 80;
        const live = enemy.state === "beams";
        for (let i = 0; i < arms; i += 1) {
          const ba = enemy.beamAngle + (i / arms) * TAU;
          const sx = enemy.x + Math.cos(ba) * (enemy.r * 0.7);
          const sy = enemy.y + Math.sin(ba) * (enemy.r * 0.7);
          const tx = enemy.x + Math.cos(ba) * reach;
          const ty = enemy.y + Math.sin(ba) * reach;
          if (live) {
            ctx.setLineDash([]);
            ctx.globalAlpha = 0.42;
            ctx.strokeStyle = "#ffbd45";
            ctx.lineWidth = 16;
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
            ctx.globalAlpha = 0.94;
            ctx.strokeStyle = "#fff8dc";
            ctx.lineWidth = 5;
            ctx.stroke();
          } else {
            dashLine(sx, sy, tx, ty, [12, 8], "#ffbd45", 0.34 + Math.sin(this.clock * 28) * 0.16, 1.8);
          }
        }
      } else if (enemy.kind === "obelisk" && enemy.state === "telegraph") {
        wirePoly(enemy.x, enemy.y, 92 + Math.sin(this.clock * 14) * 8, 8, enemy.color, enemy.angle, 1.8, 0.42, [8, 8]);
      } else if (enemy.kind === "hydra" && enemy.state === "telegraph" && enemy.attack === 1) {
        dashLine(enemy.x, enemy.y, enemy.blinkX, enemy.blinkY, [8, 8], enemy.color, 0.42, 1.6);
        wirePoly(enemy.blinkX, enemy.blinkY, enemy.r * (0.85 + Math.sin(this.clock * 24) * 0.12), 6, enemy.color, this.clock * 3, 1.8, 0.56, [6, 6]);
      } else if (enemy.kind === "hydra" && enemy.state === "telegraph") {
        wirePoly(enemy.x, enemy.y, 88 + Math.sin(this.clock * 14) * 8, 6, enemy.color, -enemy.angle, 1.8, 0.4, [8, 8]);
      } else if (enemy.kind === "eclipse" && enemy.state === "telegraph") {
        const radius = 76 + Math.sin(this.clock * 20) * 7;
        wirePoly(enemy.x, enemy.y, radius, enemy.attack === 2 ? 10 : 8, enemy.color, enemy.angle, 1.6, 0.4, [7, 7]);
        if (enemy.attack === 0) {
          const aim = enemy.attackAngle; const reach = Math.hypot(this.width, this.height);
          for (let i = -2; i <= 2; i += 1) dashLine(enemy.x, enemy.y, enemy.x + Math.cos(aim + i * 0.17) * reach, enemy.y + Math.sin(aim + i * 0.17) * reach, [7, 8], enemy.color, 0.22, 1.2);
        }
      } else if (enemy.kind === "chronarch" && enemy.state === "telegraph" && enemy.attack === 1) {
        dashLine(enemy.x, enemy.y, enemy.blinkX, enemy.blinkY, [7, 7], enemy.color, 0.46, 1.8);
        wirePoly(enemy.blinkX, enemy.blinkY, enemy.r * (0.9 + Math.sin(this.clock * 23) * 0.1), 8, "#e6fbff", this.clock * 2.4, 1.7, 0.48, [6, 6]);
      } else if (enemy.kind === "chronarch" && enemy.state === "telegraph") {
        wirePoly(enemy.x, enemy.y, 86 + Math.sin(this.clock * 18) * 8, 12, enemy.color, -enemy.angle, 1.6, 0.38, [7, 7]);
        if (enemy.attack === 0) dashLine(enemy.x, enemy.y, enemy.x + Math.cos(enemy.attackAngle) * 980, enemy.y + Math.sin(enemy.attackAngle) * 980, [8, 8], enemy.color, 0.28, 1.3);
      }
      if ((enemy.kind === "darter" || enemy.kind === "shooter") && enemy.state === "aim") {
        const pulse = 0.25 + Math.sin(this.clock * 25) * 0.15;
        dashLine(enemy.x, enemy.y, enemy.x + Math.cos(enemy.attackAngle) * 900, enemy.y + Math.sin(enemy.attackAngle) * 900, [8, 8], enemy.color, pulse, 1.1);
      } else if (enemy.kind === "hunter" && enemy.state === "aim") {
        const tx = enemy.x + Math.cos(enemy.attackAngle) * 1300;
        const ty = enemy.y + Math.sin(enemy.attackAngle) * 1300;
        dashLine(enemy.x, enemy.y, tx, ty, [12, 7], enemy.color, 0.42 + Math.sin(this.clock * 26) * 0.2, 2);
        dashLine(enemy.x, enemy.y, tx, ty, [12, 7], enemy.color, 0.08, 10);
      } else if (enemy.kind === "tank" && enemy.state === "aim") {
        wirePoly(enemy.x, enemy.y, 65 + Math.sin(this.clock * 12) * 8, 10, enemy.color, this.clock * 1.4, 1.4, 0.36 + Math.sin(this.clock * 20) * 0.15, [5, 7]);
      } else if (enemy.kind === "sniper" && (enemy.state === "aim" || enemy.state === "beam")) {
        const beam = enemy.state === "beam";
        const reach = Math.hypot(this.width, this.height) + 80;
        const tx = enemy.x + Math.cos(enemy.beamAngle) * reach;
        const ty = enemy.y + Math.sin(enemy.beamAngle) * reach;
        if (beam) {
          ctx.setLineDash([]);
          ctx.globalAlpha = 0.52;
          ctx.strokeStyle = enemy.color;
          ctx.lineWidth = 18;
          ctx.beginPath();
          ctx.moveTo(enemy.x, enemy.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.globalAlpha = 0.94;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 6.5;
          ctx.stroke();
          // Electric lightning shimmer along the live sniper beam via Drawing.js.
          neonBolt(enemy.x, enemy.y, enemy.x + Math.cos(enemy.beamAngle) * Math.min(reach, 720), enemy.y + Math.sin(enemy.beamAngle) * Math.min(reach, 720), "#fff2f4", 3, 1.6);
        } else {
          dashLine(enemy.x, enemy.y, tx, ty, [12, 8], enemy.color, 0.28 + Math.sin(this.clock * 30) * 0.16, 1.6);
        }
      } else if (enemy.kind === "boss" && enemy.state === "telegraph") {
        const alpha = 0.32 + Math.sin(this.clock * 24) * 0.15;
        if (enemy.attack === 1) {
          const tx = enemy.x + Math.cos(enemy.attackAngle) * 1400;
          const ty = enemy.y + Math.sin(enemy.attackAngle) * 1400;
          dashLine(enemy.x, enemy.y, tx, ty, [10, 9], enemy.color, alpha, 2);
          dashLine(enemy.x, enemy.y, tx, ty, [10, 9], enemy.color, 0.09, 16);
        } else {
          const radius = (enemy.attack === 3 ? 150 : 88) + Math.sin(this.clock * 12) * 10;
          wirePoly(enemy.x, enemy.y, radius, 12, enemy.color, enemy.angle, 1.8, alpha, [10, 8]);
          if (enemy.attack === 0 || enemy.attack === 2) {
            const count = enemy.attack === 0 ? 12 : 4;
            for (let i = 0; i < count; i += 1) {
              const angle = (i / count) * TAU + enemy.angle;
              dashLine(enemy.x + Math.cos(angle) * enemy.r, enemy.y + Math.sin(angle) * enemy.r, enemy.x + Math.cos(angle) * radius, enemy.y + Math.sin(angle) * radius, [6, 6], enemy.color, alpha * 0.9, 1.4);
            }
          }
        }
      }
    }
    if (this.aimLine && this.touchAimActive && this.status === "playing") {
      const p = this.player;
      dashLine(p.x + Math.cos(p.angle) * 20, p.y + Math.sin(p.angle) * 20, p.x + Math.cos(p.angle) * 440, p.y + Math.sin(p.angle) * 440, [6, 9], this.ship.color, 0.32, 1.1);
    }
    ctx.setLineDash([]);
    ctx.restore();
  }
  drawMines() {
    if (this.mines.length === 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const mine of this.mines) {
      if (mine.dead) continue;
      const urgent = mine.fuse < 1.1;
      const blink = urgent ? 0.55 + Math.sin(this.clock * 32) * 0.4 : 0.72 + Math.sin(this.clock * 8) * 0.2;
      wirePoly(mine.x, mine.y, 44, 12, mine.color, mine.angle * 0.4, 0.9, urgent ? 0.3 * blink : 0.12, [4, 7]);
      neonStar(mine.x, mine.y, mine.r + 2.5, mine.r * 0.48, 6, urgent ? "#fff0c2" : mine.color, mine.angle, 1.4, 0.26, blink, true);
      dot(mine.x, mine.y, 2.8, "#ffffff", blink);
    }
    ctx.restore();
  }
  drawBullets(enemyOnly) {
    const ctx = this.ctx;
    const w = this.width + 24;
    const h = this.height + 24;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const spin = this.clock * 4.2;
    const drawBulletHalo = !(this.touchMode && this.bullets.length > 120);
    for (const bullet of this.bullets) {
      if (bullet.dead || bullet.enemy !== enemyOnly) continue;
      if (bullet.x < -24 || bullet.x > w || bullet.y < -24 || bullet.y > h) continue;
      if (bullet.enemy) {
        const darkSectorAlpha = this.cfg.darkEntities ? 0.22 : 1;
        const hostileColor = this.cfg.darkEntities ? dimColor(bullet.color, 0.34) : bullet.color;
        if (drawBulletHalo) {
          ctx.fillStyle = hostileColor;
          ctx.globalAlpha = 0.2 * darkSectorAlpha;
          ctx.beginPath();
          ctx.arc(bullet.x, bullet.y, bullet.r + 4.8, 0, TAU);
          ctx.fill();
        }
        neonStar(bullet.x, bullet.y, bullet.r * 1.25, bullet.r * 0.55, 4, hostileColor, spin, 0, 0.96 * darkSectorAlpha, darkSectorAlpha, false);
        ctx.fillStyle = this.cfg.darkEntities ? "#343940" : "#ffffff";
        ctx.globalAlpha = 0.82 * darkSectorAlpha;
        ctx.fillRect(bullet.x - 1.2, bullet.y - 1.2, 2.4, 2.4);
      } else {
        const col = bullet.prismatic ? prismaticColor(this.clock, (bullet.x + bullet.y) * 0.01) : bullet.color;
        const heading = Math.atan2(bullet.vy, bullet.vx);
        const stretch = 1 + Math.sqrt(bullet.vx * bullet.vx + bullet.vy * bullet.vy) / 900;
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = bullet.style === "needle" ? bullet.r * 2 : bullet.r * 3;
        ctx.beginPath();
        ctx.moveTo(bullet.x - bullet.vx * 0.022 * stretch, bullet.y - bullet.vy * 0.022 * stretch);
        ctx.lineTo(bullet.x, bullet.y);
        ctx.stroke();
        if (bullet.style === "diamond") neonPoly(bullet.x, bullet.y, bullet.r + 2.2, 4, col, heading, 1.1, 0.58, false);
        else if (bullet.style === "star") neonStar(bullet.x, bullet.y, bullet.r + 3.4, bullet.r + 0.6, 5, col, spin, 1, 0.4, 0.9, false);
        else if (bullet.style === "circle") dot(bullet.x, bullet.y, bullet.r + 1.8, col, 0.9);
        else if (bullet.style === "square") neonPoly(bullet.x, bullet.y, bullet.r + 2, 4, col, spin + Math.PI / 4, 1.1, 0.42, false);
        else if (bullet.style === "bolt") wirePoly(bullet.x, bullet.y, bullet.r + 3.2, 3, col, heading, 1.4, 0.92);
        else if (bullet.style === "ring") neonRing(bullet.x, bullet.y, bullet.r + 0.4, bullet.r + 2.6, 0, TAU, col, 0.88);
        else if (bullet.style === "crescent") neonRing(bullet.x, bullet.y, bullet.r + 0.2, bullet.r + 3, heading - 1.15, heading + 1.15, col, 0.92);
        else if (bullet.style === "needle") {
          ctx.globalAlpha = 0.95;
          ctx.strokeStyle = col;
          ctx.lineWidth = bullet.critical ? 3.2 : 2.1;
          ctx.beginPath();
          ctx.moveTo(bullet.x - bullet.vx * 0.03 * stretch, bullet.y - bullet.vy * 0.03 * stretch);
          ctx.lineTo(bullet.x + Math.cos(heading) * 4, bullet.y + Math.sin(heading) * 4);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = bullet.secondary || "#ffffff";
        ctx.lineWidth = bullet.critical ? 3 : 1.55;
        ctx.beginPath();
        ctx.moveTo(bullet.x - bullet.vx * 0.017, bullet.y - bullet.vy * 0.017);
        ctx.lineTo(bullet.x, bullet.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  drawParticles() {
    if (this.particles.length === 0) return;
    const ctx = this.ctx;
    const w = this.width + 20;
    const h = this.height + 20;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const particle of this.particles) {
      if (particle.x < -20 || particle.x > w || particle.y < -20 || particle.y > h) continue;
      const alpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      if (particle.line) {
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = Math.max(0.6, particle.size * alpha * 0.55);
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(particle.x - particle.vx * 0.035, particle.y - particle.vy * 0.035);
        ctx.stroke();
      } else {
        const r = Math.max(0.4, particle.size * alpha);
        ctx.fillStyle = particle.color;
        ctx.fillRect(particle.x - r, particle.y - r, r * 2, r * 2);
      }
    }
    ctx.restore();
  }
  drawShockwaves() {
    if (this.shockwaves.length === 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const wave of this.shockwaves) {
      const ratio = clamp(wave.life / wave.maxLife, 0, 1);
      const r = Math.max(0.5, wave.r);
      ctx.globalAlpha = ratio * 0.72;
      ctx.strokeStyle = wave.color;
      ctx.lineWidth = wave.width * clamp(ratio, 0.2, 1);
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, r, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }
  drawShards() {
    if (this.shards.length === 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const t4 = this.clock * 4;
    for (const shard of this.shards) {
      if (shard.life < 2 && Math.floor(shard.life * 8) % 2 === 0) continue;
      const sy = shard.y + Math.sin(t4 + shard.angle) * 1.5;
      const shardColor = this.cfg.darkEntities ? dimColor("#5df6ff", 0.32) : "#5df6ff";
      ctx.globalAlpha = this.cfg.darkEntities ? 0.08 : 0.22;
      ctx.fillStyle = shardColor;
      ctx.beginPath();
      ctx.arc(shard.x, sy, 7.5, 0, TAU);
      ctx.fill();
      neonStar(shard.x, sy, 5.4, 2.2, 4, this.cfg.darkEntities ? dimColor("#d9fbff", 0.35) : "#d9fbff", shard.angle, 0, this.cfg.darkEntities ? 0.32 : 0.96, this.cfg.darkEntities ? 0.36 : 1, false);
    }
    ctx.restore();
  }
  drawPickups() {
    if (this.pickups.length === 0) return;
    const ctx = this.ctx;
    const colors = { repair: "#62ffb1", shield: "#75caff", overdrive: "#ffcc66", nova: "#ff70c6" };
    const labels = { repair: "HULL", shield: "SHLD", overdrive: "OVR", nova: "NOVA" };
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.textAlign = "center";
    ctx.font = "700 7px ui-monospace, SFMono-Regular, Menlo, monospace";
    for (const pickup of this.pickups) {
      if (pickup.life < 3 && Math.floor(pickup.life * 8) % 2 === 0) continue;
      const color = this.cfg.darkEntities ? dimColor(colors[pickup.kind], 0.4) : colors[pickup.kind];
      const aura = this.cfg.darkEntities ? 0.075 : 0.22;
      const bob = Math.sin(this.clock * 3.4 + pickup.angle) * 2;
      const x = pickup.x;
      const y = pickup.y + bob;
      glowHalo(x, y, 22, color, aura);
      if (pickup.kind === "overdrive") {
        neonStar(x, y, 13.5, 7, 4, color, pickup.angle, 1.5, 0.14, 0.96, true);
      } else if (pickup.kind === "nova") {
        neonStar(x, y, 13.5, 7.2, 6, color, pickup.angle, 1.5, 0.14, 0.96, true);
      } else {
        neonPoly(x, y, 12.5, pickup.kind === "shield" ? 6 : 4, color, pickup.angle + Math.PI / 4, 1.5, 0.14, true);
      }
      ctx.strokeStyle = this.cfg.darkEntities ? "#596068" : "#ffffff";
      ctx.globalAlpha = this.cfg.darkEntities ? 0.42 : 0.95;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (pickup.kind === "repair") {
        ctx.moveTo(x - 4.5, y);
        ctx.lineTo(x + 4.5, y);
        ctx.moveTo(x, y - 4.5);
        ctx.lineTo(x, y + 4.5);
      } else if (pickup.kind === "shield") {
        ctx.arc(x, y, 4.6, 0, TAU);
      } else if (pickup.kind === "overdrive") {
        ctx.moveTo(x - 3.6, y + 4.2);
        ctx.lineTo(x + 0.6, y - 4.4);
        ctx.lineTo(x + 3.6, y + 4.2);
      } else {
        ctx.moveTo(x - 4, y - 4);
        ctx.lineTo(x + 4, y + 4);
        ctx.moveTo(x + 4, y - 4);
        ctx.lineTo(x - 4, y + 4);
      }
      ctx.stroke();
      ctx.globalAlpha = this.cfg.darkEntities ? 0.38 : 0.85;
      ctx.fillStyle = color;
      if (this.showPickupLabels) ctx.fillText(labels[pickup.kind], x, y + 23);
    }
    ctx.restore();
  }
  drawBossLocator() {
    const boss = this.enemies.find((enemy) => (isBossKind(enemy.kind) || enemy.kind === "hunter") && !enemy.dead && enemy.spawn <= 0);
    if (!boss) return;
    const fog = Math.max(80, (this.cfg.fog ?? 240) + Math.sin(this.clock * 1.6) * 14);
    const dx = boss.x - this.player.x;
    const dy = boss.y - this.player.y;
    if (dx * dx + dy * dy < fog * fog * 0.68) return;
    const angle = Math.atan2(dy, dx);
    const rim = fog - 14;
    const x = clamp(this.player.x + Math.cos(angle) * rim, 30, this.width - 30);
    const y = clamp(this.player.y + Math.sin(angle) * rim, 44, this.height - 30);
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    neonPoly(x, y, 9, 3, boss.color, angle, 1.6, 0.55, true);
    ctx.restore();
  }
  drawTexts() {
    if (this.texts.length === 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const text of this.texts) {
      ctx.globalAlpha = clamp(text.life / text.maxLife, 0, 1);
      ctx.fillStyle = this.cfg.darkEntities ? dimColor(text.color, 0.38) : text.color;
      ctx.font = `700 ${text.size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText(text.text, text.x, text.y);
    }
    ctx.restore();
  }
  drawBanner() {
    if (!this.banner || !this.showBanners || this.status === "gameover") return;
    const ctx = this.ctx;
    const progress = 1 - this.banner.life / this.banner.maxLife;
    const alpha = Math.min(1, this.banner.life * 2, progress * 5);
    const compactScreen = this.width < 720 || this.height < 520;
    const minTop = this.banner.low ? (compactScreen ? 210 : 188) : (compactScreen ? 168 : 138);
    const y = Math.min(this.height * 0.52, Math.max(minTop, this.height * (this.banner.low ? 0.38 : 0.27)));
    const size = this.banner.low ? (this.width < 500 ? 14 : 18) : (this.width < 500 ? 20 : 29);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = "center";
    ctx.fillStyle = this.banner.color;
    ctx.font = `800 ${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(this.banner.title, this.width / 2, y);
    if (this.banner.subtitle) {
      ctx.globalAlpha = alpha * 0.7;
      ctx.fillStyle = "#d7ecf5";
      ctx.font = `500 ${this.width < 500 ? 9 : 12}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText(this.banner.subtitle.toUpperCase(), this.width / 2, y + (this.width < 500 ? 20 : 24));
    }
    ctx.restore();
  }
  drawCrosshair() {
    const ctx = this.ctx;
    const gap = this.mouseDown ? 5 : 8.5;
    const reach = gap + 7.5;
    ctx.save();
    ctx.translate(this.mouseX, this.mouseY);
    ctx.rotate(this.clock * 0.4);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = this.ship.color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const angle = (i * Math.PI) / 2;
      ctx.moveTo(Math.cos(angle) * gap, Math.sin(angle) * gap);
      ctx.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
    }
    ctx.stroke();
    wirePoly(0, 0, gap + 1.5, 4, this.ship.color, Math.PI / 4, 0.75, 0.35);
    dot(0, 0, 1.5, "#ffffff", 0.9);
    ctx.restore();
  }
  drawTouchControls() {
    const ctx = this.ctx;
    const { outerR, innerR, maxPull, knobR } = this.stickMetrics();
    const op = this.joystickOpacity;
    const style = this.joystickStyle;
    const dzR = outerR * this.joystickDeadzone;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 7.5px ui-monospace, SFMono-Regular, Menlo, monospace";
    for (const side of ["left", "right"]) {
      let active;
      this.touches.forEach((stick) => {
        if (stick.side === side) active = stick;
      });
      const rest = this.stickAnchor(side);
      const x = active ? active.startX : rest.x;
      const y = active ? active.startY : rest.y;
      const color = side === "right" ? "#ff70c6" : (this.joystickColor || this.ship.color);
      const accent = side === "right" ? "#ffd6e8" : (this.joystickSecondaryColor || color);
      const baseAlpha = (active ? 0.62 : 0.24) * op;
      if (style === "minimal") {
        neonRing(x, y, outerR - 1.4, outerR, 0, TAU, color, baseAlpha);
      } else if (style === "tactical") {
        neonRing(x, y, outerR - 1.8, outerR, 0, TAU, color, baseAlpha);
        ctx.save();
        ctx.strokeStyle = color;
        ctx.globalAlpha = baseAlpha * 0.9;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i < 4; i += 1) {
          const a = (i * Math.PI) / 2;
          ctx.moveTo(x + Math.cos(a) * (outerR - 8), y + Math.sin(a) * (outerR - 8));
          ctx.lineTo(x + Math.cos(a) * (outerR + 3), y + Math.sin(a) * (outerR + 3));
        }
        ctx.stroke();
        ctx.restore();
      } else {
        neonRing(x, y, outerR - 1.6, outerR, 0, TAU, color, baseAlpha);
        wirePoly(x, y, innerR, 8, color, side === "left" ? this.clock * 0.3 : -this.clock * 0.3, 1, baseAlpha * 0.62);
      }
      // Purchased skins vary the actual control geometry as well as its color.
      const form = this.joystickForm;
      ctx.save(); ctx.strokeStyle = accent; ctx.globalAlpha = baseAlpha * 0.86; ctx.lineWidth = 1.15; ctx.beginPath();
      if (["double-ring", "triple-ring", "target"].includes(form)) {
        const rings = form === "triple-ring" ? 2 : form === "double-ring" ? 1 : 2;
        for (let r = 1; r <= rings; r++) { const radius = outerR * r / (rings + 1); ctx.moveTo(x + radius, y); ctx.arc(x, y, radius, 0, TAU); }
        if (form === "target") { ctx.moveTo(x + outerR * .78, y); ctx.arc(x, y, outerR * .78, 0, TAU); }
      } else if (form === "radar") {
        ctx.moveTo(x + outerR * .78, y); ctx.arc(x, y, outerR * .78, 0, TAU);
        ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(this.clock * .65) * outerR * .82, y + Math.sin(this.clock * .65) * outerR * .82);
        ctx.moveTo(x, y); ctx.arc(x, y, outerR * .48, -Math.PI / 4, Math.PI / 2);
      } else if (form === "spiral") {
        for (let j = 0; j <= 56; j++) { const a = j * .21, radius = outerR * .04 + outerR * .68 * j / 56; const px = x + Math.cos(a) * radius, py = y + Math.sin(a) * radius; j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      } else if (["crosshair", "cross", "sunburst"].includes(form)) {
        const rays = form === "sunburst" ? 12 : form === "cross" ? 8 : 4;
        for (let j = 0; j < rays; j++) { const a = TAU * j / rays; ctx.moveTo(x + Math.cos(a) * outerR * .38, y + Math.sin(a) * outerR * .38); ctx.lineTo(x + Math.cos(a) * outerR * .94, y + Math.sin(a) * outerR * .94); }
        if (form === "crosshair") { ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y); ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3); }
      } else if (["square", "diamond", "hex", "prism", "octagon"].includes(form)) {
        const sides = form === "square" || form === "diamond" ? 4 : form === "hex" ? 6 : form === "prism" ? 3 : 8;
        for (let j = 0; j <= sides; j++) { const a = TAU * j / sides + (form === "diamond" ? Math.PI / 4 : -Math.PI / 2); const px = x + Math.cos(a) * outerR * .76, py = y + Math.sin(a) * outerR * .76; j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        if (form === "prism") { ctx.moveTo(x - outerR * .38, y + outerR * .28); ctx.lineTo(x + outerR * .38, y + outerR * .28); }
      } else if (form === "lattice") {
        for (let j = -1; j <= 1; j++) { ctx.moveTo(x - outerR * .62, y + j * outerR * .34); ctx.lineTo(x + outerR * .62, y + j * outerR * .34); ctx.moveTo(x + j * outerR * .34, y - outerR * .62); ctx.lineTo(x + j * outerR * .34, y + outerR * .62); }
        ctx.moveTo(x, y - outerR * .75); ctx.lineTo(x + outerR * .75, y); ctx.lineTo(x, y + outerR * .75); ctx.lineTo(x - outerR * .75, y); ctx.closePath();
      } else if (form === "circuit") {
        ctx.moveTo(x - outerR * .65, y - outerR * .34); ctx.lineTo(x - outerR * .2, y - outerR * .34); ctx.lineTo(x - outerR * .2, y + outerR * .08); ctx.lineTo(x + outerR * .2, y + outerR * .08); ctx.lineTo(x + outerR * .2, y - outerR * .42); ctx.lineTo(x + outerR * .65, y - outerR * .42);
        ctx.moveTo(x - outerR * .65, y + outerR * .42); ctx.lineTo(x - outerR * .28, y + outerR * .42); ctx.lineTo(x - outerR * .28, y + outerR * .2); ctx.lineTo(x + outerR * .62, y + outerR * .2);
      } else if (form === "bio") {
        ctx.moveTo(x - outerR * .54, y - outerR * .62); ctx.bezierCurveTo(x + outerR * .65, y - outerR * .56, x - outerR * .65, y - outerR * .12, x + outerR * .54, y);
        ctx.bezierCurveTo(x - outerR * .65, y + outerR * .12, x + outerR * .65, y + outerR * .56, x - outerR * .54, y + outerR * .62);
      } else if (form === "wave") {
        ctx.moveTo(x - outerR * .68, y); ctx.quadraticCurveTo(x - outerR * .38, y - outerR * .62, x, y); ctx.quadraticCurveTo(x + outerR * .38, y + outerR * .62, x + outerR * .68, y);
      } else if (form === "chevron") {
        ctx.moveTo(x - outerR * .6, y - outerR * .2); ctx.lineTo(x, y + outerR * .36); ctx.lineTo(x + outerR * .6, y - outerR * .2);
      }
      ctx.stroke(); ctx.restore();
      if (dzR > 3) {
        wirePoly(x, y, dzR, 12, color, 0, 0.9, baseAlpha * 0.48, [3, 4]);
      }
      let knobX = x;
      let knobY = y;
      if (active) {
        const dx = active.x - active.startX;
        const dy = active.y - active.startY;
        const len = Math.max(1, Math.hypot(dx, dy));
        const pull = Math.min(maxPull, len);
        knobX += (dx / len) * pull;
        knobY += (dy / len) * pull;
        if (style === "tactical" && len > dzR) {
          dashLine(x, y, knobX, knobY, [4, 4], color, 0.45 * op, 1.2);
        }
      }
      const knobAlpha = (active ? 0.78 : 0.28) * op;
      if (style === "minimal") {
        dot(knobX, knobY, knobR * 0.88, accent, knobAlpha);
      } else if (style === "tactical") {
        neonRing(knobX, knobY, knobR * 0.52, knobR * 0.95, 0, TAU, accent, knobAlpha);
        dot(knobX, knobY, 2.6, "#ffffff", knobAlpha);
      } else {
        neonPoly(knobX, knobY, knobR, 4, accent, this.clock * 0.8, 1.5, knobAlpha, false);
      }
      if (this.showStickLabels && !active) {
        ctx.globalAlpha = 0.44 * op;
        ctx.fillStyle = color;
        ctx.fillText(side === "left" ? "MOVE" : "AIM", x, y + outerR + 12);
      }
    }
    ctx.restore();
  }
  pointerPosition(event) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
}
export {
  VectorGame
};
