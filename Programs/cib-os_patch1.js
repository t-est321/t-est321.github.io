(function(root) {
  'use strict';
  // CIB-OS PATCH-1 companion module. The host HTML owns the baseline UI;
  // PATCH-only controls, selectors, themes, meshes and resources mount after install.
  // Persistent application data is confined to one cookie and three
  // localStorage records. Retired names below are migration inputs only.
  var COOKIE_DATA_NAME = 'CIB-OS_cookie_data';
  var STATS_STORAGE_KEY = 'CIB-OS_stats';
  var USER_WORKSPACE_STORAGE_KEY = 'CIB-OS_ls_user_workspace';
  var STATE_KEY = 'CIB-OS_ls_data';
  var CURRENT_SYSTEM_VERSION = '9.0.0 BASE';
  var TARGET_VERSION = '10.1.1 BETA-1';
  var PATCH_HARDWARE_PROFILE = {
    cpu:{ model:'CIB Lynx R4-2400', virtualCores:1, referenceGHz:2.40, tier:'ENTRY' },
    gpu:{ model:'CIB PixelForge G704', rasterLanes:704, virtualPeakTFLOPS:0.78, tier:'ENTRY' },
    rom:{ model:'CIB NOR-52M', capacityMB:52, type:'NOR flash' },
    display:{ model:'CIB CRT-17/60', diagonalInches:17, width:1024, height:768, refreshHz:60 },
    ram:{ model:'CIB DDR3-8M/1333', capacityMB:8, transferRateMTs:1333 }
  };
  var LEGACY_KEYS = {
    state:['CIB-OS_data-ls','CBS-OS_data-ls'],
    install:['CIB-OS_patch2_installed','CIB-OS_patch1_installed'],
    downloaded:['CIB-OS_patch2_downloaded','CIB-OS_patch1_downloaded'],
    systemVersion:['CIB-OS_system_version'],
    patchVersion:['CIB-OS_patch_addon_version'],
    pendingUpdate:['CIB-OS_pending_update_boot'],
    pendingReboot:['CIB-OS_pending_reboot_boot'],
    bsod2:['CIB-OS_bsod2'],
    recovery:['CIB-OS_recovery'],
    changelog:['CIB-OS_CHANGE_LOG_ENTRIES']
  };
  root.CIB_OS_SYSTEM_VERSION = CURRENT_SYSTEM_VERSION;
  root.CIB_OS_PATCH1_TARGET_VERSION = TARGET_VERSION;
  root.CIB_OS_PATCH1_VERSION = TARGET_VERSION;
  root.CIB_OS_PATCH_ADDON_VERSION = null;
  root.CIB_OS_PATCH_INSTALL_CPU_LOAD = 0;
  root.CIB_OS_PATCH_INSTALL_ACTIVE = false;
  var PATCH_CHECKBOX_GROUPS = [
    { key:'world-render', mount:'patch-checkbox-world-render-mount', title:'WORLD + RENDER', controls:[
      { id:'chkDoubleSided', label:'DOUBLE_SIDED_FACES' },
      { id:'chkEdgeGlow', label:'EDGE_GLOW' },
      { id:'chkHorizonLine', label:'HORIZON_LINE' },
      { id:'chkColorDistortion', label:'80S_COLOR_DISTORTION' },
      { id:'fog-toggle', label:'DEPTH_FOG (BETA)' }
    ] },
    { key:'fx-post', mount:'patch-checkbox-fx-post-mount', title:'FX + POST-PROCESSING', controls:[
      { id:'chkHalftoneFx', label:'HALFTONE_FX' },
      { id:'chkRetroDither', label:'RETRO_DITHER' },
      { id:'chkMotionBlur', label:'MOTION_BLUR' },
      { id:'vsync-toggle', label:'VSYNC_LOSS (ROLL)' }
    ] },
    { key:'model-extras', mount:'patch-checkbox-model-extras-mount', title:'MODEL EXTRAS', controls:[
      { id:'chkVertexIndex', label:'VERTEX_INDEX_LABELS' },
      { id:'pulse-toggle', label:'PULSE_SCALE' },
      { id:'chkShadowDepth', label:'SHADOW_DEPTH' },
      { id:'face-labels-toggle', label:'FACE_LABELS' },
      { id:'rainbow-edges-toggle', label:'RAINBOW_EDGES' },
      { id:'invert-toggle', label:'INVERT_COLORS' }
    ] },
    { key:'image-export', mount:'patch-checkbox-export-mount', title:'IMAGE EXPORT OPTIONS', controls:[
      { id:'renderTimestamp-toggle', label:'RENDER_TIMESTAMP', inputId:'render-timestamp-toggle', defaultChecked:true },
      { id:'render-hires-toggle', label:'RENDER_4X_RESOLUTION', defaultChecked:true },
      { id:'vignette-toggle', label:'VIGNETTE_FX (SCREEN + EXPORT)', defaultChecked:true }
    ] },
    { key:'state-persistence', mount:'patch-checkbox-state-mount', title:'STATE PERSISTENCE', controls:[
      { id:'chkSaveToLocalStorage', label:'SAVE_STATE_TO_LS', effect:false, defaultChecked:false },
      { id:'chkCanvasRamStats', label:'RAM STATS', effect:false, defaultChecked:false }
    ] }
  ];
  var PATCH_ADDED_CONTROL_IDS = PATCH_CHECKBOX_GROUPS.reduce(function(ids, group) {
    return ids.concat(group.controls.map(function(control) { return control.inputId || control.id; }));
  }, []);
  var PATCH_EFFECT_CONTROL_IDS = PATCH_CHECKBOX_GROUPS.reduce(function(ids, group) {
    return ids.concat(group.controls.filter(function(control) { return control.effect !== false; }).map(function(control) { return control.inputId || control.id; }));
  }, []);
  var PATCH_BUTTON_GROUPS = [
    { mount:'patch-model-actions-mount', buttons:[
      { id:'btn-explode', label:'OVERLOAD_CORE(140,200,30);', file:'overload_core.cmd', before:'btn-reset-rot' },
      { id:'btn-spin-fast', label:'TURBO_SPIN(3000);', file:'turbo_spin.cmd', before:'btn-reset-rot' }
    ] },
    { mount:'patch-export-actions-mount', buttons:[
      { id:'save-text-png', label:'SYSTEM.Capture_SYSTEM_PNG', file:'capture_system_png.cmd', before:'save-log' },
      { id:'btn-render-frame', label:'SYSTEM.Capture_frame_PNG', file:'capture_frame_png.cmd', before:'save-log' },
      { id:'btn-rec', label:'SYSTEM.REC_VIDEO', file:'record_video.cmd', before:'btn-clear-tmp' }
    ] }
  ];
  var PATCH_ADDED_BUTTON_IDS = PATCH_BUTTON_GROUPS.reduce(function(ids, group) {
    return ids.concat(group.buttons.map(function(button) { return button.id; }));
  }, []);
  root.CIB_OS_PATCH_CONTROL_IDS = [];
  var patchInstallAuthorized = false;
  var INSTALLED_CIB_OS_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" role="img" aria-label="CIB-OS PATCH-1 10.1.1 BETA-1 logo">
  <defs>
    <linearGradient id="cib-shell" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#173a35"/><stop offset=".55" stop-color="#0a1820"/><stop offset="1" stop-color="#08100f"/></linearGradient>
    <linearGradient id="cib-glass" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#081512"/><stop offset="1" stop-color="#020807"/></linearGradient>
    <linearGradient id="cib-cube" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#7affac"/><stop offset="1" stop-color="#32d9f3"/></linearGradient>
    <linearGradient id="cib-badge" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#123a2c"/><stop offset=".5" stop-color="#0c2630"/><stop offset="1" stop-color="#123a2c"/></linearGradient>
    <filter id="cib-glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <pattern id="cib-scan" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 3.5h4" stroke="#8dffd0" stroke-opacity=".08"/></pattern>
  </defs>
  <rect x="3" y="3" width="90" height="90" rx="20" fill="url(#cib-shell)" stroke="#62ffb1" stroke-width="1.4"/>
  <rect x="9" y="9" width="78" height="68" rx="11" fill="url(#cib-glass)" stroke="#36dff0" stroke-opacity=".72"/>
  <rect x="11" y="11" width="74" height="64" rx="9" fill="url(#cib-scan)"/>
  <path d="M18 16h8m44 0h8" stroke="#61ffb0" stroke-width="1" stroke-linecap="round" opacity=".8"/>
  <text x="48" y="23" fill="#d6ffec" font-family="monospace" font-size="8" font-weight="700" letter-spacing="1.5" text-anchor="middle">CIB-OS</text>
  <g fill="none" stroke="url(#cib-cube)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" filter="url(#cib-glow)">
    <path d="M48 30 66 40 48 50 30 40Z M30 40v19l18 10 18-10V40 M48 50v19"/>
    <path d="m39 45 18 10M57 45 39 55" stroke-width=".8" stroke-opacity=".8"/>
  </g>
  <g fill="#d4fff0" stroke="#70ffbd" stroke-width=".65" filter="url(#cib-glow)">
    <circle cx="48" cy="30" r="1.7"/><circle cx="30" cy="40" r="1.5"/><circle cx="66" cy="40" r="1.5"/>
    <circle cx="48" cy="50" r="1.8"/><circle cx="30" cy="59" r="1.5"/><circle cx="66" cy="59" r="1.5"/><circle cx="48" cy="69" r="1.7"/>
  </g>
  <path d="M16 31h7m50 0h7M16 66h7m50 0h7" stroke="#4bdcf1" stroke-width=".7" opacity=".7"/>
  <rect x="15" y="79" width="66" height="11" rx="4" fill="url(#cib-badge)" stroke="#4cffaa" stroke-opacity=".8"/>
  <text x="48" y="87" fill="#a6ffd0" font-family="monospace" font-size="5.6" font-weight="700" letter-spacing=".3" text-anchor="middle">PATCH-1 · 10.1.1 BETA-1</text>
</svg>`;
  function safeStorageGet(key) {
    try { return root.localStorage.getItem(key); } catch(e) { return null; }
  }
  function safeStorageSet(key, value) {
    try { root.localStorage.setItem(key, String(value)); return true; } catch(e) { return false; }
  }
  function safeStorageRemove(key) {
    try { root.localStorage.removeItem(key); return true; } catch(e) { return false; }
  }
  function stripChangeLogDateTime(value) {
    return String(value == null ? '' : value)
      .replace(/\b(?:19|20)\d{2}[-/.]\d{1,2}[-/.]\d{1,2}(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?\b/g,'')
      .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g,'')
      .replace(/[ \t]+/g,' ')
      .replace(/ *\n */g,'\n')
      .trim();
  }
  function addChangeLogEntry(raw) {
    var source = typeof raw === 'string' ? { title:raw } : (raw || {});
    var title = stripChangeLogDateTime(source.title || source.label || 'SYSTEM CHANGE');
    var detail = stripChangeLogDateTime(source.detail || source.details || '');
    var id = stripChangeLogDateTime(source.id || source.key || title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')).replace(/\s+/g,'-').trim();
    if (!id || !title) return false;
    var entry = { id:id, title:title, detail:detail };
    var api = root.CIB_OS_CHANGE_LOG_API;
    if (api && typeof api.add === 'function') return api.add(entry);
    var list = Array.isArray(root.CIB_OS_CHANGE_LOG) ? root.CIB_OS_CHANGE_LOG : (root.CIB_OS_CHANGE_LOG = []);
    if (list.some(function(item) { return item && item.id === id; })) return false;
    list.push(entry);
    return true;
  }
  function registerPatchChangeLogEntry() {
    return addChangeLogEntry({
      id:'patch1-change-log-theme-control-restoration',
      title:'PATCH-1 CHANGE-LOG, THEME + CONTROL RESTORATION',
      detail:'Added an appendable, timestamp-free in-memory CHANGE-LOG API for the current page; it does not write a dedicated storage record. Restored THEME.cyan_punk(), THEME.lemon_yellow(), THEME.synth_wave(), THEME.neon_purple(), and THEME.blood_red(); linked the System/Render theme files to those calls. The base-build label is 9.0.0 BASE in About; the 9.0.14 release note remains a historical archive, and after installation the main runtime label becomes CIB-OS v10.1.1 BETA-1. Base controls stay in the HTML; only add-on UI is mounted after installation. Added matching information icons to the ABOUT button and dialog.'
    });
  }
  function term(message) {
    if (typeof root.printTerm === 'function') root.printTerm(message);
  }
  function fallbackSave(input) {
    var ids = Array.isArray(root.CHECKBOX_IDS) ? root.CHECKBOX_IDS : [];
    var state = {};
    ids.forEach(function(id) {
      var element = root.document && root.document.getElementById(id);
      if (element) state[id] = !!element.checked;
    });
    var shape = root.document && root.document.getElementById('shape-selector');
    var theme = root.document && root.document.getElementById('theme-selector');
    if (shape) state.shape = shape.value;
    if (theme) state.theme = theme.value;
    if (input.checked) {
      safeStorageSet(STATE_KEY, JSON.stringify(state));
    } else {
      safeStorageRemove(STATE_KEY);
    }
  }
  // OBJ parsing and serialization are implemented here as well as in the
  // inline fallback. The file-manager commands below use these PATCH-1 copies.
  function uniqueBoundaryEdges(faces) {
    var seen = Object.create(null), edges = [];
    (Array.isArray(faces) ? faces : []).forEach(function(face) {
      if (!Array.isArray(face) || face.length < 2) return;
      for (var i = 0; i < face.length; i++) {
        var a = face[i], b = face[(i + 1) % face.length];
        if (!Number.isInteger(a) || !Number.isInteger(b) || a === b) continue;
        var key = Math.min(a, b) + ':' + Math.max(a, b);
        if (!seen[key]) { seen[key] = true; edges.push([a, b]); }
      }
    });
    return edges;
  }
  function parseWavefrontOBJ(text) {
    var vertices = [], faces = [], edgeMap = Object.create(null), edges = [];
    var invalid = false;
    function strictDecimal(token) {
      return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(token) && isFinite(Number(token));
    }
    String(text || '').split(/\r?\n/).forEach(function(rawLine) {
      if (invalid) return;
      var line = rawLine;
      var commentAt = line.indexOf('#');
      if (commentAt !== -1) line = line.slice(0, commentAt);
      line = line.trim();
      if (!line) return;
      var parts = line.split(/\s+/), command = parts[0];
      if (command === 'v') {
        if (parts.length < 4 || !strictDecimal(parts[1]) || !strictDecimal(parts[2]) || !strictDecimal(parts[3])) {
          invalid = true;
          return;
        }
        vertices.push(Number(parts[1]), Number(parts[2]), Number(parts[3]));
      } else if (command === 'f') {
        if (parts.length < 4) { invalid = true; return; }
        var count = vertices.length / 3, face = [];
        for (var i = 1; i < parts.length; i++) {
          var vertexToken = parts[i].split('/')[0];
          if (!/^[+-]?\d+$/.test(vertexToken)) { invalid = true; return; }
          var rawIndex = Number(vertexToken);
          if (!Number.isSafeInteger(rawIndex) || rawIndex === 0) { invalid = true; return; }
          var index = rawIndex > 0 ? rawIndex - 1 : count + rawIndex;
          if (index < 0 || index >= count) { invalid = true; return; }
          face.push(index);
        }
        var uniqueCount = 0, seenFaceVertices = Object.create(null);
        for (var fi = 0; fi < face.length; fi++) {
          if (!seenFaceVertices[face[fi]]) { seenFaceVertices[face[fi]] = true; uniqueCount++; }
        }
        if (uniqueCount < 3) { invalid = true; return; }
        faces.push(face);
        for (var ei = 0; ei < face.length; ei++) {
          var a = face[ei], b = face[(ei + 1) % face.length];
          if (a === b) continue;
          var edgeKey = Math.min(a, b) + ':' + Math.max(a, b);
          if (!edgeMap[edgeKey]) { edgeMap[edgeKey] = true; edges.push([a, b]); }
        }
      }
    });
    if (invalid || vertices.length < 9 || !faces.length) return null;
    return { vertices:vertices, faces:faces, edges:edges };
  }
  function meshToOBJ(name, mesh) {
    if (!mesh || !mesh.vertices || !mesh.faces) return '# Empty mesh\no ' + name;
    var lines = ['# CIB-OS Wavefront OBJ mesh', '# Vertices: ' + Math.floor(mesh.vertices.length / 3), '# Faces: ' + mesh.faces.length, 'o ' + name];
    for (var i = 0; i + 2 < mesh.vertices.length; i += 3) {
      var x = Number(mesh.vertices[i]), y = Number(mesh.vertices[i + 1]), z = Number(mesh.vertices[i + 2]);
      lines.push('v ' + (isFinite(x) ? (Math.abs(x) < 0.0000005 ? 0 : x).toFixed(6) : '0.000000') + ' ' +
        (isFinite(y) ? (Math.abs(y) < 0.0000005 ? 0 : y).toFixed(6) : '0.000000') + ' ' +
        (isFinite(z) ? (Math.abs(z) < 0.0000005 ? 0 : z).toFixed(6) : '0.000000'));
    }
    var vertexCount = Math.floor(mesh.vertices.length / 3);
    mesh.faces.forEach(function(face) {
      var indices = Array.isArray(face) ? face.filter(function(index) {
        return Number.isInteger(index) && index >= 0 && index < vertexCount;
      }) : [];
      if (indices.length >= 3) lines.push('f ' + indices.map(function(index) { return index + 1; }).join(' '));
    });
    return lines.join('\n');
  }
  function edgesForModel(mesh) {
    if (!mesh || !Array.isArray(mesh.vertices) || mesh.vertices.length % 3) return [];
    var vertexCount = mesh.vertices.length / 3, seen = Object.create(null), edges = [];
    function add(edge) {
      if (!Array.isArray(edge) || edge.length < 2) return;
      var a = edge[0], b = edge[1];
      if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a >= vertexCount || b >= vertexCount || a === b) return;
      var key = Math.min(a, b) + ':' + Math.max(a, b);
      if (!seen[key]) { seen[key] = true; edges.push([a, b]); }
    }
    uniqueBoundaryEdges(mesh.faces).forEach(add);
    if (Array.isArray(mesh.edges)) mesh.edges.forEach(add);
    return edges;
  }
  // Web Audio lifecycle tone queue: one resume request at a time, ordered FIFO,
  // and capped so denied audio permissions cannot accumulate an unbounded queue.
  var lifecycleAudioContext = null;
  var lifecycleAudioMaster = null;
  var lifecycleResumePending = false;
  var lifecycleToneQueue = [];
  var lifecycleToneTimer = null;
  var MAX_LIFECYCLE_TONE_QUEUE = 64;
  function ensureLifecycleAudio() {
    var AudioCtor = root.AudioContext || root.webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      if (!lifecycleAudioContext || lifecycleAudioContext.state === 'closed') {
        lifecycleAudioContext = new AudioCtor();
        lifecycleAudioMaster = lifecycleAudioContext.createGain();
        lifecycleAudioMaster.gain.value = 0.35;
        lifecycleAudioMaster.connect(lifecycleAudioContext.destination);
      }
      return lifecycleAudioContext;
    } catch(e) { return null; }
  }
  function emitLifecycleTone(audio, kind, index) {
    if (!audio || audio.state !== 'running' || !lifecycleAudioMaster) return false;
    try {
      var now = audio.currentTime;
      var step = (Number(index) || 0) % 7;
      var base = kind === 'boot' ? 410 : (kind === 'shutdown' ? 720 : 270);
      var slope = kind === 'shutdown' ? -48 : (kind === 'recovery' ? 34 : 52);
      var oscillator = audio.createOscillator();
      var envelope = audio.createGain();
      oscillator.type = kind === 'recovery' ? 'triangle' : 'square';
      oscillator.frequency.setValueAtTime(Math.max(140, base + slope * step), now);
      envelope.gain.setValueAtTime(0.0001, now);
      envelope.gain.exponentialRampToValueAtTime(0.09, now + 0.018);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      oscillator.connect(envelope);
      envelope.connect(lifecycleAudioMaster);
      oscillator.start(now);
      oscillator.stop(now + 0.15);
      return true;
    } catch(e) { return false; }
  }
  function drainLifecycleToneQueue(audio) {
    if (!audio || audio.state !== 'running' || lifecycleToneTimer || !lifecycleToneQueue.length) return;
    var request = lifecycleToneQueue.shift();
    emitLifecycleTone(audio, request.kind, request.index);
    if (lifecycleToneQueue.length) {
      lifecycleToneTimer = root.setTimeout(function() {
        lifecycleToneTimer = null;
        drainLifecycleToneQueue(audio);
      }, 150);
    }
  }
  function requestLifecycleResume(audio) {
    if (!audio || audio.state === 'closed') return false;
    if (audio.state === 'running') { drainLifecycleToneQueue(audio); return true; }
    if (lifecycleResumePending) return true;
    lifecycleResumePending = true;
    try {
      var pending = audio.resume();
      if (pending && typeof pending.then === 'function') {
        pending.then(function() {
          lifecycleResumePending = false;
          if (audio.state === 'running') drainLifecycleToneQueue(audio);
        }, function() { lifecycleResumePending = false; });
      } else {
        lifecycleResumePending = false;
        if (audio.state === 'running') drainLifecycleToneQueue(audio);
      }
      return true;
    } catch(e) {
      lifecycleResumePending = false;
      return false;
    }
  }
  function playLifecycleSound(kind, index) {
    var soundToggle = root.document && root.document.getElementById('audio-toggle');
    if (soundToggle && !soundToggle.checked) return false;
    var audio = ensureLifecycleAudio();
    if (!audio || !lifecycleAudioMaster) return false;
    if (lifecycleToneQueue.length >= MAX_LIFECYCLE_TONE_QUEUE) lifecycleToneQueue.shift();
    lifecycleToneQueue.push({ kind:kind, index:(Number(index) || 0) });
    if (audio.state !== 'running' || lifecycleResumePending) {
      requestLifecycleResume(audio);
      return true;
    }
    drainLifecycleToneQueue(audio);
    return true;
  }
  function primeLifecycleAudio() {
    var audio = ensureLifecycleAudio();
    if (audio && audio.state !== 'running') requestLifecycleResume(audio);
  }
  // Virtual CIB-OS RAM is an independent workload simulation, never a limit or
  // sample of browser-process memory. The same sample drives readout and command.
  function getRAM() {
    var virtualTotalKB = PATCH_HARDWARE_PROFILE.ram.capacityMB * 1024;
    var buildSample = typeof root.CIB_OS_CREATE_RAM_SAMPLE === 'function' ? root.CIB_OS_CREATE_RAM_SAMPLE : function(used,total,source,checkboxRamContributionKB,tempRamContributionKB) {
      used = Math.max(0,Math.min(total,Number(used) || 0));
      var system, user, temp;
      if(tempRamContributionKB!==undefined&&tempRamContributionKB!==null&&Number.isFinite(Number(tempRamContributionKB))){
        temp=Math.max(0,Math.min(used,Number(tempRamContributionKB)||0));
        var nonTemp=Math.max(0,used-temp);
        system=Math.round(nonTemp*(58/82)*100)/100;
        user=Math.round(Math.max(0,nonTemp-system)*100)/100;
      }else{
        system = Math.round(used * 0.58 * 100) / 100;
        user = Math.round(used * 0.24 * 100) / 100;
        temp = Math.round(Math.max(0,used-system-user)*100)/100;
      }
      return { system:system, user:user, temp:temp,
        free:Math.round(Math.max(0,total-used)*100)/100, used:Math.round(used*100)/100, total:total,
        pct:Math.floor((used/Math.max(1,total))*100), checkboxRAMContributionKB:Number(checkboxRamContributionKB)||0, source:source };
    };
    var testOverride=Number(root.CIB_OS_RAM_TEST_OVERRIDE_KB);
    if(root.CIB_OS_RAM_TEST_OVERRIDE_KB!==undefined&&Number.isFinite(testOverride)){
      var testUsed=Math.max(0,Math.min(virtualTotalKB,testOverride));
      var testTemp=Math.max(0,Math.min(testUsed,Number(root.CIB_OS_TEMP_RAM_KB)||0));
      return buildSample(testUsed,virtualTotalKB,'simulated RAM test override',0,testTemp);
    }
    var workload = typeof root.CIB_OS_GET_CHECKBOX_WORKLOAD_TOTALS === 'function'
      ? root.CIB_OS_GET_CHECKBOX_WORKLOAD_TOTALS() : {ramKB:0};
    var checkboxRamContributionKB = Math.max(0,Number(workload.ramKB)||0);
    var baseUsed = Math.round(1536 + Math.random() * 164);
    var baselineTemp = Math.max(0,Number(root.CIB_OS_TEMP_RAM_BASELINE_KB)||0);
    var tempRam = Math.max(0,Math.min(baselineTemp,Number(root.CIB_OS_TEMP_RAM_KB)||0));
    var nonTempBase = Math.max(0,baseUsed-baselineTemp);
    var used = Math.min(virtualTotalKB,nonTempBase+tempRam+checkboxRamContributionKB);
    return buildSample(used,virtualTotalKB,'simulated CIB-OS virtual RAM; browser-process memory is not sampled',checkboxRamContributionKB,tempRam);
  }
  function refreshCibRamReadout() {
    root.CIB_OS_RAM_REFRESH_COUNT = (root.CIB_OS_RAM_REFRESH_COUNT || 0) + 1;
    var ram = getRAM();
    root.lastRam = ram.used;
    root.lastHeapPct = ram.pct;
    var usedEl = root.document && root.document.getElementById('ram-value');
    var totalEl = root.document && root.document.getElementById('ram-total');
    var pctEl = root.document && root.document.getElementById('heap-value');
    if (usedEl) usedEl.innerText = ram.used;
    if (totalEl) totalEl.innerText = ram.total;
    if (pctEl) {
      pctEl.innerText = ram.pct;
      pctEl.setAttribute('aria-valuenow',String(ram.pct));
      pctEl.setAttribute('aria-valuetext',ram.pct+' percent CIB-OS HEAP usage');
    }
    if (typeof root.CIB_OS_CHECK_RAM_BSOD === 'function') root.CIB_OS_CHECK_RAM_BSOD(ram);
    return ram;
  }
  // Virtual artifact sizing and image byte accounting (emulated text records,
  // not compiled binaries). These helpers mirror the documented CIB-OS policy.
  var virtualTextEncoder = typeof root.TextEncoder !== 'undefined' ? new root.TextEncoder() : null;
  var virtualPayloadMeasureCache = typeof root.WeakMap !== 'undefined' ? new root.WeakMap() : null;
  function utf8ByteLength(value) {
    var text = String(value == null ? '' : value);
    if (virtualTextEncoder) return virtualTextEncoder.encode(text).length;
    try { return unescape(encodeURIComponent(text)).length; } catch(e) { return text.length; }
  }
  function cacheVirtualPayloadByteLength(file, content, bytes) {
    if (virtualPayloadMeasureCache && file && (typeof file === 'object' || typeof file === 'function')) virtualPayloadMeasureCache.set(file, { content:content, bytes:bytes });
  }
  function virtualPayloadByteLength(file) {
    var content = String(file && file.content != null ? file.content : '');
    if (virtualPayloadMeasureCache && file && (typeof file === 'object' || typeof file === 'function')) {
      var cached = virtualPayloadMeasureCache.get(file);
      if (cached && cached.content === content) return cached.bytes;
    }
    var bytes = utf8ByteLength(content);
    cacheVirtualPayloadByteLength(file, content, bytes);
    return bytes;
  }
  var VIRTUAL_SECTOR_BYTES = 512;
  root.CIB_OS_VIRTUAL_STORAGE_POLICY = {
    sectorBytes:VIRTUAL_SECTOR_BYTES,
    directoryAllocation:'not charged',
    fileAllocation:'ceil(UTF-8 payload bytes / 512) * 512',
    sizeDisplay:'whole KB rounded up; no remainder suffix'
  };
  function formatVirtualSize(bytes) {
    bytes = Math.max(0, Math.round(Number(bytes) || 0));
    if (bytes < 1024) return bytes + ' B';
    return Math.ceil(bytes / 1024) + ' KB';
  }
  function virtualFileDiskBytes(file) {
    var payloadBytes = virtualPayloadByteLength(file);
    return Math.ceil(payloadBytes / VIRTUAL_SECTOR_BYTES) * VIRTUAL_SECTOR_BYTES;
  }
  function virtualNameHash(value) {
    var text = String(value || ''), hash = 2166136261;
    for (var i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    return hash >>> 0;
  }
  function virtualArtifactExtension(name) {
    var parts = String(name || '').split('.');
    return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
  }
  function virtualArtifactTargetBytes(name, extension) {
    var seed = virtualNameHash(name + '|' + extension), kib = 1024;
    if (extension === 'dll') return (600 + (seed % 301)) * kib;
    if (extension === 'sys') return (600 + (seed % 201)) * kib;
    if (extension === 'dat') return (100 + (seed % 151)) * kib;
    if (extension === 'cbox') return (25 + (seed % 76)) * kib;
    if (extension === 'db') return 32 * kib;
    if (extension === 'bin') return String(name || '').toLowerCase() === 'game.bin' ? 359 * kib : (1 + (seed % 4)) * kib;
    if (extension === 'cfg') return (1 + (seed % 4)) * (kib / 2);
    if (extension === 'conf') return (1 + (seed % 2)) * (kib / 2);
    return 0;
  }
  function makeVirtualArtifactPayload(file, targetBytes) {
    var extension = virtualArtifactExtension(file.name);
    var description = String(file._cibBasePayload || '').replace(/\s+/g, ' ').replace(/[^\x20-\x7E]/g, '?').slice(0, 150);
    var formatNames = {
      dll:'DYNAMIC LIBRARY RESOURCE RECORDS', sys:'SYSTEM DRIVER RESOURCE RECORDS',
      dat:'CONFIGURATION AND DATA RECORDS', cbox:'CBOX CONTROL PROFILE RECORDS',
      db:'FIXED-PAGE DATABASE RECORDS', bin:'EMULATED BINARY RESOURCE RECORDS',
      cfg:'CONFIGURATION OPTION RECORDS', conf:'SERVICE CONFIGURATION RECORDS'
    };
    var formatName = formatNames[extension] || 'VIRTUAL SYSTEM RESOURCE RECORDS';
    var header = [
      'CIB-OS VIRTUAL SYSTEM ARTIFACT', 'FILE: ' + file.name, 'FORMAT: ' + formatName,
      'ALLOCATED BYTES: ' + targetBytes, 'BUILD: CIB-OS VIRTUAL SYSTEM IMAGE',
      'SOURCE NOTE: ' + description, 'PREVIEW POLICY: SUMMARY ONLY; RAW PAYLOAD IS HIDDEN.',
      'CBOX CONTENT IS CONTROL DATA, NOT GLSL SOURCE.', 'RECORDS: READABLE EMULATED RESOURCE ENTRIES', ''
    ].join('\n');
    var families = {
      dll:'EXPORT RESOURCE', sys:'DRIVER REGISTER', dat:'CONFIGURATION ITEM',
      cbox:'CONTROL OPTION', db:'TABLE RECORD', bin:'BINARY RESOURCE',
      cfg:'CONFIGURATION OPTION', conf:'SERVICE CONFIGURATION'
    };
    var owners = {
      dll:'LIBRARY SERVICE', sys:'KERNEL SERVICE', dat:'SYSTEM PROFILE',
      cbox:'CIB CONTROL PROFILE', db:'SYSTEM CATALOG', bin:'CIB-OS GAME SERVICE',
      cfg:'SYSTEM CONFIGURATION', conf:'SYSTEM SERVICE'
    };
    var family = families[extension] || 'VIRTUAL RESOURCE';
    var owner = owners[extension] || 'SYSTEM CATALOG';
    var recordLines = [];
    for (var i = 1; i <= 128; i++) {
      var id = ('000000' + i).slice(-6);
      if (extension === 'db') recordLines.push('TABLE RECORD ' + id + ' | TABLE: ' + file.name.replace(/\.db$/i, '') + ' | KEY: ENTRY-' + id + ' | STATE: COMMITTED');
      else if (extension === 'cbox') recordLines.push('CONTROL OPTION ' + id + ' | PROFILE: ' + file.name.replace(/\.cbox$/i, '') + ' | VALUE: INHERIT | OWNER: ' + owner);
      else recordLines.push(family + ' ' + id + ' | RESOURCE: ' + file.name.replace(/\.[^.]+$/, '') + ' | OWNER: ' + owner + ' | STATE: READY');
    }
    var recordBlock = recordLines.join('\n') + '\n';
    var chunks = [header], length = header.length;
    while (length + recordBlock.length <= targetBytes) { chunks.push(recordBlock); length += recordBlock.length; }
    if (length < targetBytes) {
      var tail = recordBlock;
      while (tail.length < targetBytes - length) tail += recordBlock;
      chunks.push(tail.slice(0, targetBytes - length));
    }
    return chunks.join('').slice(0, targetBytes);
  }
  function materializeVirtualArtifacts(files) {
    var supported = ['dll','sys','dat','cbox','db','bin','cfg','conf'];
    (Array.isArray(files) ? files : []).forEach(function(file) {
      var extension = virtualArtifactExtension(file.name);
      var userPath = String(file.path || '').replace(/^\/+|\/+$/g, '');
      var userOwned = file._cibUserWritable === true || file._cibUserFile === true || userPath === 'USER' || userPath.indexOf('USER/') === 0;
      if (userOwned || supported.indexOf(extension) === -1) return;
      if (file._cibBasePayload === undefined) {
        if (extension === 'cbox') {
          file._cibBasePayload = 'CBOX control profile for ' + file.name + '. Structured setting records; not GLSL source.';
          file.content = file._cibBasePayload;
        } else file._cibBasePayload = String(file.content || '').replace(/\b0x[0-9a-f]+\b/gi, 'resource metadata');
      }
      if (!file._cibTargetBytes) file._cibTargetBytes = virtualArtifactTargetBytes(file.name, extension);
      if (!file._cibTargetBytes) return;
      if (file._cibMaterializedBytes !== file._cibTargetBytes || file._cibMaterializedExtension !== extension || String(file.content || '').length !== file._cibTargetBytes) {
        var payload = makeVirtualArtifactPayload(file, file._cibTargetBytes);
        file.content = payload;
        file._cibMaterializedBytes = file._cibTargetBytes;
        file._cibMaterializedExtension = extension;
        var payloadBytes = /^[\x00-\x7F]*$/.test(String(file.name || '')) ? file._cibTargetBytes : utf8ByteLength(payload);
        cacheVirtualPayloadByteLength(file, payload, payloadBytes);
      } else {
        var cachedPayload = String(file.content || '');
        var cachedBytes = /^[\x00-\x7F]*$/.test(String(file.name || '')) ? file._cibTargetBytes : utf8ByteLength(cachedPayload);
        cacheVirtualPayloadByteLength(file, cachedPayload, cachedBytes);
      }
    });
  }
  function isTemporaryVirtualPath(path) {
    path = String(path || '').replace(/^\/+|\/+$/g, '');
    return path === 'TEMP' || path.indexOf('TEMP/') === 0;
  }
  function collectVirtualDirectoryPaths(files) {
    var found = Object.create(null);
    var addPath = function(path) {
      path = String(path == null ? '' : path).replace(/^\/+|\/+$/g,'');
      if (!path) return;
      var current = '';
      path.split('/').filter(Boolean).forEach(function(part) {
        current = current ? current + '/' + part : part;
        found[current] = true;
      });
    };
    var base = Array.isArray(root.CIB_OS_VIRTUAL_DIRECTORY_BASE) ? root.CIB_OS_VIRTUAL_DIRECTORY_BASE : [
      'System', 'System/Drivers', 'System/Render', 'System/Games', 'System/Settings',
      'System/Settings/Controls', 'System/Settings/Mobile', 'System/Settings/Monitoring',
      'System/Commands', 'Information', 'Databases', 'USER', 'TEMP', 'TEMP/variables'
    ];
    base.forEach(addPath);
    (Array.isArray(files) ? files : []).forEach(function(file) { if (file) addPath(file.path); });
    (Array.isArray(root.CIB_OS_VIRTUAL_DIRECTORIES) ? root.CIB_OS_VIRTUAL_DIRECTORIES : []).forEach(addPath);
    return Object.keys(found);
  }
  function refreshSystemImageSize(files) {
    var list = Array.isArray(files) ? files : (Array.isArray(root.fmFiles) ? root.fmFiles : []);
    materializeVirtualArtifacts(list);
    var specFile = list.filter(function(file) { return file && file.name === 'system_specs.txt'; })[0];
    var directories = collectVirtualDirectoryPaths(list);
    var persistentDirectories = directories.filter(function(path) { return !isTemporaryVirtualPath(path); });
    var directoryBytes = 0;
    var payloadBytesExcludingSpec = 0;
    var fileAllocationBytesExcludingSpec = 0;
    list.forEach(function(file) {
      if (!file || isTemporaryVirtualPath(file.path) || file === specFile) return;
      payloadBytesExcludingSpec += virtualPayloadByteLength(file);
      fileAllocationBytesExcludingSpec += virtualFileDiskBytes(file);
    });
    var imageText = '0.00', specContent = '';
    if (specFile) {
      if (specFile._cibSpecTemplate === undefined) specFile._cibSpecTemplate = String(specFile.content || '');
      var template = specFile._cibSpecTemplate;
      var payloadText = formatVirtualSize(payloadBytesExcludingSpec);
      for (var pass = 0; pass < 12; pass++) {
        specContent = template.replace('{{NON_TEMP_PAYLOAD}}', payloadText).replace('{{SYSTEM_IMAGE_MIB}}', imageText);
        var total = fileAllocationBytesExcludingSpec + virtualFileDiskBytes({ content:specContent });
        var nextText = (total / 1048576).toFixed(2);
        if (nextText === imageText) break;
        imageText = nextText;
      }
      specContent = template.replace('{{NON_TEMP_PAYLOAD}}', payloadText).replace('{{SYSTEM_IMAGE_MIB}}', imageText);
      specFile.content = specContent;
    }
    var imageBytes = 0, fileAllocationBytes = 0, rawPayloadBytes = 0;
    list.forEach(function(file) {
      if (!file) return;
      var rawBytes = virtualPayloadByteLength(file);
      if (isTemporaryVirtualPath(file.path)) {
        file._cibPayloadBytes = rawBytes;
        file._cibDiskBytes = 0;
        file.size = '0 B';
        return;
      }
      var diskBytes = Math.ceil(rawBytes / VIRTUAL_SECTOR_BYTES) * VIRTUAL_SECTOR_BYTES;
      file._cibPayloadBytes = rawBytes;
      file._cibDiskBytes = diskBytes;
      file.size = formatVirtualSize(diskBytes);
      rawPayloadBytes += rawBytes;
      fileAllocationBytes += diskBytes;
      imageBytes += diskBytes;
    });
    imageText = (imageBytes / 1048576).toFixed(2);
    root.CIB_OS_SYSTEM_IMAGE_BYTES = imageBytes;
    root.CIB_OS_SYSTEM_IMAGE_MIB = imageText;
    root.CIB_OS_SYSTEM_RAW_PAYLOAD_BYTES = rawPayloadBytes;
    root.CIB_OS_SYSTEM_FILE_ALLOCATION_BYTES = fileAllocationBytes;
    root.CIB_OS_SYSTEM_DIRECTORY_BYTES = directoryBytes;
    root.CIB_OS_SYSTEM_DIRECTORY_COUNT = persistentDirectories.length;
    var sizeElement = root.document && root.document.getElementById('system-image-size');
    if (sizeElement) sizeElement.textContent = 'System image size: ' + imageText + ' MB (' + formatVirtualSize(imageBytes) + ' allocated from files)';
    return imageBytes;
  }
  var MODULES = [
    { name:'Mesh/OBJ', status:'Implements strict OBJ parsing, serialization, validation, export, and four mesh factories authored only in this companion.' },
    { name:'Lifecycle and UI Audio', status:'Implements queued lifecycle tones plus synthesized interface, model, theme, update, and a manual scene-surge cue.' },
    { name:'Theme + Feature API', status:'Registers five additional local palettes while preserving the host checkbox layout, and exposes the 24 feature names through the companion API. PATCH controls receive stable per-control CPU/GPU/RAM workloads; the optional on-canvas monitor displays virtual RAM and actual frame-interval deviation.' },
    { name:'GPU and About', status:'Provides a simulated GPU meter with warning at 60% and critical status at 90%, plus modest fictional CPU/GPU/ROM/display/RAM profiles; CPU includes measured JavaScript render-loop and checkbox workload, while GPU includes active-loop and checkbox workload components.' },
    { name:'File Grid, USER Workspace and Add-on', status:'Adds a multi-row file grid, USER-only file create/edit/delete and folder create/rename/delete tools with delete confirmation, Information-file editing/deletion, and the local download/install/shutdown workflow for optional PATCH-1 add-on 10.1.1 BETA-1 on CIB-OS 9.0.0 BASE.' },
    { name:'System Files and RAM', status:'Mounts deferred graphics files, checkbox profiles, five additional theme files and update manifests; implements RAM sampling and deterministic image-size accounting.' }
  ];
  var MODULE_RESOURCES = [
    { name:'mesh_obj_patch.txt', type:'infoText', path:'Information', actionText:'PRINT TO TERMINAL', content:'MESH / OBJ PATCH NOTES\n======================\nThe active registry is shapeData in CIB-OS.html; the PATCH-1 parser and serializer are implemented in cib-os_patch1.js.\nThe parser validates decimal coordinates and face indices, including slash-separated and negative indices.\nDodecahedron, ring, knot, and mobius models use triangulated wireframe diagonals to suggest internal polygon facets.\nThe renderer merges unique face boundaries with valid explicit model edges; OBJ exports store vertices and faces, not separate edge records.\nPatch commands: mesh_validate.cmd, mesh_export_current.cmd, and mesh_list.cmd.' },
    { name:'lifecycle_audio_patch.txt', type:'infoText', path:'Information', actionText:'PRINT TO TERMINAL', content:'LIFECYCLE AUDIO NOTES\n======================\nThe PATCH-1 playLifecycleSound() helper in cib-os_patch1.js queues short Web Audio oscillator tones.\nBoot and shutdown text lines keep their existing order; display delays vary.\nThe queue handles asynchronous AudioContext.resume(), permits one resume request at a time, and retains at most 64 pending tones.\nBrowser policy or missing Web Audio may prevent playback; pointer, touch, key, and power gestures attempt to unlock audio.\nCPU/GPU overload screens and automatic recovery resets are inactive; the 95% virtual HEAP BSOD remains enabled.' },
    { name:'virtual_artifact_policy.txt', type:'infoText', path:'Information', actionText:'PRINT TO TERMINAL', content:'VIRTUAL ARTIFACT POLICY\n=======================\nTarget text-payload sizes: SYS 600-800 KB; DLL 600-900 KB; DAT 100-250 KB; CBOX 25-100 KB; DB exactly 32 KB; BIN 1-4 KB except game.bin exactly 359 KB; CFG 512 B-2 KB; CONF 512 B-1 KB.\nTargets are deterministic filename-hash allocations, not real binary sizes. CBOX entries are control data, not GLSL source.\nThe PATCH-1 materializer and refreshSystemImageSize() implementation are in cib-os_patch1.js. Large previews show a summary, not raw payload.' },
    { name:'ram_monitor_patch.txt', type:'infoText', path:'Information', actionText:'PRINT TO TERMINAL', content:'RAM MONITOR NOTES\n==================\nThe PATCH-1 getRAM() and refreshCibRamReadout() implementations are in cib-os_patch1.js and return a {system,user,temp,free,used,total,pct} sample.\nCIB-OS virtual RAM capacity is 8 MB (8192 KB); typical startup use is approximately 1.50-1.70 MB from the simulated CIB-OS workload, not browser-process memory. HEAP at 95% or higher triggers a BSOD. A test-only CIB_OS_RAM_TEST_OVERRIDE_KB can inject samples to verify readout and aria-valuenow updates.\nThe CIB-OS readout refreshes every 100 milliseconds. The optional RAM STATS checkbox draws all six virtual-RAM fields and current/mean/standard-deviation frame-interval deviation over a 60-frame window on the canvas.' },
    { name:'patch1_manifest.txt', type:'infoText', path:'Information', actionText:'PRINT TO TERMINAL', content:'CIB-OS PATCH-1 / OPTIONAL ADD-ON MANIFEST\n========================================\nPATCH-1 10.1.1 BETA-1 is the installed runtime release displayed after installation; the original CIB-OS host build 9.0.0 BASE is retained as the base build in About (historical release archive: 9.0.14).\nThe add-on mounts 18 runtime effect checkboxes plus SAVE_STATE_TO_LS and RAM STATS, then explicitly merges all 20 into the main live checkbox/state registry and main controls panel. A fresh base image owns 28; the installed runtime exposes 48 total controls (46 effects + two non-effect toggles).\nThe PATCH actions are OVERLOAD_CORE(140,200,30), TURBO_SPIN(3000), SYSTEM.Capture_frame_PNG, SYSTEM.Capture_SYSTEM_PNG and SYSTEM.REC_VIDEO.\nHardware profiles: CIB Lynx R4-2400 CPU (1 virtual core, 2.40 GHz reference), CIB PixelForge G704 GPU (704 lanes, 0.78 TFLOP/s virtual peak), CIB NOR-52M ROM (52 MB), CIB CRT-17/60 display (17-inch, 1024 × 768 at 60 Hz), and CIB DDR3-8M/1333 RAM (8 MB). These modest profiles are fictional; CPU and GPU are separate four-decimal simulation estimates, not host telemetry. The optional maze adds simulated work only when its settings flag is enabled; its rendering contribution is included in the GPU estimate. CIB-OS virtual HEAP at 95% or higher triggers a BSOD; CPU and GPU readings remain telemetry only.\nVirtual files allocate in 512-byte sectors; folders add no storage charge. File allocation is ceil(UTF-8 payload bytes / 512) × 512; zero-byte payloads use zero data sectors. TEMP files remain volatile. Displayed sizes round up to whole KB; no remainder is appended.\nPATCH-1 also adds four optional meshes, strict OBJ validation/import/export, five local palettes, lifecycle/interface audio, About, responsive file grid, USER file create/edit/delete and folder create/rename/delete (except managed USER/Settings), Information-file editing/deletion, RAM sampling, and virtual image accounting.\nCHANGE-LOG is in-memory only; no separate persistent CHANGE-LOG key is written. The USER workspace supports local file create/edit/delete and folder create/rename/delete; USER/Settings is CIB-OS-managed and cannot be renamed, deletions are confirmed in the UI, Information files can be edited or deleted, and writes outside USER/ are rejected.\nThe installation is simulated locally; no remote installer or executable binary is used.' },
    { name:'about_components.txt', type:'infoText', path:'Information', actionText:'PRINT TO TERMINAL', content:'PATCH-1 HARDWARE PROFILE\n=========================\nCPU: CIB Lynx R4-2400 — 1 virtual core, 2.40 GHz reference.\nGPU: CIB PixelForge G704 — 704 shader lanes, 0.78 TFLOP/s virtual peak.\nROM: CIB NOR-52M — 52 MB emulated NOR boot flash.\nDISPLAY: CIB CRT-17/60 — 17-inch, 1024 × 768 at 60 Hz; the software canvas remains 256 × 256.\nRAM: CIB DDR3-8M/1333 — 8 MB virtual capacity at 1333 MT/s; usage comes from the CIB-OS virtual workload, not browser-process memory. HEAP at 95% or higher triggers a BSOD.\nAll five names and capacities are fictional, modest CIB-OS simulation profiles, not host hardware. CPU and GPU values are separate simulated estimates; neither reports physical-device utilization or speed. The optional maze is controlled through USER/Settings/settings.json.' },
    { name:'vignette_core.glsl', type:'render-file', path:'System/Render', actionText:'INSPECT PATCH RENDER MODULE', content:'// PATCH-1 VIGNETTE CORE\n// Optional screen/export vignette module.\n// This virtual source descriptor is mounted only after installation.' },
    { name:'obj_import_profile.cbox', type:'control-box', path:'System/Render/OBJ', actionText:'TOGGLE EFFECT', content:'CIB-OS PATCH-1 OBJ IMPORT PROFILE\nOptional OBJ validation/import control profile; mounted after installation.' },
    { name:'mobile_ui_profile.cbox', type:'control-box', path:'System/Settings/Mobile', actionText:'TOGGLE EFFECT', content:'CIB-OS PATCH-1 MOBILE UI PROFILE\nOptional responsive interface control profile; mounted after installation.' },
    { name:'ram_sampling_profile.cbox', type:'control-box', path:'System/Settings/Monitoring', actionText:'TOGGLE EFFECT', content:'CIB-OS PATCH-1 RAM SAMPLING PROFILE\nOptional 100 ms virtual-RAM workload monitoring profile; browser-process memory is not sampled.' },
    { name:'gpu_monitor.sys', type:'driver', path:'System/Drivers', actionText:'INSPECT GPU DRIVER', content:'CIB-OS GPU ESTIMATOR\nPATCH ADD-ON VERSION: 10.1.1 BETA-1\nMODE: REDUCED CLIENT-SIDE SCENE-COST ESTIMATE\nPROFILE: CIB PixelForge G704 / 704 LANES / 0.78 TFLOP/S VIRTUAL PEAK\nINPUTS: ACTIVE CANVAS PIPELINE, POST-PROCESSING, GEOMETRY, PIXEL AREA AND EXPORT BURSTS\nWIRE-FRAME-ONLY AND PIXELATION MODES APPLY GPU RELIEF; COLOR INVERSION IS VISUAL-ONLY\nTHRESHOLDS: 60 PERCENT WARNING; 90 PERCENT CRITICAL; DISPLAY IS CAPPED AT 100 PERCENT\nGPU estimates are telemetry only and do not trigger a crash screen or shutdown.\nTHIS IS A SIMULATION, NOT HOST HARDWARE TELEMETRY' },
    { name:'lens_optics.sys', type:'driver', path:'System/Drivers', actionText:'INSPECT LENS PIPELINE', content:'CIB-OS LENS OPTICS DRIVER\nPATCH ADD-ON VERSION: 10.1.1 BETA-1\nPIPELINE: CACHED RADIAL MAP, BILINEAR SAMPLE, SOFT EDGE ATTENUATION, GLASS REFLECTION\nRENDER TARGET: 256 x 256 CANVAS\nMODE: SOFTWARE SIMULATION' },
    { name:'audio_sfx_profiles.dat', type:'system', path:'System/Audio', actionText:'INSPECT AUDIO PROFILE', content:'CIB-OS AUDIO PROFILE PACK\nUI: SHORT SINE/SQUARE CUES\nTHEME: THREE-NOTE COLOR SIGNATURE\nMODEL: LOW-TO-HIGH SCAN CHIME\nPATCH: INSTALL ARPEGGIO\nSURGE: DESCENDING CUE FOR THE MANUAL SCENE EFFECT\nWEB AUDIO AVAILABILITY AND BROWSER POLICY APPLY.' },
    { name:'panels_control.json', type:'system', path:'System/Interface', actionText:'INSPECT PANELS CONTROL', content:JSON.stringify({ schema:'CIB-OS PANELS control', release:TARGET_VERSION, button:'PANELS', opens:['FILE-MANAGER','STATS','PATCH','ABOUT'], access:'inline tabs in the current page; no dialog or new window', visibility:'button appears after the next completed boot', installAction:'shutdown only; next power-on is manual' }, null, 2) },
    { name:'panels_manifest.txt', type:'infoText', path:'Information', actionText:'PRINT PANELS NOTES', content:'CIB-OS PANELS CONTROL\n=====================\nThe optional PANELS button opens FILE-MANAGER, STATS, PATCH, and ABOUT as inline tabs in the current page.\nIt becomes available after the next completed CIB-OS boot.\nEach tab presents the existing panel content without a dialog or new window.\nPATCH installation shuts down when complete; power-on remains manual.\nVirtual resource: System/Interface/panels_control.json.' },
    { name:'canvas_ram_stats_profile.json', type:'system', path:'System/Settings/Monitoring', actionText:'INSPECT ON-CANVAS RAM PROFILE', content:JSON.stringify({ schema:'CIB-OS on-canvas virtual RAM statistics', release:TARGET_VERSION, checkbox:'chkCanvasRamStats', checkboxProfile:'chkCanvasRamStats.cbox', fields:['system','user','temp','free','used','total'], renderDeviation:{targetFrameMs:16.667,windowFrames:60,metrics:['current deviation','mean deviation','standard deviation']}, dataSource:'simulated 8 MB virtual CIB-OS RAM; browser-process memory is not sampled' }, null, 2) },
    { name:'canvas_ram_stats_notes.txt', type:'infoText', path:'Information', actionText:'PRINT RAM OVERLAY NOTES', content:'ON-CANVAS RAM STATISTICS\n=========================\nToggle RAM STATS (chkCanvasRamStats) to draw SYSTEM, USER, TEMP, FREE, USED and TOTAL virtual RAM values over the 256 × 256 canvas.\nThe overlay also reports render-time deviation from a 16.667 ms frame target, mean deviation and standard deviation over the most recent 60 frames.\nTurning this checkbox on/off does not change any other checkbox state. It adds only its own small stable CPU/GPU/RAM workload coefficient.' },
    { name:'system_upgrade_10.1.1_BETA-1.txt', type:'infoText', path:'System/Updates', actionText:'PRINT ADD-ON NOTES', content:'CIB-OS PATCH-1 RUNTIME RELEASE 10.1.1 BETA-1\n==============================================\nORIGINAL HOST BUILD: CIB-OS 9.0.0 BASE\nVISIBLE INSTALLED RELEASE: CIB-OS v10.1.1 BETA-1\nThe original host build remains recorded as 9.0.0 BASE in About; older release archive: 9.0.14. After installation the main system ID/title and boot display show 10.1.1 BETA-1.\nCHANGES:\n- Added 18 requested render/FX/model/export effect checkboxes, SAVE_STATE_TO_LS, and RAM STATS after PATCH-1 installation; the 20 controls merge into the main registry while the base HTML still owns its original 28. The installed image has 48 total controls (46 effects + two non-effect toggles).\n- PATCH-1 mounts all 20 checkbox components into the main controls panel and live registry, plus their .cbox profiles and five matching .cmd action files.\n- Added 512-byte file-sector allocation, no folder-size charge, and whole-KB size display without a +B remainder.\n- About lists modest fictional CPU/GPU/ROM/display/RAM profiles. CPU and GPU meters use four-decimal simulation estimates, not host telemetry. Wireframe-only and pixelation modes reduce the GPU estimate; color inversion is visual-only.\n- Added four optional meshes, five themes, strict OBJ tools, audio, responsive file-manager, USER file create/edit/delete and folder create/rename/delete (except managed USER/Settings), Information-file editing/deletion, RAM/GPU readouts, and the optional on-canvas virtual-RAM/render-deviation overlay.\nNo remote installer or executable binary is used.' },
    { name:'boot_logo.txt', type:'system', path:'System/Boot', actionText:'INSPECT BOOT BRANDING', content:'CIB-OS BOOT BRANDING\nSYSTEM VERSION: 9.0.0 BASE\nADD-ON VERSION: PATCH 10.1.1 BETA-1\nDISPLAY: ANIMATED 3D ROTATING CUBE WITH INTERNAL WIREFRAME AND AXIS DETAILS\nCOLOR FILTER: INVERT_COLORS DOES NOT INVERT THE BOOT LOGO\nFAVICON: VERSION-STAMPED PATCH 10.1.1 BETA-1 CUBE MARK\nSOURCE: cib-os-logo.svg\nAPPLIES: IMMEDIATELY ON ADD-ON INSTALL' },
    { name:'cib-os-logo.svg', type:'infoText', path:'System/Boot', actionText:'INSPECT PATCH 10.1.1 BETA-1 LOGO SOURCE', content:INSTALLED_CIB_OS_LOGO_SVG },
    { name:'mesh_validate.cmd', type:'command', path:'System/Commands', actionText:'RUN MESH VALIDATION', content:':: Parse each generated System/Render/*.obj asset with the PATCH-1 OBJ parser.\n:: Report valid/invalid assets, vertex/face counts, and rendered-edge totals.' },
    { name:'mesh_export_current.cmd', type:'command', path:'System/Commands', actionText:'EXPORT CURRENT OBJ', content:':: Call the PATCH-1 meshToOBJ() serializer for the selected shapeData entry.\n:: Download the resulting Wavefront OBJ text.' },
    { name:'mesh_list.cmd', type:'command', path:'System/Commands', actionText:'LIST REGISTERED MESHES', content:':: List the current shapeData registry with vertex, face, and unique rendered-edge counts.' },
    { name:'lifecycle_audio_test.cmd', type:'command', path:'System/Commands', actionText:'TEST LIFECYCLE AUDIO', content:':: Queue three PATCH-1 playLifecycleSound() test-tone requests.\n:: Playback depends on Web Audio support and browser policy.' },
    { name:'ram_snapshot.cmd', type:'command', path:'System/Commands', actionText:'PRINT RAM SNAPSHOT', content:':: Refresh the PATCH-1 RAM readout once and print the same {used,total,pct} sample.\n:: Reports the 8 MB CIB-OS virtual RAM profile; HEAP at 95% or higher triggers a BSOD.' },
    { name:'refresh_image_size.cmd', type:'command', path:'System/Commands', actionText:'RECOUNT IMAGE SIZE', content:':: Recalculate file allocations from UTF-8 payloads and 512-byte sectors.\n:: Folders add no storage charge; TEMP stays volatile.' },
    { name:'overload_core.cmd', type:'command-btn', path:'System/Commands', actionText:'EXECUTE COMMAND', content:':: PATCH-1 CORE OVERLOAD ACTION\n:: Triggers OVERLOAD_CORE(140,200,30); via the mounted PATCH button.' },
    { name:'turbo_spin.cmd', type:'command-btn', path:'System/Commands', actionText:'EXECUTE COMMAND', content:':: PATCH-1 TURBO SPIN ACTION\n:: Triggers TURBO_SPIN(3000); via the mounted PATCH button.' },
    { name:'capture_frame_png.cmd', type:'command-btn', path:'System/Commands', actionText:'EXECUTE COMMAND', content:':: PATCH-1 FRAME CAPTURE\n:: Queues SYSTEM.Capture_frame_PNG and exports the next frame.' },
    { name:'capture_system_png.cmd', type:'command-btn', path:'System/Commands', actionText:'EXECUTE COMMAND', content:':: PATCH-1 SYSTEM PNG CAPTURE\n:: Exports a 512 x 512 status and effect snapshot.' },
    { name:'record_video.cmd', type:'command-btn', path:'System/Commands', actionText:'EXECUTE COMMAND', content:':: PATCH-1 VIDEO RECORDING\n:: Starts or stops SYSTEM.REC_VIDEO when the browser supports captureStream and MediaRecorder.' },
    { name:'storage_allocation.txt', type:'infoText', path:'System/Storage', actionText:'PRINT TO TERMINAL', content:'CIB-OS VIRTUAL STORAGE ALLOCATION\nFILE SECTOR: 512 B\nDIRECTORY SIZE: NOT CHARGED\nFILE ALLOCATION: ceil(UTF-8 payload bytes / 512) × 512; zero-byte payloads use zero data sectors.\nDISPLAY: whole KB rounded up; no +B remainder is shown.\nTEMP: volatile buffers are excluded from persistent allocation totals.' },
  ];
  var PATCH1_DEFERRED_SYSTEM_ARTIFACTS = [
    {name:'grid_floor.sys',path:'System',type:'system',description:'Optional PATCH-1 cyber-grid floor render module.'},
    {name:'analog_noise.sys',path:'System',type:'system',description:'Optional PATCH-1 analog-noise rendering module.'},
    {name:'crt_lens.sys',path:'System',type:'system',description:'Optional PATCH-1 CRT lens rendering module.'},
    {name:'raster_scan.sys',path:'System',type:'system',description:'Optional PATCH-1 raster-scan rendering module.'},
    {name:'vsync_generator.sys',path:'System',type:'system',description:'Optional PATCH-1 vertical-sync display module.'},
    {name:'flicker_modulator.sys',path:'System',type:'system',description:'Optional PATCH-1 phosphor-flicker display module.'},
    {name:'crt_beam_driver.sys',path:'System/Drivers',type:'driver',description:'Optional PATCH-1 CRT beam driver.'},
    {name:'viewport_renderer.sys',path:'System/Render',type:'render-file',description:'Optional PATCH-1 viewport renderer.'},
    {name:'rasterizer.sys',path:'System/Render',type:'render-file',description:'Optional PATCH-1 software rasterizer.'},
    {name:'soft_3d_renderer.sys',path:'System/Render',type:'render-file',description:'Optional PATCH-1 software 3D renderer.'}
  ];
  var PATCH_REMOVABLE_COMPONENTS = [
    { id:'grid-floor', label:'Grid floor', description:'Optional virtual cyber-grid floor resource.', files:[{name:'grid_floor.sys',path:'System'}] },
    { id:'analog-noise', label:'Analog noise', description:'Optional CRT analog-noise resource.', files:[{name:'analog_noise.sys',path:'System'}] },
    { id:'crt-lens', label:'CRT lens', description:'Optional CRT lens rendering resource.', files:[{name:'crt_lens.sys',path:'System'}] },
    { id:'raster-scan', label:'Raster scan', description:'Optional raster-scan display resource.', files:[{name:'raster_scan.sys',path:'System'}] },
    { id:'vsync-generator', label:'VSync generator', description:'Optional vertical-sync display resource.', files:[{name:'vsync_generator.sys',path:'System'}] },
    { id:'flicker-modulator', label:'Flicker modulator', description:'Optional phosphor-flicker display resource.', files:[{name:'flicker_modulator.sys',path:'System'}] },
    { id:'crt-beam-driver', label:'CRT beam driver', description:'Optional CRT beam driver resource.', files:[{name:'crt_beam_driver.sys',path:'System/Drivers'}] },
    { id:'viewport-renderer', label:'Viewport renderer', description:'Optional software viewport renderer resource.', files:[{name:'viewport_renderer.sys',path:'System/Render'}] },
    { id:'rasterizer', label:'Software rasterizer', description:'Optional software rasterizer resource.', files:[{name:'rasterizer.sys',path:'System/Render'}] },
    { id:'soft-3d-renderer', label:'Software 3D renderer', description:'Optional software 3D renderer resource.', files:[{name:'soft_3d_renderer.sys',path:'System/Render'}] },
    { id:'vignette-core', label:'Vignette core', description:'Optional screen and export vignette resource.', files:[{name:'vignette_core.glsl',path:'System/Render'}] },
    { id:'gpu-monitor', label:'GPU monitor', description:'Simulated GPU estimate driver resource.', files:[{name:'gpu_monitor.sys',path:'System/Drivers'}] },
    { id:'lens-optics', label:'Lens optics', description:'CRT lens optics driver resource.', files:[{name:'lens_optics.sys',path:'System/Drivers'}] },
    { id:'audio-profiles', label:'Audio profiles', description:'PATCH-1 interface and lifecycle audio profile resource.', files:[{name:'audio_sfx_profiles.dat',path:'System/Audio'}] },
    { id:'panels-control', label:'Panels control', description:'Inline panel controls configuration resource.', files:[{name:'panels_control.json',path:'System/Interface'}] }
  ];
  var patchRemovedComponentMemory = [];
  function normalizePatchComponentIds(ids) {
    var values = Array.isArray(ids) ? ids : [];
    return PATCH_REMOVABLE_COMPONENTS.map(function(component) { return component.id; }).filter(function(id,index,all) {
      return values.indexOf(id) !== -1 && all.indexOf(id) === index;
    });
  }
  function getRemovedPatchComponentIds() {
    var parsed = null;
    try { parsed = JSON.parse(safeStorageGet('CIB-OS_ui_settings') || '{}'); } catch(e) { parsed = null; }
    if (parsed && Array.isArray(parsed.removedPatchComponents)) patchRemovedComponentMemory = normalizePatchComponentIds(parsed.removedPatchComponents);
    return patchRemovedComponentMemory.slice();
  }
  function writeRemovedPatchComponentIds(ids) {
    var parsed = null;
    try { parsed = JSON.parse(safeStorageGet('CIB-OS_ui_settings') || '{}'); } catch(e) { parsed = null; }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) parsed = {};
    patchRemovedComponentMemory = normalizePatchComponentIds(ids);
    parsed.removedPatchComponents = patchRemovedComponentMemory.slice();
    return safeStorageSet('CIB-OS_ui_settings',JSON.stringify(parsed));
  }
  function getPatchComponentForFile(name,path) {
    return PATCH_REMOVABLE_COMPONENTS.filter(function(component) {
      return component.files.some(function(file) { return file.name === name && file.path === path; });
    })[0] || null;
  }
  function isPatchComponentRemoved(name,path,removedIds) {
    var component = getPatchComponentForFile(name,path);
    var removed = Array.isArray(removedIds) ? removedIds : getRemovedPatchComponentIds();
    return !!(component && removed.indexOf(component.id) !== -1);
  }
  function getPatchComponentInventory() {
    var files = getFiles(), removed = getRemovedPatchComponentIds();
    return PATCH_REMOVABLE_COMPONENTS.map(function(component) {
      var resources = component.files.map(function(ref) {
        var file = files.filter(function(item) { return item && item.name === ref.name && item.path === ref.path; })[0] || null;
        return {name:ref.name,path:ref.path,exists:!!file,size:file && file.size ? String(file.size) : '0 Byte'};
      });
      return {id:component.id,label:component.label,description:component.description,files:resources,
        installed:resources.every(function(file) { return file.exists; }) && removed.indexOf(component.id) === -1,
        removed:removed.indexOf(component.id) !== -1};
    });
  }
  function ensurePatchDeferredSystemFiles(files) {
    files = Array.isArray(files) ? files : getFiles();
    var removed = getRemovedPatchComponentIds();
    PATCH1_DEFERRED_SYSTEM_ARTIFACTS.forEach(function(record) {
      if (isPatchComponentRemoved(record.name,record.path,removed)) {
        for (var removedIndex = files.length - 1; removedIndex >= 0; removedIndex--) {
          if (files[removedIndex] && files[removedIndex].name === record.name && files[removedIndex].path === record.path) files.splice(removedIndex,1);
        }
        return;
      }
      var file = files.filter(function(item) { return item && item.name === record.name && item.path === record.path; })[0];
      if (!file) { file = { name:record.name }; files.push(file); }
      file.name = record.name; file.path = record.path; file.type = record.type;
      file.icon = record.type === 'driver' ? (root.SVG_FILE_CMD || '') : (record.type === 'render-file' ? (root.SVG_FILE_THM || '') : (root.SVG_FILE_SYS || ''));
      file.date = '2026-08-30'; file.content = record.description; file.actionText = '';
      file._cibBasePayload = record.description; file._cibTargetBytes = virtualArtifactTargetBytes(record.name,'sys');
      file._cibPatchDeferredSystemFile = true;
    });
    return files;
  }
  var PATCH_MODEL_NAMES = ['dodecahedron', 'ring', 'knot', 'mobius'];
  // The four optional meshes are authored and registered only by this companion.
  function meshFacetEdgesFromFaces(faces) {
    var seen = Object.create(null), edges = [];
    (Array.isArray(faces) ? faces : []).forEach(function(face) {
      if (!Array.isArray(face) || face.length < 2) return;
      for (var i = 0; i < face.length; i++) {
        var a = face[i], b = face[(i + 1) % face.length];
        if (!Number.isInteger(a) || !Number.isInteger(b) || a === b) continue;
        var key = Math.min(a, b) + ':' + Math.max(a, b);
        if (!seen[key]) { seen[key] = true; edges.push([a, b]); }
      }
    });
    (Array.isArray(faces) ? faces : []).forEach(function(face) {
      if (!Array.isArray(face) || face.length < 4) return;
      for (var j = 2; j < face.length - 1; j++) {
        var a = face[0], b = face[j];
        var key = Math.min(a, b) + ':' + Math.max(a, b);
        if (!seen[key]) { seen[key] = true; edges.push([a, b]); }
      }
    });
    return edges;
  }
  var generateDodecahedron = function() {
    var phi = (1 + Math.sqrt(5)) / 2, invPhi = 1 / phi, points = [];
    [-1, 1].forEach(function(x) { [-1, 1].forEach(function(y) { [-1, 1].forEach(function(z) { points.push([x, y, z]); }); }); });
    [-1, 1].forEach(function(a) { [-1, 1].forEach(function(b) {
      points.push([0, a * invPhi, b * phi], [a * invPhi, b * phi, 0], [a * phi, 0, b * invPhi]);
    }); });
    var dot = function(a, b) { return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; };
    var sub = function(a, b) { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; };
    var cross = function(a, b) { return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; };
    var norm = function(a) { var m = Math.sqrt(dot(a, a)) || 1; return [a[0]/m, a[1]/m, a[2]/m]; };
    var center = [0, 0, 0];
    points.forEach(function(p) { center[0] += p[0]/points.length; center[1] += p[1]/points.length; center[2] += p[2]/points.length; });
    var facesOut = [], seenFaces = {};
    for (var a = 0; a < points.length; a++) for (var b = a + 1; b < points.length; b++) for (var c = b + 1; c < points.length; c++) {
      var normal = cross(sub(points[b], points[a]), sub(points[c], points[a]));
      if (Math.sqrt(dot(normal, normal)) < 1e-8) continue;
      var plane = dot(normal, points[a]), positive = false, negative = false, coplanar = [];
      for (var p = 0; p < points.length; p++) {
        var distance = dot(normal, points[p]) - plane;
        if (Math.abs(distance) < 1e-7) coplanar.push(p);
        else if (distance > 0) positive = true;
        else negative = true;
        if (positive && negative) break;
      }
      if (positive && negative || coplanar.length !== 5) continue;
      var key = coplanar.slice().sort(function(x, y) { return x-y; }).join(',');
      if (seenFaces[key]) continue;
      seenFaces[key] = true;
      var faceCenter = [0, 0, 0];
      coplanar.forEach(function(index) { faceCenter[0] += points[index][0]/5; faceCenter[1] += points[index][1]/5; faceCenter[2] += points[index][2]/5; });
      normal = norm(normal);
      if (dot(normal, sub(faceCenter, center)) < 0) normal = [-normal[0], -normal[1], -normal[2]];
      var axisU = norm(sub(points[coplanar[0]], faceCenter));
      var axisV = norm(cross(normal, axisU));
      coplanar.sort(function(i1, i2) {
        var p1 = sub(points[i1], faceCenter), p2 = sub(points[i2], faceCenter);
        return Math.atan2(dot(p1, axisV), dot(p1, axisU)) - Math.atan2(dot(p2, axisV), dot(p2, axisU));
      });
      var winding = [0, 0, 0];
      for (var wi = 0; wi < coplanar.length; wi++) {
        var pA = points[coplanar[wi]], pB = points[coplanar[(wi+1)%coplanar.length]];
        winding[0] += (pA[1]-pB[1])*(pA[2]+pB[2]);
        winding[1] += (pA[2]-pB[2])*(pA[0]+pB[0]);
        winding[2] += (pA[0]-pB[0])*(pA[1]+pB[1]);
      }
      if (dot(winding, normal) < 0) coplanar.reverse();
      facesOut.push(coplanar);
    }
    var verticesOut = [];
    points.forEach(function(p) { verticesOut.push(p[0] * 0.72, p[1] * 0.72, p[2] * 0.72); });
    return { vertices: verticesOut, faces: facesOut, edges: meshFacetEdgesFromFaces(facesOut) };
  };
  var generateRing = function() {
    var verticesOut = [], facesOut = [], major = 32, minor = 8, radius = 0.82, tube = 0.095;
    for (var i = 0; i < major; i++) for (var j = 0; j < minor; j++) {
      var a = i * Math.PI * 2 / major, b = j * Math.PI * 2 / minor;
      verticesOut.push((radius + tube * Math.cos(b)) * Math.cos(a), tube * Math.sin(b), (radius + tube * Math.cos(b)) * Math.sin(a));
    }
    for (var i2 = 0; i2 < major; i2++) for (var j2 = 0; j2 < minor; j2++) {
      var c = i2 * minor + j2, n = i2 * minor + (j2+1)%minor;
      var bc = ((i2+1)%major)*minor+j2, bn = ((i2+1)%major)*minor+(j2+1)%minor;
      facesOut.push([c, bc, bn, n]);
    }
    return { vertices: verticesOut, faces: facesOut, edges: meshFacetEdgesFromFaces(facesOut) };
  };
  var generateTorusKnot = function() {
    var verticesOut = [], facesOut = [], segments = 48, sides = 8, tube = 0.13;
    var centerAt = function(t) {
      var radial = 0.58 + 0.19 * Math.cos(3*t);
      return [radial*Math.cos(2*t), 0.48*Math.sin(3*t), radial*Math.sin(2*t)];
    };
    var normalize = function(v) { var m = Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]) || 1; return [v[0]/m,v[1]/m,v[2]/m]; };
    var cross = function(a,b) { return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; };
    for (var i = 0; i < segments; i++) {
      var t = i * Math.PI * 2 / segments, center = centerAt(t);
      var tangent = normalize([centerAt(t+0.002)[0]-centerAt(t-0.002)[0], centerAt(t+0.002)[1]-centerAt(t-0.002)[1], centerAt(t+0.002)[2]-centerAt(t-0.002)[2]]);
      var reference = Math.abs(tangent[1]) > 0.92 ? [1,0,0] : [0,1,0];
      var normal = normalize(cross(tangent, reference)), binormal = normalize(cross(tangent, normal));
      for (var j = 0; j < sides; j++) {
        var b = j * Math.PI * 2 / sides, cs = Math.cos(b)*tube, sn = Math.sin(b)*tube;
        verticesOut.push(center[0]+normal[0]*cs+binormal[0]*sn, center[1]+normal[1]*cs+binormal[1]*sn, center[2]+normal[2]*cs+binormal[2]*sn);
      }
    }
    for (var i2 = 0; i2 < segments; i2++) for (var j2 = 0; j2 < sides; j2++) {
      var c = i2*sides+j2, n=i2*sides+(j2+1)%sides;
      var bc=((i2+1)%segments)*sides+j2, bn=((i2+1)%segments)*sides+(j2+1)%sides;
      facesOut.push([c, bc, bn, n]);
    }
    return { vertices: verticesOut, faces: facesOut, edges: meshFacetEdgesFromFaces(facesOut) };
  };
  var generateMobius = function() {
    var verticesOut = [], facesOut = [], segments = 48, widthSegments = 8, radius = 0.72, halfWidth = 0.27;
    for (var i = 0; i < segments; i++) {
      var u = i * Math.PI * 2 / segments;
      for (var j = 0; j <= widthSegments; j++) {
        var v = (j / widthSegments * 2 - 1) * halfWidth;
        verticesOut.push((radius + v*Math.cos(u/2))*Math.cos(u), v*Math.sin(u/2), (radius + v*Math.cos(u/2))*Math.sin(u));
      }
    }
    for (var i2 = 0; i2 < segments; i2++) for (var j2 = 0; j2 < widthSegments; j2++) {
      var current = i2*(widthSegments+1)+j2, currentNext=current+1;
      if (i2 < segments-1) {
        var next=(i2+1)*(widthSegments+1)+j2, nextNext=next+1;
        facesOut.push([current,next,nextNext,currentNext]);
      } else {
        var seamA=widthSegments-j2, seamB=widthSegments-(j2+1);
        facesOut.push([current,seamA,seamB,currentNext]);
      }
    }
    return { vertices: verticesOut, faces: facesOut, edges: meshFacetEdgesFromFaces(facesOut) };
  };
  var PATCH_MODEL_FACTORIES = {
    dodecahedron:generateDodecahedron,
    ring:generateRing,
    knot:generateTorusKnot,
    mobius:generateMobius
  };
  function ensurePatchModelsRegistered() {
    var registry = root.shapeData || (root.shapeData = {});
    PATCH_MODEL_NAMES.forEach(function(name) {
      if (!registry[name] && PATCH_MODEL_FACTORIES[name]) registry[name] = PATCH_MODEL_FACTORIES[name]();
    });
    var selector = root.document && root.document.getElementById('shape-selector');
    if (selector) PATCH_MODEL_NAMES.forEach(function(name) {
      var exists = Array.prototype.some.call(selector.options, function(option) { return option.value === name; });
      if (!exists) {
        var option = root.document.createElement('option');
        option.value = name;
        option.textContent = ({dodecahedron:'Dodecahedron',ring:'Torus Ring',knot:'Torus Knot',mobius:'Möbius Strip'})[name] || name.charAt(0).toUpperCase() + name.slice(1);
        selector.appendChild(option);
      }
    });
    root.CIB_OS_PATCH_MODEL_NAMES = PATCH_MODEL_NAMES.slice();
    return registry;
  }
  function ensurePatchModelAssets(files) {
    var registry = root.shapeData || {};
    files = Array.isArray(files) ? files : getFiles();
    var updated = [];
    PATCH_MODEL_NAMES.forEach(function(name) {
      var mesh = registry[name];
      if (!mesh || !Array.isArray(mesh.vertices) || mesh.vertices.length < 9 || mesh.vertices.length % 3 ||
          !Array.isArray(mesh.faces) || !mesh.faces.length) return;
      var payload = meshToOBJ(name, mesh);
      var file = files.find(function(item) {
        return item && item.name === name + '.obj' && item.path === 'System/Render';
      });
      if (!file) {
        file = { name:name + '.obj', type:'asset', path:'System/Render' };
        files.push(file);
      }
      file.name = name + '.obj';
      file.type = 'asset';
      file.path = 'System/Render';
      file.icon = root.SVG_FILE_AST || root.SVG_FILE_CMD || '';
      file.size = formatVirtualSize(utf8ByteLength(payload));
      file.date = '2026-08-30';
      file.content = payload;
      file.actionText = 'LOAD 3D MODEL';
      file._cibPatchModel = true;
      updated.push(name);
    });
    return { files:files, models:updated };
  }
  function ensurePatchStorageSector(files) {
    files = Array.isArray(files) ? files : getFiles();
    var name = 'sector_0000.bin', path = 'System/Storage/Sectors';
    var payload = 'CIB-OS PATCH-1 STORAGE SECTOR 0000\nSECTOR SIZE: 512 B\nALLOCATION UNIT: 512-BYTE BLOCK\n'.replace(/\\n/g,'\n');
    while (payload.length < 512) payload += '0';
    payload = payload.slice(0,512);
    var file = files.filter(function(item) { return item && item.name === name && item.path === path; })[0];
    if (!file) { file = { name:name }; files.push(file); }
    file.name = name;
    file.type = 'storage-sector';
    file.path = path;
    file.icon = root.SVG_FILE_DB || root.SVG_FILE_SYS || '';
    file.date = '2026-08-30';
    file.content = payload;
    file.size = '512 B';
    file.actionText = 'INSPECT 512-BYTE SECTOR';
    file._cibPatchStorageSector = true;
    file._cibPatchModule = true;
    file._cibTargetBytes = 512;
    return files;
  }
  function getFiles() {
    if (!Array.isArray(root.fmFiles) && typeof root.generate90Files === 'function') root.fmFiles = root.generate90Files();
    if (!Array.isArray(root.fmFiles)) root.fmFiles = [];
    return root.fmFiles;
  }
  function printPreview(text) {
    var preview = root.document && root.document.getElementById('fm-preview-text');
    if (preview) preview.innerText = text;
  }
  function downloadText(payload, filename, mimeType) {
    var blob = new root.Blob([payload], { type:mimeType || 'text/plain' });
    if (typeof root.downloadBlob === 'function') { root.downloadBlob(blob, filename); return true; }
    try {
      var url = root.URL.createObjectURL(blob), link = root.document.createElement('a');
      link.href = url; link.download = filename; link.click();
      root.setTimeout(function() { root.URL.revokeObjectURL(url); }, 1000);
      return true;
    } catch(e) { return false; }
  }
  var PATCH_THEMES = {
    cyan:{ cssPrim:'#50E8F4', cssDim:'#175B66', cssBg:'rgba(0,25,34,.88)', bodyBg:'#050B13', hue:188 },
    yellow:{ cssPrim:'#FFE35B', cssDim:'#66551B', cssBg:'rgba(32,27,5,.88)', bodyBg:'#0B0A04', hue:52 },
    synth:{ cssPrim:'#FF62D2', cssDim:'#6D285E', cssBg:'rgba(36,7,34,.88)', bodyBg:'#0C0610', hue:310 },
    purple:{ cssPrim:'#BBA2FF', cssDim:'#493C7D', cssBg:'rgba(20,14,43,.88)', bodyBg:'#070711', hue:266 },
    blood:{ cssPrim:'#FF5965', cssDim:'#77252E', cssBg:'rgba(38,7,11,.88)', bodyBg:'#0B0508', hue:2 }
  };
  var PATCH_THEME_LABELS = {cyan:'Cyan Punk',yellow:'Lemon Yellow',synth:'Synth Wave',purple:'Neon Purple',blood:'Blood Red'};
  var BASE_THEME_LABELS = {green:'Hacker Green',white:'Snow White',amber:'Amber Mono',blue:'Oceanic Blue'};
  function themeLabel(key) { return PATCH_THEME_LABELS[key] || BASE_THEME_LABELS[key] || key; }
  var THEME_METHOD_KEYS = {
    hacker_green:'green', snow_white:'white', amber_mono:'amber', oceanic_blue:'blue',
    cyan_punk:'cyan', lemon_yellow:'yellow', synth_wave:'synth', neon_purple:'purple', blood_red:'blood'
  };
  function applyThemeKey(key) {
    var themes = root.themes || (root.themes = {});
    if (PATCH_THEMES[key]) themes[key] = PATCH_THEMES[key];
    var doc = root.document, selector = doc && doc.getElementById('theme-selector');
    if (selector) {
      var exists = Array.prototype.some.call(selector.options, function(option) { return option.value === key; });
      if (!exists) {
        var option = doc.createElement('option'); option.value = key;
        option.textContent = themeLabel(key);
        selector.appendChild(option);
      }
      selector.value = key;
      selector.dispatchEvent(new root.Event('change',{bubbles:true}));
      return true;
    }
    if (typeof root.applyTheme === 'function') { root.applyTheme(key); return true; }
    return false;
  }
  function installThemeAPI() {
    var themes = root.themes || (root.themes = {});
    Object.keys(PATCH_THEMES).forEach(function(key) { themes[key] = PATCH_THEMES[key]; });
    var api = root.THEME && typeof root.THEME === 'object' ? root.THEME : {};
    Object.keys(THEME_METHOD_KEYS).forEach(function(method) {
      api[method] = function() { return applyThemeKey(THEME_METHOD_KEYS[method]); };
    });
    root.THEME = api;
    var selector = root.document && root.document.getElementById('theme-selector');
    if (selector) Object.keys(THEME_METHOD_KEYS).forEach(function(method) {
      var key = THEME_METHOD_KEYS[method];
      var option = Array.prototype.filter.call(selector.options, function(candidate) { return candidate.value === key; })[0];
      if (!option) { option = root.document.createElement('option'); option.value = key; selector.appendChild(option); }
      option.textContent = themeLabel(key);
    });
    return api;
  }
  var PATCH_CONTROL_GROUPS = [
    { title:'GEOMETRY & WORLD', ids:['chkDoubleSided','chkEdgeGlow','chkHorizonLine','chkColorDistortion','fog-toggle','chkVertexIndex','pulse-toggle','chkShadowDepth','face-labels-toggle','rainbow-edges-toggle','invert-toggle'], labels:{chkDoubleSided:'DOUBLE_SIDED_FACES',chkEdgeGlow:'EDGE_GLOW',chkHorizonLine:'HORIZON_LINE',chkColorDistortion:'80S_COLOR_DISTORTION','fog-toggle':'DEPTH_FOG',chkVertexIndex:'VERTEX_INDEX_LABELS','pulse-toggle':'PULSE_SCALE',chkShadowDepth:'SHADOW_DEPTH','face-labels-toggle':'FACE_LABELS','rainbow-edges-toggle':'RAINBOW_EDGES','invert-toggle':'INVERT_COLORS'} },
    { title:'POST PROCESS & EXPORT', ids:['chkMotionBlur','chkHalftoneFx','chkRetroDither','vsync-toggle','lens-toggle','vignette-toggle','render-timestamp-toggle','render-hires-toggle'], labels:{chkMotionBlur:'MOTION_BLUR',chkHalftoneFx:'HALFTONE_FX',chkRetroDither:'RETRO_DITHER','vsync-toggle':'VSYNC_LOSS (ROLL)','lens-toggle':'LENS_DISTORT','vignette-toggle':'VIGNETTE_FX','render-timestamp-toggle':'RENDER_TIMESTAMP','render-hires-toggle':'RENDER_4X_RESOLUTION'} },
    { title:'AUDIO & ACCESSIBILITY', ids:['audio-toggle','audio-reverb-toggle','audio-bitcrush-toggle','chkAudioEcho','cib-patch-audio-sfx'], labels:{'audio-toggle':'SYNTH_ARP_AUDIO','audio-reverb-toggle':'AUDIO_REVERB','audio-bitcrush-toggle':'AUDIO_BITCRUSH',chkAudioEcho:'AUDIO_ECHO','cib-patch-audio-sfx':'PATCH_UI_SOUND_FX'} }
  ];
  var PATCH_FEATURE_ID_MAP = {};
  PATCH_CONTROL_GROUPS.forEach(function(group) {
    Object.keys(group.labels).forEach(function(id) {
      var featureName = String(group.labels[id]).replace(/\s*\([^)]*\)\s*/g,'').trim().toUpperCase();
      // PATCH_UI_SOUND_FX shares the existing master audio checkbox so the
      // pre-patch checkbox inventory and layout remain unchanged.
      PATCH_FEATURE_ID_MAP[featureName] = id === 'cib-patch-audio-sfx' ? 'audio-toggle' : id;
    });
  });
  var PATCH_COMMAND_BUTTONS = {
    'OVERLOAD_CORE(140,200,30)':'btn-explode',
    'TURBO_SPIN(3000)':'btn-spin-fast',
    'SYSTEM.CAPTURE_FRAME_PNG':'btn-render-frame',
    'SYSTEM.CAPTURE_SYSTEM_PNG':'save-text-png',
    'SYSTEM.REC_VIDEO':'btn-rec'
  };
  function normalizePatchName(name) { return String(name || '').replace(/;\s*$/,'').trim().toUpperCase(); }
  function getPatchFeature(name) {
    var key=normalizePatchName(name),id=PATCH_FEATURE_ID_MAP[key],input=id&&root.document&&root.document.getElementById(id);
    if(input)return !!input.checked;
    if(key==='SYSTEM.REC_VIDEO')return !!(root.mediaRecorder&&root.mediaRecorder.state==='recording');
    return undefined;
  }
  function setPatchFeature(name, enabled) {
    var key=normalizePatchName(name),id=PATCH_FEATURE_ID_MAP[key],input=id&&root.document&&root.document.getElementById(id);
    if(input){input.checked=!!enabled;input.dispatchEvent(new root.Event('change',{bubbles:true}));return true;}
    var command=PATCH_COMMAND_BUTTONS[key];
    var shouldRun=enabled!==false||(key==='SYSTEM.REC_VIDEO'&&getPatchFeature(key)===true);
    if(command&&shouldRun){var button=root.document&&root.document.getElementById(command);if(button){button.click();return true;}}
    return !!command;
  }
  function runPatchCommand(name) {
    var key=normalizePatchName(name),id=PATCH_COMMAND_BUTTONS[key],button=id&&root.document&&root.document.getElementById(id);
    if(!button)return false;
    button.click();return true;
  }
  function getPatchFeatureSnapshot() {
    var snapshot={};
    Object.keys(PATCH_FEATURE_ID_MAP).forEach(function(name){snapshot[name]=getPatchFeature(name);});
    Object.keys(PATCH_COMMAND_BUTTONS).forEach(function(name){snapshot[name]=getPatchFeature(name);});
    return snapshot;
  }
  var patchDownloaded = false;
  var patchWorkflowBusy = false;
  var patchDownloadTimer = null;
  var patchInstallTimer = null;
  var patchAudioContext = null;
  var patchAudioMaster = null;
  var gpuTimer = null;
  var patchGridEnabled = false;
  function parseStoredJson(raw, fallback) {
    try {
      var value = JSON.parse(raw || 'null');
      if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    } catch(e) {}
    return fallback === undefined ? {} : fallback;
  }
  function readNamedCookie(name) {
    try {
      var prefix = name + '=';
      var entry = String(root.document.cookie || '').split(';').map(function(item) { return item.trim(); }).filter(function(item) { return item.indexOf(prefix) === 0; })[0];
      return entry ? decodeURIComponent(entry.slice(prefix.length)) : '';
    } catch(e) { return ''; }
  }
  function expireCookie(name) {
    try { root.document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax'; } catch(e) {}
  }
  function readCookieData() {
    var data = parseStoredJson(readNamedCookie(COOKIE_DATA_NAME), null);
    if (!data) data = {};
    var state = data.state && typeof data.state === 'object' && !Array.isArray(data.state) ? data.state : {};
    if (!data.state || typeof data.state !== 'object' || Array.isArray(data.state)) {
      state = Object.assign({}, data);
      delete state.schema; delete state.schemaVersion; delete state.patch; delete state.patch1; delete state.statsFallback;
    }
    return { schema:'CIB-OS cookie data', schemaVersion:1, state:state, patch1:data.patch1 && typeof data.patch1 === 'object' ? data.patch1 : null, statsFallback:data.statsFallback && typeof data.statsFallback === 'object' ? data.statsFallback : null };
  }
  function writeCookieData(data) {
    data = data && typeof data === 'object' ? data : {};
    var record = {
      schema:'CIB-OS cookie data',
      schemaVersion:1,
      state:data.state && typeof data.state === 'object' && !Array.isArray(data.state) ? data.state : {}
    };
    // patch1 is normally kept in CIB-OS_stats; the cookie copy is only a
    // fallback for browsers where localStorage is unavailable.
    if (data.patch1 && typeof data.patch1 === 'object') record.patch1 = data.patch1;
    if (data.statsFallback && typeof data.statsFallback === 'object') record.statsFallback = data.statsFallback;
    try {
      var expires = new Date(Date.now() + 365 * 864e5).toUTCString();
      root.document.cookie = COOKIE_DATA_NAME + '=' + encodeURIComponent(JSON.stringify(record)) + '; expires=' + expires + '; path=/; SameSite=Lax';
      return true;
    } catch(e) { return false; }
  }
  function updateCookieData(mutator) {
    var data = readCookieData();
    if (typeof mutator === 'function') mutator(data);
    return writeCookieData(data);
  }
  function readControlState() {
    return readCookieData().state || {};
  }
  function writeControlState(state) {
    return updateCookieData(function(data) { data.state = state && typeof state === 'object' ? state : {}; });
  }
  function clearControlState() {
    return writeControlState({});
  }
  function readStatsData() {
    var raw = safeStorageGet(STATS_STORAGE_KEY);
    if (raw) {
      var stored = parseStoredJson(raw, null);
      if (stored) return stored;
    }
    var fallback = readCookieData().statsFallback;
    return fallback && typeof fallback === 'object' ? fallback : {};
  }
  function writeStatsData(stats) {
    stats = stats && typeof stats === 'object' && !Array.isArray(stats) ? stats : {};
    stats.schema = 'CIB-OS stats';
    stats.schemaVersion = 1;
    var raw = JSON.stringify(stats);
    if (safeStorageSet(STATS_STORAGE_KEY, raw)) {
      var cookieData = readCookieData();
      if (cookieData.statsFallback) {
        delete cookieData.statsFallback;
        writeCookieData(cookieData);
      }
      return true;
    }
    updateCookieData(function(data) { data.statsFallback = stats; });
    return false;
  }
  function updateStatsData(mutator) {
    var stats = readStatsData();
    if (typeof mutator === 'function') mutator(stats);
    writeStatsData(stats);
    return stats;
  }
  function getStatsFlag(name) {
    var stats = readStatsData();
    return !!(stats.flags && stats.flags[name] === true);
  }
  function setStatsFlag(name, value) {
    updateStatsData(function(stats) {
      stats.flags = stats.flags && typeof stats.flags === 'object' ? stats.flags : {};
      if (value) stats.flags[name] = true;
      else delete stats.flags[name];
    });
  }
  function getPatchState() {
    var stats = readStatsData();
    if (stats.patch1 && typeof stats.patch1 === 'object') return stats.patch1;
    var cookiePatch = readCookieData().patch1;
    return cookiePatch && typeof cookiePatch === 'object' ? cookiePatch : {};
  }
  function savePatchState(patch) {
    patch = Object.assign({ installed:false, version:null, downloaded:false }, patch || {});
    var stats = readStatsData();
    stats.patch1 = patch;
    var savedToStats = writeStatsData(stats);
    if (savedToStats) {
      var cookieData = readCookieData();
      if (cookieData.patch1) {
        delete cookieData.patch1;
        writeCookieData(cookieData);
      }
    }
    return savedToStats;
  }
  function hasUpgradeMarker() {
    var patch = getPatchState();
    return patch.installed === true && patch.version === TARGET_VERSION;
  }
  function setPatchInstalled(version) {
    version = String(version || TARGET_VERSION);
    var patch = Object.assign({}, getPatchState(), { installed:true, version:version, downloaded:true });
    savePatchState(patch);
    root.CIB_OS_PATCH_ADDON_VERSION = version;
    root.CIB_OS_PATCH2_VERSION = version;
    root.patchInstalled = version === TARGET_VERSION;
    return root.patchInstalled;
  }
  function setPatchDownloaded(value) {
    var patch = Object.assign({}, getPatchState(), { downloaded:!!value });
    savePatchState(patch);
    return patch.downloaded;
  }
  function hasDownloadMarker() {
    return getPatchState().downloaded === true;
  }
  function getPatchControlIds() {
    return hasUpgradeMarker() ? PATCH_ADDED_CONTROL_IDS.slice() : [];
  }
  function readStoredSystemVersion() {
    return CURRENT_SYSTEM_VERSION;
  }
  function readStoredPatchVersion() {
    var patch = getPatchState();
    return hasUpgradeMarker() ? (patch.version || TARGET_VERSION) : '';
  }
  function hasCurrentVersionInstalled() {
    return hasUpgradeMarker() && readStoredPatchVersion() === TARGET_VERSION;
  }
  function storeSystemVersion(version) {
    // The host OS version is code-defined and is not duplicated as a storage key.
    return String(version || CURRENT_SYSTEM_VERSION) === CURRENT_SYSTEM_VERSION;
  }
  function storePatchVersion(version) {
    version = String(version || TARGET_VERSION);
    var patch = Object.assign({}, getPatchState(), { version:version });
    savePatchState(patch);
    root.CIB_OS_PATCH_ADDON_VERSION = version;
    return version;
  }
  function filterControlState(source, patchInstalled) {
    source = source && typeof source === 'object' && !Array.isArray(source) ? source : {};
    var allowed = Object.create(null);
    if (root.document) {
      var inputs = root.document.querySelectorAll('#controls input[type="checkbox"]');
      Array.prototype.forEach.call(inputs, function(input) { if (input && input.id) allowed[input.id] = true; });
    }
    if (Array.isArray(root.CIB_OS_BASE_CHECKBOX_IDS)) root.CIB_OS_BASE_CHECKBOX_IDS.forEach(function(id) { allowed[id] = true; });
    if (patchInstalled) PATCH_ADDED_CONTROL_IDS.forEach(function(id) { allowed[id] = true; });
    var result = {};
    Object.keys(source).forEach(function(key) {
      if (allowed[key] || key === 'shape' || key === 'theme' || key === 'renderEdgeDefaultV1') result[key] = source[key];
    });
    return result;
  }
  function migrateLegacyStorage() {
    var stats = readStatsData();
    var data = readCookieData();
    var oldCookieState = parseStoredJson(readNamedCookie('CIB-OS_data'), null);
    var oldSystemVersion = safeStorageGet('CIB-OS_system_version') || readNamedCookie('CIB-OS_system_version');
    var oldPatchVersion = safeStorageGet('CIB-OS_patch_addon_version') || readNamedCookie('CIB-OS_patch_addon_version');
    var legacyInstall = LEGACY_KEYS.install.some(function(key) { return safeStorageGet(key) === '1'; }) ||
      readNamedCookie('CIB-OS_patch2_installed') === '1' || readNamedCookie('CIB-OS_patch1_installed') === '1';
    var legacyDownloaded = LEGACY_KEYS.downloaded.some(function(key) { return safeStorageGet(key) === '1'; }) ||
      readNamedCookie('CIB-OS_patch2_downloaded') === '1' || readNamedCookie('CIB-OS_patch1_downloaded') === '1';
    var priorCookiePatch = data.patch1 || data.patch || {};
    if (data.patch1 || data.patch || data.statsFallback) cookieNeedsWrite = true;
    var patch = Object.assign({ installed:false, version:null, downloaded:false }, priorCookiePatch, stats.patch1 || {});
    var currentCookieRaw = readNamedCookie(COOKIE_DATA_NAME);
    var currentCookieRecord = parseStoredJson(currentCookieRaw, null);
    var cookieNeedsWrite = !currentCookieRecord || currentCookieRecord.schema !== 'CIB-OS cookie data' || !currentCookieRecord.state || typeof currentCookieRecord.state !== 'object';
    if (legacyInstall && patch.installed !== true) {
      patch.installed = true;
      patch.version = oldPatchVersion || (oldSystemVersion === TARGET_VERSION ? oldSystemVersion : TARGET_VERSION);
      cookieNeedsWrite = true;
    }
    if (patch.installed === true && !patch.version) {
      patch.version = oldPatchVersion || TARGET_VERSION;
      cookieNeedsWrite = true;
    }
    if (legacyDownloaded) { patch.downloaded = true; cookieNeedsWrite = true; }
    if (patch.installed === true && patch.version !== TARGET_VERSION) {
      // Preserve a genuine legacy install, but normalize the add-on version.
      patch.version = TARGET_VERSION;
      cookieNeedsWrite = true;
    }
    if (patch.installed !== true) patch.version = null;
    stats.patch1 = patch;
    var stateFromCookie = filterControlState(data.state, patch.installed === true);
    var stateFromOldCookie = filterControlState(oldCookieState, patch.installed === true);
    data.state = Object.assign({}, stateFromOldCookie, stateFromCookie);
    if (oldCookieState) cookieNeedsWrite = true;
    delete data.patch;
    delete data.patch1;
    // Move existing local checkbox state to CIB-OS_ls_data, filtering out
    // controls that are neither part of the HTML base nor an installed add-on.
    var storedState = safeStorageGet(STATE_KEY);
    var legacyStateRaw = LEGACY_KEYS.state.map(safeStorageGet).filter(Boolean)[0] || '';
    if (!storedState && legacyStateRaw) {
      var legacyLocalState = parseStoredJson(legacyStateRaw, null);
      if (legacyLocalState) safeStorageSet(STATE_KEY, JSON.stringify(filterControlState(legacyLocalState, patch.installed === true)));
    } else if (storedState) {
      var currentLocalState = parseStoredJson(storedState, null);
      if (currentLocalState) safeStorageSet(STATE_KEY, JSON.stringify(filterControlState(currentLocalState, patch.installed === true)));
      else safeStorageRemove(STATE_KEY);
    }
    // Preserve legacy BSOD counters for diagnostics; they are historical only.
    // CPU/GPU fault screens are inactive; the host owns the 95% virtual-RAM BSOD threshold.
    var oldBsod = parseStoredJson(safeStorageGet('CIB-OS_bsod2'), null);
    if (oldBsod && !stats.bsod2) stats.bsod2 = oldBsod;
    if (oldBsod && oldBsod.count != null) stats.totalBsod2 = Math.max(Number(stats.totalBsod2) || 0, Number(oldBsod.count) || 0);
    if (oldBsod && oldBsod.last && !stats.lastBsod2) stats.lastBsod2 = oldBsod.last;
    delete stats.recovery; // Retire a stale automatic-recovery marker from older builds.
    stats.flags = stats.flags && typeof stats.flags === 'object' ? stats.flags : {};
    if (safeStorageGet('CIB-OS_pending_update_boot') === '1' || readNamedCookie('CIB-OS_pending_update_boot') === '1') stats.flags.pendingUpdateBoot = true;
    if (safeStorageGet('CIB-OS_pending_reboot_boot') === '1' || readNamedCookie('CIB-OS_pending_reboot_boot') === '1') stats.flags.pendingRebootBoot = true;
    stats.schema = 'CIB-OS stats';
    stats.schemaVersion = 1;
    var statsSaved = writeStatsData(stats);
    if (statsSaved) delete data.statsFallback;
    else data.statsFallback = stats; // aggregate fallback lives in the approved cookie slot
    // Persist the renamed cookie state. Fresh launches get an empty schema so
    // later writers never need the retired CIB-OS_data cookie.
    if (cookieNeedsWrite || !readNamedCookie(COOKIE_DATA_NAME) || oldCookieState) writeCookieData(data);
    if (!safeStorageGet(STATE_KEY) && legacyStateRaw) {
      // A malformed legacy value is discarded rather than copied forward.
      safeStorageRemove(STATE_KEY);
    }
    var legacyStorageKeys = [];
    Object.keys(LEGACY_KEYS).forEach(function(category) { legacyStorageKeys = legacyStorageKeys.concat(LEGACY_KEYS[category]); });
    legacyStorageKeys.forEach(function(key) { safeStorageRemove(key); });
    ['CIB-OS_data','CIB-OS_patch2_installed','CIB-OS_patch1_installed','CIB-OS_patch2_downloaded',
      'CIB-OS_patch1_downloaded','CIB-OS_system_version','CIB-OS_patch_addon_version',
      'CIB-OS_pending_update_boot','CIB-OS_pending_reboot_boot','CIB-OS_recovery']
      .forEach(expireCookie);
    root.CIB_OS_SYSTEM_VERSION = CURRENT_SYSTEM_VERSION;
    root.CIB_OS_RUNTIME_VERSION = patch.installed === true ? TARGET_VERSION : CURRENT_SYSTEM_VERSION;
    root.CIB_OS_PATCH_ADDON_VERSION = patch.installed === true ? patch.version : null;
    root.CIB_OS_PATCH2_VERSION = patch.installed === true ? patch.version : null;
    root.patchInstalled = patch.installed === true && patch.version === TARGET_VERSION;
    return { cookieData:data, stats:stats, migratedInstall:root.patchInstalled };
  }
  function migrateVersionState() {
    var result = migrateLegacyStorage();
    return { systemVersion:CURRENT_SYSTEM_VERSION, patchVersion:readStoredPatchVersion(), stats:result.stats };
  }
  root.CIB_OS_STORAGE_KEYS = {
    cookie:COOKIE_DATA_NAME,
    stats:STATS_STORAGE_KEY,
    userWorkspace:USER_WORKSPACE_STORAGE_KEY,
    localState:STATE_KEY
  };
  root.CIB_OS_STORAGE = {
    keys:root.CIB_OS_STORAGE_KEYS,
    readCookieData:readCookieData,
    writeCookieData:writeCookieData,
    readControlState:readControlState,
    writeControlState:writeControlState,
    clearControlState:clearControlState,
    readStats:readStatsData,
    writeStats:writeStatsData,
    updateStats:updateStatsData,
    getStatsFlag:getStatsFlag,
    setStatsFlag:setStatsFlag,
    getPatchState:getPatchState,
    isPatchInstalled:hasUpgradeMarker,
    readSystemVersion:readStoredSystemVersion,
    readAddonVersion:readStoredPatchVersion,
    setPatchInstalled:setPatchInstalled,
    setPatchDownloaded:setPatchDownloaded,
    isPatchDownloaded:hasDownloadMarker,
    migrateLegacyStorage:migrateLegacyStorage
  };
  function injectPatchStyles() {
    if (!root.document || root.document.getElementById('cib-os-patch-styles')) return;
    var style = root.document.createElement('style');
    style.id = 'cib-os-patch-styles';
    style.textContent = [
      '#gpu-readout{display:block;margin-top:2px}',
      '#gpu-readout[hidden],.cib-stat-readout-row[hidden]{display:none!important}',
      '#rec-indicator{display:none;position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:99999;padding:5px 10px;border:1px solid #f44;background:rgba(50,0,0,.92);color:#f66;font:700 12px monospace;letter-spacing:2px;pointer-events:none;animation:cib-rec-pulse .8s infinite}',
      '@keyframes cib-rec-pulse{50%{opacity:.35}}',
      '#cib-mobile-actions-toggle{display:none}',
      '#cib-mobile-actions-toggle[hidden],#cib-mobile-actions-panel>button[hidden]{display:none!important}',
      '#cib-mobile-actions-panel{display:contents}',
      '#cib-mobile-actions-panel>button{position:static;min-width:44px;min-height:42px;padding:8px 10px;font-size:12px;line-height:1.2;white-space:nowrap}',
      '#gpu-value.gpu-warning{color:#ffb84c;text-shadow:0 0 7px #ff9d00}',
      '#gpu-value.gpu-critical{color:#ff4b62;text-shadow:0 0 8px #ff0033;animation:cib-gpu-pulse .55s infinite}',
      '@keyframes cib-gpu-pulse{50%{opacity:.45}}',
      '#cib-about-panel,#cib-settings-panel{border:1px solid var(--prim-dim);background:#070d10;color:var(--prim);font:12px monospace}',
      '.cib-about-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;border-bottom:1px solid var(--prim-dim)}',
      '.cib-about-head h2{margin:0;font-size:16px}',
      '.cib-about-content{padding:12px;overflow:auto;max-height:none;line-height:1.6}',
      '.cib-about-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0}',
      '#cib-panels-inline{position:fixed;z-index:900;left:50%;top:58px;bottom:10px;transform:translateX(-50%);width:min(1080px,calc(100vw - 24px));padding:10px;border:1px solid var(--prim);background:rgba(0,0,0,.97);color:var(--prim);font:11px monospace;box-shadow:0 0 18px var(--prim);display:flex;flex-direction:column;gap:8px;overflow:hidden}',
      '#cib-panels-inline[hidden]{display:none!important}',
      '.cib-inline-panels-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:6px;border-bottom:1px solid var(--prim-dim)}.cib-inline-panels-head h2{margin:0;font-size:13px}',
      '#cib-panels-inline-content{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}',
      '#cib-panels-inline-content>.cib-inline-panel{display:none!important;position:static!important;top:auto!important;left:auto!important;right:auto!important;bottom:auto!important;transform:none!important;z-index:auto!important;width:100%!important;max-width:none!important;height:auto!important;max-height:none!important;min-width:0!important;margin:0!important;box-shadow:none!important}',
      '#cib-panels-inline-content>.cib-inline-panel.cib-inline-panel-active{display:block!important}',
      '#cib-panels-inline-content>#file-manager-panel.cib-inline-panel-active{display:flex!important;flex-direction:column!important;height:100%!important;overflow:hidden!important;padding:8px!important}',
      '#cib-panels-inline-content>#file-manager-panel.cib-inline-panel-active .fm-container{height:auto!important;flex:1 1 auto;min-height:0}',
      '#cib-panels-inline-content>#patches-panel.cib-inline-panel-active,#cib-panels-inline-content>#stats-panel.cib-inline-panel-active,#cib-panels-inline-content>#cib-about-panel.cib-inline-panel-active,#cib-panels-inline-content>#cib-settings-panel.cib-inline-panel-active{max-height:100%!important;overflow:auto!important;padding:8px!important}',
      '.cib-settings-panel{display:flex;flex-direction:column;gap:12px;padding:12px!important}',
      '.cib-settings-heading h3{margin:0 0 5px;font-size:15px;letter-spacing:.08em}',
      '.cib-settings-heading p{margin:0;max-width:70ch;font-size:10px;line-height:1.55;opacity:.78}',
      '.cib-settings-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0;padding:10px;border:1px solid var(--prim-dim)}',
      '.cib-settings-list legend{padding:0 6px;color:var(--prim-dim);font-size:9px;letter-spacing:.1em}',
      '.cib-setting-card{display:flex;align-items:center;gap:10px;min-height:54px;padding:8px;border:1px solid var(--prim-dim);background:rgba(255,255,255,.025);cursor:pointer}',
      '.cib-setting-card:hover,.cib-setting-card:focus-within{border-color:var(--prim);background:var(--prim-bg)}',
      '.cib-setting-card input{flex:0 0 auto;width:18px;height:18px;accent-color:var(--prim)}',
      '.cib-setting-copy{display:flex;flex-direction:column;gap:3px;min-width:0}',
      '.cib-setting-copy strong{font-size:10px;letter-spacing:.045em}',
      '.cib-setting-copy small{font-size:9px;line-height:1.4;opacity:.72}',
      '#cib-settings-status{min-height:1.4em;font-size:9px;opacity:.76}',
      '#cib-settings-reset{align-self:flex-start;min-height:34px;padding:6px 10px}',
      '.cib-inline-settings-action{margin-left:auto;min-height:30px;padding:4px 8px;font:9px monospace;white-space:nowrap}',
      '.cib-patch-components{display:flex;flex-direction:column;gap:7px;min-width:0;margin:0;padding:10px;border:1px solid var(--prim-dim)}.cib-patch-components legend{padding:0 6px;color:var(--prim-dim);font-size:9px;letter-spacing:.08em}',
      '.cib-component-intro{margin:0;font-size:9px;line-height:1.45;opacity:.76}',
      '.cib-component-list{display:grid;grid-template-columns:minmax(0,1fr);gap:5px;max-height:260px;min-height:0;overflow:auto;overscroll-behavior:contain}',
      '.cib-component-row{display:flex;align-items:flex-start;gap:8px;min-width:0;padding:7px;border:1px solid var(--prim-dim);background:rgba(255,255,255,.025);cursor:pointer}',
      '.cib-component-row:hover,.cib-component-row:focus-within{border-color:var(--prim);background:var(--prim-bg)}.cib-component-row>input{flex:0 0 auto;width:16px;height:16px;margin:2px 0 0;accent-color:var(--prim)}',
      '.cib-component-copy{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}',
      '.cib-component-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;font-size:9px}.cib-component-heading strong{font-size:9px;letter-spacing:.04em}',
      '.cib-component-state{flex:0 0 auto;color:#9ae6b4;font-size:8px}.cib-component-state.is-removed{color:#fca5a5}',
      '.cib-component-path,.cib-component-description{font-size:8px;line-height:1.35;overflow-wrap:anywhere;opacity:.76}',
      '.cib-component-actions{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.cib-component-actions .fm-btn{min-height:28px;padding:4px 7px;font-size:8px}.cib-component-actions .fm-btn:disabled{opacity:.45;cursor:not-allowed}',
      '#cib-patch-component-status{min-height:1.3em;font-size:8px;line-height:1.4;opacity:.8;overflow-wrap:anywhere}',
      'body.cib-high-contrast{--prim-dim:var(--prim);--bg-color:#000}body.cib-high-contrast #top-actions button,body.cib-high-contrast .fm-btn{border-width:2px}',
      'body.cib-reduced-motion *,body.cib-reduced-motion *::before,body.cib-reduced-motion *::after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}',
      'body.cib-compact-ui #top-actions button,body.cib-compact-ui .fm-btn{min-height:30px;padding:4px 7px}body.cib-compact-ui #cib-panels-inline{gap:5px;padding:7px}',
      '@media(max-width:600px){#top-actions{top:max(8px,env(safe-area-inset-top));right:max(8px,env(safe-area-inset-right));left:auto;bottom:auto;width:auto;max-width:calc(100vw - 16px);display:block}body:not(.cib-patch-panels) #top-actions{display:grid!important;grid-template-columns:repeat(2,max-content);grid-template-rows:auto auto;justify-content:end;align-items:start;gap:4px}#top-actions>#cib-mobile-actions-toggle{display:inline-flex;align-items:center;justify-content:center;min-width:64px;min-height:34px;padding:3px 4px;font:8px monospace}#cib-mobile-actions-panel{display:none;position:absolute;top:calc(100% + 5px);right:0;flex-direction:column;gap:4px;width:min(180px,calc(100vw - 16px));max-height:calc(100dvh - 60px);overflow:auto;padding:5px;border:1px solid var(--prim);background:var(--bg-color);box-shadow:0 4px 15px rgba(0,0,0,.5)}#cib-mobile-actions-panel.is-open{display:flex}#cib-mobile-actions-panel>button{width:100%;min-width:0;min-height:34px;padding:5px 7px;font-size:9px;line-height:1.25;text-align:left}#cib-mobile-actions-panel>button:focus-visible,#cib-mobile-actions-toggle:focus-visible{outline:2px solid var(--prim);outline-offset:2px}#cib-panels-inline{left:6px;right:6px;top:56px;bottom:6px;transform:none;width:auto;padding:7px}.cib-settings-list{grid-template-columns:1fr}}',
      '.cib-about-component{padding:10px;border:1px solid var(--prim-dim);background:rgba(255,255,255,.035)}',
      '.cib-about-component b{display:block;margin-bottom:4px}',
      '#cib-fm-grid{display:none;flex:0 0 45%;width:auto;min-width:0;min-height:0;overflow:auto;grid-template-columns:repeat(auto-fit,minmax(min(100%,112px),1fr));align-content:start;align-items:start;gap:6px;padding:2px 6px 8px}',
      '#file-manager-panel.cib-fm-grid-mode .fm-container{display:grid!important;grid-template-columns:minmax(0,1.1fr) minmax(220px,.9fr);grid-template-rows:minmax(0,1fr);align-items:stretch;gap:8px}',
      '#file-manager-panel.cib-fm-grid-mode .fm-list{display:none!important}',
      '#file-manager-panel.cib-fm-grid-mode #cib-fm-grid{display:grid;grid-column:1;grid-row:1;flex:none;width:auto;height:100%;min-width:0;min-height:0}',
      '#file-manager-panel.cib-fm-grid-mode .fm-preview{grid-column:2;grid-row:1;width:auto;min-width:0;min-height:0;max-height:none}',
      '@media(max-width:760px){#file-manager-panel.cib-fm-grid-mode .fm-container{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,42%) minmax(0,58%)}#file-manager-panel.cib-fm-grid-mode #cib-fm-grid{grid-column:1;grid-row:1;grid-template-columns:repeat(auto-fit,minmax(min(100%,104px),1fr))}#file-manager-panel.cib-fm-grid-mode .fm-preview{grid-column:1;grid-row:2}}',
      '.cib-fm-grid-card{display:flex;width:100%;min-width:0;min-height:0;aspect-ratio:1/1;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:6px;border:1px solid var(--prim-dim);background:transparent;color:var(--prim);text-align:center;font:8px monospace;overflow:hidden}',
      '.cib-fm-grid-card>span:first-child{display:flex;align-items:center;justify-content:center;max-width:100%;max-height:38%;overflow:hidden}',
      '.cib-fm-grid-card>span:first-child svg{width:20px;height:20px;max-width:100%;max-height:100%}',
      '.cib-fm-grid-card:hover{background:var(--prim-bg);border-color:var(--prim)}.cib-fm-grid-card.is-selected{background:var(--prim);border-color:var(--prim);color:#000}',
      '.cib-fm-grid-name{display:block;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:normal}',
      '.cib-fm-grid-meta{display:block;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:8px;opacity:.72}',
      '#cib-fm-view-toggle{padding:4px 8px;font:9px monospace;white-space:nowrap}',
      '#cib-user-write-tools{display:flex;flex-direction:column;gap:5px;min-width:0;border-top:1px solid var(--prim-dim);padding-top:6px}',
      '.cib-fm-write-heading{display:flex;align-items:center;justify-content:space-between;gap:5px;flex-wrap:wrap}',
      '.cib-fm-write-label{font-size:8px;line-height:1.35;opacity:.82}',
      '.cib-fm-write-buttons{display:flex;align-items:center;gap:4px;flex-wrap:wrap}',
      '.cib-fm-write-buttons>.fm-btn{min-height:27px;padding:3px 6px}',
      '#cib-fm-write-directory{max-width:150px;min-width:82px;background:#000;color:var(--prim);border:1px solid var(--prim-dim);font:8px monospace;padding:3px}',
      '#cib-fm-new-name{width:100%;min-height:27px;background:#020704;color:var(--prim);border:1px solid var(--prim-dim);padding:4px 6px;font:9px monospace}',
      '#cib-fm-new-name::placeholder{color:var(--prim);opacity:.48}',
      '#cib-fm-editor{width:100%;min-height:70px;height:112px;max-height:20dvh;resize:vertical;background:#020704;color:var(--prim);border:1px solid var(--prim-dim);padding:6px;font:9px/1.45 monospace;white-space:pre;overflow:auto}',
      '#cib-fm-write-status{font-size:8px;line-height:1.4;opacity:.8;overflow-wrap:anywhere}',
      '#cib-user-write-tools [hidden]{display:none!important}',
      '@media(max-width:760px){#cib-fm-grid{gap:5px}.cib-fm-grid-card{min-height:0;padding:5px;font-size:8px}}',
      '@media(max-width:380px){.cib-about-grid{grid-template-columns:1fr}}',
      '@media(max-width:600px){#top-actions>#about-system-btn{min-height:36px;font-size:9px;padding:5px 6px}}',
      '@media(max-width:600px){.cib-fm-write-heading{align-items:flex-start;flex-direction:column}.cib-fm-write-buttons{width:100%}#cib-fm-write-directory{flex:1 1 100px;max-width:none}#cib-fm-editor{height:90px;max-height:16dvh}}'
    ].join('\n');
    root.document.head.appendChild(style);
  }
  function refreshThemeButtonState() {
    var selector = root.document && root.document.getElementById('theme-selector');
    if (!selector) return;
    root.document.querySelectorAll('[data-cib-theme]').forEach(function(button) {
      var active = button.dataset.cibTheme === selector.value;
      button.setAttribute('aria-pressed',String(active));
      button.classList.toggle('is-active',active);
    });
  }
  function installPatchControls() {
    if (!root.document) return false;
    installThemeAPI();
    var selector = root.document.getElementById('theme-selector');
    if (selector) Object.keys(PATCH_THEME_LABELS).forEach(function(key) {
      var exists = Array.prototype.some.call(selector.options, function(option) { return option.value === key; });
      if (!exists) { var option = root.document.createElement('option'); option.value = key; option.textContent = PATCH_THEME_LABELS[key]; selector.appendChild(option); }
    });
    ensurePatchModelsRegistered();
    refreshThemeButtonState();
    PATCH_CHECKBOX_GROUPS.forEach(function(group) {
      var checkboxMount = root.document.getElementById(group.mount) || root.document.getElementById('patch-checkbox-mount') || root.document.getElementById('controls');
      if (!checkboxMount) throw new Error('Main checkbox mount is missing for ' + group.key);
      var groupNode = checkboxMount.querySelector('[data-cib-patch-checkbox-group="' + group.key + '"]');
      var oldPatchHeading = checkboxMount.querySelector('[data-cib-patch-group-title="' + group.key + '"]');
      if (oldPatchHeading) oldPatchHeading.remove();
      if (!groupNode) {
        groupNode = root.document.createElement('div');
        groupNode.className = 'cib-patch-checkbox-group';
        groupNode.setAttribute('data-cib-patch-checkbox-group', group.key);
        // The mount slot is already inside the original category; do not add a
        // new PATCH-1 heading or a duplicate category label.
        checkboxMount.appendChild(groupNode);
      }
      group.controls.forEach(function(control) {
        var id = control.inputId || control.id;
        var input = root.document.getElementById(id);
        var labelNode = input && input.closest ? input.closest('label') : null;
        if (!input) {
          labelNode = root.document.createElement('label');
          labelNode.className = 'cb-label cib-patch-checkbox';
          input = root.document.createElement('input');
          input.type = 'checkbox';
          input.id = id;
          input.checked = control.defaultChecked === true;
          var box = root.document.createElement('span');
          box.className = 'cb-box';
          labelNode.appendChild(input);
          labelNode.appendChild(box);
          labelNode.appendChild(root.document.createTextNode(control.label));
          groupNode.appendChild(labelNode);
        } else {
          // Re-installation must preserve the user's current choice exactly.
          // Defaults apply only when a control is first created above.
          if (labelNode && !labelNode.classList.contains('cib-patch-checkbox')) labelNode.classList.add('cib-patch-checkbox');
        }
        input.setAttribute('data-cib-patch-control','true');
        if (id === 'chkSaveToLocalStorage' && !input._cibPatch1Bound) {
          input._cibPatch1Bound = true;
          input.addEventListener('change', function() {
            term('>> SAVE_STATE_TO_LS SET TO ' + (input.checked ? 'ON' : 'OFF') + ' <<');
            if (typeof root.playUIBeepAuto === 'function') root.playUIBeepAuto();
            if (typeof root.CIB_OS_UPDATE_CPU_WORKLOAD === 'function') root.CIB_OS_UPDATE_CPU_WORKLOAD();
            if (typeof root.saveCookies === 'function') root.saveCookies(); else fallbackSave(input);
            if (!input.checked) safeStorageRemove(STATE_KEY);
          });
        }
      });
    });
    var registration;
    if (typeof root.CIB_OS_REGISTER_PATCH_CHECKBOXES === 'function') {
      registration = root.CIB_OS_REGISTER_PATCH_CHECKBOXES(PATCH_ADDED_CONTROL_IDS, PATCH_EFFECT_CONTROL_IDS);
      if (registration.rejected.length) throw new Error('PATCH checkboxes could not join the main registry: ' + registration.rejected.join(','));
    } else {
      var fallbackIds = Array.isArray(root.CHECKBOX_IDS) ? root.CHECKBOX_IDS : (root.CHECKBOX_IDS = []);
      PATCH_ADDED_CONTROL_IDS.forEach(function(id) { if (fallbackIds.indexOf(id) === -1) fallbackIds.push(id); });
      var fallbackEffects = Array.isArray(root.ALL_EFFECT_IDS) ? root.ALL_EFFECT_IDS : (root.ALL_EFFECT_IDS = []);
      PATCH_EFFECT_CONTROL_IDS.forEach(function(id) { if (fallbackEffects.indexOf(id) === -1) fallbackEffects.push(id); });
    }
    PATCH_BUTTON_GROUPS.forEach(function(group) {
      var mount = root.document.getElementById(group.mount);
      var actionGroup = mount && mount.closest ? mount.closest('.button-group') : null;
      if (!actionGroup) {
        // Compatibility fallback for an older host copy: reuse its existing mount
        // as an inline button row, without adding another category label.
        actionGroup = mount;
        if (actionGroup) actionGroup.classList.add('button-group');
      }
      if (!actionGroup) return;
      actionGroup.setAttribute('data-cib-action-category',group.mount);
      group.buttons.forEach(function(buttonSpec) {
        var button = root.document.getElementById(buttonSpec.id);
        if (!button) {
          button = root.document.createElement('button');
          button.type = 'button';
          button.id = buttonSpec.id;
          button.textContent = buttonSpec.label;
        }
        var before = buttonSpec.before && root.document.getElementById(buttonSpec.before);
        if (before && before.parentNode === actionGroup) actionGroup.insertBefore(button,before);
        else actionGroup.appendChild(button);
        button.setAttribute('data-cib-patch-action',buttonSpec.file);
      });
      if (mount && mount !== actionGroup && mount.parentNode) mount.remove();
    });
    var recIndicator = root.document.getElementById('rec-indicator');
    if (!recIndicator) {
      recIndicator = root.document.createElement('div');
      recIndicator.id = 'rec-indicator';
      recIndicator.textContent = '● REC';
      root.document.body.appendChild(recIndicator);
    }
    if (typeof root.CIB_OS_REFRESH_PATCH_CONTROL_REFERENCES === 'function') root.CIB_OS_REFRESH_PATCH_CONTROL_REFERENCES();
    if (typeof root.CIB_OS_BIND_PATCH_CHECKBOXES === 'function') root.CIB_OS_BIND_PATCH_CHECKBOXES(PATCH_EFFECT_CONTROL_IDS);
    if (typeof root.CIB_OS_BIND_PATCH_ACTIONS === 'function') root.CIB_OS_BIND_PATCH_ACTIONS(PATCH_ADDED_BUTTON_IDS);
    bindPatchSfxEvents();
    mountCanvasRamStatsAccessibility();
    return true;
  }
  function mountCanvasRamStatsAccessibility() {
    var doc=root.document;
    if(!doc||!doc.getElementById('chkCanvasRamStats'))return false;
    var region=doc.getElementById('cib-canvas-ram-stats-a11y');
    if(!region){
      region=doc.createElement('div');
      region.id='cib-canvas-ram-stats-a11y';
      region.setAttribute('role','status');
      region.setAttribute('aria-live','polite');
      region.setAttribute('aria-atomic','true');
      region.style.cssText='position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0';
      doc.body.appendChild(region);
    }
    return true;
  }
  function ensurePatchThemeFiles(files) {
    files = Array.isArray(files) ? files : getFiles();
    Object.keys(PATCH_THEME_LABELS).forEach(function(key) {
      var method = Object.keys(THEME_METHOD_KEYS).filter(function(name) { return THEME_METHOD_KEYS[name] === key; })[0];
      if (!method) return;
      var file = files.filter(function(item) { return item && item.name === key + '.theme' && item.path === 'System/Render'; })[0];
      var content = JSON.stringify({ theme:key, label:PATCH_THEME_LABELS[key], command:'THEME.' + method + '();' }, null, 2);
      if (!file) { file = { name:key + '.theme', type:'theme', path:'System/Render' }; files.push(file); }
      file.type = 'theme';
      file.icon = root.SVG_FILE_THM || '';
      file.path = 'System/Render';
      file.size = formatVirtualSize(utf8ByteLength(content));
      file.date = '2026-08-30';
      file.content = content;
      file.actionText = 'APPLY THEME';
      file._cibPatchTheme = true;
    });
    return files;
  }
  function ensurePatchCheckboxFiles(files) {
    files = Array.isArray(files) ? files : getFiles();
    var baseIds = Array.isArray(root.CIB_OS_BASE_CHECKBOX_IDS) ? root.CIB_OS_BASE_CHECKBOX_IDS : [];
    var ids = PATCH_ADDED_CONTROL_IDS.filter(function(id) {
      return baseIds.indexOf(id) === -1 && !!(root.document && root.document.getElementById(id));
    });
    var profiles = [];
    ids.forEach(function(id) {
      var name = id + '.cbox';
      var file = files.filter(function(item) { return item && item.name === name; })[0];
      if (!file) { file = { name:name }; files.push(file); }
      var input = root.document && root.document.getElementById(id);
      var labelNode = input && input.closest ? input.closest('label') : null;
      var label = labelNode ? String(labelNode.textContent || '').replace(/\s+/g, ' ').trim() : id;
      var profile = {
        schema:'CIB-OS checkbox control profile',
        release:TARGET_VERSION,
        id:id,
        label:label,
        controlSelector:'#' + id,
        settingsDirectory:'System/Settings/Controls'
      };
      var content = JSON.stringify(profile, null, 2);
      file.name = name;
      file.type = 'control-box';
      file.icon = root.SVG_FILE_SHD || '';
      file.path = 'System/Settings/Controls';
      file.date = '2026-08-30';
      file.content = content;
      file._cibBasePayload = content;
      file._cibMaterializedBytes = 0;
      file._cibMaterializedExtension = '';
      file._cibPatchControlProfile = true;
      file.actionText = 'TOGGLE EFFECT';
      profiles.push({ id:id, file:name, label:label });
    });
    var themeProfiles = Object.keys(PATCH_THEME_LABELS).map(function(key) {
      var method = Object.keys(THEME_METHOD_KEYS).filter(function(name) { return THEME_METHOD_KEYS[name] === key; })[0];
      return { file:key + '.theme', path:'System/Render', label:PATCH_THEME_LABELS[key], command:method ? 'THEME.' + method + '();' : '' };
    });
    var manifestContent = JSON.stringify({
      system:'CIB-OS',
      release:TARGET_VERSION,
      addOnName:'PATCH-1',
      releaseType:'optional-add-on',
      hostSystemVersion:CURRENT_SYSTEM_VERSION,
      replacesHostSystemVersion:false,
      visibleInstalledRuntimeVersion:'CIB-OS v' + TARGET_VERSION,
      storageAllocation:{ sectorBytes:VIRTUAL_SECTOR_BYTES, directoryAllocation:'not charged', fileAllocation:'ceil(UTF-8 payload bytes / 512) * 512', sizeDisplay:'whole KB rounded up; no remainder suffix' },
      checkboxProfiles:{ directory:'System/Settings/Controls', count:profiles.length, files:profiles },
      additionalThemeProfiles:{ directory:'System/Render', count:themeProfiles.length, files:themeProfiles },
      deferredGraphics:{ baseImageExcluded:true, count:PATCH1_DEFERRED_SYSTEM_ARTIFACTS.length, files:PATCH1_DEFERRED_SYSTEM_ARTIFACTS.map(function(file) { return { file:file.name, path:file.path }; }) },
      userWorkspace:{ root:'USER', directories:DEFAULT_USER_DIRECTORIES.slice(), writePolicy:'USER/ is writable; System/ and all non-USER paths are read-only.', folderRenamePolicy:'USER subfolders can be renamed; USER root and the CIB-OS-managed USER/Settings directory cannot be renamed.' },
      relatedFiles:[
        { file:'system_upgrade_10.1.1_BETA-1.txt', path:'System/Updates' },
        { file:'system_release_9.0.15.txt', path:'System/Updates' },
        { file:'boot_logo.txt', path:'System/Boot' },
        { file:'cib-os-logo.svg', path:'System/Boot' },
        { file:'patch1_manifest.txt', path:'Information' },
        { file:'mesh_obj_patch.txt', path:'Information' },
        { file:'about_components.txt', path:'Information' },
        { file:'gpu_monitor.sys', path:'System/Drivers' },
        { file:'lens_optics.sys', path:'System/Drivers' },
        { file:'audio_sfx_profiles.dat', path:'System/Audio' },
        { file:'panels_control.json', path:'System/Interface' },
        { file:'panels_manifest.txt', path:'Information' },
        { file:'canvas_ram_stats_profile.json', path:'System/Settings/Monitoring' },
        { file:'canvas_ram_stats_notes.txt', path:'Information' },
        { file:'vignette_core.glsl', path:'System/Render' },
        { file:'obj_import_profile.cbox', path:'System/Render/OBJ' },
        { file:'mobile_ui_profile.cbox', path:'System/Settings/Mobile' },
        { file:'ram_sampling_profile.cbox', path:'System/Settings/Monitoring' }
      ]
    }, null, 2);
    var manifest = files.filter(function(item) { return item && item.name === 'patch_resource_manifest.json'; })[0];
    if (!manifest) { manifest = { name:'patch_resource_manifest.json' }; files.push(manifest); }
    manifest.type = 'system';
    manifest.icon = root.SVG_FILE_SYS || '';
    manifest.path = 'System/Updates';
    manifest.date = '2026-08-30';
    manifest.size = formatVirtualSize(utf8ByteLength(manifestContent));
    manifest.content = manifestContent;
    manifest.actionText = '';
    manifest._cibPatchModule = true;
    return files;
  }
  var USER_WORKSPACE_MAX_FILE_BYTES = 512 * 1024;
  var USER_WORKSPACE_MAX_BYTES = 4 * 1024 * 1024;
  var DEFAULT_USER_DIRECTORIES = ['USER','USER/Settings','USER/Notes','USER/History','USER/Saved'];
  var userFileManagerState = { selected:null, edit:null };
  function normalizeUserDirectory(path) {
    var raw = String(path || '').replace(/\\/g,'/').replace(/^\/+|\/+$/g,'').replace(/\/+/g,'/');
    if (raw === 'USER') return 'USER';
    var parts = raw.split('/');
    if (parts[0] !== 'USER' || parts.some(function(part) { return !part || part === '.' || part === '..' || /[\u0000-\u001f]/.test(part); })) return '';
    return parts.join('/');
  }
  function normalizeUserFileName(name) {
    name = String(name == null ? '' : name).trim();
    if (!name || name.length > 80 || name === '.' || name === '..' || /[\u0000-\u001f\/\\:*?"<>|]/.test(name)) return '';
    return name;
  }
  function userWorkspaceKey(path, name) {
    var directory = normalizeUserDirectory(path), safeName = normalizeUserFileName(name);
    return directory && safeName ? (directory + '/' + safeName).toLowerCase() : '';
  }
  function readUserWorkspace() {
    try {
      var value = JSON.parse(safeStorageGet(USER_WORKSPACE_STORAGE_KEY) || 'null');
      if (!value || value.version !== 1 || !Array.isArray(value.files) || !Array.isArray(value.directories)) return { version:1, files:[], directories:[], cibOsUserDeletion:{files:[],directories:[]}, cibOsInformation:{overrides:{},deleted:[]} };
      var deletion=value.cibOsUserDeletion, information=value.cibOsInformation;
      return {
        version:1, files:value.files, directories:value.directories,
        cibOsUserDeletion:{ files:deletion && Array.isArray(deletion.files) ? deletion.files : [], directories:deletion && Array.isArray(deletion.directories) ? deletion.directories : [] },
        cibOsInformation:{ overrides:information && information.overrides && typeof information.overrides==='object' ? information.overrides : {}, deleted:information && Array.isArray(information.deleted) ? information.deleted : [] }
      };
    } catch(e) { return { version:1, files:[], directories:[], cibOsUserDeletion:{files:[],directories:[]}, cibOsInformation:{overrides:{},deleted:[]} }; }
  }
  function appendUserDirectory(directories, path) {
    var normalized = normalizeUserDirectory(path);
    if (!normalized) return;
    var parts = normalized.split('/'), current = 'USER';
    if (directories.indexOf(current) === -1) directories.push(current);
    for (var i = 1; i < parts.length; i++) {
      current += '/' + parts[i];
      if (directories.indexOf(current) === -1) directories.push(current);
    }
  }
  function ensureUserWorkspace(files) {
    files = Array.isArray(files) ? files : getFiles();
    var stored = readUserWorkspace(), saved = Object.create(null), present = Object.create(null);
    var directories = ['USER'];
    function isDeletedFile(path,name) { return typeof root.CIB_OS_USER_IS_FILE_DELETED==='function' && root.CIB_OS_USER_IS_FILE_DELETED(path,name); }
    function isDeletedDirectory(path) { return typeof root.CIB_OS_USER_IS_DIRECTORY_DELETED==='function' && root.CIB_OS_USER_IS_DIRECTORY_DELETED(path); }
    stored.directories.forEach(function(path) { if (!isDeletedDirectory(path)) appendUserDirectory(directories,path); });
    stored.files.forEach(function(record) {
      if (!record || typeof record !== 'object') return;
      var path = normalizeUserDirectory(record.path), name = normalizeUserFileName(record.name);
      if (!path || !name || isDeletedFile(path,name) || isDeletedDirectory(path)) return;
      var content = String(record.content == null ? '' : record.content);
      if (utf8ByteLength(content) > USER_WORKSPACE_MAX_FILE_BYTES) return;
      saved[userWorkspaceKey(path,name)] = { path:path, name:name, content:content, settingsUserEdited:record.settingsUserEdited===true };
      appendUserDirectory(directories,path);
    });
    files.forEach(function(file) {
      if (!file || !normalizeUserDirectory(file.path)) return;
      var path = normalizeUserDirectory(file.path), name = normalizeUserFileName(file.name);
      if (!path || !name) return;
      var key = userWorkspaceKey(path,name);
      if (isDeletedFile(path,name) || isDeletedDirectory(path)) { present[key]=true; return; }
      file.path = path; file.name = name; file.type = 'user';
      file.icon = root.SVG_FILE_TXT || ''; file.actionText = '';
      file._cibUserFile = true; file._cibUserWritable = true;
      var override = saved[key];
      if (override) {
        file.content = override.content;
        file._cibSettingsUserEdited = override.settingsUserEdited === true || file._cibSettingsUserEdited === true;
      }
      present[key] = true;
      appendUserDirectory(directories,path);
    });
    Object.keys(saved).forEach(function(key) {
      if (present[key]) return;
      var record = saved[key];
      if (isDeletedFile(record.path,record.name) || isDeletedDirectory(record.path)) return;
      files.push({ name:record.name, type:'user', icon:root.SVG_FILE_TXT || '', path:record.path,
        size:formatVirtualSize(utf8ByteLength(record.content)), date:'2026-08-30', content:record.content,
        actionText:'', _cibUserFile:true, _cibUserWritable:true, _cibUserCustomFile:true,
        _cibSettingsUserEdited:record.settingsUserEdited===true });
      appendUserDirectory(directories,record.path);
    });
    root.CIB_OS_VIRTUAL_DIRECTORIES = directories;
    return files;
  }
  function serializeUserWorkspace(options) {
    options=options&&typeof options==='object'?options:{};
    var files = getFiles().filter(function(file) { return file && normalizeUserDirectory(file.path) && normalizeUserFileName(file.name) && !(typeof root.CIB_OS_USER_IS_FILE_DELETED==='function' && root.CIB_OS_USER_IS_FILE_DELETED(file.path,file.name)) && !(typeof root.CIB_OS_USER_IS_DIRECTORY_DELETED==='function' && root.CIB_OS_USER_IS_DIRECTORY_DELETED(file.path)); });
    var payloadFiles = [], bytes = 0, directories = ['USER'];
    files.forEach(function(file) {
      var path = normalizeUserDirectory(file.path), name = normalizeUserFileName(file.name);
      var content = String(file.content == null ? '' : file.content), size = utf8ByteLength(content);
      bytes += size;
      var payload={ path:path, name:name, content:content };
      if(file._cibSettingsUserEdited===true)payload.settingsUserEdited=true;
      payloadFiles.push(payload);
      appendUserDirectory(directories,path);
    });
    (Array.isArray(root.CIB_OS_VIRTUAL_DIRECTORIES) ? root.CIB_OS_VIRTUAL_DIRECTORIES : []).forEach(function(path) { if (!(typeof root.CIB_OS_USER_IS_DIRECTORY_DELETED==='function' && root.CIB_OS_USER_IS_DIRECTORY_DELETED(path))) appendUserDirectory(directories,path); });
    if (bytes > USER_WORKSPACE_MAX_BYTES) return { ok:false, reason:'USER workspace exceeds the 4 MB limit.', bytes:bytes };
    var prior=readUserWorkspace();
    var deletionState={files:(prior.cibOsUserDeletion.files||[]).slice(),directories:(prior.cibOsUserDeletion.directories||[]).slice()};
    var deletedDirectory=normalizeUserDirectory(options.deletedDirectory);
    if(deletedDirectory){var deletedKey=deletedDirectory.toLowerCase();if(deletionState.directories.indexOf(deletedKey)===-1)deletionState.directories.push(deletedKey);}
    var data = { version:1, files:payloadFiles, directories:directories, cibOsUserDeletion:deletionState, cibOsInformation:prior.cibOsInformation };
    var ok = safeStorageSet(USER_WORKSPACE_STORAGE_KEY,JSON.stringify(data));
    if(ok&&deletedDirectory&&typeof root.CIB_OS_USER_DIRECTORY_DELETED==='function')root.CIB_OS_USER_DIRECTORY_DELETED(deletedDirectory);
    return { ok:ok, reason:ok ? '' : (bytes>USER_WORKSPACE_MAX_BYTES?'USER workspace exceeds the 4 MB persistence limit; changes remain in this session only.':'Browser storage is unavailable; changes remain in this session only.'), bytes:bytes };
  }
  function saveUserWorkspace() { return serializeUserWorkspace().ok; }
  function canWriteUserPath(path) { return !!hasUpgradeMarker() && !!normalizeUserDirectory(path); }
  function findUserFile(path, name) {
    var key = userWorkspaceKey(path,name);
    if (!key) return null;
    return getFiles().filter(function(file) { return file && userWorkspaceKey(file.path,file.name) === key; })[0] || null;
  }
  function createUserFolder(parentPath, folderName) {
    if (!canWriteUserPath(parentPath)) return false;
    var parent = normalizeUserDirectory(parentPath), name = normalizeUserFileName(folderName);
    if (!parent || !name) return false;
    var path = parent + '/' + name;
    if (!normalizeUserDirectory(path)) return false;
    var directories = Array.isArray(root.CIB_OS_VIRTUAL_DIRECTORIES) ? root.CIB_OS_VIRTUAL_DIRECTORIES : (root.CIB_OS_VIRTUAL_DIRECTORIES = ['USER']);
    if (directories.some(function(item) { return normalizeUserDirectory(item) === path; })) return false;
    if (typeof root.CIB_OS_USER_RESTORE_DIRECTORY==='function') root.CIB_OS_USER_RESTORE_DIRECTORY(path);
    appendUserDirectory(directories,path);
    saveUserWorkspace();
    return path;
  }
  function renameUserFolder(path, newFolderName) {
    var oldPath=normalizeUserDirectory(path),name=normalizeUserFileName(newFolderName);
    if(!oldPath||oldPath==='USER'||oldPath.toLowerCase()==='user/settings'||!name||!canWriteUserPath(oldPath))return false;
    var slash=oldPath.lastIndexOf('/'),parent=slash<0?'USER':oldPath.slice(0,slash);
    var newPath=normalizeUserDirectory(parent+'/'+name);
    if(!newPath||newPath==='USER'||newPath===parent)return false;
    if(newPath.toLowerCase()===oldPath.toLowerCase())return {ok:true,path:oldPath,filesMoved:0,persisted:true,unchanged:true};
    if(typeof root.CIB_OS_USER_IS_DIRECTORY_DELETED==='function'&&(root.CIB_OS_USER_IS_DIRECTORY_DELETED(oldPath)||root.CIB_OS_USER_IS_DIRECTORY_DELETED(newPath)))return false;
    var directories=Array.isArray(root.CIB_OS_VIRTUAL_DIRECTORIES)?root.CIB_OS_VIRTUAL_DIRECTORIES:(root.CIB_OS_VIRTUAL_DIRECTORIES=['USER']);
    var files=getFiles();
    var oldPrefix=oldPath+'/',newPrefix=newPath+'/';
    var oldLower=oldPath.toLowerCase(),oldPrefixLower=(oldPath+'/').toLowerCase(),newLower=newPath.toLowerCase(),newPrefixLower=(newPath+'/').toLowerCase();
    var exists=directories.some(function(item){var value=normalizeUserDirectory(item);var lower=value.toLowerCase();return lower===oldLower||lower.indexOf(oldPrefixLower)===0;})||files.some(function(file){var value=file&&normalizeUserDirectory(file.path);var lower=value.toLowerCase();return lower===oldLower||lower.indexOf(oldPrefixLower)===0;});
    if(!exists)return false;
    var nameKey=name.toLowerCase(),parentLower=parent.toLowerCase();
    var pathConflict=directories.some(function(item){var value=normalizeUserDirectory(item);var lower=value.toLowerCase();return lower===newLower||lower.indexOf(newPrefixLower)===0;});
    var fileConflict=files.some(function(file){return file&&normalizeUserDirectory(file.path).toLowerCase()===parentLower&&String(file.name||'').toLowerCase()===nameKey;});
    if(pathConflict||fileConflict)return false;
    var affectedFiles=files.filter(function(file){var value=file&&normalizeUserDirectory(file.path);var lower=value.toLowerCase();return lower===oldLower||lower.indexOf(oldPrefixLower)===0;});
    if(affectedFiles.some(function(file){return !isWritableUserFile(file);}))return false;
    if(affectedFiles.some(function(file){var current=normalizeUserDirectory(file.path);var target=current.toLowerCase()===oldLower?newPath:newPath+current.slice(oldPath.length);return (typeof root.CIB_OS_USER_IS_DIRECTORY_DELETED==='function'&&root.CIB_OS_USER_IS_DIRECTORY_DELETED(target))||(typeof root.CIB_OS_USER_IS_FILE_DELETED==='function'&&root.CIB_OS_USER_IS_FILE_DELETED(target,file.name));}))return false;
    var movedDirectories=directories.map(function(item){var value=normalizeUserDirectory(item);var lower=value.toLowerCase();return lower===oldLower?newPath:(lower.indexOf(oldPrefixLower)===0?newPath+value.slice(oldPath.length):'');}).filter(Boolean);
    affectedFiles.forEach(function(file){
      var current=normalizeUserDirectory(file.path);
      file.path=current.toLowerCase()===oldLower?newPath:newPath+current.slice(oldPath.length);
      file.type='user';file._cibUserFile=true;file._cibUserWritable=true;
    });
    root.CIB_OS_VIRTUAL_DIRECTORIES=directories.filter(function(item){var value=normalizeUserDirectory(item);var lower=value.toLowerCase();return lower!==oldLower&&lower.indexOf(oldPrefixLower)!==0;});
    movedDirectories.forEach(function(value){appendUserDirectory(root.CIB_OS_VIRTUAL_DIRECTORIES,value);});
    appendUserDirectory(root.CIB_OS_VIRTUAL_DIRECTORIES,newPath);
    var result=serializeUserWorkspace({deletedDirectory:oldPath});
    if(typeof root.CIB_OS_SYNC_USER_SETTINGS==='function')root.CIB_OS_SYNC_USER_SETTINGS();
    if(typeof root.refreshSystemImageSize==='function')root.refreshSystemImageSize(getFiles());
    return {ok:true,path:newPath,filesMoved:affectedFiles.length,persisted:!!result.ok,reason:result.reason||''};
  }
  function createUserFile(name, path, content) {
    if (!canWriteUserPath(path)) return false;
    var directory = normalizeUserDirectory(path), safeName = normalizeUserFileName(name);
    if (!directory || !safeName) return false;
    if (findUserFile(directory,safeName)) return false;
    content = String(content == null ? '' : content);
    if (utf8ByteLength(content) > USER_WORKSPACE_MAX_FILE_BYTES) return false;
    var files = getFiles();
    var existingBytes = files.reduce(function(total,item) {
      return total + (item && normalizeUserDirectory(item.path) ? utf8ByteLength(item.content == null ? '' : item.content) : 0);
    },0);
    if (existingBytes + utf8ByteLength(content) > USER_WORKSPACE_MAX_BYTES) return false;
    var file = { name:safeName, type:'user', icon:root.SVG_FILE_TXT || '', path:directory,
      size:formatVirtualSize(utf8ByteLength(content)), date:'2026-08-30', content:content,
      actionText:'', _cibUserFile:true, _cibUserWritable:true, _cibUserCustomFile:true };
    if (typeof root.CIB_OS_USER_RESTORE_DIRECTORY==='function') root.CIB_OS_USER_RESTORE_DIRECTORY(directory);
    if (typeof root.CIB_OS_USER_RESTORE_FILE==='function') root.CIB_OS_USER_RESTORE_FILE(directory,safeName);
    files.push(file);
    appendUserDirectory(root.CIB_OS_VIRTUAL_DIRECTORIES || (root.CIB_OS_VIRTUAL_DIRECTORIES = ['USER']),directory);
    var result = serializeUserWorkspace();
    if (typeof root.refreshSystemImageSize === 'function') root.refreshSystemImageSize(getFiles());
    file._cibUserLastPersisted = !!result.ok;
    return file;
  }
  function updateUserFile(file, content) {
    if (typeof file === 'string') {
      var pathParts = file.split('/'), name = pathParts.pop();
      file = findUserFile(pathParts.join('/'),name);
    }
    if (!file || !canWriteUserPath(file.path) || !normalizeUserFileName(file.name)) return false;
    content = String(content == null ? '' : content);
    if (utf8ByteLength(content) > USER_WORKSPACE_MAX_FILE_BYTES) return false;
    var previous = String(file.content == null ? '' : file.content);
    file.content = content; file.size = formatVirtualSize(utf8ByteLength(content));
    var result = serializeUserWorkspace();
    if (!result.ok && result.bytes > USER_WORKSPACE_MAX_BYTES) {
      file.content = previous; file.size = formatVirtualSize(utf8ByteLength(previous));
      return false;
    }
    file._cibUserFile = true; file._cibUserWritable = true; file._cibUserLastPersisted = !!result.ok;
    if (typeof root.refreshSystemImageSize === 'function') root.refreshSystemImageSize(getFiles());
    return true;
  }
  function deleteUserFile(file) {
    if (typeof file === 'string') {
      var parts=file.split('/'),name=parts.pop();file=findUserFile(parts.join('/'),name);
    }
    if (!isWritableUserFile(file)) return false;
    var files=getFiles(),index=files.indexOf(file);
    if (index===-1) return false;
    if (typeof root.CIB_OS_USER_FILE_DELETED==='function') root.CIB_OS_USER_FILE_DELETED(file);
    files=getFiles();index=files.indexOf(file);
    if (index!==-1) files.splice(index,1);
    if (userFileManagerState.selected===file) userFileManagerState.selected=null;
    if (userFileManagerState.edit && userFileManagerState.edit.file===file) userFileManagerState.edit=null;
    var result=serializeUserWorkspace();
    if (typeof root.refreshSystemImageSize==='function') root.refreshSystemImageSize(getFiles());
    return {ok:true,persisted:!!result.ok};
  }
  function deleteUserFolder(path) {
    var target=normalizeUserDirectory(path);
    if (!target||target==='USER'||!canWriteUserPath(target)) return false;
    var files=getFiles(),directories=Array.isArray(root.CIB_OS_VIRTUAL_DIRECTORIES)?root.CIB_OS_VIRTUAL_DIRECTORIES:[];
    var exists=directories.some(function(item){return normalizeUserDirectory(item)===target;})||files.some(function(file){var p=file&&normalizeUserDirectory(file.path);return p===target||!!(p&&p.indexOf(target+'/')===0);});
    if (!exists) return false;
    if (typeof root.CIB_OS_USER_DIRECTORY_DELETED==='function') root.CIB_OS_USER_DIRECTORY_DELETED(target);
    var affectedFiles=files.filter(function(file){var p=file&&normalizeUserDirectory(file.path);return p===target||!!(p&&p.indexOf(target+'/')===0);});
    var removedCount=affectedFiles.length;
    affectedFiles.forEach(function(file){if(typeof root.CIB_OS_USER_FILE_DELETED==='function')root.CIB_OS_USER_FILE_DELETED(file);});
    files=getFiles();
    for(var i=files.length-1;i>=0;i--){var p=files[i]&&normalizeUserDirectory(files[i].path);if(p===target||!!(p&&p.indexOf(target+'/')===0))files.splice(i,1);}
    root.CIB_OS_VIRTUAL_DIRECTORIES=directories.filter(function(item){var p=normalizeUserDirectory(item);return p!==target&&!(p&&p.indexOf(target+'/')===0);});
    if(userFileManagerState.selected){var selectedPath=normalizeUserDirectory(userFileManagerState.selected.path);if(selectedPath===target||!!(selectedPath&&selectedPath.indexOf(target+'/')===0))userFileManagerState.selected=null;}
    if(userFileManagerState.edit){var editPath=normalizeUserDirectory(userFileManagerState.edit.path);if(editPath===target||!!(editPath&&editPath.indexOf(target+'/')===0))userFileManagerState.edit=null;}
    var result=serializeUserWorkspace();
    if(typeof root.refreshSystemImageSize==='function')root.refreshSystemImageSize(getFiles());
    return {ok:true,filesRemoved:removedCount,persisted:!!result.ok};
  }
  function isWritableUserFile(file) {
    return !!(file && canWriteUserPath(file.path) && normalizeUserFileName(file.name));
  }
  function renderUserFileManagerTools() {
    var doc = root.document, preview = doc && doc.getElementById('fm-file-preview');
    if (!preview) return false;
    var tools = doc.getElementById('cib-user-write-tools');
    if (!tools) {
      tools = doc.createElement('section'); tools.id = 'cib-user-write-tools'; tools.className = 'cib-fm-write-tools';
      var heading = doc.createElement('div'); heading.className = 'cib-fm-write-heading';
      var label = doc.createElement('span'); label.className = 'cib-fm-write-label'; label.textContent = 'USER WORKSPACE · WRITE ACCESS LIMITED TO USER/';
      var controls = doc.createElement('div'); controls.className = 'cib-fm-write-buttons';
      var directory = doc.createElement('select'); directory.id = 'cib-fm-write-directory'; directory.setAttribute('aria-label','Destination directory inside USER');
      var newFile = doc.createElement('button'); newFile.type='button'; newFile.id='cib-fm-new-file'; newFile.className='fm-btn'; newFile.textContent='NEW FILE';
      var newFolder = doc.createElement('button'); newFolder.type='button'; newFolder.id='cib-fm-new-folder'; newFolder.className='fm-btn'; newFolder.textContent='NEW FOLDER';
      var renameFolder = doc.createElement('button'); renameFolder.type='button'; renameFolder.id='cib-fm-rename-folder'; renameFolder.className='fm-btn'; renameFolder.textContent='RENAME FOLDER';
      var deleteFolder = doc.createElement('button'); deleteFolder.type='button'; deleteFolder.id='cib-fm-delete-folder'; deleteFolder.className='fm-btn'; deleteFolder.textContent='DELETE FOLDER';
      controls.appendChild(directory); controls.appendChild(newFile); controls.appendChild(newFolder); controls.appendChild(renameFolder); controls.appendChild(deleteFolder);
      heading.appendChild(label); heading.appendChild(controls); tools.appendChild(heading);
      var fileName = doc.createElement('input'); fileName.type='text'; fileName.id='cib-fm-new-name'; fileName.maxLength=80; fileName.autocomplete='off'; fileName.spellcheck=false; fileName.setAttribute('aria-label','New USER file or folder name'); fileName.placeholder='New file or folder name'; fileName.hidden=true;
      tools.appendChild(fileName);
      var editor = doc.createElement('textarea'); editor.id='cib-fm-editor'; editor.setAttribute('aria-label','Edit USER file content'); editor.placeholder='Select a file under USER/ and choose EDIT FILE.'; editor.hidden=true;
      tools.appendChild(editor);
      var editActions = doc.createElement('div'); editActions.id='cib-fm-edit-actions'; editActions.className='cib-fm-write-buttons'; editActions.hidden=true;
      var edit = doc.createElement('button'); edit.type='button'; edit.id='cib-fm-edit-file'; edit.className='fm-btn'; edit.textContent='EDIT FILE';
      var save = doc.createElement('button'); save.type='button'; save.id='cib-fm-save-file'; save.className='fm-btn'; save.textContent='SAVE FILE';
      var createFolder = doc.createElement('button'); createFolder.type='button'; createFolder.id='cib-fm-confirm-folder'; createFolder.className='fm-btn'; createFolder.textContent='CREATE FOLDER'; createFolder.hidden=true;
      var cancel = doc.createElement('button'); cancel.type='button'; cancel.id='cib-fm-cancel-edit'; cancel.className='fm-btn'; cancel.textContent='CANCEL';
      var deleteFile = doc.createElement('button'); deleteFile.type='button'; deleteFile.id='cib-fm-delete-file'; deleteFile.className='fm-btn'; deleteFile.textContent='DELETE FILE';
      editActions.appendChild(edit); editActions.appendChild(save); editActions.appendChild(createFolder); editActions.appendChild(cancel); editActions.appendChild(deleteFile); tools.appendChild(editActions);
      var status = doc.createElement('div'); status.id='cib-fm-write-status'; status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
      status.textContent='System and non-USER folders are read-only. Create and edit files inside USER/.'; tools.appendChild(status);
      preview.appendChild(tools);
    }
    var directorySelect = doc.getElementById('cib-fm-write-directory');
    var editorNode = doc.getElementById('cib-fm-editor');
    var fileNameNode = doc.getElementById('cib-fm-new-name');
    var createFolderButton = doc.getElementById('cib-fm-confirm-folder');
    var actionsNode = doc.getElementById('cib-fm-edit-actions');
    var editButton = doc.getElementById('cib-fm-edit-file');
    var saveButton = doc.getElementById('cib-fm-save-file');
    var cancelButton = doc.getElementById('cib-fm-cancel-edit');
    var deleteFileButton = doc.getElementById('cib-fm-delete-file');
    var renameFolderButton = doc.getElementById('cib-fm-rename-folder');
    var deleteFolderButton = doc.getElementById('cib-fm-delete-folder');
    var statusNode = doc.getElementById('cib-fm-write-status');
    if (!directorySelect || !editorNode || !fileNameNode || !createFolderButton || !actionsNode || !editButton || !saveButton || !cancelButton || !deleteFileButton || !renameFolderButton || !deleteFolderButton || !statusNode) return false;
    function setStatus(text) { statusNode.textContent = String(text || ''); }
    function refreshDirectories(preferred) {
      var values = ['USER'];
      (Array.isArray(root.CIB_OS_VIRTUAL_DIRECTORIES) ? root.CIB_OS_VIRTUAL_DIRECTORIES : []).forEach(function(path) { if (!(typeof root.CIB_OS_USER_IS_DIRECTORY_DELETED==='function' && root.CIB_OS_USER_IS_DIRECTORY_DELETED(path))) appendUserDirectory(values,path); });
      getFiles().forEach(function(file) { if (file && normalizeUserDirectory(file.path)) appendUserDirectory(values,file.path); });
      values = values.filter(function(path,index,self) { return normalizeUserDirectory(path) && self.indexOf(path) === index; });
      values.sort(function(a,b) { return a === 'USER' ? -1 : (b === 'USER' ? 1 : a.localeCompare(b,undefined,{sensitivity:'base'})); });
      directorySelect.innerHTML = '';
      values.forEach(function(path) { var option=doc.createElement('option');option.value=path;option.textContent=path;directorySelect.appendChild(option); });
      if (preferred && values.indexOf(preferred) !== -1) directorySelect.value = preferred;
      else if (values.indexOf(directorySelect.value) !== -1) directorySelect.value = directorySelect.value;
      else directorySelect.value = 'USER';
    }
    function refreshButtons() {
      var editState = userFileManagerState.edit;
      var editing = !!editState;
      var folderMode = !!(editState && (editState.kind === 'folder' || editState.kind === 'rename-folder'));
      var renameMode = !!(editState && editState.kind === 'rename-folder');
      var nameMode = !!(editState && (editState.kind === 'new' || folderMode));
      var canEdit = isWritableUserFile(userFileManagerState.selected);
      var selectedDirectory=normalizeUserDirectory(directorySelect.value);
      editButton.disabled = editing || !canEdit;
      doc.getElementById('cib-fm-new-file').disabled = editing;
      doc.getElementById('cib-fm-new-folder').disabled = editing;
      renameFolderButton.disabled = editing || !selectedDirectory || selectedDirectory === 'USER' || selectedDirectory.toLowerCase() === 'user/settings';
      renameFolderButton.hidden = editing || !selectedDirectory || selectedDirectory === 'USER';
      renameFolderButton.title = selectedDirectory && selectedDirectory.toLowerCase() === 'user/settings' ? 'USER/Settings is managed by CIB-OS and cannot be renamed.' : 'Rename the selected USER folder';
      renameFolderButton.setAttribute('aria-label',selectedDirectory && selectedDirectory.toLowerCase() === 'user/settings' ? 'USER Settings folder is system managed and cannot be renamed' : 'Rename selected USER folder');
      deleteFolderButton.disabled = editing || !selectedDirectory || selectedDirectory === 'USER';
      directorySelect.disabled = editing;
      fileNameNode.hidden = !nameMode;
      editorNode.hidden = !editing || folderMode;
      actionsNode.hidden = !(editing || canEdit);
      saveButton.hidden = !editing || folderMode;
      createFolderButton.hidden = !folderMode;
      createFolderButton.textContent = renameMode ? 'RENAME FOLDER' : 'CREATE FOLDER';
      cancelButton.hidden = !editing;
      editButton.hidden = editing;
      deleteFileButton.hidden = editing || !canEdit;
      if (!editing && selectedDirectory.toLowerCase() === 'user/settings') setStatus('USER/Settings is managed by CIB-OS and cannot be renamed. Other USER folders are writable.');
      else if (!editing && !canEdit) setStatus('Read-only outside USER/. System files cannot be changed here.');
      else if (!editing && canEdit) setStatus('Selected USER file is writable. Changes are saved locally in this browser.');
    }
    function refreshFileManager() {
      if (typeof root.refreshSystemImageSize === 'function') root.refreshSystemImageSize(getFiles());
      if (typeof root.renderFileManager === 'function') root.renderFileManager();
      if (panelGridActive() && typeof root.CIB_OS_RENDER_FILE_GRID === 'function') root.CIB_OS_RENDER_FILE_GRID();
    }
    function panelGridActive() {
      var panel=doc.getElementById('file-manager-panel');
      return !!(panel && panel.classList.contains('cib-fm-grid-mode'));
    }
    function expandUserDirectory(path) {
      var normalized=normalizeUserDirectory(path);
      if (!normalized) return;
      var parts=normalized.split('/'), current='USER';
      for (var i=0;i<parts.length;i++) {
        if (i>0) current += '/' + parts[i];
        var header=Array.prototype.filter.call(doc.querySelectorAll('#fm-file-list .fm-dir-header'),function(item) { return item.getAttribute('data-path') === current; })[0];
        var child=header && header.nextElementSibling;
        if (header && child && child.classList.contains('fm-dir-content') && !child.classList.contains('open')) header.click();
      }
    }
    function beginEdit() {
      var file=userFileManagerState.selected;
      if (!isWritableUserFile(file)) { setStatus('Read-only: choose a file under USER/.'); return; }
      userFileManagerState.edit={kind:'existing',file:file,path:file.path,name:file.name};
      editorNode.value=String(file.content == null ? '' : file.content);
      saveButton.textContent='SAVE CHANGES';
      refreshButtons(); editorNode.focus(); setStatus('Editing USER/' + (file.path==='USER' ? '' : file.path.slice(5) + '/') + file.name + '. Save or cancel to continue.');
    }
    function startNewFile() {
      if (userFileManagerState.edit) return;
      var path=normalizeUserDirectory(directorySelect.value) || 'USER';
      userFileManagerState.edit={kind:'new',path:path};
      fileNameNode.value=''; fileNameNode.placeholder='New filename (for example: notes.txt)';
      editorNode.value=''; saveButton.textContent='CREATE FILE';
      refreshButtons(); fileNameNode.focus();
      setStatus('Create a file inside ' + path + '/. Only USER/ locations are writable.');
    }
    function startNewFolder() {
      if (userFileManagerState.edit) return;
      var parent=normalizeUserDirectory(directorySelect.value) || 'USER';
      userFileManagerState.edit={kind:'folder',path:parent};
      fileNameNode.value=''; fileNameNode.placeholder='New folder name';
      refreshButtons(); fileNameNode.focus();
      setStatus('Create a folder inside ' + parent + '/. Only USER/ locations are writable.');
    }
    function startRenameFolder() {
      if (userFileManagerState.edit) return;
      var path=normalizeUserDirectory(directorySelect.value);
      if(!path||path==='USER'){setStatus('Choose a folder below USER/ before renaming it.');return;}
      userFileManagerState.edit={kind:'rename-folder',path:path};
      fileNameNode.value=path.split('/').pop();fileNameNode.placeholder='New folder name';
      refreshButtons();fileNameNode.focus();fileNameNode.select();
      setStatus('Rename ' + path + '/. All files and subfolders will stay inside USER/.');
    }
    function confirmNewFolder() {
      var edit=userFileManagerState.edit;
      if (!edit || (edit.kind !== 'folder' && edit.kind !== 'rename-folder')) return;
      var name=normalizeUserFileName(fileNameNode.value);
      if (!name) { setStatus('Invalid folder name. Use up to 80 characters; path separators are not allowed.'); return; }
      if(edit.kind==='rename-folder'){
        var renamed=renameUserFolder(edit.path,name);
        if(!renamed||!renamed.ok){setStatus('Folder was not renamed. Check for an existing folder/file and choose a valid name inside USER/.');return;}
        userFileManagerState.edit=null;
        refreshDirectories(renamed.path);refreshButtons();refreshFileManager();expandUserDirectory(renamed.path);
        if(renamed.unchanged)setStatus('Folder name unchanged.');
        else if(renamed.persisted)setStatus('Renamed folder to '+renamed.path+'/; '+renamed.filesMoved+' file(s) stayed in place and changes were saved locally.');
        else setStatus('Renamed folder to '+renamed.path+'/ for this session; '+renamed.filesMoved+' file(s) stayed in place. '+(renamed.reason||'Browser storage is unavailable.'));
        return;
      }
      var path=createUserFolder(edit.path,name);
      if (!path) { setStatus('Folder not created. Check the name or choose a destination inside USER/.'); return; }
      userFileManagerState.edit=null;
      refreshDirectories(path); refreshButtons(); refreshFileManager(); expandUserDirectory(path);
      setStatus('Created ' + path + '/.');
    }
    function cancelEdit() {
      userFileManagerState.edit=null; fileNameNode.value=''; saveButton.textContent='SAVE FILE'; refreshButtons();
      if (userFileManagerState.selected && typeof root.selectFMFile === 'function') root.selectFMFile(userFileManagerState.selected);
    }
    function saveEdit() {
      var edit=userFileManagerState.edit;
      if (!edit) return;
      var content=String(editorNode.value || ''), bytes=utf8ByteLength(content);
      if (bytes > USER_WORKSPACE_MAX_FILE_BYTES) { setStatus('File is too large: maximum is 512 KB per USER file.'); return; }
      var file;
      if (edit.kind === 'new') {
        var name=normalizeUserFileName(fileNameNode.value);
        if (!name) { setStatus('Invalid filename. Use up to 80 characters; path separators and control characters are not allowed.'); return; }
        if (findUserFile(edit.path,name)) { setStatus('That file already exists in ' + edit.path + '/.'); return; }
        file=createUserFile(name,edit.path,content);
      } else file=updateUserFile(edit.file,content) ? edit.file : false;
      if (!file) { setStatus('Save rejected. Only valid files inside USER/ can be changed; workspace limit is 4 MB.'); return; }
      if (normalizeUserDirectory(file.path).toLowerCase()==='user/settings') {
        // Keep explicit Settings edits user-owned so live mirrors cannot overwrite them.
        file._cibSettingsUserEdited=true;
        serializeUserWorkspace();
      }
      var behaviorApplied=typeof root.CIB_OS_APPLY_USER_FILE_CHANGE==='function' ? root.CIB_OS_APPLY_USER_FILE_CHANGE(file.path,file.name,file.content,false) : null;
      userFileManagerState.selected=file; userFileManagerState.edit=null;
      fileNameNode.value=''; saveButton.textContent='SAVE FILE';
      var persistence=serializeUserWorkspace();
      refreshDirectories(file.path); refreshButtons(); refreshFileManager();
      if (typeof root.selectFMFile === 'function') root.selectFMFile(file);
      var saveMessage=persistence.ok ? 'Saved ' + file.path + '/' + file.name + ' locally.' : 'Saved for this session; browser storage is unavailable.';
      if (behaviorApplied===true) saveMessage+=' System behavior updated from this file.';
      else if (file.path==='USER/Settings' && /\\.(json|ini)$/i.test(file.name)) saveMessage+=' The file was saved, but its settings were invalid or not applicable.';
      setStatus(saveMessage);
    }
    function removeSelectedFile() {
      var file=userFileManagerState.selected;
      if (!isWritableUserFile(file) || userFileManagerState.edit) { setStatus('Select a writable USER file and finish any current edit first.'); return; }
      var message='Delete ' + file.path + '/' + file.name + '? This cannot be undone.';
      if (typeof root.confirm==='function' && !root.confirm(message)) return;
      var result=deleteUserFile(file);
      if (!result) { setStatus('File was not deleted.'); return; }
      userFileManagerState.selected=null; userFileManagerState.edit=null;
      refreshDirectories('USER'); refreshButtons(); refreshFileManager();
      if (typeof root.CIB_OS_ON_FILE_SELECT==='function') root.CIB_OS_ON_FILE_SELECT(null);
      setStatus(result.persisted ? 'Deleted ' + file.path + '/' + file.name + ' locally.' : 'Deleted for this session; browser storage was unavailable.');
    }
    function removeSelectedFolder() {
      if (userFileManagerState.edit) { setStatus('Save or cancel the current edit before deleting a folder.'); return; }
      var path=normalizeUserDirectory(directorySelect.value);
      if (!path || path==='USER') { setStatus('The USER root folder cannot be deleted.'); return; }
      var message='Delete ' + path + '/ and every file and subfolder inside it? This cannot be undone.';
      if (typeof root.confirm==='function' && !root.confirm(message)) return;
      var result=deleteUserFolder(path);
      if (!result || !result.ok) { setStatus('Folder was not deleted.'); return; }
      userFileManagerState.selected=null; userFileManagerState.edit=null;
      refreshDirectories('USER'); refreshButtons(); refreshFileManager();
      if (typeof root.CIB_OS_ON_FILE_SELECT==='function') root.CIB_OS_ON_FILE_SELECT(null);
      setStatus(result.persisted ? 'Deleted ' + path + '/ and ' + result.filesRemoved + ' file(s).' : 'Deleted ' + path + '/ for this session; browser storage was unavailable.');
    }
    if (!tools._cibWriteEventsBound) {
      tools._cibWriteEventsBound=true;
      editButton.addEventListener('click',beginEdit);
      doc.getElementById('cib-fm-new-file').addEventListener('click',startNewFile);
      doc.getElementById('cib-fm-new-folder').addEventListener('click',startNewFolder);
      renameFolderButton.addEventListener('click',startRenameFolder);
      saveButton.addEventListener('click',saveEdit);
      createFolderButton.addEventListener('click',confirmNewFolder);
      cancelButton.addEventListener('click',cancelEdit);
      deleteFileButton.addEventListener('click',removeSelectedFile);
      deleteFolderButton.addEventListener('click',removeSelectedFolder);
      directorySelect.addEventListener('change',refreshButtons);
      root.CIB_OS_PREVENT_FILE_SELECT=function(file) {
        if (userFileManagerState.edit && userFileManagerState.edit.file !== file) { setStatus('Save or cancel the current edit before selecting another file.'); return false; }
        return true;
      };
      root.CIB_OS_ON_FILE_SELECT=function(file) {
        userFileManagerState.selected=file || null;
        if (file && normalizeUserDirectory(file.path)) { refreshDirectories(file.path); expandUserDirectory(file.path); }
        refreshButtons();
      };
    }
    refreshDirectories(userFileManagerState.selected && normalizeUserDirectory(userFileManagerState.selected.path) ? userFileManagerState.selected.path : 'USER');
    refreshButtons();
    return true;
  }
  function refreshInstalledInventoryMetadata(files) {
    files = Array.isArray(files) ? files : getFiles();
    var names = Object.keys(root.shapeData || {});
    var geometry = files.filter(function(file) { return file && file.name === 'geometry_registry.json'; })[0];
    if (geometry) geometry.content = JSON.stringify({ format:'Wavefront OBJ text generated from shapeData', models:names, coordinatePolicy:'stored model-space float coordinates', renderer:'software Canvas 2D, 256x256' }, null, 2);
    var manifest = files.filter(function(file) { return file && file.name === 'mesh_manifest.txt'; })[0];
    if (manifest) manifest.content = 'MESH MANIFEST\n=============\n' + names.map(function(name) { return name + '.obj'; }).join('\n') + '\nTotal selectable meshes: ' + names.length;
    var specs = files.filter(function(file) { return file && file.name === 'system_specs.txt'; })[0];
    if (specs) {
      var specText = String(specs._cibSpecTemplate !== undefined ? specs._cibSpecTemplate : (specs.content || ''));
      specText = specText.replace(/Geometry: \d+ registered models;/, 'Geometry: ' + names.length + ' registered models;');
      specs._cibSpecTemplate = specText;
      specs._cibBasePayload = specText;
      specs.content = specText;
    }
    var engine = files.filter(function(file) { return file && file.name === 'rendering_engine.txt'; })[0];
    if (engine) {
      var engineText = String(engine._cibBasePayload !== undefined ? engine._cibBasePayload : (engine.content || ''));
      engineText = engineText.replace(/Models: \d+ registered meshes/, 'Models: ' + names.length + ' registered meshes');
      engineText = engineText.replace(/Themes: \d+ active palettes/, 'Themes: ' + Object.keys(root.themes || {}).length + ' active palettes');
      engine._cibBasePayload = engineText;
      engine.content = engineText;
    }
    var catalog = files.filter(function(file) { return file && file.name === 'model_catalog.db'; })[0];
    if (catalog) {
      catalog._cibBasePayload = '[[CIB-OS MODEL CATALOG]] Rows: ' + names.length + '. Fields: name, vertices, faces, edges, obj_bytes. Source: System/Render/*.obj';
      catalog.content = catalog._cibBasePayload;
      catalog._cibMaterializedBytes = 0;
      catalog._cibMaterializedExtension = '';
    }
    return files;
  }
  function createAboutIcon(doc, size) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = doc.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('width',String(size || 14)); svg.setAttribute('height',String(size || 14));
    svg.setAttribute('aria-hidden','true'); svg.setAttribute('focusable','false');
    svg.style.verticalAlign = '-2px'; svg.style.marginRight = '5px'; svg.style.flexShrink = '0';
    var ring = doc.createElementNS(ns,'circle');
    ring.setAttribute('cx','12'); ring.setAttribute('cy','12'); ring.setAttribute('r','9');
    ring.setAttribute('fill','none'); ring.setAttribute('stroke','currentColor'); ring.setAttribute('stroke-width','2');
    var stem = doc.createElementNS(ns,'path');
    stem.setAttribute('d','M12 11v5'); stem.setAttribute('fill','none'); stem.setAttribute('stroke','currentColor'); stem.setAttribute('stroke-width','2'); stem.setAttribute('stroke-linecap','round');
    var dot = doc.createElementNS(ns,'circle');
    dot.setAttribute('cx','12'); dot.setAttribute('cy','7.5'); dot.setAttribute('r','1'); dot.setAttribute('fill','currentColor');
    svg.appendChild(ring); svg.appendChild(stem); svg.appendChild(dot);
    return svg;
  }
  function mountAboutPanel() {
    var doc = root.document;
    if (!doc || doc.getElementById('cib-about-panel') || doc.getElementById('cib-about-dialog')) return;
    var button = doc.getElementById('about-system-btn');
    if (!button) {
      var topActions = doc.getElementById('top-actions');
      if (!topActions) return;
      button = doc.createElement('button'); button.id = 'about-system-btn'; button.type = 'button';
      button.appendChild(createAboutIcon(doc,13)); button.appendChild(doc.createTextNode('ABOUT'));
      button.setAttribute('aria-label','About CIB-OS'); button.setAttribute('aria-haspopup','dialog'); button.setAttribute('aria-controls','cib-about-dialog'); button.setAttribute('aria-expanded','false');
      topActions.appendChild(button);
    }
    var dialog = doc.createElement('dialog'); dialog.id = 'cib-about-dialog'; dialog.setAttribute('aria-labelledby','cib-about-title'); dialog.setAttribute('aria-modal','true');
    var head = doc.createElement('div'); head.className = 'cib-about-head';
    var title = doc.createElement('h2'); title.id = 'cib-about-title'; title.style.display = 'flex'; title.style.alignItems = 'center';
    title.appendChild(createAboutIcon(doc,18)); title.appendChild(doc.createTextNode('ABOUT CIB-OS'));
    var close = doc.createElement('button'); close.type = 'button'; close.textContent = 'CLOSE'; close.setAttribute('aria-label','Close About');
    head.appendChild(title); head.appendChild(close); dialog.appendChild(head);
    var content = doc.createElement('div'); content.className = 'cib-about-content';
    var intro = doc.createElement('p'); intro.id = 'cib-about-version'; intro.textContent = 'CIB-OS is a local browser-based CRT computer simulation.'; content.appendChild(intro);
    var baseVersion = doc.createElement('p'); baseVersion.id = 'cib-about-base-version';
    baseVersion.textContent = 'BASE BUILD: CIB-OS ' + CURRENT_SYSTEM_VERSION + ' · INSTALLED RUNTIME: CIB-OS v' + TARGET_VERSION;
    content.appendChild(baseVersion);
    var grid = doc.createElement('div'); grid.className = 'cib-about-grid';
    [
      ['CPU · ' + PATCH_HARDWARE_PROFILE.cpu.model, PATCH_HARDWARE_PROFILE.cpu.virtualCores + ' virtual cores at ' + PATCH_HARDWARE_PROFILE.cpu.referenceGHz.toFixed(2) + ' GHz; modest entry-level simulation profile.'],
      ['GPU · ' + PATCH_HARDWARE_PROFILE.gpu.model, PATCH_HARDWARE_PROFILE.gpu.rasterLanes + ' shader lanes and ' + PATCH_HARDWARE_PROFILE.gpu.virtualPeakTFLOPS.toFixed(2) + ' TFLOP/s virtual peak; modest graphics profile.'],
      ['ROM · ' + PATCH_HARDWARE_PROFILE.rom.model, PATCH_HARDWARE_PROFILE.rom.capacityMB + ' MB emulated NOR boot flash.'],
      ['DISPLAY · ' + PATCH_HARDWARE_PROFILE.display.model, PATCH_HARDWARE_PROFILE.display.diagonalInches + '-inch, ' + PATCH_HARDWARE_PROFILE.display.width + ' × ' + PATCH_HARDWARE_PROFILE.display.height + ' at ' + PATCH_HARDWARE_PROFILE.display.refreshHz + ' Hz; software canvas remains 256 × 256.'],
      ['RAM · ' + PATCH_HARDWARE_PROFILE.ram.model, PATCH_HARDWARE_PROFILE.ram.capacityMB + ' MB virtual capacity at ' + PATCH_HARDWARE_PROFILE.ram.transferRateMTs + ' MT/s; HEAP at 95% or higher triggers a BSOD. Browser-process memory is not sampled.'],
      ['SOFTWARE RASTERIZER','Canvas 2D renderer for the animated 3D scene, lens optics, CRT and post-processing.'],
      ['CPU + GPU','Four-decimal values are local simulation estimates, not host telemetry. The GPU meter marks warning at 60% and critical status at 90%; it does not trigger a crash screen.'],
      ['VIRTUAL FILE MANAGER','Searchable system tree, multi-row grid view, virtual drivers, commands and documents.'],
      ['AUDIO + EXPORT','Web Audio tones and ambience; PNG, DMP, LOG and browser-dependent video capture.']
    ].forEach(function(pair) { var card=doc.createElement('div');card.className='cib-about-component';var strong=doc.createElement('b');strong.textContent=pair[0];var text=doc.createElement('span');text.textContent=pair[1];card.appendChild(strong);card.appendChild(text);grid.appendChild(card); });
    content.appendChild(grid);
    var note = doc.createElement('p'); note.textContent = 'All five named components and capacities above are fictional, modest CIB-OS profiles, not host hardware. CPU and GPU percentages are separate simulation estimates, not physical-device utilization or speed. System files, installation and visual effects are simulated locally.'; content.appendChild(note);
    dialog.appendChild(content); doc.body.appendChild(dialog);
    function closeDialog() {
      if (dialog.open && typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
      button.setAttribute('aria-expanded','false');
      if (doc.activeElement === dialog || dialog.contains(doc.activeElement)) button.focus();
    }
    button.addEventListener('click',function() {
      ['file-manager-panel','stats-panel','patches-panel'].forEach(function(id) {
        var panel=doc.getElementById(id);if(panel)panel.style.display='none';
      });
      var fileButton=doc.getElementById('file-manager-btn');if(fileButton){fileButton.textContent='☰ FILE-MANAGER';fileButton.setAttribute('aria-expanded','false');}
      var statsButton=doc.getElementById('stats-btn');if(statsButton){statsButton.textContent='☰ STATS';statsButton.setAttribute('aria-expanded','false');}
      var patchButton=doc.getElementById('btn-load-patches');if(patchButton){patchButton.textContent='☰ PATCH';patchButton.setAttribute('aria-expanded','false');}
      var version=root.system_id||'CIB-OS v'+TARGET_VERSION;
      intro.textContent=version+' · A local browser-based CRT computer simulation with software-rendered 3D, virtual storage and interactive telemetry.';
      baseVersion.textContent='BASE BUILD: CIB-OS '+CURRENT_SYSTEM_VERSION+' · INSTALLED RUNTIME: '+version;
      if(!dialog.open) {
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open','');
        button.setAttribute('aria-expanded','true');
      }
      close.focus();
    });
    close.addEventListener('click',function() { closeDialog();playPatchSfx('close'); });
    dialog.addEventListener('click',function(event) { if(event.target===dialog)closeDialog(); });
    dialog.addEventListener('close',function() { button.setAttribute('aria-expanded','false'); });
    dialog.addEventListener('cancel',function() { button.setAttribute('aria-expanded','false');playPatchSfx('close'); });
  }
  var panelsRevealTimer=null;
  var panelsReadyThisBoot=false;
  var CIB_PANEL_SETTINGS_KEY='CIB-OS_ui_settings';
  var CIB_PANEL_SETTINGS_DEFAULTS={showHeap:true,showRam:true,showCpuGpu:true,showFrameStats:true,interfaceSound:true,crtEffects:true,reduceMotion:false,highContrast:false,compactUi:false};
  function readCibPanelSettings(){
    var saved=safeStorageGet(CIB_PANEL_SETTINGS_KEY),parsed=null,out={};
    try{parsed=saved?JSON.parse(saved):null;}catch(e){parsed=null;}
    Object.keys(CIB_PANEL_SETTINGS_DEFAULTS).forEach(function(key){out[key]=parsed&&typeof parsed[key]==='boolean'?parsed[key]:CIB_PANEL_SETTINGS_DEFAULTS[key];});
    out.removedPatchComponents=getRemovedPatchComponentIds();
    return out;
  }
  function persistCibPanelSettings(settings){return safeStorageSet(CIB_PANEL_SETTINGS_KEY,JSON.stringify(settings));}
  function dispatchCibChange(input){
    if(!input)return;
    try{input.dispatchEvent(new root.Event('change',{bubbles:true}));}
    catch(e){try{var event=root.document.createEvent('Event');event.initEvent('change',true,false);input.dispatchEvent(event);}catch(ignore){}}
  }
  function applyCibPanelSettings(settings){
    var doc=root.document;if(!doc)return false;
    var rows={showHeap:['cib-stat-row-heap'],showRam:['cib-stat-row-ram'],showCpuGpu:['cib-stat-row-cpu','gpu-readout'],showFrameStats:['cib-stat-row-frame']};
    Object.keys(rows).forEach(function(key){rows[key].forEach(function(id){var row=doc.getElementById(id);if(row){row.hidden=settings[key]!==true;row.setAttribute('aria-hidden',String(settings[key]!==true));}});});
    var sound=doc.getElementById('audio-toggle');
    if(sound&&sound.checked!==settings.interfaceSound){sound.checked=settings.interfaceSound;dispatchCibChange(sound);}
    var crt=doc.getElementById('crt-toggle');
    if(crt&&crt.checked!==settings.crtEffects){crt.checked=settings.crtEffects;dispatchCibChange(crt);}
    doc.body.classList.toggle('cib-reduced-motion',settings.reduceMotion===true);
    doc.body.classList.toggle('cib-high-contrast',settings.highContrast===true);
    doc.body.classList.toggle('cib-compact-ui',settings.compactUi===true);
    root.CIB_OS_UI_SETTINGS=Object.assign({},settings);
    return true;
  }
  function ensureInlineAboutPanel(doc) {
    var panel=doc.getElementById('cib-about-panel');
    var dialog=doc.getElementById('cib-about-dialog');
    if(!panel){
      panel=doc.createElement('section');panel.id='cib-about-panel';panel.className='cib-inline-panel';
      panel.setAttribute('role','region');panel.setAttribute('aria-labelledby','cib-about-title');
      if(dialog){Array.prototype.slice.call(dialog.childNodes).forEach(function(node){panel.appendChild(node.cloneNode(true));});}
      else {
        var head=doc.createElement('div');head.className='cib-about-head';
        var title=doc.createElement('h2');title.id='cib-about-title';title.textContent='ABOUT CIB-OS';
        var close=doc.createElement('button');close.type='button';close.className='fm-btn';close.textContent='CLOSE';
        head.appendChild(title);head.appendChild(close);panel.appendChild(head);
        var content=doc.createElement('div');content.className='cib-about-content';
        var intro=doc.createElement('p');intro.id='cib-about-version';content.appendChild(intro);
        var baseVersion=doc.createElement('p');baseVersion.id='cib-about-base-version';content.appendChild(baseVersion);
        panel.appendChild(content);
      }
    }
    if(dialog&&dialog.parentNode)dialog.parentNode.removeChild(dialog);
    panel.classList.add('cib-inline-panel');panel.setAttribute('role','region');panel.setAttribute('aria-labelledby','cib-about-title');
    var version=root.system_id||'CIB-OS v'+TARGET_VERSION;
    var contentNode=panel.querySelector('.cib-about-content');
    if(!contentNode){contentNode=doc.createElement('div');contentNode.className='cib-about-content';panel.appendChild(contentNode);}
    var introNode=contentNode.querySelector('#cib-about-version'),baseVersionNode=contentNode.querySelector('#cib-about-base-version');
    if(!introNode){introNode=doc.createElement('p');introNode.id='cib-about-version';contentNode.insertBefore(introNode,contentNode.firstChild);}
    if(!baseVersionNode){baseVersionNode=doc.createElement('p');baseVersionNode.id='cib-about-base-version';contentNode.insertBefore(baseVersionNode,introNode.nextSibling);}
    introNode.textContent=version+' · A local browser-based CRT computer simulation with software-rendered 3D, virtual storage and interactive telemetry.';
    baseVersionNode.textContent='BASE BUILD: CIB-OS '+CURRENT_SYSTEM_VERSION+' · INSTALLED RUNTIME: '+version;
    var hardwareGrid=contentNode.querySelector('.cib-about-grid');
    if(!hardwareGrid){
      hardwareGrid=doc.createElement('div');hardwareGrid.className='cib-about-grid';
      [
        ['CPU · '+PATCH_HARDWARE_PROFILE.cpu.model,PATCH_HARDWARE_PROFILE.cpu.virtualCores+' virtual core at '+PATCH_HARDWARE_PROFILE.cpu.referenceGHz.toFixed(2)+' GHz; modest simulation profile.'],
        ['GPU · '+PATCH_HARDWARE_PROFILE.gpu.model,PATCH_HARDWARE_PROFILE.gpu.rasterLanes+' shader lanes and '+PATCH_HARDWARE_PROFILE.gpu.virtualPeakTFLOPS.toFixed(2)+' TFLOP/s virtual peak; simulated graphics profile.'],
        ['ROM · '+PATCH_HARDWARE_PROFILE.rom.model,PATCH_HARDWARE_PROFILE.rom.capacityMB+' MB emulated NOR boot flash.'],
        ['DISPLAY · '+PATCH_HARDWARE_PROFILE.display.model,PATCH_HARDWARE_PROFILE.display.diagonalInches+'-inch, '+PATCH_HARDWARE_PROFILE.display.width+' × '+PATCH_HARDWARE_PROFILE.display.height+' at '+PATCH_HARDWARE_PROFILE.display.refreshHz+' Hz; software canvas is 256 × 256.'],
        ['RAM · '+PATCH_HARDWARE_PROFILE.ram.model,PATCH_HARDWARE_PROFILE.ram.capacityMB+' MB virtual capacity at '+PATCH_HARDWARE_PROFILE.ram.transferRateMTs+' MT/s; HEAP at 95% or higher triggers a BSOD. Browser-process memory is not sampled.'],
        ['SOFTWARE RASTERIZER','Canvas 2D renderer for the animated 3D scene, lens optics, CRT and post-processing.'],
        ['CPU + GPU','Four-decimal values are local simulation estimates, not host telemetry. GPU warning/critical levels are 60%/90%; they do not trigger a crash screen.'],
        ['VIRTUAL FILE MANAGER','Searchable system tree, multi-row grid view, virtual drivers, commands and documents.'],
        ['AUDIO + EXPORT','Web Audio tones and ambience; PNG, DMP, LOG and browser-dependent video capture.']
      ].forEach(function(pair){var card=doc.createElement('div');card.className='cib-about-component';var strong=doc.createElement('b');strong.textContent=pair[0];var text=doc.createElement('span');text.textContent=pair[1];card.appendChild(strong);card.appendChild(text);hardwareGrid.appendChild(card);});
      contentNode.appendChild(hardwareGrid);
    }
    var aboutNote=contentNode.querySelector('[data-cib-about-note]')||(hardwareGrid.nextElementSibling&&hardwareGrid.nextElementSibling.tagName==='P'?hardwareGrid.nextElementSibling:null);
    if(!aboutNote){aboutNote=doc.createElement('p');contentNode.appendChild(aboutNote);}
    aboutNote.setAttribute('data-cib-about-note','');
    aboutNote.textContent='All named components and capacities are fictional, modest CIB-OS simulation profiles, not host hardware. CPU and GPU readings are separate virtual estimates. System files, installation and visual effects run locally in this browser.';
    var aboutButton=doc.getElementById('about-system-btn');
    if(aboutButton){
      aboutButton.setAttribute('aria-label','Open About CIB-OS');
      aboutButton.setAttribute('aria-controls','cib-about-panel');
      aboutButton.removeAttribute('aria-haspopup');
      aboutButton.setAttribute('aria-expanded','false');
    }
    var closeButton=panel.querySelector('.cib-about-head button');
    if(closeButton){closeButton.className='fm-btn';closeButton.setAttribute('aria-label','Close About panel');}
    return panel;
  }
  function renderPatchComponentManager(doc,panel){
    var list=panel&&panel.querySelector('#cib-patch-component-list');
    if(!list)return false;
    var selected={};
    Array.prototype.forEach.call(list.querySelectorAll('input[data-cib-component-select]'),function(input){if(input.checked)selected[input.value]=true;});
    var inventory=getPatchComponentInventory();
    list.replaceChildren();
    inventory.forEach(function(component){
      var row=doc.createElement('label');row.className='cib-component-row';
      var input=doc.createElement('input');input.type='checkbox';input.value=component.id;input.setAttribute('data-cib-component-select',component.id);input.setAttribute('aria-label','Select '+component.label+' component');input.checked=selected[component.id]===true;
      var copy=doc.createElement('span');copy.className='cib-component-copy';
      var heading=doc.createElement('span');heading.className='cib-component-heading';
      var name=doc.createElement('strong');name.textContent=component.label;
      var state=doc.createElement('span');state.className='cib-component-state'+(component.removed?' is-removed':'');state.textContent=component.removed?'REMOVED':(component.installed?'INSTALLED':'NOT MOUNTED');
      heading.appendChild(name);heading.appendChild(state);
      var path=doc.createElement('small');path.className='cib-component-path';
      path.textContent=component.files.map(function(file){return file.path+'/'+file.name+(file.exists?' · '+file.size:'');}).join(' · ');
      var description=doc.createElement('small');description.className='cib-component-description';description.textContent=component.description;
      copy.appendChild(heading);copy.appendChild(path);copy.appendChild(description);
      row.appendChild(input);row.appendChild(copy);list.appendChild(row);
    });
    function selectedIds(){return Array.prototype.map.call(list.querySelectorAll('input[data-cib-component-select]:checked'),function(input){return input.value;});}
    function refreshActionButtons(){
      var selectedNow=selectedIds(),byId={};inventory.forEach(function(item){byId[item.id]=item;});
      var remove=panel.querySelector('#cib-patch-remove-selected'),restore=panel.querySelector('#cib-patch-restore-selected'),restoreAll=panel.querySelector('#cib-patch-restore-all');
      if(remove)remove.disabled=!selectedNow.some(function(id){return byId[id]&&byId[id].installed;});
      if(restore)restore.disabled=!selectedNow.some(function(id){return byId[id]&&byId[id].removed;});
      if(restoreAll)restoreAll.disabled=!inventory.some(function(item){return item.removed;});
    }
    Array.prototype.forEach.call(list.querySelectorAll('input[data-cib-component-select]'),function(input){input.addEventListener('change',refreshActionButtons);});
    refreshActionButtons();
    return true;
  }
  function ensurePatchComponentManager(doc,panel){
    if(!doc||!panel)return false;
    var fieldset=panel.querySelector('#cib-patch-components-fieldset');
    if(!fieldset){
      fieldset=doc.createElement('fieldset');fieldset.id='cib-patch-components-fieldset';fieldset.className='cib-patch-components';
      var legend=doc.createElement('legend');legend.textContent='PATCH-1 POST-INSTALL FILES · 15 COMPONENTS';fieldset.appendChild(legend);
      var intro=doc.createElement('p');intro.className='cib-component-intro';intro.textContent='Remove or restore these optional PATCH-1 resource files in the virtual file manager. The bundled PATCH-1 runtime remains loaded.';fieldset.appendChild(intro);
      var list=doc.createElement('div');list.id='cib-patch-component-list';list.className='cib-component-list';list.setAttribute('aria-label','Selectable PATCH-1 resource components');fieldset.appendChild(list);
      var actions=doc.createElement('div');actions.className='cib-component-actions';
      [['cib-patch-select-all','SELECT ALL'],['cib-patch-clear-selection','CLEAR SELECTION'],['cib-patch-remove-selected','REMOVE SELECTED'],['cib-patch-restore-selected','RESTORE SELECTED'],['cib-patch-restore-all','RESTORE ALL']].forEach(function(pair){var button=doc.createElement('button');button.id=pair[0];button.type='button';button.className='fm-btn';button.textContent=pair[1];actions.appendChild(button);});
      fieldset.appendChild(actions);
      var status=doc.createElement('div');status.id='cib-patch-component-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');fieldset.appendChild(status);
      panel.appendChild(fieldset);
    }
    var listNode=fieldset.querySelector('#cib-patch-component-list');
    if(fieldset&&!fieldset._cibComponentActionsBound){
      fieldset._cibComponentActionsBound=true;
      fieldset.querySelector('#cib-patch-select-all').addEventListener('click',function(){Array.prototype.forEach.call(listNode.querySelectorAll('input[data-cib-component-select]'),function(input){input.checked=true;input.dispatchEvent(new root.Event('change',{bubbles:true}));});});
      fieldset.querySelector('#cib-patch-clear-selection').addEventListener('click',function(){Array.prototype.forEach.call(listNode.querySelectorAll('input[data-cib-component-select]'),function(input){input.checked=false;input.dispatchEvent(new root.Event('change',{bubbles:true}));});});
      fieldset.querySelector('#cib-patch-remove-selected').addEventListener('click',function(){
        var selected=Array.prototype.map.call(listNode.querySelectorAll('input[data-cib-component-select]:checked'),function(input){return input.value;}),inventory=getPatchComponentInventory();
        var ids=selected.filter(function(id){return inventory.some(function(item){return item.id===id&&item.installed;});});
        var status=fieldset.querySelector('#cib-patch-component-status');
        if(!ids.length){if(status)status.textContent='Select one or more installed components to remove.';return;}
        var result=removePatchComponents(ids);renderPatchComponentManager(doc,panel);
        if(status)status.textContent=result.persisted?'Removed '+ids.length+' virtual resource component(s); removal is saved locally.':'Removed '+ids.length+' virtual resource component(s) for this session; browser storage is unavailable.';
      });
      fieldset.querySelector('#cib-patch-restore-selected').addEventListener('click',function(){
        var selected=Array.prototype.map.call(listNode.querySelectorAll('input[data-cib-component-select]:checked'),function(input){return input.value;}),inventory=getPatchComponentInventory();
        var ids=selected.filter(function(id){return inventory.some(function(item){return item.id===id&&item.removed;});});
        var status=fieldset.querySelector('#cib-patch-component-status');
        if(!ids.length){if(status)status.textContent='Select one or more removed components to restore.';return;}
        var result=restorePatchComponents(ids);renderPatchComponentManager(doc,panel);
        if(status)status.textContent=result.persisted?'Restored '+ids.length+' PATCH-1 resource component(s); they are available in the file manager.':'Restored '+ids.length+' component(s) for this session; browser storage is unavailable.';
      });
      fieldset.querySelector('#cib-patch-restore-all').addEventListener('click',function(){
        var inventory=getPatchComponentInventory(),count=inventory.filter(function(item){return item.removed;}).length,status=fieldset.querySelector('#cib-patch-component-status');
        if(!count){if(status)status.textContent='All 15 selectable resource components are already installed.';return;}
        var result=restoreAllPatchComponents();renderPatchComponentManager(doc,panel);
        if(status)status.textContent=result.persisted?'Restored all '+count+' removed PATCH-1 resource component(s).':'Restored all removed resources for this session; browser storage is unavailable.';
      });
    }
    renderPatchComponentManager(doc,panel);
    return fieldset;
  }
  function ensureInlineSettingsPanel(doc){
    var panel=doc.getElementById('cib-settings-panel');
    if(!panel){
      panel=doc.createElement('section');panel.id='cib-settings-panel';panel.className='cib-inline-panel cib-settings-panel';
      panel.setAttribute('role','region');panel.setAttribute('aria-labelledby','cib-settings-title');
      var heading=doc.createElement('div');heading.className='cib-settings-heading';
      var title=doc.createElement('h3');title.id='cib-settings-title';title.textContent='SETTINGS';
      var summary=doc.createElement('p');summary.textContent='Local display, accessibility, sound and CRT preferences. Virtual HEAP only; browser-process memory is not sampled.';
      heading.appendChild(title);heading.appendChild(summary);panel.appendChild(heading);
      var fieldset=doc.createElement('fieldset');fieldset.className='cib-settings-list';
      var legend=doc.createElement('legend');legend.textContent='DISPLAY & BEHAVIOR';fieldset.appendChild(legend);panel.appendChild(fieldset);
      var status=doc.createElement('div');status.id='cib-settings-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');panel.appendChild(status);
      var reset=doc.createElement('button');reset.id='cib-settings-reset';reset.type='button';reset.className='fm-btn';reset.textContent='RESET SETTINGS';reset.setAttribute('aria-label','Reset CIB-OS settings to defaults');panel.appendChild(reset);
    }
    var list=panel.querySelector('.cib-settings-list');
    var defs=[
      {key:'showHeap',id:'cib-setting-virtual-heap',label:'VIRTUAL HEAP',detail:'Show the CIB-OS simulated HEAP meter; does not inspect browser memory.'},
      {key:'showRam',id:'cib-setting-ram-readout',label:'RAM READOUT',detail:'Show virtual RAM used and total.'},
      {key:'showCpuGpu',id:'cib-setting-cpu-gpu',label:'CPU / GPU',detail:'Show local workload estimates.'},
      {key:'showFrameStats',id:'cib-setting-frame-stats',label:'FPS / FRAME TIME',detail:'Show frame rate and frame time.'},
      {key:'interfaceSound',id:'cib-setting-interface-sound',label:'INTERFACE SOUND',detail:'Enable or mute CIB-OS interface and lifecycle audio.'},
      {key:'crtEffects',id:'cib-setting-crt-effects',label:'CRT EFFECTS',detail:'Enable or disable the CRT hardware effect.'},
      {key:'reduceMotion',id:'cib-setting-reduce-motion',label:'REDUCE MOTION',detail:'Reduce decorative animation and transitions.'},
      {key:'highContrast',id:'cib-setting-high-contrast',label:'HIGH CONTRAST',detail:'Increase text and border contrast.'},
      {key:'compactUi',id:'cib-setting-compact-ui',label:'COMPACT CONTROLS',detail:'Use tighter spacing for panels and buttons.'}
    ];
    defs.forEach(function(def){
      var input=doc.getElementById(def.id);
      if(!input){
        var label=doc.createElement('label');label.className='cib-setting-card';label.htmlFor=def.id;
        input=doc.createElement('input');input.type='checkbox';input.id=def.id;input.setAttribute('data-cib-setting',def.key);
        var copy=doc.createElement('span');copy.className='cib-setting-copy';
        var name=doc.createElement('strong');name.textContent=def.label;
        var detail=doc.createElement('small');detail.textContent=def.detail;
        copy.appendChild(name);copy.appendChild(detail);label.appendChild(input);label.appendChild(copy);list.appendChild(label);
      }
    });
    ensurePatchComponentManager(doc,panel);
    var settings=panel._cibSettingsState||readCibPanelSettings();panel._cibSettingsState=settings;
    defs.forEach(function(def){
      var input=doc.getElementById(def.id);if(!input)return;
      input.checked=settings[def.key]===true;
      if(input._cibSettingsBound)return;
      input._cibSettingsBound=true;
      input.addEventListener('change',function(){
        panel._cibSettingsState[def.key]=input.checked;
        applyCibPanelSettings(panel._cibSettingsState);
        var saved=persistCibPanelSettings(panel._cibSettingsState),status=doc.getElementById('cib-settings-status');
        if(status)status.textContent=saved?'Settings saved locally.':'Settings applied for this session; browser storage is unavailable.';
        playPatchSfx('click');
      });
    });
    applyCibPanelSettings(settings);
    var status=doc.getElementById('cib-settings-status');
    if(status&&!status.textContent)status.textContent='Settings are stored in this browser. Browser-process memory is not sampled.';
    var reset=doc.getElementById('cib-settings-reset');
    if(reset&&!reset._cibSettingsResetBound){
      reset._cibSettingsResetBound=true;
      reset.addEventListener('click',function(){
        restoreAllPatchComponents();
        panel._cibSettingsState=Object.assign({},CIB_PANEL_SETTINGS_DEFAULTS,{removedPatchComponents:[]});
        writeRemovedPatchComponentIds([]);
        defs.forEach(function(def){var input=doc.getElementById(def.id);if(input)input.checked=panel._cibSettingsState[def.key]===true;});
        applyCibPanelSettings(panel._cibSettingsState);
        var saved=persistCibPanelSettings(panel._cibSettingsState),statusNode=doc.getElementById('cib-settings-status');
        if(statusNode)statusNode.textContent=saved?'Default settings and PATCH-1 resources restored and saved locally.':'Default settings and PATCH-1 resources restored for this session.';
      });
    }
    return panel;
  }
  function ensureSettingsActionButton(doc,topActions){
    var button=doc.getElementById('cib-settings-btn');
    if(!button){button=doc.createElement('button');button.id='cib-settings-btn';button.type='button';button.textContent='⚙ SETTINGS';}
    button.classList.add('fm-btn','cib-inline-settings-action');
    button.setAttribute('aria-label','Open CIB-OS settings');button.setAttribute('aria-controls','cib-settings-panel');button.setAttribute('aria-expanded','false');
    return button;
  }
  function mountMobileActionsMenu(){
    var doc=root.document,topActions=doc&&doc.getElementById('top-actions');
    if(!topActions)return false;
    var existingToggle=doc.getElementById('cib-mobile-actions-toggle'),existingPanel=doc.getElementById('cib-mobile-actions-panel');
    if(existingToggle&&existingPanel&&existingPanel._cibLegacyMenuMounted)return {toggle:existingToggle,panel:existingPanel,setOpen:existingPanel._cibSetOpen};
    var actionButtons=Array.prototype.slice.call(topActions.children).filter(function(node){return node.tagName==='BUTTON'&&node.id!=='cib-mobile-actions-toggle';});
    var toggle=existingToggle||doc.createElement('button');
    toggle.id='cib-mobile-actions-toggle';toggle.type='button';toggle.textContent='☰ PANELS';
    toggle.setAttribute('aria-label','Open system panels menu');toggle.setAttribute('aria-controls','cib-mobile-actions-panel');toggle.setAttribute('aria-expanded','false');
    var panel=existingPanel||doc.createElement('div');panel.id='cib-mobile-actions-panel';panel.setAttribute('role','group');panel.setAttribute('aria-label','System panels');
    actionButtons.forEach(function(button){
      if(!button.hasAttribute('aria-label'))button.setAttribute('aria-label',button.textContent.trim());
      button.title=button.textContent.trim();
      panel.appendChild(button);
    });
    topActions.appendChild(toggle);topActions.appendChild(panel);
    function setOpen(open){
      panel.classList.toggle('is-open',!!open);toggle.setAttribute('aria-expanded',String(!!open));
      toggle.setAttribute('aria-label',open?'Close system panels menu':'Open system panels menu');
    }
    panel._cibLegacyMenuMounted=true;panel._cibSetOpen=setOpen;
    toggle.addEventListener('click',function(){setOpen(!panel.classList.contains('is-open'));});
    panel.addEventListener('click',function(event){if(event.target.closest&&event.target.closest('button'))root.setTimeout(function(){setOpen(false);},0);});
    if(!doc._cibLegacyPanelsMenuBound){
      doc._cibLegacyPanelsMenuBound=true;
      doc.addEventListener('click',function(event){
        var currentTop=doc.getElementById('top-actions'),currentToggle=doc.getElementById('cib-mobile-actions-toggle'),currentPanel=doc.getElementById('cib-mobile-actions-panel');
        if(currentTop&&currentPanel&&currentPanel.classList.contains('is-open')&&!currentTop.contains(event.target)){
          currentPanel.classList.remove('is-open');if(currentToggle){currentToggle.setAttribute('aria-expanded','false');currentToggle.setAttribute('aria-label','Open system panels menu');}
        }
      });
      doc.addEventListener('keydown',function(event){
        var currentToggle=doc.getElementById('cib-mobile-actions-toggle'),currentPanel=doc.getElementById('cib-mobile-actions-panel');
        if(event.key==='Escape'&&currentPanel&&currentPanel.classList.contains('is-open')){
          currentPanel.classList.remove('is-open');if(currentToggle){currentToggle.setAttribute('aria-expanded','false');currentToggle.setAttribute('aria-label','Open system panels menu');currentToggle.focus();}
        }
      });
    }
    return {toggle:toggle,panel:panel,setOpen:setOpen};
  }
  function mountPanelsControl() {
    var doc=root.document,topActions=doc&&doc.getElementById('top-actions');
    if(!doc||!topActions)return false;
    if(doc.body)doc.body.classList.add('cib-patch-panels');
    mountAboutPanel();
    var aboutPanel=ensureInlineAboutPanel(doc);
    mountGpuReadout();
    var settingsPanel=ensureInlineSettingsPanel(doc);
    var settingsButton=ensureSettingsActionButton(doc,topActions);
    var obsoleteButton=doc.getElementById('cib-panels-btn');if(obsoleteButton&&obsoleteButton.parentNode)obsoleteButton.parentNode.removeChild(obsoleteButton);
    var wrapper=doc.getElementById('cib-panels-inline');
    if(!wrapper){
      wrapper=doc.createElement('section');wrapper.id='cib-panels-inline';wrapper.hidden=true;
      wrapper.setAttribute('role','region');wrapper.setAttribute('aria-labelledby','cib-panels-inline-title');
      var head=doc.createElement('div');head.className='cib-inline-panels-head';
      var title=doc.createElement('h2');title.id='cib-panels-inline-title';title.textContent='CIB-OS PANELS';
      var close=doc.createElement('button');close.id='cib-panels-inline-close';close.type='button';close.className='fm-btn';close.textContent='CLOSE';close.setAttribute('aria-label','Close inline panels');
      head.appendChild(title);head.appendChild(close);
      var content=doc.createElement('div');content.id='cib-panels-inline-content';
      wrapper.appendChild(head);wrapper.appendChild(content);doc.body.appendChild(wrapper);
    }
    var inlineHead=wrapper.querySelector('.cib-inline-panels-head'),inlineClose=doc.getElementById('cib-panels-inline-close');
    if(inlineHead&&settingsButton.parentNode!==inlineHead)inlineHead.insertBefore(settingsButton,inlineClose||null);
    var contentNode=doc.getElementById('cib-panels-inline-content');if(!contentNode)return false;
    var oldTabs=doc.getElementById('cib-panels-inline-tabs');if(oldTabs&&oldTabs.parentNode)oldTabs.parentNode.removeChild(oldTabs);
    var specs=[
      {id:'file-manager-panel',label:'FILE-MANAGER',buttonId:'file-manager-btn'},
      {id:'stats-panel',label:'STATS',buttonId:'stats-btn'},
      {id:'patches-panel',label:'PATCH',buttonId:'btn-load-patches'},
      {id:'cib-about-panel',label:'ABOUT',buttonId:'about-system-btn'},
      {id:'cib-settings-panel',label:'SETTINGS',buttonId:'cib-settings-btn'}
    ];
    var panels=[],menuButtons=[];
    specs.forEach(function(spec){
      var panelNode=spec.id==='cib-about-panel'?aboutPanel:(spec.id==='cib-settings-panel'?settingsPanel:doc.getElementById(spec.id));
      if(!panelNode)return;
      panelNode.classList.add('cib-inline-panel');panelNode.setAttribute('role','tabpanel');
      panelNode.setAttribute('aria-labelledby',spec.buttonId);
      if(panelNode.parentNode!==contentNode){panelNode.style.display='none';panelNode.classList.remove('cib-inline-panel-active');contentNode.appendChild(panelNode);}
      panelNode.hidden=false;panelNode.setAttribute('aria-hidden','true');panels.push(panelNode);
    });
    var legacyMenu=mountMobileActionsMenu();if(!legacyMenu)return false;
    var toggle=legacyMenu.toggle,menu=legacyMenu.panel;
    specs.forEach(function(spec){
      var button=doc.getElementById(spec.buttonId),target=doc.getElementById(spec.id);
      if(!button||!target)return;
      button.setAttribute('data-cib-panel-target',spec.id);button.setAttribute('aria-controls',spec.id);button.setAttribute('aria-expanded','false');button.setAttribute('aria-current','false');
      if(!button._cibInlinePanelRouteBound){
        button._cibInlinePanelRouteBound=true;
        button.addEventListener('click',function(event){
          event.preventDefault();event.stopImmediatePropagation();
          var targetId=button.getAttribute('data-cib-panel-target');
          if(!wrapper.hidden&&wrapper.getAttribute('data-cib-active-panel')===targetId){closeInlinePanels();playPatchSfx('close');}
          else{selectInlinePanel(targetId);playPatchSfx('open');}
          if(menu._cibSetOpen)menu._cibSetOpen(false);
        },true);
      }
      menuButtons.push(button);
    });
    function closeInlinePanels(){
      panels.forEach(function(panelNode){panelNode.classList.remove('cib-inline-panel-active');panelNode.style.display='none';panelNode.setAttribute('aria-hidden','true');});
      menuButtons.forEach(function(button){button.setAttribute('aria-expanded','false');button.setAttribute('aria-current','false');});
      wrapper.hidden=true;if(root.CIB_OS_INLINE_PANELS_OPEN!==undefined)root.CIB_OS_INLINE_PANELS_OPEN=false;
      return true;
    }
    function selectInlinePanel(id){
      var spec=specs.filter(function(item){return item.id===id;})[0];
      var target=spec&&doc.getElementById(spec.id);if(!spec||!target)return false;
      closeInlinePanels();wrapper.hidden=false;root.CIB_OS_INLINE_PANELS_OPEN=true;
      if(spec.id==='file-manager-panel'&&typeof root.renderFileManager==='function')root.renderFileManager();
      else if(spec.id==='stats-panel'&&typeof root.showStatsPanel==='function')root.showStatsPanel();
      else if(spec.id==='patches-panel'&&typeof root.renderPatches==='function')root.renderPatches();
      target.hidden=false;target.classList.add('cib-inline-panel-active');target.style.display='block';target.setAttribute('aria-hidden','false');
      menuButtons.forEach(function(button){var active=button.getAttribute('data-cib-panel-target')===spec.id;button.setAttribute('aria-expanded',String(active));button.setAttribute('aria-current',active?'page':'false');});
      wrapper.setAttribute('data-cib-active-panel',spec.id);target.scrollTop=0;return true;
    }
    if(!toggle._cibLegacyMenuReadyHandler){
      toggle._cibLegacyMenuReadyHandler=true;
      toggle.addEventListener('click',function(){if(!toggle.hidden)playPatchSfx(menu.classList.contains('is-open')?'open':'close');});
    }
    var wrapperClose=doc.getElementById('cib-panels-inline-close');
    if(wrapperClose&&!wrapperClose._cibInlineCloseBound){
      wrapperClose._cibInlineCloseBound=true;
      wrapperClose.addEventListener('click',function(){closeInlinePanels();if(menu._cibSetOpen)menu._cibSetOpen(false);toggle.focus();playPatchSfx('close');});
    }
    ['fm-close-btn','stats-close-btn','patches-close-btn'].forEach(function(id){
      var close=doc.getElementById(id);
      if(close&&!close._cibInlinePanelCloseBound){
        close._cibInlinePanelCloseBound=true;
        close.addEventListener('click',function(event){event.preventDefault();event.stopImmediatePropagation();if(!wrapper.hidden)closeInlinePanels();},true);
      }
    });
    var aboutClose=aboutPanel.querySelector('.cib-about-head button');
    if(aboutClose&&!aboutClose._cibInlineAboutCloseBound){
      aboutClose._cibInlineAboutCloseBound=true;
      aboutClose.addEventListener('click',function(event){event.preventDefault();event.stopImmediatePropagation();closeInlinePanels();if(menu._cibSetOpen)menu._cibSetOpen(false);toggle.focus();playPatchSfx('close');},true);
    }
    if(!doc._cibInlinePanelsEscapeBound){
      doc._cibInlinePanelsEscapeBound=true;
      doc.addEventListener('keydown',function(event){
        if(event.key==='Escape'&&!wrapper.hidden){closeInlinePanels();if(menu._cibSetOpen)menu._cibSetOpen(false);toggle.focus();}
      });
    }
    menu.querySelectorAll('button[data-cib-panel-target]').forEach(function(button){button.hidden=!panelsReadyThisBoot;button.setAttribute('aria-hidden',String(!panelsReadyThisBoot));});
    toggle.hidden=!panelsReadyThisBoot;toggle.setAttribute('aria-hidden',String(!panelsReadyThisBoot));
    if(panelsReadyThisBoot)toggle.setAttribute('data-cib-ready','true');
    root.CIB_OS_INLINE_PANELS_OPEN=root.CIB_OS_INLINE_PANELS_OPEN===true;
    return true;
  }
  function handlePanelsBoot() {
    if(!hasUpgradeMarker()||panelsReadyThisBoot)return false;
    if(!mountPanelsControl())return false;
    if(panelsRevealTimer)root.clearTimeout(panelsRevealTimer);
    panelsRevealTimer=root.setTimeout(function(){
      panelsRevealTimer=null;if(!hasUpgradeMarker())return;
      var doc=root.document,toggle=doc&&doc.getElementById('cib-mobile-actions-toggle'),menu=doc&&doc.getElementById('cib-mobile-actions-panel');
      if(!toggle||!menu)return;
      toggle.hidden=false;toggle.setAttribute('aria-hidden','false');toggle.setAttribute('data-cib-ready','true');
      menu.querySelectorAll('[data-cib-panel-target]').forEach(function(button){button.hidden=false;button.setAttribute('aria-hidden','false');});
      panelsReadyThisBoot=true;
      if(typeof root.printTerm==='function')root.printTerm('>> PANELS CONTROL READY <<');
    },750);
    return true;
  }
  function mountGpuReadout() {
    var doc=root.document,stats=doc&&doc.getElementById('stats');
    var cpuRow=doc&&doc.getElementById('cib-stat-row-cpu');
    if(!stats||!cpuRow||doc.getElementById('gpu-readout'))return;
    var row=doc.createElement('div');row.id='gpu-readout';row.className='cib-stat-readout-row';row.setAttribute('data-cib-stat-readout','cpuGpu');
    var value=doc.createElement('span');value.id='gpu-value';value.textContent='0.0000';
    value.setAttribute('role','meter');value.setAttribute('aria-label','Simulated CIB-OS GPU percentage');
    value.setAttribute('aria-live','off');value.setAttribute('aria-valuemin','0');value.setAttribute('aria-valuemax','100');value.setAttribute('aria-valuenow','0.0000');
    row.appendChild(doc.createTextNode('GPU: '));row.appendChild(value);row.appendChild(doc.createTextNode('%'));
    row.title='Simulated CIB-OS GPU percentage; not host telemetry.';
    if(cpuRow.parentNode===stats)stats.insertBefore(row,cpuRow.nextSibling);else stats.appendChild(row);
  }
  var GPU_WARNING_THRESHOLD = 60;
  var GPU_CRITICAL_THRESHOLD = 90;
  var GPU_DISPLAY_OFFSETS = [0.0001,0.0002,0.0003,0.0004,-0.0001,-0.0002,-0.0003,-0.0004];
  var gpuDisplayStep = 0;
  function resetGpuDisplayPulse() { gpuDisplayStep = 0; }
  function getGpuDisplayPercent(value, active) {
    if (!active || !(value > 0)) return Number(value.toFixed(4));
    var offset;
    if (value >= 99.9996) {
      offset = -0.0001 * (1 + (gpuDisplayStep % 4));
    } else {
      offset = GPU_DISPLAY_OFFSETS[gpuDisplayStep % GPU_DISPLAY_OFFSETS.length];
    }
    gpuDisplayStep = (gpuDisplayStep + 1) % GPU_DISPLAY_OFFSETS.length;
    return Number(Math.max(0,Math.min(100,value + offset)).toFixed(4));
  }
  function calculateGpuLoad() {
    var doc = root.document;
    if (!doc) return 0;
    var active = root.systemOn === true;
    var sceneModel = root.CIB_OS_RENDER_WORKLOAD || {};
    var snapshotActive = active && sceneModel.active === true;
    var snapshotVertices = Number(sceneModel.vertexCount);
    var snapshotEdges = Number(sceneModel.meshEdgeCount);
    var vertexCount = root.vertices && root.vertices.length ? root.vertices.length / 3 : (Number.isFinite(snapshotVertices) && snapshotVertices > 0 ? snapshotVertices : 8);
    var edgeCount = root.edges && root.edges.length ? root.edges.length : (Number.isFinite(snapshotEdges) && snapshotEdges > 0 ? snapshotEdges : 12);
    var sceneStars = snapshotActive ? Math.max(0,Number(sceneModel.stars) || 0) : 0;
    var sceneLines = snapshotActive ? Math.max(0,Number(sceneModel.lines) || 0) : 0;
    var sceneParticles = snapshotActive ? Math.max(0,Number(sceneModel.particles) || 0) : 0;
    var gpuColorValue = Number(sceneModel.gpuUniqueColors);
    if (!Number.isFinite(gpuColorValue)) gpuColorValue = Number(sceneModel.uniqueColors) || 0;
    var sceneColors = snapshotActive ? Math.max(0,gpuColorValue) : 0;
    var rates = root.CIB_OS_WORKLOAD_RATES || {
      stars:{gpu:0.2814},lines:{gpu:0.7427},particles:{gpu:0.0916},uniqueColors:{gpu:0.1095}
    };
    var canvas = doc.getElementById('pixelCanvas');
    var pixels = canvas ? Math.max(1,canvas.width) * Math.max(1,canvas.height) : 256 * 256;
    var pixelScale = Math.max(0.5,Math.min(4,pixels/(256*256)));
    var geometryCost = Math.min(10,vertexCount*0.055+edgeCount*0.02);
    var pixelCost = Math.min(4,pixelScale*0.9);
    // The active JS-driven canvas frame loop is a continuous GPU work source.
    // Its estimate is intentionally larger than the small CPU loop overhead.
    var renderLoopCost = active ? 10 + Math.min(6,pixelScale*1.25) : 0;
    var checkboxWorkload = typeof root.CIB_OS_GET_CHECKBOX_WORKLOAD_TOTALS === 'function'
      ? root.CIB_OS_GET_CHECKBOX_WORKLOAD_TOTALS() : {cpu:0,gpu:0,ramKB:0,checkedIds:[]};
    var effectCost = Math.max(0,Number(checkboxWorkload.gpu)||0);
    var activeFeatures = Array.isArray(checkboxWorkload.checkedIds) ? checkboxWorkload.checkedIds.slice() : [];
    // Export preferences are not charged continuously; only a queued capture
    // creates a short-lived GPU estimate increase.
    var exportBurst = root.renderFrameQueued ? (doc.getElementById('render-hires-toggle')?.checked ? 6 : 3) : 0;
    var wireframeOnlyRelief = 0;
    var solidInput = doc.getElementById('solid-toggle');
    var wireframeInput = doc.getElementById('wireframe-toggle');
    if (active && wireframeInput && wireframeInput.checked && !(solidInput && solidInput.checked)) {
      var wireframeWeight = typeof root.CIB_OS_GET_CHECKBOX_WORKLOAD_COEFFICIENTS === 'function' ? root.CIB_OS_GET_CHECKBOX_WORKLOAD_COEFFICIENTS('wireframe-toggle') : null;
      var wireframeDirectCost = sceneLines * rates.lines.gpu + (wireframeWeight ? wireframeWeight.gpu * 0.35 : 0.35);
      wireframeOnlyRelief = -(wireframeDirectCost + 1.0);
    }
    var rawGameGpuContribution = Number((root.CIB_OS_GAME_WORKLOAD || {}).gpu);
    var gameGpuContribution = root.CIB_OS_MAZE_GAME_ACTIVE === true
      ? (Number.isFinite(rawGameGpuContribution) ? Math.max(22,Math.min(32,rawGameGpuContribution)) : 22) : 0;
    var components = {
      baseline:active ? 5 : 0,
      geometry:active ? geometryCost : 0,
      canvasPixels:active ? pixelCost : 0,
      renderLoop:renderLoopCost,
      renderEffects:active ? effectCost : 0,
      checkboxWorkload:active ? effectCost : 0,
      wireframeOnlyRelief:active ? wireframeOnlyRelief : 0,
      exportBurst:active ? exportBurst : 0,
      stars:sceneStars * rates.stars.gpu,
      lines:sceneLines * rates.lines.gpu,
      particles:sceneParticles * rates.particles.gpu,
      uniqueColors:sceneColors * rates.uniqueColors.gpu,
      mazeGame:gameGpuContribution
    };
    var baseLoad = active ? components.baseline + components.geometry + components.canvasPixels + components.renderLoop +
      components.renderEffects + components.wireframeOnlyRelief + components.exportBurst + components.stars + components.lines + components.particles + components.uniqueColors : 0;
    var load = baseLoad + components.mazeGame;
    var overridden = root.CIB_OS_GPU_LOAD_OVERRIDE !== undefined && root.CIB_OS_GPU_LOAD_OVERRIDE !== null;
    if (overridden) {
      var overrideValue = Number(root.CIB_OS_GPU_LOAD_OVERRIDE);
      load = Number.isFinite(overrideValue) ? overrideValue : 0;
    }
    load = Number(Math.max(0,Math.min(100,load)).toFixed(4));
    root.CIB_OS_GPU_WORKLOAD = {
      percent:load,
      gameActive:root.CIB_OS_MAZE_GAME_ACTIVE === true,
      gameContribution:components.mazeGame,
      active:active,
      overridden:overridden,
      profile:root.CIB_OS_GPU_PROFILE || null,
      thresholds:{warning:GPU_WARNING_THRESHOLD,critical:GPU_CRITICAL_THRESHOLD},
      components:components,
      workload:{stars:sceneStars,lines:sceneLines,particles:sceneParticles,uniqueColors:sceneColors},
      scene:{ vertices:vertexCount, edges:edgeCount, canvasPixels:pixels, pixelScale:Math.round(pixelScale*100)/100 },
      activeFeatures:activeFeatures,
      checkboxContributions:{cpu:Number(checkboxWorkload.cpu)||0,gpu:Number(checkboxWorkload.gpu)||0,ramKB:Number(checkboxWorkload.ramKB)||0,checkedCount:Number(checkboxWorkload.checkedCount)||0},
      scope:'modeled CIB-OS scene, stable per-checkbox coefficients, active JavaScript render loop and Canvas render cost; not host GPU telemetry',
      lowLoadMeaning:'a low value means the current virtual scene has little work; not a measure of GPU speed or capacity'
    };
    return load;
  }
  function refreshGpuReadout() {
    if (!root.document) return 0;
    var value = calculateGpuLoad(), workload = root.CIB_OS_GPU_WORKLOAD || {};
    var displayValue = getGpuDisplayPercent(value,workload.active === true);
    workload.displayPercent = displayValue;
    var element = root.document.getElementById('gpu-value');
    if (element) {
      var formattedValue = displayValue.toFixed(4);
      element.textContent = formattedValue;
      element.setAttribute('aria-valuenow',formattedValue);
      element.setAttribute('aria-valuetext',formattedValue + ' percent simulated GPU estimate');
      element.classList.toggle('gpu-warning',value>=GPU_WARNING_THRESHOLD&&value<GPU_CRITICAL_THRESHOLD);
      element.classList.toggle('gpu-critical',value>=GPU_CRITICAL_THRESHOLD);
    }
    return value;
  }
  function startGpuMonitor() {
    mountGpuReadout();
    if (!gpuTimer) gpuTimer = root.setInterval(refreshGpuReadout,400);
    refreshGpuReadout();
  }
  function ensureAudioContext() {
    var AudioCtor = root.AudioContext || root.webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      if (!patchAudioContext || patchAudioContext.state === 'closed') {
        patchAudioContext = new AudioCtor(); patchAudioMaster = patchAudioContext.createGain();
        patchAudioMaster.gain.value = 0.22; patchAudioMaster.connect(patchAudioContext.destination);
      }
      return patchAudioContext;
    } catch(e) { return null; }
  }
  function playPatchSfx(kind) {
    var doc = root.document;
    var control = doc && doc.getElementById('cib-patch-audio-sfx');
    if (control && !control.checked) return false;
    var master = doc && doc.getElementById('audio-toggle');
    if (master && !master.checked) return false;
    var audio = ensureAudioContext();
    if (!audio || !patchAudioMaster) return false;
    var motifs = {
      click:[[760,0.045,'sine',0,0.06]], open:[[500,0.07,'triangle',0,0.07],[760,0.08,'sine',0.055,0.055]], close:[[740,0.07,'sine',0,0.05],[460,0.09,'triangle',0.06,0.045]],
      'toggle-on':[[420,0.07,'square',0,0.045],[660,0.08,'sine',0.055,0.05]], 'toggle-off':[[600,0.07,'triangle',0,0.045],[390,0.08,'sine',0.05,0.035]],
      theme:[[392,0.1,'sine',0,0.045],[523,0.1,'triangle',0.085,0.04],[784,0.13,'sine',0.17,0.04]],
      model:[[300,0.08,'triangle',0,0.05],[450,0.1,'sine',0.08,0.045],[700,0.12,'sine',0.18,0.04]],
      download:[[360,0.1,'triangle',0,0.045],[520,0.1,'triangle',0.1,0.04],[700,0.12,'sine',0.2,0.04]],
      install:[[260,0.13,'square',0,0.035],[392,0.13,'triangle',0.12,0.035],[523,0.16,'sine',0.25,0.04],[784,0.2,'sine',0.42,0.04]],
      surge:[[220,0.22,'sawtooth',0,0.08],[150,0.28,'sawtooth',0.17,0.07],[82,0.36,'triangle',0.36,0.07]]
    };
    var notes = motifs[kind] || motifs.click;
    if (audio.state === 'suspended') { var resume=audio.resume();if(resume&&resume.catch)resume.catch(function(){}); }
    var now = audio.currentTime;
    notes.forEach(function(note) {
      try {
        var oscillator=audio.createOscillator(), gain=audio.createGain(), filter=audio.createBiquadFilter();
        oscillator.type=note[2]; oscillator.frequency.setValueAtTime(note[0],now+note[3]);
        filter.type='lowpass'; filter.frequency.setValueAtTime(Math.min(5000,note[0]*4),now+note[3]);
        gain.gain.setValueAtTime(0.0001,now+note[3]);gain.gain.exponentialRampToValueAtTime(note[4],now+note[3]+0.012);gain.gain.exponentialRampToValueAtTime(0.0001,now+note[3]+note[1]);
        oscillator.connect(filter);filter.connect(gain);gain.connect(patchAudioMaster);oscillator.start(now+note[3]);oscillator.stop(now+note[3]+note[1]+0.02);
      } catch(e) {}
    });
    return true;
  }
  function bindPatchSfxEvents() {
    var doc = root.document;
    if (!doc || doc._cibPatchSfxBound) return;
    doc._cibPatchSfxBound=true;
    doc.addEventListener('change',function(event) {
      var target=event.target;
      if (!target) return;
      if (target.id === 'theme-selector') { playPatchSfx('theme');refreshThemeButtonState(); }
      else if (target.id === 'shape-selector') playPatchSfx('model');
      else if (target.matches && target.matches('input[type="checkbox"]')) playPatchSfx(target.checked?'toggle-on':'toggle-off');
    },true);
    doc.addEventListener('click',function(event) {
      var target=event.target&&event.target.closest?event.target.closest('#top-actions button,#menu-toggle-btn,.fm-row,.cib-fm-grid-card,#btn-explode,#btn-spin-fast,#btn-rec,#fm-close-btn'):null;
      if (!target) return;
      if (target.id === 'btn-explode') playPatchSfx('surge');
      else if (target.id === 'about-system-btn') playPatchSfx('open');
      else playPatchSfx('click');
    },true);
  }
  function mountFileGrid() {
    var doc=root.document, panel=doc&&doc.getElementById('file-manager-panel'), container=doc&&doc.querySelector('#file-manager-panel .fm-container');
    if (!panel || !container) return;
    var list=doc.getElementById('fm-file-list'), preview=doc.getElementById('fm-file-preview');
    var grid=doc.getElementById('cib-fm-grid');
    if (!grid) { grid=doc.createElement('div');grid.id='cib-fm-grid';grid.setAttribute('role','list');if(preview)container.insertBefore(grid,preview);else container.appendChild(grid); }
    var actions=doc.querySelector('#file-manager-panel .fm-header-actions');
    var toggle=doc.getElementById('cib-fm-view-toggle');
    if (!toggle && actions) { toggle=doc.createElement('button');toggle.id='cib-fm-view-toggle';toggle.type='button';toggle.textContent='GRID VIEW';toggle.setAttribute('aria-pressed','false');actions.insertBefore(toggle,actions.firstChild); }
    function filesNow() { return getFiles().slice().sort(function(a,b){return String(a.path||'').localeCompare(String(b.path||''))||String(a.name||'').localeCompare(String(b.name||''),undefined,{numeric:true,sensitivity:'base'});}); }
    function renderGrid(query) {
      var q=String(query||'').trim().toLowerCase(),files=filesNow();grid.innerHTML='';
      files.forEach(function(file) {
        var haystack=(String(file.name||'')+' '+String(file.path||'')+' '+String(file.type||'')).toLowerCase();if(q&&haystack.indexOf(q)===-1)return;
        var card=doc.createElement('button');card.type='button';card.className='cib-fm-grid-card';card.setAttribute('role','listitem');card.setAttribute('aria-label',String(file.name||'')+' · '+String(file.path||''));card.dataset.search=haystack;
        var icon=doc.createElement('span');icon.innerHTML=file.icon||'';icon.setAttribute('aria-hidden','true');
        var name=doc.createElement('span');name.className='cib-fm-grid-name';name.textContent=String(file.name||'unnamed');
        var meta=doc.createElement('span');meta.className='cib-fm-grid-meta';meta.textContent=(file.path||'ROOT')+' · '+(file.size||'0 Byte');
        card.appendChild(icon);card.appendChild(name);card.appendChild(meta);
        card.addEventListener('click',function() {
          if (typeof root.CIB_OS_PREVENT_FILE_SELECT === 'function' && root.CIB_OS_PREVENT_FILE_SELECT(file) === false) return;
          grid.querySelectorAll('.cib-fm-grid-card').forEach(function(item){item.classList.remove('is-selected');});card.classList.add('is-selected');
          if (typeof root.selectFMFile === 'function') root.selectFMFile(file);
        });
        grid.appendChild(card);
      });
      var counter=doc.getElementById('fm-file-count');if(counter&&panel.classList.contains('cib-fm-grid-mode'))counter.textContent=grid.children.length+(q?' matches':' files')+' · GRID';
    }
    function updateSearch() { var search=doc.getElementById('fm-search');renderGrid(search?search.value:''); }
    if (toggle && !toggle._cibGridBound) {
      toggle._cibGridBound=true;
      toggle.addEventListener('click',function() {
        patchGridEnabled=!patchGridEnabled;panel.classList.toggle('cib-fm-grid-mode',patchGridEnabled);
        toggle.textContent=patchGridEnabled?'LIST VIEW':'GRID VIEW';toggle.setAttribute('aria-pressed',String(patchGridEnabled));
        if(patchGridEnabled)updateSearch();else if(typeof root.filterFileManager==='function'){var search=doc.getElementById('fm-search');root.filterFileManager(search?search.value:'');}
        playPatchSfx('click');
      });
    }
    var search=doc.getElementById('fm-search');
    if(search&&!search._cibPatchGridSearchBound){search._cibPatchGridSearchBound=true;search.addEventListener('input',function(){root.setTimeout(updateSearch,0);});}
    if(!panel._cibGridOpenBound){panel._cibGridOpenBound=true;var openButton=doc.getElementById('file-manager-btn');if(openButton)openButton.addEventListener('click',function(){root.setTimeout(function(){if(patchGridEnabled)updateSearch();},0);});}
    root.CIB_OS_RENDER_FILE_GRID=updateSearch;
    return grid;
  }
  var logoCubeVertices = [
    [-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],
    [-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]
  ];
  var logoCubeEdges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
  var logoCubeFaces = [[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
  function drawInstalledLogoCanvas(canvas) {
    var doc = root.document;
    if (!doc || !canvas) return false;
    if (root.powerLogoAnimFrame) {
      try { root.cancelAnimationFrame(root.powerLogoAnimFrame); } catch(e) {}
      root.powerLogoAnimFrame = null;
    }
    var ratio = root.devicePixelRatio || 1;
    var baseWidth = 560, baseHeight = 240;
    var viewportWidth = Number(root.innerWidth) || 1024;
    var cssWidth = Math.max(280, Math.min(720, viewportWidth * 0.9));
    var screenScale = cssWidth / baseWidth;
    var pixelWidth = Math.round(baseWidth * ratio * screenScale);
    var pixelHeight = Math.round(baseHeight * ratio * screenScale);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    canvas.style.width = Math.round(baseWidth * screenScale) + 'px';
    canvas.style.height = Math.round(baseHeight * screenScale) + 'px';
    // Keep the release mark independent of the monitor's optional invert-color effect.
    canvas.style.setProperty('filter','none','important');
    canvas.style.setProperty('mix-blend-mode','normal','important');
    canvas.setAttribute('aria-label','CIB-OS 9.0.0 BASE with PATCH 10.1.1 BETA-1 animated 3D rotating cube logo');
    var context = canvas.getContext('2d');
    if (!context) return false;
    var drawFrame = function(timestamp) {
      if (!canvas.isConnected) { root.powerLogoAnimFrame = null; return; }
      var tick = (Number(timestamp) || Date.now()) / 1000;
      var unit = ratio * screenScale;
      context.globalCompositeOperation = 'source-over';
      context.globalAlpha = 1;
      context.filter = 'none';
      context.shadowBlur = 0;
      context.shadowBlur = 0;
      context.setTransform(unit*2,0,0,unit*2,0,0);
      context.clearRect(0,0,baseWidth/2,baseHeight/2);
      context.save();
      context.lineCap='round'; context.lineJoin='round';
      // Faint phosphor grid and scan marks around the mark.
      context.globalAlpha=.14; context.strokeStyle='#1f9954'; context.lineWidth=.45;
      for(var gx=10;gx<276;gx+=8){context.beginPath();context.moveTo(gx,8);context.lineTo(gx,112);context.stroke();}
      for(var gy=10;gy<116;gy+=8){context.beginPath();context.moveTo(8,gy);context.lineTo(272,gy);context.stroke();}
      context.globalAlpha=1;
      context.fillStyle='rgba(55,255,113,.28)';
      for(var dot=0;dot<14;dot++){
        var dx=(dot*37+Math.floor(tick*13))%91, dy=(dot*23+Math.floor(tick*9))%106;
        context.beginPath();context.arc(17+dx,7+dy,.45+(dot%3)*.12,0,Math.PI*2);context.fill();
      }
      var angleY=tick*.76, angleX=.48+Math.sin(tick*.58)*.11, angleZ=tick*.18;
      var cosY=Math.cos(angleY),sinY=Math.sin(angleY),cosX=Math.cos(angleX),sinX=Math.sin(angleX),cosZ=Math.cos(angleZ),sinZ=Math.sin(angleZ);
      var project=function(point,size){
        var x=point[0],y=point[1],z=point[2];
        var x1=x*cosY+z*sinY, z1=-x*sinY+z*cosY;
        var y1=y*cosX-z1*sinX, z2=y*sinX+z1*cosX;
        var x2=x1*cosZ-y1*sinZ, y2=x1*sinZ+y1*cosZ;
        var perspective=1/(1+z2*.12);
        return {x:58+x2*size*perspective,y:58+y2*size*perspective,z:z2};
      };
      var outer=logoCubeVertices.map(function(point){return project(point,26);});
      var inner=logoCubeVertices.map(function(point){return project([point[0]*.43,point[1]*.43,point[2]*.43],26);});
      var drawEdge=function(points,edge,color,frontWidth,backWidth,alphaBoost){
        var a=points[edge[0]],b=points[edge[1]],front=(a.z+b.z)/2<0;
        context.globalAlpha=(front?.92:.42)+(alphaBoost||0);
        context.strokeStyle=front?color:'#278f5a';
        context.lineWidth=front?frontWidth:backWidth;
        context.shadowColor=front?color:'#1d9c61'; context.shadowBlur=front?8:2;
        context.beginPath();context.moveTo(a.x,a.y);context.lineTo(b.x,b.y);context.stroke();
      };
      // A rotating, faceted cube with visible internal diagonals and a nested core.
      logoCubeEdges.forEach(function(edge,index){drawEdge(outer,edge,index%4===0?'#66f5ff':'#58ff83',1.55,.8,0);});
      context.shadowBlur=3; context.globalAlpha=.48; context.strokeStyle='#38dfff'; context.lineWidth=.65;
      logoCubeFaces.forEach(function(face,index){
        var a=outer[face[0]],b=outer[face[2]];
        context.globalAlpha=((a.z+b.z)/2<0?.62:.28);
        context.beginPath();context.moveTo(a.x,a.y);context.lineTo(b.x,b.y);context.stroke();
      });
      logoCubeEdges.forEach(function(edge){drawEdge(inner,edge,'#3cecff',.9,.5,0);});
      outer.forEach(function(point,index){
        context.globalAlpha=point.z<-.1?.95:.65; context.fillStyle=index%2?'#bbffd1':'#70f8ff';
        context.shadowColor=context.fillStyle;context.shadowBlur=9;
        context.beginPath();context.arc(point.x,point.y,point.z>.2?2:1.45,0,Math.PI*2);context.fill();
      });
      context.globalAlpha=.72;context.fillStyle='#d9fff0';context.shadowColor='#65ff91';context.shadowBlur=10;
      context.beginPath();context.arc(58,58,1.5+Math.sin(tick*3)*.45,0,Math.PI*2);context.fill();
      // Orbital traces and the three coordinate axes echo the old CIB-OS scene.
      context.save();context.translate(58,58);context.rotate(-.42+Math.sin(tick*.32)*.06);
      context.globalAlpha=.46;context.strokeStyle='#27dfff';context.lineWidth=.65;context.setLineDash([2,3]);
      context.beginPath();context.ellipse(0,0,42,14,0,0,Math.PI*2);context.stroke();
      context.setLineDash([]);context.restore();
      context.globalAlpha=.62;context.lineWidth=.7;
      context.strokeStyle='#58ff83';context.beginPath();context.moveTo(58,58);context.lineTo(58,18);context.stroke();
      context.strokeStyle='#45dfff';context.beginPath();context.moveTo(58,58);context.lineTo(31,69);context.stroke();
      context.strokeStyle='#ff7777';context.beginPath();context.moveTo(58,58);context.lineTo(85,68);context.stroke();
      // Right-hand wordmark and tiny telemetry marks make this the release logo, not a generic cube.
      var wordGradient=context.createLinearGradient(108,0,266,0);
      wordGradient.addColorStop(0,'#72ff93');wordGradient.addColorStop(.55,'#d7ffe2');wordGradient.addColorStop(1,'#4adcf5');
      context.globalAlpha=1;context.shadowColor='#51ff89';context.shadowBlur=11;
      context.font='bold 22px monospace';context.fillStyle=wordGradient;context.fillText('CIB-OS',108,48);
      context.shadowBlur=5;context.font='bold 10px monospace';context.fillStyle='#9affb0';context.fillText('PATCH 10.1.1 BETA-1',111,68);
      context.shadowBlur=2;context.font='7px monospace';context.fillStyle='#50e9bd';context.fillText('OS 9.0.0 BASE',111,84);
      context.font='6px monospace';context.fillStyle='#6acb89';context.fillText('PHOSPHOR GRID  ·  WIREFRAME ACTIVE',111,96);
      context.globalAlpha=.66;context.strokeStyle='#2e9d62';context.lineWidth=.7;
      context.beginPath();context.moveTo(108,56);context.lineTo(263,56);context.moveTo(108,101);context.lineTo(263,101);context.stroke();
      for(var bar=0;bar<9;bar++){
        var active=((bar+Math.floor(tick*3))%9)<6;
        context.globalAlpha=active?.85:.24;context.fillStyle=bar%3===0?'#59eaff':'#68ff91';
        context.fillRect(111+bar*16,106,11,2.4);
      }
      context.restore();
      context.globalAlpha=1;context.shadowBlur=0;
      root.powerLogoAnimFrame=root.requestAnimationFrame(drawFrame);
    };
    root.powerLogoAnimFrame=root.requestAnimationFrame(drawFrame);
    if (!canvas._cibLogoResizeBound) {
      canvas._cibLogoResizeBound=true;
      root.addEventListener('resize',function(){drawInstalledLogoCanvas(canvas);},{passive:true});
    }
    return true;
  }
  function applyInstalledCibOsLogo() {
    var doc = root.document;
    if (!doc || !INSTALLED_CIB_OS_LOGO_SVG) return false;
    var link = doc.querySelector('link[rel~="icon"]');
    if (!link) { link = doc.createElement('link'); link.rel = 'icon'; doc.head.appendChild(link); }
    link.type = 'image/svg+xml';
    link.setAttribute('sizes','any');
    link.setAttribute('aria-label','CIB-OS 9.0.0 BASE with PATCH 10.1.1 BETA-1 3D cube logo');
    link.href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(INSTALLED_CIB_OS_LOGO_SVG);
    // The core drawPowerLogo() hook starts the animated canvas once the host runtime is ready.
    return true;
  }
  function mountPatchUiMarkup() {
    if (!root.document) return false;
    // Base controls stay in the HTML. PATCH-only selectors, buttons, themes,
    // meshes and resources are added by installModules() only after installation.
    var installed = hasUpgradeMarker();
    root.patchInstalled = installed;
    root.CIB_OS_PATCH2_VERSION = installed ? (readStoredPatchVersion() || TARGET_VERSION) : null;
    root.CIB_OS_PATCH_ADDON_VERSION = root.CIB_OS_PATCH2_VERSION;
    if (hasCurrentVersionInstalled()) applyInstalledCibOsLogo();
    return true;
  }
  function bindPatchManagerNavigation() {
    var doc = root.document;
    if (!doc) return;
    var button = doc.getElementById('btn-load-patches');
    var panel = doc.getElementById('patches-panel');
    if (button && panel && !button._cibPatchManagerBound) {
      button._cibPatchManagerBound = true;
      button.addEventListener('click', function() {
        if (panel.style.display === 'block') {
          panel.style.display = 'none';
button.textContent = '☰ PATCH';
          button.setAttribute('aria-expanded','false');
          return;
        }
        panel.style.display = 'block';
        var filePanel = doc.getElementById('file-manager-panel');
        var statsPanel = doc.getElementById('stats-panel');
        if (filePanel) filePanel.style.display = 'none';
        if (statsPanel) statsPanel.style.display = 'none';
        var fileButton = doc.getElementById('file-manager-btn');
        var statsButton = doc.getElementById('stats-btn');
        if (fileButton) { fileButton.textContent = '☰ FILE-MANAGER'; fileButton.setAttribute('aria-expanded','false'); }
        if (statsButton) { statsButton.textContent = '☰ STATS'; statsButton.setAttribute('aria-expanded','false'); }
        button.textContent = '✖ PATCH';
        button.setAttribute('aria-expanded','true');
        renderPatchManager();
      });
    }
    var close = doc.getElementById('patches-close-btn');
    if (close && panel && !close._cibPatchManagerBound) {
      close._cibPatchManagerBound = true;
      close.addEventListener('click', function() {
        panel.style.display = 'none';
        if (button) { button.textContent = '☰ PATCH'; button.setAttribute('aria-expanded','false'); button.focus(); }
      });
    }
  }
  function bootPatchShell() {
    if (!root.document) return;
    bindPatchManagerNavigation();
    var installed = hasUpgradeMarker();
    root.patchInstalled = installed;
    patchDownloaded = hasDownloadMarker();
    root.CIB_OS_PATCH2_VERSION = installed ? (readStoredPatchVersion() || TARGET_VERSION) : null;
    root.CIB_OS_PATCH_ADDON_VERSION = root.CIB_OS_PATCH2_VERSION;
    // These shell-level controls and meters are available before PATCH is installed.
    mountAboutPanel();
    mountGpuReadout();
    injectPatchStyles();
    if (!gpuTimer) startGpuMonitor();
    if (!installed) return;
    mountPatchUiMarkup();
    installThemeAPI();
    mountFileGrid();
    renderUserFileManagerTools();
    bindPatchSfxEvents();
  }
  var PATCH_INSTALL_CPU_LOAD = 6.0;
  function getProgressElements() {
    var doc=root.document;
    if (!doc) return {};
    return {container:doc.getElementById('patch-progress-container'),text:doc.getElementById('patch-progress-text'),bar:doc.getElementById('patch-progress-bar'),cpu:doc.getElementById('patch-cpu-load')};
  }
  function setProgress(progress,text) {
    var el=getProgressElements();
    if(!el.container||!el.text||!el.bar)return false;
    var value=Number(progress);
    if(!Number.isFinite(value))value=0;
    value=Math.max(0,Math.min(100,value));
    var progressText=value.toFixed(1);
    el.container.style.display='block';
    el.container.setAttribute('aria-busy',String(value < 100));
    el.bar.style.width=progressText+'%';
    el.bar.setAttribute('aria-valuenow',progressText);
    el.bar.setAttribute('aria-valuetext',Math.round(value)+' percent complete');
    el.text.textContent=String(text == null ? '' : text);
    if (root.CIB_OS_PATCH_INSTALL_ACTIVE && typeof root.CIB_OS_UPDATE_CPU_WORKLOAD === 'function') {
      try { root.CIB_OS_UPDATE_CPU_WORKLOAD(); } catch(e) {}
    }
    var sample = root.CIB_OS_CPU_WORKLOAD || {};
    var measured = Number(sample.percent);
    if (!Number.isFinite(measured)) measured = 0;
    if(el.cpu)el.cpu.textContent='CPU: '+measured.toFixed(4)+'% · simulation';
    return true;
  }
  function setPatchInstallCpuLoad(active) {
    root.CIB_OS_PATCH_INSTALL_CPU_LOAD = active ? PATCH_INSTALL_CPU_LOAD : 0;
    root.CIB_OS_PATCH_INSTALL_ACTIVE = !!active;
    if (typeof root.CIB_OS_UPDATE_CPU_WORKLOAD === 'function') {
      try { root.CIB_OS_UPDATE_CPU_WORKLOAD(); } catch(e) {}
    }
  }
  function failPatchInstall(error) {
    if (patchInstallTimer) root.clearInterval(patchInstallTimer);
    patchInstallTimer = null;
    patchWorkflowBusy = false;
    setPatchInstallCpuLoad(false);
    setProgress(100,'INSTALL FAILED · CHECK SYSTEM LOG AND RETRY');
    if (typeof root.printTerm === 'function') root.printTerm('>> PATCH INSTALL FAILED: ' + String(error && error.message ? error.message : 'UNKNOWN ERROR').slice(0,120) + ' <<');
    renderPatchManager();
  }
  function renderPatchManager() {
    var doc=root.document,pList=doc&&doc.getElementById('patches-list');if(!pList)return;
    root.patchInstalled=hasUpgradeMarker();patchDownloaded=hasDownloadMarker();
    var installedVersion=CURRENT_SYSTEM_VERSION;
    var addonVersion=readStoredPatchVersion();
    var addonInstalled=hasCurrentVersionInstalled();
    while(pList.firstChild)pList.removeChild(pList.firstChild);
    var card=doc.createElement('div');card.className='cib-patch-manager-card';
    card.style.cssText='border:1px solid var(--prim-dim);padding:10px;background:rgba(255,255,255,.025);display:flex;flex-direction:column;gap:7px';
    var title=doc.createElement('strong');title.textContent='CIB-OS ADD-ON · PATCH-1 ' + TARGET_VERSION + ' · CIB-OS ' + installedVersion;
    var description=doc.createElement('div');description.style.cssText='font-size:10px;line-height:1.5;opacity:.86';description.textContent='PATCH-1 ' + TARGET_VERSION + ' is an optional local add-on for CIB-OS ' + installedVersion + '; it adds features and resources without replacing the OS version. INSTALL runs for about 10 seconds. CPU and GPU figures are simulated and do not report host hardware.';
    var status=doc.createElement('div');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.textContent=addonInstalled?'STATUS: ADD-ON INSTALLED · PATCH-1 ' + TARGET_VERSION + ' · CIB-OS ' + installedVersion:(root.patchInstalled?'STATUS: PATCH ADD-ON ' + (addonVersion || 'LEGACY') + ' · UPDATE AVAILABLE':(patchDownloaded?'STATUS: ADD-ON CACHED · READY TO INSTALL':'STATUS: ADD-ON AVAILABLE'));
    var actions=doc.createElement('div');actions.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap';
    var button=doc.createElement('button');button.id='btn-run-patch1-install';button.type='button';button.className='fm-btn';
    if(addonInstalled){button.textContent='INSTALLED';button.disabled=true;}else if(patchWorkflowBusy){button.textContent='WORKING…';button.disabled=true;}else{button.textContent=patchDownloaded?'INSTALL':'DOWNLOAD';button.disabled=false;}
    button.setAttribute('aria-label',button.disabled?'PATCH-1 add-on status: '+button.textContent:(patchDownloaded?'Install optional PATCH-1 add-on':'Download optional PATCH-1 add-on'));
    actions.appendChild(status);actions.appendChild(button);card.appendChild(title);card.appendChild(description);card.appendChild(actions);
    var cpu=doc.getElementById('patch-cpu-load');if(!cpu){cpu=doc.createElement('div');cpu.id='patch-cpu-load';cpu.className='cib-patch-note';}
    var currentCpu=Number((root.CIB_OS_CPU_WORKLOAD||{}).percent);if(!Number.isFinite(currentCpu))currentCpu=0;
    cpu.setAttribute('aria-label','Simulated CIB-OS CPU workload, not host telemetry');
    cpu.textContent='CPU: '+currentCpu.toFixed(4)+'% · simulated';
    if(!root.patchInstalled)card.appendChild(cpu);
    pList.appendChild(card);
    if(!button.disabled)button.addEventListener('click',startPatchWorkflow);
    return card;
  }
  function startPatchWorkflow() {
    if(patchWorkflowBusy||hasCurrentVersionInstalled())return false;
    patchDownloaded=hasDownloadMarker();
    var progress=getProgressElements();if(!progress.container||!progress.text||!progress.bar)return false;
    if(!patchDownloaded){
      patchWorkflowBusy=true;renderPatchManager();
      var started=Date.now(),duration=1550+Math.floor(Math.random()*451);
      setProgress(0,'DOWNLOADING OPTIONAL PATCH ADD-ON… 0%');
      try { playPatchSfx('download'); } catch(e) {}
      if(patchDownloadTimer)root.clearInterval(patchDownloadTimer);
      patchDownloadTimer=root.setInterval(function(){
        try {
          var pct=Math.min(100,(Date.now()-started)/duration*100);
          setProgress(pct,'DOWNLOADING LOCAL ADD-ON… '+Math.floor(pct)+'%');
          if(pct>=100){
            root.clearInterval(patchDownloadTimer);patchDownloadTimer=null;patchWorkflowBusy=false;patchDownloaded=true;
            setPatchDownloaded(true);setProgress(100,'DOWNLOAD COMPLETE · ADD-ON IS READY TO INSTALL');
            if(typeof root.printTerm==='function')root.printTerm('>> PATCH ADD-ON DOWNLOAD COMPLETE <<');
            renderPatchManager();
          }
        } catch(error) {
          if(patchDownloadTimer)root.clearInterval(patchDownloadTimer);
          patchDownloadTimer=null;patchWorkflowBusy=false;
          setProgress(100,'DOWNLOAD FAILED · CHECK SYSTEM LOG AND RETRY');
          if(typeof root.printTerm==='function')root.printTerm('>> PATCH DOWNLOAD FAILED <<');
          renderPatchManager();
        }
      },90);
      return true;
    }
    patchWorkflowBusy=true;renderPatchManager();
    setPatchInstallCpuLoad(true);
    try { playPatchSfx('install'); } catch(e) {}
    var durationMs=10000+Math.floor(Math.random()*201),installStarted=Date.now();
    setProgress(0,'INSTALLING OPTIONAL PATCH ADD-ON… 0%');
    if(patchInstallTimer)root.clearInterval(patchInstallTimer);
    try {
      patchInstallTimer=root.setInterval(function(){
        try {
          var elapsed=Date.now()-installStarted,pct=Math.min(100,elapsed/durationMs*100);
          setProgress(pct,'INSTALLING PATCH ADD-ON 10.1.1 BETA-1… '+Math.floor(pct)+'%');
          if(pct>=100){root.clearInterval(patchInstallTimer);patchInstallTimer=null;completePatchAddonInstall();}
        } catch(error) { failPatchInstall(error); }
      },100);
    } catch(error) { failPatchInstall(error); }
    return true;
  }
  var patchFinalizationTimer=null;
  function completePatchAddonInstall() {
    setProgress(99.5,'INSTALL COMPLETE · FINALIZING PATCH…');
    if(patchFinalizationTimer)root.clearTimeout(patchFinalizationTimer);
    patchFinalizationTimer=root.setTimeout(function(){
      patchFinalizationTimer=null;
      finishPatchAddonInstall();
    },750);
    return true;
  }
  function finishPatchAddonInstall() {
    var ok=false,installError=null;
    try { ok=install({silent:true,skipRestore:false}); } catch(error) { installError=error; }
    setPatchInstallCpuLoad(false);
    if(!ok){
      patchWorkflowBusy=false;
      setProgress(100,'INSTALL FAILED · CHECK SYSTEM LOG AND RETRY');
      if(installError&&typeof root.printTerm==='function')root.printTerm('>> PATCH INSTALL FAILED: '+String(installError.message||installError).slice(0,120)+' <<');
      renderPatchManager();return false;
    }
    setPatchInstalled(TARGET_VERSION);
    setStatsFlag('pendingUpdateBoot',false);
    setStatsFlag('pendingRebootBoot',false);
    root.CIB_OS_PATCH2_VERSION=TARGET_VERSION;root.CIB_OS_PATCH_ADDON_VERSION=TARGET_VERSION;root.CIB_OS_SYSTEM_VERSION=CURRENT_SYSTEM_VERSION;root.patchInstalled=true;
    patchWorkflowBusy=false;
    if(typeof root.printTerm==='function')root.printTerm('>> PATCH-1 '+TARGET_VERSION+' INSTALLED · '+CURRENT_SYSTEM_VERSION+' BASE RETAINED · SHUTTING DOWN; NEXT POWER-ON IS MANUAL <<');
    try { playPatchSfx('install'); } catch(e) {}
    setProgress(100,'PATCH-1 INSTALLED · SYSTEM SHUTTING DOWN; POWER ON MANUALLY.');
    if(root.systemOn===true&&typeof root.CIB_OS_SHUTDOWN==='function')root.CIB_OS_SHUTDOWN();
    else if(typeof root.printTerm==='function')root.printTerm('>> SYSTEM ALREADY OFF · PATCH IS INSTALLED; POWER ON MANUALLY <<');
    renderPatchManager();
    return true;
  }
  var COMMAND_HANDLERS = {
    overload_core: function() { return runPatchCommand('OVERLOAD_CORE(140,200,30)'); },
    turbo_spin: function() { return runPatchCommand('TURBO_SPIN(3000)'); },
    capture_frame_png: function() { return runPatchCommand('SYSTEM.Capture_frame_PNG'); },
    capture_system_png: function() { return runPatchCommand('SYSTEM.Capture_SYSTEM_PNG'); },
    record_video: function() { return runPatchCommand('SYSTEM.REC_VIDEO'); },
    mesh_validate: function() {
      var files = getFiles().filter(function(file) { return file.type === 'asset' && /\.obj$/i.test(file.name); });
      var results = files.map(function(file) {
        var mesh = parseWavefrontOBJ(file.content || '');
        return { name:file.name, mesh:mesh };
      });
      var valid = results.filter(function(item) { return !!item.mesh; }).length;
      var report = 'OBJ ASSET VALIDATION\nVALID: ' + valid + ' / ' + results.length + '\n' + results.map(function(item) {
        return item.name + ': ' + (item.mesh ? 'VALID V=' + item.mesh.vertices.length / 3 + ' F=' + item.mesh.faces.length + ' E=' + edgesForModel(item.mesh).length : 'INVALID');
      }).join('\n');
      printPreview(report);
      term('>> OBJ VALIDATION: ' + valid + '/' + results.length + ' ASSETS VALID <<');
      return results.length > 0 && valid === results.length;
    },
    mesh_export_current: function() {
      var selector = root.document && root.document.getElementById('shape-selector');
      var modelName = selector ? selector.value : (root.shapeSelector && root.shapeSelector.value);
      var mesh = root.shapeData && root.shapeData[modelName];
      if (!mesh) { term('>> OBJ EXPORT ERROR: ACTIVE MODEL NOT FOUND <<'); return false; }
      var payload = meshToOBJ(modelName, mesh);
      if (!downloadText(payload, modelName + '.obj', 'text/plain')) { term('>> OBJ EXPORT ERROR: DOWNLOAD UNAVAILABLE <<'); return false; }
      term('>> OBJ EXPORTED: ' + modelName + '.obj (' + utf8ByteLength(payload) + ' BYTES) <<');
      return true;
    },
    mesh_list: function() {
      var registry = root.shapeData || {}, names = Object.keys(registry);
      var rows = names.map(function(name) {
        var mesh = registry[name];
        return name + ' | V=' + (mesh.vertices.length / 3) + ' | F=' + mesh.faces.length + ' | E=' + edgesForModel(mesh).length;
      });
      printPreview('REGISTERED MESHES: ' + names.length + '\n' + rows.join('\n'));
      term('>> MESH REGISTRY: ' + names.length + ' MODELS <<');
      return names.length;
    },
    lifecycle_audio_test: function() {
      var audio = ensureLifecycleAudio();
      if (!audio) { term('>> LIFECYCLE AUDIO TEST UNAVAILABLE: WEB AUDIO NOT SUPPORTED <<'); return false; }
      if (audio.state !== 'running') requestLifecycleResume(audio);
      for (var i = 0; i < 3; i++) (function(index) {
        root.setTimeout(function() { playLifecycleSound('boot', index); }, index * 180);
      })(i);
      term('>> LIFECYCLE AUDIO TEST: 3 TONE REQUESTS QUEUED; PLAYBACK DEPENDS ON BROWSER AUDIO POLICY <<');
      return true;
    },
    ram_snapshot: function() {
      var sample = refreshCibRamReadout();
      var line = 'RAM USED: ' + sample.used + ' KB / ' + sample.total + ' KB | HEAP: ' + sample.pct + '% | SAMPLE INTERVAL: 100 ms';
      printPreview(line);
      term('>> ' + line + ' <<');
      return sample;
    },
    refresh_image_size: function() {
      var total = refreshSystemImageSize(getFiles());
      var text = (total / 1048576).toFixed(2) + ' MB';
      term('>> SYSTEM IMAGE SIZE RECALCULATED: ' + text + ' <<');
      var panel = root.document && root.document.getElementById('file-manager-panel');
      if (panel && panel.style.display === 'block' && typeof root.renderFileManager === 'function') root.renderFileManager();
      return total;
    }
  };
  function installModules() {
    if (!root.document || (!patchInstallAuthorized && !hasUpgradeMarker())) return false;
    var files = getFiles();
    ensurePatchModelsRegistered();
    installPatchControls();
    ensurePatchThemeFiles(files);
    ensurePatchCheckboxFiles(files);
    ensurePatchDeferredSystemFiles(files);
    ensureUserWorkspace(files);
    injectPatchStyles();
    mountFileGrid();
    mountPanelsControl();
    renderUserFileManagerTools();
    var patchModels = ensurePatchModelAssets(files);
    refreshInstalledInventoryMetadata(files);
    for (var legacyResourceIndex = files.length - 1; legacyResourceIndex >= 0; legacyResourceIndex--) {
      var legacyResource = files[legacyResourceIndex];
      if (legacyResource && ((legacyResource.name === 'boot_logo_v10.txt' && legacyResource.path === 'System/Boot') || ((legacyResource.name === 'system_upgrade_10.0.0.txt' || legacyResource.name === 'system_upgrade_9.0.12.txt') && legacyResource.path === 'System/Updates'))) files.splice(legacyResourceIndex, 1);
    }
    var removedPatchComponents = getRemovedPatchComponentIds();
    MODULE_RESOURCES.forEach(function(resource) {
      if (isPatchComponentRemoved(resource.name,resource.path,removedPatchComponents)) {
        for (var removedIndex = files.length - 1; removedIndex >= 0; removedIndex--) {
          if (files[removedIndex] && files[removedIndex].name === resource.name && files[removedIndex].path === resource.path) files.splice(removedIndex,1);
        }
        return;
      }
      var existingIndex = files.findIndex(function(file) { return file.name === resource.name && file.path === resource.path; });
      var copy = {};
      Object.keys(resource).forEach(function(key) { copy[key] = resource[key]; });
      copy.icon = (resource.type === 'command' || resource.type === 'command-btn') ? (root.SVG_FILE_CMD || '') : (resource.type === 'render-file' ? (root.SVG_FILE_THM || '') : (resource.type === 'control-box' ? (root.SVG_FILE_SHD || '') : (root.SVG_FILE_TXT || '')));
      copy.size = '0 Byte';
      copy.date = '2026-08-30';
      copy._cibPatchModule = true;
      if (existingIndex === -1) files.push(copy);
      else if (files[existingIndex]._cibPatchModule) Object.assign(files[existingIndex], copy);
    });
    ensurePatchStorageSector(files);
    root.CIB_OS_PATCH_COMMANDS = root.CIB_OS_PATCH_COMMANDS || {};
    Object.keys(COMMAND_HANDLERS).forEach(function(name) { root.CIB_OS_PATCH_COMMANDS[name] = COMMAND_HANDLERS[name]; });
    root.CIB_OS_PATCH_MODULES = ['PATCH-1 Theme + Feature API', 'Four Companion Meshes', 'Lifecycle + Interface Audio', 'CPU + GPU Estimates', 'About System', 'Responsive File Grid', 'USER File Create/Edit/Delete + Folder Create/Rename/Delete', 'Deferred System Resources', 'RAM and Image Size'];
    root.CIB_OS_PATCH_MODEL_ASSETS = patchModels.models.slice();
    root.CIB_OS_PATCH_CHECKBOX_PROFILES = files.filter(function(file) { return file && file._cibPatchControlProfile; }).map(function(file) { return file.name; });
    refreshSystemImageSize(files);
    var filePanel = root.document.getElementById('file-manager-panel');
    if (filePanel && filePanel.style.display === 'block' && typeof root.renderFileManager === 'function') root.renderFileManager();
    var patchesPanel = root.document.getElementById('patches-panel');
    if (patchesPanel && patchesPanel.style.display === 'block' && typeof root.renderPatches === 'function') root.renderPatches();
    registerPatchChangeLogEntry();
    root.CIB_OS_PATCH1_COMPONENT_INVENTORY = getPatchComponentInventory();
    var settingsPanel=root.document.getElementById('cib-settings-panel');
    if(settingsPanel)renderPatchComponentManager(root.document,settingsPanel);
    return true;
  }
  function refreshPatchComponentMount() {
    var previousAuthorization=patchInstallAuthorized;
    patchInstallAuthorized=true;
    try { return installModules(); }
    finally { patchInstallAuthorized=previousAuthorization; }
  }
  function updatePatchComponentRemoval(ids,remove) {
    var requested=normalizePatchComponentIds(ids),current=getRemovedPatchComponentIds(),next;
    if(remove) next=normalizePatchComponentIds(current.concat(requested));
    else next=current.filter(function(id){return requested.indexOf(id)===-1;});
    var changed=next.length!==current.length||next.some(function(id,index){return id!==current[index];});
    if(!changed)return {ok:true,changed:false,removed:current.slice(),persisted:true};
    var persisted=writeRemovedPatchComponentIds(next);
    var settingsPanel=root.document&&root.document.getElementById('cib-settings-panel');
    if(settingsPanel&&settingsPanel._cibSettingsState)settingsPanel._cibSettingsState.removedPatchComponents=next.slice();
    var mounted=refreshPatchComponentMount();
    return {ok:!!mounted,changed:true,removed:next.slice(),persisted:!!persisted};
  }
  function removePatchComponents(ids) { return updatePatchComponentRemoval(ids,true); }
  function restorePatchComponents(ids) { return updatePatchComponentRemoval(ids,false); }
  function restoreAllPatchComponents() { return restorePatchComponents(PATCH_REMOVABLE_COMPONENTS.map(function(component){return component.id;})); }
  function install(options) {
    options = options || {};
    if (!root.document) return false;
    try {
      migrateVersionState();
      root.CIB_OS_CPU_PROFILE = Object.assign({}, PATCH_HARDWARE_PROFILE.cpu);
      root.CIB_OS_GPU_PROFILE = Object.assign({}, PATCH_HARDWARE_PROFILE.gpu);
      root.CIB_OS_ROM_PROFILE = Object.assign({}, PATCH_HARDWARE_PROFILE.rom);
      root.CIB_OS_DISPLAY_PROFILE = Object.assign({}, PATCH_HARDWARE_PROFILE.display);
      root.CIB_OS_RAM_PROFILE = Object.assign({}, PATCH_HARDWARE_PROFILE.ram);
      root.CIB_OS_HARDWARE_PROFILE = { cpu:root.CIB_OS_CPU_PROFILE, gpu:root.CIB_OS_GPU_PROFILE, rom:root.CIB_OS_ROM_PROFILE, display:root.CIB_OS_DISPLAY_PROFILE, ram:root.CIB_OS_RAM_PROFILE };
      var cpuMeter = root.document.getElementById('cpu-value');
      if (cpuMeter) cpuMeter.title = 'Simulated CIB-OS CPU percentage; not host telemetry.';
      // All PATCH-owned controls are mounted together from the companion. The
      // base HTML intentionally has no placeholder checkbox to anchor onto.
      patchInstallAuthorized = true;
      var modulesReady = false;
      try { modulesReady = installModules(); } finally { patchInstallAuthorized = false; }
      if (!modulesReady) return false;
      setPatchInstalled(TARGET_VERSION);
      root.CIB_OS_PATCH_CONTROL_IDS = getPatchControlIds();
      storeSystemVersion(CURRENT_SYSTEM_VERSION);
      storePatchVersion(TARGET_VERSION);
      root.system_id = 'CIB-OS v' + TARGET_VERSION;
      root.systemVersionLabel = TARGET_VERSION;
      root.CIB_OS_RUNTIME_VERSION = TARGET_VERSION;
      root.CIB_OS_SYSTEM_VERSION = CURRENT_SYSTEM_VERSION;
      if (root.document.getElementById('cib-about-panel') || root.document.getElementById('cib-about-dialog')) ensureInlineAboutPanel(root.document);
      var versionElement = root.document.getElementById('sys-id');
      if (versionElement) versionElement.textContent = root.system_id;
      root.document.title = root.system_id + ' · CRT Retro Station';
      mountPatchUiMarkup();
      root.CIB_OS_PATCH2_VERSION = readStoredPatchVersion() || TARGET_VERSION;
      root.CIB_OS_PATCH_ADDON_VERSION = root.CIB_OS_PATCH2_VERSION;
      if (hasCurrentVersionInstalled()) applyInstalledCibOsLogo();
      if (!options.skipRestore) {
        if (typeof root.loadCookies === 'function') root.loadCookies();
        var theme = root.document.getElementById('theme-selector');
        if (theme && typeof root.applyTheme === 'function') root.applyTheme(theme.value);
        var shape = root.document.getElementById('shape-selector');
        if (shape && typeof root.loadShape === 'function') root.loadShape(shape.value);
        if (typeof root.CIB_OS_UPDATE_CPU_WORKLOAD === 'function') root.CIB_OS_UPDATE_CPU_WORKLOAD();
      }
      if (typeof root.patchInstalled !== 'undefined') root.patchInstalled = true;
      bootPatchShell();
      renderUserFileManagerTools();
      if (typeof root.CIB_OS_SYNC_USER_SETTINGS === 'function') root.CIB_OS_SYNC_USER_SETTINGS();
      if (!options.silent) term('>> PATCH-1 ADD-ON MOUNTED: FEATURE API + THEME API + GPU/ABOUT + OPTIONAL RESOURCES + ' + ((root.CIB_OS_PATCH_MODEL_ASSETS || []).length) + ' MODEL OBJ ASSETS READY · CIB-OS ' + CURRENT_SYSTEM_VERSION + ' <<');
      return true;
    } catch(e) {
      patchInstallAuthorized = false;
      term('>> PATCH 1 ERROR: ' + (e && e.message ? e.message : e) + ' <<');
      return false;
    }
  }
  function hasInstallMarker() {
    return hasUpgradeMarker();
  }
  root.CIB_OS_PATCH1 = {
    install:install,
    installModules:installModules,
    modules:MODULES,
    parseWavefrontOBJ:parseWavefrontOBJ,
    meshToOBJ:meshToOBJ,
    edgesForModel:edgesForModel,
    ensurePatchModelAssets:ensurePatchModelAssets,
    ensurePatchCheckboxFiles:ensurePatchCheckboxFiles,
    getPatchControlIds:getPatchControlIds,
    getAddonVersion:readStoredPatchVersion,
    getPatchComponentInventory:getPatchComponentInventory,
    removePatchComponents:removePatchComponents,
    restorePatchComponents:restorePatchComponents,
    restoreAllPatchComponents:restoreAllPatchComponents,
    getSystemVersion:function() { return CURRENT_SYSTEM_VERSION; },
    migrateVersionState:migrateVersionState,
    playLifecycleSound:playLifecycleSound,
    primeLifecycleAudio:primeLifecycleAudio,
    getRAM:getRAM,
    refreshCibRamReadout:refreshCibRamReadout,
    virtualArtifactTargetBytes:virtualArtifactTargetBytes,
    formatVirtualSize:formatVirtualSize,
    virtualFileDiskBytes:virtualFileDiskBytes,
    collectVirtualDirectoryPaths:collectVirtualDirectoryPaths,
    refreshSystemImageSize:refreshSystemImageSize,
    renderPatchManager:renderPatchManager,
    startPatchWorkflow:startPatchWorkflow,
    mountPanelsControl:mountPanelsControl,
    mountMobileActionsMenu:mountMobileActionsMenu,
    handlePanelsBoot:handlePanelsBoot,
    readCibPanelSettings:readCibPanelSettings,
    applyCibPanelSettings:applyCibPanelSettings,
    refreshGpuReadout:refreshGpuReadout,
    resetGpuDisplayPulse:resetGpuDisplayPulse,
    playPatchSfx:playPatchSfx,
    installPatchControls:installPatchControls,
    ensurePatchDeferredSystemFiles:ensurePatchDeferredSystemFiles,
    ensureUserWorkspace:ensureUserWorkspace,
    createUserFile:createUserFile,
    createUserFolder:createUserFolder,
    renameUserFolder:renameUserFolder,
    updateUserFile:updateUserFile,
    deleteUserFile:deleteUserFile,
    deleteUserFolder:deleteUserFolder,
    saveUserWorkspace:saveUserWorkspace,
    normalizeUserDirectory:normalizeUserDirectory,
    normalizeUserFileName:normalizeUserFileName,
    isWritableUserFile:isWritableUserFile,
    renderUserFileManagerTools:renderUserFileManagerTools,
    features:Object.keys(PATCH_FEATURE_ID_MAP),
    commands:Object.keys(PATCH_COMMAND_BUTTONS),
    getFeature:getPatchFeature,
    setFeature:setPatchFeature,
    runCommand:runPatchCommand,
    getFeatureSnapshot:getPatchFeatureSnapshot,
    addChangeLogEntry:addChangeLogEntry,
    themeMethods:Object.keys(THEME_METHOD_KEYS),
    drawInstalledLogoCanvas:drawInstalledLogoCanvas
  };
  root.mountCIBOSPatchModules = installModules;
  root.renderPatches = renderPatchManager;
  root.installPatch1 = install;
  // These are the implementations used by the host once the companion loads.
  // The host keeps its own copies as a fallback for single-file previews.
  root.parseWavefrontOBJ = parseWavefrontOBJ;
  root.meshToOBJ = meshToOBJ;
  root.ensureCIBOSPatchModelAssets = ensurePatchModelAssets;
  root.playLifecycleSound = playLifecycleSound;
  root.getRAM = getRAM;
  root.getRAMSnapshot = getRAM;
  root.setCibRamTestOverride = function(usedKB){root.CIB_OS_RAM_TEST_OVERRIDE_KB=Number(usedKB);return refreshCibRamReadout();};
  root.clearCibRamTestOverride = function(){delete root.CIB_OS_RAM_TEST_OVERRIDE_KB;return refreshCibRamReadout();};
  root.refreshCibRamReadout = refreshCibRamReadout;
  root.refreshSystemImageSize = refreshSystemImageSize;
  if (root.document) {
    // Normalize legacy storage before the host builds its visible system ID.
    migrateVersionState();
    mountPatchUiMarkup();
    var autoInstall = function() {
      bootPatchShell();
      // A saved installed marker means PATCH-1 is restored silently on each page load.
      if (hasInstallMarker()) install({ silent:true, preserveVersion:true });
    };
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', autoInstall, { once:true });
    else autoInstall();
  }
})(typeof window !== 'undefined' ? window : globalThis);
