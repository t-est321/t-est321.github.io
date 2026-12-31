// EnemyAPI.js — validated custom-enemy registry, test harness, mesh builder, and error log.
// The game imports this as a separate module; third-party/editor code can also use window.EnemyAPI.
// Custom definitions share VectorStrike-data so the game keeps only its three approved save keys.
import { loadDataDoc, saveDataDoc } from "./storage.js";
const ALLOWED_BEHAVIORS = new Set(["pursue", "charge", "guard", "leech", "weave", "bounce", "orbit", "sentry"]);
const ID_RE = /^[a-z][a-z0-9-]{1,31}$/;

export const BUILTIN_ENEMIES = Object.freeze([
  { id: "lancer", name: "LANCER", label: "Lancer", hp: 5, speed: 124, r: 16, color: "#ffb052", score: 390, sides: 5, behavior: "charge", threat: 3.3, description: "Telegraphs, then surges through the lane in a committed dash." },
  { id: "bastion", name: "BASTION", label: "Bastion", hp: 13, speed: 43, r: 24, color: "#64c9ff", score: 720, sides: 8, behavior: "guard", threat: 5.2, description: "A plated anchor that shrugs off part of each direct hit." },
  { id: "leech", name: "LEECH", label: "Leech", hp: 4, speed: 106, r: 14, color: "#bf70ff", score: 410, sides: 6, behavior: "leech", threat: 3.5, description: "Closes in and restores a little hull when it makes contact." },
  { id: "weaver", name: "WEAVER", label: "Weaver", hp: 6, speed: 72, r: 18, color: "#52e9c2", score: 530, sides: 7, behavior: "weave", threat: 4.5, description: "Holds a curved orbit and periodically fires a aimed pair." },
  { id: "ricochet", name: "RICOCHET", label: "Ricochet", hp: 3, speed: 148, r: 12, color: "#ff6f9e", score: 330, sides: 4, behavior: "bounce", threat: 3.0, description: "Skims the arena edge and rebounds into new attack angles." },
]);

class EnemyErrorLogger {
  constructor(limit = 100) { this.limit = limit; this.entries = []; this.listeners = new Set(); }
  log(level, message, context = {}) {
    const entry = Object.freeze({
      at: new Date().toISOString(),
      level: ["info", "warn", "error"].includes(level) ? level : "error",
      message: String(message || "Unknown EnemyAPI error").slice(0, 240),
      context: context && typeof context === "object" ? { ...context } : {},
    });
    this.entries.push(entry);
    if (this.entries.length > this.limit) this.entries.splice(0, this.entries.length - this.limit);
    for (const listener of this.listeners) {
      try { listener(entry); } catch { /* logger listeners must not break enemy tests */ }
    }
    if (typeof window !== "undefined" && typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent("vs:enemy-api-log", { detail: entry }));
    }
    return entry;
  }
  error(message, context) { return this.log("error", message, context); }
  warn(message, context) { return this.log("warn", message, context); }
  info(message, context) { return this.log("info", message, context); }
  subscribe(listener) {
    if (typeof listener !== "function") throw new TypeError("EnemyAPI logger subscription needs a function");
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  list() { return this.entries.map((entry) => ({ ...entry, context: { ...entry.context } })); }
  clear() { this.entries.length = 0; }
}

function cleanId(value) {
  return String(value || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);
}

function finite(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export class EnemyRegistry {
  constructor({ storage = true } = {}) {
    this.logger = new EnemyErrorLogger();
    this.storageEnabled = storage;
    this.builtins = new Map(BUILTIN_ENEMIES.map((enemy) => [enemy.id, Object.freeze({ ...enemy })]));
    this.custom = new Map();
    if (storage) this.restore();
  }

  validate(input, { allowBuiltin = false } = {}) {
    const problems = [];
    if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, problems: ["Enemy definition must be an object."], value: null };
    const name = String(input.name || input.label || "").trim().replace(/\s+/g, " ").slice(0, 32);
    const id = cleanId(input.id || name);
    if (name.length < 2) problems.push("Name must be at least 2 characters.");
    if (!ID_RE.test(id)) problems.push("ID must be 2–32 lowercase letters, digits, or hyphens and start with a letter.");
    if (this.builtins.has(id) && !allowBuiltin) problems.push("That ID is reserved for a built-in enemy.");
    const hp = finite(input.hp, NaN);
    const speed = finite(input.speed, NaN);
    const r = finite(input.r ?? input.radius, NaN);
    const score = finite(input.score, 250);
    const sides = Math.floor(finite(input.sides ?? input.meshSides, 5));
    const color = String(input.color || "").trim();
    const behavior = String(input.behavior || "pursue");
    if (!Number.isFinite(hp) || hp < 1 || hp > 1000) problems.push("HP must be between 1 and 1000.");
    if (!Number.isFinite(speed) || speed < 10 || speed > 420) problems.push("Speed must be between 10 and 420.");
    if (!Number.isFinite(r) || r < 6 || r > 52) problems.push("Radius must be between 6 and 52.");
    if (!Number.isFinite(score) || score < 10 || score > 10000) problems.push("Score must be between 10 and 10000.");
    if (sides < 3 || sides > 12) problems.push("Mesh sides must be between 3 and 12.");
    if (!/^#[0-9a-f]{6}$/i.test(color)) problems.push("Color must be a six-digit hex value such as #5df6ff.");
    if (!ALLOWED_BEHAVIORS.has(behavior)) problems.push(`Unsupported behavior: ${behavior}.`);
    if (problems.length) return { ok: false, problems, value: null };
    return {
      ok: true,
      problems: [],
      value: Object.freeze({ id, name, label: name, hp, speed, r, color: color.toLowerCase(), score, sides, behavior, threat: Math.round((hp / 4 + speed / 80 + r / 16) * 10) / 10, custom: true }),
    };
  }

  register(input, { persist = true, replace = false } = {}) {
    const result = this.validate(input);
    if (!result.ok) {
      this.logger.error(result.problems.join(" "), { operation: "register", id: input?.id || input?.name || "" });
      return { ok: false, problems: result.problems, enemy: null };
    }
    const current = this.custom.get(result.value.id);
    if (!current && this.custom.size >= 40) {
      const message = "Custom enemy registry is full (40 definitions). Remove one before adding another.";
      this.logger.error(message, { operation: "register", id: result.value.id });
      return { ok: false, problems: [message], enemy: null };
    }
    if (current && !replace) {
      const message = `Enemy ID “${result.value.id}” already exists.`;
      this.logger.error(message, { operation: "register", id: result.value.id });
      return { ok: false, problems: [message], enemy: current };
    }
    this.custom.set(result.value.id, result.value);
    if (persist) this.save();
    this.logger.info(current ? "Custom enemy updated." : "Custom enemy registered.", { id: result.value.id });
    return { ok: true, problems: [], enemy: { ...result.value } };
  }

  create(input, options) { return this.register(input, options); }
  createCustomEnemy(input, options) { return this.register(input, options); }
  get(id) {
    const enemy = this.custom.get(String(id)) || this.builtins.get(String(id));
    return enemy ? { ...enemy } : null;
  }
  list({ includeBuiltins = true } = {}) {
    return [
      ...(includeBuiltins ? [...this.builtins.values()] : []),
      ...this.custom.values(),
    ].map((enemy) => ({ ...enemy }));
  }
  builtInDefinitions() { return [...this.builtins.values()].map((enemy) => ({ ...enemy })); }
  customDefinitions() { return [...this.custom.values()].map((enemy) => ({ ...enemy })); }
  remove(id) {
    const key = String(id || "");
    if (!this.custom.has(key)) {
      this.logger.warn("Only registered custom enemies can be removed.", { id: key });
      return false;
    }
    this.custom.delete(key);
    this.save();
    this.logger.info("Custom enemy removed.", { id: key });
    return true;
  }

  createMesh(definition, radius = null) {
    const def = typeof definition === "string" ? this.get(definition) : definition;
    const validation = this.validate({ ...def, id: def?.id || "mesh-check" });
    // Built-in IDs are reserved by validate(); their trusted frozen definitions may skip ID checks.
    const trustedBuiltin = def && this.builtins.has(def.id);
    if (!def || (!validation.ok && !trustedBuiltin)) {
      const problems = validation.problems.length ? validation.problems : ["Unknown enemy definition."];
      this.logger.error(problems.join(" "), { operation: "mesh", id: def?.id || "" });
      return { ok: false, vertices: [], sides: 0, color: "#ffffff", error: problems.join(" ") };
    }
    const sides = Math.max(3, Math.min(12, Math.floor(finite(def.sides, 5))));
    const r = Math.max(4, Math.min(64, finite(radius, def.r)));
    const vertices = Array.from({ length: sides }, (_, i) => {
      const angle = -Math.PI / 2 + (i / sides) * Math.PI * 2;
      return Object.freeze({ x: Number((Math.cos(angle) * r).toFixed(3)), y: Number((Math.sin(angle) * r).toFixed(3)) });
    });
    return { ok: true, vertices, sides, radius: r, color: def.color };
  }

  test(input) {
    const checked = this.validate(input, { allowBuiltin: this.builtins.has(String(input?.id || "")) });
    if (!checked.ok) {
      this.logger.error("Enemy test rejected invalid definition.", { operation: "test", errors: checked.problems });
      return { ok: false, errors: [...checked.problems], mesh: null, sample: null };
    }
    const mesh = this.createMesh(checked.value);
    const sample = {
      kind: checked.value.id,
      spawnHp: checked.value.hp,
      maxSpeed: checked.value.speed,
      collisionDiameter: checked.value.r * 2,
      behavior: checked.value.behavior,
    };
    const errors = [];
    if (!mesh.ok || mesh.vertices.length !== checked.value.sides) errors.push("Mesh generation did not return the expected vertices.");
    if (mesh.vertices.some((v) => !Number.isFinite(v.x) || !Number.isFinite(v.y))) errors.push("Mesh contains a non-finite vertex.");
    if (errors.length) this.logger.error(errors.join(" "), { operation: "test", id: checked.value.id });
    else this.logger.info("Enemy validation and mesh smoke test passed.", { id: checked.value.id, vertices: mesh.vertices.length });
    return { ok: errors.length === 0, errors, mesh, sample };
  }

  save() {
    if (!this.storageEnabled) return true;
    try {
      const ok = saveDataDoc({ customEnemies: [...this.custom.values()] });
      if (!ok) this.logger.error("Could not persist custom enemies; they remain active for this session.", { operation: "storage" });
      return ok;
    } catch (error) {
      this.logger.error("Could not persist custom enemies; they remain active for this session.", { operation: "storage", error: String(error?.message || error) });
      return false;
    }
  }

  restore() {
    let list;
    try { list = loadDataDoc().customEnemies; }
    catch (error) {
      this.logger.warn("Custom enemy storage could not be read.", { operation: "restore", error: String(error?.message || error) });
      return false;
    }
    if (!Array.isArray(list)) { this.logger.error("Saved custom enemy data must be an array.", { operation: "restore" }); return false; }
    for (const item of list.slice(0, 40)) {
      const result = this.register(item, { persist: false });
      if (!result.ok) this.logger.warn("Skipped an invalid saved enemy definition.", { id: item?.id || "" });
    }
    return true;
  }
}

export const EnemyAPI = new EnemyRegistry();

// Small named-function surface for scripts that prefer imports over the singleton methods.
export function defineEnemy(definition, options) { return EnemyAPI.register(definition, options); }
export function testEnemy(definition) { return EnemyAPI.test(definition); }
export function createEnemyMesh(definition, radius) { return EnemyAPI.createMesh(definition, radius); }
export function logEnemyError(message, context) { return EnemyAPI.logger.error(message, context); }

if (typeof window !== "undefined") {
  try { Object.defineProperty(window, "EnemyAPI", { configurable: true, value: EnemyAPI }); }
  catch { window.EnemyAPI = EnemyAPI; }
}

