// Vector Strike persistence.
// All player state lives in exactly three localStorage documents:
//   VectorStrike-settings    → preferences, selected protocol, mute, master volume
//   VectorStrike-leaderboard → the local high-score table
//   VectorStrike-data        → callsign, sector progress, hangar unlocks, forge drafts, custom enemies
// Legacy VectorStrike-prefixed keys are migrated once and then pruned on first load.
// Custom enemies share the data document, and each access degrades gracefully when
// storage is unavailable (private browsing / disabled cookies).

export const STORAGE_KEYS = Object.freeze({
  settings: "VectorStrike-settings",
  leaderboard: "VectorStrike-leaderboard",
  data: "VectorStrike-data",
});

const DOC_VERSION = 1;

// Callsign rules live here so the input, the counter, the leaderboard and the
// save-file importer cannot disagree about them. 12 characters, letters and
// digits only -- the name is drawn on the canvas HUD and on every score row, and
// punctuation there reads as noise.
export const CALLSIGN_MAX = 12;
export const CALLSIGN_MIN = 1;
export const CALLSIGN_FALLBACK = "ACE";
// The swatch grid in the callsign picker shows 42 colours: 7 hues x 6 shades.
// Fixed values rather than generated HSL, because a generated set drifts between
// browsers and the swatch grid is laid out by index.
const CALLSIGN_HUES = [
  ["#ff7a9c", "#ff5f87", "#f2456f", "#d92c58", "#b81a44", "#8f0f33"], // rose
  ["#ffb066", "#ff9a45", "#f07f21", "#cf660c", "#a84f00", "#7f3a00"], // amber
  ["#e8ff7a", "#d6f74f", "#b9e02a", "#99be15", "#7a9c0a", "#5c7804"], // lime
  ["#7dffb0", "#4ff79a", "#22dd7d", "#0fbb63", "#07984e", "#03763b"], // green
  ["#6ff0ff", "#38e4ff", "#0fc9ef", "#06a5c9", "#0483a3", "#02627c"], // cyan
  ["#8fa8ff", "#6a8bff", "#4a6bf5", "#2f4fd9", "#1f38b3", "#15268c"], // blue
  ["#d79cff", "#c078ff", "#a254f0", "#8338cf", "#6726a8", "#4d1a80"], // violet
];
export const CALLSIGN_COLORS = Object.freeze(CALLSIGN_HUES.flat());
export const CALLSIGN_COLOR_COUNT = CALLSIGN_COLORS.length;
export const DEFAULT_CALLSIGN_COLOR = "#5df6ff";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function sanitizeCallsign(value, fallback = "") {
  const clean = String(value ?? "").replace(/[^a-z0-9]/gi, "").slice(0, CALLSIGN_MAX).toUpperCase();
  return clean || fallback;
}

export function sanitizeCallsignColor(value, fallback = DEFAULT_CALLSIGN_COLOR) {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  // Accept #rgb as well as #rrggbb; anything else falls back rather than reaching
  // a style attribute as an arbitrary string.
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return HEX_COLOR.test(trimmed) ? trimmed.toLowerCase() : fallback;
}
const LEGACY = {
  prefs: "vectorstrike.settings.v3",
  mode: "vectorstrike.mode.v2",
  muted: "vectorstrike.muted",
  volume: "vectorstrike.volume.v1",
  scores: "vectorstrike.scores.v2",
  scoresOld: "vectorstrike.scores.v1",
  callsign: "vectorstrike.callsign",
  bestWave: "vectorstrike.bestWave",
  ship: "vectorstrike.ship",
  shop: "vectorstrike.shop.v1",
  draft: "vectorstrike.forgeDraft.v1",
  preset: "vectorstrike.forgePreset.v1",
};

const clamp01 = (value) => Math.max(0, Math.min(1, value));

/* ------------------------------------------------------------------ */
/* Low-level safe access                                              */
/* ------------------------------------------------------------------ */
// Storage failures used to be swallowed here without a word: a full or blocked localStorage
// meant progress stopped saving and nothing anywhere said so. They are recorded and reported
// once per session instead (see reportStorageFailure).
let storageBroken = false;

export function storageFailureReported() {
  return storageBroken;
}

function reportStorageFailure(error) {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent("vs:storage-failure", { detail: { error: String(error && error.message || error) } }));
  } catch { /* no CustomEvent: nothing else to try */ }
}

function rawGet(key) {
  try { return localStorage.getItem(key); } catch (error) {
    reportStorageFailure(error);
    return null;
  }
}
function rawSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch (error) {
    if (!storageBroken) { storageBroken = true; reportStorageFailure(error); }
    return false;
  }
}
function parse(raw, fallback) {
  if (raw === null || raw === undefined) return fallback;
  try {
    const value = JSON.parse(raw);
    return value === null || value === undefined ? fallback : value;
  } catch {
    return raw; // legacy keys that stored bare strings
  }
}
function legacy(key, fallback) {
  return parse(rawGet(key), fallback);
}

export function storageAvailable() {
  try {
    const probe = "__vs_probe__";
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
    return true;
  } catch (error) {
    reportStorageFailure(error);
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Document shapes                                                    */
/* ------------------------------------------------------------------ */
function defaultSettingsDoc() {
  return { v: DOC_VERSION, prefs: {}, mode: "survival", muted: false, volume: 0.8 };
}
function defaultLeaderboardDoc() {
  return { v: DOC_VERSION, scores: [] };
}
function defaultDataDoc() {
  return {
    v: DOC_VERSION,
    callsign: "",
    callsignColor: DEFAULT_CALLSIGN_COLOR,
    bestWave: 0,
    ship: "vector",
    shop: null,
    achievements: { unlocked: [] },
    customEnemies: [],
    forgeDraft: null,
    forgePreset: null,
    creditsGranted: false,
  };
}

function normalizeScores(entries) {
  if (!Array.isArray(entries)) return [];
  return entries
    .filter((entry) => entry && typeof entry === "object" && Number.isFinite(entry.score) && entry.score > 0)
    .map((entry) => ({
      id: String(entry.id || `${entry.date || "legacy"}-${Math.random().toString(36).slice(2, 6)}`),
      name: sanitizeCallsign(entry.name, CALLSIGN_FALLBACK),
      color: sanitizeCallsignColor(entry.color),
      score: Math.round(entry.score),
      wave: Math.max(1, Math.round(Number(entry.wave) || 1)),
      kills: Math.max(0, Math.round(Number(entry.kills) || 0)),
      mode: typeof entry.mode === "string" ? entry.mode : "survival",
      ship: typeof entry.ship === "string" ? entry.ship : "vector",
      date: typeof entry.date === "string" ? entry.date : new Date().toISOString(),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 50);
}

function sanitizeSettings(doc) {
  const base = defaultSettingsDoc();
  if (!doc || typeof doc !== "object") return base;
  if (doc.prefs && typeof doc.prefs === "object" && !Array.isArray(doc.prefs)) base.prefs = { ...doc.prefs };
  if (typeof doc.mode === "string") base.mode = doc.mode;
  base.muted = doc.muted === true;
  const volume = Number(doc.volume);
  base.volume = Number.isFinite(volume) ? clamp01(volume) : 0.8;
  return base;
}

const CUSTOM_ENEMY_BEHAVIORS = new Set(["pursue", "charge", "guard", "leech", "weave", "bounce", "orbit", "sentry"]);
function normalizeCustomEnemies(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  for (const item of list.slice(0, 40)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const id = String(item.id || "").trim().toLowerCase();
    const name = String(item.name || item.label || "").trim().replace(/\s+/g, " ").slice(0, 32);
    const hp = Number(item.hp); const speed = Number(item.speed); const radius = Number(item.r ?? item.radius);
    const score = Number(item.score); const sides = Math.floor(Number(item.sides ?? item.meshSides));
    const color = String(item.color || "").toLowerCase();
    const behavior = String(item.behavior || "pursue");
    if (!/^[a-z][a-z0-9-]{1,31}$/.test(id) || seen.has(id) || name.length < 2) continue;
    if (!Number.isFinite(hp) || hp < 1 || hp > 1000 || !Number.isFinite(speed) || speed < 10 || speed > 420) continue;
    if (!Number.isFinite(radius) || radius < 6 || radius > 52 || !Number.isFinite(score) || score < 10 || score > 10000) continue;
    if (!Number.isFinite(sides) || sides < 3 || sides > 12 || !HEX_COLOR.test(color) || !CUSTOM_ENEMY_BEHAVIORS.has(behavior)) continue;
    seen.add(id);
    result.push({ id, name, label: name, hp, speed, r: radius, color, score, sides, behavior, threat: Math.round((hp / 4 + speed / 80 + radius / 16) * 10) / 10, custom: true });
  }
  return result;
}

function sanitizeData(doc) {
  const base = defaultDataDoc();
  if (!doc || typeof doc !== "object") return base;
  if (typeof doc.callsign === "string") base.callsign = sanitizeCallsign(doc.callsign);
  base.callsignColor = sanitizeCallsignColor(doc.callsignColor);
  const wave = Number(doc.bestWave);
  base.bestWave = Number.isFinite(wave) ? Math.max(0, Math.floor(wave)) : 0;
  if (typeof doc.ship === "string") base.ship = doc.ship;
  if (doc.shop && typeof doc.shop === "object") base.shop = doc.shop;
  const unlockedAchievements = doc.achievements?.unlocked;
  if (Array.isArray(unlockedAchievements)) base.achievements = { unlocked: [...new Set(unlockedAchievements.filter((id) => typeof id === "string" && /^[a-z0-9-]{1,48}$/i.test(id)))] };
  base.customEnemies = normalizeCustomEnemies(doc.customEnemies);
  if (doc.forgeDraft && typeof doc.forgeDraft === "object") base.forgeDraft = doc.forgeDraft;
  if (doc.forgePreset && typeof doc.forgePreset === "object") base.forgePreset = doc.forgePreset;
  base.creditsGranted = doc.creditsGranted === true;
  return base;
}

/* ------------------------------------------------------------------ */
/* One-time migration + owned-key cleanup                            */
/* ------------------------------------------------------------------ */
let migrated = false;
const LEGACY_ARCHIVE_FLAG = "vectorstrike.shop.archiveMigrated.v1";
const OLD_ENEMY_REGISTRY_KEY = "VectorStrike-enemy-api-v1";

function pruneGameSaveKeys() {
  try {
    const keep = new Set(Object.values(STORAGE_KEYS));
    const remove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || keep.has(key)) continue;
      if (/^vectorstrike/i.test(key) || /^vs[_-]enemy[_-]api/i.test(key)) remove.push(key);
    }
    for (const key of remove) localStorage.removeItem(key);
    return true;
  } catch (error) {
    if (!storageBroken) { storageBroken = true; reportStorageFailure(error); }
    return false;
  }
}

function migrateOnce() {
  if (migrated) return;
  migrated = true;

  // Snapshot legacy values first. Removing obsolete keys before writing the new documents
  // frees quota so a nearly-full localStorage can still keep the migrated save.
  const currentSettingsRaw = rawGet(STORAGE_KEYS.settings);
  const currentBoardRaw = rawGet(STORAGE_KEYS.leaderboard);
  const currentDataRaw = rawGet(STORAGE_KEYS.data);
  const oldValues = Object.fromEntries(Object.values(LEGACY).map((key) => [key, rawGet(key)]));
  const oldArchiveFlag = rawGet(LEGACY_ARCHIVE_FLAG);
  const oldEnemyRaw = rawGet(OLD_ENEMY_REGISTRY_KEY);

  const settingsSource = parse(currentSettingsRaw, null);
  let settingsDoc = sanitizeSettings(settingsSource);
  if (currentSettingsRaw === null) {
    const prefs = parse(oldValues[LEGACY.prefs], null);
    if (prefs && typeof prefs === "object" && !Array.isArray(prefs)) settingsDoc.prefs = prefs;
    const mode = parse(oldValues[LEGACY.mode], null);
    if (typeof mode === "string") settingsDoc.mode = mode;
    settingsDoc.muted = parse(oldValues[LEGACY.muted], false) === true;
    const volume = Number(parse(oldValues[LEGACY.volume], 0.8));
    settingsDoc.volume = Number.isFinite(volume) ? clamp01(volume) : 0.8;
  }

  const currentBoard = parse(currentBoardRaw, null);
  let scoreEntries = Array.isArray(currentBoard) ? currentBoard : currentBoard?.scores;
  if (!Array.isArray(scoreEntries)) {
    scoreEntries = parse(oldValues[LEGACY.scores], null);
    if (!Array.isArray(scoreEntries)) scoreEntries = parse(oldValues[LEGACY.scoresOld], []);
  }
  const leaderboardDoc = { v: DOC_VERSION, scores: normalizeScores(scoreEntries) };

  const dataSource = parse(currentDataRaw, null);
  const dataDoc = sanitizeData(dataSource);
  if (currentDataRaw === null) {
    const callsign = parse(oldValues[LEGACY.callsign], "");
    if (typeof callsign === "string") dataDoc.callsign = sanitizeCallsign(callsign);
    const wave = Number(parse(oldValues[LEGACY.bestWave], 0));
    dataDoc.bestWave = Number.isFinite(wave) ? Math.max(0, Math.floor(wave)) : 0;
    const ship = parse(oldValues[LEGACY.ship], "vector");
    if (typeof ship === "string") dataDoc.ship = ship;
    const shop = parse(oldValues[LEGACY.shop], null);
    if (shop && typeof shop === "object") dataDoc.shop = shop;
    const draft = parse(oldValues[LEGACY.draft], null);
    if (draft && typeof draft === "object") dataDoc.forgeDraft = draft;
    const preset = parse(oldValues[LEGACY.preset], null);
    if (preset && typeof preset === "object") dataDoc.forgePreset = preset;
    dataDoc.creditsGranted = oldArchiveFlag !== null;
  } else if (dataSource?.creditsGranted === undefined && oldArchiveFlag !== null) {
    dataDoc.creditsGranted = true;
  }
  const oldEnemies = parse(oldEnemyRaw, []);
  dataDoc.customEnemies = normalizeCustomEnemies([
    ...(Array.isArray(dataDoc.customEnemies) ? dataDoc.customEnemies : []),
    ...(Array.isArray(oldEnemies) ? oldEnemies : []),
  ]);
  dataDoc.v = DOC_VERSION;

  pruneGameSaveKeys();
  rawSet(STORAGE_KEYS.settings, JSON.stringify(sanitizeSettings(settingsDoc)));
  rawSet(STORAGE_KEYS.leaderboard, JSON.stringify(leaderboardDoc));
  rawSet(STORAGE_KEYS.data, JSON.stringify(sanitizeData(dataDoc)));
}

/* ------------------------------------------------------------------ */
/* Document read / write                                              */
/* ------------------------------------------------------------------ */
export function loadSettingsDoc() {
  migrateOnce();
  return sanitizeSettings(parse(rawGet(STORAGE_KEYS.settings), null));
}
export function saveSettingsDoc(partial) {
  const doc = loadSettingsDoc();
  if (partial && typeof partial === "object") {
    if (partial.prefs && typeof partial.prefs === "object") doc.prefs = { ...doc.prefs, ...partial.prefs };
    if (typeof partial.mode === "string") doc.mode = partial.mode;
    if (typeof partial.muted === "boolean") doc.muted = partial.muted;
    if (Number.isFinite(partial.volume)) doc.volume = clamp01(partial.volume);
  }
  doc.v = DOC_VERSION;
  return rawSet(STORAGE_KEYS.settings, JSON.stringify(doc));
}
export function replaceSettingsDoc(doc) {
  const clean = sanitizeSettings(doc);
  return rawSet(STORAGE_KEYS.settings, JSON.stringify(clean));
}

export function loadLeaderboardDoc() {
  migrateOnce();
  const doc = parse(rawGet(STORAGE_KEYS.leaderboard), null);
  return { v: DOC_VERSION, scores: normalizeScores(doc && typeof doc === "object" ? doc.scores : []) };
}
export function saveLeaderboardDoc(doc) {
  const clean = { v: DOC_VERSION, scores: normalizeScores(doc && typeof doc === "object" ? doc.scores : []) };
  return rawSet(STORAGE_KEYS.leaderboard, JSON.stringify(clean));
}

export function loadDataDoc() {
  migrateOnce();
  return sanitizeData(parse(rawGet(STORAGE_KEYS.data), null));
}
export function saveDataDoc(partial) {
  const doc = loadDataDoc();
  if (partial && typeof partial === "object") Object.assign(doc, partial);
  doc.v = DOC_VERSION;
  return rawSet(STORAGE_KEYS.data, JSON.stringify(sanitizeData(doc)));
}
export function replaceDataDoc(doc) {
  return rawSet(STORAGE_KEYS.data, JSON.stringify(sanitizeData(doc)));
}

/* ------------------------------------------------------------------ */
/* Leaderboard API                                                    */
/* ------------------------------------------------------------------ */
export function loadScores() {
  return loadLeaderboardDoc().scores;
}

export function saveRun(stats, name, color) {
  const doc = loadLeaderboardDoc();
  const previous = doc.scores;
  const safeScore = Number.isFinite(stats?.score) ? Math.max(0, Math.round(stats.score)) : 0;
  const safeWave = Math.max(1, Math.round(Number(stats?.wave) || 1));
  const safeKills = Math.max(0, Math.round(Number(stats?.kills) || 0));
  const isBest = previous.length === 0 || safeScore > previous[0].score;
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: sanitizeCallsign(name, CALLSIGN_FALLBACK),
    color: sanitizeCallsignColor(color),
    score: safeScore,
    wave: safeWave,
    kills: safeKills,
    mode: typeof stats?.mode === "string" ? stats.mode : "survival",
    ship: typeof stats?.ship === "string" ? stats.ship : "vector",
    date: new Date().toISOString(),
  };
  const scores = [...previous, entry].sort((a, b) => b.score - a.score).slice(0, 50);
  saveLeaderboardDoc({ scores });
  saveDataDoc({ bestWave: Math.max(loadBestWave(), safeWave) });
  return { scores, isBest, entry };
}

export function clearLeaderboard() {
  saveLeaderboardDoc({ scores: [] });
  return [];
}

/* ------------------------------------------------------------------ */
/* Data API (callsign / progress / forge)                             */
/* ------------------------------------------------------------------ */
export function loadName() {
  return loadDataDoc().callsign;
}

export function randomCallsign() {
  // Three glyphs were fine when the limit was three; with twelve to fill, a short
  // random name reads as a bug. These are space-opera handles, not dictionary words.
  const handles = [
    "VECTOR", "NOVA", "RAZOR", "ECHO", "ORBIT", "PULSE", "COMET", "APEX", "RIFT", "HALO",
    "QUASAR", "ONYX", "VIPER", "ZENITH", "AURORA", "KESTREL", "TALON", "CIPHER", "MERIDIAN",
    "PHOTON", "RELIC", "SABLE", "TEMPEST", "VESPER", "WRAITH", "ZEPHYR", "ARCLIGHT", "BOLT",
  ];
  const handle = handles[Math.floor(Math.random() * handles.length)];
  const suffix = Math.floor(Math.random() * 90) + 10;
  return `${handle}${suffix}`.slice(0, CALLSIGN_MAX);
}

export function saveName(name) {
  const clean = sanitizeCallsign(name);
  if (clean) saveDataDoc({ callsign: clean });
  return clean;
}

export function loadNameColor() {
  return sanitizeCallsignColor(loadDataDoc().callsignColor);
}

export function saveNameColor(color) {
  const clean = sanitizeCallsignColor(color);
  saveDataDoc({ callsignColor: clean });
  return clean;
}

export function loadShip() {
  return loadDataDoc().ship;
}

export function saveShip(id) {
  if (typeof id === "string" && id) saveDataDoc({ ship: id });
}

export function loadBestWave() {
  return loadDataDoc().bestWave;
}

export function saveBestWave(wave) {
  const value = Math.max(0, Math.floor(Number(wave) || 0));
  saveDataDoc({ bestWave: value });
  return value;
}

export function loadForgeDraft() {
  return loadDataDoc().forgeDraft;
}

export function saveForgeDraft(draft) {
  return saveDataDoc({ forgeDraft: draft && typeof draft === "object" ? draft : null });
}

export function loadForgePreset() {
  return loadDataDoc().forgePreset;
}

export function saveForgePreset(preset) {
  return saveDataDoc({ forgePreset: preset && typeof preset === "object" ? preset : null });
}

/* ------------------------------------------------------------------ */
/* Settings API (mute / mode / volume)                                */
/* ------------------------------------------------------------------ */
export function loadMuted() {
  return loadSettingsDoc().muted;
}

export function saveMuted(muted) {
  return saveSettingsDoc({ muted: muted === true });
}

export function loadSelectedMode() {
  return loadSettingsDoc().mode;
}

export function saveSelectedMode(mode) {
  if (typeof mode === "string" && mode) saveSettingsDoc({ mode });
}

export function loadVolume() {
  return loadSettingsDoc().volume;
}

export function saveVolume(volume) {
  return saveSettingsDoc({ volume: clamp01(Number(volume) || 0) });
}

/* ------------------------------------------------------------------ */
/* Backup / restore / report                                          */
/* ------------------------------------------------------------------ */
export function exportAllData() {
  return {
    app: "VectorStrike",
    exportedAt: new Date().toISOString(),
    keys: { ...STORAGE_KEYS },
    settings: loadSettingsDoc(),
    leaderboard: loadLeaderboardDoc(),
    data: loadDataDoc(),
  };
}

export function importAllData(payload) {
  if (!payload || typeof payload !== "object") return { ok: false, message: "Invalid save file." };
  const hasDoc = payload.settings || payload.leaderboard || payload.data;
  if (!hasDoc) return { ok: false, message: "No VectorStrike data found in file." };
  if (payload.settings) replaceSettingsDoc(payload.settings);
  if (payload.leaderboard) saveLeaderboardDoc(payload.leaderboard);
  if (payload.data) replaceDataDoc(payload.data);
  return { ok: true, message: "Save data restored." };
}

function byteSize(key) {
  const raw = rawGet(key);
  return raw === null ? 0 : raw.length * 2; // UTF-16 characters in localStorage
}

export function storageReport() {
  migrateOnce();
  const settings = loadSettingsDoc();
  const leaderboard = loadLeaderboardDoc();
  const data = loadDataDoc();
  const rows = [
    { key: STORAGE_KEYS.settings, bytes: byteSize(STORAGE_KEYS.settings), summary: `${Object.keys(settings.prefs || {}).length} preferences` },
    { key: STORAGE_KEYS.leaderboard, bytes: byteSize(STORAGE_KEYS.leaderboard), summary: `${leaderboard.scores.length} score${leaderboard.scores.length === 1 ? "" : "s"}` },
    { key: STORAGE_KEYS.data, bytes: byteSize(STORAGE_KEYS.data), summary: `Sector ${String(data.bestWave).padStart(2, "0")} · ${data.shop && Array.isArray(data.shop.owned?.ships) ? data.shop.owned.ships.length : 0} ships` },
  ];
  const totalBytes = rows.reduce((sum, row) => sum + row.bytes, 0);
  return { available: storageAvailable(), rows, totalBytes };
}
