// feedback.js — Small UI helpers: toasts, icons, announcements, formatting.

import { $, SHIP_MAP, copy, defaultSettings, escapeHTML, music, musicPrefsCache, settings, shop, state, toastEl } from "./core.js";
import { uiAudio } from "./audio.js";
import { saveSettingsDoc } from "./storage.js";


/* ------------------------------------------------------------------ */
/* Icons and small shared templates                                    */
/* ------------------------------------------------------------------ */
const ICONS = {
  play: '<path d="M8 5.5 18 12 8 18.5Z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  sound: '<path d="M5 10v4h3l4 4V6l-4 4H5Z"/><path d="M15 9c1.4 1.7 1.4 4.3 0 6M18 6c3.2 3.4 3.2 8.6 0 12"/>',
  mute: '<path d="M5 10v4h3l4 4V6l-4 4H5Z"/><path d="m16 9 5 6m0-6-5 6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.2a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h5v18H6a2 2 0 0 1-2-2Z"/><path d="M20 5a2 2 0 0 0-2-2h-5v18h5a2 2 0 0 0 2-2Z"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  arrow: '<path d="M5 12h14M14 7l5 5-5 5"/>',
  restart: '<path d="M20 7v5h-5"/><path d="M19 12a7 7 0 1 1-2-5"/>',
  bolt: '<path d="m13 2-7 12h6l-1 8 7-12h-6Z"/>',
  shield: '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/><circle cx="15" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="15" r="1" fill="currentColor"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  spark: '<path d="m12 3 2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2Z"/>',
  expand: '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6H5v2a4 4 0 0 0 4 4M16 6h3v2a4 4 0 0 1-4 4M12 13v5M8 21h8"/>',
  crosshair: '<circle cx="12" cy="12" r="7"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  board: '<rect x="3" y="4" width="18" height="13" rx="1"/><path d="M3 9h18M7 21h10M12 17v4"/><circle cx="7.5" cy="6.5" r=".6" fill="currentColor"/><circle cx="10.5" cy="6.5" r=".6" fill="currentColor"/><circle cx="13.5" cy="6.5" r=".6" fill="currentColor"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9.3a2.7 2.7 0 0 1 5.1 1c0 1.8-2.5 2.2-2.5 3.7"/><circle cx="12" cy="17.2" r=".7" fill="currentColor"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  check: '<path d="m5 12.5 4.2 4.2L19 7"/>',
  shop: '<path d="M4 9h16l-1.4 10H5.4Z"/><path d="M8 9V6.5a4 4 0 0 1 8 0V9"/>',
  gamepad: '<rect x="3" y="7" width="18" height="10" rx="5"/><path d="M7.5 10v4M5.5 12h4"/><circle cx="15" cy="11" r=".8" fill="currentColor"/><circle cx="17" cy="13" r=".8" fill="currentColor"/>',
};
const icon = (name, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ""}</svg>`;
const shipDot = (shipId) => {
  const ship = SHIP_MAP[shipId] || SHIP_MAP.vector;
  return `<i class="score-ship" style="color:${ship.color};background:${ship.color}" title="${escapeHTML(ship.name)}"></i>`;
};
const modeClass = (mode) => mode === "blitz" ? "mode-badge--blitz" : ["overdrive", "precision"].includes(mode) ? "mode-badge--overdrive" : mode === "custom" ? "mode-badge--custom" : "";

function toast(message, tone = "") {
  if (!toastEl) return;
  const item = document.createElement("div");
  item.className = `toast-item ${tone}`;
  item.textContent = message;
  toastEl.appendChild(item);
  while (toastEl.children.length > 3) toastEl.firstChild.remove();
  requestAnimationFrame(() => item.classList.add("toast-item--show"));
  // Sticky toasts are a reading aid for players who cannot look away mid-wave:
  // they stay until the next message replaces them, and never pile up.
  if (settings.stickyToasts) {
    while (toastEl.children.length > 1) toastEl.firstChild.remove();
    return;
  }
  window.setTimeout(() => {
    item.classList.remove("toast-item--show");
    window.setTimeout(() => item.remove(), 250);
  }, 2400);
}

function announce(message) {
  const live = $("#status-live");
  if (!live) return;
  live.textContent = "";
  requestAnimationFrame(() => { live.textContent = message; });
}

function changedSettingsCount() {
  let count = 0;
  for (const [key, value] of Object.entries(defaultSettings)) {
    if (settings[key] !== value) count += 1;
  }
  return count;
}

function persistSettings() {
  saveSettingsDoc({ prefs: settings, mode: state.selectedMode, muted: state.muted, volume: uiAudio.getVolume() });
}

// Push only what actually changed. A blanket configure() on every settings write used to
// restart the current song from zero whenever any unrelated switch was toggled.
function syncMusicPreferences({ force = false } = {}) {
  const next = {
    track: settings.musicTrack,
    enabled: Boolean(settings.musicEnabled),
    autoNext: Boolean(settings.musicAutoNext),
    volume: settings.musicVolume,
  };
  const patch = {};
  for (const key of Object.keys(next)) {
    if (force || musicPrefsCache[key] !== next[key]) patch[key] = next[key];
  }
  if (Object.keys(patch).length === 0) return;
  Object.assign(musicPrefsCache, next);
  music.configure(patch);
}


export { announce, changedSettingsCount, icon, modeClass, persistSettings, shipDot, syncMusicPreferences, toast };
