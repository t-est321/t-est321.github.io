// main.js — Entry point: event delegation, keyboard shortcuts and the boot sequence.

import { $, SHIP_MAP, SHOP_TABS, activeWidget, activeWidgetKind, applyDocumentPreferences, canvas, clamp, copy, engine, music, overlay, persistEditor, settings, shop, state, systemMount, touchDash, unlocked } from "./core.js";
import { icon, toast } from "./feedback.js";
import { renderHud } from "./hud.js";
import { JOY_PRESETS, TUTORIAL_STEPS, activeJoyPreset, activeShopTab, exportSaveData, importSaveData, previewItemFor, refreshShopInPlace, resetAllSettings } from "./tools.js";
import { render, systemButtons } from "./render.js";
import { closeModal, copyResult, editWave, editorRandomize, editorSetKind, loadPreset, openModal, resetArchive, resetProgress, restartRun, returnMenu, savePreset, setHudStyle, startCustom, startPractice, startRun, toggleBillboard, toggleFullscreen, toggleMute, toggleSetting } from "./actions.js";
import { uiAudio } from "./audio.js";
import { BOSS_CYCLE, MODES, isBossKind } from "./modes.js";
import { SHOP_CATALOG, SHOP_KEYS, buyOrEquip, randomOwnedLoadout, saveShop } from "./shop.js";
import { CALLSIGN_MAX, randomCallsign, sanitizeCallsign, saveName, saveNameColor, saveSelectedMode, saveSettingsDoc, saveShip, saveVolume } from "./storage.js";

music.configure({ track: settings.musicTrack, enabled: settings.musicEnabled, autoNext: settings.musicAutoNext, volume: settings.musicVolume });
uiAudio.setMusicHook(music);

// A lightweight pulse on deliberate background clicks; UI controls stay untouched.
const gameShell = document.querySelector(".game-shell");
document.addEventListener("pointerdown", (event) => {
  if (!settings.clickBursts || settings.reducedMotion || event.button !== 0 || (event.pointerType !== "mouse" && event.pointerType !== "pen")) return;
  if (event.target?.closest?.("button, a, input, select, textarea, [role=dialog], [contenteditable=true], .shop-card, .touch-dash")) return;
  if (!gameShell) return;
  const rect = gameShell.getBoundingClientRect();
  const pulse = document.createElement("span");
  pulse.className = "background-click-pulse";
  pulse.style.left = `${event.clientX - rect.left}px`;
  pulse.style.top = `${event.clientY - rect.top}px`;
  gameShell.append(pulse);
  pulse.addEventListener("animationend", () => pulse.remove(), { once: true });
}, { passive: true });

/* ------------------------------------------------------------------ */
/* Event delegation                                                    */
/* ------------------------------------------------------------------ */
overlay.addEventListener("input", (event) => {
  if (event.target.id === "codex-search") {
    const query = event.target.value.trim().toLowerCase();
    let shown = 0;
    const cards = overlay.querySelectorAll("[data-codex-search]");
    cards.forEach((card) => {
      const visible = card.dataset.codexSearch.includes(query);
      card.hidden = !visible;
      if (visible) shown += 1;
    });
    const count = overlay.querySelector("[data-codex-count]");
    if (count) count.textContent = `${shown} / ${cards.length} ENTRIES`;
    return;
  }
  if (event.target.id === "music-volume") {
    settings.musicVolume = clamp(Number(event.target.value) / 100, 0, 1);
    music.configure({ volume: settings.musicVolume });
    saveSettingsDoc({ prefs: { musicVolume: settings.musicVolume } });
    const readout = $("#music-volume-readout");
    if (readout) readout.textContent = `${Math.round(settings.musicVolume * 100)}%`;
    return;
  }
  if (event.target.id === "shop-search-input") {
    state.shopSearch = event.target.value;
    refreshShopInPlace();
    return;
  }
  const joyKey = event.target?.dataset?.joy;
  if (joyKey) {
    const raw = Number(event.target.value);
    const unit = event.target.dataset.unit || "%";
    settings[joyKey] = unit === "%" ? raw / 100 : raw;
    applyDocumentPreferences();
    const output = overlay.querySelector(`[data-output="${joyKey}"]`);
    if (output) output.textContent = `${raw}${unit}`;
    const mp = activeJoyPreset();
    overlay.querySelectorAll('[data-action="joy-preset"]').forEach((c) => c.classList.toggle("chip--active", c.dataset.value === mp));
    return;
  }
  if (event.target.id === "volume") {
    const value = Math.max(0, Math.min(100, Number(event.target.value) || 0));
    uiAudio.setVolume(value / 100);
    engine.setVolume(value / 100);
    saveVolume(value / 100);
    const readout = $("#volume-readout");
    if (readout) readout.textContent = `${value}%`;
    return;
  }
  if (event.target.id !== "callsign") return;
  const next = sanitizeCallsign(event.target.value);
  event.target.value = next;
  state.name = next;
  if (next) saveName(next);
  const counter = $("#callsign-count");
  if (counter) counter.textContent = `${next.length}/${CALLSIGN_MAX}`;
  // The swatch panel previews the live callsign, so keep it in step while typing.
  const preview = document.querySelector(".name-colors__preview");
  if (preview) preview.textContent = next || "ACE";
});

overlay.addEventListener("change", (event) => {
  if (event.target.id === "import-file") {
    const file = event.target.files && event.target.files[0];
    if (file) importSaveData(file);
    event.target.value = "";
    return;
  }
  if (event.target.id === "shop-sort-select") {
    state.shopSort = event.target.value;
    refreshShopInPlace();
    return;
  }
  const checkKey = event.target?.dataset?.check;
  if (checkKey && checkKey in settings) {
    settings[checkKey] = Boolean(event.target.checked);
    applyDocumentPreferences();
    uiAudio.resume();
    uiAudio.select();
    const labels = {
      animatedBg: "Animated background",
      damageNumbers: "Damage numbers",
      swapSticks: "Left-handed layout",
      autoFireTouch: "Aim to fire",
      doubleTapDash: "Double-tap dash",
      aimLine: "Laser aim sightline",
      aimAssist: "Soft aim assist",
      showStickLabels: "Stick labels",
      haptics: "Vibration haptics",
      alwaysShowSticks: "Always show sticks",
    };
    if (state.modal === "joystick") {
      const mp = activeJoyPreset();
      overlay.querySelectorAll('[data-action="joy-preset"]').forEach((c) => c.classList.toggle("chip--active", c.dataset.value === mp));
    }
    toast(`${labels[checkKey] || checkKey} ${settings[checkKey] ? "on" : "off"}.`);
    return;
  }
  if (event.target.id === "volume") {
    uiAudio.resume();
    uiAudio.select();
    systemButtons();
    return;
  }
  if (event.target.id === "callsign") {
    state.name = sanitizeCallsign(event.target.value, "ACE");
    event.target.value = state.name;
    saveName(state.name);
  }
});

overlay.addEventListener("keydown", (event) => {
  if ((event.code === "Enter" || event.code === "Space") && event.target?.classList?.contains("shop-card")) {
    event.preventDefault();
    event.target.click();
  }
});

overlay.addEventListener("focusout", (event) => {
  if (event.target.id !== "callsign") return;
  state.name = sanitizeCallsign(event.target.value, "ACE");
  saveName(state.name);
});

overlay.addEventListener("click", (event) => {
  if (state.modal && event.target.classList && event.target.classList.contains("modal-overlay")) {
    closeModal();
    return;
  }
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action;
  if (target instanceof HTMLButtonElement && target.disabled) return;
  switch (action) {
    case "select-mode": {
      const mode = MODES.find((entry) => entry.id === target.dataset.value);
      if (!mode || !unlocked(mode)) return;
      state.selectedMode = mode.id;
      saveSelectedMode(mode.id);
      uiAudio.select();
      render();
      break;
    }
    case "select-ship":
      if (!SHIP_MAP[target.dataset.value] || !shop.owned.ships.includes(target.dataset.value)) return;
      state.selectedShip = target.dataset.value;
      shop.equipped.ships = state.selectedShip;
      saveShip(state.selectedShip);
      saveShop(shop);
      uiAudio.select();
      render();
      break;
    case "randomize-name": {
      const next = randomCallsign();
      state.name = next;
      saveName(next);
      uiAudio.select();
      const input = $("#callsign");
      if (input) input.value = next;
      break;
    }
    case "start-run": startRun(); break;
    case "open-editor": openModal("editor"); break;
    case "open-encyclopedia":
      state.codexFilter = "all";
      openModal("codex");
      break;
    case "open-achievements": openModal("achievements"); break;
    case "open-shop":
      state.shopCategory = "all";
      state.shopInspectCategory = "ships";
      openModal("shop");
      break;
    case "open-shop-tab":
      if (SHOP_TABS.includes(target.dataset.value)) {
        state.shopCategory = target.dataset.value;
        if (SHOP_KEYS.includes(target.dataset.value)) state.shopInspectCategory = target.dataset.value;
      }
      openModal("shop");
      break;
    case "open-joystick": openModal("joystick"); break;
    case "shop-category":
      if (!SHOP_TABS.includes(target.dataset.value)) break;
      state.shopCategory = target.dataset.value;
      if (SHOP_KEYS.includes(target.dataset.value)) state.shopInspectCategory = target.dataset.value;
      state.shopSearch = "";
      uiAudio.select();
      render();
      {
        const g = overlay.querySelector(".shop-grid");
        if (g) g.scrollTop = 0;
      }
      break;
    case "shop-category-focus":
      if (!SHOP_KEYS.includes(target.dataset.value)) break;
      state.shopInspectCategory = target.dataset.value;
      state.shopPreview[target.dataset.value] = shop.equipped[target.dataset.value];
      if (activeShopTab() !== "all") state.shopCategory = target.dataset.value;
      state.shopSearch = "";
      uiAudio.select();
      render();
      if (activeShopTab() === "all") {
        const sec = overlay.querySelector(`#shop-sec-${target.dataset.value}`);
        if (sec && typeof sec.scrollIntoView === "function") sec.scrollIntoView({ behavior: settings.reducedMotion ? "auto" : "smooth", block: "start" });
      }
      break;
    case "shop-jump": {
      if (SHOP_KEYS.includes(target.dataset.value)) {
        state.shopInspectCategory = target.dataset.value;
        refreshShopInPlace();
      }
      const sec = overlay.querySelector(`#shop-sec-${target.dataset.value}`);
      if (sec && typeof sec.scrollIntoView === "function") {
        sec.scrollIntoView({ behavior: settings.reducedMotion ? "auto" : "smooth", block: "start" });
      }
      break;
    }
    case "shop-select": {
      const cat = target.dataset.category;
      if (!SHOP_KEYS.includes(cat)) break;
      state.shopInspectCategory = cat;
      state.shopPreview[cat] = target.dataset.value;
      uiAudio.hover();
      refreshShopInPlace();
      break;
    }
    case "shop-filter":
      state.shopFilter = target.dataset.value || "all";
      uiAudio.select();
      overlay.querySelectorAll(".shop-filters .chip").forEach((c) => c.classList.toggle("chip--active", c.dataset.value === state.shopFilter));
      refreshShopInPlace();
      break;
    case "shop-clear-search": {
      state.shopSearch = "";
      const inp = $("#shop-search-input");
      if (inp) { inp.value = ""; inp.focus(); }
      refreshShopInPlace();
      break;
    }
    case "shop-clear-filters":
      state.shopFilter = "all";
      state.shopSearch = "";
      state.shopSort = "price-asc";
      render();
      break;
    case "shop-reset-preview":
      state.shopPreview = { ...shop.equipped };
      uiAudio.select();
      refreshShopInPlace();
      break;
    case "shop-test-burst":
      uiAudio.resume();
      uiAudio.shoot(1.1);
      if (activeWidgetKind === "shop" && activeWidget) activeWidget.burst(previewItemFor("bullets").color);
      break;
    case "shop-toggle-overdrive":
      state.shopOverdrive = !state.shopOverdrive;
      uiAudio.select();
      refreshShopInPlace();
      break;
    case "shop-shuffle":
      randomOwnedLoadout(shop);
      applyDocumentPreferences();
      state.selectedShip = shop.equipped.ships;
      saveShip(state.selectedShip);
      state.shopPreview = { ...shop.equipped };
      uiAudio.pickup();
      toast("Random owned loadout equipped.");
      refreshShopInPlace("#5df6ff");
      break;
    case "shop-buy": {
      event.stopPropagation();
      const cat = target.dataset.category;
      const id = target.dataset.value;
      if (SHOP_KEYS.includes(cat)) {
        state.shopInspectCategory = cat;
        state.shopPreview[cat] = id;
      }
      const result = buyOrEquip(shop, cat, id);
      if (result.ok && cat === "ships") {
        state.selectedShip = shop.equipped.ships;
        saveShip(state.selectedShip);
      }
      if (result.ok && (cat === "interfaces" || cat === "joysticks")) applyDocumentPreferences();
      if (result.purchased) {
        uiAudio.shopBuy();
        const item = SHOP_CATALOG[cat]?.find((x) => x.id === id);
        toast(result.message);
        refreshShopInPlace(item?.color || "#ffcc66");
      } else if (result.ok && !result.alreadyEquipped) {
        uiAudio.select();
        toast(result.message);
        refreshShopInPlace();
      } else if (!result.ok) {
        uiAudio.shopDenied();
        toast(result.message);
        refreshShopInPlace();
      } else {
        refreshShopInPlace();
      }
      break;
    }
    case "joy-option": {
      const key = target.dataset.key;
      const val = target.dataset.value;
      if (!key || !(key in settings)) break;
      settings[key] = val;
      applyDocumentPreferences();
      uiAudio.select();
      target.parentElement?.querySelectorAll(".segmented-btn").forEach((btn) => {
        const on = btn.dataset.value === val;
        btn.classList.toggle("segmented-btn--on", on);
        btn.setAttribute("aria-checked", String(on));
      });
      if (key === "dashPosition") {
        const dashBtn = overlay.querySelector(".joy-test-dash");
        if (dashBtn) dashBtn.className = `joy-test-dash joy-test-dash--${val}`;
      }
      {
        const mp = activeJoyPreset();
        overlay.querySelectorAll('[data-action="joy-preset"]').forEach((c) => c.classList.toggle("chip--active", c.dataset.value === mp));
      }
      break;
    }
    case "joy-preset": {
      const preset = JOY_PRESETS[target.dataset.value];
      if (!preset) break;
      Object.assign(settings, preset);
      applyDocumentPreferences();
      uiAudio.select();
      render();
      toast(`Applied ${target.dataset.value.toUpperCase()} joystick preset.`);
      break;
    }
    case "joy-test-dash":
      if (activeWidgetKind === "joystick" && activeWidget) activeWidget.dash();
      break;
    case "reset-joystick":
      Object.assign(settings, JOY_PRESETS.default);
      applyDocumentPreferences();
      uiAudio.select();
      render();
      toast("Joystick settings reset to defaults.");
      break;
    case "close-modal": closeModal(); break;
    case "archive-filter":
      state.archiveFilter = target.dataset.value || "all";
      render();
      break;
    case "open-archive": openModal("archive"); break;
    case "open-settings": openModal("settings"); break;
    case "open-codex": openModal("codex"); break;
    case "open-tutorial": state.tutorialStep = 0; openModal("tutorial"); break;
    case "tutorial-step": state.tutorialStep = clamp(Number(target.dataset.value) || 0, 0, TUTORIAL_STEPS.length - 1); uiAudio.select(); render(); break;
    case "tutorial-prev": state.tutorialStep = Math.max(0, state.tutorialStep - 1); uiAudio.select(); render(); break;
    case "tutorial-next": state.tutorialStep = Math.min(TUTORIAL_STEPS.length - 1, state.tutorialStep + 1); uiAudio.select(); render(); break;
    case "tutorial-done": closeModal(); if (state.status === "menu") startRun(); else if (state.status === "paused") engine.resume(); break;
    case "start-practice": startPractice(); break;
    case "toggle-setting": toggleSetting(target.dataset.key); break;
    case "music-select":
      if (music.select(target.dataset.value)) {
        settings.musicTrack = music.track.id;
        saveSettingsDoc({ prefs: { musicTrack: settings.musicTrack } });
        uiAudio.select();
      }
      break;
    case "music-next":
      music.next();
      uiAudio.select();
      break;
    case "menu-music-toggle":
      settings.musicEnabled = !settings.musicEnabled;
      applyDocumentPreferences();
      uiAudio.resume();
      if (settings.musicEnabled && !state.muted) {
        music.play({ menu: state.status !== "playing" });
        uiAudio.select();
        toast("Background music on.");
      } else {
        music.pause();
        toast("Background music off.");
      }
      // Repaint: the switch, its icon and the strip label are rendered from `settings`, so without
      // this the control kept showing the previous state until some other interaction re-rendered.
      render();
      break;
    case "music-preview":
      if (music.preview && music.playing) music.stop();
      else {
        if (state.muted) { toast("Unmute audio to hear the preview."); break; }
        if (!settings.musicEnabled) { toast("Background music is switched off. Enable it first."); break; }
        music.stop();
        if (!music.play({ preview: true })) {
          // The AudioContext could not start: the browser is still waiting for a gesture.
          const resumed = music.init();
          if (!resumed) toast("Audio is blocked in this tab. Tap the page, then press preview again.");
          else toast("Tap preview again to start playback.");
        }
      }
      break;
    case "export-data": exportSaveData(); break;
    case "import-data": {
      const fileInput = $("#import-file");
      if (fileInput) fileInput.click();
      break;
    }
    case "reset-settings": resetAllSettings(); break;
    case "toggle-mute": toggleMute(); break;
    case "toggle-billboard": toggleBillboard(); break;
    case "hud-style": setHudStyle(target.dataset.value); break;
    case "fullscreen": toggleFullscreen(); break;
    case "pause": engine.pause(); break;
    case "resume": engine.resume(); break;
    case "restart": restartRun(); break;
    case "menu": returnMenu(); break;
    case "quit": state.confirmQuit = true; render(); break;
    case "quit-confirm": returnMenu(); break;
    case "choose-upgrade": engine.chooseUpgrade(target.dataset.value); break;
    case "reset-archive": resetArchive(); break;
    case "reset-progress": resetProgress(); break;
    case "copy-result": copyResult(); break;
    case "editor-wave-count":
      state.editor.count = clamp(state.editor.count + Number(target.dataset.delta || 0), 1, 10);
      persistEditor();
      render();
      break;
    case "editor-boss":
      editWave(Number(target.dataset.index), (wave) => {
        const order = [false, ...BOSS_CYCLE];
        const current = isBossKind(wave.boss) ? wave.boss : wave.boss ? "boss" : false;
        wave.boss = order[(order.indexOf(current) + 1) % order.length];
      });
      break;
    case "editor-kind":
      editorSetKind(Number(target.dataset.index), target.dataset.kind, Number(target.dataset.delta || 0));
      break;
    case "editor-clear":
      editWave(Number(target.dataset.index), (wave) => { wave.boss = false; wave.enemies = {}; });
      break;
    case "editor-clone": {
      const index = Number(target.dataset.index);
      if (index + 1 >= state.editor.count) { toast("Add another sector to clone into."); return; }
      state.editor.waves[index + 1] = copy(state.editor.waves[index]);
      persistEditor();
      render();
      toast(`Copied sector ${String(index + 1).padStart(2, "0")} to ${String(index + 2).padStart(2, "0")}.`);
      break;
    }
    case "editor-randomize": editorRandomize(); break;
    case "editor-reset":
      state.editor.waves = Array.from({ length: 10 }, () => ({ boss: false, enemies: {} }));
      persistEditor();
      render();
      break;
    case "preset-save": savePreset(); break;
    case "preset-load": loadPreset(); break;
    case "deploy-custom": startCustom(); break;
    case "toggle-name-colors": {
      state.namePaletteOpen = !state.namePaletteOpen;
      uiAudio.select();
      render();
      // Focus the active swatch after opening so the grid is reachable by keyboard.
      if (state.namePaletteOpen) {
        requestAnimationFrame(() => {
          const active = overlay.querySelector(".name-swatch--active") || overlay.querySelector(".name-swatch");
          if (active) active.focus({ preventScroll: true });
        });
      }
      break;
    }
    case "pick-name-color": {
      // Updating in place rather than re-rendering: a full render() replaces every
      // swatch node, which kills :hover on the one under the pointer and makes a
      // fast click on the next swatch land on a detached element.
      const colour = target.dataset.value || "";
      state.nameColor = saveNameColor(colour);
      const input = $("#callsign");
      if (input) {
        input.dataset.nameColor = state.nameColor;
        input.style.setProperty("--callsign", state.nameColor);
      }
      overlay.querySelectorAll(".name-swatch").forEach((swatch) => {
        const active = swatch.dataset.value === state.nameColor;
        swatch.classList.toggle("name-swatch--active", active);
        swatch.setAttribute("aria-checked", String(active));
      });
      const preview = overlay.querySelector(".name-colors__preview");
      if (preview) preview.style.color = state.nameColor;
      const chip = overlay.querySelector(".name-color-btn__chip");
      if (chip) {
        chip.style.background = state.nameColor;
        chip.parentElement.style.color = state.nameColor;
      }
      uiAudio.select();
      break;
    }
    default: break;
  }
});

systemMount.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action;
  if (action === "toggle-mute") toggleMute();
  else if (action === "toggle-billboard") toggleBillboard();
  else if (action === "open-settings") openModal("settings");
  else if (action === "open-codex") openModal("codex");
  else if (action === "pause") engine.pause();
});

/* Keyboard: modal handling, menu launch and quick tools. */
window.addEventListener("keydown", (event) => {
  const target = event.target;
  const isField = Boolean(target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT"));
  if (event.code === "Escape" && state.modal) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (target && target.id === "shop-search-input" && state.shopSearch) {
      state.shopSearch = "";
      target.value = "";
      refreshShopInPlace();
      return;
    }
    closeModal();
    return;
  }
  if (isField) return;
  if (state.modal === "shop" && !event.repeat && ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6"].includes(event.code)) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const tab = SHOP_TABS[Number(event.code.slice(-1)) - 1];
    if (tab) {
      state.shopCategory = tab;
      if (SHOP_KEYS.includes(tab)) state.shopInspectCategory = tab;
      state.shopSearch = "";
      uiAudio.select();
      render();
    }
    return;
  }
  if (state.modal === "tutorial" && !event.repeat && (event.code === "ArrowRight" || event.code === "ArrowLeft")) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const delta = event.code === "ArrowRight" ? 1 : -1;
    state.tutorialStep = clamp(state.tutorialStep + delta, 0, TUTORIAL_STEPS.length - 1);
    uiAudio.select();
    render();
    return;
  }
  if (state.modal && ["KeyP", "Pause", "Space", "KeyR", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) {
    event.stopImmediatePropagation();
    return;
  }
  if (event.code === "Enter" && !event.repeat && !state.modal) {
    if (target && target.closest("button, a, [role=button]")) return;
    if (state.status === "menu") { event.preventDefault(); startRun(); }
    else if (state.status === "gameover") { event.preventDefault(); restartRun(); }
    return;
  }
  if (event.code === "KeyR" && !event.repeat && !state.modal && (state.status === "paused" || state.status === "gameover")) {
    event.preventDefault();
    event.stopImmediatePropagation();
    restartRun();
    return;
  }
  if (event.code === "KeyM" && !event.repeat && !state.modal) toggleMute();
  if (event.code === "KeyB" && !event.repeat && !state.modal) toggleBillboard();
  if (event.code === "KeyH" && !event.repeat && !state.modal) { state.tutorialStep = 0; openModal("tutorial"); }
  // `?` opened the codex, which is not where the key list lives. It now opens
  // Settings, where the KEYBOARD sheet is, and the codex keeps H / Shift+/.
  if (event.code === "Slash" && event.shiftKey && !event.repeat && !state.modal) { event.preventDefault(); openModal("settings"); }
  if (event.code === "Tab" && state.modal) {
    const dialog = overlay.querySelector('[role="dialog"]');
    if (dialog) {
      const focusables = [...dialog.querySelectorAll("button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex=\"0\"]")].filter((el) => el.offsetParent !== null);
      if (focusables.length) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }
  }
}, true);

window.addEventListener("keydown", (event) => {
  if (event.target?.closest?.("button, a, [role=button], input, textarea")) return;
  if (event.code === "Enter" && !event.repeat && state.modal === "editor") {
    event.preventDefault();
    startCustom();
  }
});

window.addEventListener("keydown", (event) => {
  if (event.target?.closest?.("input, textarea")) return;
  if ((event.code === "KeyF" || event.code === "F11") && !event.repeat && state.status !== "playing" && !state.modal) {
    event.preventDefault();
    toggleFullscreen();
  }
});

function notifyAutoPause(reason) {
  const now = performance.now();
  if (now - state.lastPauseToast < 1000) return;
  state.lastPauseToast = now;
  toast(reason, "tick-good");
}

document.addEventListener("visibilitychange", () => {
  if (settings.autoPause && document.hidden && state.status === "playing") {
    engine.pause();
    notifyAutoPause("Paused — tab hidden.");
  }
});

window.addEventListener("blur", () => {
  if (settings.autoPause && state.status === "playing") notifyAutoPause("Paused — focus lost.");
});

document.addEventListener("gesturestart", (event) => event.preventDefault());
document.addEventListener("dblclick", (event) => {
  if (event.target.closest && event.target.closest(".game-canvas")) event.preventDefault();
}, { passive: false });

const dashProgressBar = touchDash.querySelector("i");
touchDash.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  event.stopPropagation();
  uiAudio.resume();
  engine.triggerDash();
  if (dashProgressBar) dashProgressBar.style.transform = "scaleX(0)";
});
touchDash.addEventListener("click", (event) => {
  if (event.detail === 0) engine.triggerDash();
});
// Browsers refuse to start audio before a user gesture, so the menu theme was silent until the
// player launched a run. Start it on the very first interaction of any kind.
let menuMusicArmed = false;
function armMenuMusic() {
  if (menuMusicArmed) return;
  menuMusicArmed = true;
  uiAudio.resume();
  if (!settings.musicEnabled || state.muted) return;
  if (state.status !== "menu" && state.status !== "gameover") return;
  // Defer past the current gesture: starting the score rewrites the now-playing strip, and doing
  // that from inside `pointerdown` replaced the clicked button before its `click` event could fire,
  // so the very first press on any menu control was swallowed.
  queueMicrotask(() => {
    if (!menuMusicArmed) return;
    if (!settings.musicEnabled || state.muted) return;
    if (state.status !== "menu" && state.status !== "gameover") return;
    music.play({ menu: true });
  });
}
for (const type of ["pointerdown", "keydown", "touchstart"]) {
  window.addEventListener(type, armMenuMusic, { once: true, passive: true });
}
window.addEventListener("pointerdown", () => uiAudio.resume(), { once: true });
window.addEventListener("resize", () => {
  if (state.status === "playing" && settings.showFps) renderHud();
});


/* ------------------------------------------------------------------ */
/* Diagnostics                                                        */
/* ------------------------------------------------------------------ */
// Errors used to disappear: storage failures were caught and dropped, audio-load failures were
// gated behind a DEBUG flag that ships switched off, and nothing listened for uncaught errors at
// all. These handlers make the invisible visible -- once each, as a toast, so a player who hits
// a full localStorage or a corrupt save knows their progress is not being kept.
let diagnosticShown = false;
function reportProblem(message) {
  if (diagnosticShown) return;
  diagnosticShown = true;
  try { console.error("[Vector Strike]", message); } catch { /* console gone */ }
  try { toast(message); } catch { /* toast not ready */ }
}

window.addEventListener("vs:storage-failure", () => {
  reportProblem("Could not save progress — storage is full or blocked. This session will not be kept.");
});

window.addEventListener("vs:audio-failure", (event) => {
  const detail = event.detail || {};
  const source = detail.track || detail.effect || "audio system";
  const message = detail.error ? `: ${detail.error}` : "";
  reportProblem(`Audio issue (${source})${message}.`);
});

window.addEventListener("vs:music-failure", (event) => {
  const detail = event.detail || {};
  const track = detail.track || "unknown";
  const scope = detail.scope || "playback";
  const error = detail.error ? `: ${detail.error}` : "";
  reportProblem(`Music playback issue on ${track} (${scope})${error}.`);
});

const failedLibraries = [...new Set(window.__vsLoadFailures || [])];
if (failedLibraries.length) {
  reportProblem(`${failedLibraries.join(" and ")} failed to load. Check your connection; the game is using its fallback where possible.`);
}

window.addEventListener("error", (event) => {
  const err = event && event.error;
  reportProblem(`Unexpected error: ${(err && err.message) || event.message || "unknown"}`);
});

window.addEventListener("unhandledrejection", (event) => {
  const reason = event && event.reason;
  reportProblem(`Unexpected error: ${(reason && reason.message) || String(reason || "promise rejected")}`);
});

/* Initial paint. */
render();
requestAnimationFrame(() => {
  if (state.status === "menu") {
    const launch = overlay.querySelector('[data-action="start-run"]');
    if (launch) launch.focus({ preventScroll: true });
  }
});
