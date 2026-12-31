// actions.js — Action handlers: run lifecycle, settings, shop, editor, clipboard.

import { $, SHIP_MAP, applyDocumentPreferences, clamp, copy, defaultSettings, engine, formatNumber, music, overlay, persistEditor, sanitizeEditor, settings, shop, state, unlocked } from "./core.js";
import { announce, persistSettings, toast } from "./feedback.js";
import { EDITOR_KINDS } from "./editor.js";
import { resetTicker } from "./hud.js";
import { gradeRank, runPlacement } from "./overlays.js";
import { render } from "./render.js";
import { uiAudio } from "./audio.js";
import { BOSS_CYCLE, MODES, MODE_LABELS, isBossKind } from "./modes.js";
import { clearLeaderboard, loadForgePreset, saveBestWave, saveForgePreset, saveMuted, saveSelectedMode } from "./storage.js";


/* ------------------------------------------------------------------ */
/* Actions                                                            */
/* ------------------------------------------------------------------ */
function openModal(name) {
  if (music.preview && name !== "settings") {
    music.stop();
    resumeAmbienceAfterPreview();
  }
  if (state.status === "playing") engine.pause();
  if (name === "shop") {
    state.shopPreview = { ...shop.equipped };
  }
  state.confirmQuit = false;
  state.confirmReset = null;
  // Remember what had focus so closing the panel puts the caret back on the
  // button that opened it; without this, closing a modal dropped focus to <body>
  // and the next Tab restarted from the top of the page.
  state.modalReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  state.modal = name;
  render();
  requestAnimationFrame(() => {
    const dialog = overlay.querySelector('[role="dialog"]');
    if (dialog) {
      if (!dialog.hasAttribute("tabindex")) dialog.setAttribute("tabindex", "-1");
      dialog.focus({ preventScroll: true });
    }
  });
}

// Auditions stop when a modal closes; the menu theme used to stay dead afterwards.
function resumeAmbienceAfterPreview() {
  if (!settings.musicEnabled || state.muted) return;
  if (state.status === "menu" || state.status === "gameover") music.play({ menu: true });
}

function closeModal() {
  const wasPreviewing = music.preview;
  if (wasPreviewing) music.stop();
  const returnTo = state.modalReturnFocus;
  state.modal = null;
  state.confirmQuit = false;
  state.confirmReset = null;
  state.modalReturnFocus = null;
  render();
  if (wasPreviewing) resumeAmbienceAfterPreview();
  // Restoring focus is what makes a modal feel like a layer rather than a page
  // change; the element can be gone if the screen re-rendered, hence the guard.
  if (returnTo && returnTo.isConnected) {
    requestAnimationFrame(() => { try { returnTo.focus({ preventScroll: true }); } catch { /* detached */ } });
  }
}

function startPractice() {
  state.modal = null;
  state.hudMountedStyle = "";
  state.hudRefs = null;
  state.lastDashPct = -1;
  state.lastRun = null;
  state.hud = null;
  state.hudKey = "";
  state.recordToasted = false;
  state.lastHighlight = null;
  state.isBest = false;
  state.newUnlocks = [];
  state.prevBest = state.scores[0]?.score ?? 0;
  state.runMode = "relay";
  state.customWaves = null;
  resetTicker();
  engine.start("relay", { ship: state.selectedShip, bullet: shop.equipped.bullets, trail: shop.equipped.trails, best: state.prevBest });
  toast("Relay Rush active. Clear sectors for shields and overdrive.");
}

function startRun() {
  if (music.preview) music.stop();
  const mode = MODES.find((entry) => entry.id === state.selectedMode) || MODES[0];
  if (!unlocked(mode)) { toast("That protocol is still locked. Reach a deeper sector."); return; }
  state.modal = null;
  state.hudMountedStyle = "";
  state.hudRefs = null;
  state.lastDashPct = -1;
  const top = state.scores[0]?.score ?? 0;
  state.lastRun = null;
  state.hud = null;
  state.hudKey = "";
  state.recordToasted = false;
  state.lastHighlight = null;
  state.isBest = false;
  state.newUnlocks = [];
  state.prevBest = top;
  state.runMode = mode.id;
  state.customWaves = null;
  resetTicker();
  engine.start(mode.id, { ship: state.selectedShip, bullet: shop.equipped.bullets, trail: shop.equipped.trails, best: top });
}

function startCustom() {
  if (music.preview) music.stop();
  const waves = state.editor.waves.slice(0, state.editor.count).map((wave) => ({
    boss: isBossKind(wave.boss) ? wave.boss : wave.boss ? "boss" : false,
    enemies: Object.fromEntries(Object.entries(wave.enemies).filter(([, count]) => Number(count) > 0)),
  }));
  if (waves.every((wave) => !wave.boss && Object.keys(wave.enemies).length === 0)) {
    waves[0].enemies = { chaser: 3 };
  }
  persistEditor();
  state.modal = null;
  state.hudMountedStyle = "";
  state.hudRefs = null;
  state.lastDashPct = -1;
  state.customWaves = waves;
  state.runMode = "custom";
  state.lastRun = null;
  state.hud = null;
  state.hudKey = "";
  state.recordToasted = false;
  state.isBest = false;
  state.prevBest = state.scores[0]?.score ?? 0;
  state.newUnlocks = [];
  resetTicker();
  engine.start("custom", { ship: state.selectedShip, bullet: shop.equipped.bullets, trail: shop.equipped.trails, customWaves: waves, best: state.prevBest });
}

function restartRun() {
  if (music.preview) music.stop();
  state.modal = null;
  state.hudMountedStyle = "";
  state.hudRefs = null;
  state.lastDashPct = -1;
  state.confirmQuit = false;
  state.lastRun = null;
  state.hud = null;
  state.hudKey = "";
  state.recordToasted = false;
  state.lastHighlight = null;
  state.isBest = false;
  state.newUnlocks = [];
  state.prevBest = state.scores[0]?.score ?? 0;
  // Always restart with fresh options so live record detection compares against the newest best.
  resetTicker();
  engine.start(state.runMode, {
    ship: state.selectedShip,
    bullet: shop.equipped.bullets,
    trail: shop.equipped.trails,
    customWaves: state.runMode === "custom" ? state.customWaves ?? undefined : undefined,
    best: state.prevBest,
  });
}

function returnMenu() {
  state.modal = null;
  state.upgrades = [];
  state.lastRun = null;
  state.confirmQuit = false;
  engine.toMenu();
  render();
}

function toggleBillboard() {
  settings.hudStyle = settings.hudStyle === "billboard" ? "modern" : "billboard";
  applyDocumentPreferences();
  state.hudKey = "";
  uiAudio.select();
  render();
  announce(settings.hudStyle === "billboard" ? "Billboard display on" : "Modern display on");
  toast(settings.hudStyle === "billboard" ? "Billboard display on. Press B to switch back." : "Modern display on.");
}

function setHudStyle(style) {
  if (style !== "billboard" && style !== "modern") return;
  if (settings.hudStyle === style) return;
  toggleBillboard();
}

function toggleMute() {
  state.muted = !state.muted;
  saveMuted(state.muted);
  persistSettings();
  engine.setMuted(state.muted);
  uiAudio.setMuted(state.muted);
  // Keep the music bus level in sync even if the player is only paused between waves.
  music.setMuted(state.muted);
  if (state.muted) {
    music.pause();
  } else if (settings.musicEnabled) {
    // Resume whatever was appropriate for the current screen. This used to restart only during
    // combat, so unmuting from the menu or the pause screen left the soundtrack silent.
    uiAudio.resume();
    if (state.status === "playing" || state.status === "menu" || state.status === "gameover") {
      music.play({ menu: state.status !== "playing" });
    }
  }
  if (!state.muted) { uiAudio.resume(); uiAudio.select(); }
  render();
  toast(state.muted ? "Audio muted." : "Audio online.");
}

const NEW_SWITCH_LABELS = {
  uiSounds: "Interface sounds",
  showBanners: "Sector banners",
  lowPower: "Performance mode",
  compactHud: "Compact HUD",
  clickBursts: "Background click pulses",
  showEnemyHealthBars: "Enemy health bars",
  showPickupLabels: "Pickup labels",
  showAimReticle: "Aim reticle",
  screenShake: "Screen shake",
  backgroundStars: "Starfield",
  arenaGrid: "Arena grid",
  arenaFrame: "Arena frame",
};

function toggleSetting(key) {
  if (key === "sound") { toggleMute(); return; }
  if (!(key in defaultSettings)) return;
  settings[key] = !settings[key];
  if (key === "reducedMotion" && settings[key]) { settings.effects = false; settings.animatedBg = false; }
  // applyDocumentPreferences() pushes `enabled` into the player, so the immediate play/pause for
  // the music switch has to come *after* it (it used to run first and play() bailed on !enabled).
  applyDocumentPreferences();
  if (key === "musicEnabled") {
    if (settings.musicEnabled && !state.muted) {
      uiAudio.resume();
      music.play({ menu: state.status !== "playing" });
    } else if (!settings.musicEnabled) {
      music.pause();
    }
  }
  render();
  if (NEW_SWITCH_LABELS[key]) toast(`${NEW_SWITCH_LABELS[key]} ${settings[key] ? "on" : "off"}.`);
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("Fullscreen is unavailable in this browser.");
  }
}

function resetArchive() {
  if (state.confirmReset !== "archive") { state.confirmReset = "archive"; render(); toast("Tap Clear again to erase the archive."); return; }
  state.scores = clearLeaderboard();
  state.lastHighlight = null;
  state.isBest = false;
  state.confirmReset = null;
  render();
  toast("Local score archive cleared. Sector progress kept.");
}

function resetProgress() {
  if (state.confirmReset !== "progress") { state.confirmReset = "progress"; render(); toast("Tap Reset again to relock advanced protocols."); return; }
  state.bestWave = saveBestWave(0);
  const lockedSelection = MODES.find((mode) => mode.id === state.selectedMode);
  if (lockedSelection && !unlocked(lockedSelection)) {
    state.selectedMode = "survival";
    saveSelectedMode("survival");
  }
  state.confirmReset = null;
  render();
  toast("Sector progress reset. Advanced protocols relocked.");
}

function copyResult() {
  const run = state.lastRun;
  if (!run) return;
  const placement = runPlacement();
  const text = `VECTOR STRIKE — ${MODE_LABELS[run.mode] ?? run.mode} [GRADE ${gradeRank(run)}]\nShip: ${SHIP_MAP[run.ship]?.name ?? run.ship} · ${run.completed ? "SURVIVED" : "KIA"}\nScore: ${formatNumber(run.score)} · Sector ${run.wave} · ${run.kills} kills${placement >= 0 ? ` · Local #${placement + 1}` : ""}\nBest chain ${run.maxCombo} · ${run.shots > 0 ? Math.round(run.hits / run.shots * 100) : 0}% accuracy`;
  const done = () => toast("Result copied to clipboard.");
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done).catch(() => toast("Clipboard unavailable."));
  else {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); done(); } catch { toast("Clipboard unavailable."); }
    area.remove();
  }
}

/* Editor actions */
function editWave(index, mutate) {
  const wave = copy(state.editor.waves[index] ?? { boss: false, enemies: {} });
  mutate(wave);
  state.editor.waves[index] = wave;
  persistEditor();
  render();
}

function editorSetKind(index, kind, delta) {
  editWave(index, (wave) => {
    const current = wave.enemies[kind] ?? 0;
    const next = clamp(current + delta, 0, 12);
    if (next > 0) wave.enemies[kind] = next;
    else delete wave.enemies[kind];
  });
}

function editorRandomize() {
  const kinds = EDITOR_KINDS.map((entry) => entry.kind);
  state.editor.waves = Array.from({ length: 10 }, (_, index) => {
    if (index >= state.editor.count) return { boss: false, enemies: {} };
    const total = 2 + Math.floor(Math.random() * 6) + index;
    const enemies = {};
    for (let i = 0; i < total; i += 1) {
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      enemies[kind] = Math.min(12, (enemies[kind] ?? 0) + 1);
    }
    return { boss: Math.random() < 0.22 + index * 0.04 ? BOSS_CYCLE[Math.floor(Math.random() * BOSS_CYCLE.length)] : false, enemies };
  });
  persistEditor();
  render();
  toast("Protocol randomized.");
}

function savePreset() {
  saveForgePreset(copy(state.editor));
  render();
  toast("Protocol preset saved on this device.");
}

function loadPreset() {
  const preset = loadForgePreset();
  if (!preset || !Array.isArray(preset.waves)) { toast("No saved preset yet."); return; }
  state.editor = sanitizeEditor(preset);
  persistEditor();
  render();
  toast("Preset loaded into the forge.");
}

export { closeModal, copyResult, editWave, editorRandomize, editorSetKind, loadPreset, openModal, resetArchive, resetProgress, restartRun, returnMenu, savePreset, setHudStyle, startCustom, startPractice, startRun, toggleBillboard, toggleFullscreen, toggleMute, toggleSetting };
