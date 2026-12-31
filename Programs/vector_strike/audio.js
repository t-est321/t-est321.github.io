import { loadVolume } from "./storage.js";

// Vector Strike audio — powered by Sound.js v2.0.0.
// The global SOUND singleton is loaded by index.html from the upstream Sound.js website.
// Keeping this bridge free of a side-effect import ensures the game uses that shared singleton.

function S() {
  return typeof window !== "undefined" ? window.SOUND || null : null;
}

let audioFailureReported = false;
function reportAudioFailure(effect, error) {
  if (audioFailureReported) return;
  audioFailureReported = true;
  if (typeof window !== "undefined" && typeof CustomEvent === "function") {
    window.dispatchEvent(new CustomEvent("vs:audio-failure", {
      detail: { effect, error: String(error?.message || error || "unknown error") },
    }));
  }
}

let sharedVolume = 0.8;
let sharedMuted = false;
let uiSoundsEnabled = true;
try {
  const stored = Number(loadVolume());
  if (Number.isFinite(stored)) sharedVolume = Math.max(0, Math.min(1, stored));
} catch { /* storage optional */ }

// Fallback synth graph, shared by every VectorAudio instance. Previously each instance created its
// own AudioContext in resume(), so the engine and the UI could end up driving two contexts (double
// CPU cost, sounds layered on top of each other, mute reaching only one of them).
const fallback = { context: null, master: null };
function ensureFallbackContext(volume, muted) {
  if (!fallback.context) {
    const Ctx = typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext : null;
    if (!Ctx) return null;
    fallback.context = new Ctx();
    fallback.master = fallback.context.createGain();
    fallback.master.gain.value = muted ? 0 : volume * 0.28;
    fallback.master.connect(fallback.context.destination);
  }
  if (fallback.context.state === "suspended") void fallback.context.resume().catch((error) => reportAudioFailure("fallback audio resume", error));
  return fallback.context;
}

class VectorAudio {
  // State (mute, volume, UI flag) is module-level and therefore shared between the UI and the
  // engine by construction. Keep a single instance anyway (`uiAudio`) so per-instance throttles
  // are not duplicated.
  constructor() {
    this._musicHook = null;
    this.lastShot = 0;
    this.lastShard = 0;
    this.lastHit = 0;
    this.lastBlip = 0;
    this.lastHover = 0;
    // Minimal fallback synth if the upstream Sound.js script is unavailable.
    this.context = null;
    this.master = null;
  }

  // MusicPlayer registers itself so mute / master-volume changes reach the music bus too.
  // Previously the music bus ignored both controls (its own gain node was never told).
  setMusicHook(hook) { this._musicHook = hook && typeof hook === "object" ? hook : null; }
  notifyMusic() {
    const hook = this._musicHook;
    if (!hook) return;
    try {
      if (typeof hook.setMuted === "function") hook.setMuted(sharedMuted);
      if (typeof hook.syncMasterVolume === "function") hook.syncMasterVolume();
    } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  get muted() { return sharedMuted; }
  set muted(value) { sharedMuted = Boolean(value); }
  get volume() { return sharedVolume; }
  set volume(value) { sharedVolume = Math.max(0, Math.min(1, Number(value) || 0)); }

  setMuted(muted) {
    sharedMuted = Boolean(muted);
    const s = S();
    if (s && s.state && s.state() !== "uninitialized") {
      try {
        if (sharedMuted) s.mute();
        else { s.unmute(); s.volume(sharedVolume); }
      } catch (error) { reportAudioFailure("Sound.js audio call", error); }
    } else if (s) {
      // Avoid waking AudioContext prematurely before user gesture while staying in sync.
      s._muted = sharedMuted;
      s._vol = sharedVolume;
      s._savedVol = sharedVolume;
    }
    if (fallback.master && fallback.context) {
      fallback.master.gain.setTargetAtTime(sharedMuted ? 0 : sharedVolume * 0.28, fallback.context.currentTime, 0.02);
    }
    this.notifyMusic();
  }

  setUiSounds(enabled) {
    uiSoundsEnabled = enabled !== false;
  }

  setVolume(volume) {
    sharedVolume = Math.max(0, Math.min(1, Number(volume) || 0));
    const s = S();
    if (s) {
      try {
        if (s.state && s.state() !== "uninitialized" && !sharedMuted) s.volume(sharedVolume);
        else { s._vol = sharedVolume; s._savedVol = sharedVolume; }
      } catch (error) { reportAudioFailure("Sound.js audio call", error); }
    }
    if (fallback.master && fallback.context && !sharedMuted) {
      fallback.master.gain.setTargetAtTime(sharedVolume * 0.28, fallback.context.currentTime, 0.02);
    }
    this.notifyMusic();
  }

  getVolume() { return sharedVolume; }

  resume() {
    const s = S();
    if (s) {
      try {
        s._vol = sharedVolume;
        s._savedVol = sharedVolume;
        s.resume();
        if (sharedMuted) s.mute();
        else { s.unmute(); s.volume(sharedVolume); }
      } catch (error) { reportAudioFailure("Sound.js audio call", error); }
      return;
    }
    // Fallback synth init (shared graph).
    try {
      const ctx = ensureFallbackContext(sharedVolume, sharedMuted);
      if (ctx) { this.context = ctx; this.master = fallback.master; }
    } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  suspend() {
    const s = S();
    if (s) { try { s.suspend(); } catch (error) { reportAudioFailure("Sound.js audio call", error); } }
  }

  stopAll() {
    const s = S();
    if (s) { try { s.hush(); } catch (error) { reportAudioFailure("Sound.js audio call", error); } }
  }

  ready() {
    const s = S();
    return Boolean(s);
  }

  // ---- internal fallback tone (only when SOUND missing) ----
  tone(frequency, duration, volume, type = "sine", slide = 1) {
    if (!fallback.context || !fallback.master || this.muted) return;
    this.context = fallback.context;
    this.master = fallback.master;
    try {
      const now = this.context.currentTime;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, frequency * slide), now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(1e-4, now + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  now() {
    const s = S();
    if (s && s.state && s.state() === "running") { try { return s.now(); } catch (error) { reportAudioFailure("Sound.js audio call", error); } }
    return 0;
  }

  throttled(key, seconds) {
    const t = this.now() || performance.now() / 1000;
    if (t - this[key] < seconds) return true;
    this[key] = t;
    return false;
  }

  // ---- game sounds (all via SOUND, stereo-panned where positional) ----
  shoot(pitch = 1, pan = 0) {
    if (this.muted || this.throttled("lastShot", 0.035)) return;
    const s = S();
    if (!s) { this.tone(500 * pitch, 0.055, 0.085, "square", 0.55); return; }
    try { s.laser(Math.round(760 * pitch), 0.09, 0.11, { pan }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  hit(pitch = 1, pan = 0) {
    if (this.muted || this.throttled("lastHit", 0.03)) return;
    const s = S();
    if (!s) { this.tone(160 * pitch, 0.045, 0.06, "sawtooth", 1.8); return; }
    try { s.zap(Math.round(900 * pitch), 0.07, 0.1, { pan }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  explode(big = false, pan = 0) {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try {
      if (big) { s.boom({ vol: 0.5 }); s.crash({ dur: 0.5, vol: 0.14 }); }
      else s.noise(0.16, 0.2, "white", { filterType: "lowpass", freq: 1400, attack: 0.002, pan });
    } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  hurt() {
    if (this.muted) return;
    const s = S();
    if (!s) { this.tone(180, 0.32, 0.18, "square", 0.3); return; }
    try { s.hurt({ vol: 0.6 }); s.kick({ vol: 0.4, when: 0.02 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  dash() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.sweep(0.18, true, { vol: 0.16 }); s.sine(220, 0.16, 0.09, { slide: 700 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  pickup() {
    if (this.muted) return;
    const s = S();
    if (!s) { this.tone(440, 0.12, 0.12, "sine", 2); return; }
    try { s.pickup({}); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  shard(step = 0) {
    if (this.muted || this.throttled("lastShard", 0.055)) return;
    const s = S();
    if (!s) { this.tone(880, 0.06, 0.045, "triangle", 1.6); return; }
    try {
      // Rising pentatonic ladder — shards sing as you vacuum them.
      const scale = [880, 990, 1109, 1319, 1480, 1760];
      s.triangle(scale[Math.min(scale.length - 1, Math.floor(step) % scale.length)], 0.08, 0.12);
    } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  graze() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.tone({ freq: 1560, dur: 0.05, vol: 0.1, type: "sine" }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  wave() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.triangle(262, 0.16, 0.12); s.triangle(392, 0.2, 0.1, { when: 0.09 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  waveClear() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.chord("C4", "major", 4, 0.5, { vol: 0.2 }); s.arp(["C5", "E5", "G5", "C6"], 0.09, { type: "triangle", vol: 0.16 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  boss() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.siren(660, 110, 2.5, 0.7, { vol: 0.13 }); s.boom({ vol: 0.45, when: 0.1 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  hunter() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.sawtooth(196, 0.4, 0.15, { slide: 98 }); s.zap(1400, 0.14, 0.14, { when: 0.15 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  spawnBlip() {
    if (this.muted || this.throttled("lastBlip", 0.09)) return;
    const s = S();
    if (!s) return;
    try { s.square(300, 0.04, 0.05, { slide: 420 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  streak() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.square(660, 0.07, 0.1); s.square(990, 0.09, 0.09, { when: 0.06 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  milestone() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.melody(["C5:0.5", "E5:0.5", "G5:1"], 160, { type: "triangle", vol: 0.2 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  heartbeat() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.kick({ vol: 0.55 }); s.kick({ vol: 0.38, when: 0.18 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  heartbeatSoft() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.sine(70, 0.12, 0.2, { slide: 45 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  fanfare() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.arp(["C4", "E4", "G4", "C5", "E5", "G5"], 0.08, { type: "square", vol: 0.09 }); s.coin({ when: 0.5, vol: 0.35 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  hover() {
    if (this.muted || !uiSoundsEnabled || this.throttled("lastHover", 0.06)) return;
    const s = S();
    // Never create an AudioContext from a passive hover before user gesture unlock.
    if (!s || (s.state && s.state() !== "running")) return;
    try { s.tone({ freq: 700, dur: 0.03, vol: 0.035, type: "sine" }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  select() {
    if (this.muted || !uiSoundsEnabled) return;
    const s = S();
    if (!s) { this.tone(360, 0.09, 0.08, "square", 1.4); return; }
    try { s.tone({ freq: 520, dur: 0.07, vol: 0.12, type: "triangle" }); s.tone({ freq: 780, dur: 0.06, vol: 0.09, type: "triangle", when: 0.05 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  upgrade() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.chord("G3", "major", 3, 0.6, { vol: 0.14 }); s.pickup({ when: 0.05 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  gameOver() {
    if (this.muted) return;
    const s = S();
    if (!s) { this.tone(220, 0.8, 0.18, "sawtooth", 0.18); return; }
    try { s.progression([["A2", "minor", 1], ["F2", "major", 1], ["C3", "major", 1], ["G2", "major", 2]], 72, { vol: 0.16 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  victory() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.progression([["C3", "major", 1], ["G2", "major", 1], ["A2", "minor", 1], ["F2", "major", 2]], 96, { vol: 0.16 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  tick() {
    if (this.muted || !uiSoundsEnabled) return;
    const s = S();
    if (!s) return;
    try { s.rim({ vol: 0.25 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  countTick(final = false) {
    if (this.muted || !uiSoundsEnabled) return;
    const s = S();
    if (!s) return;
    try { s.tone({ freq: final ? 1320 : 990, dur: 0.05, vol: 0.09, type: "triangle" }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  mineDrop(pan = 0) {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.tone({ freq: 240, slide: 120, dur: 0.1, vol: 0.08, type: "triangle", pan }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  minePop(pan = 0) {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.noise(0.18, 0.17, "pink", { filterType: "bandpass", freq: 720, attack: 0.002, pan }); s.tone({ freq: 180, slide: 55, dur: 0.18, vol: 0.12, type: "sawtooth", pan }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  blink(pan = 0) {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.sweep(0.22, false, { vol: 0.15 }); s.tone({ freq: 680, slide: 210, dur: 0.22, vol: 0.1, type: "sine", pan }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  laserSweep() {
    if (this.muted) return;
    const s = S();
    if (!s) return;
    try { s.sawtooth(140, 0.55, 0.1, { slide: 320 }); s.sweep(0.5, true, { vol: 0.12 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  shopBuy() {
    if (this.muted || !uiSoundsEnabled) return;
    const s = S();
    if (!s) return;
    try { s.arp(["E5", "G#5", "B5", "E6"], 0.055, { type: "triangle", vol: 0.11 }); s.coin({ when: 0.22, vol: 0.32 }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }

  shopDenied() {
    if (this.muted || !uiSoundsEnabled) return;
    const s = S();
    if (!s) return;
    try { s.tone({ freq: 170, slide: 115, dur: 0.14, vol: 0.12, type: "sawtooth" }); } catch (error) { reportAudioFailure("Sound.js audio call", error); }
  }
}

const uiAudio = new VectorAudio();

export { VectorAudio, uiAudio };
export function getSOUND() { return S(); }
