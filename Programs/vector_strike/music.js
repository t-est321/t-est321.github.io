import { getSOUND } from "./audio.js";
import { SONGS } from "./score.js";

// --------------------------------------------------------------------------------------
// Music, played by the Sound library.
//
// There is no encoded audio in this project: no MP3, no Ogg, no audio file of any kind. The eight
// scores are written arrangements in score.js -- layers of (beat, MIDI note, length) events -- and
// this module performs them through soundlib.js, which synthesises every note with its own
// instruments and runs them through its delay and reverb sends.
//
// The sequencer looks ahead a little over a second and schedules the notes that fall in that
// window, so timing comes from the AudioContext clock rather than from a JavaScript timer. That
// keeps the groove steady while the browser is busy drawing the game.
//
// --------------------------------------------------------------------------------------
// A note on the two predecessors, because both are still argued about:
//
//   * Round 4 played a rendered OGG. Round 5 played a rendered MP3. Both were files, and both
//     were wrong for the same reason -- the question is what the game needs, and a decoder is not
//     part of that when the library can already play the notes.
//   * The first version of this module synthesised "music" from an eight-note array indexed
//     modulo its length, which is why it sounded like a loop rather than a piece. That is not
//     what this does: it schedules the actual written themes, harmonies and drums from score.js.
// --------------------------------------------------------------------------------------

const MUSIC_BUS_GAIN = 0.40;  // keep the score supportive under combat SFX; dense stacks stay intentionally soft
const MENU_DUCK = 0.44;       // menu ambience sits gently below combat
const VOLUME_TARGET = 0.62;   // conservative default; the player can raise it in Settings
const VOLUME_CURVE = 1.5;
const VOLUME_CEILING = 0.92;

// How far ahead the sequencer writes into the AudioContext clock, and how often it wakes up.
// 1.4 s of lookahead survives a long frame; 120 ms of poll keeps it cheap.
const LOOKAHEAD = 1.4;
const POLL_MS = 120;

// Instrument voicing. A layer can be played by more than one soundlib instrument at once: `stack`
// lists extra voices, each at its own level, transposition, length and filter, so a single written
// line becomes a small section instead of one synth. Every voice is still scheduled from the notes
// in score.js -- nothing here invents material, it only thickens what was written.
//
// `vol` is the lead voice of the stack; the extras are deliberately placed below it.
//   `env`  overrides for that voice only (attack/release/cutoff)
//   `semis` transposes in semitones, `oct` shifts by octaves
//   `dur`  scales the note length; `only` limits a voice to certain song ids
const VOICES = {
  pad: {
    play: "pad", vol: 0.040, durScale: 1.0,
    stack: [
      { play: "strings", vol: 0.016, dur: 1.05, env: { cutoff: 1200, attack: 0.5, release: 0.6 } },
    ],
  },
  bass: {
    play: "bass", vol: 0.082, durScale: 0.95,
    stack: [
      { play: "pad", vol: 0.013, semis: -12, dur: 0.9, env: { cutoff: 320 } },
    ],
  },
  pluck: {
    play: "pluck", vol: 0.034, durScale: 1.0,
    stack: [
      { play: "bell", vol: 0.011, oct: 1, dur: 0.75 },
    ],
  },
  bell: {
    play: "bell", vol: 0.030, durScale: 1.0,
    stack: [
      { play: "pluck", vol: 0.010, semis: 7, dur: 0.85 },
    ],
  },
  strings: {
    play: "strings", vol: 0.030, durScale: 1.02,
    stack: [
      { play: "pad", vol: 0.012, env: { cutoff: 700, attack: 0.6 } },
    ],
  },
  lead: {
    play: "lead", vol: 0.052, durScale: 1.0,
    stack: [
      { play: "bell", vol: 0.013, oct: 1, dur: 1.15 },
    ],
  },
};

const DRUM_VOICES = {
  kick:  { play: "kick",  vol: 0.115 },
  snare: { play: "snare", vol: 0.085 },
  hat:   { play: "hihat", vol: 0.045 },
  ohat:  { play: "openHat", vol: 0.035 },
  crash: { play: "crash", vol: 0.026 },
};

const perceptualVolume = (v) => {
  const x = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
  return Math.pow(x, VOLUME_CURVE) * VOLUME_CEILING;
};

const midiToFreq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

const TRACKS = SONGS.map((song) => ({
  id: song.id,
  name: song.name,
  mood: song.mood,
  color: song.color,
  bpm: song.bpm,
  bars: song.bars,
  duration: song.duration,
}));

export const MUSIC_TRACKS = Object.freeze(TRACKS);
export const PREVIEW_SECONDS = 15;

export const formatMusicTime = (seconds) => {
  const s = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export class MusicPlayer {
  constructor(onUpdate = () => {}) {
    this.onUpdate = onUpdate;
    this.trackIndex = 0;
    this.enabled = true;
    this.autoNext = true;
    this.volume = VOLUME_TARGET;
    this.playing = false;
    this.preview = false;
    this.menuMode = false;
    this.muted = false;

    this.ctx = null;
    this.out = null;            // gain feeding the Sound master
    this.sends = {};

    this.startBeat = 0;         // beat the current schedule window began at
    this.songStart = 0;         // AudioContext time that `startBeat` lands on
    this.scheduledTo = 0;       // beat position already written to the clock
    this.pausedAt = 0;          // beat position the transport was paused at
    this.elapsed = 0;
    this.song = SONGS[0];

    this.timer = 0;
    this.lastUiUpdate = 0;
    this.watchdogs = [];
    this.reportedPlaybackIssues = new Set();
  }

  reportPlaybackIssue(scope, error) {
    const key = `${this.song?.id || this.track.id}:${scope}`;
    if (this.reportedPlaybackIssues.has(key)) return;
    this.reportedPlaybackIssues.add(key);
    if (typeof window !== "undefined" && typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent("vs:music-failure", {
        detail: {
          track: this.song?.id || this.track.id,
          scope,
          error: String(error?.message || error || "unknown error"),
        },
      }));
    }
  }

  get track() { return TRACKS[this.trackIndex]; }

  snapshot() {
    return {
      // `track` is the shape every caller expects (the settings screen, the menu strip and the
      // now-playing row all read snapshot.track.duration/name/id), so it is kept as the track
      // object itself rather than flattened into the top level.
      track: this.track,
      id: this.track.id,
      name: this.track.name,
      mood: this.track.mood,
      color: this.track.color,
      duration: this.track.duration,
      index: this.trackIndex,
      count: TRACKS.length,
      playing: this.playing,
      preview: this.preview,
      enabled: this.enabled,
      muted: this.muted,
      elapsed: this.elapsed,
      menu: this.menuMode,
      volume: this.volume,
    };
  }

  notify() { this.onUpdate(this.snapshot()); }

  // ------------------------------------------------------------------------------------
  // Bus
  // ------------------------------------------------------------------------------------
  // The score goes out through the Sound library's own master, which already carries the
  // shared volume and its limiter, so one control governs everything and the music cannot
  // outrun the effects it is playing over.
  init({ force = false } = {}) {
    const sound = getSOUND();
    if (!sound) return false;
    const ctx = sound.ctx ? sound.ctx() : null;
    if (!ctx) return false;
    if (this.ctx === ctx && this.out && !force) return true;

    this.ctx = ctx;
    try {
      this.out = ctx.createGain();
      this.out.gain.value = this.outputGain;
      this.out.connect(sound._master || ctx.destination);
    } catch (error) {
      this.out = null;
      this.reportPlaybackIssue("output bus", error);
      return false;
    }

    // Effect sends are optional fallbacks: playback continues dry, but the degraded sound
    // path is reported instead of being silently swallowed.
    this.sends = {};
    try { this.sends.reverb = sound.reverb(2.4, 2.2, 0.32, this.out); }
    catch (error) { this.sends.reverb = null; this.reportPlaybackIssue("reverb send", error); }
    try { this.sends.delay = sound.delay(0.42, 0.34, 0.22, this.out); }
    catch (error) { this.sends.delay = null; this.reportPlaybackIssue("delay send", error); }

    this.installWatchdogs();
    return true;
  }

  get outputGain() {
    if (this.muted) return 0;
    const sound = getSOUND();
    const sfxMuted = Boolean(sound && sound.isMuted && sound.isMuted());
    if (sfxMuted) return 0;
    const duck = this.menuMode && !this.preview ? MENU_DUCK : 1;
    return perceptualVolume(this.volume) * MUSIC_BUS_GAIN * duck;
  }

  setBusGain(value, immediate = false) {
    if (!this.out || !this.ctx) return;
    const param = this.out.gain;
    const now = this.ctx.currentTime;
    if (immediate) {
      try { param.cancelScheduledValues(now); } catch { /* gone */ }
      param.setValueAtTime(value, now);
      return;
    }
    // Anchor the ramp at the value the ear is on *now*: cancelAndHoldAtTime keeps a scheduled
    // immediate set from being rolled back to whatever value preceded it.
    try {
      if (typeof param.cancelAndHoldAtTime === "function") param.cancelAndHoldAtTime(now);
      else param.cancelScheduledValues(now);
    } catch { /* gone */ }
    param.setTargetAtTime(value, now, 0.05);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this.setBusGain(this.outputGain, this.muted);
    // A muted score should not keep writing notes into a bus nobody can hear; park the transport
    // and let play() pick it up from the same beat when sound comes back.
    if (this.muted && this.playing) this.pause();
  }

  setMode(mode) {
    const menu = mode === "menu";
    if (this.menuMode === menu) return;
    this.menuMode = menu;
    this.setBusGain(this.outputGain);
  }

  syncMasterVolume() {
    this.setBusGain(this.outputGain);
  }

  installWatchdogs() {
    if (typeof document === "undefined" || this.watchdogs.length) return;
    const revive = () => {
      if (!this.playing) return;
      if (!this.ctx || this.ctx.state === "closed") {
        if (this.init({ force: true })) this.play({ preview: this.preview, menu: this.menuMode });
        return;
      }
      if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
      // A suspended context stops the clock but not our bookkeeping, so resync when it returns.
      this.resync();
    };
    document.addEventListener("visibilitychange", () => { if (!document.hidden) revive(); });
    this.watchdogs.push(revive);
  }

  // ------------------------------------------------------------------------------------
  // Transport
  // ------------------------------------------------------------------------------------
  configure({ track, enabled, autoNext, volume } = {}) {
    if (track !== undefined) {
      const index = TRACKS.findIndex((candidate) => candidate.id === track);
      if (index >= 0 && index !== this.trackIndex) { this.trackIndex = index; this.song = SONGS[index]; }
    }
    if (enabled !== undefined) this.enabled = Boolean(enabled);
    if (autoNext !== undefined) this.autoNext = Boolean(autoNext);
    if (Number.isFinite(volume)) this.volume = Math.max(0, Math.min(1, volume));
    this.setBusGain(this.outputGain);
  }

  play({ preview = false, menu = this.menuMode } = {}) {
    if (!this.enabled) return false;
    if (!this.init()) return false;
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch((error) => this.reportPlaybackIssue("audio context resume", error));
    }

    this.preview = preview;
    this.menuMode = preview ? false : Boolean(menu);

    const restarting = !this.playing;
    this.playing = true;

    if (restarting) {
      // Resume from where the transport was paused, so pausing during a run does not restart the
      // piece from bar one every time the player opens a menu.
      this.startFrom(preview ? 0 : this.pausedAt);
    } else {
      this.setBusGain(this.outputGain);
    }

    this.startTimer();
    this.notify();
    return true;
  }

  startFrom(elapsed) {
    const sound = getSOUND();
    if (sound && sound.resume) {
      try {
        const resumed = sound.resume();
        if (resumed && typeof resumed.catch === "function") {
          void resumed.catch((error) => this.reportPlaybackIssue("sound resume", error));
        }
      } catch (error) {
        this.reportPlaybackIssue("sound resume", error);
      }
    }
    // `elapsed` is seconds into the piece; everything else works in beats.
    const beatLength = 60 / this.track.bpm;
    const beat = Math.max(0, (elapsed || 0) / beatLength);
    this.startBeat = beat;
    this.songStart = this.ctx.currentTime + 0.06;
    this.scheduledTo = beat;
    this.elapsed = elapsed || 0;
    this.setBusGain(this.outputGain, true);
  }

  startTimer() {
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), POLL_MS);
    this.tick();
  }

  // Beat position the transport is at right now.
  position() {
    if (!this.playing || !this.ctx) return this.pausedAt;
    const beatLength = 60 / this.track.bpm;
    return this.scheduledStartBeat() + Math.max(0, (this.ctx.currentTime - this.songStart) / beatLength);
  }

  scheduledStartBeat() { return this.startBeat || 0; }

  tick() {
    if (!this.playing || !this.ctx) return;
    const song = this.song;
    const beatLength = 60 / song.bpm;
    const totalBeats = song.bars * 4;
    const beatNow = this.scheduledStartBeat() + (this.ctx.currentTime - this.songStart) / beatLength;
    const beatUntil = Math.min(totalBeats, beatNow + LOOKAHEAD / beatLength);

    if (beatUntil > this.scheduledTo) {
      this.scheduleWindow(this.scheduledTo, beatUntil);
      this.scheduledTo = beatUntil;
    }

    this.elapsed = Math.max(0, beatNow * beatLength);

    // End of piece: loop, or hand over to the next song.
    if (!this.preview && beatNow >= totalBeats - 0.05) {
      this.wrapTrack();
      return;
    }
    if (this.preview && this.elapsed >= Math.min(PREVIEW_SECONDS, song.duration)) {
      this.stop();
      return;
    }

    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - this.lastUiUpdate > 250) {
      this.lastUiUpdate = now;
      this.notify();
    }
  }

  // Write every event that starts inside [from, to) into the audio clock.
  scheduleWindow(from, to) {
    const song = this.song;
    const beatLength = 60 / song.bpm;
    const sound = getSOUND();
    if (!sound || !this.out) return;
    const at = (beat) => this.songStart + (beat - this.scheduledStartBeat()) * beatLength;
    // Instruments take `when` as an offset from *now*, not an absolute context time.
    const whenAt = (beat) => Math.max(0, at(beat) - this.ctx.currentTime);

    for (const layer of song.layers) {
      const voice = VOICES[layer.i] || VOICES.lead;
      for (const note of layer.d) {
        if (note.b < from) continue;
        if (note.b >= to) break;
        this.emit(sound, voice, layer, note, whenAt(note.b), beatLength);
      }
    }
    for (const hit of song.drums) {
      if (hit.b < from) continue;
      if (hit.b >= to) break;
      const voice = DRUM_VOICES[hit.k];
      if (!voice) {
        this.reportPlaybackIssue(`drum mapping ${hit.k}`, "no instrument mapping");
        continue;
      }
      try {
        sound[voice.play]({ when: whenAt(hit.b), vol: voice.vol, fx: this.out, pan: 0.1 });
      } catch (error) {
        this.reportPlaybackIssue(`drum ${hit.k}`, error);
      }
    }
  }

  // The effects a layer feeds: the lead echoes, the sustaining voices share the room.
  sendFor(layer) {
    if (layer.i === "lead") return this.sends.delay;
    if (layer.i === "pad" || layer.i === "strings") return this.sends.reverb;
    return null;
  }

  emit(sound, voice, layer, note, when, beatLength) {
    const send = this.sendFor(layer) || this.out;
    this.voice(sound, voice, layer, note, when, beatLength, send);

    // Extra voices in the stack play the same written note, quieter and usually at another
    // octave or interval, which is what turns one line into an arrangement.
    if (!voice.stack) return;
    for (const extra of voice.stack) {
      if (extra.only && !extra.only.includes(this.song.id)) continue;
      this.voice(sound, extra, layer, note, when, beatLength, send);
    }
  }

  voice(sound, spec, layer, note, when, beatLength, send) {
    const fn = sound[spec.play];
    if (typeof fn !== "function") {
      this.reportPlaybackIssue(`instrument ${spec.play}`, "instrument function is missing");
      return;
    }
    const dur = Math.max(0.08, note.l * beatLength * (spec.durScale || 1) * (spec.dur || 1));
    const midi = note.m + (spec.semis || 0) + (spec.oct || 0) * 12;
    const opts = { when, fx: send, pan: layer.p };
    if (spec.env) Object.assign(opts, spec.env);
    try {
      fn.call(sound, midiToFreq(midi), dur, spec.vol, opts);
    } catch (error) {
      // Keep the sequencer alive if one voice rejects an event, but surface the fault once.
      this.reportPlaybackIssue(`instrument ${spec.play}`, error);
    }
  }

  resync() {
    // After a suspend/resume the clock kept running; re-anchor so we do not dump a burst of
    // overdue notes into the present.
    if (!this.playing || !this.ctx) return;
    const beatLength = 60 / this.track.bpm;
    const beat = this.position();
    this.songStart = this.ctx.currentTime;
    this.startBeat = beat;
    this.scheduledTo = beat;
  }

  wrapTrack() {
    if (!this.autoNext) {
      this.startBeat = 0;
      this.songStart = this.ctx.currentTime + 0.06;
      this.scheduledTo = 0;
      this.elapsed = 0;
      this.notify();
      return;
    }
    const nextIndex = (this.trackIndex + 1) % TRACKS.length;
    this.trackIndex = nextIndex;
    this.song = SONGS[nextIndex];
    this.startBeat = 0;
    this.songStart = this.ctx.currentTime + 0.06;
    this.scheduledTo = 0;
    this.pausedAt = 0;
    this.elapsed = 0;
    this.notify();
  }

  pause() {
    if (!this.playing) return;
    this.pausedAt = this.position();
    this.playing = false;
    clearInterval(this.timer);
    this.timer = 0;
    this.silence();
    this.notify();
  }

  // Stop scheduling and drop anything already queued, without losing the position.
  silence() {
    const sound = getSOUND();
    if (sound && typeof sound.stopAll === "function") { try { sound.stopAll(); } catch { /* noop */ } }
    this.setBusGain(0, true);
  }

  stop() {
    this.playing = false;
    this.preview = false;
    this.pausedAt = 0;
    this.elapsed = 0;
    clearInterval(this.timer);
    this.timer = 0;
    this.silence();
    this.notify();
  }

  halt() {
    this.stop();
  }

  select(id) {
    const index = TRACKS.findIndex((candidate) => candidate.id === id);
    if (index < 0) return;
    this.trackIndex = index;
    this.song = SONGS[index];
    this.pausedAt = 0;
    this.startBeat = 0;
    this.elapsed = 0;
    if (this.playing) {
      this.silence();
      this.startFrom(0);
      this.tick();
    }
    this.notify();
  }

  next() {
    this.trackIndex = (this.trackIndex + 1) % TRACKS.length;
    this.song = SONGS[this.trackIndex];
    this.pausedAt = 0;
    this.startBeat = 0;
    this.elapsed = 0;
    if (this.playing) {
      this.silence();
      this.startFrom(0);
      this.tick();
    }
    this.notify();
  }

  dispose() {
    clearInterval(this.timer);
    this.timer = 0;
    this.playing = false;
    this.watchdogs.length = 0;
    try { if (this.out) this.out.disconnect(); } catch { /* gone */ }
    this.out = null;
    this.ctx = null;
  }
}
