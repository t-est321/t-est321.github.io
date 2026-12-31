// render.js — Render router + system (mute/fullscreen) buttons.

import { $, activeWidget, activeWidgetKind, beginActiveWidget, canvas, engine, formatNumber, overlay, settings, shop, state, stopActiveWidget, systemMount } from "./core.js";
import { icon } from "./feedback.js";
import { startScreen } from "./start.js";
import { editorScreen } from "./editor.js";
import { renderHud, syncDash } from "./hud.js";
import { gameoverScreen, pauseScreen, upgradeScreen } from "./overlays.js";
import { achievementsScreen, archiveScreen, codexScreen, joystickScreen, previewItemFor, settingsScreen, shopScreen, tutorialScreen } from "./tools.js";
import { uiAudio } from "./audio.js";
import { startJoystickSandbox, startShopPreview } from "./previews.js";
import { equippedItem } from "./shop.js";


/* ------------------------------------------------------------------ */
/* Rendering & system controls                                        */
/* ------------------------------------------------------------------ */
const PAUSE_ICON = "pause";
function systemButtons() {
  const buttons = [];
  const sound = `<button type="button" class="icon-button" data-action="toggle-mute" aria-label="${state.muted ? "Unmute audio" : "Mute audio"}" title="${state.muted ? "Unmute" : "Mute"} · volume ${Math.round(uiAudio.getVolume() * 100)}% · M">${icon(state.muted ? "mute" : "sound", 18)}</button>`;
  const board = `<button type="button" class="icon-button ${settings.hudStyle === "billboard" ? "icon-button--active" : ""}" data-action="toggle-billboard" aria-label="Toggle billboard display" aria-pressed="${settings.hudStyle === "billboard"}" title="Billboard display · B">${icon("board", 18)}</button>`;
  const settingsBtn = `<button type="button" class="icon-button" data-action="open-settings" aria-label="Settings" title="Settings">${icon("gear", 18)}</button>`;
  const codexBtn = `<button type="button" class="icon-button" data-action="open-codex" aria-label="Field codex" title="Field codex">${icon("book", 18)}</button>`;
  // Fixed order, always: mute · billboard · codex · settings.
  //
  // These used to be assembled per status, which reordered them: the codex and settings icons
  // swapped places between the menu and the pause screen, and during play the pause button took
  // the codex slot. Every button therefore moved under the cursor when the game changed state,
  // which is a layout error you feel even if you never measure it. Now only presence changes --
  // pause is added in play, codex is dropped there -- and the rest hold their positions.
  buttons.push(sound, board);
  if (state.status !== "playing") buttons.push(codexBtn);
  buttons.push(settingsBtn);
  if (state.status === "playing") {
    buttons.push(`<button type="button" class="icon-button" data-action="pause" aria-label="Pause game" title="Pause">${icon(PAUSE_ICON, 18)}</button>`);
  }
  systemMount.innerHTML = buttons.join("");
}

function mountModalWidgets() {
  if (state.modal === "shop") {
    const c = $("#shop-preview-canvas");
    if (c) {
      beginActiveWidget("shop", startShopPreview(c, () => ({
        ship: previewItemFor("ships"),
        bullet: previewItemFor("bullets"),
        trail: previewItemFor("trails"),
        overdrive: state.shopOverdrive,
        reducedMotion: settings.reducedMotion,
      })));
    }
  } else if (state.modal === "joystick") {
    const c = $("#joy-sandbox-canvas");
    if (c) {
      const tele = overlay.querySelector('[data-j="tele"]');
      const dashBtn = overlay.querySelector(".joy-test-dash");
      beginActiveWidget("joystick", startJoystickSandbox(
        c,
        () => ({
          ...settings,
          ship: equippedItem(shop, "ships"),
          bullet: equippedItem(shop, "bullets"),
          trail: equippedItem(shop, "trails"),
          joystickSkin: equippedItem(shop, "joysticks"),
          onDashSfx: () => { uiAudio.resume(); uiAudio.dash(); },
        }),
        (info) => {
          if (tele) {
            tele.textContent = `MOVE ${info.mx}, ${info.my} · AIM ${String(info.deg).padStart(3, "0")}° · ${info.firing ? "FIRING" : "IDLE"} · ${info.dashReady ? "DASH READY" : "RECHARGING"}`;
          }
          if (dashBtn) dashBtn.classList.toggle("is-cd", !info.dashReady);
        }
      ));
    }
  }
}

function render() {
  cancelAnimationFrame(state.countRaf);
  stopActiveWidget();
  const scrollPositions = new Map();
  for (const selector of [".start-screen", ".tool-panel", ".editor-panel", ".editor-waves", ".shop-body", ".shop-grid", ".ship-select"]) {
    const node = overlay.querySelector(selector);
    if (node) scrollPositions.set(selector, node.scrollTop);
  }
  systemButtons();
  renderHud();
  overlay.innerHTML = "";
  let markup = "";
  document.body.classList.toggle("modal-open", state.modal !== null);
  document.body.classList.toggle("in-combat", state.status === "playing");
  if (state.modal === "settings") markup = settingsScreen();
  else if (state.modal === "achievements") markup = achievementsScreen();
  else if (state.modal === "shop") markup = shopScreen();
  else if (state.modal === "joystick") markup = joystickScreen();
  else if (state.modal === "tutorial") markup = tutorialScreen();
  else if (state.modal === "codex") markup = codexScreen();
  else if (state.modal === "archive") markup = archiveScreen();
  else if (state.modal === "editor" && state.status === "menu") markup = editorScreen();
  else if (state.status === "menu") markup = startScreen();
  else if (state.status === "upgrade") markup = upgradeScreen();
  else if (state.status === "paused") markup = pauseScreen();
  else if (state.status === "gameover" && state.lastRun) markup = gameoverScreen(state.lastRun);
  overlay.innerHTML = markup;
  for (const [selector, top] of scrollPositions) {
    const node = overlay.querySelector(selector);
    if (node) node.scrollTop = top;
  }
  if (state.status === "gameover" && state.lastRun && !state.modal) animateFinalScore(state.lastRun.score);
  mountModalWidgets();
  const statusEl = $("#sound-engine-status");
  if (statusEl) {
    try {
      const info = window.SOUND ? window.SOUND.info() : null;
      statusEl.textContent = info ? (info.sampleRate > 0 ? `${info.state} · ${(info.sampleRate / 1000).toFixed(1)}kHz · ${info.voices} voices` : "standby · tap to activate") : "fallback synth";
    } catch { statusEl.textContent = "fallback synth"; }
  }
  syncDash();
}

function animateFinalScore(target) {
  const el = $("#final-score-value");
  if (!el) return;
  const start = performance.now();
  const duration = settings.reducedMotion ? 0 : 850;
  let lastTick = 0;
  if (duration === 0) {
    el.textContent = formatNumber(target);
    uiAudio.countTick(true);
    return;
  }
  const tick = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = formatNumber(Math.round(target * eased));
    if (now - lastTick > 140) { lastTick = now; uiAudio.countTick(t >= 1); }
    if (t < 1) state.countRaf = requestAnimationFrame(tick);
  };
  state.countRaf = requestAnimationFrame(tick);
}

export { render, systemButtons };
