// Sound.js — Web Audio API utility library v2.0.0
// Global SOUND object — no class instantiation needed
//
// CDN distribution file names:
//   current version : Sound_2.0.0.js
//   latest alias    : Sound_latest.js
var SOUND = {
  // Library version string
  version: '2.0.0',
  // CDN file name of the current published version
  file: 'Sound_2.0.0.js',
  // CDN file name of the rolling "latest" alias
  latestFile: 'Sound_latest.js',
  // Internal AudioContext singleton instance
  _ac: null,
  // Master gain node routed to the destination
  _master: null,
  // Internal dynamics compressor protecting the output
  _comp: null,
  // Shared analyser node for spectrum visualization
  _analyser: null,
  // Master volume level (0 to 1)
  _vol: 0.8,
  // Muted state flag
  _muted: false,
  // One-shot flag so a missing Web Audio API is reported only once per session
  _warnedNoAC: false,
  // Volume stored before muting
  _savedVol: 0.8,
  // Live source nodes tracked for stopAll control
  _voices: [],
  // Cached decoded AudioBuffers keyed by URL
  _buffers: {},
  // Cached generated noise buffers keyed by color and duration
  _noiseCache: {},
  // Running melody and loop handles keyed by id
  _loops: {},
  // Auto-increment id for loop handles
  _loopId: 0,
  // Named mixer buses created by the v2 mixing API
  _buses: {},
  // Auto-increment id for unnamed mixer buses
  _busId: 0,
  // Last master EQ input inserted before the compressor
  _masterEQ: null,
  // Active metronome handle
  _metro: null,
  // Cached pulse-wave PeriodicWave tables keyed by duty cycle
  _pulseCache: {},
  // ScriptProcessor nodes kept alive for sample-rate effects
  _scriptNodes: [],
  // Active MediaRecorder instance while recording
  _recorder: null,
  // Recorded data chunks awaiting assembly
  _recChunks: [],
  // Last finished recording Blob
  _recBlob: null,
  // MediaStream destination tapped from the master bus
  _recDest: null,
  // Semitone offsets for natural note letters
  _semi: { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 },
  // Interval tables for musical scales
  _scales: {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
    pentatonic: [0, 2, 4, 7, 9],
    minorPentatonic: [0, 3, 5, 7, 10],
    blues: [0, 3, 5, 6, 7, 10],
    chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    mixolydian: [0, 2, 4, 5, 7, 9, 10]
  },
  // Interval tables for chord voicings
  _chords: {
    major: [0, 4, 7],
    minor: [0, 3, 7],
    dim: [0, 3, 6],
    aug: [0, 4, 8],
    sus2: [0, 2, 7],
    sus4: [0, 5, 7],
    maj7: [0, 4, 7, 11],
    m7: [0, 3, 7, 10],
    7: [0, 4, 7, 10]
  },
  // CORE ENGINE
  // Lazily create or resume the shared AudioContext and master chain
  _init: function() {
    if (!this._ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        if (!this._warnedNoAC) {
          this._warnedNoAC = true;
          console.warn('[SOUND Warning]: Web Audio API is not supported in this browser — playback is silently disabled.');
        }
        return null;
      }
      this._ac = new AC();
      this._master = this._ac.createGain();
      this._master.gain.value = this._muted ? 0 : this._vol;
      this._comp = this._ac.createDynamicsCompressor();
      this._master.connect(this._comp);
      this._comp.connect(this._ac.destination);
    }
    if (this._ac.state === 'suspended') this._ac.resume();
    return this._ac;
  },
  // Register a started source node for lifecycle management
  _track: function(node, when) {
    const self = this;
    this._voices.push(node);
    node.onended = function() {
      const i = self._voices.indexOf(node);
      if (i !== -1) self._voices.splice(i, 1);
      try { node.disconnect(); } catch (e) {}
    };
    return node;
  },
  // Return the shared AudioContext (creating it on first call)
  ctx: function() {
    return this._init();
  },
  // Return the current AudioContext clock time in seconds
  now: function() {
    return this._init() ? this._ac.currentTime : 0;
  },
  // Return the AudioContext state string ('running', 'suspended', 'closed')
  state: function() {
    return this._ac ? this._ac.state : 'uninitialized';
  },
  // Resume audio playback after a browser autoplay block
  resume: function() {
    if (this._init()) this._ac.resume();
    return this;
  },
  // Suspend the entire audio engine, silencing all sound
  suspend: function() {
    if (this._ac) this._ac.suspend();
    return this;
  },
  // Close and release the AudioContext completely
  close: function() {
    if (this._ac) {
      try { this._ac.close(); } catch (e) {}
      this._ac = null;
      this._master = null;
      this._comp = null;
      this._analyser = null;
      Object.keys(this._buses || {}).forEach(function(k) {
        try { this._buses[k].node.disconnect(); } catch (e) {}
      }, this);
      this._buses = {};
      this._masterEQ = null;
      this._voices = [];
    }
    return this;
  },
  // Attach one-time pointer or keydown listeners that unlock audio on first user gesture
  unlock: function() {
    const self = this;
    const kick = function() {
      self.resume();
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('keydown', kick);
    };
    window.addEventListener('pointerdown', kick);
    window.addEventListener('keydown', kick);
    return this;
  },
  // Set the master output volume (0 to 1)
  volume: function(v) {
    this._vol = Math.max(0, Math.min(1, v));
    if (this._init() && !this._muted) this._master.gain.setTargetAtTime(this._vol, this._ac.currentTime, 0.01);
    return this;
  },
  // Return the current master volume level
  getVolume: function() {
    return this._vol;
  },
  // Silence the master output without changing the stored volume
  mute: function() {
    if (this._init()) {
      this._savedVol = this._vol;
      this._muted = true;
      this._master.gain.setTargetAtTime(0.0001, this._ac.currentTime, 0.005);
    }
    return this;
  },
  // Restore the master output volume after mute
  unmute: function() {
    if (this._init()) {
      this._muted = false;
      this._master.gain.setTargetAtTime(this._savedVol, this._ac.currentTime, 0.005);
    }
    return this;
  },
  // Toggle the muted state, returning the new state
  toggleMute: function() {
    if (this._muted) this.unmute();
    else this.mute();
    return this._muted;
  },
  // Return true if the master output is muted
  isMuted: function() {
    return this._muted;
  },
  // Immediately stop every playing and scheduled sound source
  stopAll: function() {
    const list = this._voices.slice();
    this._voices = [];
    list.forEach(function(node) {
      try { node.stop(0); } catch (e) {}
      try { node.disconnect(); } catch (e2) {}
    });
    Object.keys(this._loops).forEach(function(id) {
      clearTimeout(this._loops[id].timer);
      delete this._loops[id];
    }, this);
    return this;
  },
  // Fade the master bus out, stop all voices, then restore the volume
  hush: function() {
    if (!this._init()) return this;
    const ac = this._ac, g = this._master.gain, v = this._muted ? 0.0001 : this._vol;
    this.stopAll();
    g.cancelScheduledValues(ac.currentTime);
    g.setValueAtTime(g.value, ac.currentTime);
    g.linearRampToValueAtTime(0.0001, ac.currentTime + 0.06);
    g.linearRampToValueAtTime(v, ac.currentTime + 0.14);
    return this;
  },
  // PITCH AND MUSIC THEORY
  // Convert a MIDI note number (69 = A4) to frequency in Hz
  midiFreq: function(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  },
  // Convert a frequency in Hz to the nearest MIDI note number
  freqMidi: function(f) {
    return Math.round(69 + 12 * Math.log2(f / 440));
  },
  // Convert a note name like 'A4', 'C#5' or 'Bb3' to frequency in Hz; octave may be a separate argument
  noteFreq: function(name, oct) {
    if (typeof name === 'number') return this.midiFreq(name);
    const m = /^([A-Ga-g])([#b]?)(-?\d+)?$/.exec(String(name).trim());
    if (!m) {
      console.error('[SOUND Error]: Unknown note name "' + name + '" in SOUND.noteFreq().');
      return 440;
    }
    let s = this._semi[m[1].toUpperCase()];
    if (m[2] === '#') s += 1;
    if (m[2] === 'b') s -= 1;
    const o = oct !== undefined ? oct : (m[3] !== undefined ? parseInt(m[3], 10) : 4);
    return this.midiFreq(s + (o + 1) * 12);
  },
  // Return the nearest note name (with octave) for a frequency in Hz
  freqName: function(f) {
    const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const m = this.freqMidi(f);
    return names[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  },
  // Return an array of scale frequencies for a root note and scale type covering one octave
  scale: function(root, type, oct) {
    const iv = this._scales[type] || this._scales.major;
    const base = this.noteFreq(root, oct === undefined ? 4 : oct);
    return iv.map(function(i) { return base * Math.pow(2, i / 12); });
  },
  // Return the list of supported scale type names
  scaleNames: function() {
    return Object.keys(this._scales);
  },
  // Return the list of supported chord type names
  chordTypes: function() {
    return Object.keys(this._chords);
  },
  // Return chord voicing frequencies for a root note and chord type
  chordFreqs: function(root, type, oct) {
    const iv = this._chords[type] || this._chords.major;
    const base = this.noteFreq(root, oct === undefined ? 4 : oct);
    return iv.map(function(i) { return base * Math.pow(2, i / 12); });
  },
  // Convert a decibel value to a linear gain multiplier
  db: function(d) {
    return Math.pow(10, d / 20);
  },
  // Return the duration in seconds of a given number of beats at a tempo in BPM
  bpmMs: function(bpm, beats) {
    return (60 / bpm) * (beats === undefined ? 1 : beats);
  },
  // OSCILLATOR TONES
  // Play a synthesized tone; accepts a frequency, note name, or an options object
  tone: function(freq, dur, type, vol, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = {};
    if (typeof freq === 'object' && freq !== null) {
      Object.assign(o, freq);
    } else {
      o.freq = freq;
      if (dur !== undefined) o.dur = dur;
      if (type !== undefined) o.type = type;
      if (vol !== undefined) o.vol = vol;
      if (opts) Object.assign(o, opts);
    }
    let f = o.freq === undefined ? 440 : o.freq;
    if (typeof f === 'string') f = this.noteFreq(f);
    const d = o.dur === undefined ? 0.3 : o.dur;
    const v = o.vol === undefined ? 0.5 : o.vol;
    const a = o.attack === undefined ? 0.008 : o.attack;
    const t0 = ac.currentTime + (o.when || 0);
    const osc = ac.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(1, f), t0);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.slide), t0 + (o.slideTime || d));
    if (o.detune) osc.detune.value = o.detune;
    const g = ac.createGain();
    this._env(g, t0, d, v, a, o.release);
    let out = g;
    if (o.pan && ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, o.pan));
      g.connect(p);
      out = p;
    }
    osc.connect(g);
    out.connect(o.fx || this._master);
    osc.start(t0);
    osc.stop(t0 + d + 0.08);
    this._track(osc);
    return osc;
  },
  // Internal ADSR-lite gain envelope writer
  _env: function(g, t0, d, v, a, r) {
    const rel = r === undefined ? Math.min(0.08, d * 0.3) : r;
    const p = g.gain;
    p.setValueAtTime(0.0001, t0);
    p.exponentialRampToValueAtTime(Math.max(0.0001, v), t0 + Math.max(0.001, a));
    p.setValueAtTime(Math.max(0.0001, v), t0 + Math.max(a, d - rel));
    p.exponentialRampToValueAtTime(0.0001, t0 + d);
    p.setValueAtTime(0.0001, t0 + d);
    return g;
  },
  // Play a pure sine wave tone
  sine: function(freq, dur, vol, opts) {
    const o = Object.assign({}, opts || {}, { freq: freq, dur: dur, vol: vol, type: 'sine' });
    return this.tone(o);
  },
  // Play a bright square wave tone
  square: function(freq, dur, vol, opts) {
    const o = Object.assign({}, opts || {}, { freq: freq, dur: dur, vol: vol, type: 'square' });
    return this.tone(o);
  },
  // Play a soft triangle wave tone
  triangle: function(freq, dur, vol, opts) {
    const o = Object.assign({}, opts || {}, { freq: freq, dur: dur, vol: vol, type: 'triangle' });
    return this.tone(o);
  },
  // Play a harsh sawtooth wave tone
  sawtooth: function(freq, dur, vol, opts) {
    const o = Object.assign({}, opts || {}, { freq: freq, dur: dur, vol: vol, type: 'sawtooth' });
    return this.tone(o);
  },
  // Play a short UI beep (880 Hz square by default)
  beep: function(freq, dur, type) {
    return this.tone(freq || 880, dur || 0.08, type || 'square', 0.3);
  },
  // Play a very short high pitch blip (UI hover feedback)
  blip: function(freq) {
    return this.tone(freq || 1320, 0.05, 'sine', 0.25);
  },
  // Play a glissando tone sliding between two frequencies
  slide: function(from, to, dur, type, vol, opts) {
    const o = Object.assign({}, opts || {}, { freq: from, slide: to, dur: dur === undefined ? 0.3 : dur, vol: vol });
    o.type = type || 'sine';
    return this.tone(o);
  },
  // Play an oscillating siren alternating between two frequencies at a cycle rate
  siren: function(f1, f2, rate, dur, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const d = dur === undefined ? 1 : dur;
    const v = o.vol === undefined ? 0.4 : o.vol;
    const t0 = ac.currentTime + (o.when || 0);
    const osc = ac.createOscillator();
    osc.type = o.type || 'triangle';
    const low = Math.min(f1, f2), high = Math.max(f1, f2);
    osc.frequency.value = (low + high) / 2;
    const lfo = ac.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = rate || 4;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = (high - low) / 2;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    const g = ac.createGain();
    this._env(g, t0, d, v, 0.01, o.release);
    osc.connect(g);
    g.connect(o.fx || this._master);
    osc.start(t0);
    lfo.start(t0);
    osc.stop(t0 + d + 0.05);
    lfo.stop(t0 + d + 0.05);
    this._track(osc);
    this._track(lfo);
    return osc;
  },
  // NOTES, CHORDS AND MELODIES
  // Play a note by name ('E4', 'F#5') or MIDI number with full tone options
  note: function(name, dur, opts) {
    const o = Object.assign({ freq: name, dur: dur === undefined ? 0.3 : dur }, opts || {});
    return this.tone(o);
  },
  // Play a MIDI note number as a tone
  midi: function(m, dur, opts) {
    const o = Object.assign({ freq: this.midiFreq(m), dur: dur === undefined ? 0.3 : dur }, opts || {});
    return this.tone(o);
  },
  // Play a full chord voicing simultaneously (root name, type, octave, duration, options)
  chord: function(root, type, oct, dur, opts) {
    const o = opts || {};
    const freqs = this.chordFreqs(root, type, oct);
    const self = this;
    const nodes = freqs.map(function(f, i) {
      return self.tone(Object.assign({}, o, {
        freq: f,
        dur: dur === undefined ? 0.8 : dur,
        vol: (o.vol === undefined ? 0.3 : o.vol) / Math.sqrt(freqs.length) * 2,
        when: (o.when || 0) + (o.strum || 0) * i
      }));
    });
    return nodes;
  },
  // Play an arpeggio over an array of frequencies or note names; pattern up, down, updown, downup
  arp: function(freqs, gap, opts) {
    const o = opts || {};
    const step = gap === undefined ? 0.12 : gap;
    let seq = freqs.slice();
    const pat = o.pattern || 'up';
    if (pat === 'down') seq.reverse();
    if (pat === 'updown') seq = seq.concat(freqs.slice(1, -1).reverse());
    if (pat === 'downup') { seq.reverse(); seq = seq.concat(freqs.slice(1, -1)); }
    const self = this;
    return seq.map(function(n, i) {
      return self.tone(Object.assign({}, o, {
        freq: n,
        dur: o.dur === undefined ? step * 0.9 : o.dur,
        when: (o.when || 0) + i * step
      }));
    });
  },
  // Parse a melody entry token into {freq, beats} pairs
  _parseEntry: function(entry) {
    if (entry === null || entry === undefined || entry === 0 || entry === 'R' || entry === '-') return { rest: true, beats: 1 };
    if (typeof entry === 'object' && !Array.isArray(entry)) {
      return { notes: [].concat(entry.n !== undefined ? entry.n : entry.note), beats: entry.b || 1 };
    }
    if (Array.isArray(entry)) {
      const last = entry[entry.length - 1];
      if (entry.length > 1 && typeof last === 'number') return { notes: entry.slice(0, -1), beats: last };
      return { notes: entry, beats: 1 };
    }
    if (typeof entry === 'string') {
      const parts = entry.split(':');
      const key = parts[0];
      const beats = parts[1] !== undefined ? (parseFloat(parts[1]) || 1) : 1;
      if (key === 'R' || key === 'r' || key === '-') return { rest: true, beats: beats };
      return { notes: [key], beats: beats };
    }
    return { notes: [entry], beats: 1 };
  },
  // Schedule a full melody; entries are 'C4', 'C4:2', ['C4','E4','G4'], [note, beats], {n:'C4', b:2}, 0/'R' for rest
  melody: function(notes, bpm, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const tempo = bpm || 120;
    const beat = 60 / tempo;
    const self = this;
    let t = o.when || 0.08;
    const started = [];
    notes.forEach(function(entry) {
      const e = self._parseEntry(entry);
      if (!e.rest && e.notes) {
        e.notes.forEach(function(n) {
          const node = self.tone(Object.assign({}, e, {}, o, {
            freq: n,
            dur: o.dur === undefined ? beat * e.beats * 0.92 : o.dur,
            when: t
          }));
          if (node) started.push(node);
        });
      }
      t += beat * e.beats;
    });
    const total = t;
    const id = ++this._loopId;
    const handle = {
      id: id,
      total: total,
      timer: null,
      stop: function() {
        started.forEach(function(n) { try { n.stop(0); } catch (e) {} });
      }
    };
    this._loops[id] = handle;
    handle.timer = setTimeout(function() { delete self._loops[id]; }, total * 1000 + 100);
    return handle;
  },
  // Loop a melody forever until the returned handle's stop() is called
  loopMelody: function(notes, bpm, opts) {
    const self = this;
    const o = opts || {};
    const play = function() { return self.melody(notes, bpm, o); };
    let inner = play();
    const handle = {
      timer: null,
      stopped: false,
      stop: function() {
        this.stopped = true;
        clearTimeout(this.timer);
        if (inner) inner.stop();
      }
    };
    const cycle = function() {
      if (handle.stopped) return;
      inner = play();
      handle.timer = setTimeout(cycle, inner.total * 1000 + 40);
    };
    handle.timer = setTimeout(cycle, inner ? inner.total * 1000 + 40 : 500);
    return handle;
  },
  // NOISE GENERATORS
  // Generate or reuse a cached white noise AudioBuffer
  whiteNoise: function(dur) {
    const ac = this._init();
    if (!ac) return null;
    const key = 'white' + dur;
    if (this._noiseCache[key]) return this._noiseCache[key];
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this._noiseCache[key] = buf;
    return buf;
  },
  // Generate or reuse a cached pink noise AudioBuffer (filtered, softer highs)
  pinkNoise: function(dur) {
    const ac = this._init();
    if (!ac) return null;
    const key = 'pink' + dur;
    if (this._noiseCache[key]) return this._noiseCache[key];
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const out = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.0990460;
      b1 = 0.96300 * b1 + w * 0.2965164;
      b2 = 0.57000 * b2 + w * 1.0526913;
      out[i] = (b0 + b1 + b2 + w * 0.1848) * 0.25;
    }
    this._noiseCache[key] = buf;
    return buf;
  },
  // Generate or reuse a cached brown noise AudioBuffer (deep rumble spectrum)
  brownNoise: function(dur) {
    const ac = this._init();
    if (!ac) return null;
    const key = 'brown' + dur;
    if (this._noiseCache[key]) return this._noiseCache[key];
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const out = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      out[i] = last * 3.5;
    }
    this._noiseCache[key] = buf;
    return buf;
  },
  // Play a filtered noise burst; color white, pink or brown with optional filter envelope
  noise: function(dur, vol, color, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const d = dur === undefined ? 0.3 : dur;
    const v = vol === undefined ? 0.4 : vol;
    const c = color || 'white';
    let buf = this.whiteNoise(d);
    if (c === 'pink') buf = this.pinkNoise(d);
    if (c === 'brown') buf = this.brownNoise(d);
    const src = ac.createBufferSource();
    src.buffer = buf;
    if (o.rate) src.playbackRate.value = o.rate;
    let head = src;
    if (o.freq || o.filterType) {
      const f = ac.createBiquadFilter();
      f.type = o.filterType || 'lowpass';
      const t0f = ac.currentTime + (o.when || 0);
      f.frequency.setValueAtTime(o.freq || 1200, t0f);
      if (o.freqSlide) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqSlide), t0f + d);
      f.Q.value = o.q === undefined ? 1 : o.q;
      src.connect(f);
      head = f;
    }
    const g = ac.createGain();
    const t0 = ac.currentTime + (o.when || 0);
    this._env(g, t0, d, v, o.attack === undefined ? 0.004 : o.attack, o.release);
    head.connect(g);
    g.connect(o.fx || this._master);
    src.start(t0);
    src.stop(t0 + d + 0.05);
    this._track(src);
    return src;
  },
  // Generate a synthetic impulse response AudioBuffer for convolution reverb
  impulse: function(dur, decay) {
    const ac = this._init();
    if (!ac) return null;
    const length = Math.floor(ac.sampleRate * (dur || 2));
    const k = decay === undefined ? 2 : decay;
    const buf = ac.createBuffer(2, length, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, k);
      }
    }
    return buf;
  },
  // DRUM MACHINES
  // Play a punchy synthesized bass drum hit
  kick: function(opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const v = o.vol === undefined ? 0.9 : o.vol;
    const d = o.dur || 0.45;
    const t0 = ac.currentTime + (o.when || 0);
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t0);
    osc.frequency.exponentialRampToValueAtTime(45, t0 + 0.11);
    const g = ac.createGain();
    g.gain.setValueAtTime(v, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    osc.connect(g);
    g.connect(o.fx || this._master);
    osc.start(t0);
    osc.stop(t0 + d + 0.05);
    this._track(osc);
    this.noise(0.02, v * 0.18, 'white', { filterType: 'highpass', freq: 1500, when: o.when || 0, fx: o.fx });
    return osc;
  },
  // Play a snare drum hit (noise snap plus body tone)
  snare: function(opts) {
    const o = opts || {};
    const v = o.vol === undefined ? 0.6 : o.vol;
    this.tone(Object.assign({}, o, { freq: 185, dur: 0.1, type: 'triangle', vol: v * 0.5, slide: 120, attack: 0.001 }));
    return this.noise(0.18, v, 'white', { filterType: 'bandpass', freq: 1800, q: 0.9, when: o.when || 0, fx: o.fx, attack: 0.001 });
  },
  // Play a short closed hi-hat tick
  hihat: function(opts) {
    const o = opts || {};
    return this.noise(o.dur || 0.05, o.vol === undefined ? 0.32 : o.vol, 'white', { filterType: 'highpass', freq: 7600, when: o.when || 0, fx: o.fx, attack: 0.001 });
  },
  // Play an open ringing hi-hat
  openHat: function(opts) {
    const o = opts || {};
    return this.noise(o.dur || 0.4, o.vol === undefined ? 0.3 : o.vol, 'white', { filterType: 'highpass', freq: 6800, when: o.when || 0, fx: o.fx, attack: 0.002 });
  },
  // Play a multi-burst hand clap
  clap: function(opts) {
    const o = opts || {};
    const v = o.vol === undefined ? 0.5 : o.vol;
    const w = o.when || 0;
    for (let i = 0; i < 3; i++) {
      this.noise(0.03, v * 0.7, 'white', { filterType: 'bandpass', freq: 1300, q: 1.4, when: w + i * 0.013, attack: 0.001, fx: o.fx });
    }
    return this.noise(0.12, v * 0.5, 'white', { filterType: 'bandpass', freq: 1300, q: 1.4, when: w + 0.036, attack: 0.002, fx: o.fx });
  },
  // Play a pitched drum tom hit
  tom: function(freq, opts) {
    const o = opts || {};
    const f = freq || 110;
    return this.tone(Object.assign({}, o, { freq: f, slide: f * 0.5, dur: o.dur || 0.32, type: 'sine', vol: o.vol === undefined ? 0.65 : o.vol, attack: 0.002 }));
  },
  // Play a long shimmering crash cymbal
  crash: function(opts) {
    const o = opts || {};
    return this.noise(o.dur || 1.2, o.vol === undefined ? 0.4 : o.vol, 'white', { filterType: 'highpass', freq: 4600, when: o.when || 0, fx: o.fx, attack: 0.002, release: 0.9 });
  },
  // Play a short rimshot click
  rim: function(opts) {
    const o = opts || {};
    this.noise(0.015, (o.vol === undefined ? 0.4 : o.vol) * 0.4, 'white', { filterType: 'bandpass', freq: 2400, when: o.when || 0, attack: 0.001, fx: o.fx });
    return this.tone(Object.assign({}, o, { freq: 1750, dur: 0.025, type: 'square', vol: o.vol === undefined ? 0.4 : o.vol, attack: 0.001 }));
  },
  // Play a shaker or maraca rattle
  shaker: function(opts) {
    const o = opts || {};
    return this.noise(o.dur || 0.1, o.vol === undefined ? 0.3 : o.vol, 'white', { filterType: 'bandpass', freq: 5600, q: 1.1, when: o.when || 0, attack: 0.02, fx: o.fx });
  },
  // Play a drum sound by name ('kick', 'snare', 'hihat', 'hat', 'clap', 'tom', 'crash', 'rim', 'shaker')
  drum: function(name, opts) {
    const n = String(name || '').toLowerCase();
    if (n === 'kick' || n === 'bd') return this.kick(opts);
    if (n === 'snare' || n === 'sd') return this.snare(opts);
    if (n === 'hihat' || n === 'hat' || n === 'hh') return this.hihat(opts);
    if (n === 'openhat' || n === 'oh') return this.openHat(opts);
    if (n === 'clap' || n === 'cp') return this.clap(opts);
    if (n === 'tom') return this.tom(undefined, opts);
    if (n === 'crash' || n === 'cymbal') return this.crash(opts);
    if (n === 'rim' || n === 'rimshot') return this.rim(opts);
    if (n === 'shaker' || n === 'shake') return this.shaker(opts);
    console.error('[SOUND Error]: Unknown drum "' + name + '" in SOUND.drum().');
    return null;
  },
  // SYNTH PRESETS
  // Play a plucked-string style tone with a fast closing lowpass filter
  pluck: function(freq, dur, vol, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const f = typeof freq === 'string' ? this.noteFreq(freq) : (freq || 440);
    const d = dur === undefined ? 0.5 : dur;
    const v = vol === undefined ? 0.5 : vol;
    const t0 = ac.currentTime + (o.when || 0);
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = f;
    const flt = ac.createBiquadFilter();
    flt.type = 'lowpass';
    flt.Q.value = 2;
    flt.frequency.setValueAtTime(f * 10, t0);
    flt.frequency.exponentialRampToValueAtTime(Math.max(60, f * 1.5), t0 + d * 0.7);
    const g = ac.createGain();
    this._env(g, t0, d, v, 0.003, o.release);
    osc.connect(flt);
    flt.connect(g);
    g.connect(o.fx || this._master);
    osc.start(t0);
    osc.stop(t0 + d + 0.05);
    this._track(osc);
    return osc;
  },
  // Play a deep bass tone (sawtooth into a low lowpass with a sub undertone)
  bass: function(freq, dur, vol, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const f = typeof freq === 'string' ? this.noteFreq(freq) : (freq || 110);
    const d = dur === undefined ? 0.4 : dur;
    const v = vol === undefined ? 0.6 : vol;
    const t0 = ac.currentTime + (o.when || 0);
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f * 1.06, t0);
    osc.frequency.exponentialRampToValueAtTime(f, t0 + 0.05);
    const flt = ac.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = o.cutoff || 420;
    flt.Q.value = 1;
    const g = ac.createGain();
    this._env(g, t0, d, v, 0.005, o.release);
    osc.connect(flt);
    flt.connect(g);
    g.connect(o.fx || this._master);
    osc.start(t0);
    osc.stop(t0 + d + 0.05);
    this._track(osc);
    this.tone(Object.assign({}, o, { freq: f / 2, dur: d, type: 'sine', vol: v * 0.6, attack: 0.005 }));
    return osc;
  },
  // Play a lush slow-attack pad chord tone from detuned sawtooths
  pad: function(freq, dur, vol, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const f = typeof freq === 'string' ? this.noteFreq(freq) : (freq || 220);
    const d = dur === undefined ? 2 : dur;
    const v = vol === undefined ? 0.22 : vol;
    const t0 = ac.currentTime + (o.when || 0);
    const flt = ac.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = o.cutoff || 900;
    const g = ac.createGain();
    this._env(g, t0, d, v, o.attack === undefined ? d * 0.32 : o.attack, o.release === undefined ? d * 0.35 : o.release);
    flt.connect(g);
    g.connect(o.fx || this._master);
    const self = this;
    const nodes = [-9, -3, 4, 11].map(function(det) {
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      osc.detune.value = det;
      osc.connect(flt);
      osc.start(t0);
      osc.stop(t0 + d + 0.05);
      self._track(osc);
      return osc;
    });
    return nodes[0];
  },
  // Play a bell or FM-like chime using stacked inharmonic sine partials
  bell: function(freq, dur, vol, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const f = typeof freq === 'string' ? this.noteFreq(freq) : (freq || 880);
    const d = dur === undefined ? 1.5 : dur;
    const v = vol === undefined ? 0.45 : vol;
    const self = this;
    const partials = [[1, 1, 1], [2.756, 0.55, 0.55], [5.404, 0.28, 0.3], [8.933, 0.14, 0.18]];
    partials.forEach(function(p) {
      self.tone(Object.assign({}, o, {
        freq: f * p[0],
        dur: d * p[2],
        type: 'sine',
        vol: v * p[1],
        attack: 0.001,
        release: d * p[2] * 0.9
      }));
    });
    return null;
  },
  // Play a bright lead tone with a short upward pitch slide
  lead: function(freq, dur, vol, opts) {
    const o = opts || {};
    const f = typeof freq === 'string' ? this.noteFreq(freq) : (freq || 440);
    return this.tone(Object.assign({}, o, {
      freq: f * 0.94,
      slide: f,
      slideTime: 0.05,
      dur: dur === undefined ? 0.4 : dur,
      vol: vol === undefined ? 0.35 : vol,
      type: 'square',
      attack: 0.012
    }));
  },
  // Play a retro sci-fi laser zap (fast descending square sweep)
  laser: function(freq, dur, vol, opts) {
    const o = opts || {};
    const f = freq || 880;
    return this.tone(Object.assign({}, o, {
      freq: f,
      slide: f * 0.1,
      dur: dur === undefined ? 0.18 : dur,
      vol: vol === undefined ? 0.4 : vol,
      type: 'square',
      attack: 0.001
    }));
  },
  // Play a glitchy electric zap (noise snap under a falling sawtooth)
  zap: function(freq, dur, vol, opts) {
    const o = opts || {};
    const f = freq || 1200;
    this.noise(dur === undefined ? 0.12 : dur, (vol === undefined ? 0.3 : vol) * 0.6, 'white', { filterType: 'highpass', freq: 2000, attack: 0.001, fx: o.fx });
    return this.tone(Object.assign({}, o, { freq: f, slide: 60, dur: dur === undefined ? 0.12 : dur, type: 'sawtooth', vol: vol === undefined ? 0.3 : vol, attack: 0.001 }));
  },
  // Play a retro coin pickup jingle (two ascending square blips)
  coin: function(opts) {
    const o = opts || {};
    this.tone(Object.assign({}, o, { freq: 988, dur: 0.07, type: 'square', vol: 0.28, attack: 0.002 }));
    return this.tone(Object.assign({}, o, { freq: 1319, dur: 0.3, type: 'square', vol: 0.28, attack: 0.002, when: (o.when || 0) + 0.07 }));
  },
  // Play a retro platformer jump whoosh (rising sweep)
  jump: function(opts) {
    const o = opts || {};
    return this.tone(Object.assign({}, o, { freq: 240, slide: 580, dur: o.dur || 0.26, type: 'square', vol: 0.3, attack: 0.005 }));
  },
  // Play a short ascending pickup arpeggio
  pickup: function(opts) {
    const o = opts || {};
    const self = this;
    [660, 880, 1320].forEach(function(f, i) {
      self.tone(Object.assign({}, o, { freq: f, dur: 0.07, type: 'sine', vol: 0.3, attack: 0.002, when: (o.when || 0) + i * 0.05 }));
    });
    return null;
  },
  // Play a damage hit sound (falling saw over a noise crunch)
  hurt: function(opts) {
    const o = opts || {};
    this.noise(0.09, 0.25, 'white', { filterType: 'bandpass', freq: 900, attack: 0.001, when: o.when || 0, fx: o.fx });
    return this.tone(Object.assign({}, o, { freq: 320, slide: 70, dur: 0.22, type: 'sawtooth', vol: 0.45, attack: 0.002 }));
  },
  // Play a deep cinematic explosion boom
  boom: function(opts) {
    const o = opts || {};
    this.noise(o.dur || 0.9, 0.5, 'brown', { filterType: 'lowpass', freq: 260, attack: 0.002, when: o.when || 0, fx: o.fx, release: 0.7 });
    return this.tone(Object.assign({}, o, { freq: 120, slide: 28, dur: o.dur || 0.9, type: 'sine', vol: 0.85, attack: 0.002, release: 0.75 }));
  },
  // Play a filtered noise sweep rising or falling
  sweep: function(dur, up, opts) {
    const o = opts || {};
    const d = dur || 0.5;
    const asc = up !== false;
    return this.noise(d, o.vol === undefined ? 0.32 : o.vol, 'white', {
      filterType: 'bandpass',
      freq: asc ? 280 : 3600,
      freqSlide: asc ? 3600 : 280,
      q: 7,
      attack: 0.02,
      when: o.when || 0,
      fx: o.fx,
      release: d * 0.5
    });
  },
  // AUDIO EFFECTS CHAIN
  // Resolve the final destination for an effect chain link
  _fxOut: function(out) {
    return out || this._master;
  },
  // Create an echo delay effect node; chains into an optional out node
  delay: function(time, feedback, mix, out) {
    const ac = this._init();
    if (!ac) return null;
    const input = ac.createGain();
    const dry = ac.createGain();
    const wet = ac.createGain();
    const dly = ac.createDelay(4);
    const fb = ac.createGain();
    dly.delayTime.value = time === undefined ? 0.25 : time;
    fb.gain.value = Math.min(0.95, feedback === undefined ? 0.35 : feedback);
    wet.gain.value = mix === undefined ? 0.35 : mix;
    input.connect(dry);
    dry.connect(this._fxOut(out));
    input.connect(dly);
    dly.connect(fb);
    fb.connect(dly);
    dly.connect(wet);
    wet.connect(this._fxOut(out));
    return input;
  },
  // Create a cottage-to-hall convolution reverb; chains into an optional out node
  reverb: function(dur, decay, mix, out) {
    const ac = this._init();
    if (!ac) return null;
    const input = ac.createGain();
    const dry = ac.createGain();
    const wet = ac.createGain();
    const conv = ac.createConvolver();
    conv.buffer = this.impulse(dur || 2.2, decay === undefined ? 2.4 : decay) || undefined;
    wet.gain.value = mix === undefined ? 0.4 : mix;
    input.connect(dry);
    dry.connect(this._fxOut(out));
    input.connect(conv);
    conv.connect(wet);
    wet.connect(this._fxOut(out));
    return input;
  },
  // Create a waveshaping distortion crusher; chains into an optional out node
  distortion: function(amount, mix, out) {
    const ac = this._init();
    if (!ac) return null;
    const input = ac.createGain();
    const dry = ac.createGain();
    const wet = ac.createGain();
    const shaper = ac.createWaveShaper();
    const k = amount === undefined ? 40 : amount;
    const n = 1024;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
    }
    shaper.curve = curve;
    shaper.oversample = '2x';
    wet.gain.value = mix === undefined ? 1 : mix;
    dry.gain.value = 1 - (mix === undefined ? 1 : mix);
    input.connect(dry);
    dry.connect(this._fxOut(out));
    input.connect(shaper);
    shaper.connect(wet);
    wet.connect(this._fxOut(out));
    return input;
  },
  // Create a biquad filter of any type; chains into an optional out node
  filter: function(type, freq, q, out) {
    const ac = this._init();
    if (!ac) return null;
    const f = ac.createBiquadFilter();
    f.type = type || 'lowpass';
    f.frequency.value = freq || 1200;
    f.Q.value = q === undefined ? 1 : q;
    f.connect(this._fxOut(out));
    return f;
  },
  // Create a lowpass filter (muffles highs); chains into an optional out node
  lowpass: function(freq, q, out) {
    return this.filter('lowpass', freq || 800, q, out);
  },
  // Create a highpass filter (removes lows); chains into an optional out node
  highpass: function(freq, q, out) {
    return this.filter('highpass', freq || 200, q, out);
  },
  // Create a bandpass filter (telephone band); chains into an optional out node
  bandpass: function(freq, q, out) {
    return this.filter('bandpass', freq || 1500, q === undefined ? 2 : q, out);
  },
  // Create a notch filter (removes a narrow band); chains into an optional out node
  notch: function(freq, q, out) {
    return this.filter('notch', freq || 1000, q, out);
  },
  // Create a chorus doubler with a slowly modulated delay line; chains into an optional out node
  chorus: function(rate, depth, mix, out) {
    const ac = this._init();
    if (!ac) return null;
    const input = ac.createGain();
    const dry = ac.createGain();
    const wet = ac.createGain();
    const dly = ac.createDelay(0.1);
    dly.delayTime.value = 0.018;
    const lfo = ac.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = rate || 1.4;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = depth === undefined ? 0.004 : depth;
    lfo.connect(lfoGain);
    lfoGain.connect(dly.delayTime);
    lfo.start();
    this._track(lfo);
    wet.gain.value = mix === undefined ? 0.5 : mix;
    input.connect(dry);
    dry.connect(this._fxOut(out));
    input.connect(dly);
    dly.connect(wet);
    wet.connect(this._fxOut(out));
    return input;
  },
  // Create a tremolo amplitude modulator; chains into an optional out node
  tremolo: function(rate, depth, out) {
    const ac = this._init();
    if (!ac) return null;
    const g = ac.createGain();
    const dep = depth === undefined ? 0.6 : depth;
    g.gain.value = 1 - dep / 2;
    const lfo = ac.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = rate || 6;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = dep / 2;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    lfo.start();
    this._track(lfo);
    g.connect(this._fxOut(out));
    return g;
  },
  // Create a stereo panner node (-1 left, 1 right); chains into an optional out node
  pan: function(p, out) {
    const ac = this._init();
    if (!ac) return null;
    if (ac.createStereoPanner) {
      const node = ac.createStereoPanner();
      node.pan.value = Math.max(-1, Math.min(1, p === undefined ? 0 : p));
      node.connect(this._fxOut(out));
      return node;
    }
    const sg = ac.createGain();
    sg.connect(this._fxOut(out));
    return sg;
  },
  // Create a simple gain staging node for level control; chains into an optional out node
  fxGain: function(v, out) {
    const ac = this._init();
    if (!ac) return null;
    const g = ac.createGain();
    g.gain.value = v === undefined ? 0.5 : v;
    g.connect(this._fxOut(out));
    return g;
  },
  // SOUND FILES AND SAMPLES
  // Fetch and decode an audio file into an AudioBuffer (cached by URL), returns a Promise
  load: function(url) {
    const self = this;
    if (self._buffers[url]) return Promise.resolve(self._buffers[url]);
    return fetch(url).then(function(res) {
      if (!res.ok) throw new Error('HTTP ' + res.status + ' while loading ' + url);
      return res.arrayBuffer();
    }).then(function(raw) {
      return self._init().decodeAudioData(raw);
    }).then(function(buf) {
      self._buffers[url] = buf;
      return buf;
    });
  },
  // Load an array of audio file URLs in parallel, resolving to an array of AudioBuffers
  loadAll: function(urls) {
    const self = this;
    return Promise.all(urls.map(function(u) { return self.load(u); }));
  },
  // Play a decoded AudioBuffer with volume, rate, loop, offset and fx options; returns the source node
  play: function(buffer, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.loop = !!o.loop;
    src.playbackRate.value = o.rate || 1;
    const g = ac.createGain();
    g.gain.value = o.vol === undefined ? 1 : o.vol;
    src.connect(g);
    g.connect(o.fx || this._master);
    const t0 = ac.currentTime + (o.when || 0);
    const dur = o.dur !== undefined ? o.dur - (o.offset || 0) : undefined;
    src.start(t0, o.offset || 0, dur && dur > 0 ? dur : undefined);
    this._track(src);
    return src;
  },
  // Load an audio file from a URL and play it once decoded; returns a Promise resolving to the source
  playUrl: function(url, opts) {
    const self = this;
    return this.load(url).then(function(buf) { return self.play(buf, opts); });
  },
  // Play a decoded AudioBuffer in an endless loop until stopped; returns the source node
  loopSound: function(buffer, opts) {
    return this.play(buffer, Object.assign({}, opts || {}, { loop: true }));
  },
  // METRONOME AND SPEECH
  // Start a metronome ticking at a BPM with an accented downbeat every N beats; returns a stop handle
  metronome: function(bpm, accent, opts) {
    this.metronomeStop();
    const self = this;
    const o = opts || {};
    let beat = 0;
    let tempo = bpm || 120;
    let acc = accent === undefined ? 4 : accent;
    let running = false;
    const handle = {
      timer: null,
      stopped: false,
      bpm: function(v) {
        if (v) tempo = v;
        return tempo;
      },
      stop: function() {
        this.stopped = true;
        running = false;
        clearTimeout(this.timer);
        if (self._metro === this) self._metro = null;
      },
      pause: function() {
        running = false;
        clearTimeout(this.timer);
      },
      start: function() {
        if (running || this.stopped) return this;
        running = true;
        tick();
        return this;
      }
    };
    const tick = function() {
      if (!running || handle.stopped) return;
      const down = acc > 0 && beat % acc === 0;
      self.beep(down ? 1400 : 900, 0.05, o.type || 'sine');
      if (down) self.beep(2000, 0.03, 'sine');
      beat++;
      handle.timer = setTimeout(tick, (60 / tempo) * 1000);
    };
    running = true;
    tick();
    this._metro = handle;
    return handle;
  },
  // Stop the currently running metronome
  metronomeStop: function() {
    if (this._metro) {
      this._metro.stopped = true;
      if (this._metro.timer) clearInterval(this._metro.timer);
      this._metro = null;
    }
    return this;
  },
  // Return the list of available speech synthesis voices
  voices: function() {
    if (typeof speechSynthesis === 'undefined') return [];
    return speechSynthesis.getVoices();
  },
  // Cancel all queued and speaking speech synthesis utterances
  stopSpeech: function() {
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    return this;
  },
  // Return true if speech synthesis is currently speaking or has utterances queued
  isSpeaking: function() {
    if (typeof speechSynthesis === 'undefined') return false;
    return speechSynthesis.speaking || speechSynthesis.pending;
  },
  // ANALYSIS AND VISUALIZATION
  // Return the shared master-tap AnalyserNode, creating it with a given FFT size on first call
  analyser: function(fftSize) {
    const ac = this._init();
    if (!ac) return null;
    if (!this._analyser) {
      this._analyser = ac.createAnalyser();
      this._analyser.fftSize = fftSize || 2048;
      this._analyser.smoothingTimeConstant = 0.8;
      this._master.connect(this._analyser);
    } else if (fftSize && this._analyser.fftSize !== fftSize) {
      this._analyser.fftSize = fftSize;
    }
    return this._analyser;
  },
  // Return the current frequency spectrum as a Uint8Array of byte magnitudes
  spectrum: function() {
    const a = this.analyser();
    if (!a) return new Uint8Array(0);
    const data = new Uint8Array(a.frequencyBinCount);
    a.getByteFrequencyData(data);
    return data;
  },
  // Return the current time-domain waveform as a Uint8Array centered on 128
  waveform: function() {
    const a = this.analyser();
    if (!a) return new Uint8Array(0);
    const data = new Uint8Array(a.fftSize);
    a.getByteTimeDomainData(data);
    return data;
  },
  // Return the current output loudness level as an RMS value from 0 to 1
  level: function() {
    const a = this.analyser();
    if (!a) return 0;
    const data = new Uint8Array(a.fftSize);
    a.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    return Math.sqrt(sum / data.length);
  },
  // Return the currently dominant frequency bin in Hz
  dominantFreq: function() {
    const a = this.analyser();
    if (!a) return 0;
    const data = this.spectrum();
    let peak = 0, idx = 0;
    for (let i = 0; i < data.length; i++) {
      if (data[i] > peak) { peak = data[i]; idx = i; }
    }
    return idx * a.context.sampleRate / a.fftSize;
  },
  // Draw the live spectrum bars onto a canvas element
  drawSpectrum: function(canvas, color) {
    const a = this.analyser(1024);
    if (!a || !canvas) return this;
    const c2 = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const data = this.spectrum();
    c2.clearRect(0, 0, w, h);
    const bins = Math.min(data.length, w);
    const step = Math.max(1, Math.floor(data.length / bins));
    const bw = w / bins;
    const col = color || '#38bdf8';
    c2.fillStyle = col;
    for (let i = 0; i < bins; i++) {
      const v = data[i * step] / 255;
      const bh = Math.max(1, v * h);
      c2.fillRect(i * bw, h - bh, Math.max(1, bw - 1), bh);
    }
    return this;
  },
  // Draw the live oscilloscope waveform onto a canvas element
  drawWave: function(canvas, color, width) {
    const a = this.analyser();
    if (!a || !canvas) return this;
    const c2 = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const data = this.waveform();
    c2.clearRect(0, 0, w, h);
    c2.strokeStyle = color || '#34d399';
    c2.lineWidth = width || 2;
    c2.beginPath();
    const step = data.length / w;
    for (let x = 0; x < w; x++) {
      const v = data[Math.floor(x * step)] / 255;
      const y = h - v * h;
      if (x === 0) c2.moveTo(x, y);
      else c2.lineTo(x, y);
    }
    c2.stroke();
    return this;
  },
  // Start a requestAnimationFrame loop drawing bars, wave or both onto a canvas; returns a stop handle
  viz: function(canvas, mode, color) {
    const self = this;
    const m = mode || 'bars';
    const handle = { raf: 0, stopped: false, stop: function() { this.stopped = true; cancelAnimationFrame(this.raf); } };
    const frame = function() {
      if (handle.stopped) return;
      if (m === 'wave') self.drawWave(canvas, color, 2.5);
      else if (m === 'both') {
        self.drawSpectrum(canvas, color || '#38bdf8');
        const c2 = canvas.getContext('2d');
        const data = self.waveform();
        c2.strokeStyle = '#34d399';
        c2.lineWidth = 2;
        c2.beginPath();
        const step = data.length / canvas.width;
        for (let x = 0; x < canvas.width; x++) {
          const y = canvas.height - (data[Math.floor(x * step)] / 255) * canvas.height;
          if (x === 0) c2.moveTo(x, y);
          else c2.lineTo(x, y);
        }
        c2.stroke();
      } else self.drawSpectrum(canvas, color);
      handle.raf = requestAnimationFrame(frame);
    };
    frame();
    return handle;
  },
  // Build (and cache) a PeriodicWave for a pulse train with a given duty cycle via DFT
  _pulseWave: function(duty) {
    const ac = this._init();
    if (!ac) return null;
    const d = Math.max(0.01, Math.min(0.99, duty));
    const key = String(d);
    if (this._pulseCache[key]) return this._pulseCache[key];
    const N = 8192, H = 48;
    const real = new Float32Array(H);
    const imag = new Float32Array(H);
    let mean = 0;
    for (let i = 0; i < N; i++) mean += (i / N < d ? 1 : -1);
    mean /= N;
    for (let k = 1; k < H; k++) {
      let re = 0, im = 0;
      for (let i = 0; i < N; i++) {
        const ph = (2 * Math.PI * k * i) / N;
        const v = (i / N < d ? 1 : -1) - mean;
        re += v * Math.cos(ph);
        im -= v * Math.sin(ph);
      }
      real[k] = (2 * re) / N;
      imag[k] = (2 * im) / N;
    }
    const wave = ac.createPeriodicWave(real, imag);
    this._pulseCache[key] = wave;
    return wave;
  },
  // 8-BIT CHIPTUNE
  // Play a variable-duty pulse wave tone (duty 0 to 1, classic NES pulse channel)
  pulse: function(freq, dur, duty, vol, opts) {
    const wave = this._pulseWave(duty === undefined ? 0.5 : duty);
    if (!wave) return null;
    const o = Object.assign({}, opts || {}, { freq: freq, vol: vol, wave: wave });
    if (dur !== undefined) o.dur = dur;
    return this.tone(o);
  },
  // Play a NES-style square lead tone (50% pulse, punchy fast attack)
  square8: function(freq, dur, vol, opts) {
    return this.pulse(freq, dur === undefined ? 0.25 : dur, 0.5, vol === undefined ? 0.3 : vol, Object.assign({ attack: 0.001 }, opts || {}));
  },
  // Play a NES-style triangle bass channel tone
  tri8: function(freq, dur, vol, opts) {
    const o = Object.assign({}, opts || {}, { freq: freq, dur: dur === undefined ? 0.25 : dur, vol: vol === undefined ? 0.5 : vol, type: 'triangle', attack: 0.002 });
    return this.tone(o);
  },
  // Play a bit-crushed NES noise channel burst (quantized to 8 amplitude levels)
  noise8: function(dur, vol, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const d = dur === undefined ? 0.2 : dur;
    const v = vol === undefined ? 0.35 : vol;
    const t0 = ac.currentTime + (o.when || 0);
    const src = ac.createBufferSource();
    src.buffer = this.whiteNoise(d);
    const shaper = ac.createWaveShaper();
    const n = 1024;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.round(x * 4) / 4;
    }
    shaper.curve = curve;
    let head = shaper;
    if (o.freq || o.filterType) {
      const f = ac.createBiquadFilter();
      f.type = o.filterType || 'lowpass';
      f.frequency.setValueAtTime(o.freq || 1200, t0);
      if (o.freqSlide) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqSlide), t0 + d);
      f.Q.value = o.q === undefined ? 1 : o.q;
      shaper.connect(f);
      head = f;
    }
    const g = ac.createGain();
    this._env(g, t0, d, v, 0.001, o.release);
    src.connect(shaper);
    head.connect(g);
    g.connect(o.fx || this._master);
    src.start(t0);
    src.stop(t0 + d + 0.05);
    this._track(src);
    return src;
  },
  // Play an 8-bit bass drum (square pitch drop plus a crunchy click)
  kick8: function(opts) {
    const o = opts || {};
    const v = o.vol === undefined ? 0.8 : o.vol;
    this.noise8(0.02, v * 0.2, { filterType: 'highpass', freq: 1400, when: o.when || 0, fx: o.fx });
    return this.pulse(160, 0.18, 0.5, v, Object.assign({}, o, { slide: 45, attack: 0.001, release: 0.12 }));
  },
  // Play an 8-bit snare (short crushed noise with a triangle body)
  snare8: function(opts) {
    const o = opts || {};
    const v = o.vol === undefined ? 0.5 : o.vol;
    this.tri8(185, 0.07, v * 0.55, Object.assign({}, o, { slide: 120 }));
    return this.noise8(0.11, v, { filterType: 'bandpass', freq: 1900, q: 1, when: o.when || 0, fx: o.fx, attack: 0.001 });
  },
  // Play an 8-bit closed hi-hat tick
  hihat8: function(opts) {
    const o = opts || {};
    return this.noise8(o.dur || 0.035, o.vol === undefined ? 0.3 : o.vol, { filterType: 'highpass', freq: 7000, when: o.when || 0, fx: o.fx, attack: 0.001 });
  },
  // Play a rapid two-pitch trill (classic retro alert and tail-wag effect)
  trill: function(f1, f2, count, rate, opts) {
    const o = opts || {};
    const n = count || 8;
    const gap = 1 / (rate || 28);
    const v = o.vol === undefined ? 0.28 : o.vol;
    const w0 = o.when || 0;
    const nodes = [];
    for (let i = 0; i < n; i++) {
      nodes.push(this.square8(i % 2 === 0 ? f1 : f2, gap * 0.9, v, { when: w0 + i * gap, fx: o.fx }));
    }
    return nodes;
  },
  // Play a super-fast cyclic arpeggio through chord notes (NES harmony illusion)
  pitchArp: function(freqs, stepLen, dur, opts) {
    const o = opts || {};
    const step = stepLen || 0.03;
    const d = dur || 0.4;
    const v = o.vol === undefined ? 0.25 : o.vol;
    const n = Math.max(1, Math.floor(d / step));
    const nodes = [];
    for (let i = 0; i < n; i++) {
      nodes.push(this.square8(freqs[i % freqs.length], step * 1.2, v, { when: (o.when || 0) + i * step, fx: o.fx }));
    }
    return nodes;
  },
  // Play a melody as an authentic chiptune: pulse lead plus optional 8-bit drum kit
  chiptune: function(notes, bpm, opts) {
    const o = opts || {};
    const tempo = bpm || 150;
    const self = this;
    const wave = this._pulseWave(0.5);
    if (!wave) return null;
    const handle = this.melody(notes, tempo, Object.assign({}, o, { wave: wave, vol: o.vol === undefined ? 0.3 : o.vol, attack: 0.002 }));
    if (o.drums && handle) {
      const beat = 60 / tempo;
      const nb = Math.ceil(handle.total / beat);
      for (let b = 0; b < nb; b++) {
        if (b % 2 === 0) self.kick8({ when: b * beat, fx: o.fx });
        else self.snare8({ when: b * beat, fx: o.fx });
        self.hihat8({ when: b * beat + beat / 2, vol: 0.15, fx: o.fx });
      }
    }
    return handle;
  },
  // Play the classic NES coin pickup (B5 blip into a long E6)
  coin8: function(opts) {
    const o = opts || {};
    const w0 = o.when || 0;
    this.square8(988, 0.06, 0.28, { when: w0, fx: o.fx });
    return this.square8(1319, 0.4, 0.28, { when: w0 + 0.06, fx: o.fx });
  },
  // Play the classic NES jump whoosh (fast rising square sweep)
  jump8: function(opts) {
    const o = opts || {};
    return this.pulse(300, o.dur || 0.22, 0.5, 0.3, { slide: 880, attack: 0.002, when: o.when || 0, fx: o.fx });
  },
  // Play a chunky 8-bit laser shot (quarter-duty pulse falling hard)
  laser8: function(opts) {
    const o = opts || {};
    return this.pulse(o.freq || 880, o.dur || 0.14, 0.25, 0.32, { slide: 110, attack: 0.001, when: o.when || 0, fx: o.fx });
  },
  // Play a very short 8-bit rapid-fire shoot blip
  shoot8: function(opts) {
    const o = opts || {};
    return this.pulse(o.freq || 1400, 0.08, 0.125, 0.26, { slide: 300, attack: 0.001, when: o.when || 0, fx: o.fx });
  },
  // Play an 8-bit impact hit (crushed noise crunch plus square thump)
  hit8: function(opts) {
    const o = opts || {};
    this.noise8(0.08, 0.4, { filterType: 'lowpass', freq: 1800, when: o.when || 0, fx: o.fx, attack: 0.001 });
    return this.square8(220, 0.1, 0.3, { slide: 80, when: o.when || 0, fx: o.fx });
  },
  // Play an 8-bit player-damage grunt
  hurt8: function(opts) {
    const o = opts || {};
    this.noise8(0.1, 0.32, { when: o.when || 0, fx: o.fx, attack: 0.001 });
    return this.square8(300, 0.25, 0.34, { slide: 60, when: o.when || 0, fx: o.fx });
  },
  // Play a deep 8-bit explosion (long crushed noise over a sub dive)
  explode8: function(opts) {
    const o = opts || {};
    this.square8(320, 0.4, 0.34, { slide: 40, when: o.when || 0, fx: o.fx });
    return this.noise8(o.dur || 0.5, 0.45, { filterType: 'lowpass', freq: 900, when: o.when || 0, fx: o.fx, release: 0.4 });
  },
  // Play a soft 8-bit landing chirp
  land8: function(opts) {
    const o = opts || {};
    this.noise8(0.03, 0.2, { when: o.when || 0, fx: o.fx, attack: 0.001 });
    return this.square8(330, 0.05, 0.22, { slide: 500, when: (o.when || 0) + 0.02, fx: o.fx });
  },
  // Play a short 8-bit menu confirm blip
  select8: function(opts) {
    const o = opts || {};
    return this.square8(880, 0.07, 0.26, { when: o.when || 0, fx: o.fx });
  },
  // Play a two-note 8-bit pause jingle
  pause8: function(opts) {
    const o = opts || {};
    const w0 = o.when || 0;
    this.square8(660, 0.09, 0.26, { when: w0, fx: o.fx });
    return this.square8(660, 0.09, 0.26, { when: w0 + 0.14, fx: o.fx });
  },
  // Play the famous six-note 1-UP rising arpeggio
  oneup8: function(opts) {
    const o = opts || {};
    const self = this;
    const notes = [330, 392, 660, 523, 587, 784];
    notes.forEach(function(f, i) {
      self.square8(f, 0.09, 0.26, { when: (o.when || 0) + i * 0.075, fx: o.fx });
    });
    return null;
  },
  // Play a fast two-octave rising power-up run
  powerup8: function(opts) {
    const o = opts || {};
    const self = this;
    const sc = this.scale('C', 'major', 4).concat(this.scale('C', 'major', 5));
    sc.forEach(function(f, i) {
      self.square8(f, 0.05, 0.24, { when: (o.when || 0) + i * 0.038, fx: o.fx });
    });
    return null;
  },
  // Play a short triumphant four-note victory fanfare
  victory8: function(opts) {
    const o = opts || {};
    const self = this;
    const notes = [392, 523, 659, 784, 659, 784];
    const times = [0, 0.11, 0.22, 0.33, 0.55, 0.66];
    notes.forEach(function(f, i) {
      self.square8(f, i === 5 ? 0.5 : 0.1, 0.28, { when: (o.when || 0) + times[i], fx: o.fx });
      if (i === 5) self.pulse(f / 2, 0.5, 0.25, 0.2, { when: (o.when || 0) + times[i], fx: o.fx });
    });
    return null;
  },
  // Play a somber descending game-over phrase
  gameover8: function(opts) {
    const o = opts || {};
    const self = this;
    const notes = [523, 392, 330, 262];
    notes.forEach(function(f, i) {
      self.square8(f, i === 3 ? 0.5 : 0.16, 0.3, { when: (o.when || 0) + i * 0.22, fx: o.fx });
    });
    this.tri8(131, 0.8, 0.4, { slide: 65, when: (o.when || 0) + 0.66, fx: o.fx });
    return null;
  },
  // Play a menacing low boss battle warning trill
  boss8: function(opts) {
    const o = opts || {};
    this.noise8(0.2, 0.2, { filterType: 'lowpass', freq: 600, when: (o.when || 0) + 0.3, fx: o.fx });
    return this.trill(110, 104, 12, 16, { vol: 0.3, when: o.when || 0, fx: o.fx });
  },
  // Play a quick two-note checkpoint chime
  checkpoint8: function(opts) {
    const o = opts || {};
    const w0 = o.when || 0;
    this.square8(660, 0.08, 0.26, { when: w0, fx: o.fx });
    return this.square8(990, 0.14, 0.26, { when: w0 + 0.08, fx: o.fx });
  },
  // Play a falling noise splash
  splash8: function(opts) {
    const o = opts || {};
    return this.noise8(o.dur || 0.28, 0.34, { filterType: 'lowpass', freq: 1400, freqSlide: 200, when: o.when || 0, fx: o.fx });
  },
  // Play a gentle three-note healing resolve
  heal8: function(opts) {
    const o = opts || {};
    const self = this;
    [523, 659, 784].forEach(function(f, i) {
      self.tri8(f, 0.3, 0.4, { when: (o.when || 0) + i * 0.09, fx: o.fx });
    });
    return null;
  },
  // 16-BIT SYNTH VOICES
  // Play the legendary seven-oscillator detuned supersaw stack (trance anthem voice)
  supersaw: function(freq, dur, vol, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const f = typeof freq === 'string' ? this.noteFreq(freq) : (freq || 220);
    const d = dur === undefined ? 1 : dur;
    const v = vol === undefined ? 0.28 : vol;
    const t0 = ac.currentTime + (o.when || 0);
    const flt = ac.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = o.cutoff || Math.min(9000, f * 9);
    const g = ac.createGain();
    this._env(g, t0, d, v, o.attack === undefined ? 0.02 : o.attack, o.release);
    flt.connect(g);
    g.connect(o.fx || this._master);
    const self = this;
    const dets = [-24, -14, -7, 0, 7, 14, 24];
    dets.forEach(function(cents) {
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      osc.detune.value = cents;
      osc.connect(flt);
      osc.start(t0);
      osc.stop(t0 + d + 0.05);
      self._track(osc);
    });
    return g;
  },
  // Play a Yamaha DX-style FM tone (carrier modulated by a ratio of itself)
  fmTone: function(carrier, ratio, index, dur, vol, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const f = typeof carrier === 'string' ? this.noteFreq(carrier) : (carrier || 220);
    const d = dur === undefined ? 0.8 : dur;
    const v = vol === undefined ? 0.4 : vol;
    const r = ratio === undefined ? 1 : ratio;
    const idx = index === undefined ? 2 : index;
    const t0 = ac.currentTime + (o.when || 0);
    const car = ac.createOscillator();
    car.type = o.carType || 'sine';
    car.frequency.value = f;
    const mod = ac.createOscillator();
    mod.type = 'sine';
    mod.frequency.value = f * r;
    const modGain = ac.createGain();
    modGain.gain.setValueAtTime(Math.max(1, idx * f * r), t0);
    modGain.gain.exponentialRampToValueAtTime(1, t0 + Math.max(0.05, d));
    mod.connect(modGain);
    modGain.connect(car.frequency);
    const g = ac.createGain();
    this._env(g, t0, d, v, o.attack === undefined ? 0.004 : o.attack, o.release);
    car.connect(g);
    g.connect(o.fx || this._master);
    car.start(t0);
    mod.start(t0);
    car.stop(t0 + d + 0.05);
    mod.stop(t0 + d + 0.05);
    this._track(car);
    this._track(mod);
    return car;
  },
  // Play an FM bell (metallic inharmonic shimmer, loud attack fading bright)
  fmBell: function(freq, dur, vol, opts) {
    const o = Object.assign({}, opts || {}, { release: (dur === undefined ? 1.6 : dur) * 0.8 });
    return this.fmTone(freq, 3.5, 3, dur === undefined ? 1.6 : dur, vol === undefined ? 0.35 : vol, o);
  },
  // Play a punchy FM synth bass (0x bass patch character)
  fmBass: function(freq, dur, vol, opts) {
    return this.fmTone(freq, 1, 2.6, dur === undefined ? 0.35 : dur, vol === undefined ? 0.5 : vol, opts);
  },
  // Play a soft FM electric-piano/Rhodes voice
  epiano: function(freq, dur, vol, opts) {
    const o = opts || {};
    const f = typeof freq === 'string' ? this.noteFreq(freq) : (freq || 330);
    const d = dur === undefined ? 1.2 : dur;
    const v = vol === undefined ? 0.3 : vol;
    this.fmTone(f * 2, 1, 0.6, d * 0.6, v * 0.3, o);
    return this.fmTone(f, 1, 0.9, d, v, o);
  },
  // Play a pulse-width-modulation style tone (two saws slowly detuned in opposite directions)
  pwm: function(freq, dur, vol, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const f = typeof freq === 'string' ? this.noteFreq(freq) : (freq || 220);
    const d = dur === undefined ? 0.7 : dur;
    const v = vol === undefined ? 0.3 : vol;
    const t0 = ac.currentTime + (o.when || 0);
    const flt = ac.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = o.cutoff || 1500;
    const g = ac.createGain();
    this._env(g, t0, d, v, o.attack === undefined ? 0.02 : o.attack, o.release);
    flt.connect(g);
    g.connect(o.fx || this._master);
    const self = this;
    const lfo = ac.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = o.rate || 0.7;
    const depth = o.depth === undefined ? 18 : o.depth;
    const lgA = ac.createGain();
    const lgB = ac.createGain();
    lgA.gain.value = depth;
    lgB.gain.value = -depth;
    lfo.connect(lgA);
    lfo.connect(lgB);
    const sawA = ac.createOscillator();
    const sawB = ac.createOscillator();
    sawA.type = 'sawtooth';
    sawB.type = 'sawtooth';
    sawA.frequency.value = f;
    sawB.frequency.value = f;
    lgA.connect(sawA.detune);
    lgB.connect(sawB.detune);
    sawA.connect(flt);
    sawB.connect(flt);
    sawA.start(t0);
    sawB.start(t0);
    lfo.start(t0);
    sawA.stop(t0 + d + 0.05);
    sawB.stop(t0 + d + 0.05);
    lfo.stop(t0 + d + 0.05);
    this._track(sawA);
    this._track(sawB);
    this._track(lfo);
    return g;
  },
  // Play a 16-bit console lead (three lightly detuned saws)
  saw16: function(freq, dur, vol, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const f = typeof freq === 'string' ? this.noteFreq(freq) : (freq || 220);
    const d = dur === undefined ? 0.5 : dur;
    const v = vol === undefined ? 0.32 : vol;
    const t0 = ac.currentTime + (o.when || 0);
    const flt = ac.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = o.cutoff || Math.min(8000, f * 7);
    const g = ac.createGain();
    this._env(g, t0, d, v, o.attack === undefined ? 0.01 : o.attack, o.release);
    flt.connect(g);
    g.connect(o.fx || this._master);
    const self = this;
    [-8, 0, 8].forEach(function(cents) {
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      osc.detune.value = cents;
      osc.connect(flt);
      osc.start(t0);
      osc.stop(t0 + d + 0.05);
      self._track(osc);
    });
    return g;
  },
  // Play a 16-bit console pulse voice (two detuned pulse waves 50% and 25% duty)
  pulse16: function(freq, dur, vol, opts) {
    const o = opts || {};
    const v = vol === undefined ? 0.26 : vol;
    const d = dur === undefined ? 0.4 : dur;
    this.pulse(freq, d, 0.25, v * 0.75, Object.assign({}, o, { detune: 9 }));
    return this.pulse(freq, d, 0.5, v, o);
  },
  // Play a brass stab (sawtooth through a fast-opening lowpass filter)
  brass: function(freq, dur, vol, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const f = typeof freq === 'string' ? this.noteFreq(freq) : (freq || 220);
    const d = dur === undefined ? 0.6 : dur;
    const v = vol === undefined ? 0.32 : vol;
    const t0 = ac.currentTime + (o.when || 0);
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = f;
    const flt = ac.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(Math.max(200, f * 1.6), t0);
    flt.frequency.exponentialRampToValueAtTime(Math.min(6000, f * 9), t0 + Math.min(0.16, d * 0.3));
    flt.frequency.exponentialRampToValueAtTime(Math.max(300, f * 4), t0 + d);
    flt.Q.value = 1.5;
    const g = ac.createGain();
    this._env(g, t0, d, v, o.attack === undefined ? 0.06 : o.attack, o.release);
    osc.connect(flt);
    flt.connect(g);
    g.connect(o.fx || this._master);
    osc.start(t0);
    osc.stop(t0 + d + 0.05);
    this._track(osc);
    return osc;
  },
  // Play a string ensemble voice (four saws, slow lush attack)
  strings: function(freq, dur, vol, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const f = typeof freq === 'string' ? this.noteFreq(freq) : (freq || 220);
    const d = dur === undefined ? 1.8 : dur;
    const v = vol === undefined ? 0.2 : vol;
    const t0 = ac.currentTime + (o.when || 0);
    const flt = ac.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = o.cutoff || 1700;
    const g = ac.createGain();
    this._env(g, t0, d, v, o.attack === undefined ? 0.35 : o.attack, o.release === undefined ? 0.5 : o.release);
    flt.connect(g);
    g.connect(o.fx || this._master);
    const self = this;
    [-9, -3, 4, 11].forEach(function(cents) {
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      osc.detune.value = cents;
      osc.connect(flt);
      osc.start(t0);
      osc.stop(t0 + d + 0.05);
      self._track(osc);
    });
    return g;
  },
  // Play an additive 16-bit piano patch (inharmonic partial stack plus hammer click)
  piano16: function(freq, dur, vol, opts) {
    const o = opts || {};
    const f = typeof freq === 'string' ? this.noteFreq(freq) : (freq || 440);
    const d = dur === undefined ? 1.4 : dur;
    const v = vol === undefined ? 0.4 : vol;
    const self = this;
    const partials = [[1, 1, 1], [2.004, 0.5, 0.75], [3.01, 0.24, 0.5], [4.02, 0.1, 0.35]];
    partials.forEach(function(p) {
      self.tone(Object.assign({}, o, {
        freq: f * p[0],
        dur: d * p[2],
        type: 'sine',
        vol: v * p[1],
        attack: 0.002,
        release: d * p[2] * 0.85
      }));
    });
    this.noise(0.014, v * 0.22, 'white', { filterType: 'bandpass', freq: 3200, attack: 0.001, when: o.when || 0, fx: o.fx });
    return null;
  },
  // Play a breathy flute voice (sine plus soft airy noise and gentle vibrato)
  flute: function(freq, dur, vol, opts) {
    const o = opts || {};
    const f = typeof freq === 'string' ? this.noteFreq(freq) : (freq || 440);
    const d = dur === undefined ? 0.9 : dur;
    const v = vol === undefined ? 0.4 : vol;
    this.noise(d * 0.9, v * 0.12, 'pink', { filterType: 'lowpass', freq: 1100, attack: 0.08, when: o.when || 0, fx: o.fx });
    this.tone(Object.assign({}, o, { freq: f * 2, dur: d, type: 'sine', vol: v * 0.16, attack: 0.09 }));
    return this.tone(Object.assign({}, o, { freq: f, dur: d, type: 'sine', vol: v, attack: 0.09 }));
  },
  // TRACKER DRUMS AND LOOPS
  // Play an 808-style cowbell (two squares through a tight bandpass)
  cowbell: function(opts) {
    const o = opts || {};
    const v = o.vol === undefined ? 0.4 : o.vol;
    const bp = this.bandpass(1250, 2, o.fx);
    this.tone({ freq: 540, dur: 0.22, type: 'square', vol: v * 0.5, attack: 0.001, release: 0.16, when: o.when || 0, fx: bp });
    this.tone({ freq: 845, dur: 0.22, type: 'square', vol: v * 0.5, attack: 0.001, release: 0.16, when: o.when || 0, fx: bp });
    return null;
  },
  // Play a bright claves stick click
  claves: function(opts) {
    const o = opts || {};
    this.noise(0.012, (o.vol === undefined ? 0.45 : o.vol) * 0.5, 'white', { filterType: 'highpass', freq: 3000, when: o.when || 0, fx: o.fx, attack: 0.001 });
    return this.tone({ freq: 2500, dur: 0.04, type: 'sine', vol: o.vol === undefined ? 0.45 : o.vol, attack: 0.001, when: o.when || 0, fx: o.fx });
  },
  // Play a conga drum hit (open rings longer than a closed palm slap)
  conga: function(open, opts) {
    const o = opts || {};
    const d = open ? 0.38 : 0.16;
    return this.tone(Object.assign({}, o, { freq: 215, slide: 140, dur: d, type: 'sine', vol: o.vol === undefined ? 0.55 : o.vol, attack: 0.002, release: d * 0.7 }));
  },
  // Play a high bongo hit (open rings longer)
  bongo: function(open, opts) {
    const o = opts || {};
    const d = open ? 0.3 : 0.13;
    this.tone(Object.assign({}, o, { freq: 380, slide: 260, dur: d * 0.7, type: 'sine', vol: (o.vol === undefined ? 0.5 : o.vol) * 0.6, attack: 0.002 }));
    return this.tone(Object.assign({}, o, { freq: 290, slide: 190, dur: d, type: 'sine', vol: o.vol === undefined ? 0.5 : o.vol, attack: 0.002 }));
  },
  // Play a jingly tambourine shake
  tambourine: function(opts) {
    const o = opts || {};
    const v = o.vol === undefined ? 0.32 : o.vol;
    const w0 = o.when || 0;
    for (let i = 0; i < 3; i++) {
      this.noise(0.02, v * 0.8, 'white', { filterType: 'highpass', freq: 6000, when: w0 + i * 0.014, attack: 0.001, fx: o.fx });
    }
    return this.noise(0.09, v * 0.6, 'white', { filterType: 'highpass', freq: 5500, when: w0 + 0.03, fx: o.fx });
  },
  // Play a soft double-shake maraca
  maraca: function(opts) {
    const o = opts || {};
    const v = o.vol === undefined ? 0.3 : o.vol;
    this.noise(0.05, v, 'white', { filterType: 'bandpass', freq: 7000, q: 1, when: (o.when || 0) + 0.055, attack: 0.015, fx: o.fx });
    return this.noise(0.06, v, 'white', { filterType: 'bandpass', freq: 6800, q: 1, when: o.when || 0, attack: 0.02, fx: o.fx });
  },
  // Play a hollow woodblock knock
  woodblock: function(opts) {
    const o = opts || {};
    this.noise(0.015, (o.vol === undefined ? 0.45 : o.vol) * 0.5, 'white', { filterType: 'bandpass', freq: 1700, when: o.when || 0, fx: o.fx, attack: 0.001 });
    return this.tone({ freq: 1050, dur: 0.045, type: 'sine', vol: o.vol === undefined ? 0.45 : o.vol, attack: 0.001, when: o.when || 0, fx: o.fx });
  },
  // Schedule one bar of tracker patterns; map drum names to step strings using 'x' hit, 'X' accent, '-' rest
  drumline: function(map, bpm, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const tempo = bpm || 120;
    const step = 60 / tempo / 4;
    const self = this;
    let maxLen = 0;
    const started = [];
    Object.keys(map || {}).forEach(function(name) {
      const pat = String(map[name]);
      maxLen = Math.max(maxLen, pat.length);
      for (let i = 0; i < pat.length; i++) {
        const c = pat.charAt(i);
        if (c !== 'x' && c !== 'X') continue;
        const vo = { when: (o.when || 0) + i * step, vol: c === 'X' ? 1.2 : (o.vol || 1) };
        let node = null;
        if (name === 'conga' || name === 'bongo') node = self[name](true, vo);
        else if (typeof self[name] === 'function' && name !== 'drumline' && name !== 'groove') node = self[name](vo);
        else node = self.drum(name, vo);
        if (node) started.push(node);
      }
    });
    const total = maxLen * step;
    const id = ++this._loopId;
    const handle = {
      id: id,
      total: total,
      timer: null,
      stop: function() {
        started.forEach(function(n) { try { n.stop(0); } catch (e) {} });
      }
    };
    this._loops[id] = handle;
    handle.timer = setTimeout(function() { delete self._loops[id]; }, total * 1000 + 100);
    return handle;
  },
  // Loop a tracker drum pattern bar forever until the returned handle's stop() is called
  groove: function(map, bpm, opts) {
    const self = this;
    const o = opts || {};
    let inner = this.drumline(map, bpm, o);
    const handle = {
      timer: null,
      stopped: false,
      stop: function() {
        this.stopped = true;
        clearTimeout(this.timer);
        if (inner) inner.stop();
      }
    };
    const cycle = function() {
      if (handle.stopped) return;
      inner = self.drumline(map, bpm, Object.assign({}, o, { when: 0.03 }));
      handle.timer = setTimeout(cycle, inner.total * 1000 + 30);
    };
    handle.timer = setTimeout(cycle, inner ? inner.total * 1000 + 30 : 500);
    return handle;
  },
  // UI SFX AND AMBIENT
  // Play a precise UI click
  click: function(opts) {
    const o = opts || {};
    this.noise(0.012, (o.vol === undefined ? 0.3 : o.vol) * 0.5, 'white', { filterType: 'bandpass', freq: 2400, attack: 0.001, when: o.when || 0, fx: o.fx });
    return this.tone({ freq: 1800, dur: 0.025, type: 'sine', vol: o.vol === undefined ? 0.3 : o.vol, attack: 0.001, when: o.when || 0, fx: o.fx });
  },
  // Play an ultra-short high tick (metronome grain, counters, timers)
  tick: function(opts) {
    const o = opts || {};
    return this.noise(0.009, o.vol === undefined ? 0.28 : o.vol, 'white', { filterType: 'bandpass', freq: 3300, attack: 0.001, when: o.when || 0, fx: o.fx });
  },
  // Play a round mouth pop
  pop: function(opts) {
    const o = opts || {};
    return this.tone(Object.assign({}, o, { freq: 620, slide: 240, dur: 0.05, type: 'sine', vol: o.vol === undefined ? 0.4 : o.vol, attack: 0.001 }));
  },
  // Play a finger snap (two close noise grains)
  snap: function(opts) {
    const o = opts || {};
    const v = o.vol === undefined ? 0.4 : o.vol;
    this.noise(0.02, v * 0.65, 'white', { filterType: 'bandpass', freq: 2300, when: o.when || 0, attack: 0.001, fx: o.fx });
    return this.noise(0.03, v, 'white', { filterType: 'bandpass', freq: 2600, when: (o.when || 0) + 0.014, attack: 0.001, fx: o.fx });
  },
  // Play a fast airy swish (short whoosh for transitions)
  swish: function(opts) {
    const o = opts || {};
    return this.noise(o.dur || 0.16, o.vol === undefined ? 0.3 : o.vol, 'white', { filterType: 'bandpass', freq: 700, freqSlide: 3200, q: 1.4, attack: 0.02, when: o.when || 0, fx: o.fx });
  },
  // Play a long dramatic whoosh sweep
  whoosh: function(dur, opts) {
    const o = opts || {};
    return this.noise(dur || 0.5, o.vol === undefined ? 0.35 : o.vol, 'white', { filterType: 'bandpass', freq: 300, freqSlide: 3400, q: 1.2, attack: (dur || 0.5) * 0.4, when: o.when || 0, fx: o.fx });
  },
  // Play a rising water bubble blip
  bubble: function(opts) {
    const o = opts || {};
    return this.tone(Object.assign({}, o, { freq: 220, slide: 760, dur: 0.12, type: 'sine', vol: o.vol === undefined ? 0.35 : o.vol, attack: 0.01 }));
  },
  // Play a water droplet tick with quiet echo repeats
  drip: function(opts) {
    const o = opts || {};
    const v = o.vol === undefined ? 0.35 : o.vol;
    const w0 = o.when || 0;
    this.tone({ freq: 900, slide: 420, dur: 0.06, type: 'sine', vol: v, attack: 0.001, when: w0, fx: o.fx });
    this.tone({ freq: 900, slide: 420, dur: 0.06, type: 'sine', vol: v * 0.4, attack: 0.001, when: w0 + 0.22, fx: o.fx });
    return this.tone({ freq: 900, slide: 420, dur: 0.06, type: 'sine', vol: v * 0.18, attack: 0.001, when: w0 + 0.44, fx: o.fx });
  },
  // Play a descending cartoon gulp
  gulp: function(opts) {
    const o = opts || {};
    return this.tone(Object.assign({}, o, { freq: 700, slide: 170, dur: 0.14, type: 'sine', vol: o.vol === undefined ? 0.38 : o.vol, attack: 0.01 }));
  },
  // Play a magic sparkle shimmer (scattered high pentatonic twinkles)
  sparkle: function(opts) {
    const o = opts || {};
    const self = this;
    const sc = this.scale('C', 'pentatonic', 6);
    for (let i = 0; i < 7; i++) {
      const f = sc[Math.floor(Math.random() * sc.length)];
      self.tone({ freq: f, dur: 0.14, type: 'sine', vol: (o.vol === undefined ? 0.22 : o.vol), attack: 0.002, when: (o.when || 0) + i * 0.045 + Math.random() * 0.02, fx: o.fx });
    }
    return null;
  },
  // Play a blunt heavy thud
  thud: function(opts) {
    const o = opts || {};
    this.noise(0.08, (o.vol === undefined ? 0.55 : o.vol) * 0.4, 'white', { filterType: 'lowpass', freq: 300, when: o.when || 0, fx: o.fx, attack: 0.001 });
    return this.tone(Object.assign({}, o, { freq: 95, slide: 48, dur: 0.22, type: 'sine', vol: o.vol === undefined ? 0.55 : o.vol, attack: 0.002, release: 0.18 }));
  },
  // Play a cartoon spring boing with decaying pitch wobble
  boing: function(opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const d = o.dur || 0.5;
    const v = o.vol === undefined ? 0.35 : o.vol;
    const t0 = ac.currentTime + (o.when || 0);
    const osc = ac.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(270, t0);
    osc.frequency.exponentialRampToValueAtTime(140, t0 + d);
    const lfo = ac.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 11;
    const lfoGain = ac.createGain();
    lfoGain.gain.setValueAtTime(85, t0);
    lfoGain.gain.exponentialRampToValueAtTime(1, t0 + d);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    const g = ac.createGain();
    this._env(g, t0, d, v, 0.004, d * 0.5);
    osc.connect(g);
    g.connect(o.fx || this._master);
    osc.start(t0);
    lfo.start(t0);
    osc.stop(t0 + d + 0.05);
    lfo.stop(t0 + d + 0.05);
    this._track(osc);
    this._track(lfo);
    return osc;
  },
  // Play a slow hovering UFO wobble
  ufo: function(opts) {
    const o = opts || {};
    const lp = this.lowpass(o.cutoff || 2400, 1, o.fx);
    return this.siren(400, 1200, 0.8, o.dur || 1.6, { type: 'sine', vol: o.vol || 0.3, when: o.when || 0, fx: lp });
  },
  // Play a sonar ping with echo repeats
  sonar: function(opts) {
    const o = opts || {};
    const v = o.vol === undefined ? 0.35 : o.vol;
    const reps = o.echo === undefined ? 3 : o.echo;
    for (let i = 0; i < reps; i++) {
      this.tone({ freq: 950, dur: 0.35, type: 'sine', vol: v * Math.pow(0.45, i), attack: 0.001, release: 0.3, when: (o.when || 0) + i * 0.55, fx: o.fx });
    }
    return null;
  },
  // Play a classic two-note doorbell ding-dong
  doorbell: function(opts) {
    const o = opts || {};
    const w0 = o.when || 0;
    this.tone({ freq: 659, dur: 0.45, type: 'sine', vol: o.vol === undefined ? 0.4 : o.vol, attack: 0.002, release: 0.4, when: w0, fx: o.fx });
    return this.tone({ freq: 523, dur: 0.85, type: 'sine', vol: o.vol === undefined ? 0.4 : o.vol, attack: 0.002, release: 0.8, when: w0 + 0.4, fx: o.fx });
  },
  // Play a telephone dual-tone ring (two rings of 440+480 Hz)
  phone: function(opts) {
    const o = opts || {};
    const self = this;
    const w0 = o.when || 0;
    [0, 0.62].forEach(function(off) {
      self.tone({ freq: 440, dur: 0.42, type: 'sine', vol: o.vol === undefined ? 0.32 : o.vol, attack: 0.005, when: w0 + off, fx: o.fx });
      self.tone({ freq: 480, dur: 0.42, type: 'sine', vol: o.vol === undefined ? 0.32 : o.vol, attack: 0.005, when: w0 + off, fx: o.fx });
    });
    return null;
  },
  // Play an alternating two-tone alarm for a number of cycles
  alarm: function(cycles, opts) {
    const o = opts || {};
    const n = cycles || 3;
    const v = o.vol === undefined ? 0.3 : o.vol;
    for (let i = 0; i < n; i++) {
      this.tone({ freq: 880, dur: 0.22, type: 'square', vol: v, attack: 0.005, when: (o.when || 0) + i * 0.5, fx: o.fx });
      this.tone({ freq: 660, dur: 0.22, type: 'square', vol: v, attack: 0.005, when: (o.when || 0) + i * 0.5 + 0.25, fx: o.fx });
    }
    return null;
  },
  // Play a slow emergency wail siren
  wail: function(opts) {
    const o = opts || {};
    return this.siren(600, 1500, 0.45, o.dur || 3, { type: 'triangle', vol: o.vol || 0.3, when: o.when || 0, fx: o.fx });
  },
  // Play randomized geiger counter clicks over a duration
  geiger: function(opts) {
    const o = opts || {};
    const d = o.dur || 1;
    const v = o.vol === undefined ? 0.3 : o.vol;
    const n = Math.round(d * 18);
    for (let i = 0; i < n; i++) {
      this.noise(0.008, v * (0.4 + Math.random() * 0.6), 'white', { filterType: 'bandpass', freq: 3100, attack: 0.001, when: (o.when || 0) + Math.random() * d, fx: o.fx });
    }
    return null;
  },
  // Play a loud obnoxious air horn blast
  airhorn: function(opts) {
    const o = opts || {};
    const self = this;
    const v = o.vol === undefined ? 0.5 : o.vol;
    [147, 220, 294].forEach(function(f) {
      self.tone(Object.assign({}, o, { freq: f * 1.004, dur: o.dur || 0.9, type: 'sawtooth', vol: v * 0.45, attack: 0.01 }));
      self.tone(Object.assign({}, o, { freq: f, dur: o.dur || 0.9, type: 'sawtooth', vol: v * 0.45, attack: 0.01 }));
    });
    return null;
  },
  // Play a tire screech skid
  screech: function(opts) {
    const o = opts || {};
    this.noise(0.4, (o.vol === undefined ? 0.35 : o.vol) * 0.6, 'white', { filterType: 'highpass', freq: 2600, when: o.when || 0, fx: o.fx, attack: 0.01 });
    return this.tone(Object.assign({}, o, { freq: 650, slide: 1450, dur: o.dur || 0.45, type: 'sawtooth', vol: (o.vol === undefined ? 0.35 : o.vol) * 0.5, attack: 0.02 }));
  },
  // Play a service counter bell ding
  ding: function(opts) {
    const o = opts || {};
    return this.tone(Object.assign({}, o, { freq: 1568, dur: 0.9, type: 'sine', vol: o.vol === undefined ? 0.32 : o.vol, attack: 0.001, release: 0.85 }));
  },
  // Play a polished OS-style notification for a kind: info, success, warning, error
  notify: function(kind, opts) {
    const o = opts || {};
    const v = o.vol === undefined ? 0.3 : o.vol;
    const w0 = o.when || 0;
    const k = String(kind || 'info').toLowerCase();
    if (k === 'success') {
      this.tone({ freq: 523, dur: 0.09, type: 'triangle', vol: v, attack: 0.004, when: w0, fx: o.fx });
      this.tone({ freq: 659, dur: 0.09, type: 'triangle', vol: v, attack: 0.004, when: w0 + 0.08, fx: o.fx });
      return this.tone({ freq: 784, dur: 0.2, type: 'triangle', vol: v, attack: 0.004, when: w0 + 0.16, fx: o.fx });
    }
    if (k === 'warning') {
      this.tone({ freq: 440, dur: 0.13, type: 'triangle', vol: v, attack: 0.004, when: w0, fx: o.fx });
      return this.tone({ freq: 440, dur: 0.13, type: 'triangle', vol: v * 0.8, attack: 0.004, when: w0 + 0.19, fx: o.fx });
    }
    if (k === 'error') {
      this.tone({ freq: 210, dur: 0.14, type: 'square', vol: v * 0.8, attack: 0.003, when: w0, fx: o.fx });
      return this.tone({ freq: 165, dur: 0.2, type: 'square', vol: v * 0.8, attack: 0.003, when: w0 + 0.17, fx: o.fx });
    }
    this.tone({ freq: 880, dur: 0.09, type: 'sine', vol: v, attack: 0.004, when: w0, fx: o.fx });
    return this.tone({ freq: 1047, dur: 0.14, type: 'sine', vol: v * 0.8, attack: 0.004, when: w0 + 0.09, fx: o.fx });
  },
  // EXTRA EFFECTS
  // Create a bit-depth crusher (quantizes audio to N bits, NES degradation)
  bitcrusher: function(bits, out) {
    const ac = this._init();
    if (!ac) return null;
    const shaper = ac.createWaveShaper();
    const steps = Math.pow(2, bits === undefined ? 4 : bits);
    const n = 4096;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.round(x * steps) / steps;
    }
    shaper.curve = curve;
    shaper.connect(this._fxOut(out));
    return shaper;
  },
  // Create a sample-rate reducer (sample and hold decimation, lo-fi degradation)
  downsampler: function(factor, out) {
    const ac = this._init();
    if (!ac) return null;
    const f = Math.max(1, Math.round(factor || 6));
    const node = ac.createScriptProcessor(2048, 1, 1);
    let held = 0;
    let phase = 0;
    node.onaudioprocess = function(e) {
      const inp = e.inputBuffer.getChannelData(0);
      const outp = e.outputBuffer.getChannelData(0);
      for (let i = 0; i < outp.length; i++) {
        if (phase % f === 0) held = inp[i];
        outp[i] = held;
        phase++;
      }
    };
    node.connect(this._fxOut(out));
    this._scriptNodes.push(node);
    return node;
  },
  // Create a flanger (short modulated delay with feedback)
  flanger: function(delay, depth, rate, out) {
    const ac = this._init();
    if (!ac) return null;
    const input = ac.createGain();
    const dry = ac.createGain();
    const wet = ac.createGain();
    const dly = ac.createDelay(0.05);
    const fb = ac.createGain();
    dly.delayTime.value = delay === undefined ? 0.005 : delay;
    fb.gain.value = 0.45;
    const lfo = ac.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = rate || 0.35;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = depth === undefined ? 0.0025 : depth;
    lfo.connect(lfoGain);
    lfoGain.connect(dly.delayTime);
    lfo.start();
    this._track(lfo);
    wet.gain.value = 0.55;
    input.connect(dry);
    dry.connect(this._fxOut(out));
    input.connect(dly);
    dly.connect(fb);
    fb.connect(dly);
    dly.connect(wet);
    wet.connect(this._fxOut(out));
    return input;
  },
  // Create a multi-stage phaser (allpass chain swept by an LFO)
  phaser: function(stages, rate, out) {
    const ac = this._init();
    if (!ac) return null;
    const input = ac.createGain();
    const dry = ac.createGain();
    const wet = ac.createGain();
    wet.gain.value = 0.55;
    const n = Math.max(1, Math.min(8, stages || 4));
    const lfo = ac.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = rate || 0.5;
    let prev = input;
    const dest = this._fxOut(out);
    input.connect(dry);
    dry.connect(dest);
    for (let i = 0; i < n; i++) {
      const ap = ac.createBiquadFilter();
      ap.type = 'allpass';
      ap.frequency.value = 350 + i * 260;
      ap.Q.value = 1;
      const lg = ac.createGain();
      lg.gain.value = 220 * (i * 0.5 + 1);
      lfo.connect(lg);
      lg.connect(ap.frequency);
      prev.connect(ap);
      prev = ap;
    }
    prev.connect(wet);
    wet.connect(dest);
    lfo.start();
    this._track(lfo);
    return input;
  },
  // Create a ring modulator (amplitude modulation at audio rate, metallic timbres)
  ringMod: function(freq, out) {
    const ac = this._init();
    if (!ac) return null;
    const g = ac.createGain();
    g.gain.value = 0;
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq || 35;
    const og = ac.createGain();
    og.gain.value = 1;
    osc.connect(og);
    og.connect(g.gain);
    osc.start();
    this._track(osc);
    g.connect(this._fxOut(out));
    return g;
  },
  // Create a simple 3-band EQ shelf chain (low, mid, high gains in dB)
  eq3: function(low, mid, high, out) {
    const ac = this._init();
    if (!ac) return null;
    const lows = ac.createBiquadFilter();
    lows.type = 'lowshelf';
    lows.frequency.value = 320;
    lows.gain.value = low === undefined ? 0 : low;
    const mids = ac.createBiquadFilter();
    mids.type = 'peaking';
    mids.frequency.value = 1000;
    mids.Q.value = 1;
    mids.gain.value = mid === undefined ? 0 : mid;
    const highs = ac.createBiquadFilter();
    highs.type = 'highshelf';
    highs.frequency.value = 3200;
    highs.gain.value = high === undefined ? 0 : high;
    lows.connect(mids);
    mids.connect(highs);
    highs.connect(this._fxOut(out));
    return lows;
  },
  // Create a resonant wah-wah bandpass (parkable with a position or wha)
  wah: function(freq, out) {
    const ac = this._init();
    if (!ac) return null;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq || 800;
    f.Q.value = 6;
    f.connect(this._fxOut(out));
    return f;
  },
  // BUFFER UTILITIES
  // Return a new AudioBuffer with all channels reversed
  reverseBuffer: function(buffer) {
    const ac = this._init();
    if (!ac || !buffer) return null;
    const rev = ac.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const src = buffer.getChannelData(ch);
      const dst = rev.getChannelData(ch);
      for (let i = 0; i < buffer.length; i++) dst[i] = src[buffer.length - 1 - i];
    }
    return rev;
  },
  // Return a new AudioBuffer containing a seconds-based region of another buffer
  sliceBuffer: function(buffer, from, to) {
    const ac = this._init();
    if (!ac || !buffer) return null;
    const rate = buffer.sampleRate;
    const a = Math.max(0, Math.floor((from || 0) * rate));
    const b = Math.min(buffer.length, Math.floor((to === undefined ? buffer.duration : to) * rate));
    if (b <= a) return null;
    const out = ac.createBuffer(buffer.numberOfChannels, b - a, rate);
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      out.getChannelData(ch).set(buffer.getChannelData(ch).subarray(a, b));
    }
    return out;
  },
  // Play a buffer backwards
  playReverse: function(buffer, opts) {
    const rev = this.reverseBuffer(buffer);
    if (!rev) return null;
    return this.play(rev, opts);
  },
  // Play a buffer pitch-shifted by semitones (resampled playback rate)
  pitch: function(buffer, semis, opts) {
    const o = Object.assign({}, opts || {}, { rate: Math.pow(2, (semis || 0) / 12) });
    return this.play(buffer, o);
  },
  // Loop only a region of a buffer between start and end seconds
  loopRegion: function(buffer, start, end, opts) {
    const src = this.play(buffer, Object.assign({}, opts || {}, { loop: true }));
    if (src) {
      src.loopStart = start || 0;
      src.loopEnd = end || buffer.duration;
    }
    return src;
  },
  // Play a buffer chopped into N equal slices laid out back to back
  chop: function(buffer, slices, opts) {
    const o = opts || {};
    const n = Math.max(1, slices || 8);
    const step = buffer.duration / n;
    const nodes = [];
    for (let i = 0; i < n; i++) {
      nodes.push(this.play(buffer, Object.assign({}, o, { offset: i * step, dur: step, when: (o.when || 0) + i * step * (o.rate || 1) })));
    }
    return nodes;
  },
  // OUTPUT RECORDER
  // Start recording the master output bus into memory (WebM/Opus by default)
  recStart: function(mime) {
    const ac = this._init();
    if (!ac) return null;
    if (this._recorder) {
      console.error('[SOUND Error]: SOUND.recStart() — recording is already in progress.');
      return this._recorder;
    }
    if (typeof MediaRecorder === 'undefined') {
      console.error('[SOUND Error]: MediaRecorder is not supported in this browser.');
      return null;
    }
    this._recDest = ac.createMediaStreamDestination();
    this._master.connect(this._recDest);
    try {
      this._recorder = new MediaRecorder(this._recDest.stream, { mimeType: mime || 'audio/webm' });
    } catch (e) {
      this._recorder = new MediaRecorder(this._recDest.stream);
    }
    this._recChunks = [];
    const self = this;
    this._recorder.ondataavailable = function(e) {
      if (e.data && e.data.size) self._recChunks.push(e.data);
    };
    this._recorder.start(250);
    return this._recorder;
  },
  // Stop recording and resolve with the finished audio Blob (returns a Promise)
  recStop: function() {
    const self = this;
    return new Promise(function(resolve) {
      const mr = self._recorder;
      if (!mr) {
        resolve(self._recBlob || null);
        return;
      }
      mr.onstop = function() {
        self._recBlob = new Blob(self._recChunks, { type: mr.mimeType || 'audio/webm' });
        self._recChunks = [];
        self._recorder = null;
        if (self._recDest) {
          try { self._master.disconnect(self._recDest); } catch (e2) {}
          self._recDest = null;
        }
        resolve(self._recBlob);
      };
      mr.stop();
    });
  },
  // Return the last finished recording Blob (or null)
  recBlob: function() {
    return this._recBlob || null;
  },
  // Download the last finished recording as an audio file
  recDownload: function(filename) {
    if (!this._recBlob) {
      console.error('[SOUND Error]: SOUND.recDownload() — no recording found. Call recStart() then recStop() first.');
      return this;
    }
    const url = URL.createObjectURL(this._recBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'sound-recording.webm';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function() { URL.revokeObjectURL(url); }, 4000);
    return this;
  },
  // V2 MUSIC THEORY AND SEQUENCING
  // Transpose a note name by semitones and return the nearest sharp-based note name
  transposeNote: function(note, semis) {
    return this.freqName(this.noteFreq(note) * Math.pow(2, (semis || 0) / 12));
  },
  // Return the frequency interval above a root note name or a frequency in Hz
  intervalFreq: function(root, semitones) {
    const base = typeof root === 'number' ? root : this.noteFreq(root);
    return base * Math.pow(2, (semitones || 0) / 12);
  },
  // Return one scale degree as a frequency; degrees may cross octave boundaries
  scaleNote: function(root, type, degree, oct) {
    const iv = this._scales[type] || this._scales.major;
    const d = Math.round(degree || 0);
    const n = iv.length;
    const index = ((d % n) + n) % n;
    const octave = Math.floor(d / n);
    const base = this.noteFreq(root, oct === undefined ? 4 : oct);
    return base * Math.pow(2, (iv[index] + octave * 12) / 12);
  },
  // Return the note names of a chord voicing
  chordNotes: function(root, type, oct) {
    const self = this;
    return this.chordFreqs(root, type, oct).map(function(f) { return self.freqName(f); });
  },
  // Return a chord with the lowest notes moved up by octaves (inversion modulo chord size)
  invertChord: function(freqs, inversion) {
    const out = (freqs || []).slice();
    if (!out.length) return out;
    const n = ((Math.round(inversion || 0) % out.length) + out.length) % out.length;
    for (let i = 0; i < n; i++) out.push(out.shift() * 2);
    return out;
  },
  // Return a close, drop2, drop3 or open chord voicing as sorted frequencies
  voiceChord: function(root, type, oct, voicing) {
    const out = this.chordFreqs(root, type, oct);
    const v = voicing || 'close';
    if ((v === 'drop2' || v === 'drop3') && out.length > 1) {
      const index = Math.max(0, out.length - (v === 'drop2' ? 2 : 3));
      out[index] /= 2;
    } else if (v === 'open') {
      for (let i = 1; i < out.length; i += 2) out[i] *= 2;
    }
    return out.sort(function(a, b) { return a - b; });
  },
  // Return an arpeggio sequence in up, down, updown or downup order
  arpPattern: function(freqs, pattern) {
    const src = (freqs || []).slice();
    const p = pattern || 'up';
    if (p === 'down') return src.reverse();
    if (p === 'updown') return src.concat(src.slice(1, -1).reverse());
    if (p === 'downup') return src.slice().reverse().concat(src.slice(1, -1));
    return src;
  },
  // Apply deterministic signed jitter to a numeric time, velocity or other value
  humanize: function(value, amount, seed) {
    const s = (Math.imul((seed === undefined ? 1 : seed) >>> 0, 1664525) + 1013904223) >>> 0;
    const r = s / 4294967296;
    return (value || 0) + (r * 2 - 1) * (amount || 0);
  },
  // Return a beat time in seconds with an optional swing offset on odd beats
  swingTime: function(bpm, beat, swing) {
    const step = 60 / (bpm || 120);
    const amount = Math.max(0, Math.min(1, swing || 0));
    return (beat || 0) * step + (Math.round(beat || 0) % 2 ? amount * step * 0.5 : 0);
  },
  // Quantize a time in seconds to a rhythmic division (1 = quarter notes, 2 = eighths)
  quantizeTime: function(time, bpm, division) {
    const step = 60 / (bpm || 120) / Math.max(0.0001, division || 1);
    return Math.round((time || 0) / step) * step;
  },
  // Return a rotated Euclidean rhythm as an array of booleans
  euclidSteps: function(steps, pulses, rotation) {
    const n = Math.max(0, Math.floor(steps || 0));
    const p = Math.max(0, Math.min(n, Math.floor(pulses || 0)));
    const out = [];
    for (let i = 0; i < n; i++) out.push(Math.floor((i + 1) * p / n) > Math.floor(i * p / n));
    if (!n) return out;
    const r = ((Math.round(rotation || 0) % n) + n) % n;
    return out.slice(r).concat(out.slice(0, r));
  },
  // Return a deterministic probability gate pattern as an array of booleans
  probabilityGate: function(steps, probability, seed) {
    const n = Math.max(0, Math.floor(steps || 0));
    const p = Math.max(0, Math.min(1, probability === undefined ? 0.5 : probability));
    let s = (seed === undefined ? 1 : seed) >>> 0;
    const out = [];
    for (let i = 0; i < n; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      out.push(s / 4294967296 < p);
    }
    return out;
  },
  // V2 MIXING AND BUSES
  // Internal lookup for a named mixer bus
  _bus: function(name) {
    return (this._buses || {})[name] || null;
  },
  // Internal gain updater implementing bus mute and solo state
  _syncBuses: function() {
    if (!this._ac) return;
    const buses = this._buses || {};
    const names = Object.keys(buses);
    const anySolo = names.some(function(k) { return buses[k].solo; });
    const t = this._ac.currentTime;
    names.forEach(function(k) {
      const b = buses[k];
      const audible = !b.muted && (!anySolo || b.solo);
      b.node.gain.setTargetAtTime(audible ? b.volume : 0, t, 0.01);
    });
  },
  // Create or replace a named mixer bus and return its input gain node
  createBus: function(name, volume, out) {
    const ac = this._init();
    if (!ac) return null;
    const key = String(name || ('bus' + (++this._busId)));
    if (this._buses[key]) this.removeBus(key);
    const node = ac.createGain();
    const v = volume === undefined ? 1 : Math.max(0, Math.min(2, volume));
    node.gain.value = v;
    node.connect(out || this._master);
    this._buses[key] = { node: node, volume: v, muted: false, solo: false, analyser: null };
    this._syncBuses();
    return node;
  },
  // Return an existing named bus or create it with the supplied volume
  bus: function(name, volume, out) {
    const existing = this._bus(name);
    return existing ? existing.node : this.createBus(name, volume, out);
  },
  // Remove a named bus, disconnect it and return whether it existed
  removeBus: function(name) {
    const b = this._bus(name);
    if (!b) return false;
    try { b.node.disconnect(); } catch (e) {}
    if (b.analyser) { try { b.analyser.disconnect(); } catch (e2) {} }
    delete this._buses[name];
    this._syncBuses();
    return true;
  },
  // Set a named bus volume from 0 to 2 and return its input node
  setBusVolume: function(name, volume, when) {
    const b = this._bus(name);
    if (!b || !this._ac) return null;
    b.volume = Math.max(0, Math.min(2, volume === undefined ? 1 : volume));
    if (when !== undefined) {
      const t = this._ac.currentTime + Math.max(0, when);
      b.node.gain.setTargetAtTime(b.volume, t, 0.01);
    } else this._syncBuses();
    return b.node;
  },
  // Mute or unmute a named bus without changing its stored volume
  muteBus: function(name, muted) {
    const b = this._bus(name);
    if (!b) return null;
    b.muted = muted === undefined ? true : !!muted;
    this._syncBuses();
    return b.node;
  },
  // Solo or unsolo a named bus; soloing one bus silences all non-solo buses
  soloBus: function(name, solo) {
    const b = this._bus(name);
    if (!b) return null;
    b.solo = solo === undefined ? true : !!solo;
    this._syncBuses();
    return b.node;
  },
  // Attach or reuse an AnalyserNode on a named bus for metering
  busMeter: function(name, fftSize) {
    const b = this._bus(name);
    const ac = this._init();
    if (!b || !ac) return null;
    if (!b.analyser) {
      b.analyser = ac.createAnalyser();
      b.analyser.smoothingTimeConstant = 0.5;
      b.node.connect(b.analyser);
    }
    b.analyser.fftSize = fftSize || b.analyser.fftSize || 1024;
    return b.analyser;
  },
  // Return the current RMS level of a named bus from 0 upward
  busLevel: function(name) {
    const a = this.busMeter(name);
    if (!a) return 0;
    const data = new Float32Array(a.fftSize);
    a.getFloatTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
    return Math.sqrt(sum / data.length);
  },
  // Crossfade between two named buses over a duration in seconds
  crossfade: function(busA, busB, duration, when) {
    const a = this._bus(busA), b = this._bus(busB);
    const ac = this._init();
    if (!a || !b || !ac) return this;
    const t = ac.currentTime + (when || 0);
    const d = Math.max(0.001, duration === undefined ? 1 : duration);
    [[a, 0], [b, b.volume]].forEach(function(pair) {
      const entry = pair[0], target = pair[1];
      entry.node.gain.cancelScheduledValues(t);
      entry.node.gain.setValueAtTime(entry.node.gain.value, t);
      entry.node.gain.linearRampToValueAtTime(target, t + d);
    });
    return this;
  },
  // Duck a named bus and automatically restore it after a hold time
  duckBus: function(name, amount, hold, attack, release, when) {
    const b = this._bus(name);
    const ac = this._init();
    if (!b || !ac) return this;
    const t = ac.currentTime + (when || 0);
    const a = Math.max(0.001, attack === undefined ? 0.02 : attack);
    const h = Math.max(0, hold === undefined ? 0.15 : hold);
    const r = Math.max(0.001, release === undefined ? 0.2 : release);
    const depth = Math.max(0, Math.min(1, amount === undefined ? 0.7 : amount));
    const g = b.node.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(b.volume * (1 - depth), t + a);
    g.setValueAtTime(b.volume * (1 - depth), t + a + h);
    g.linearRampToValueAtTime(b.volume, t + a + h + r);
    return this;
  },
  // Create a brickwall-style dynamics compressor for limiting; chains into out
  limit: function(threshold, ratio, out) {
    const ac = this._init();
    if (!ac) return null;
    const node = ac.createDynamicsCompressor();
    node.threshold.value = threshold === undefined ? -3 : threshold;
    node.knee.value = 0;
    node.ratio.value = ratio === undefined ? 20 : ratio;
    node.attack.value = 0.003;
    node.release.value = 0.15;
    node.connect(this._fxOut(out));
    return node;
  },
  // Insert a three-band EQ between the master gain and the master compressor
  masterEQ: function(low, mid, high) {
    const ac = this._init();
    if (!ac) return null;
    if (this._masterEQ) {
      try { this._master.disconnect(this._masterEQ); } catch (e) {}
      try { this._masterEQ.disconnect(); } catch (e2) {}
    }
    const eq = this.eq3(low, mid, high, this._comp);
    try { this._master.disconnect(this._comp); } catch (e3) {}
    this._master.connect(eq);
    this._masterEQ = eq;
    return eq;
  },
  // V2 SPATIAL AUDIO
  // Create a positioned PannerNode with distance and output options
  spatialPanner: function(x, y, z, opts) {
    const ac = this._init();
    if (!ac) return null;
    const o = opts || {};
    const p = ac.createPanner();
    p.panningModel = o.panningModel || 'HRTF';
    p.distanceModel = o.distanceModel || 'inverse';
    p.refDistance = o.refDistance === undefined ? 1 : o.refDistance;
    p.maxDistance = o.maxDistance === undefined ? 10000 : o.maxDistance;
    p.rolloffFactor = o.rolloffFactor === undefined ? 1 : o.rolloffFactor;
    const px = x || 0, py = y || 0, pz = z || 0;
    if (p.positionX) {
      p.positionX.value = px; p.positionY.value = py; p.positionZ.value = pz;
    } else p.setPosition(px, py, pz);
    p.connect(o.out || o.fx || this._master);
    return p;
  },
  // Set the Web Audio listener position in three-dimensional coordinates
  setListenerPosition: function(x, y, z) {
    const ac = this._init();
    if (!ac) return this;
    const l = ac.listener, px = x || 0, py = y || 0, pz = z || 0;
    if (l.positionX) {
      l.positionX.value = px; l.positionY.value = py; l.positionZ.value = pz;
    } else if (l.setPosition) l.setPosition(px, py, pz);
    return this;
  },
  // Set the listener forward and up vectors for spatial orientation
  setListenerOrientation: function(fx, fy, fz, ux, uy, uz) {
    const ac = this._init();
    if (!ac) return this;
    const l = ac.listener;
    const f = [fx === undefined ? 0 : fx, fy === undefined ? 0 : fy, fz === undefined ? -1 : fz];
    const u = [ux === undefined ? 0 : ux, uy === undefined ? 1 : uy, uz === undefined ? 0 : uz];
    if (l.forwardX) {
      l.forwardX.value = f[0]; l.forwardY.value = f[1]; l.forwardZ.value = f[2];
      l.upX.value = u[0]; l.upY.value = u[1]; l.upZ.value = u[2];
    } else if (l.setOrientation) l.setOrientation(f[0], f[1], f[2], u[0], u[1], u[2]);
    return this;
  },
  // Play an AudioBuffer through a positioned panner and return the source node
  playAt: function(buffer, x, y, z, opts) {
    const o = opts || {};
    const p = this.spatialPanner(x, y, z, o);
    if (!p) return null;
    const src = this.play(buffer, Object.assign({}, o, { fx: p }));
    if (src) src.spatialPanner = p;
    return src;
  },
  // Play a synthesized tone through a positioned panner and return the oscillator
  toneAt: function(freq, dur, x, y, z, opts) {
    const o = opts || {};
    const p = this.spatialPanner(x, y, z, o);
    if (!p) return null;
    const osc = this.tone(Object.assign({}, o, { freq: freq, dur: dur, fx: p }));
    if (osc) osc.spatialPanner = p;
    return osc;
  },
  // Play filtered noise through a positioned panner and return the source node
  noiseAt: function(dur, vol, color, x, y, z, opts) {
    const o = opts || {};
    const p = this.spatialPanner(x, y, z, o);
    if (!p) return null;
    const src = this.noise(dur, vol, color, Object.assign({}, o, { fx: p }));
    if (src) src.spatialPanner = p;
    return src;
  },
  // Move a PannerNode (or a source returned by playAt/toneAt/noiseAt) smoothly
  movePanner: function(node, x, y, z, when, duration) {
    const ac = this._init();
    const p = node && (node.spatialPanner || node);
    if (!ac || !p) return node || null;
    if (!p.positionX) {
      if (p.setPosition) p.setPosition(x || 0, y || 0, z || 0);
      return node;
    }
    const t = ac.currentTime + (when || 0);
    const d = Math.max(0.001, duration === undefined ? 0.05 : duration);
    [['positionX', x || 0], ['positionY', y || 0], ['positionZ', z || 0]].forEach(function(pair) {
      const param = p[pair[0]];
      param.cancelScheduledValues(t);
      param.setValueAtTime(param.value, t);
      param.linearRampToValueAtTime(pair[1], t + d);
    });
    return node;
  },
  // Calculate inverse-distance attenuation for a spatial source
  spatialGain: function(distance, refDistance, maxDistance, rolloff) {
    const ref = Math.max(0.0001, refDistance === undefined ? 1 : refDistance);
    const roll = Math.max(0, rolloff === undefined ? 1 : rolloff);
    let d = Math.max(0, distance || 0);
    if (maxDistance !== undefined) d = Math.min(d, Math.max(ref, maxDistance));
    return d <= ref ? 1 : ref / (ref + roll * (d - ref));
  },
  // Convert relative horizontal position to a stereo pan value from -1 to 1
  panForPosition: function(x, listenerX, range) {
    const r = range === undefined ? 1 : range;
    if (!r) return 0;
    return Math.max(-1, Math.min(1, ((x || 0) - (listenerX || 0)) / r));
  },
  // Convert an angle and distance to rectangular spatial coordinates
  spatialCoords: function(angle, distance, height) {
    const d = distance || 0;
    return { x: Math.sin(angle || 0) * d, y: height || 0, z: -Math.cos(angle || 0) * d };
  },
  // V2 DYNAMICS AND MODULATION
  // Create a configurable DynamicsCompressor node; chains into out
  compressor: function(threshold, knee, ratio, attack, release, out) {
    const ac = this._init();
    if (!ac) return null;
    const node = ac.createDynamicsCompressor();
    node.threshold.value = threshold === undefined ? -24 : threshold;
    node.knee.value = knee === undefined ? 20 : knee;
    node.ratio.value = ratio === undefined ? 4 : ratio;
    node.attack.value = attack === undefined ? 0.005 : attack;
    node.release.value = release === undefined ? 0.2 : release;
    node.connect(this._fxOut(out));
    return node;
  },
  // Create independent left and right gain controls for a stereo signal
  stereoBalance: function(left, right, out) {
    const ac = this._init();
    if (!ac) return null;
    const input = ac.createGain();
    const split = ac.createChannelSplitter(2);
    const merge = ac.createChannelMerger(2);
    const lg = ac.createGain(), rg = ac.createGain();
    lg.gain.value = Math.max(0, Math.min(2, left === undefined ? 1 : left));
    rg.gain.value = Math.max(0, Math.min(2, right === undefined ? 1 : right));
    input.connect(split);
    split.connect(lg, 0); split.connect(rg, 1);
    lg.connect(merge, 0, 0); rg.connect(merge, 0, 1);
    merge.connect(this._fxOut(out));
    return input;
  },
  // Split a signal into dry and wet gains around an already routed effect input
  mixDryWet: function(wet, mix, out) {
    const ac = this._init();
    if (!ac || !wet) return null;
    const input = ac.createGain(), dry = ac.createGain(), wetGain = ac.createGain();
    const amount = Math.max(0, Math.min(1, mix === undefined ? 0.5 : mix));
    dry.gain.value = 1 - amount;
    wetGain.gain.value = amount;
    input.connect(dry); dry.connect(this._fxOut(out));
    input.connect(wetGain); wetGain.connect(wet);
    return input;
  },
  // Create a delay with a lowpass filter inside its feedback path
  feedbackDelay: function(time, feedback, mix, tone, out) {
    const ac = this._init();
    if (!ac) return null;
    const input = ac.createGain(), dry = ac.createGain(), wet = ac.createGain();
    const delay = ac.createDelay(4), fb = ac.createGain(), filter = ac.createBiquadFilter();
    delay.delayTime.value = Math.max(0, Math.min(4, time === undefined ? 0.25 : time));
    fb.gain.value = Math.max(0, Math.min(0.95, feedback === undefined ? 0.35 : feedback));
    wet.gain.value = Math.max(0, Math.min(1, mix === undefined ? 0.35 : mix));
    dry.gain.value = 1 - wet.gain.value;
    filter.type = 'lowpass'; filter.frequency.value = tone || 4000;
    input.connect(dry); dry.connect(this._fxOut(out));
    input.connect(delay); delay.connect(wet); wet.connect(this._fxOut(out));
    delay.connect(filter); filter.connect(fb); fb.connect(delay);
    return input;
  },
  // Create a stereo ping-pong delay with cross-channel feedback
  pingPongDelay: function(time, feedback, mix, out) {
    const ac = this._init();
    if (!ac) return null;
    const input = ac.createGain(), dry = ac.createGain();
    const left = ac.createDelay(4), right = ac.createDelay(4);
    const fbL = ac.createGain(), fbR = ac.createGain();
    const wetL = ac.createGain(), wetR = ac.createGain();
    const merge = ac.createChannelMerger(2);
    const d = Math.max(0, Math.min(2, time === undefined ? 0.25 : time));
    const fb = Math.max(0, Math.min(0.95, feedback === undefined ? 0.35 : feedback));
    const wet = Math.max(0, Math.min(1, mix === undefined ? 0.35 : mix));
    left.delayTime.value = d; right.delayTime.value = d;
    fbL.gain.value = fb; fbR.gain.value = fb;
    wetL.gain.value = wet; wetR.gain.value = wet; dry.gain.value = 1 - wet;
    input.connect(dry); dry.connect(this._fxOut(out));
    input.connect(left);
    left.connect(wetL); wetL.connect(merge, 0, 0);
    right.connect(wetR); wetR.connect(merge, 0, 1);
    left.connect(fbL); fbL.connect(right);
    right.connect(fbR); fbR.connect(left);
    merge.connect(this._fxOut(out));
    return input;
  },
  // Create an LFO-modulated stereo auto-panner
  autoPan: function(rate, depth, out) {
    const ac = this._init();
    if (!ac) return null;
    if (!ac.createStereoPanner) return this.tremolo(rate, depth, out);
    const input = ac.createGain(), panner = ac.createStereoPanner();
    const lfo = ac.createOscillator(), amount = ac.createGain();
    lfo.frequency.value = rate === undefined ? 1 : rate;
    amount.gain.value = Math.max(0, Math.min(1, depth === undefined ? 0.8 : depth));
    lfo.connect(amount); amount.connect(panner.pan);
    input.connect(panner); panner.connect(this._fxOut(out));
    lfo.start(); this._track(lfo);
    return input;
  },
  // Create a delay-line vibrato with an LFO-modulated delay time
  vibrato: function(rate, depth, delay, out) {
    const ac = this._init();
    if (!ac) return null;
    const input = ac.createGain(), line = ac.createDelay(0.1);
    const lfo = ac.createOscillator(), amount = ac.createGain();
    line.delayTime.value = delay === undefined ? 0.005 : Math.max(0, Math.min(0.1, delay));
    lfo.frequency.value = rate === undefined ? 5 : rate;
    amount.gain.value = depth === undefined ? 0.002 : Math.max(0, Math.min(0.05, depth));
    lfo.connect(amount); amount.connect(line.delayTime);
    input.connect(line); line.connect(this._fxOut(out));
    lfo.start(); this._track(lfo);
    return input;
  },
  // Create low and high shelf filters for broad spectral tilt shaping
  spectralTilt: function(lowFreq, lowGain, highFreq, highGain, out) {
    const ac = this._init();
    if (!ac) return null;
    const low = ac.createBiquadFilter(), high = ac.createBiquadFilter();
    low.type = 'lowshelf'; low.frequency.value = lowFreq || 250; low.gain.value = lowGain || 0;
    high.type = 'highshelf'; high.frequency.value = highFreq || 4000; high.gain.value = highGain || 0;
    low.connect(high); high.connect(this._fxOut(out));
    return low;
  },
  // V2 BUFFER ANALYSIS AND PROCESSING
  // Return an AudioBuffer duration in seconds, or zero for a missing buffer
  bufferDuration: function(buffer) {
    return buffer ? buffer.duration : 0;
  },
  // Return the absolute peak sample value across every channel of a buffer
  bufferPeak: function(buffer) {
    if (!buffer) return 0;
    let peak = 0;
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
    }
    return peak;
  },
  // Return the root-mean-square sample value across every channel of a buffer
  bufferRms: function(buffer) {
    if (!buffer || !buffer.length) return 0;
    let sum = 0, count = 0;
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < data.length; i++) { sum += data[i] * data[i]; count++; }
    }
    return count ? Math.sqrt(sum / count) : 0;
  },
  // Return a copy of a buffer scaled so its absolute peak reaches target
  normalizeBuffer: function(buffer, target) {
    const ac = this._init();
    if (!ac || !buffer || !buffer.length) return null;
    const peak = this.bufferPeak(buffer);
    const gain = peak > 0 ? Math.max(0, target === undefined ? 0.95 : target) / peak : 1;
    const out = ac.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const src = buffer.getChannelData(ch), dst = out.getChannelData(ch);
      for (let i = 0; i < src.length; i++) dst[i] = src[i] * gain;
    }
    return out;
  },
  // Return a copy of a buffer with linear fade-in and fade-out regions in seconds
  fadeBuffer: function(buffer, fadeIn, fadeOut) {
    const ac = this._init();
    if (!ac || !buffer || !buffer.length) return null;
    const out = ac.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
    const fi = Math.max(0, Math.floor((fadeIn || 0) * buffer.sampleRate));
    const fo = Math.max(0, Math.floor((fadeOut || 0) * buffer.sampleRate));
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const src = buffer.getChannelData(ch), dst = out.getChannelData(ch);
      for (let i = 0; i < src.length; i++) {
        let g = 1;
        if (fi && i < fi) g = Math.min(g, i / fi);
        if (fo && i >= src.length - fo) g = Math.min(g, (src.length - 1 - i) / fo);
        dst[i] = src[i] * Math.max(0, g);
      }
    }
    return out;
  },
  // Mix equally timed buffers into one buffer with optional per-buffer gains
  mixBuffers: function(buffers, gains) {
    const ac = this._init();
    const list = (buffers || []).filter(Boolean);
    if (!ac || !list.length) return null;
    let length = 0, channels = 1;
    list.forEach(function(b) { length = Math.max(length, b.length); channels = Math.max(channels, b.numberOfChannels); });
    if (!length) return null;
    const out = ac.createBuffer(channels, length, list[0].sampleRate);
    list.forEach(function(b, i) {
      const gain = gains && gains[i] !== undefined ? gains[i] : 1;
      for (let ch = 0; ch < channels; ch++) {
        const src = b.getChannelData(Math.min(ch, b.numberOfChannels - 1));
        const dst = out.getChannelData(ch);
        for (let j = 0; j < src.length; j++) dst[j] += src[j] * gain;
      }
    });
    return out;
  },
  // Concatenate buffers end to end into one buffer (inputs should share a sample rate)
  concatBuffers: function(buffers) {
    const ac = this._init();
    const list = (buffers || []).filter(Boolean);
    if (!ac || !list.length) return null;
    let length = 0, channels = 1;
    list.forEach(function(b) { length += b.length; channels = Math.max(channels, b.numberOfChannels); });
    if (!length) return null;
    const out = ac.createBuffer(channels, length, list[0].sampleRate);
    let offset = 0;
    list.forEach(function(b) {
      for (let ch = 0; ch < channels; ch++) {
        const src = b.getChannelData(Math.min(ch, b.numberOfChannels - 1));
        out.getChannelData(ch).set(src, offset);
      }
      offset += b.length;
    });
    return out;
  },
  // Return a linearly resampled copy of a buffer at a new sample rate
  resampleBuffer: function(buffer, rate) {
    const ac = this._init();
    if (!ac || !buffer || !buffer.length) return null;
    const targetRate = Math.max(8000, Math.min(96000, rate || buffer.sampleRate));
    const length = Math.max(1, Math.round(buffer.duration * targetRate));
    const out = ac.createBuffer(buffer.numberOfChannels, length, targetRate);
    const ratio = buffer.sampleRate / targetRate;
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const src = buffer.getChannelData(ch), dst = out.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const pos = Math.min(src.length - 1, i * ratio);
        const a = Math.min(src.length - 1, Math.floor(pos));
        const b = Math.min(src.length - 1, a + 1);
        const f = pos - a;
        dst[i] = src[a] * (1 - f) + src[b] * f;
      }
    }
    return out;
  },
  // DIAGNOSTICS AND UTILITIES
  // Return a diagnostic snapshot of the audio engine
  info: function() {
    return {
      state: this.state(),
      sampleRate: this._ac ? this._ac.sampleRate : 0,
      voices: this._voices.length,
      volume: this._vol,
      muted: this._muted,
      cachedBuffers: Object.keys(this._buffers).length
    };
  },
  // Return the AudioContext sample rate in Hz
  sampleRate: function() {
    return this._init() ? this._ac.sampleRate : 0;
  },
  // Transpose a frequency (or array of frequencies) by semitones
  shift: function(notes, semis) {
    const m = Math.pow(2, (semis || 0) / 12);
    const one = function(x) { return typeof x === 'number' ? x * m : x; };
    return Array.isArray(notes) ? notes.map(one) : one(notes);
  },
  // Schedule a chord progression from entries [root, type, beats] at a tempo in BPM
  progression: function(chords, bpm, opts) {
    const o = opts || {};
    const beat = 60 / (bpm || 90);
    const self = this;
    let t = o.when || 0.06;
    const nodes = [];
    (chords || []).forEach(function(c) {
      const root = c[0];
      const type = c[1] || 'major';
      const beats = c[2] || 1;
      const ns = self.chord(root, type, o.oct === undefined ? 3 : o.oct, beat * beats * 0.92, Object.assign({}, o, { when: t }));
      if (ns) nodes.push.apply(nodes, ns);
      t += beat * beats;
    });
    return nodes;
  },
  // Return the number of currently live sound voices
  voiceCount: function() {
    return this._voices.length;
  },
  // Return true while any voice is playing or scheduled
  isPlaying: function() {
    return this._voices.length > 0;
  }
};
// Make SOUND available globally in browser environments
if (typeof window !== 'undefined') window.SOUND = SOUND;
// Export for CommonJS module environments
if (typeof module !== 'undefined') module.exports = SOUND;
