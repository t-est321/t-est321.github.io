// tools.js — Settings, shop, joystick tuning, codex, tutorial and archive screens.

import { $, SHOP_SECTION_META, SHOP_TABS, activeWidget, activeWidgetKind, applyDocumentPreferences, canvas, clamp, copy, defaultSettings, engine, escapeHTML, formatBytes, formatNumber, music, overlay, settings, shop, state } from "./core.js";
import { changedSettingsCount, icon, toast } from "./feedback.js";
import { FILTER_LABELS, filteredScores, modeBest, scoreRows } from "./scores.js";
import { glyph } from "./editor.js";
import { render } from "./render.js";
import { uiAudio } from "./audio.js";
import { MUSIC_TRACKS, formatMusicTime } from "./music.js";
import { ACHIEVEMENTS } from "./achievements.js";
import { MODES } from "./modes.js";
import { drawStatus } from "./draw.js";
import { SHIPS, shipPolygonPoints, shipStatMetrics } from "./ships.js";
import { RARITY_LABELS, RARITY_ORDER, SHOP_CATALOG, SHOP_KEYS, countAffordable, equippedItem } from "./shop.js";
import { STORAGE_KEYS, exportAllData, importAllData, loadDataDoc, storageReport } from "./storage.js";


/* ------------------------------------------------------------------ */
/* Tools: settings, codex, archive                                   */
/* ------------------------------------------------------------------ */
// One authoritative list of the bindings, rendered into the settings sheet and
// keyed off `?` so the help lives where the keys do rather than in the codex.
const SHORTCUTS = Object.freeze([
  { keys: "WASD", what: "Move the ship" },
  { keys: "Mouse", what: "Aim and fire" },
  { keys: "Shift", what: "Phase dash" },
  { keys: "P", what: "Pause / resume" },
  { keys: "R", what: "Restart after a run" },
  { keys: "M", what: "Mute all audio" },
  { keys: "B", what: "Switch HUD style" },
  { keys: "H", what: "Open the tutorial" },
  { keys: "?", what: "This shortcut sheet" },
  { keys: "F", what: "Fullscreen" },
  { keys: "1-6", what: "Shop categories" },
  { keys: "Esc", what: "Close the open panel" },
]);

function settingRow(key, title, description, value = settings[key]) {
  return `<div class="setting-row"><div><strong>${title}</strong><small>${description}</small></div><button type="button" role="switch" aria-checked="${Boolean(value)}" aria-label="${title}" class="switch ${value ? "switch--on" : ""}" data-action="toggle-setting" data-key="${key}"><i></i></button></div>`;
}

function checkboxRow(key, title, description, value = settings[key]) {
  const id = `chk-${key}`;
  return `<label class="setting-row setting-row--check" for="${id}"><div><strong>${title}</strong><small>${description}</small></div><span class="checkbox-wrap"><input id="${id}" type="checkbox" class="setting-checkbox" data-check="${key}" ${value ? "checked" : ""} /><span class="checkbox-box" aria-hidden="true"></span></span></label>`;
}

function settingGroup(title, rows, badge) {
  return `<div class="setting-group"><span>${title} <b>${badge ?? rows.length}</b></span>${rows.join("")}</div>`;
}

function musicSettingsMarkup() {
  const snapshot = music.snapshot();
  return `<div class="setting-group music-group"><span>ORIGINAL SOUNDTRACK <b>${MUSIC_TRACKS.length} TRACKS</b></span>
    ${settingRow("musicEnabled", "Background music", "Original score in combat, plus a quieter theme on the menu.", settings.musicEnabled)}
    ${settingRow("musicAutoNext", "Auto-play next track", "Continue through all ${MUSIC_TRACKS.length} tracks, then return to track 1. Off loops the current track.", settings.musicAutoNext)}
    <div class="setting-row setting-row--wrap"><div><strong>Music volume</strong><small>Independent of combat effects. Master volume and mute still apply.</small></div>
      <span class="volume-wrap"><input id="music-volume" type="range" min="0" max="100" step="1" value="${Math.round(settings.musicVolume * 100)}" aria-label="Music volume" /><b id="music-volume-readout">${Math.round(settings.musicVolume * 100)}%</b></span>
    </div>
    <div class="music-list" role="radiogroup" aria-label="Music track">
      ${MUSIC_TRACKS.map((track, index) => `<button type="button" role="radio" aria-checked="${track.id === settings.musicTrack}" class="music-track ${track.id === settings.musicTrack ? "music-track--selected" : ""}" style="--track-color:${track.color}" data-action="music-select" data-value="${track.id}">
        <span class="music-track__number">0${index + 1}</span><span class="music-track__bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span class="music-track__info"><strong>${track.name}</strong><small>${track.mood} · ${track.bpm} BPM</small></span>
        <span class="music-track__length">${formatMusicTime(Math.ceil(track.duration))}</span>
      </button>`).join("")}
    </div>
    <div class="music-transport"><button type="button" class="music-transport__play" data-action="music-preview" ${settings.musicEnabled ? "" : "disabled"}>${snapshot.playing && snapshot.preview ? "STOP PREVIEW" : "PREVIEW 15s"}</button>
      <button type="button" class="music-transport__next" data-action="music-next" aria-label="Next music track">NEXT ${icon("arrow", 13)}</button>
      <div class="music-transport__time"><span data-music="title">${snapshot.track.name}</span><b data-music="clock">${formatMusicTime(snapshot.elapsed)} / ${formatMusicTime(Math.ceil(snapshot.track.duration))}</b></div>
    </div>
    <div class="music-progress"><i data-music="progress" style="width:${Math.min(100, snapshot.elapsed / snapshot.track.duration * 100)}%"></i></div>
  </div>`;
}

function markMusicTrackSelection(activeId) {
  if (!overlay) return;
  overlay.querySelectorAll('[data-action="music-select"]').forEach((node) => {
    const on = node.dataset.value === activeId;
    node.classList.toggle("music-track--selected", on);
    node.setAttribute("aria-checked", String(on));
  });
}

function updateMusicDisplay(snapshot) {
  const root = overlay;
  if (!root) return;
  const strip = root.querySelector("[data-menu-music]");
  if (strip) {
    const live = snapshot.playing && !snapshot.preview;
    const bars = strip.querySelector(".menu-music__bars");
    if (bars) bars.classList.toggle("is-live", Boolean(live));
    const label = strip.querySelector("em");
    if (label) label.textContent = settings.musicEnabled ? (live ? "NOW PLAYING" : "PAUSED") : "MUSIC OFF";
    const title = strip.querySelector('[data-music="menu-title"]');
    if (title) title.textContent = snapshot.track.name;
    const time = strip.querySelector('[data-music="menu-time"]');
    if (time) time.textContent = `${formatMusicTime(snapshot.elapsed)} / ${formatMusicTime(Math.ceil(snapshot.track.duration))}`;
    const bar = strip.querySelector('[data-music="menu-progress"]');
    if (bar) bar.style.width = `${Math.min(100, snapshot.elapsed / snapshot.track.duration * 100)}%`;
  }
  const toggleBtn = root.querySelector('[data-menu-music] [data-action="menu-music-toggle"]');
  if (toggleBtn) {
    toggleBtn.setAttribute("aria-pressed", String(Boolean(settings.musicEnabled)));
    toggleBtn.classList.toggle("is-off", !settings.musicEnabled);
    toggleBtn.setAttribute("aria-label", settings.musicEnabled ? "Turn background music off" : "Turn background music on");
    toggleBtn.setAttribute("title", settings.musicEnabled ? "Music off" : "Music on");
    const glyph = settings.musicEnabled ? "sound" : "mute";
    if (toggleBtn.dataset.glyph !== glyph) {
      toggleBtn.dataset.glyph = glyph;
      // Swapping innerHTML under the pointer cancels the in-flight click; queue it for the next frame
      // instead of doing it inside the gesture.
      const swap = () => { if (document.contains(toggleBtn)) toggleBtn.innerHTML = icon(toggleBtn.dataset.glyph, 15); };
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(swap); else swap();
    }
  }
  if (!root.querySelector(".music-group")) return;
  const clock = root.querySelector('[data-music="clock"]');
  const title = root.querySelector('[data-music="title"]');
  const bar = root.querySelector('[data-music="progress"]');
  const button = root.querySelector('[data-action="music-preview"]');
  if (clock) clock.textContent = `${formatMusicTime(snapshot.elapsed)} / ${formatMusicTime(Math.ceil(snapshot.track.duration))}`;
  if (title) title.textContent = snapshot.track.name;
  if (bar) bar.style.width = `${Math.min(100, snapshot.elapsed / snapshot.track.duration * 100)}%`;
  if (button) button.textContent = snapshot.playing && snapshot.preview ? "STOP PREVIEW" : "PREVIEW 15s";
  root.querySelectorAll('[data-action="music-select"]').forEach((node) => {
    const selected = node.dataset.value === snapshot.track.id;
    node.classList.toggle("music-track--selected", selected);
    node.setAttribute("aria-checked", String(selected));
  });
}

function settingsScreen() {
  const scoresWord = state.scores.length === 1 ? "run" : "runs";
  const report = storageReport();
  const changed = changedSettingsCount();
  const soundOn = !state.muted;
  return `<div class="screen-overlay modal-overlay settings-overlay">
    <section class="tool-panel settings-panel cut-panel" role="dialog" aria-modal="true" aria-labelledby="settings-title" tabindex="-1">
      <header class="tool-head"><div><span class="modal-kicker">SYSTEM CONFIG</span><h2 id="settings-title">Settings</h2><p>Saved instantly to <b>${STORAGE_KEYS.settings}</b> on this device.</p></div><button class="icon-button" data-action="close-modal" aria-label="Close settings">${icon("close", 16)}</button></header>
      <div class="settings-status">
        <span class="status-chip ${report.available ? "status-chip--ok" : "status-chip--bad"}">${report.available ? "LOCAL STORAGE · OK" : "LOCAL STORAGE · UNAVAILABLE"}</span>
        <span class="status-chip">${formatBytes(report.totalBytes)} USED</span>
        <span class="status-chip ${changed ? "status-chip--warn" : ""}">${changed ? `${changed} CHANGED` : "ALL DEFAULTS"}</span>
      </div>
      ${settingGroup("EXPERIENCE", [
        settingRow("sound", "Audio feedback", "Synthesized shots, impacts and combat cues.", soundOn),
        settingRow("uiSounds", "Interface sounds", "Menu hover, click, shop and score-count blips.", settings.uiSounds),
        settingRow("effects", "Particles & screen shake", "Impacts, explosions and hit-stop. Disable to reduce motion.", settings.effects),
        settingRow("reducedMotion", "Reduced motion", "Disables CSS animation and dampens camera shake.", settings.reducedMotion),
        settingRow("autoPause", "Auto-pause on focus loss", "Pause when the tab or window loses focus.", settings.autoPause),
      ])}
      ${settingGroup("DISPLAY", [
        `<div class="setting-row setting-row--wrap"><div><strong>HUD style</strong><small>Modern console or classic LED billboard (key B) · ${escapeHTML(drawStatus())}</small></div><div class="segmented" role="radiogroup" aria-label="HUD style"><button type="button" role="radio" aria-checked="${settings.hudStyle !== "billboard"}" class="segmented-btn ${settings.hudStyle !== "billboard" ? "segmented-btn--on" : ""}" data-action="hud-style" data-value="modern">MODERN</button><button type="button" role="radio" aria-checked="${settings.hudStyle === "billboard"}" class="segmented-btn ${settings.hudStyle === "billboard" ? "segmented-btn--on" : ""}" data-action="hud-style" data-value="billboard">BILLBOARD</button></div></div>`,
        settingRow("compactHud", "Compact HUD", "Smaller score, hull and combo readouts for small screens.", settings.compactHud),
        settingRow("showBanners", "Sector banners & callouts", "Wave intros, boss warnings, streak and milestone banners.", settings.showBanners),
        settingRow("flashFx", "Impact flashes", "Full-screen red flash and border pulse when hit. Disable for photosensitivity.", settings.flashFx),
        settingRow("showFps", "Performance overlay", "Show FPS, frame time and active object count on the canvas.", settings.showFps),
        checkboxRow("animatedBg", "Animated background", "Drifting nebula halos, shooting stars, and sweeping arena pulse ring.", settings.animatedBg),
        checkboxRow("damageNumbers", "Show damage numbers", "Floating hit, crit, graze, and shard numbers during combat.", settings.damageNumbers),
      ])}
      ${settingGroup("FIELD PRESENTATION", [
        settingRow("clickBursts", "Background click pulses", "Animate a soft expanding ring when you click empty game space.", settings.clickBursts),
        settingRow("showEnemyHealthBars", "Enemy health bars", "Show small health bars on damaged enemies.", settings.showEnemyHealthBars),
        settingRow("showPickupLabels", "Pickup labels", "Show short HULL, SHLD, OVR and NOVA labels beneath pickups.", settings.showPickupLabels),
        settingRow("showAimReticle", "Aim reticle", "Draw the rotating vector reticle at the mouse aim point.", settings.showAimReticle),
        settingRow("screenShake", "Screen shake", "Allow impact and explosion camera shake; particle settings remain separate.", settings.screenShake),
        settingRow("backgroundStars", "Starfield", "Show the parallax starfield and bright star glints.", settings.backgroundStars),
        settingRow("arenaGrid", "Arena grid", "Show the fine and distant scrolling floor lattices.", settings.arenaGrid),
        settingRow("arenaFrame", "Arena frame", "Show the perimeter lines and corner brackets.", settings.arenaFrame),
      ])}
      ${settingGroup("READABILITY & ACCESS", [
        settingRow("readableText", "Larger text", "Raises the smallest interface text so readouts stay legible on small or distant screens.", settings.readableText),
        settingRow("stickyToasts", "Keep messages on screen", "Toasts wait for you instead of fading after a few seconds.", settings.stickyToasts),
        checkboxRow("highContrast", "High contrast", "Stronger grid, borders and panel contrast.", settings.highContrast),
      ])}
      ${settingGroup("PERFORMANCE", [
        settingRow("lowPower", "Performance mode", "Caps resolution to 1×, halves particles and disables background extras.", settings.lowPower),
      ])}
      <div class="setting-group"><span>AUDIO ENGINE</span>
        <div class="setting-row setting-row--wrap"><div><strong>Master volume</strong><small>Sound.js v2.0.0 · <span id="sound-engine-status">warming up…</span></small></div><span class="volume-wrap"><input id="volume" type="range" min="0" max="100" step="1" value="${Math.round(uiAudio.getVolume() * 100)}" aria-label="Master volume" /><b id="volume-readout">${Math.round(uiAudio.getVolume() * 100)}%</b></span></div>
        ${settingRow("aimAssist", "Touch aim assist", "Softly snaps the right stick toward close hostiles.", settings.aimAssist)}
      </div>
      ${musicSettingsMarkup()}
      <div class="setting-group"><span>DATA STORAGE <b>3 KEYS</b></span>
        ${report.rows.map((row) => `<div class="storage-row"><code>${escapeHTML(row.key)}</code><span>${escapeHTML(row.summary)}</span><b>${formatBytes(row.bytes)}</b></div>`).join("")}
        <div class="storage-actions">
          <button type="button" class="vector-button vector-button--secondary" data-action="export-data">${icon("copy", 14)}Export save</button>
          <button type="button" class="vector-button vector-button--secondary" data-action="import-data">${icon("plus", 14)}Import save</button>
          <input id="import-file" type="file" accept="application/json,.json" hidden />
        </div>
        <div class="danger-zone"><div><strong style="color:#d79aa1">Reset all settings</strong><small>Restore every switch and slider to its default value.</small></div><button class="danger-button" data-action="reset-settings">${state.confirmReset === "settings" ? "TAP TO CONFIRM" : "RESET"}</button></div>
      </div>
      <div class="setting-group"><span>SESSION</span>
        <div class="setting-row"><div><strong>Fullscreen</strong><small>Expand the arena; press Esc to exit.</small></div><button class="switch" data-action="fullscreen" aria-label="Toggle fullscreen">${icon("expand", 13)}</button></div>
        <div class="danger-zone"><div><strong style="color:#d79aa1">Clear local leaderboard</strong><small>${state.scores.length} saved ${scoresWord} in ${STORAGE_KEYS.leaderboard}. Callsign and settings stay.</small></div><button class="danger-button" data-action="reset-archive">${state.confirmReset === "archive" ? "TAP TO CONFIRM" : "CLEAR"}</button></div>
        <div class="danger-zone"><div><strong style="color:#d79aa1">Reset sector progress</strong><small>Lock advanced protocols again. Best sector ${String(state.bestWave).padStart(2, "0")}.</small></div><button class="danger-button" data-action="reset-progress">${state.confirmReset === "progress" ? "TAP TO CONFIRM" : "RESET"}</button></div>
      </div>
      <div class="setting-group"><span>KEYBOARD <b>${SHORTCUTS.length}</b></span>
        <ul class="shortcut-sheet">${SHORTCUTS.map((row) => `<li><kbd>${row.keys}</kbd><span>${row.what}</span></li>`).join("")}</ul>
      </div>
      <footer class="tool-foot"><span class="settings-keys"><kbd>M</kbd> mute <kbd>B</kbd> billboard <kbd>?</kbd> shortcuts <kbd>ESC</kbd> close</span><button class="vector-button vector-button--secondary" data-action="close-modal">Done</button></footer>
    </section>
  </div>`;
}

function exportSaveData() {
  try {
    const payload = exportAllData();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vectorstrike-save-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast("Save data exported.");
  } catch {
    toast("Export failed on this browser.");
  }
}

function importSaveData(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      const result = importAllData(parsed);
      if (!result.ok) { toast(result.message); return; }
      toast("Save data restored. Reloading…");
      window.setTimeout(() => window.location.reload(), 700);
    } catch {
      toast("Import failed: invalid JSON file.");
    }
  };
  reader.onerror = () => toast("Import failed: could not read file.");
  reader.readAsText(file);
}

function resetAllSettings() {
  if (state.confirmReset !== "settings") { state.confirmReset = "settings"; render(); toast("Tap Reset again to restore default settings."); return; }
  Object.assign(settings, defaultSettings);
  state.confirmReset = null;
  applyDocumentPreferences();
  render();
  toast("Settings restored to defaults.");
}

function activeShopTab() {
  return SHOP_TABS.includes(state.shopCategory) ? state.shopCategory : "all";
}

function activeInspectCategory() {
  const tab = activeShopTab();
  if (SHOP_KEYS.includes(tab)) return tab;
  return SHOP_KEYS.includes(state.shopInspectCategory) ? state.shopInspectCategory : "ships";
}

function previewItemFor(category) {
  const safeCat = SHOP_KEYS.includes(category) ? category : "ships";
  const list = SHOP_CATALOG[safeCat];
  const wanted = state.shopPreview?.[safeCat];
  return list.find((item) => item.id === wanted) || equippedItem(shop, safeCat);
}

function shopFilteredList(category) {
  const q = state.shopSearch.trim().toLowerCase();
  const ownedSet = new Set(shop.owned[category]);
  const list = SHOP_CATALOG[category].filter((item) => {
    if (state.shopFilter === "owned" && !ownedSet.has(item.id)) return false;
    if (state.shopFilter === "locked" && ownedSet.has(item.id)) return false;
    if (state.shopFilter === "affordable" && (ownedSet.has(item.id) || shop.points < item.price)) return false;
    if (q) {
      const hay = `${category} ${item.name} ${item.role || ""} ${item.shape || ""} ${item.kind || ""} ${item.rarity || ""} ${item.trait || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const cmp = {
    "price-asc": (a, b) => a.price - b.price,
    "price-desc": (a, b) => b.price - a.price,
    "name": (a, b) => a.name.localeCompare(b.name),
    "rarity": (a, b) => (RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity]) || (b.price - a.price),
    "owned": (a, b) => Number(ownedSet.has(b.id)) - Number(ownedSet.has(a.id)) || (a.price - b.price),
  }[state.shopSort] || ((a, b) => a.price - b.price);
  return list.sort(cmp);
}

function shopShownCount(tab) {
  if (tab === "all") return SHOP_KEYS.reduce((sum, key) => sum + shopFilteredList(key).length, 0);
  return shopFilteredList(tab).length;
}

function bulletSvgMarkup(item) {
  const c = item.color;
  const c2 = item.secondary || "#ffffff";
  const cls = `shop-b-svg${item.prismatic ? " is-prism" : ""}`;
  let body = "";
  switch (item.shape) {
    case "needle":
      body = `<line x1="6" y1="16" x2="36" y2="16" stroke="${c}" stroke-width="5" stroke-linecap="round" opacity=".28"/>
              <polygon points="8,16 34,11 48,16 34,21" fill="${c}"/>
              <line x1="18" y1="16" x2="43" y2="16" stroke="${c2}" stroke-width="1.8" stroke-linecap="round"/>`;
      break;
    case "diamond":
      body = `<line x1="6" y1="16" x2="26" y2="16" stroke="${c}" stroke-width="4" stroke-linecap="round" opacity=".32"/>
              <polygon points="30,6 42,16 30,26 18,16" fill="${c}"/>
              <polygon points="30,11 36,16 30,21 24,16" fill="${c2}"/>`;
      break;
    case "circle":
      body = `<line x1="6" y1="16" x2="28" y2="16" stroke="${c}" stroke-width="5" stroke-linecap="round" opacity=".28"/>
              <circle cx="31" cy="16" r="10" fill="${c}" opacity=".26"/>
              <circle cx="31" cy="16" r="7.2" fill="${c}"/>
              <circle cx="32.5" cy="14.5" r="2.8" fill="${c2}"/>`;
      break;
    case "star":
      body = `<line x1="5" y1="16" x2="25" y2="16" stroke="${c}" stroke-width="4" stroke-linecap="round" opacity=".28"/>
              <polygon points="31,4 34.4,12.2 43,16 34.4,19.8 31,28 27.6,19.8 19,16 27.6,12.2" fill="${c}"/>
              <circle cx="31" cy="16" r="3" fill="${c2}"/>`;
      break;
    case "bolt":
      body = `<line x1="6" y1="16" x2="26" y2="16" stroke="${c}" stroke-width="4" stroke-linecap="round" opacity=".3"/>
              <polygon points="44,16 24,7 28,16 24,25" fill="${c}" fill-opacity=".28" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/>
              <line x1="20" y1="16" x2="39" y2="16" stroke="${c2}" stroke-width="1.8" stroke-linecap="round"/>`;
      break;
    case "square":
      body = `<line x1="6" y1="16" x2="26" y2="16" stroke="${c}" stroke-width="4" stroke-linecap="round" opacity=".3"/>
              <rect x="22" y="8" width="16" height="16" rx="1.5" transform="rotate(20 30 16)" fill="${c}" stroke="${c2}" stroke-width="1.6"/>`;
      break;
    case "ring":
      body = `<line x1="5" y1="16" x2="24" y2="16" stroke="${c}" stroke-width="4" stroke-linecap="round" opacity=".28"/>
              <circle cx="31" cy="16" r="8.6" fill="none" stroke="${c}" stroke-width="3.2"/>
              <circle cx="31" cy="16" r="3.4" fill="${c2}"/>`;
      break;
    case "crescent":
      body = `<line x1="6" y1="16" x2="28" y2="16" stroke="${c}" stroke-width="4" stroke-linecap="round" opacity=".28"/>
              <path d="M27,6 A11,11 0 0,1 27,26" fill="none" stroke="${c}" stroke-width="4.2" stroke-linecap="round"/>
              <path d="M28,9 A8,8 0 0,1 28,23" fill="none" stroke="${c2}" stroke-width="1.6" stroke-linecap="round"/>`;
      break;
    default:
      body = `<line x1="7" y1="16" x2="45" y2="16" stroke="${c}" stroke-width="7.5" stroke-linecap="round" opacity=".34"/>
              <line x1="12" y1="16" x2="46" y2="16" stroke="${c}" stroke-width="4" stroke-linecap="round"/>
              <line x1="22" y1="16" x2="46" y2="16" stroke="${c2}" stroke-width="1.8" stroke-linecap="round"/>`;
  }
  return `<svg class="${cls}" viewBox="0 0 54 32" style="--accent:${c}" aria-hidden="true">${body}</svg>`;
}

function trailSvgMarkup(item) {
  const c = item.color;
  const c2 = item.secondary || c;
  const cls = `shop-t-svg${item.prismatic ? " is-prism" : ""}`;
  let body = "";
  switch (item.kind) {
    case "dash":
      body = [0, 1, 2, 3, 4].map((i) => `<rect x="${4 + i * 10}" y="13.5" width="7" height="5" rx="1" transform="skewX(-18)" fill="${i % 2 ? c2 : c}" opacity="${(0.25 + i * 0.18).toFixed(2)}"/>`).join("");
      break;
    case "orb":
      body = [0, 1, 2, 3, 4].map((i) => `<circle cx="${8 + i * 9.5}" cy="16" r="${2.2 + i * 1.15}" fill="${i === 4 ? c2 : c}" opacity="${(0.26 + i * 0.18).toFixed(2)}"/>`).join("");
      break;
    case "spark":
      body = [
        [9, 18, 2.6, 0.3, c], [17, 12, 3.3, 0.5, c2], [25, 19, 3.8, 0.68, c],
        [33, 13, 4.4, 0.85, c2], [43, 16, 5.4, 1, c],
      ].map(([x, y, r, op, col]) => `<polygon points="${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}" fill="${col}" opacity="${op}"/>`).join("");
      break;
    case "double":
      body = `<line x1="6" y1="11" x2="48" y2="11" stroke="${c}" stroke-width="3.2" stroke-linecap="round" opacity=".88"/>
              <line x1="6" y1="21" x2="48" y2="21" stroke="${c2}" stroke-width="3.2" stroke-linecap="round" opacity=".88"/>
              <line x1="20" y1="11" x2="48" y2="11" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>
              <line x1="20" y1="21" x2="48" y2="21" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>`;
      break;
    case "wave":
      body = `<path d="M5,16 Q13,6 21,16 T37,16 T50,16" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>
              <path d="M5,16 Q13,26 21,16 T37,16 T50,16" fill="none" stroke="${c2}" stroke-width="2" stroke-linecap="round" opacity=".82"/>`;
      break;
    case "ring":
      body = [0, 1, 2, 3].map((i) => `<circle cx="${10 + i * 11}" cy="16" r="${3.4 + i * 1.4}" fill="none" stroke="${i % 2 ? c2 : c}" stroke-width="2" opacity="${(0.32 + i * 0.22).toFixed(2)}"/>`).join("");
      break;
    default:
      body = `<line x1="5" y1="16" x2="48" y2="16" stroke="${c}" stroke-width="6.5" stroke-linecap="round" opacity=".28"/>
              <line x1="10" y1="16" x2="48" y2="16" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/>
              <line x1="24" y1="16" x2="49" y2="16" stroke="${c2}" stroke-width="1.6" stroke-linecap="round"/>`;
  }
  return `<svg class="${cls}" viewBox="0 0 54 32" style="--accent:${c}" aria-hidden="true">${body}</svg>`;
}

function joystickSkinSvg(item) {
  const c = item.color, c2 = item.secondary || item.color;
  const polygon = (n, r = 16, rotate = -90) => Array.from({length:n}, (_, i) => `${32 + Math.cos((rotate + i * 360 / n) * Math.PI / 180) * r},${32 + Math.sin((rotate + i * 360 / n) * Math.PI / 180) * r}`).join(" ");
  const spoke = (n, inner = 12, outer = 22) => Array.from({length:n}, (_, i) => { const a=i*Math.PI*2/n; return `<path d="M${(32+Math.cos(a)*inner).toFixed(1)} ${(32+Math.sin(a)*inner).toFixed(1)}L${(32+Math.cos(a)*outer).toFixed(1)} ${(32+Math.sin(a)*outer).toFixed(1)}"/>`; }).join("");
  let detail = "";
  switch(item.form) {
    case "double-ring": detail='<circle cx="32" cy="32" r="15"/><circle cx="32" cy="32" r="8"/>'; break;
    case "triple-ring": detail='<circle cx="32" cy="32" r="16"/><circle cx="32" cy="32" r="11"/><circle cx="32" cy="32" r="6"/>'; break;
    case "crosshair": detail=spoke(4,13,24)+"<circle cx='32' cy='32' r='4'/>"; break;
    case "hex": detail=`<polygon points="${polygon(6,18)}"/>`; break;
    case "diamond": detail=`<polygon points="${polygon(4,17, -45)}"/>`; break;
    case "radar": detail='<path d="M32 32L32 10A22 22 0 0 1 54 32Z"/><circle cx="32" cy="32" r="8"/>'; break;
    case "prism": detail=`<polygon points="${polygon(3,19)}"/><path d="M20 38h24"/>`; break;
    case "cross": detail='<path d="M32 13v38M13 32h38M18 18l28 28M46 18L18 46"/>'; break;
    case "wave": detail='<path d="M13 32c6-18 12 18 19 0s13 18 19 0"/>'; break;
    case "chevron": detail='<path d="m16 25 16 15 16-15"/>'; break;
    case "target": detail='<circle cx="32" cy="32" r="16"/><circle cx="32" cy="32" r="9"/><circle cx="32" cy="32" r="3"/>'; break;
    case "spiral": { let d=''; for(let i=0;i<=72;i++){const a=i*.19,r=1+i*.22,x=32+Math.cos(a)*r,y=32+Math.sin(a)*r;d+=`${i?'L':'M'}${x.toFixed(1)} ${y.toFixed(1)}`;} detail=`<path d="${d}"/>`; break; }
    case "square": detail=`<rect x="16" y="16" width="32" height="32" rx="2"/><path d="M24 24h16v16H24z"/>`; break;
    case "sunburst": detail=spoke(12,13,23); break;
    case "circuit": detail='<path d="M17 21h10v8h10v-8h10M17 43h9v-9h12v9h9"/><circle cx="17" cy="21" r="2"/><circle cx="47" cy="43" r="2"/>'; break;
    case "bio": detail='<path d="M21 17c16 3 7 13 22 15-15 2-7 12-22 15M43 17c-16 3-7 13-22 15 15 2 7 12 22 15"/>'; break;
    case "lattice": detail=`<polygon points="${polygon(8,18)}"/>${spoke(8,5,17)}<circle cx="32" cy="32" r="5"/>`; break;
    default: detail=`<polygon points="${polygon(8,17)}"/>`;
  }
  const primary = ["minimal"].includes(item.style) ? c2 : c;
  return `<svg class="shop-joystick-icon" viewBox="0 0 64 64" role="img" aria-label="${escapeHTML(item.name)} joystick artwork"><circle cx="32" cy="32" r="26" fill="rgba(8,18,32,.45)" stroke="${primary}" stroke-width="2"/><circle cx="32" cy="32" r="22" fill="none" stroke="${c2}" stroke-opacity=".72" stroke-width="1"/><g fill="none" stroke="${primary}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${detail}</g><circle cx="32" cy="32" r="5" fill="${c2}" stroke="${primary}" stroke-width="1.4"/></svg>`;
}

function shopCardPreviewMarkup(category, item) {
  if (category === "interfaces") return `<div class="shop-color-swatch" style="--skin-cyan:${item.colors.cyan};--skin-pink:${item.colors.pink};--skin-green:${item.colors.green};--skin-gold:${item.colors.gold};--skin-line:${item.colors.line}"><div class="shop-color-swatch__screen"><b>VECTOR</b><span>SECTOR 04</span><i></i></div><div class="shop-color-swatch__chips"><i title="Cyan"></i><i title="Pink"></i><i title="Green"></i><i title="Gold"></i></div></div>`;
  if (category === "joysticks") return `<div class="shop-joy-swatch" style="--skin:${item.color};--skin2:${item.secondary}">${joystickSkinSvg(item)}<b>${escapeHTML(item.form.replaceAll("-", " ").toUpperCase())}</b></div>`;
  if (category === "ships") {
    return `<svg class="shop-ship-icon" viewBox="0 0 52 44" aria-hidden="true">
      <polygon points="${shipPolygonPoints(item.shape, 2)}" transform="translate(4 2)" fill="none" stroke="${item.color}" stroke-width="3.6" opacity=".28"/>
      <polygon points="${shipPolygonPoints(item.shape, 2)}" transform="translate(4 2)" fill="${item.color}" fill-opacity=".2" stroke="${item.secondary || "#eefcff"}" stroke-width="1.4"/>
    </svg>`;
  }
  if (category === "bullets") return bulletSvgMarkup(item);
  return trailSvgMarkup(item);
}

function shopInspectorMarkup() {
  const category = activeInspectCategory();
  const item = previewItemFor(category);
  const owned = shop.owned[category].includes(item.id);
  const equipped = shop.equipped[category] === item.id;
  const afford = shop.points >= item.price;
  const deficit = Math.max(0, item.price - shop.points);
  const pct = item.price > 0 ? clamp(Math.round((shop.points / item.price) * 100), 0, 100) : 100;
  const hasCustomPreview = SHOP_KEYS.some((k) => previewItemFor(k).id !== shop.equipped[k]);
  const catalogList = SHOP_CATALOG[category] || [];
  const itemIndex = catalogList.findIndex((entry) => entry.id === item.id);
  const categoryLabel = { ships: "SHIP", bullets: "BULLET", trails: "TRAIL", interfaces: "PALETTE", joysticks: "JOYSTICK" }[category] || category.toUpperCase();

  let details = "";
  if (category === "ships") {
    const cur = equippedItem(shop, "ships");
    const pm = shipStatMetrics(item);
    const cm = shipStatMetrics(cur);
    const rows = [
      { label: "HULL", pv: pm.hull, cv: cm.hull, txt: `${pm.raw.hull}`, diff: pm.raw.hull - cm.raw.hull, fmt: (d) => `${d > 0 ? "+" : ""}${d}` },
      { label: "SHLD", pv: pm.shield, cv: cm.shield, txt: `${pm.raw.shield}`, diff: pm.raw.shield - cm.raw.shield, fmt: (d) => `${d > 0 ? "+" : ""}${d}` },
      { label: "FIRE", pv: pm.fire, cv: cm.fire, txt: `${pm.raw.dps}`, diff: Math.round((pm.raw.dps - cm.raw.dps) * 10) / 10, fmt: (d) => `${d > 0 ? "+" : ""}${d}` },
      { label: "SPD", pv: pm.speed, cv: cm.speed, txt: `${pm.raw.speed}`, diff: pm.raw.speed - cm.raw.speed, fmt: (d) => `${d > 0 ? "+" : ""}${d}` },
      { label: "DASH", pv: pm.dash, cv: cm.dash, txt: `${pm.raw.dashCd}s`, diff: Math.round((cm.raw.dashCd - pm.raw.dashCd) * 100) / 100, fmt: (d) => `${d > 0 ? "-" : "+"}${Math.abs(d)}s` },
    ];
    details = `<div class="insp-stats">${rows.map((row) => `
      <div class="insp-stat">
        <span>${row.label}</span>
        <div class="insp-bar">
          <i class="insp-bar__base" style="width:${Math.round(clamp(row.cv, 0, 1) * 100)}%"></i>
          <i class="insp-bar__val" style="width:${Math.round(clamp(row.pv, 0, 1) * 100)}%;background:${item.color}"></i>
        </div>
        <b>${row.txt}${row.diff !== 0 && !equipped ? `<em class="${row.diff > 0 ? "delta-up" : "delta-dn"}">${row.fmt(row.diff)}</em>` : ""}</b>
      </div>`).join("")}</div>`;
  } else if (category === "interfaces") {
    details = `<div class="insp-swatches insp-swatches--palette">${Object.entries(item.colors).map(([name, value]) => `<span><i style="background:${value};border-color:${value}"></i>${name.toUpperCase()} ${value.toUpperCase()}</span>`).join("")}</div>`;
  } else {
    const kindTag = category === "bullets" ? `${item.shape.toUpperCase()} GEOMETRY` : category === "trails" ? `${item.kind.toUpperCase()} EMITTER` : `${item.form.toUpperCase()} JOYSTICK FORM`;
    details = `<div class="insp-swatches">
      <span><i style="background:${item.color}"></i>PRIMARY ${item.color.toUpperCase()}</span>
      <span><i style="background:${item.secondary || "#ffffff"}"></i>ACCENT ${(item.secondary || "#ffffff").toUpperCase()}</span>
      <span>${kindTag}${item.prismatic ? " · PRISMATIC" : ""}</span>
    </div>`;
  }

  return `<div class="insp-head">
      <span class="rarity-pill rarity--${item.rarity}">${RARITY_LABELS[item.rarity] || "STANDARD"}</span>
      <span class="insp-cat">${category === "ships" ? escapeHTML(item.role).toUpperCase() : categoryLabel}</span>
      <span class="insp-index">#${itemIndex + 1} / ${catalogList.length}</span>
      ${hasCustomPreview ? '<button type="button" class="link-button insp-reset" data-action="shop-reset-preview">RESET</button>' : ""}
    </div>
    <h3 class="insp-title" style="--accent:${item.color}">${escapeHTML(item.name)}</h3>
    <p class="insp-trait">${escapeHTML(category === "ships" ? item.trait : category === "bullets" ? `Cosmetic ${item.shape} plasma profile${item.prismatic ? " with live rainbow shift" : ""}.` : category === "trails" ? `Cosmetic ${item.kind} thruster trail${item.prismatic ? " with harmonic hue cycling" : ""}.` : category === "interfaces" ? "A purchasable palette applied across the command interface." : `Touch controller skin · ${item.form.replaceAll("-", " ")}.`)}</p>
    ${category === "ships" ? `<p class="insp-desc">${escapeHTML(item.description)}</p>` : ""}
    ${details}
    ${!owned && !afford ? `<div class="insp-progress"><div class="insp-progress__track"><i style="width:${pct}%;background:${item.color}"></i></div><span>${pct}% · NEED ${formatNumber(deficit)} MORE PTS</span></div>` : ""}
    <button type="button" class="insp-cta ${equipped ? "insp-cta--eq" : owned ? "insp-cta--own" : afford ? "insp-cta--buy" : "insp-cta--lock"}" style="--accent:${item.color}" data-action="shop-buy" data-category="${category}" data-value="${item.id}">
      ${equipped ? `${icon("check", 15)} EQUIPPED` : owned ? `EQUIP ${categoryLabel}` : afford ? `UNLOCK · ${formatNumber(item.price)} PTS` : `${icon("lock", 13)} ${formatNumber(item.price)} PTS`}
    </button>`;
}

function shopCardMarkup(category, item, previewedId, isInspCat) {
  const owned = shop.owned[category].includes(item.id);
  const equipped = shop.equipped[category] === item.id;
  const selected = previewedId === item.id;
  const afford = shop.points >= item.price;
  const pct = item.price > 0 ? clamp(Math.round((shop.points / item.price) * 100), 0, 100) : 100;
  const subtitle = category === "ships"
    ? `${item.role} · ${item.hull}${item.shield ? `+${item.shield}` : ""} hull`
    : category === "bullets"
      ? `${item.shape}${item.prismatic ? " · prism" : ""}`
      : category === "trails"
        ? `${item.kind}${item.prismatic ? " · prism" : ""}`
        : category === "interfaces" ? "Interface palette" : `${item.style} · ${item.form}`;
  return `<article class="shop-card rarity-card--${item.rarity} ${!owned ? "shop-card--locked" : ""} ${selected ? "shop-card--selected" : ""} ${selected && isInspCat ? "shop-card--inspected" : ""} ${equipped ? "shop-card--equipped" : ""} ${!owned && afford ? "shop-card--afford" : ""}" style="--accent:${item.color}" ${owned ? `data-action="shop-select" data-category="${category}" data-value="${item.id}" tabindex="0"` : `aria-label="${escapeHTML(item.name)} — locked; use the price button to unlock" tabindex="-1"`}>
    <div class="shop-card__top">
      <span class="rarity-dot" title="${RARITY_LABELS[item.rarity]}"></span>
      ${equipped ? '<span class="shop-state shop-state--eq">EQ</span>' : owned ? '<span class="shop-state shop-state--own">OWNED</span>' : item.prismatic ? '<span class="shop-state shop-state--prism">PRISM</span>' : `<span class="shop-state">${RARITY_LABELS[item.rarity]}</span>`}
    </div>
    <div class="shop-card__art">${shopCardPreviewMarkup(category, item)}</div>
    <div class="shop-card__meta">
      <strong>${escapeHTML(item.name.replace(" Rounds", ""))}</strong>
      <small>${escapeHTML(subtitle)}</small>
    </div>
    <button type="button" class="shop-card__btn ${equipped ? "is-eq" : owned ? "is-own" : afford ? "is-buy" : "is-short"}" data-action="shop-buy" data-category="${category}" data-value="${item.id}">
      ${equipped ? "EQUIPPED" : owned ? "EQUIP" : `${formatNumber(item.price)} PTS`}
    </button>
    ${!owned && !afford ? `<span class="shop-card__prog" aria-hidden="true"><i style="width:${pct}%"></i></span>` : ""}
  </article>`;
}

function cheapestUnlockHint() {
  let cheapest = null;
  for (const key of SHOP_KEYS) {
    for (const item of SHOP_CATALOG[key]) {
      if (shop.owned[key].includes(item.id)) continue;
      if (!cheapest || item.price < cheapest.price) cheapest = item;
    }
  }
  if (!cheapest) return "EVERYTHING UNLOCKED";
  const short = cheapest.price - shop.points;
  return short <= 0
    ? `NEXT · ${cheapest.name.toUpperCase()} ${formatNumber(cheapest.price)} PTS`
    : `NEXT · ${cheapest.name.toUpperCase()} · ${formatNumber(short)} TO GO`;
}

function shopGridMarkup() {
  const tab = activeShopTab();
  const inspCat = activeInspectCategory();
  if (tab === "all") {
    const sections = SHOP_KEYS.map((category) => {
      const list = shopFilteredList(category);
      if (list.length === 0) return "";
      const meta = SHOP_SECTION_META[category];
      const previewedId = previewItemFor(category).id;
      const ownedN = shop.owned[category].length;
      const totalN = SHOP_CATALOG[category].length;
      return `<div class="shop-section-head" id="shop-sec-${category}" style="--sec-accent:${meta.accent}">
        <span class="shop-section-head__bar" aria-hidden="true"></span>
        <strong>${meta.title}</strong>
        <span class="shop-section-head__count">${list.length === totalN ? `${ownedN}/${totalN} OWNED · ${totalN} TOTAL` : `${list.length} OF ${totalN}`}</span>
        <small>${meta.subtitle}</small>
        <button type="button" class="link-button shop-section-head__btn" data-action="shop-category" data-value="${category}">ONLY ${meta.title} ${icon("arrow", 11)}</button>
      </div>${list.map((item) => shopCardMarkup(category, item, previewedId, inspCat === category)).join("")}`;
    }).filter(Boolean);
    if (sections.length === 0) {
      return `<div class="shop-empty">${icon("search", 24)}<strong>No matching items</strong><small>Adjust your search or filter chip to display all ${SHOP_CATALOG.ships.length} ships, ${SHOP_CATALOG.bullets.length} bullets, and ${SHOP_CATALOG.trails.length} trails.</small><button type="button" class="vector-button vector-button--secondary" data-action="shop-clear-filters">Show all ${SHOP_TOTAL} items</button></div>`;
    }
    return sections.join("");
  }
  const list = shopFilteredList(tab);
  const previewedId = previewItemFor(tab).id;
  if (list.length === 0) {
    return `<div class="shop-empty">${icon("search", 24)}<strong>No matching ${tab}</strong><small>Adjust your search or filter chip to view the full ${SHOP_CATALOG[tab].length}-item ${tab} catalog.</small><button type="button" class="vector-button vector-button--secondary" data-action="shop-clear-filters">Clear filters</button></div>`;
  }
  return list.map((item) => shopCardMarkup(tab, item, previewedId, true)).join("");
}

function shopLoadoutDockMarkup() {
  const inspCat = activeInspectCategory();
  return ["ships", "bullets", "trails"].map((key) => {
    const eq = equippedItem(shop, key);
    const label = key === "ships" ? "SHIP" : key === "bullets" ? "BULLET" : "TRAIL";
    return `<button type="button" class="dock-slot ${inspCat === key ? "dock-slot--active" : ""}" style="--accent:${eq.color}" data-action="shop-category-focus" data-value="${key}">
      <i></i><span><small>${label}</small><b>${escapeHTML(eq.name.replace(" Rounds", ""))}</b></span>
    </button>`;
  }).join("");
}

function refreshShopInPlace(triggerBurstColor = null) {
  const panel = overlay.querySelector(".shop-panel");
  if (!panel) { render(); return; }
  const tab = activeShopTab();
  const grid = panel.querySelector(".shop-grid");
  const body = panel.querySelector(".shop-body");
  const prevGridScroll = grid ? grid.scrollTop : 0;
  const prevBodyScroll = body ? body.scrollTop : 0;
  const bal = panel.querySelector('[data-s="balance"]');
  if (bal) bal.textContent = formatNumber(shop.points);
  const totalOwned = SHOP_KEYS.reduce((n, k) => n + shop.owned[k].length, 0);
  const totalAll = SHOP_KEYS.reduce((n, k) => n + SHOP_CATALOG[k].length, 0);
  const comp = panel.querySelector('[data-s="completion"]');
  if (comp) comp.textContent = `${totalOwned} / ${totalAll} UNLOCKED`;
  const pctEl = panel.querySelector('[data-s="pct"]');
  if (pctEl) pctEl.textContent = `${Math.round((totalOwned / totalAll) * 100)}%`;
  const nextEl = panel.querySelector('[data-s="next"]');
  if (nextEl) nextEl.textContent = cheapestUnlockHint();
  const insp = panel.querySelector('[data-s="inspector"]');
  if (insp) insp.innerHTML = shopInspectorMarkup();
  const dock = panel.querySelector('[data-s="dock"]');
  if (dock) dock.innerHTML = shopLoadoutDockMarkup();
  panel.querySelectorAll("[data-tab-count]").forEach((el) => {
    const k = el.dataset.tabCount;
    el.textContent = k === "all" ? `${totalOwned}/${totalAll}` : `${shop.owned[k].length}/${SHOP_CATALOG[k].length}`;
  });
  panel.querySelectorAll("[data-tab-fill]").forEach((el) => {
    const k = el.dataset.tabFill;
    const pct = k === "all" ? Math.round((totalOwned / totalAll) * 100) : Math.round((shop.owned[k].length / SHOP_CATALOG[k].length) * 100);
    el.style.width = `${pct}%`;
  });
  const affordChip = panel.querySelector('.shop-filters .chip[data-value="affordable"]');
  if (affordChip) {
    const canBuyN = countAffordable(shop, tab);
    affordChip.textContent = canBuyN > 0 ? `CAN BUY (${canBuyN})` : "CAN BUY";
  }
  const clearSearchBtn = panel.querySelector('[data-action="shop-clear-search"]');
  if (clearSearchBtn) clearSearchBtn.hidden = state.shopSearch.length === 0;
  const shufBtn = panel.querySelector('[data-action="shop-shuffle"]');
  if (shufBtn) shufBtn.disabled = !SHOP_KEYS.some((k) => shop.owned[k].length > 1);
  const countEl = panel.querySelector('[data-s="shown"]');
  if (countEl) countEl.textContent = `${shopShownCount(tab)} SHOWN`;
  const previewTag = panel.querySelector('[data-s="preview-tag"]');
  if (previewTag) {
    const isDiff = SHOP_KEYS.some((k) => previewItemFor(k).id !== shop.equipped[k]);
    previewTag.textContent = isDiff ? "PREVIEW · CLICK UNLOCK" : "PREVIEW · EQUIPPED";
    previewTag.classList.toggle("stage-tag--preview", isDiff);
  }
  const ovrBtn = panel.querySelector('[data-action="shop-toggle-overdrive"]');
  if (ovrBtn) ovrBtn.classList.toggle("is-on", state.shopOverdrive);
  if (grid) {
    grid.innerHTML = shopGridMarkup();
    grid.scrollTop = prevGridScroll;
  }
  if (body) body.scrollTop = prevBodyScroll;
  if (triggerBurstColor && activeWidgetKind === "shop" && activeWidget) {
    activeWidget.burst(triggerBurstColor);
  }
}

function shopScreen() {
  const tab = activeShopTab();
  const totalOwned = SHOP_KEYS.reduce((n, k) => n + shop.owned[k].length, 0);
  const totalAll = SHOP_KEYS.reduce((n, k) => n + SHOP_CATALOG[k].length, 0);
  const scopedCanBuy = countAffordable(shop, tab);
  const canShuffle = SHOP_KEYS.some((k) => shop.owned[k].length > 1);
  const shown = shopShownCount(tab);
  const isDiff = SHOP_KEYS.some((k) => previewItemFor(k).id !== shop.equipped[k]);
  return `<div class="screen-overlay modal-overlay shop-overlay">
    <section class="tool-panel shop-panel cut-panel" role="dialog" aria-modal="true" aria-labelledby="shop-title" tabindex="-1">
      <header class="shop-header">
        <div class="shop-header__id">
          <span class="modal-kicker">HANGAR BAY · ${SHOP_CATALOG.ships.length} SHIPS · ${SHOP_CATALOG.bullets.length} BULLETS · ${SHOP_CATALOG.trails.length} TRAILS · ${SHOP_CATALOG.interfaces.length} PALETTES · ${SHOP_CATALOG.joysticks.length} JOYSTICK SKINS</span>
          <div class="shop-title-row"><h2 id="shop-title">Armory &amp; Hangar</h2><span class="shop-comp" data-s="completion">${totalOwned} / ${totalAll} UNLOCKED</span><span class="shop-comp shop-comp--pct" data-s="pct">${Math.round((totalOwned / totalAll) * 100)}%</span></div>
        </div>
        <div class="shop-header__right">
          <div class="shop-wallet" title="Earn 1 Hangar point per 20 run score">
            <span>POINTS</span>
            <strong data-s="balance">${formatNumber(shop.points)}</strong>
            <small data-s="next">${cheapestUnlockHint()}</small>
          </div>
          <button type="button" class="icon-button" data-action="close-modal" aria-label="Close hangar">${icon("close", 16)}</button>
        </div>
      </header>

      <div class="shop-body">
        <aside class="shop-showcase">
          <div class="stage-frame">
            <canvas id="shop-preview-canvas" class="stage-canvas" aria-label="Live preview of selected ship, bullet style, and engine trail"></canvas>
            <span class="stage-tag ${isDiff ? "stage-tag--preview" : ""}" data-s="preview-tag">${isDiff ? "PREVIEW · CLICK UNLOCK" : "PREVIEW · EQUIPPED"}</span>
            <div class="stage-controls">
              <button type="button" class="stage-btn" data-action="shop-test-burst">FIRE</button>
              <button type="button" class="stage-btn ${state.shopOverdrive ? "is-on" : ""}" data-action="shop-toggle-overdrive">OVR</button>
            </div>
          </div>
          <div class="shop-inspector" data-s="inspector">${shopInspectorMarkup()}</div>
          <div class="loadout-dock" data-s="dock">${shopLoadoutDockMarkup()}</div>
        </aside>

        <div class="shop-browser">
          <div class="shop-tabs" role="tablist" aria-label="Shop categories">
            ${SHOP_TABS.map((key) => {
              const ownedN = key === "all" ? totalOwned : shop.owned[key].length;
              const allN = key === "all" ? totalAll : SHOP_CATALOG[key].length;
              const pct = Math.round((ownedN / allN) * 100);
              return `<button type="button" role="tab" aria-selected="${tab === key}" class="shop-tab ${tab === key ? "shop-tab--active" : ""}" data-action="shop-category" data-value="${key}">
                <b>${key.toUpperCase()}</b>
                <span data-tab-count="${key}">${ownedN}/${allN}</span>
                <em aria-hidden="true"><i data-tab-fill="${key}" style="width:${pct}%"></i></em>
              </button>`;
            }).join("")}
          </div>

          <div class="shop-toolbar">
            <label class="shop-search" for="shop-search-input">
              ${icon("search", 13)}
              <input id="shop-search-input" type="text" placeholder="Search ${tab === "all" ? `all ${SHOP_TOTAL} items` : tab}…" value="${escapeHTML(state.shopSearch)}" autocomplete="off" spellcheck="false" />
              <button type="button" class="shop-search__clear" data-action="shop-clear-search" aria-label="Clear search" ${state.shopSearch ? "" : "hidden"}>×</button>
            </label>
            <select id="shop-sort-select" class="shop-sort" aria-label="Sort shop items">
              <option value="price-asc" ${state.shopSort === "price-asc" ? "selected" : ""}>Price ↑</option>
              <option value="price-desc" ${state.shopSort === "price-desc" ? "selected" : ""}>Price ↓</option>
              <option value="rarity" ${state.shopSort === "rarity" ? "selected" : ""}>Rarity</option>
              <option value="owned" ${state.shopSort === "owned" ? "selected" : ""}>Owned first</option>
              <option value="name" ${state.shopSort === "name" ? "selected" : ""}>Name A–Z</option>
            </select>
            <button type="button" class="shop-shuffle" data-action="shop-shuffle" ${canShuffle ? "" : "disabled"} title="Equip random owned loadout">${icon("dice", 14)}</button>
          </div>

          <div class="shop-filters" role="group" aria-label="Filter items">
            ${[
              ["all", "ALL"],
              ["owned", "OWNED"],
              ["locked", "LOCKED"],
              ["affordable", scopedCanBuy > 0 ? `CAN BUY (${scopedCanBuy})` : "CAN BUY"],
            ].map(([id, label]) => `<button type="button" class="chip ${state.shopFilter === id ? "chip--active" : ""}" data-action="shop-filter" data-value="${id}">${label}</button>`).join("")}
            ${tab === "all" ? `<span class="shop-jumps" aria-label="Jump to section"><button type="button" class="jump-link" data-action="shop-jump" data-value="ships">Ships</button>·<button type="button" class="jump-link" data-action="shop-jump" data-value="bullets">Bullets</button>·<button type="button" class="jump-link" data-action="shop-jump" data-value="trails">Trails</button></span>` : ""}
            <span class="shop-shown" data-s="shown">${shown} SHOWN</span>
          </div>

          <div class="shop-grid" role="tabpanel" aria-label="${tab}">${shopGridMarkup()}</div>
        </div>
      </div>

      <footer class="shop-footer">
        <span class="shop-loadout-line">LOADOUT · ${escapeHTML(equippedItem(shop, "ships").name)} · ${escapeHTML(equippedItem(shop, "bullets").name)} · ${escapeHTML(equippedItem(shop, "trails").name)} · ${escapeHTML(equippedItem(shop, "interfaces").name)} · ${escapeHTML(equippedItem(shop, "joysticks").name)}</span>
        <span class="shop-keys"><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd> switch tabs · click any item to preview live</span>
        <button type="button" class="vector-button vector-button--secondary" data-action="close-modal">Done</button>
      </footer>
    </section>
  </div>`;
}

const SHOP_TOTAL = SHOP_KEYS.reduce((sum, key) => sum + SHOP_CATALOG[key].length, 0);

const JOY_PRESETS = {
  default: { joystickScale: 1, joystickOpacity: 0.78, joystickDeadzone: 0.1, joystickSensitivity: 1, joystickCurve: "smooth", joystickMode: "floating", joystickMarginX: 28, joystickMarginY: 32, dashPosition: "center", swapSticks: false, autoFireTouch: true, doubleTapDash: true, aimLine: false, showStickLabels: true, haptics: true, alwaysShowSticks: false },
  compact: { joystickScale: 0.8, joystickOpacity: 0.58, joystickDeadzone: 0.08, joystickSensitivity: 1.2, joystickCurve: "snappy", joystickMode: "floating", joystickMarginX: 20, joystickMarginY: 22, dashPosition: "center", swapSticks: false, autoFireTouch: true, doubleTapDash: true, aimLine: false, showStickLabels: false, haptics: true },
  fixed: { joystickScale: 1.12, joystickOpacity: 0.88, joystickDeadzone: 0.1, joystickSensitivity: 1.05, joystickCurve: "linear", joystickMode: "fixed", joystickMarginX: 30, joystickMarginY: 38, dashPosition: "right", swapSticks: false, autoFireTouch: true, doubleTapDash: true, aimLine: true, showStickLabels: true, haptics: true },
  lefty: { joystickScale: 1.04, joystickOpacity: 0.8, joystickDeadzone: 0.1, joystickSensitivity: 1, joystickCurve: "smooth", joystickMode: "floating", joystickMarginX: 28, joystickMarginY: 34, dashPosition: "left", swapSticks: true, autoFireTouch: true, doubleTapDash: true, aimLine: false, showStickLabels: true, haptics: true },
};

function joySeg(key, title, subtitle, options) {
  return `<div class="joy-seg-row">
    <div><strong>${title}</strong><small>${subtitle}</small></div>
    <div class="segmented" role="radiogroup" aria-label="${title}">
      ${options.map(([val, label]) => `<button type="button" role="radio" aria-checked="${settings[key] === val}" class="segmented-btn ${settings[key] === val ? "segmented-btn--on" : ""}" data-action="joy-option" data-key="${key}" data-value="${val}">${label}</button>`).join("")}
    </div>
  </div>`;
}

function joySlider(key, title, min, max, step, displayVal, unit) {
  const id = `joy-${key}`;
  return `<label class="joystick-range" for="${id}">
    <strong>${title}</strong>
    <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${displayVal}" data-joy="${key}" data-unit="${unit}" />
    <b data-output="${key}">${displayVal}${unit}</b>
  </label>`;
}

function activeJoyPreset() {
  for (const [name, preset] of Object.entries(JOY_PRESETS)) {
    const match = Object.entries(preset).every(([k, v]) => (typeof v === "number" ? Math.abs(Number(settings[k]) - v) < 0.005 : settings[k] === v));
    if (match) return name;
  }
  return "";
}

function joystickScreen() {
  const moveSide = settings.swapSticks ? "RIGHT" : "LEFT";
  const aimSide = settings.swapSticks ? "LEFT" : "RIGHT";
  const matchedPreset = activeJoyPreset();
  return `<div class="screen-overlay modal-overlay joy-overlay">
    <section class="tool-panel joystick-panel cut-panel" role="dialog" aria-modal="true" aria-labelledby="joystick-title">
      <header class="tool-head">
        <div>
          <span class="modal-kicker">TOUCH / DUAL-STICK STUDIO</span>
          <h2 id="joystick-title">Joystick Settings</h2>
          <p>Drag either half of the live pad below with mouse or touch to test movement, firing, deadzone, and dash.</p>
        </div>
        <button type="button" class="icon-button" data-action="close-modal" aria-label="Close joystick settings">${icon("close", 16)}</button>
      </header>

      <div class="joy-presets" role="group" aria-label="Control presets">
        <span>PRESETS</span>
        <button type="button" class="chip ${matchedPreset === "default" ? "chip--active" : ""}" data-action="joy-preset" data-value="default">DEFAULT</button>
        <button type="button" class="chip ${matchedPreset === "compact" ? "chip--active" : ""}" data-action="joy-preset" data-value="compact">COMPACT</button>
        <button type="button" class="chip ${matchedPreset === "fixed" ? "chip--active" : ""}" data-action="joy-preset" data-value="fixed">PRO FIXED</button>
        <button type="button" class="chip ${matchedPreset === "lefty" ? "chip--active" : ""}" data-action="joy-preset" data-value="lefty">LEFTY</button>
      </div>

      <div class="joy-sandbox-wrap">
        <canvas id="joy-sandbox-canvas" class="joy-sandbox" aria-label="Interactive dual-joystick test arena"></canvas>
        <div class="joy-tele" data-j="tele">MOVE (${moveSide}) 0.00, 0.00 · AIM (${aimSide}) 0° · READY</div>
        <button type="button" class="joy-test-dash joy-test-dash--${settings.dashPosition}" data-action="joy-test-dash" aria-label="Test phase dash">${icon("bolt", 15)}<span>DASH</span></button>
      </div>

      <div class="joy-sections">
        <div class="joy-col">
          <span class="joy-col__title">BEHAVIOR &amp; APPEARANCE</span>
          ${joySeg("joystickMode", "Anchor mode", "Floating spawns under thumb; fixed locks to corners.", [["floating", "FLOAT"], ["fixed", "FIXED"]])}
          <div class="joy-seg-row"><div><strong>Controller skin</strong><small>${escapeHTML(equippedItem(shop, "joysticks").name)} on MOVE · AIM/FIRE stick stays fixed pink for easy recognition.</small></div><button type="button" class="vector-button vector-button--secondary" data-action="open-shop-tab" data-value="joysticks">BROWSE SKINS</button></div>
          ${joySeg("joystickCurve", "Response curve", "Smooth = fine inner dodge; snappy = fast burst.", [["linear", "LINEAR"], ["smooth", "SMOOTH"], ["snappy", "SNAPPY"]])}
          ${joySeg("dashPosition", "Dash button", "Where the touch dash button anchors.", [["left", "LEFT"], ["center", "CENTER"], ["right", "RIGHT"]])}
        </div>
        <div class="joy-col">
          <span class="joy-col__title">TUNING &amp; POSITION</span>
          ${joySlider("joystickScale", "Stick size", 65, 145, 1, Math.round(settings.joystickScale * 100), "%")}
          ${joySlider("joystickOpacity", "Opacity", 20, 100, 1, Math.round(settings.joystickOpacity * 100), "%")}
          ${joySlider("joystickDeadzone", "Deadzone ring", 0, 30, 1, Math.round(settings.joystickDeadzone * 100), "%")}
          ${joySlider("joystickSensitivity", "Sensitivity", 60, 180, 5, Math.round(settings.joystickSensitivity * 100), "%")}
          ${joySlider("joystickMarginX", "Side offset", 12, 84, 2, Math.round(settings.joystickMarginX), "px")}
          ${joySlider("joystickMarginY", "Bottom offset", 12, 96, 2, Math.round(settings.joystickMarginY), "px")}
        </div>
      </div>

      <div class="joy-toggles">
        ${checkboxRow("swapSticks", "Left-handed layout", "Swap move and aim halves.", settings.swapSticks)}
        ${checkboxRow("autoFireTouch", "Aim to fire", "Fire once aim stick clears deadzone.", settings.autoFireTouch)}
        ${checkboxRow("doubleTapDash", "Double-tap dash", "Double-tap aim side to Phase Dash.", settings.doubleTapDash)}
        ${checkboxRow("aimLine", "Laser aim sightline", "Faint dashed aim beam while steering.", settings.aimLine)}
        ${checkboxRow("aimAssist", "Soft aim assist", "Nudges touch aim near close foes.", settings.aimAssist)}
        ${checkboxRow("showStickLabels", "Stick labels", "Show subtle MOVE / AIM captions.", settings.showStickLabels)}
        ${checkboxRow("haptics", "Vibration haptics", "Tactile pulse on dash, hit, and bosses.", settings.haptics)}
        ${checkboxRow("alwaysShowSticks", "Always show sticks", "Keep sticks drawn even on desktop.", settings.alwaysShowSticks)}
      </div>

      <footer class="tool-foot">
        <button type="button" class="link-button" data-action="reset-joystick" style="margin-right:auto">RESET DEFAULTS</button>
        <button type="button" class="vector-button vector-button--primary" data-action="close-modal">Done</button>
      </footer>
    </section>
  </div>`;
}

const CODEX = [
  { name: "Chaser", tag: "CORE", sides: 3, color: "#ff4f9a", desc: "Tracks directly. Fragile, relentless, arrives in packs.", value: 100 },
  { name: "Darter", tag: "CORE", sides: 4, color: "#ffad5c", desc: "Locks on, pauses, then lunges straight across the grid.", value: 180 },
  { name: "Wasp", tag: "NEW", sides: 3, color: "#b6ff4d", desc: "Fast flanking striker weaving on a tight zigzag vector.", value: 170 },
  { name: "Shooter", tag: "CORE", sides: 6, color: "#b28aff", desc: "Keeps mid-range and strafes between single plasma bolts.", value: 240 },
  { name: "Orbiter", tag: "NEW", sides: 4, color: "#3de6ff", desc: "Circles smoothly at range and fires paired twin plasma shots.", value: 280 },
  { name: "Splitter", tag: "CORE", sides: 4, color: "#62ffb1", desc: "Fractures into two rapid minis upon destruction.", value: 300 },
  { name: "Mini", tag: "CORE", sides: 3, color: "#8affca", desc: "Swift splitter offspring; easy chain fuel and shards.", value: 60 },
  { name: "Minelayer", tag: "NEW", sides: 8, color: "#ff9233", desc: "Drops proximity pulse mines. Shoot or dash mines to disarm (+40).", value: 340 },
  { name: "Mender", tag: "NEW", sides: 4, color: "#52ffd8", desc: "Projects a repair tether to injured allies. Prioritize it first.", value: 380 },
  { name: "Tank", tag: "HEAVY", sides: 5, color: "#ff765e", desc: "Armored pentagon firing telegraphed ten-pellet radial rings.", value: 650 },
  { name: "Sniper", tag: "HEAVY", sides: 3, color: "#ff5f67", desc: "Paints a dashed lane before releasing a high-energy beam.", value: 420 },
  { name: "Hunter", tag: "ELITE", sides: 3, color: "#ff5f67", desc: "Leads your movement vector and accelerates as HP drops.", value: 3000 },
  { name: "Vector Warden", tag: "BOSS", sides: 6, color: "#ff5fc8", desc: "3-phase citadel: radial storms, lock charges, spirals, escorts.", value: 5000 },
  { name: "Solaris Obelisk", tag: "NEW BOSS", sides: 8, color: "#ffbd45", desc: "3-phase monolith: sweeping solar cross beams, dual flares, fans.", value: 6500 },
  { name: "Hydra Weaver", tag: "NEW BOSS", sides: 6, color: "#3effc8", desc: "3-phase brooder: twin helix ribbons, phase blinks, mine webs.", value: 7200 },
];
const CODEX_BONUSES = [
  {name:"Hull Repair",tag:"SUPPORT PICKUP",color:"#62ffb1",desc:"Restores one hull when damaged; at full hull converts to +300 score.",note:"Take it early while wounded; the full-hull conversion still pays."},
  {name:"Shield Charge",tag:"SUPPORT PICKUP",color:"#76a4ff",desc:"Adds one shield layer, up to the five-layer cap.",note:"Collect before a dense volley or boss phase."},
  {name:"Overdrive",tag:"WEAPON BOOST",color:"#ffbf5f",desc:"Boosts fire rate and empowers shots for up to eight seconds.",note:"Save the burst for a dangerous pack or boss window."},
  {name:"Nova Discharge",tag:"SCREEN CLEAR",color:"#ba8cff",desc:"Clears hostile bullets and mines, then damages nearby enemies.",note:"Use as an emergency escape or to finish weakened targets."},
  {name:"Score Shards",tag:"SCORE",color:"#5df6ff",desc:"Enemy drops bank score when collected; magnet upgrades pull them in.",note:"Sweep the arena after a kill to secure scattered shards."},
  {name:"Bullet Graze",tag:"SCORE",color:"#ff77b9",desc:"Near misses award score scaled by mode and chain multiplier.",note:"Stay mobile; do not trade hull for a small payout."},
  {name:"Dash Slipstream",tag:"SCORE",color:"#a6edff",desc:"Passing close to hostiles during a phase dash awards bonus score.",note:"Cut across the edge of a formation; each enemy rewards once per dash."},
  {name:"Sector Clear",tag:"SCORE + RECOVERY",color:"#ffd36c",desc:"Wave-and-hull-based score bonus plus shield recovery on clear.",note:"Clear quickly and preserve hull to raise the payout."},
  {name:"Enemy Drops",tag:"RANDOM SUPPORT",color:"#55edaa",desc:"Hostiles drop repair, shield, overdrive, or nova pickups; bosses guarantee one.",note:"Boss drops last longer; approach when the arena is safe."},
];

const TUTORIAL_STEPS = [
  {
    kicker: "STEP 01 / 04 · FLIGHT",
    title: "Move & fire smoothly",
    body: "Keep weaving around the center so swarms never pin you against a corner wall. Firing is instant and works the way you like on both desktop and phone.",
    diagram: `<div class="tut-split">
      <div class="tut-box"><span>DESKTOP</span><div class="tut-keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><em>Move</em></div><div class="tut-keys"><kbd>MOUSE</kbd><em>or</em><kbd>ARROWS</kbd><em>Aim + fire</em></div><div class="tut-keys"><kbd>SPACE</kbd><em>Hold to fire</em></div></div>
      <div class="tut-box"><span>PHONE / TOUCH</span><div class="tut-sticks"><div class="tut-stick tut-stick--l"><i></i><b>LEFT · MOVE</b></div><div class="tut-stick tut-stick--d"><b>DASH</b></div><div class="tut-stick tut-stick--r"><i></i><b>RIGHT · FIRE</b></div></div></div>
    </div>`,
  },
  {
    kicker: "STEP 02 / 04 · EVASION",
    title: "Dash cuts right through danger",
    body: "Your Phase Dash grants brief invulnerability, erases nearby hostile bullets for points, rams enemies for heavy damage, and awards Slipstream bonuses when you skim past hulls.",
    diagram: `<div class="tut-callout-row">
      <div class="tut-pill"><strong>SHIFT / RIGHT-CLICK</strong><small>Desktop dash trigger</small></div>
      <div class="tut-pill"><strong>DASH BUTTON / 2× TAP</strong><small>Double-tap right side on phones</small></div>
      <div class="tut-pill"><strong>HULL RING</strong><small>Violet arc shows recharge</small></div>
    </div>`,
  },
  {
    kicker: "STEP 03 / 04 · SCORING",
    title: "Chain kills & bank shards",
    body: "Destroying hostiles keeps your combo bar burning — every 5 chained kills lifts your multiplier up to 8×. Sweep up glowing diamond shards before they fade and graze enemy fire for extra credit.",
    diagram: `<div class="tut-callout-row">
      <div class="tut-pill" style="--pill:#5df6ff"><strong>SCORE SHARDS</strong><small>60% of kill value magnetizes to you</small></div>
      <div class="tut-pill" style="--pill:#ffcc66"><strong>UP TO 8× CHAIN</strong><small>Reset on breach or timer expiry</small></div>
      <div class="tut-pill" style="--pill:#b28aff"><strong>BULLET GRAZE</strong><small>Skim hostile fire; 6× in Bullet Storm</small></div>
    </div>`,
  },
  {
    kicker: "STEP 04 / 04 · SURVIVAL",
    title: "Read telegraphs & upgrade",
    body: "Every dangerous attack blinks a dashed line or ring before firing. Collect glowing power-ups, pick permanent ship mods between sectors, and prepare for a multi-phase Warden every fifth wave.",
    diagram: `<div class="tut-pickups">
      <span style="--pc:#62ffb1"><b>+ HULL</b><small>Repair +1 hull</small></span>
      <span style="--pc:#75caff"><b>○ SHLD</b><small>Absorbs 1 hit</small></span>
      <span style="--pc:#ffcc66"><b>▲ OVR</b><small>Rapid fire burst</small></span>
      <span style="--pc:#ff70c6"><b>× NOVA</b><small>Clears bullets</small></span>
    </div>`,
  },
];

function tutorialScreen() {
  const stepIdx = clamp(state.tutorialStep, 0, TUTORIAL_STEPS.length - 1);
  const step = TUTORIAL_STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TUTORIAL_STEPS.length - 1;
  return `<div class="screen-overlay modal-overlay">
    <section class="tool-panel tutorial-panel cut-panel" role="dialog" aria-modal="true" aria-labelledby="tutorial-title">
      <header class="tool-head">
        <div><span class="modal-kicker">${step.kicker}</span><h2 id="tutorial-title">${step.title}</h2><p>${step.body}</p></div>
        <button type="button" class="icon-button" data-action="close-modal" aria-label="Close tutorial">${icon("close", 16)}</button>
      </header>
      <div class="tut-stage">${step.diagram}</div>
      <div class="tut-dots" role="tablist" aria-label="Tutorial steps">${TUTORIAL_STEPS.map((entry, idx) => `<button type="button" role="tab" aria-selected="${idx === stepIdx}" class="tut-dot ${idx === stepIdx ? "tut-dot--on" : ""}" data-action="tutorial-step" data-value="${idx}" aria-label="Step ${idx + 1}: ${entry.title}"><span>0${idx + 1}</span></button>`).join("")}</div>
      <footer class="tool-foot tut-foot">
        <button type="button" class="link-button" data-action="start-practice" style="margin-right:auto;color:#62ffb1">TRY RELAY RUSH</button>
        ${!isFirst ? '<button type="button" class="vector-button vector-button--secondary" data-action="tutorial-prev">Back</button>' : '<button type="button" class="text-button" data-action="close-modal">Skip</button>'}
        ${isLast ? '<button type="button" class="vector-button vector-button--primary" data-action="tutorial-done">Play now</button>' : `<button type="button" class="vector-button vector-button--primary" data-action="tutorial-next">Next ${icon("arrow", 15)}</button>`}
      </footer>
    </section>
  </div>`;
}

function achievementsScreen() {
  const progress = loadDataDoc().achievements || { unlocked: [] };
  const unlocked = new Set(Array.isArray(progress.unlocked) ? progress.unlocked : []);
  const earned = ACHIEVEMENTS.filter((achievement) => unlocked.has(achievement.id));
  const rewardTotal = earned.reduce((sum, achievement) => sum + achievement.reward, 0);
  return `<div class="screen-overlay modal-overlay achievements-overlay">
    <section class="tool-panel achievement-panel cut-panel" role="dialog" aria-modal="true" aria-labelledby="achievements-title" tabindex="-1">
      <header class="tool-head"><div><span class="modal-kicker">FLIGHT RECORD · MILESTONES</span><h2 id="achievements-title">Achievements</h2><p>Earned in official runs, ordered from first sortie to apex feats. Custom Forge runs do not count.</p></div><button class="icon-button" data-action="close-modal" aria-label="Close achievements">${icon("close", 16)}</button></header>
      <div class="achievement-summary"><strong>${earned.length}<small> / ${ACHIEVEMENTS.length} UNLOCKED</small></strong><span>${formatNumber(rewardTotal)} HANGAR POINTS EARNED</span></div>
      <div class="achievement-list">${ACHIEVEMENTS.map((achievement, index) => {
        const has = unlocked.has(achievement.id);
        return `<article class="achievement-card ${has ? "achievement-card--earned" : "achievement-card--locked"}" aria-label="${escapeHTML(achievement.name)} · ${has ? "unlocked" : "locked"}">
          <span class="achievement-card__rank">${String(index + 1).padStart(2, "0")}</span>
          <div class="achievement-card__copy"><small>${escapeHTML(achievement.tier)}</small><strong>${escapeHTML(achievement.name)}</strong><p>${escapeHTML(achievement.description)}</p></div>
          <div class="achievement-card__reward"><b>+${formatNumber(achievement.reward)}</b><small>PTS</small><em>${has ? "UNLOCKED" : "LOCKED"}</em></div>
        </article>`;
      }).join("")}</div>
      <footer class="tool-foot"><span class="achievement-footnote">Cache 404 awards 404 Hangar points once.</span><button type="button" class="vector-button vector-button--secondary" data-action="close-modal">Back to the grid</button></footer>
    </section>
  </div>`;
}

function codexScreen() {
  return `<div class="screen-overlay modal-overlay">
    <section class="tool-panel codex-panel cut-panel" role="dialog" aria-modal="true" aria-labelledby="codex-title">
      <header class="tool-head"><div><span class="modal-kicker">FIELD ENCYCLOPEDIA</span><h2 id="codex-title">Know the signal</h2><p>Hostile signatures, pickups, score sources, and field notes — all inside the game.</p></div><button class="icon-button" data-action="close-modal" aria-label="Close encyclopedia">${icon("close", 16)}</button></header>
      <label class="codex-search"><span class="sr-only">Search encyclopedia</span><input id="codex-search" type="search" placeholder="Search enemies, bonuses, or field notes…" autocomplete="off" /><small data-codex-count>${CODEX.length + CODEX_BONUSES.length} ENTRIES</small></label>
      <div class="codex-grid">${CODEX.map((enemy) => `<div class="codex-card" data-codex-search="${escapeHTML(`${enemy.name} ${enemy.tag} ${enemy.desc}`.toLowerCase())}" style="--card-c:${enemy.color}">
        ${glyph(enemy.sides, enemy.color, 8)}
        <div><strong>${enemy.name} ${enemy.tag && enemy.tag !== "CORE" ? `<span class="codex-tag codex-tag--${enemy.tag.includes("BOSS") ? "boss" : enemy.tag === "NEW" ? "new" : "elite"}">${enemy.tag}</span>` : ""}</strong><p>${enemy.desc}</p></div><em>${formatNumber(enemy.value)}</em>
      </div>`).join("")}${CODEX_BONUSES.map((entry) => `<div class="codex-card codex-card--bonus" data-codex-search="${escapeHTML(`${entry.name} ${entry.tag} ${entry.desc} ${entry.note}`.toLowerCase())}" style="--card-c:${entry.color}">
        ${glyph(5, entry.color, 8)}<div><strong>${entry.name} <span class="codex-tag">${entry.tag}</span></strong><p>${entry.desc}<br><em>FIELD NOTE · ${entry.note}</em></p></div><em>FIELD</em>
      </div>`).join("")}</div>
      <div class="codex-note"><strong style="color:#9fc1d1">PILOT NOTES</strong><br>Graze hostile fire inside the danger ring for multiplied points. Chain kills within three seconds to raise your multiplier, up to 8×. Dash cancels bullets and breaks through ram contact. Shards are reward, not decoration: pull them in before they fade.</div>
      <div class="tool-grid" style="margin-top:10px">
        <div class="codex-note" style="margin:0"><strong style="color:#9fc1d1">KEYBOARD</strong><br>WASD move · mouse/arrows fire · Shift or right mouse dash · P/Esc/Pause key pause · R restart · Enter launch · H tutorial · B billboard · M mute.</div>
        <div class="codex-note" style="margin:0"><strong style="color:#9fc1d1">TOUCH</strong><br>Left thumb move · right thumb aim + auto-fire · center dash button · double-tap right side to dash. Aim assist optional in settings.</div>
      </div>
      <footer class="tool-foot"><button class="vector-button vector-button--secondary" data-action="close-modal">Back to the grid</button></footer>
    </section>
  </div>`;
}

function archiveScreen() {
  const entries = filteredScores();
  const totalScore = state.scores.reduce((total, entry) => total + entry.score, 0);
  const pilots = new Set(state.scores.map((entry) => entry.name)).size;
  const kills = state.scores.reduce((total, entry) => total + (entry.kills || 0), 0);
  return `<div class="screen-overlay modal-overlay">
    <section class="tool-panel archive-panel cut-panel" role="dialog" aria-modal="true" aria-labelledby="archive-title">
      <header class="tool-head"><div><span class="modal-kicker">LOCAL ARCHIVE</span><h2 id="archive-title">Combat records</h2><p>${state.scores.length} runs · ${state.scores.length} of 10 records kept.</p></div><button class="icon-button" data-action="close-modal" aria-label="Close archive">${icon("close", 16)}</button></header>
      <div class="archive-filter" style="margin-bottom:10px" role="group" aria-label="Filter archive">${Object.entries(FILTER_LABELS).map(([key, label]) => `<button type="button" class="chip ${state.archiveFilter === key ? "chip--active" : ""}" data-action="archive-filter" data-value="${key}">${label}</button>`).join("")}</div>
      <div class="mode-best-row" role="list" aria-label="Best score per protocol">${MODES.map((m) => { const b = modeBest(m.id); return b > 0 ? `<span role="listitem" style="--mode-accent:${m.accent}"><em>${escapeHTML(m.name)}</em><b>${formatNumber(b)}</b></span>` : ""; }).join("")}</div>
      <div class="archive-list">${scoreRows(entries, 10)}</div>
      <div class="archive-meta">
        <div><span>Best signal</span><strong>${formatNumber(state.scores[0]?.score || 0)}</strong></div>
        <div><span>Total points</span><strong>${formatNumber(totalScore)}</strong></div>
        <div><span>Hostiles down</span><strong>${formatNumber(kills)}</strong></div>
        <div><span>Pilots</span><strong>${pilots}</strong></div>
      </div>
      <footer class="tool-foot"><button class="link-button" data-action="open-settings" style="margin-right:auto">ARCHIVE SETTINGS</button><button class="vector-button vector-button--secondary" data-action="close-modal">Back</button></footer>
    </section>
  </div>`;
}

export { CODEX, JOY_PRESETS, SHORTCUTS, TUTORIAL_STEPS, activeJoyPreset, activeShopTab, achievementsScreen, archiveScreen, codexScreen, exportSaveData, importSaveData, joystickScreen, markMusicTrackSelection, previewItemFor, refreshShopInPlace, resetAllSettings, settingsScreen, shopScreen, tutorialScreen, updateMusicDisplay };
