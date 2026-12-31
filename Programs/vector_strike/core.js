// core.js — Shared state and singletons: settings, shop, engine, music, DOM mounts.
// Every other module imports from here, so it must stay free of screen/UI code.

import { announce, persistSettings, syncMusicPreferences, toast } from "./feedback.js";
import { eligibleAchievements } from "./achievements.js";
import { pushTicker, renderHud, syncDash } from "./hud.js";
import { markMusicTrackSelection, updateMusicDisplay } from "./tools.js";
import { render } from "./render.js";
import { VectorGame } from "./engine.js";
import { uiAudio } from "./audio.js";
import { MUSIC_TRACKS, MusicPlayer } from "./music.js";
import { MODES, MODE_LABELS, isBossKind } from "./modes.js";
import { SHIPS } from "./ships.js";
import { SHOP_CATALOG, SHOP_KEYS, SHOP_SHIPS, awardPoints, equippedItem, loadShop, saveShop } from "./shop.js";
import { loadBestWave, loadDataDoc, loadForgeDraft, loadMuted, loadName, loadNameColor, loadScores, loadSelectedMode, loadSettingsDoc, loadShip, randomCallsign, saveDataDoc, saveForgeDraft, saveName, saveNameColor, saveRun, saveSettingsDoc, storageAvailable } from "./storage.js";


const SHIP_MAP = Object.fromEntries(SHOP_SHIPS.map((ship) => [ship.id, ship]));
const SHOP_TABS = ["all", ...SHOP_KEYS];
const SHOP_SECTION_META = {
  ships: { title: "SHIPS", subtitle: "Playable frames with unique hulls & stats", accent: "#5df6ff" },
  bullets: { title: "BULLETS", subtitle: "Cosmetic projectile shapes & hues", accent: "#ffcc66" },
  trails: { title: "TRAILS", subtitle: "Cosmetic engine wakes & thruster FX", accent: "#ff70c6" },
  interfaces: { title: "INTERFACE COLORS", subtitle: "Colorways for your command display", accent: "#76a4ff" },
  joysticks: { title: "JOYSTICK STYLES", subtitle: "Touch controller finishes and shapes", accent: "#55edaa" },
};

/* ------------------------------------------------------------------ */
/* Safe local helpers                                                  */
/* ------------------------------------------------------------------ */
const $ = (selector, root = document) => root.querySelector(selector);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const copy = (value) => JSON.parse(JSON.stringify(value));
const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const formatNumber = (value) => Number(value || 0).toLocaleString();
const formatTime = (seconds) => {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
};
const formatCountdown = (seconds) => {
  const total = Math.max(0, Math.ceil(Number(seconds) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
const formatDateSafe = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString();
};

const formatBytes = (bytes) => {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  return `${(value / 1024).toFixed(value < 10240 ? 1 : 0)} KB`;
};

/* ------------------------------------------------------------------ */
/* Settings, storage and app state                                     */
/* ------------------------------------------------------------------ */
const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const coarseQuery = window.matchMedia("(pointer: coarse)");
const defaultSettings = {
  autoPause: true,
  effects: !reduceQuery.matches,
  aimAssist: coarseQuery.matches,
  showFps: false,
  highContrast: false,
  reducedMotion: reduceQuery.matches,
  hudStyle: "modern",
  flashFx: true,
  animatedBg: !reduceQuery.matches,
  clickBursts: true,
  showEnemyHealthBars: false,
  showPickupLabels: true,
  showAimReticle: true,
  screenShake: true,
  backgroundStars: true,
  arenaGrid: true,
  arenaFrame: true,
  damageNumbers: true,
  uiSounds: true,
  showBanners: true,
  lowPower: false,
  compactHud: false,
  musicEnabled: true,
  musicAutoNext: true,
  musicVolume: 0.62,
  musicTrack: "signal",
  joystickScale: 1,
  joystickOpacity: 0.78,
  joystickDeadzone: 0.1,
  joystickSensitivity: 1,
  joystickCurve: "smooth",
  joystickMode: "floating",
  joystickStyle: "vector",
  joystickMarginX: 28,
  joystickMarginY: 32,
  dashPosition: "center",
  swapSticks: false,
  autoFireTouch: true,
  doubleTapDash: true,
  aimLine: false,
  showStickLabels: true,
  haptics: true,
  alwaysShowSticks: false,
  readableText: false,     // larger minimum text size throughout the UI
  stickyToasts: false,     // toasts stay until replaced instead of fading
};
const settingsDoc = loadSettingsDoc();
const storedSettings = settingsDoc.prefs;
const settings = { ...defaultSettings, ...(storedSettings && typeof storedSettings === "object" ? storedSettings : {}) };
settings.uiSounds = settings.uiSounds !== false;
settings.showBanners = settings.showBanners !== false;
settings.lowPower = settings.lowPower === true;
settings.compactHud = settings.compactHud === true;
settings.musicEnabled = settings.musicEnabled !== false;
settings.musicAutoNext = settings.musicAutoNext !== false;
settings.musicVolume = clamp(Number.isFinite(Number(settings.musicVolume)) ? Number(settings.musicVolume) : 0.62, 0, 1);
if (!MUSIC_TRACKS.some((track) => track.id === settings.musicTrack)) settings.musicTrack = MUSIC_TRACKS[0].id;
if (!settings.uiSounds) uiAudio.setUiSounds(false);
settings.joystickScale = clamp(Number(settings.joystickScale) || 1, 0.65, 1.45);
settings.joystickOpacity = clamp(Number(settings.joystickOpacity) || 0.78, 0.2, 1);
settings.joystickDeadzone = clamp(Number.isFinite(Number(settings.joystickDeadzone)) ? Number(settings.joystickDeadzone) : 0.1, 0, 0.3);
settings.joystickSensitivity = clamp(Number(settings.joystickSensitivity) || 1, 0.6, 1.8);
settings.joystickCurve = ["linear", "smooth", "snappy"].includes(settings.joystickCurve) ? settings.joystickCurve : "smooth";
settings.joystickMode = ["floating", "fixed"].includes(settings.joystickMode) ? settings.joystickMode : "floating";
settings.joystickStyle = ["vector", "minimal", "tactical"].includes(settings.joystickStyle) ? settings.joystickStyle : "vector";
for (const key of ["clickBursts", "showPickupLabels", "showAimReticle", "screenShake", "backgroundStars", "arenaGrid", "arenaFrame"]) settings[key] = settings[key] !== false;
settings.showEnemyHealthBars = settings.showEnemyHealthBars === true;
settings.joystickMarginX = clamp(Number.isFinite(Number(settings.joystickMarginX)) ? Number(settings.joystickMarginX) : 28, 12, 84);
settings.joystickMarginY = clamp(Number.isFinite(Number(settings.joystickMarginY)) ? Number(settings.joystickMarginY) : 32, 12, 96);
settings.dashPosition = ["left", "center", "right"].includes(settings.dashPosition) ? settings.dashPosition : "center";
settings.swapSticks = settings.swapSticks === true;
settings.autoFireTouch = settings.autoFireTouch !== false;
settings.doubleTapDash = settings.doubleTapDash !== false;
settings.aimLine = settings.aimLine === true;
settings.showStickLabels = settings.showStickLabels !== false;
settings.haptics = settings.haptics !== false;
settings.alwaysShowSticks = settings.alwaysShowSticks === true;

const storedName = loadName();
const shop = loadShop();
const dataDoc = loadDataDoc();
if (!dataDoc.creditsGranted) {
  // One-time credit: every archived score converts to Hangar points (1 pt per 20 score).
  const bonus = Math.floor(loadScores().reduce((sum, entry) => sum + entry.score, 0) / 20);
  if (bonus > 0) { shop.points += bonus; saveShop(shop); }
  saveDataDoc({ creditsGranted: true });
}
const legacyShip = loadShip();
if (SHIPS.some((ship) => ship.id === legacyShip) && !shop.owned.ships.includes(legacyShip)) { shop.owned.ships.push(legacyShip); shop.equipped.ships = legacyShip; saveShop(shop); }
const state = {
  status: "menu",
  hud: null,
  upgrades: [],
  scores: loadScores(),
  name: storedName || randomCallsign(),
  nameColor: loadNameColor(),
  namePaletteOpen: false,     // the 42-swatch callsign colour grid is collapsed until asked for
  selectedShip: shop.equipped.ships,
  selectedMode: "survival",
  bestWave: loadBestWave(),
  muted: loadMuted(),
  volume: Number.isFinite(settingsDoc.volume) ? settingsDoc.volume : 0.8,
  storageOk: storageAvailable(),
  lastRun: null,
  lastHighlight: null,
  isBest: false,
  prevBest: 0,
  newUnlocks: [],
  runMode: "survival",
  customWaves: null,
  modal: null,
  archiveFilter: "all",
  shopCategory: "all",
  shopInspectCategory: "ships",
  shopFilter: "all",
  shopSort: "price-asc",
  shopSearch: "",
  shopOverdrive: false,
  shopPreview: { ...shop.equipped },
  earnedPoints: 0,
  newAchievements: [],
  confirmQuit: false,
  confirmReset: null,
  modalReturnFocus: null,     // element to refocus when the open panel closes
  editor: loadDraft(),
  countRaf: 0,
  toastTimer: 0,
  hudKey: "",
  fpsTimer: 0,
  recordToasted: false,
  ticker: [],
  tickerVersion: 0,
  lastTickerWave: 0,
  lastTickerBoss: null,
  lastMilestone: 0,
  lowHullNoted: false,
  tutorialStep: 0,
  hudMountedStyle: "",
  hudRefs: null,
  lastTickerRendered: -1,
  lastComboShown: 0,
  lastDashPct: -1,
  lastPauseToast: 0,
};
saveName(state.name);

const unlocked = (mode) => mode.unlockWave === 0 || state.bestWave >= mode.unlockWave;
const savedMode = loadSelectedMode();
if (savedMode && (MODE_LABELS[savedMode] || savedMode === "custom")) {
  const match = MODES.find((mode) => mode.id === savedMode);
  state.selectedMode = match && unlocked(match) ? savedMode : "survival";
}

const canvas = $("#game");
const hudMount = $("#hud");
const overlay = $("#overlay");
const systemMount = $("#system");
const toastEl = $("#toast");
const touchDash = $("#touch-dash");
// Declared before any top-level call into applyDocumentPreferences(): it is read from
// syncMusicPreferences(), which that flow calls during boot (a later `let` threw a TDZ error).
// Wrapped in a holder: syncMusicPreferences() lives in ui/feedback.js and must not reassign
// an imported binding. Property writes on the holder are legal across modules.
const musicPrefsCache = { track: null, enabled: null, autoNext: null, volume: null };
const music = new MusicPlayer((snapshot) => {
  if (settings.musicTrack !== snapshot.track.id) {
      settings.musicTrack = snapshot.track.id;
      // Keep the diff cache in step, otherwise a later configure() would see a "change" back to
      // the previous track and cut the auto-advanced song off.
      musicPrefsCache.track = snapshot.track.id;
    saveSettingsDoc({ prefs: { musicTrack: snapshot.track.id } });
    // The track list lives in the settings markup and was never refreshed on auto-advance.
    markMusicTrackSelection(snapshot.track.id);
  }
  updateMusicDisplay(snapshot);
});
let activeWidget = null;
let activeWidgetKind = "";
function stopActiveWidget() {
  if (activeWidget && typeof activeWidget.stop === "function") activeWidget.stop();
  activeWidget = null;
  activeWidgetKind = "";
}
// render.js mounts the preview widgets; it must not reassign these imported bindings.
function beginActiveWidget(kind, widget) {
  activeWidget = widget;
  activeWidgetKind = kind;
  return widget;
}

const engine = new VectorGame(canvas, {
  onState(status) {
    state.status = status;
    if (status === "playing") {
      if (settings.musicEnabled) music.play({ menu: false });
    } else if (status === "paused" || status === "upgrade") {
      music.pause();
    } else if (status === "menu" || status === "gameover") {
      // Menu ambience: keep the soundtrack alive (ducked) instead of killing it until the next run.
      if (settings.musicEnabled && !state.muted) music.play({ menu: true });
      else music.pause();
    }
    document.body.classList.toggle("in-combat", status === "playing");
    if (status !== "paused") state.confirmQuit = false;
    announce({
      playing: "Combat started",
      paused: "Simulation paused",
      upgrade: "Sector secured. Choose a ship modification.",
      gameover: "Run ended",
      menu: "Main menu",
    }[status] || status);
    render();
    syncDash();
  },
  onHud(hud) {
    state.hud = hud;
    pushTicker(hud);
    renderHud();
    syncDash();
    if (hud.newBest && !state.recordToasted) {
      state.recordToasted = true;
      toast("New local record — keep flying.");
      announce("New local record");
    }
  },
  onUpgrade(options) {
    state.upgrades = options;
    render();
  },
  onGameOver(stats) {
    const oldBest = state.bestWave;
    state.lastRun = stats;
    // Custom Forge runs do not mint Hangar points. A forged protocol can be three sectors of one
    // chaser, which is score by arithmetic rather than by play, and letting it pay out made the
    // Hangar shop a grind of trivial runs instead of a reward for flying. Custom runs still
    // archive to the leaderboard with their own filter; they simply do not pay.
    state.earnedPoints = stats.score > 0 && stats.mode !== "custom"
      ? awardPoints(shop, stats.score)
      : 0;
    state.newAchievements = [];
    if (stats.mode !== "custom") {
      const data = loadDataDoc();
      const unlocked = Array.isArray(data.achievements?.unlocked) ? data.achievements.unlocked : [];
      const ordinaryAchievements = eligibleAchievements(stats, unlocked, { roundPointsBeforeCache: 0 }).filter((achievement) => achievement.id !== "cache-404");
      const ordinaryReward = ordinaryAchievements.reduce((sum, achievement) => sum + achievement.reward, 0);
      // Cache 404 tests the round's score conversion plus other newly earned achievement
      // rewards, but not its own +404 reward. This avoids a circular self-qualifying payout.
      const roundPointsBeforeCache = state.earnedPoints + ordinaryReward;
      const cacheAchievement = eligibleAchievements(stats, unlocked, { roundPointsBeforeCache }).find((achievement) => achievement.id === "cache-404");
      state.newAchievements = cacheAchievement ? [...ordinaryAchievements, cacheAchievement] : ordinaryAchievements;
      if (state.newAchievements.length) {
        const reward = state.newAchievements.reduce((sum, achievement) => sum + achievement.reward, 0);
        shop.points += reward;
        saveShop(shop);
        saveDataDoc({ achievements: { unlocked: [...new Set([...unlocked, ...state.newAchievements.map((achievement) => achievement.id)])] } });
        state.earnedPoints += reward;
        const first = state.newAchievements[0];
        toast(`Achievement unlocked: ${first.name}${state.newAchievements.length > 1 ? ` +${state.newAchievements.length - 1}` : ""} · +${reward} pts`);
      }
    }
    state.prevBest = state.scores[0]?.score ?? 0;
    if (stats.score > 0) {
      const saved = saveRun(stats, state.name, state.nameColor);
      state.scores = saved.scores;
      state.isBest = saved.isBest;
      state.lastHighlight = saved.entry.id;
    } else {
      state.isBest = false;
      state.lastHighlight = null;
    }
    state.bestWave = loadBestWave();
    state.newUnlocks = MODES.filter((mode) => mode.unlockWave > oldBest && mode.unlockWave <= state.bestWave);
    render();
  },
});
engine.setMuted(state.muted);
engine.setOptions(settings);
uiAudio.setMuted(state.muted);
// Deferred to the microtask queue: applyDocumentPreferences() calls back into persistSettings()
// in feedback.js, and in a cycle that helper can run before core has finished initialising its
// own `state`. Running it after the current module evaluation is enough to see every binding.
queueMicrotask(applyDocumentPreferences);
function applyDocumentPreferences() {
  document.documentElement.classList.toggle("reduce-motion", Boolean(settings.reducedMotion));
  document.documentElement.classList.toggle("high-contrast", Boolean(settings.highContrast));
  document.documentElement.classList.toggle("compact-hud", Boolean(settings.compactHud));
  // Readable text is a class rather than a media query because it is a game
  // setting: the stylesheet scales every below-11px rule up from it.
  document.documentElement.classList.toggle("readable-text", Boolean(settings.readableText));
  document.documentElement.classList.toggle("click-bursts-off", !settings.clickBursts || settings.reducedMotion);
  document.body.dataset.hud = settings.hudStyle === "billboard" ? "billboard" : "modern";
  const palette = equippedItem(shop, "interfaces");
  for (const [token, value] of Object.entries(palette.colors || {})) {
    document.documentElement.style.setProperty(`--${token}`, value);
    if (["cyan", "pink", "green", "gold"].includes(token) && /^#[0-9a-f]{6}$/i.test(value)) {
      const hex = value.slice(1);
      document.documentElement.style.setProperty(`--${token}-rgb`, `${parseInt(hex.slice(0,2),16)}, ${parseInt(hex.slice(2,4),16)}, ${parseInt(hex.slice(4,6),16)}`);
    }
  }
  const stickSkin = equippedItem(shop, "joysticks");
  settings.joystickStyle = stickSkin.style || "vector";
  document.body.dataset.dashPos = settings.dashPosition || "center";
  document.body.classList.toggle("always-sticks", Boolean(settings.alwaysShowSticks));
  document.documentElement.style.setProperty("--joy-bottom", `${settings.joystickMarginY}px`);
  document.documentElement.style.setProperty("--joy-side", `${settings.joystickMarginX}px`);
  uiAudio.setUiSounds(settings.uiSounds);
  persistSettings();
  syncMusicPreferences();
  if (settings.musicEnabled && state.status === "playing") music.play({ menu: false });
  engine.setOptions({
    lowPower: settings.lowPower,
    showBanners: settings.showBanners,
    showEnemyHealthBars: settings.showEnemyHealthBars,
    showPickupLabels: settings.showPickupLabels,
    showAimReticle: settings.showAimReticle,
    screenShake: settings.screenShake,
    backgroundStars: settings.backgroundStars,
    arenaGrid: settings.arenaGrid,
    arenaFrame: settings.arenaFrame,
    joystickScale: settings.joystickScale,
    joystickOpacity: settings.joystickOpacity,
    joystickDeadzone: settings.joystickDeadzone,
    joystickSensitivity: settings.joystickSensitivity,
    joystickCurve: settings.joystickCurve,
    joystickMode: settings.joystickMode,
    joystickStyle: settings.joystickStyle,
    joystickColor: stickSkin.color,
    joystickSecondaryColor: stickSkin.secondary,
    joystickForm: stickSkin.form,
    joystickMarginX: settings.joystickMarginX,
    joystickMarginY: settings.joystickMarginY,
    swapSticks: settings.swapSticks,
    autoFireTouch: settings.autoFireTouch,
    doubleTapDash: settings.doubleTapDash,
    aimLine: settings.aimLine,
    showStickLabels: settings.showStickLabels,
    haptics: settings.haptics,
    alwaysShowSticks: settings.alwaysShowSticks,
    autoPause: settings.autoPause,
    aimAssist: settings.aimAssist,
    showFps: settings.showFps,
    highContrast: settings.highContrast,
    effects: settings.effects,
    flashFx: settings.flashFx,
    animatedBg: settings.animatedBg,
    damageNumbers: settings.damageNumbers,
  });
}

function persistEditor() {
  state.editor.count = clamp(state.editor.count, 1, 10);
  state.editor.waves = state.editor.waves.slice(0, 10);
  saveForgeDraft(state.editor);
}

function sanitizeEditor(draft, fallbackCount = 5) {
  const fallback = { count: clamp(fallbackCount, 1, 10), waves: Array.from({ length: 10 }, () => ({ boss: false, enemies: {} })) };
  if (!draft || !Array.isArray(draft.waves)) return fallback;
  const waves = Array.from({ length: 10 }, (_, index) => {
    const wave = draft.waves[index];
    if (!wave || typeof wave !== "object") return { boss: false, enemies: {} };
    const enemies = {};
    for (const kind of ["chaser", "darter", "wasp", "shooter", "orbiter", "splitter", "bomber", "mender", "tank", "sniper"]) {
      const count = Number(wave.enemies?.[kind]);
      if (Number.isFinite(count) && count > 0) enemies[kind] = clamp(Math.floor(count), 0, 12);
    }
    const boss = isBossKind(wave.boss) ? wave.boss : wave.boss === true ? "boss" : false;
    return { boss, enemies };
  });
  return { count: clamp(Number(draft.count) || fallbackCount, 1, 10), waves };
}

function loadDraft() {
  return sanitizeEditor(loadForgeDraft());
}

export { $, SHIP_MAP, SHOP_SECTION_META, SHOP_TABS, activeWidget, activeWidgetKind, applyDocumentPreferences, beginActiveWidget, canvas, clamp, copy, defaultSettings, engine, escapeHTML, formatBytes, formatCountdown, formatDateSafe, formatNumber, formatTime, hudMount, music, musicPrefsCache, overlay, persistEditor, sanitizeEditor, settings, shop, state, stopActiveWidget, systemMount, toastEl, touchDash, unlocked };
