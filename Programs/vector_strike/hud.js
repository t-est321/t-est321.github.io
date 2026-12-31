// hud.js — In-run HUD: hull, wave, ticker, dash meter, boss glyph.

import { $, clamp, escapeHTML, formatCountdown, formatNumber, formatTime, hudMount, settings, state, touchDash } from "./core.js";
import { icon } from "./feedback.js";
import { glyph } from "./editor.js";
import { MODE_LABELS } from "./modes.js";
import { sanitizeCallsignColor } from "./storage.js";


/* ------------------------------------------------------------------ */
/* Billboard ticker feed                                               */
/* ------------------------------------------------------------------ */
function pushTicker(hud) {
  if (!hud || state.status !== "playing") return;
  const push = (text, cls = "") => {
    state.ticker.push({ text, cls });
    if (state.ticker.length > 6) state.ticker.shift();
    state.tickerVersion += 1;
  };
  if (hud.wave !== state.lastTickerWave) {
    state.lastTickerWave = hud.wave;
    state.lowHullNoted = false;
    push(`SECTOR ${String(hud.wave).padStart(2, "0")}${hud.preview ? " — " + hud.preview : ""}`, "tick-wave");
  }
  const bossName = hud.boss ? hud.boss.name : null;
  if (bossName && bossName !== state.lastTickerBoss) {
    state.lastTickerBoss = bossName;
    push(`!! ${bossName} DETECTED !!`, "tick-danger");
  } else if (!bossName && state.lastTickerBoss) {
    push(`${state.lastTickerBoss} DOWN`, "tick-good");
    state.lastTickerBoss = null;
  }
  for (const m of [10, 25, 50, 100, 200]) {
    if (hud.combo >= m && state.lastMilestone < m) {
      state.lastMilestone = m;
      push(`CHAIN ${m} — ${hud.multiplier}x MULTIPLIER`, "tick-gold");
    }
  }
  if (hud.combo === 0) state.lastMilestone = 0;
  if (hud.hp === 1 && !state.lowHullNoted) {
    state.lowHullNoted = true;
    push("! HULL CRITICAL — FIND COVER !", "tick-danger");
  }
  if (hud.newBest && !state.recordToasted) push("NEW LOCAL RECORD", "tick-gold");
}

function resetTicker() {
  state.ticker = [];
  state.tickerVersion = 0;
  state.lastTickerWave = 0;
  state.lastTickerBoss = null;
  state.lastMilestone = 0;
  state.lowHullNoted = false;
}

/* ------------------------------------------------------------------ */
/* HUD                                                                */
/* ------------------------------------------------------------------ */
function bossGlyphSvg(kind) {
  const sides = kind === "obelisk" ? 8 : kind === "hydra" ? 3 : kind === "eclipse" ? 8 : kind === "chronarch" ? 12 : kind === "hunter" ? 3 : 6;
  const color = kind === "obelisk" ? "#ffbd45" : kind === "hydra" ? "#3effc8" : kind === "eclipse" ? "#a275ff" : kind === "chronarch" ? "#5edcff" : kind === "hunter" ? "#ff5f67" : "#ff5fc8";
  const points = Array.from({ length: sides }, (_, i) => {
    const a = -Math.PI / 2 + (i / sides) * Math.PI * 2;
    return `${(6 + Math.cos(a) * 4.6).toFixed(1)},${(6 + Math.sin(a) * 4.6).toFixed(1)}`;
  }).join(" ");
  return `<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><polygon points="${points}" fill="none" stroke="${color}" stroke-width="1.5"/></svg>`;
}

function mountHud(style) {
  state.hudMountedStyle = style;
  state.lastTickerRendered = -1;
  state.lastComboShown = 0;
  if (style === "billboard") {
    hudMount.innerHTML = `<div class="billboard" role="region" aria-label="Arcade scoreboard">
      <div class="bb-top">
        <div class="bb-score">
          <span class="bb-label">SCORE</span>
          <strong class="led" data-h="score">0000000</strong>
          <small data-h="sub">BEST — · 0% ACC</small>
          <span class="bb-record" data-h="record" hidden>★ NEW RECORD ★</span>
        </div>
        <div class="bb-sector">
          <span class="bb-label" data-h="mode">ENDLESS PROTOCOL</span>
          <strong data-h="sector">SEC 01 · T+0:00</strong>
          <span class="bb-blocks" data-h="blocks" title="Sector clear progress">░░░░░░░░░░░░ 0 LEFT</span>
          <small class="bb-preview" data-h="preview" hidden></small>
        </div>
        <div class="bb-status">
          <span class="bb-label" data-h="hulllabel">HULL</span>
          <div class="bb-hull" data-h="hull"></div>
          <small data-h="meta">0 KILLS · 0 SHD</small>
          <div class="bb-dash"><i data-h="dash"></i></div>
        </div>
      </div>
      <div class="bb-boss" data-h="boss" hidden>
        <span data-h="bossname"></span>
        <strong data-h="bosshp"></strong>
        <div class="bb-boss-track"><i data-h="bossbar"></i></div>
      </div>
      <div class="bb-combo" data-h="combo" hidden>
        <span data-h="combolabel"></span>
        <strong data-h="combomult"></strong>
        <div class="bb-combo-track"><i data-h="combobar"></i></div>
      </div>
      <div class="bb-ticker" aria-hidden="true"><div class="bb-ticker-inner" data-h="ticker"><span></span></div></div>
      <div class="bb-top3" data-h="top3" aria-hidden="true" hidden></div>
      <div class="bb-warning" data-h="warn" aria-hidden="true" hidden>!! HULL CRITICAL !!</div>
    </div>`;
  } else {
    hudMount.innerHTML = `<div class="hud-top">
      <div class="hud-score">
        <span>SCORE</span>
        <strong data-h="score">0000000</strong>
        <small class="hud-best" data-h="sub">0 KILLS · 0 SHARDS</small>
        <div class="hud-best-bar" data-h="bestbar" title="Progress toward your local best" hidden><i></i></div>
        <small data-h="ovr" hidden></small>
        <span class="hud-record" data-h="record" hidden>NEW LOCAL RECORD</span>
      </div>
      <div class="hud-sector">
        <span data-h="mode">ENDLESS PROTOCOL</span>
        <strong data-h="sector">SECTOR 01</strong>
        <small data-h="left">0 HOSTILES LEFT</small>
        <small class="hud-preview" data-h="preview" title="Sector composition" hidden></small>
        <b class="time-elapsed" data-h="timer" aria-label="Run timer">T+0:00</b>
        <div class="hud-wave-track" title="Sector clear progress"><i data-h="wavebar"></i></div>
        <small class="hud-wavepct" data-h="wavepct" title="Sector cleared">0%</small>
      </div>
      <div class="hud-status">
        <div class="hull-row"><span>HULL</span><div data-h="hull"></div></div>
        <div class="shield-row">${icon("shield", 13)}<span data-h="shield">NO SHIELD</span></div>
        <div class="hud-scale" data-h="scale">CHAIN 0 · 0K · 0%</div>
        <span class="hud-lowhull" data-h="lowhull" hidden>HULL CRITICAL</span>
      </div>
    </div>
    <div class="hud-mobile-bar" aria-hidden="true">
      <div class="hm-left">
        <div class="hm-hull" data-h="mhull"></div>
        <span class="hm-shield" data-h="mshield" hidden></span>
      </div>
      <div class="hm-center">
        <strong data-h="msector">S01 · T+0:00</strong>
        <div class="hm-track"><i data-h="mwave"></i></div>
      </div>
      <div class="hm-right">
        <span data-h="mleft">0 LEFT</span>
        <small data-h="mshards">0 SHD</small>
        <div class="hm-dash" title="Phase dash charge"><i data-h="mdash"></i></div>
      </div>
    </div>
    <div class="boss-hud" data-h="boss" hidden>
      <div><span class="boss-glyph" data-h="bossglyph" aria-hidden="true"></span><span data-h="bossname"></span><strong data-h="bosshp"></strong></div>
      <div class="boss-track">
        <i data-h="bossbar"></i>
        <em data-h="bseg1" style="left:33.333%"></em>
        <em data-h="bseg2" style="left:66.666%"></em>
      </div>
    </div>
    <div class="combo-hud" data-h="combo" hidden>
      <span data-h="combolabel"></span>
      <strong data-h="combomult"></strong>
      <div class="combo-track" data-h="combotrack"><i data-h="combobar"></i></div>
    </div>
    <div class="dash-hud">
      <div>${icon("bolt", 13)}<span>PHASE DASH</span><kbd>SHIFT</kbd></div>
      <div class="dash-track"><i data-h="dash"></i></div>
    </div>
    <div class="resource-hud">${icon("spark", 13)}<strong data-h="shards">0</strong><span>SHARDS</span></div>`;
  }
  const refs = {};
  hudMount.querySelectorAll("[data-h]").forEach((node) => { refs[node.dataset.h] = node; });
  refs._hullKey = "";
  refs._top3Key = "";
  state.hudRefs = refs;
}

function renderHud() {
  const inRun = ["playing", "paused", "upgrade"].includes(state.status);
  hudMount.hidden = !inRun;
  touchDash.hidden = state.status !== "playing";
  if (!inRun) {
    if (state.hudMountedStyle !== "") {
      hudMount.innerHTML = "";
      state.hudMountedStyle = "";
      state.hudRefs = null;
      state.hudKey = "";
      state.lastTickerRendered = -1;
      state.lastComboShown = 0;
    }
    return;
  }
  const hud = state.hud;
  if (!hud) return;
  const style = settings.hudStyle === "billboard" ? "billboard" : "modern";
  if (state.hudMountedStyle !== style || !state.hudRefs) mountHud(style);
  const r = state.hudRefs;
  const mode = state.runMode;
  const modeName = (MODE_LABELS[mode] || mode).toUpperCase();
  const accuracy = hud.shots > 0 ? Math.round((hud.hits / hud.shots) * 100) : 0;
  const wavePct = hud.waveTotal > 0 ? clamp((hud.waveDefeated / hud.waveTotal) * 100, 0, 100) : 0;
  const timeText = hud.timeLeft !== null ? formatCountdown(hud.timeLeft) : `T+${formatTime(hud.elapsed)}`;
  const timeCritical = hud.timeLeft !== null && hud.timeLeft < 15;
  const boss = hud.boss;
  const scoreStr = String(Math.round(hud.score)).padStart(7, "0");
  const hullKey = `${hud.hp}/${hud.maxHp}`;

  if (style === "billboard") {
    r.score.textContent = scoreStr;
    r.sub.textContent = `BEST ${hud.best > 0 ? formatNumber(hud.best) : "—"} · ${accuracy}% ACC`;
    r.record.hidden = !hud.newBest;
    r.mode.textContent = modeName;
    r.sector.textContent = `SEC ${String(hud.wave).padStart(2, "0")}${hud.totalWaves ? "/" + String(hud.totalWaves).padStart(2, "0") : ""} · ${timeText}`;
    const blocks = window.innerWidth < 400 ? 8 : 12;
    const filled = hud.waveTotal > 0 ? Math.round((hud.waveDefeated / hud.waveTotal) * blocks) : 0;
    r.blocks.textContent = `${"▓".repeat(filled)}${"░".repeat(blocks - filled)} ${hud.enemies} LEFT`;
    r.preview.hidden = !hud.preview;
    if (hud.preview) r.preview.textContent = hud.preview;
    r.hulllabel.textContent = hud.shield > 0 ? `HULL + SH×${hud.shield}` : "HULL";
    if (r._hullKey !== hullKey) {
      r._hullKey = hullKey;
      r.hull.innerHTML = Array.from({ length: hud.maxHp }, (_, i) => `<i class="${i < hud.hp ? "bb-hull--on" : ""}">▮</i>`).join("");
    }
    r.meta.textContent = hud.overdrive > 0 ? `OVR ${hud.overdrive.toFixed(1)}s` : `${hud.kills} KILLS · ${hud.shards} SHD`;
    r.dash.style.width = `${Math.round(hud.dashProgress * 100)}%`;
    r.dash.className = hud.dashProgress >= 1 ? "bb-dash--ready" : "";
    r.boss.hidden = !boss;
    if (boss) {
      const hunter = boss.name === "THE HUNTER";
      r.boss.className = hunter ? "bb-boss bb-boss--hunter" : "bb-boss";
      r.boss.style.setProperty("--boss-color", boss.color || "#ff70c6");
      r.bossname.textContent = `${boss.name} — ${hunter ? "ELITE" : "PHASE " + boss.phase}`;
      r.bosshp.textContent = `${Math.round((boss.hp / boss.maxHp) * 100)}% · ${formatNumber(Math.max(0, Math.ceil(boss.hp)))} HP`;
      r.bossbar.style.width = `${clamp((boss.hp / boss.maxHp) * 100, 0, 100)}%`;
    }
    r.combo.hidden = hud.combo <= 1;
    if (hud.combo > 1) {
      r.combolabel.textContent = `CHAIN ${hud.combo}`;
      r.combomult.textContent = `${hud.multiplier}×`;
      r.combobar.style.width = `${Math.round(hud.comboProgress * 100)}%`;
    }
    // Update scrolling marquee text only when ticker entries actually change so animation never resets!
    if (state.lastTickerRendered !== state.tickerVersion) {
      state.lastTickerRendered = state.tickerVersion;
      const tickerText = state.ticker.length
        ? state.ticker.map((t) => t.text).join(" +++ ")
        : `${modeName} — GOOD HUNTING, ${state.name}`;
      const span = r.ticker.firstElementChild;
      if (span) span.textContent = `${tickerText} +++ ${tickerText}`;
    }
    const top3 = state.scores.slice(0, 3);
    const top3Key = top3.map((e) => e.id + e.score).join(",");
    if (r._top3Key !== top3Key) {
      r._top3Key = top3Key;
      r.top3.hidden = top3.length === 0;
      r.top3.innerHTML = top3.map((e, i) => `<span>${i + 1}. <b style="color:${sanitizeCallsignColor(e.color)}">${escapeHTML(e.name)}</b> ${formatNumber(e.score)}</span>`).join("<em>·</em>");
    }
    r.warn.hidden = hud.hp !== 1;
    return;
  }

  // Modern HUD surgical updates
  r.score.textContent = scoreStr;
  r.sub.textContent = hud.best > 0
    ? `BEST ${formatNumber(hud.best)} · ${accuracy}% ACC`
    : `${hud.kills} KILLS · ${hud.shards} SHARDS`;
  const bestPct = hud.best > 0 ? clamp((hud.score / hud.best) * 100, 0, 100) : 0;
  r.bestbar.hidden = !(hud.best > 0);
  if (hud.best > 0) r.bestbar.firstElementChild.style.width = `${bestPct}%`;
  r.wavepct.textContent = `${Math.round(wavePct)}%`;
  r.lowhull.hidden = hud.hp !== 1;
  r.ovr.hidden = hud.overdrive <= 0;
  if (hud.overdrive > 0) r.ovr.textContent = `OVERDRIVE ${hud.overdrive.toFixed(1)}s`;
  r.record.hidden = !hud.newBest;
  r.mode.textContent = modeName;
  const secTag = `${String(hud.wave).padStart(2, "0")}${hud.totalWaves ? " / " + String(hud.totalWaves).padStart(2, "0") : ""}`;
  r.sector.textContent = `SECTOR ${secTag}`;
  r.left.textContent = `${hud.enemies} HOSTILES LEFT`;
  r.preview.hidden = !hud.preview;
  if (hud.preview) r.preview.textContent = hud.preview;
  r.timer.textContent = timeText;
  r.timer.className = hud.timeLeft !== null ? (timeCritical ? "time-critical" : "") : "time-elapsed";
  r.wavebar.style.width = `${wavePct}%`;
  if (r._hullKey !== hullKey) {
    r._hullKey = hullKey;
    const pips = Array.from({ length: hud.maxHp }, (_, i) => `<i class="hull-pip ${i < hud.hp ? "hull-pip--full" : ""}" title="Hull ${i + 1} of ${hud.maxHp}"></i>`).join("");
    r.hull.innerHTML = pips;
    r.mhull.innerHTML = pips;
  }
  r.shield.textContent = hud.shield > 0 ? `SHIELD ×${hud.shield}` : "NO SHIELD";
  r.scale.textContent = `CHAIN ${hud.combo} · ${hud.kills}K · ${accuracy}%`;
  // Mobile tactical strip mirrors
  r.mshield.hidden = hud.shield <= 0;
  if (hud.shield > 0) r.mshield.textContent = `SH×${hud.shield}`;
  r.msector.textContent = `S${String(hud.wave).padStart(2, "0")}${hud.totalWaves ? "/" + hud.totalWaves : ""} · ${timeText}`;
  r.msector.className = timeCritical ? "time-critical" : "";
  r.mwave.style.width = `${wavePct}%`;
  r.mleft.textContent = `${hud.enemies} LEFT`;
  r.mshards.textContent = hud.overdrive > 0 ? `OVR ${hud.overdrive.toFixed(0)}s` : `${hud.shards} SHD`;

  r.boss.hidden = !boss;
  if (boss) {
    const hunter = boss.name === "THE HUNTER";
    r.boss.className = hunter ? "boss-hud boss-hud--hunter" : "boss-hud";
    r.boss.style.setProperty("--boss-color", boss.color || "#ff70c6");
    r.bossname.textContent = boss.name;
    r.bossglyph.innerHTML = bossGlyphSvg(boss.kind);
    r.bosshp.innerHTML = `${hunter ? "ELITE" : `PHASE ${boss.phase}`} · <em class="boss-percent">${Math.round((boss.hp / boss.maxHp) * 100)}% · ${formatNumber(Math.max(0, Math.ceil(boss.hp)))} HP</em>`;
    r.bossbar.style.width = `${clamp((boss.hp / boss.maxHp) * 100, 0, 100)}%`;
    r.bseg1.hidden = hunter;
    r.bseg2.hidden = hunter;
  }

  r.combo.hidden = hud.combo <= 1;
  if (hud.combo > 1) {
    const tier = hud.multiplier >= 8 ? "MAX" : hud.multiplier >= 4 ? "BLAZING" : hud.multiplier >= 2 ? "RISING" : "";
    r.combolabel.innerHTML = `CHAIN ${hud.combo}${tier ? ` · <em>${tier}</em>` : ""}`;
    r.combomult.textContent = `${hud.multiplier}×`;
    r.combotrack.className = hud.comboProgress < 0.25 ? "combo-track combo-track--low" : "combo-track";
    r.combobar.style.width = `${Math.round(hud.comboProgress * 100)}%`;
    if (hud.combo > state.lastComboShown && !settings.reducedMotion) {
      r.combo.classList.remove("combo-hud--pop");
      void r.combo.offsetWidth;
      r.combo.classList.add("combo-hud--pop");
    }
  }
  state.lastComboShown = hud.combo;

  r.dash.style.width = `${Math.round(hud.dashProgress * 100)}%`;
  r.dash.className = hud.dashProgress >= 1 ? "dash-ready" : "";
  r.mdash.style.width = `${Math.round(hud.dashProgress * 100)}%`;
  r.shards.textContent = String(hud.shards);
}

function syncDash() {
  const playing = state.status === "playing";
  if (touchDash.hidden === playing) touchDash.hidden = !playing;
  if (!playing) return;
  const pct = Math.round(clamp(state.hud?.dashProgress ?? 1, 0, 1) * 100);
  if (pct === state.lastDashPct) return;
  state.lastDashPct = pct;
  const bar = touchDash.querySelector("i");
  if (bar) bar.style.transform = `scaleX(${pct / 100})`;
  touchDash.classList.toggle("touch-dash--ready", pct >= 100);
}

export { pushTicker, renderHud, resetTicker, syncDash };
