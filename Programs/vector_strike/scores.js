// scores.js — Leaderboard filtering, score rows and the score table.

import { $, escapeHTML, formatDateSafe, formatNumber, state } from "./core.js";
import { sanitizeCallsignColor } from "./storage.js";
import { icon, modeClass, shipDot } from "./feedback.js";
import { MODE_LABELS } from "./modes.js";


/* ------------------------------------------------------------------ */
/* Scores and archive                                                  */
/* ------------------------------------------------------------------ */
const FILTER_GROUPS = {
  all: null,
  endless: ["survival", "relay", "swarm", "blackout"],
  timed: ["blitz"],
  challenge: ["precision", "storm", "hunted", "overdrive"],
  custom: ["custom"],
};
const FILTER_LABELS = { all: "All", endless: "Endless", timed: "Timed", challenge: "Challenge", custom: "Custom" };

function filteredScores() {
  const group = FILTER_GROUPS[state.archiveFilter] ?? null;
  return group ? state.scores.filter((entry) => group.includes(entry.mode)) : state.scores;
}

function scoreRows(entries, limit = 10, highlightId = state.lastHighlight) {
  if (entries.length === 0) {
    // Two different nothings: an empty archive, and a filter that matches none of
    // a full archive. The second used to look like a broken table, because the
    // header row still rendered above an empty body.
    const filtered = state.archiveFilter !== "all";
    const label = FILTER_LABELS[state.archiveFilter] || state.archiveFilter;
    return filtered
      ? `<div class="score-empty">${icon("search", 26)}<span>No ${escapeHTML(label)} runs</span><small>Clear the filter to see every archived run.</small></div>`
      : `<div class="score-empty">${icon("crosshair", 26)}<span>No runs logged</span><small>Launch a protocol and leave a signal.</small></div>`;
  }
  return entries.slice(0, limit).map((entry, index) => `
    <div class="score-row ${index === 0 ? "score-row--best" : ""} ${entry.id === highlightId ? "score-row--new" : ""}" title="${escapeHTML(entry.name)} · ${escapeHTML(MODE_LABELS[entry.mode] || entry.mode)} · ${entry.kills} kills · ${escapeHTML(formatDateSafe(entry.date))}">
      <span class="score-rank">${String(index + 1).padStart(2, "0")}</span>
      <span class="score-pilot"><strong style="color:${sanitizeCallsignColor(entry.color)}">${shipDot(entry.ship)}${escapeHTML(entry.name)}</strong><span class="mode-badge ${modeClass(entry.mode)}">${escapeHTML(MODE_LABELS[entry.mode] || entry.mode)}</span></span>
      <span class="score-sector">S${String(entry.wave).padStart(2, "0")}</span>
      <span class="score-value">${formatNumber(entry.score)}</span>
    </div>`).join("");
}

function scoreTable(entries, limit = 7) {
  // No column headings over an empty body: they read as a table that failed to load.
  const head = entries.length
    ? `<div class="score-table__head"><span>Rank / Pilot</span><span> Sector</span><span class="text-right">Score</span></div>`
    : "";
  return `<div class="score-table">
    ${head}
    ${scoreRows(entries, limit)}
  </div>`;
}

function modeBest(modeId) {
  return Math.max(0, ...state.scores.filter((entry) => entry.mode === modeId).map((entry) => entry.score));
}

export { FILTER_LABELS, filteredScores, modeBest, scoreRows, scoreTable };
