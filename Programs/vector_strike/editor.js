// editor.js — Custom wave editor screen and its glyph helpers.

import { $, overlay, state } from "./core.js";
import { icon } from "./feedback.js";
import { BOSS_META, isBossKind } from "./modes.js";
import { loadForgePreset } from "./storage.js";


/* ------------------------------------------------------------------ */
/* Custom editor                                                      */
/* ------------------------------------------------------------------ */
const EDITOR_KINDS = [
  { kind: "chaser", label: "Chaser", sides: 3, color: "#ff4f9a", threat: 1 },
  { kind: "darter", label: "Darter", sides: 4, color: "#ffad5c", threat: 1.4 },
  { kind: "wasp", label: "Wasp", sides: 3, color: "#b6ff4d", threat: 1.5 },
  { kind: "shooter", label: "Shooter", sides: 6, color: "#b28aff", threat: 2 },
  { kind: "orbiter", label: "Orbiter", sides: 4, color: "#3de6ff", threat: 2.2 },
  { kind: "splitter", label: "Splitter", sides: 4, color: "#62ffb1", threat: 2.4 },
  { kind: "bomber", label: "Minelayer", sides: 8, color: "#ff9233", threat: 3 },
  { kind: "mender", label: "Mender", sides: 4, color: "#52ffd8", threat: 3.1 },
  { kind: "tank", label: "Tank", sides: 5, color: "#ff765e", threat: 4 },
  { kind: "sniper", label: "Sniper", sides: 3, color: "#ff5f67", threat: 3.2 },
];

function glyph(sides, color, radius = 7) {
  const points = Array.from({ length: sides }, (_, index) => {
    const angle = -Math.PI / 2 + (index / sides) * Math.PI * 2;
    return `${(10 + Math.cos(angle) * radius).toFixed(1)},${(10 + Math.sin(angle) * radius).toFixed(1)}`;
  }).join(" ");
  return `<svg viewBox="0 0 20 20" aria-hidden="true" style="color:${color}"><polygon points="${points}" fill="none" stroke="${color}" stroke-width="1.6"/></svg>`;
}

function waveThreat(wave) {
  return (wave.boss ? 9 : 0) + EDITOR_KINDS.reduce((total, entry) => total + (wave.enemies[entry.kind] ?? 0) * entry.threat, 0);
}

function difficultyLabel(threat) {
  if (threat <= 5) return "LIGHT";
  if (threat <= 12) return "MODERATE";
  if (threat <= 22) return "SEVERE";
  return "BRUTAL";
}

function editorScreen() {
  const count = state.editor.count;
  const waves = state.editor.waves.slice(0, count);
  const hostiles = waves.reduce((total, wave) => total + (wave.boss ? 1 : 0) + Object.values(wave.enemies).reduce((sum, value) => sum + (value ?? 0), 0), 0);
  const threat = waves.reduce((total, wave) => total + waveThreat(wave), 0);
  const preset = loadForgePreset();
  const waveMarkup = waves.map((wave, index) => {
    const waveHostiles = (wave.boss ? 1 : 0) + Object.values(wave.enemies).reduce((sum, value) => sum + (value ?? 0), 0);
    return `<div class="editor-wave ${wave.boss ? "editor-wave--boss" : ""}">
      <div class="editor-wave__head">
        <span>S${String(index + 1).padStart(2, "0")} ${waveHostiles === 0 ? '<em class="editor-warning">EMPTY → 1 CHASER</em>' : ""}</span>
        <span class="editor-wave__tools">
          <button type="button" class="mini-button" data-action="editor-clear" data-index="${index}" title="Clear this sector" aria-label="Clear sector ${index + 1}">×</button>
          <button type="button" class="mini-button" data-action="editor-clone" data-index="${index}" title="Copy this sector to the next" aria-label="Copy sector ${index + 1}">⧉</button>
          ${(() => {
            const bk = isBossKind(wave.boss) ? wave.boss : wave.boss ? "boss" : null;
            const bm = bk ? BOSS_META[bk] : null;
            const short = bk === "obelisk" ? "OBELISK" : bk === "hydra" ? "HYDRA" : bk === "eclipse" ? "UMBRA" : bk === "chronarch" ? "CHRONARCH" : bk === "boss" ? "WARDEN" : "NO BOSS";
            return `<button type="button" class="boss-toggle ${bk ? "boss-toggle--on" : ""}" style="${bm ? `--boss-c:${bm.color}` : ""}" data-action="editor-boss" data-index="${index}" aria-pressed="${Boolean(bk)}" title="Cycle: None → Warden → Solaris Obelisk → Hydra → Umbra Engine → Chronarch">${icon("crosshair", 12)}${short}</button>`;
          })()}
        </span>
      </div>
      <div class="editor-kinds">${EDITOR_KINDS.map((entry) => {
        const amount = wave.enemies[entry.kind] ?? 0;
        return `<div class="editor-kind ${amount > 0 ? "editor-kind--set" : ""}" title="${entry.label}: ${entry.threat} threat" style="--kind-color:${entry.color}">
          <span class="editor-kind__glyph">${glyph(entry.sides, entry.color)}</span>
          <span class="editor-kind__name">${entry.label}</span>
          <div class="editor-kind__ctl">
            <button type="button" data-action="editor-kind" data-index="${index}" data-kind="${entry.kind}" data-delta="-1" aria-label="Remove ${entry.label}" ${amount === 0 ? "disabled" : ""}>${icon("minus", 10)}</button>
            <strong>${amount}</strong>
            <button type="button" data-action="editor-kind" data-index="${index}" data-kind="${entry.kind}" data-delta="1" aria-label="Add ${entry.label}" ${amount === 12 ? "disabled" : ""}>${icon("plus", 10)}</button>
          </div>
        </div>`;
      }).join("")}</div>
    </div>`;
  }).join("");
  return `<div class="screen-overlay modal-overlay editor-overlay">
    <section class="editor-panel cut-panel" role="dialog" aria-modal="true" aria-labelledby="editor-title">
      <header class="editor-head">
        <div><span class="modal-kicker">PROTOCOL FORGE</span><h2 id="editor-title">Build a custom run</h2><p>${count} sectors · ${hostiles} hostiles · ${difficultyLabel(threat)} difficulty · mods every second sector</p></div>
        <button type="button" class="icon-button" data-action="close-modal" aria-label="Close forge">${icon("close", 16)}</button>
      </header>
      <div class="editor-wavecount">
        <span>SECTORS</span>
        <button type="button" class="step-button" data-action="editor-wave-count" data-delta="-1" aria-label="Fewer sectors" ${count <= 1 ? "disabled" : ""}>${icon("minus", 14)}</button>
        <strong>${count}</strong>
        <button type="button" class="step-button" data-action="editor-wave-count" data-delta="1" aria-label="More sectors" ${count >= 10 ? "disabled" : ""}>${icon("plus", 14)}</button>
        <span class="editor-summary">QUEUED <b>${hostiles}</b> · THREAT <b>${Math.round(threat)}</b> · ${difficultyLabel(threat)}${hostiles > 200 ? ' · <em class="editor-warning">OVERLOAD: MAY CHUG ON PHONES</em>' : ""}</span>
      </div>
      <div class="preset-bar">
        <button type="button" class="link-button" data-action="preset-save">SAVE PRESET</button>
        <button type="button" class="link-button" data-action="preset-load" ${preset ? "" : "disabled"}>LOAD PRESET</button>
        <button type="button" class="link-button" data-action="editor-randomize">RANDOMIZE</button>
        <button type="button" class="link-button" data-action="editor-reset">CLEAR ALL</button>
        <span>${preset ? "ONE LOCAL PRESET" : "SAVE A PRESET TO REUSE"}</span>
      </div>
      <div class="editor-waves">${waveMarkup}</div>
      <footer class="editor-foot">
        <button type="button" class="text-button" data-action="close-modal">Cancel</button>
        <button type="button" class="vector-button vector-button--primary" data-action="deploy-custom">${icon("play", 16)}Deploy protocol</button>
      </footer>
    </section>
  </div>`;
}

export { EDITOR_KINDS, editorScreen, glyph };
