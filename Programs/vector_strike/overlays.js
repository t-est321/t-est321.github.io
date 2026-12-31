// overlays.js — Pause, upgrade and game-over overlays.

import { $, SHIP_MAP, copy, escapeHTML, formatNumber, formatTime, overlay, settings, shop, state, unlocked } from "./core.js";
import { icon, modeClass } from "./feedback.js";
import { scoreTable } from "./scores.js";
import { CODEX } from "./tools.js";
import { MODES, MODE_LABELS } from "./modes.js";
import { STORAGE_KEYS } from "./storage.js";


/* ------------------------------------------------------------------ */
/* Game overlays                                                      */
/* ------------------------------------------------------------------ */
function upgradeScreen() {
  return `<div class="screen-overlay modal-overlay upgrade-overlay">
    <section class="upgrade-panel" role="dialog" aria-modal="true" aria-labelledby="upgrade-title">
      <div class="upgrade-heading"><span>SECTOR ${String(state.hud?.wave ?? 1).padStart(2, "0")} SECURED</span><h2 id="upgrade-title">Choose a ship mod</h2><p>One installation. Permanent for this run.</p></div>
      <div class="upgrade-grid">${state.upgrades.map((option, index) => `
        <button type="button" class="upgrade-card" data-action="choose-upgrade" data-value="${option.id}" style="--upgrade-color:${option.color}">
          <span class="upgrade-number">0${index + 1}</span>
          <span class="upgrade-icon"><i></i><i></i><i></i></span>
          <span class="upgrade-level">LEVEL ${option.level + 1} <small>/ ${option.max}</small><span class="upgrade-pips">${Array.from({ length: option.max }, (_, pip) => `<i class="upgrade-pip ${pip <= option.level ? "upgrade-pip--on" : ""}"></i>`).join("")}</span></span>
          <strong>${option.name}</strong><p>${option.description}</p>
          <span class="install-copy">INSTALL MOD ${icon("arrow", 16)}</span><kbd>${index + 1}</kbd>
        </button>`).join("")}</div>
      <span class="upgrade-hint">PRESS 1–3 TO INSTALL · COMBAT IS PAUSED</span>
    </section>
  </div>`;
}

function pauseScreen() {
  const hud = state.hud || { score: 0, wave: 1, kills: 0, combo: 0, shots: 0, hits: 0, elapsed: 0 };
  const accuracy = hud.shots > 0 ? Math.round((hud.hits / hud.shots) * 100) : 0;
  return `<div class="screen-overlay modal-overlay">
    <section class="pause-panel cut-panel" role="dialog" aria-modal="true" aria-labelledby="pause-title">
      <span class="modal-kicker">SIMULATION SUSPENDED</span><h2 id="pause-title">Paused</h2><p>The grid will wait. Your chain is frozen.</p>
      <div class="pause-stats">
        <div><span>Score</span><strong>${formatNumber(hud.score)}</strong></div>
        <div><span>Sector</span><strong>${String(hud.wave).padStart(2, "0")}</strong></div>
        <div><span>Kills</span><strong>${hud.kills}</strong></div>
        <div><span>Shards</span><strong>${hud.shards || 0}</strong></div>
        <div><span>Chain</span><strong>${hud.combo}</strong></div>
        <div><span>Accuracy</span><strong>${accuracy}%</strong></div>
        <div><span>Shots</span><strong>${formatNumber(hud.shots || 0)}</strong></div>
        <div><span>Time</span><strong>${formatTime(hud.elapsed)}</strong></div>
      </div>
      ${state.confirmQuit ? `<div class="pause-confirm">Abandon this run? Progress is lost, the archive is not.</div>` : ""}
      <div class="modal-actions">
        <button class="vector-button vector-button--primary" data-action="resume">${icon("play")}Resume run</button>
        <button class="vector-button vector-button--secondary" data-action="restart">${icon("restart")}Restart sector 01</button>
        <button type="button" class="text-button" data-action="${state.confirmQuit ? "quit-confirm" : "quit"}">${state.confirmQuit ? "Confirm abandon" : "Abandon to main menu"}</button>
      </div>
      <div class="pause-links"><button class="link-button" data-action="open-tutorial">TUTORIAL</button><button class="link-button" data-action="open-joystick">JOYSTICK</button><button class="link-button" data-action="open-settings">SETTINGS</button><button class="link-button" data-action="open-codex">CODEX</button><button class="link-button" data-action="open-archive">ARCHIVE</button><button class="link-button" data-action="toggle-billboard">HUD: ${settings.hudStyle === "billboard" ? "BILLBOARD" : "MODERN"}</button></div>
      <span class="pause-shortcut">ESC / P / PAUSE TO RESUME · R TO RESTART · M TO MUTE · B FOR BILLBOARD</span>
    </section>
  </div>`;
}

function gradeRank(run) {
  const accuracy = run.shots > 0 ? run.hits / run.shots : 0;
  let tier = run.score >= 150000 ? 0 : run.score >= 80000 ? 1 : run.score >= 40000 ? 2 : run.score >= 15000 ? 3 : 4;
  if (run.completed) tier = Math.max(0, tier - 1);
  if (accuracy >= 0.5 && run.shots > 50) tier = Math.max(0, tier - (tier >= 3 ? 1 : 0));
  return ["S", "A", "B", "C", "D"][tier];
}

const GRADE_HELP = {
  S: "Grade S — elite run: 150k+ score, or a completed protocol with sharp accuracy.",
  A: "Grade A — strong run: 80k+ score or a completed protocol.",
  B: "Grade B — solid run: 40k+ score.",
  C: "Grade C — modest run: 15k+ score.",
  D: "Grade D — early signal: under 15k score.",
};

function nextUnlockHint() {
  const next = MODES.filter((mode) => !unlocked(mode)).sort((a, b) => a.unlockWave - b.unlockWave)[0];
  if (!next) return "";
  const remaining = Math.max(0, next.unlockWave - state.bestWave);
  return `<div class="next-unlock" title="${escapeHTML(next.description)}">${icon("lock", 12)}<span>NEXT UNLOCK · <b>${escapeHTML(next.name)}</b> · SECTOR ${String(next.unlockWave).padStart(2, "0")}${remaining > 0 ? ` · ${remaining} TO GO` : ""}</span></div>`;
}

function runPlacement() {
  if (!state.lastHighlight) return -1;
  return state.scores.findIndex((entry) => entry.id === state.lastHighlight);
}

function gameoverScreen(run) {
  const accuracy = run.shots > 0 ? Math.round((run.hits / run.shots) * 100) : 0;
  const ship = SHIP_MAP[run.ship];
  const delta = run.score - state.prevBest;
  const grade = gradeRank(run);
  const placement = runPlacement();
  return `<div class="screen-overlay modal-overlay gameover-overlay">
    <section class="gameover-panel cut-panel" role="dialog" aria-modal="true" aria-labelledby="result-title">
      <div class="gameover-main">
        <span class="modal-kicker ${run.completed ? "success-copy" : "danger-copy"}">${run.completed ? "PROTOCOL COMPLETE" : "SIGNAL TERMINATED"}</span>
        <h2 id="result-title">${run.completed ? "Grid survived" : "Ship destroyed"}</h2>
        <div class="grade-row"><span class="grade-badge grade-${grade}" title="${GRADE_HELP[grade]}">${grade}</span>${placement >= 0 ? `<span class="placement-copy">RANKED #${placement + 1} OF ${state.scores.length} LOCAL RUNS</span>` : ""}</div>
        ${state.isBest ? '<div class="new-best">NEW LOCAL RECORD</div>' : ""}
        ${state.newUnlocks.length ? `<div class="unlock-banner">${icon("trophy", 16)}PROTOCOL UNLOCKED — ${state.newUnlocks.map((mode) => escapeHTML(mode.name)).join(" · ")}</div>` : ""}
        ${state.newAchievements?.length ? `<div class="achievement-unlock-banner" role="status">${icon("trophy", 16)}ACHIEVEMENT${state.newAchievements.length > 1 ? "S" : ""} UNLOCKED — ${state.newAchievements.map((entry) => escapeHTML(entry.name)).join(" · ")} <b>+${formatNumber(state.newAchievements.reduce((n, entry) => n + entry.reward, 0))} PTS</b></div>` : ""}
        <div class="final-score">
          <span>FINAL SCORE</span><strong id="final-score-value">0</strong>
          <div class="final-badges"><span class="mode-badge ${modeClass(run.mode)}">${escapeHTML(MODE_LABELS[run.mode] || run.mode)}</span>${ship ? `<span class="ship-badge" style="color:${ship.color}">${ship.name} · SECTOR ${run.wave}</span>` : ""}</div>
          ${!state.isBest && state.prevBest > 0 ? `<small>${delta >= 0 ? `+${formatNumber(delta)} over best` : `${formatNumber(delta)} below best of ${formatNumber(state.prevBest)}`}</small>` : run.score === 0 ? "<small>Scoreless runs are not archived.</small>" : state.prevBest > 0 ? "<small>Archive record secured.</small>" : "<small>First signal in the archive.</small>"}
        </div>
        ${run.mode === "custom"
          ? `<div class="wallet-earned wallet-earned--custom" title="Custom protocols do not pay Hangar points">NO HANGAR POINTS <small>custom protocols are unscored</small> · BALANCE ${formatNumber(shop.points)}</div>`
          : `<div class="wallet-earned" title="Hangar points are earned at 1 point per 20 score">+${formatNumber(state.earnedPoints)} HANGAR POINTS <small>score conversion + achievement rewards</small> · BALANCE ${formatNumber(shop.points)}</div>`}
        ${run.score > 0 ? `<div class="saved-caption">${icon("check", 11)} SAVED TO ${STORAGE_KEYS.leaderboard}</div>` : ""}
        ${nextUnlockHint()}
        <div class="run-stats">
          <div title="Highest sector reached"><span>Sector</span><strong>${String(run.wave).padStart(2, "0")}</strong></div>
          <div title="Hostiles destroyed"><span>Hostiles</span><strong>${run.kills}</strong></div>
          <div title="Score shards collected"><span>Shards</span><strong>${run.shards ?? 0}</strong></div>
          <div title="Longest unbroken kill chain"><span>Best chain</span><strong>${run.maxCombo}</strong></div>
          <div title="${run.hits} hits of ${run.shots} shots"><span>Accuracy</span><strong>${accuracy}%</strong></div>
          <div title="Total run duration"><span>Run time</span><strong>${formatTime(run.elapsed)}</strong></div>
        </div>
        <div class="result-links"><button class="link-button" data-action="open-shop" style="color:#ffcc66">OPEN HANGAR</button><button class="link-button" data-action="copy-result">COPY RESULT</button><button class="link-button" data-action="open-settings">SETTINGS</button><button class="link-button" data-action="open-archive">FULL ARCHIVE</button><button class="link-button" data-action="open-achievements">ACHIEVEMENTS</button></div>
        <div class="modal-actions">
          <button class="vector-button vector-button--primary" data-action="restart">${icon("restart")}Instant restart <kbd>R</kbd></button>
          <button class="vector-button vector-button--secondary" data-action="menu">Return to main menu</button>
        </div>
        ${run.score >= 1000 ? `<div class="gameover-extra"><span>SHIP ${escapeHTML(ship?.name || "VECTOR")}</span><span>SHARD YIELD ${run.shards ?? 0}</span><span>${run.completed ? "SURVIVED" : "KIA"}</span></div>` : ""}
        <div class="result-keys"><kbd>R</kbd><span>or</span><kbd>ENTER</kbd><span>instant restart</span></div>
      </div>
      <div class="gameover-scores"><div class="panel-heading"><div><span>LOCAL ARCHIVE</span><h3>High scores</h3></div></div>${scoreTable(state.scores, 5)}</div>
    </section>
  </div>`;
}

export { gameoverScreen, gradeRank, pauseScreen, runPlacement, upgradeScreen };
