// start.js — Start screen: ship cards, mode cards, menu music strip.

import { $, SHIP_MAP, clamp, copy, engine, escapeHTML, formatBytes, formatNumber, music, overlay, settings, shop, state, unlocked } from "./core.js";
import { icon } from "./feedback.js";
import { FILTER_LABELS, filteredScores, modeBest, scoreTable } from "./scores.js";
import { glyph } from "./editor.js";
import { CODEX } from "./tools.js";
import { formatMusicTime } from "./music.js";
import { MODES, MODE_LABELS } from "./modes.js";
import { shipPolygonPoints, shipStatBars } from "./ships.js";
import { SHOP_CATALOG, SHOP_SHIPS, countAffordable, equippedItem } from "./shop.js";
import { CALLSIGN_COLORS, CALLSIGN_MAX, storageReport } from "./storage.js";


/* ------------------------------------------------------------------ */
/* Start screen                                                       */
/* ------------------------------------------------------------------ */
function shipCard(ship) {
  const active = state.selectedShip === ship.id;
  const bars = shipStatBars(ship).map((bar) => `<span><small>${bar.label}</small><i><b style="width:${Math.round(clamp(bar.value, 0, 1) * 100)}%"></b></i></span>`).join("");
  return `<button type="button" role="radio" aria-checked="${active}" class="ship-card ${active ? "ship-card--active" : ""}" style="--ship-color:${ship.color}" data-action="select-ship" data-value="${ship.id}">
    <svg viewBox="0 0 52 44" class="ship-preview ${active ? "ship-preview--active" : ""}" aria-hidden="true">
      <polygon points="${shipPolygonPoints(ship.shape, 2)}" fill="none" stroke="${ship.color}" stroke-width="3.4" opacity=".22" transform="translate(4 2)"/>
      <polygon points="${shipPolygonPoints(ship.shape, 2)}" fill="${ship.color}" fill-opacity=".1" stroke="#eafcff" stroke-width="1.3" transform="translate(4 2)"/>
      <circle cx="10" cy="22" r="1.6" fill="${ship.color}" class="ship-engine"/>
    </svg>
    ${active ? `<span class="ship-check" title="Equipped">${icon("check", 11)}</span>` : ""}
    <span class="ship-id">${ship.name}<em>${ship.role}</em></span>
    <span class="ship-trait">${ship.trait}</span>
    <span class="ship-bars">${bars}</span>
  </button>`;
}

function modeCard(mode) {
  const isLocked = !unlocked(mode);
  const active = state.selectedMode === mode.id;
  const best = modeBest(mode.id);
  const isNew = !isLocked && best === 0;
  const lockPct = isLocked ? clamp(Math.round((state.bestWave / Math.max(1, mode.unlockWave)) * 100), 0, 100) : 100;
  return `<button type="button" role="radio" aria-checked="${active}" class="mode-card ${active ? "mode-card--selected" : ""} ${isLocked ? "mode-card--locked" : ""}" style="--mode-accent:${mode.accent}" ${isLocked ? "disabled" : ""} data-action="select-mode" data-value="${mode.id}" title="${isLocked ? `Reach sector ${mode.unlockWave} to unlock ${mode.name}` : `${mode.name} — ${mode.description}`}">
    <span class="mode-card__top"><span class="mode-code">${mode.code}</span>${isLocked ? icon("lock", 14) : '<span class="mode-radio"></span>'}</span>
    <strong>${mode.name}${isNew ? '<em class="mode-new">NEW</em>' : ""}</strong><p>${mode.description}</p>
    ${isLocked
      ? `<span class="locked-copy">REACH SECTOR ${String(mode.unlockWave).padStart(2, "0")} — BEST ${String(state.bestWave).padStart(2, "0")}<span class="lock-bar" aria-hidden="true"><i style="width:${lockPct}%"></i></span></span>`
      : `<span class="mode-best">BEST <b>${best ? formatNumber(best) : "—"}</b></span>`}
  </button>`;
}

// Compact "now playing" strip for the menu: the soundtrack is part of the title screen now.
function menuMusicStrip() {
  const snapshot = music.snapshot();
  const live = snapshot.playing && !snapshot.preview;
  const pct = snapshot.track.duration > 0 ? Math.min(100, snapshot.elapsed / snapshot.track.duration * 100) : 0;
  return `<div class="menu-music" data-menu-music>
    <span class="menu-music__bars ${live ? "is-live" : ""}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
    <span class="menu-music__meta"><em>${settings.musicEnabled ? (live ? "NOW PLAYING" : "PAUSED") : "MUSIC OFF"}${live && snapshot.elapsed > 3 ? " · RESUMES" : ""}</em>
      <strong data-music="menu-title" title="${escapeHTML(snapshot.track.name)}">${escapeHTML(snapshot.track.name)}</strong>
      <small data-music="menu-time">${formatMusicTime(snapshot.elapsed)} / ${formatMusicTime(Math.ceil(snapshot.track.duration))}</small></span>
    <span class="menu-music__bar" aria-hidden="true"><i data-music="menu-progress" style="width:${pct}%"></i></span>
    <span class="menu-music__buttons">
      <button type="button" class="icon-button ${settings.musicEnabled ? "" : "is-off"}" data-action="menu-music-toggle" data-glyph="${settings.musicEnabled ? "sound" : "mute"}" aria-pressed="${settings.musicEnabled}" aria-label="${settings.musicEnabled ? "Turn background music off" : "Turn background music on"}" title="${settings.musicEnabled ? "Music off" : "Music on"}">${icon(settings.musicEnabled ? "sound" : "mute", 15)}</button>
      <button type="button" class="icon-button" data-action="music-next" aria-label="Next music track" title="Next track">${icon("arrow", 14)}</button>
      <button type="button" class="icon-button" data-action="open-settings" aria-label="Open music settings" title="Music settings">${icon("gear", 15)}</button>
    </span>
  </div>`;
}

// 42 swatches in a 7-wide grid: one hue per column, six shades down each column.
// `hidden` rather than not-rendered, so toggling does not re-enter the whole render.
function nameColorPanel() {
  const cells = CALLSIGN_COLORS.map((hex, index) => {
    const active = hex === state.nameColor;
    return `<button type="button" class="name-swatch ${active ? "name-swatch--active" : ""}" data-action="pick-name-color" data-value="${hex}" style="--swatch:${hex}" role="radio" aria-checked="${active}" aria-label="Colour ${index + 1} of ${CALLSIGN_COLORS.length}, ${hex}" title="${hex}"></button>`;
  }).join("");
  return `<div id="name-colors" class="name-colors" ${state.namePaletteOpen ? "" : "hidden"}>
    <div class="name-colors__head"><span>PILOT COLOUR <b>${CALLSIGN_COLORS.length}</b></span><span class="name-colors__preview" style="color:${state.nameColor}">${escapeHTML(state.name || "ACE")}</span></div>
    <div class="name-colors__grid" role="radiogroup" aria-label="Callsign colour">${cells}</div>
  </div>`;
}

function startScreen() {
  const sideFiltered = filteredScores().slice(0, 5);
  const unlockedModes = MODES.filter((mode) => unlocked(mode)).length;
  const ownedShips = SHOP_SHIPS.filter((ship) => shop.owned.ships.includes(ship.id));
  const eqBullet = equippedItem(shop, "bullets");
  const eqTrail = equippedItem(shop, "trails");
  const affordableCount = countAffordable(shop);
  return `<div class="screen-overlay start-screen">
    <div class="start-layout">
      <section class="start-main">
        <div class="brand-line"><span class="brand-mark"><i></i><i></i><i></i></span><span>Independent vector combat system</span><span class="build-tag">BUILD 6.0 · 5 BOSSES · 80 UNLOCKS</span></div>
        <div class="title-wrap">
          <div class="title-kicker">Pewpew-inspired twin-stick arena</div>
          <h1 class="game-title"><span>VECTOR</span><strong>STRIKE</strong></h1>
          <p class="title-subtitle">Carve a line through the swarm. Bank the shards. Break the Wardens.</p>
        </div>
        ${menuMusicStrip()}
        <div class="pilot-row">
          <label for="callsign">Pilot callsign</label>
          <span class="input-wrap"><input id="callsign" value="${escapeHTML(state.name)}" data-name-color="${state.nameColor}" style="--callsign:${state.nameColor}" maxlength="${CALLSIGN_MAX}" autocomplete="off" spellcheck="false" autocapitalize="characters" aria-label="Pilot callsign, up to ${CALLSIGN_MAX} letters and numbers" /><button type="button" class="random-name" data-action="randomize-name" aria-label="Generate a random callsign" title="Random callsign">${icon("dice", 14)}</button></span>
          <button type="button" class="btn name-color-btn" data-action="toggle-name-colors" aria-expanded="${state.namePaletteOpen ? "true" : "false"}" aria-controls="name-colors" title="Pick a colour for your callsign"><i class="name-color-btn__chip" style="background:${state.nameColor}"></i>COLOUR</button>
          <span class="pilot-hint">SAVES TO LOCAL ARCHIVE · <b id="callsign-count">${state.name.length}/${CALLSIGN_MAX}</b></span>
        </div>
        ${nameColorPanel()}
        <div class="hangar-strip">
          <div class="hangar-strip__head">
            <span>OWNED FRAMES <b>${ownedShips.length}/${SHOP_SHIPS.length}</b></span>
            <div class="loadout-pills">
              <button type="button" class="loadout-pill" data-action="open-shop-tab" data-value="bullets" style="--accent:${eqBullet.color}" title="Change equipped bullet style"><i></i>${escapeHTML(eqBullet.name.replace(" Rounds", ""))}</button>
              <button type="button" class="loadout-pill" data-action="open-shop-tab" data-value="trails" style="--accent:${eqTrail.color}" title="Change equipped trail style"><i></i>${escapeHTML(eqTrail.name)}</button>
              <span class="wallet-chip">${formatNumber(shop.points)} PTS</span>
              <span class="wallet-chip wallet-chip--data ${state.storageOk ? "" : "wallet-chip--bad"}" title="Three localStorage documents keep your progress">${state.storageOk ? "SAVED LOCALLY" : "STORAGE OFF"}</span>
            </div>
          </div>
          <div class="ship-select ${ownedShips.length > 4 ? "ship-select--scroll" : ""}" data-count="${ownedShips.length}" role="radiogroup" aria-label="Ship selection">
            ${ownedShips.map(shipCard).join("")}
            ${ownedShips.length < SHOP_SHIPS.length && ownedShips.length <= 3 ? `<button type="button" class="ship-card ship-card--more" data-action="open-shop" aria-haspopup="dialog"><span class="ship-card__plus">${icon("plus", 18)}</span><strong>+${SHOP_SHIPS.length - ownedShips.length} FRAMES</strong><small>Browse ${SHOP_SHIPS.length} ships, ${SHOP_CATALOG.bullets.length} bullets &amp; ${SHOP_CATALOG.trails.length} trails</small></button>` : ""}
          </div>
        </div>
        <div class="mode-grid" role="radiogroup" aria-label="Game mode">${MODES.map(modeCard).join("")}</div>
        <div class="utility-bars">
          <button type="button" class="tutorial-bar shop-launch" data-action="open-shop" aria-haspopup="dialog">
            <span class="tutorial-bar__icon">${icon("shop", 19)}</span>
            <span class="tutorial-bar__text"><strong>Hangar Shop</strong><small>${formatNumber(shop.points)} pts · ${SHOP_SHIPS.length + SHOP_CATALOG.bullets.length + SHOP_CATALOG.trails.length + SHOP_CATALOG.interfaces.length + SHOP_CATALOG.joysticks.length} items</small></span>
            ${affordableCount > 0 ? `<span class="shop-badge" title="${affordableCount} unlockable items available">${affordableCount}</span>` : ""}
          </button>
          <button type="button" class="custom-bar" data-action="open-editor" aria-haspopup="dialog">
            <span class="custom-bar__icon">${icon("spark", 18)}</span>
            <span class="custom-bar__text"><strong>Custom Forge</strong><small>${state.customWaves ? `${state.customWaves.length} custom sectors` : "10 enemies · 3 bosses"}</small></span>
            <span class="custom-bar__cta">OPEN ${icon("arrow", 14)}</span>
          </button>
          <button type="button" class="tutorial-bar" data-action="open-joystick" aria-haspopup="dialog">
            <span class="tutorial-bar__icon">${icon("gamepad", 19)}</span>
            <span class="tutorial-bar__text"><strong>Joystick</strong><small>Live pad &amp; tune</small></span>
          </button>
          <button type="button" class="tutorial-bar" data-action="open-tutorial" aria-haspopup="dialog">
            <span class="tutorial-bar__icon">${icon("help", 19)}</span>
            <span class="tutorial-bar__text"><strong>Tutorial</strong><small>How to play</small></span>
          </button>
          <button type="button" class="tutorial-bar achievements-launch" data-action="open-achievements" aria-haspopup="dialog">
            <span class="tutorial-bar__icon">${icon("trophy", 19)}</span>
            <span class="tutorial-bar__text"><strong>Achievements</strong><small>Flight milestones · earn points</small></span>
          </button>
          <button type="button" class="tutorial-bar encyclopedia-bar" data-action="open-encyclopedia" title="Open the enemy and bonus field encyclopedia in game">
            <span class="tutorial-bar__icon" aria-hidden="true">${icon("book", 19)}</span>
            <span class="tutorial-bar__text"><strong>Encyclopedia</strong><small>Enemies &amp; bonuses · in-game</small></span>
          </button>
        </div>
        <button type="button" class="launch-button vector-button vector-button--primary" data-action="start-run">
          ${icon("play", 20)}<span>Launch ${MODE_LABELS[state.selectedMode] || "Endless Protocol"}<em class="launch-ship">${escapeHTML((SHIP_MAP[state.selectedShip] || SHIP_MAP.vector).name)}</em></span><span class="launch-key">ENTER</span>${icon("arrow", 20)}
        </button>
        <div class="quick-controls">
          <div><span class="key-cluster"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span><p><strong>Move</strong><small>or left touch stick</small></p></div>
          <div><span class="mouse-icon"><i></i></span><p><strong>Aim + fire</strong><small>mouse / arrows / right stick</small></p></div>
          <div><kbd class="wide-key">SHIFT</kbd><p><strong>Phase dash</strong><small>break bullets + ram hostiles</small></p></div>
          <div><kbd class="wide-key">ESC</kbd><p><strong>Pause</strong><small>P or Esc any time</small></p></div>
        </div>
      </section>
      <aside class="start-side cut-panel">
        <div class="panel-heading"><div><span>LOCAL ARCHIVE</span><h2>High scores</h2></div><span class="online-dot">ON DEVICE</span></div>
        <div class="archive-tools">
          <div class="archive-filter" role="group" aria-label="Filter scores">${Object.entries(FILTER_LABELS).map(([key, label]) => `<button type="button" class="chip ${state.archiveFilter === key ? "chip--active" : ""}" data-action="archive-filter" data-value="${key}">${label}</button>`).join("")}</div>
          <button type="button" class="link-button" data-action="open-archive">ALL ${icon("arrow", 11)}</button>
        </div>
        ${scoreTable(sideFiltered, 5)}
        <div class="side-divider"></div>
        <div class="intel-block"><span>FIELD INTEL</span><ul>
          <li><i style="background:#5df6ff"></i>Kills drop score shards — fly through them before they fade.</li>
          <li><i style="background:#a892ff"></i>Graze hostile fire and slipstream past hulls for bonus points.</li>
          <li><i style="background:#62ffb1"></i>Install a permanent ship mod every few sectors.</li>
          <li><i style="background:#ff5fc8"></i>Wardens fall every fifth sector. Pursuit Protocol never relents.</li>
        </ul></div>
        <div class="best-sector"><span>PROTOCOLS ONLINE</span><strong>${unlockedModes} / ${MODES.length} · SECTOR ${String(state.bestWave).padStart(2, "0")}</strong></div>
      </aside>
    </div>
    <div class="start-footer"><span>${state.scores.length} RUNS · ${formatNumber(state.scores.reduce((t, e) => t + (e.kills || 0), 0))} KILLS · BEST ${formatNumber(state.scores[0]?.score || 0)} · ${formatBytes(storageReport().totalBytes)} SAVED</span><span>ENTER LAUNCH · H TUTORIAL · B BILLBOARD · ? SHORTCUTS</span></div>
    ${state.storageOk ? "" : '<div class="storage-warning" role="status">Local storage is unavailable — scores, unlocks and settings will not persist after this session.</div>'}
  </div>`;
}

export { startScreen };
