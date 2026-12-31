// Drawing.js — Canvas 2D utility library v2.0.0
// Global DRAW object — no class instantiation needed
//
// CDN distribution file names:
//   current version : Drawing_2.0.0.js
//   latest alias    : Drawing_latest.js
var DRAW = {
  // Library version string
  version: '2.0.0',
  // CDN file name of the current published version
  file: 'Drawing_2.0.0.js',
  // CDN file name of the rolling "latest" alias
  latestFile: 'Drawing_latest.js',
  // Internal canvas element reference
  _el: null,
  // Internal 2D rendering context
  _ctx: null,
  // Animation frame id for loop control
  _rafId: null,
  // Whether the animation loop is active
  _running: false,
  // Start timestamp for elapsed time calculation
  _startTime: null,
  // Frozen time value used when loop is paused externally
  _frozenT: 0,
  // Last known time before pause
  _lastT: 0,
  // Registered keyboard handler functions
  _keyHandlers: [],
  // Registered mouse handler functions
  _mouseHandlers: [],
  // Shared pointer states of every canvas that registered a mouse handler
  _pointerStates: [],
  // Named variable storage used by DRAW.let
  _vars: {},
  // Named counters storage used by DRAW.count
  _counters: {},
  // Internal: invalidate the cached canvas rects when the page scrolls or resizes
  _pointerWatch: function() {
    // Derived instances (Object.create(DRAW)) inherit the parent's flag, so
    // only an own property counts — otherwise their rects never invalidate.
    if (Object.prototype.hasOwnProperty.call(this, '_pointerWatched')) return;
    this._pointerWatched = true;
    var self = this;
    var invalidate = function() {
      var states = self._pointerStates || [];
      for (var i = 0; i < states.length; i++) states[i].dirty = true;
    };
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('scroll', invalidate, { passive: true });
      window.addEventListener('resize', invalidate, { passive: true });
    }
  },
  // Internal check — warns developer if canvas not yet created
  _check: function(name) {
    if (!this._ctx) {
      console.error(
        '[DRAW Error]: Cannot call DRAW.' + name + '() — canvas not created yet. Call DRAW.canvas() first.'
      );
      return false;
    }
    return true;
  },
  // Apply a style object to the context before drawing
  _applyStyle: function(s) {
    if (!s) s = {};
    this._ctx.globalAlpha = s.alpha !== undefined ? s.alpha : 1;
    this._ctx.fillStyle = s.fill !== undefined ? s.fill : 'white';
    this._ctx.strokeStyle = s.stroke !== undefined ? s.stroke : 'transparent';
    this._ctx.lineWidth = s.weight !== undefined ? s.weight : 1;
    this._ctx.lineCap = s.cap || 'butt';
    this._ctx.lineJoin = s.join || 'miter';
    if (s.font) this._ctx.font = s.font;
    if (s.dash) this._ctx.setLineDash(s.dash);
    else this._ctx.setLineDash([]);
    if (s.shadow) {
      this._ctx.shadowBlur = s.shadow;
      this._ctx.shadowColor = s.shadowColor || 'rgba(0,0,0,0.5)';
      this._ctx.shadowOffsetX = s.shadowOffsetX || 0;
      this._ctx.shadowOffsetY = s.shadowOffsetY || 0;
    } else {
      this._ctx.shadowBlur = 0;
      this._ctx.shadowColor = 'transparent';
      this._ctx.shadowOffsetX = 0;
      this._ctx.shadowOffsetY = 0;
    }
  },
  // Fill and optionally stroke based on style object
  _finish: function(s) {
    if (!s) s = {};
    if (s.fill === undefined || s.fill !== 'transparent') this._ctx.fill();
    if (s.stroke && s.stroke !== 'transparent') this._ctx.stroke();
  },
    // CANVAS CREATION AND SETUP
    // Create and append a canvas element to document body
  canvas: function(width, height, bgColor) {
    if (width === undefined) width = 600;
    if (height === undefined) height = 400;
    if (bgColor === undefined) bgColor = '#111';
    this._el = document.createElement('canvas');
    this._el.width = width;
    this._el.height = height;
    this._el.style.background = bgColor;
    this._el.style.display = 'block';
    document.body.appendChild(this._el);
    this._ctx = this._el.getContext('2d');
    console.log('[DRAW]: Canvas ' + width + 'x' + height + ' created.');
    return this;
  },
  // Resize existing canvas to new dimensions
  resize: function(w, h) {
    if (!this._check('resize')) return this;
    this._el.width = w || window.innerWidth;
    this._el.height = h || window.innerHeight;
    return this;
  },
  // Make canvas fill the entire browser window
  fullscreen: function() {
    if (!this._check('fullscreen')) return this;
    this._el.width = window.innerWidth;
    this._el.height = window.innerHeight;
    this._el.style.position = 'fixed';
    this._el.style.top = '0';
    this._el.style.left = '0';
    window.addEventListener('resize', () => {
      this._el.width = window.innerWidth;
      this._el.height = window.innerHeight;
    });
    return this;
  },
  // Return canvas pixel width
  width: function() {
    if (!this._check('width')) return 0;
    return this._el.width;
  },
  // Return canvas pixel height
  height: function() {
    if (!this._check('height')) return 0;
    return this._el.height;
  },
  // Return center coordinates as object with x and y
  center: function() {
    if (!this._check('center')) return { x: 0, y: 0 };
    return { x: this._el.width / 2, y: this._el.height / 2 };
  },
  // Return raw canvas DOM element
  getCanvas: function() {
    return this._el;
  },
  // Return raw 2D rendering context
  getCtx: function() {
    return this._ctx;
  },
    // ANIMATION LOOP
    // Start animation loop — callback receives elapsed seconds
  loop: function(fn) {
    if (!this._check('loop')) return this;
    this._running = true;
    this._startTime = null;
    var self = this;
    var tick = function(ts) {
      if (!self._running) return;
      if (!self._startTime) self._startTime = ts;
      var t = (ts - self._startTime) * 0.001;
      self._lastT = t;
      try {
        fn(t);
      } catch (e) {
        self.stop();
        console.error('[DRAW Error]: Exception inside DRAW.loop() callback — the loop was stopped: ' + (e && e.message ? e.message : e));
        return;
      }
      self._rafId = requestAnimationFrame(tick);
    };
    this._rafId = requestAnimationFrame(tick);
    return this;
  },
  // Stop the animation loop permanently
  stop: function() {
    this._running = false;
    if (this._rafId) cancelAnimationFrame(this._rafId);
    this._rafId = null;
    return this;
  },
  // Check whether animation loop is currently active
  isRunning: function() {
    return this._running;
  },
    // CLEAR AND BACKGROUND
    // Clear entire canvas with optional solid background color
  clear: function(color) {
    if (!this._check('clear')) return this;
    this._ctx.save();
    this._ctx.setTransform(1, 0, 0, 1, 0, 0);
    this._ctx.clearRect(0, 0, this._el.width, this._el.height);
    if (color) {
      this._ctx.fillStyle = color;
      this._ctx.fillRect(0, 0, this._el.width, this._el.height);
    }
    this._ctx.restore();
    return this;
  },
  // Fill canvas with semi-transparent color to create motion trail
  fade: function(color) {
    if (!this._check('fade')) return this;
    this._ctx.save();
    this._ctx.setTransform(1, 0, 0, 1, 0, 0);
    this._ctx.fillStyle = color || 'rgba(0,0,0,0.15)';
    this._ctx.fillRect(0, 0, this._el.width, this._el.height);
    this._ctx.restore();
    return this;
  },
  // Fill canvas with a solid color without clearing
  background: function(color) {
    if (!this._check('background')) return this;
    this._ctx.save();
    this._ctx.setTransform(1, 0, 0, 1, 0, 0);
    this._ctx.fillStyle = color || '#000';
    this._ctx.fillRect(0, 0, this._el.width, this._el.height);
    this._ctx.restore();
    return this;
  },
    // TRANSFORM METHODS
    // Save current canvas transform and style state
  save: function() {
    if (!this._check('save')) return this;
    this._ctx.save();
    return this;
  },
  // Restore previously saved canvas state
  restore: function() {
    if (!this._check('restore')) return this;
    this._ctx.restore();
    return this;
  },
  // Translate the canvas origin point
  translate: function(x, y) {
    if (!this._check('translate')) return this;
    this._ctx.translate(x, y);
    return this;
  },
  // Rotate around the current origin in radians
  rotate: function(angle) {
    if (!this._check('rotate')) return this;
    this._ctx.rotate(angle);
    return this;
  },
  // Scale the current transform uniformly or non-uniformly
  scale: function(sx, sy) {
    if (!this._check('scale')) return this;
    this._ctx.scale(sx, sy !== undefined ? sy : sx);
    return this;
  },
  // Reset transform to identity matrix
  resetTransform: function() {
    if (!this._check('resetTransform')) return this;
    this._ctx.setTransform(1, 0, 0, 1, 0, 0);
    return this;
  },
  // Set full six-value transform matrix
  setTransform: function(a, b, c, d, e, f) {
    if (!this._check('setTransform')) return this;
    this._ctx.setTransform(a, b, c, d, e, f);
    return this;
  },
    // RECTANGLES
    // Rectangle centered at x, y with given width and height
  rect: function(x, y, w, h, s) {
    if (!this._check('rect')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.rect(x - w / 2, y - h / 2, w, h);
    this._finish(s);
    return this;
  },
  // Rectangle drawn from top-left corner coordinates
  rectTL: function(x, y, w, h, s) {
    if (!this._check('rectTL')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.rect(x, y, w, h);
    this._finish(s);
    return this;
  },
  // Rectangle with rounded corners centered at x, y
  roundRect: function(x, y, w, h, r, s) {
    if (!this._check('roundRect')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    var rx = x - w / 2;
    var ry = y - h / 2;
    var rad = Math.min(r, w / 2, h / 2);
    this._ctx.beginPath();
    this._ctx.moveTo(rx + rad, ry);
    this._ctx.lineTo(rx + w - rad, ry);
    this._ctx.arcTo(rx + w, ry, rx + w, ry + rad, rad);
    this._ctx.lineTo(rx + w, ry + h - rad);
    this._ctx.arcTo(rx + w, ry + h, rx + w - rad, ry + h, rad);
    this._ctx.lineTo(rx + rad, ry + h);
    this._ctx.arcTo(rx, ry + h, rx, ry + h - rad, rad);
    this._ctx.lineTo(rx, ry + rad);
    this._ctx.arcTo(rx, ry, rx + rad, ry, rad);
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
  // Rounded rectangle drawn from top-left corner
  roundRectTL: function(x, y, w, h, r, s) {
    if (!this._check('roundRectTL')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    var rad = Math.min(r, w / 2, h / 2);
    this._ctx.beginPath();
    this._ctx.moveTo(x + rad, y);
    this._ctx.lineTo(x + w - rad, y);
    this._ctx.arcTo(x + w, y, x + w, y + rad, rad);
    this._ctx.lineTo(x + w, y + h - rad);
    this._ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
    this._ctx.lineTo(x + rad, y + h);
    this._ctx.arcTo(x, y + h, x, y + h - rad, rad);
    this._ctx.lineTo(x, y + rad);
    this._ctx.arcTo(x, y, x + rad, y, rad);
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
  // Rectangle with individually controlled corner radii
  rectCorners: function(x, y, w, h, tl, tr, br, bl, s) {
    if (!this._check('rectCorners')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    var rx = x - w / 2;
    var ry = y - h / 2;
    this._ctx.beginPath();
    this._ctx.moveTo(rx + tl, ry);
    this._ctx.lineTo(rx + w - tr, ry);
    this._ctx.arcTo(rx + w, ry, rx + w, ry + tr, tr);
    this._ctx.lineTo(rx + w, ry + h - br);
    this._ctx.arcTo(rx + w, ry + h, rx + w - br, ry + h, br);
    this._ctx.lineTo(rx + bl, ry + h);
    this._ctx.arcTo(rx, ry + h, rx, ry + h - bl, bl);
    this._ctx.lineTo(rx, ry + tl);
    this._ctx.arcTo(rx, ry, rx + tl, ry, tl);
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
    // CIRCLES AND ELLIPSES
    // Full circle at x, y with radius r
  circle: function(x, y, r, s) {
    if (!this._check('circle')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    this._finish(s);
    return this;
  },
  // Ellipse with optional rotation angle in radians
  ellipse: function(x, y, rx, ry, rot, s) {
    if (!this._check('ellipse')) return this;
    if (rot === undefined) rot = 0;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, Math.PI * 2);
    this._finish(s);
    return this;
  },
  // Arc or pie slice from angle a1 to a2 in radians
  arc: function(x, y, r, a1, a2, s) {
    if (!this._check('arc')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.arc(x, y, Math.max(0, r), a1, a2);
    if (s.fill && s.fill !== 'transparent') {
      this._ctx.lineTo(x, y);
      this._ctx.closePath();
    }
    this._finish(s);
    return this;
  },
  // Donut ring segment between inner r1 and outer r2 radius
  // Sample points along a circular arc and return them as [x, y] pairs
  arcPoints: function(cx, cy, r, a1, a2, steps) {
    if (a1 === undefined) a1 = 0;
    if (a2 === undefined) a2 = Math.PI * 2;
    var sweep = Math.abs(a2 - a1);
    if (steps === undefined) steps = Math.max(2, Math.ceil((sweep * r) / 4) + 1);
    if (steps < 2) steps = 2;
    var out = [];
    for (var i = 0; i < steps; i++) {
      var a = a1 + (a2 - a1) * (i / (steps - 1));
      out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return out;
  },
  ring: function(x, y, r1, r2, a1, a2, s) {
    if (!this._check('ring')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.arc(x, y, Math.max(0, r2), a1, a2);
    this._ctx.arc(x, y, Math.max(0, r1), a2, a1, true);
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
    // POLYGONS AND STARS
    // Regular polygon with n sides centered at x, y
  poly: function(x, y, r, sides, s, rotation) {
    if (!this._check('poly')) return this;
    if (!s) s = {};
    if (rotation === undefined) rotation = 0;
    this._applyStyle(s);
    this._ctx.beginPath();
    for (var i = 0; i < sides; i++) {
      var a = (i * Math.PI * 2) / sides - Math.PI / 2 + rotation;
      if (i === 0) this._ctx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
      else this._ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
  // Star shape with p points, r1 outer radius, r2 inner radius
  star: function(x, y, r1, r2, p, s, rot) {
    if (!this._check('star')) return this;
    if (!s) s = {};
    if (rot === undefined) rot = 0;
    this._applyStyle(s);
    this._ctx.beginPath();
    for (var i = 0; i < p * 2; i++) {
      var r = i % 2 === 0 ? r1 : r2;
      var a = (i * Math.PI) / p - Math.PI / 2 + rot;
      if (i === 0) this._ctx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
      else this._ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
  // Closed polygon from array of point pairs [[x,y], ...]
  // Return the point list of a star polygon with p points and two radii
  starPoints: function(x, y, r1, r2, p, rot) {
    if (rot === undefined) rot = 0;
    if (p < 2) return [];
    var out = [];
    for (var i = 0; i < p * 2; i++) {
      var r = i % 2 === 0 ? r1 : r2;
      var a = (i * Math.PI) / p - Math.PI / 2 + rot;
      out.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
    }
    return out;
  },
  // Return the point list of a regular polygon with n sides
  regularPolyPoints: function(x, y, r, n, rot) {
    if (rot === undefined) rot = 0;
    if (n < 3) return [];
    var out = [];
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 - Math.PI / 2 + rot;
      out.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
    }
    return out;
  },
  polygon: function(pts, s) {
    if (!this._check('polygon')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.beginPath();
    for (var i = 0; i < pts.length; i++) {
      if (i === 0) this._ctx.moveTo(pts[i][0], pts[i][1]);
      else this._ctx.lineTo(pts[i][0], pts[i][1]);
    }
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
  // Convex hull polygon automatically computed from point array
  convexHull: function(pts, s) {
    if (!this._check('convexHull')) return this;
    if (pts.length < 3) return this.polygon(pts, s);
    var sorted = pts.slice().sort(function(a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var cross = function(O, A, B) { return (A[0] - O[0]) * (B[1] - O[1]) - (A[1] - O[1]) * (B[0] - O[0]); };
    var lower = [];
    for (var i = 0; i < sorted.length; i++) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], sorted[i]) <= 0) lower.pop();
      lower.push(sorted[i]);
    }
    var upper = [];
    for (var i = sorted.length - 1; i >= 0; i--) {
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], sorted[i]) <= 0) upper.pop();
      upper.push(sorted[i]);
    }
    upper.pop(); lower.pop();
    return this.polygon(lower.concat(upper), s);
  },
    // LINES AND CURVES
    // Straight line between two points
  line: function(x1, y1, x2, y2, s) {
    if (!this._check('line')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.moveTo(x1, y1);
    this._ctx.lineTo(x2, y2);
    this._ctx.stroke();
    return this;
  },
  // Dashed line with configurable dash pattern
  dashedLine: function(x1, y1, x2, y2, dash, s) {
    if (!this._check('dashedLine')) return this;
    if (!s) s = {};
    if (!dash) dash = [8, 4];
    this._applyStyle(s);
    this._ctx.setLineDash(dash);
    this._ctx.beginPath();
    this._ctx.moveTo(x1, y1);
    this._ctx.lineTo(x2, y2);
    this._ctx.stroke();
    this._ctx.setLineDash([]);
    return this;
  },
  // Polyline through array of [x, y] point pairs
  // Shift the dash pattern phase to animate marching dashes along a line
  dashOffset: function(px) {
    if (!this._check('dashOffset')) return this;
    this._ctx.lineDashOffset = px || 0;
    return this;
  },
  lines: function(pts, s) {
    if (!this._check('lines')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.beginPath();
    for (var i = 0; i < pts.length; i++) {
      if (i === 0) this._ctx.moveTo(pts[i][0], pts[i][1]);
      else this._ctx.lineTo(pts[i][0], pts[i][1]);
    }
    this._ctx.stroke();
    return this;
  },
  // Smooth curve through points using quadratic interpolation
  smoothLine: function(pts, s) {
    if (!this._check('smoothLine')) return this;
    if (!s) s = {};
    if (pts.length < 2) return this;
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2;
      var my = (pts[i][1] + pts[i + 1][1]) / 2;
      this._ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    var l = pts.length - 1;
    this._ctx.lineTo(pts[l][0], pts[l][1]);
    this._ctx.stroke();
    return this;
  },
  // Smooth closed curve through all given points
  smoothPolygon: function(pts, s) {
    if (!this._check('smoothPolygon')) return this;
    if (!s) s = {};
    if (pts.length < 3) return this;
    this._applyStyle(s);
    this._ctx.beginPath();
    for (var i = 0; i < pts.length; i++) {
      var cur = pts[i];
      var nxt = pts[(i + 1) % pts.length];
      var mx = (cur[0] + nxt[0]) / 2;
      var my = (cur[1] + nxt[1]) / 2;
      if (i === 0) this._ctx.moveTo(mx, my);
      else this._ctx.quadraticCurveTo(cur[0], cur[1], mx, my);
    }
    var c0 = pts[0]; var c1 = pts[1];
    this._ctx.quadraticCurveTo(pts[pts.length - 1][0], pts[pts.length - 1][1], (c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2);
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
  // Cubic bezier curve between two points with two control handles
  // Sample a smooth quadratic curve through points and return the sampled [x, y] pairs
  smoothPoints: function(pts, closed, steps) {
    var out = [];
    if (!pts || pts.length < 2) return out;
    if (steps === undefined) steps = 12;
    if (steps < 1) steps = 1;
    var i, k, t, it, x0, y0, cx, cy, x1, y1, mx, my;
    if (closed && pts.length < 3) closed = false;
    if (!closed) {
      out.push([pts[0][0], pts[0][1]]);
      x0 = pts[0][0]; y0 = pts[0][1];
      for (i = 1; i < pts.length - 1; i++) {
        mx = (pts[i][0] + pts[i + 1][0]) / 2;
        my = (pts[i][1] + pts[i + 1][1]) / 2;
        cx = pts[i][0]; cy = pts[i][1];
        x1 = mx; y1 = my;
        for (k = 1; k <= steps; k++) {
          t = k / steps; it = 1 - t;
          out.push([
            it * it * x0 + 2 * it * t * cx + t * t * x1,
            it * it * y0 + 2 * it * t * cy + t * t * y1
          ]);
        }
        x0 = x1; y0 = y1;
      }
      out.push([pts[pts.length - 1][0], pts[pts.length - 1][1]]);
    } else {
      var n = pts.length;
      x0 = (pts[0][0] + pts[1][0]) / 2;
      y0 = (pts[0][1] + pts[1][1]) / 2;
      out.push([x0, y0]);
      for (i = 1; i < n; i++) {
        var cur = pts[i];
        var nxt = pts[(i + 1) % n];
        mx = (cur[0] + nxt[0]) / 2;
        my = (cur[1] + nxt[1]) / 2;
        cx = cur[0]; cy = cur[1];
        x1 = mx; y1 = my;
        for (k = 1; k <= steps; k++) {
          t = k / steps; it = 1 - t;
          out.push([
            it * it * x0 + 2 * it * t * cx + t * t * x1,
            it * it * y0 + 2 * it * t * cy + t * t * y1
          ]);
        }
        x0 = x1; y0 = y1;
      }
      // Final closing segment — control point is the last vertex
      cx = pts[n - 1][0]; cy = pts[n - 1][1];
      x1 = (pts[0][0] + pts[1][0]) / 2;
      y1 = (pts[0][1] + pts[1][1]) / 2;
      for (k = 1; k <= steps; k++) {
        t = k / steps; it = 1 - t;
        out.push([
          it * it * x0 + 2 * it * t * cx + t * t * x1,
          it * it * y0 + 2 * it * t * cy + t * t * y1
        ]);
      }
    }
    return out;
  },
  bezier: function(x1, y1, cx1, cy1, cx2, cy2, x2, y2, s) {
    if (!this._check('bezier')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.moveTo(x1, y1);
    this._ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x2, y2);
    this._ctx.stroke();
    return this;
  },
  // Quadratic bezier curve with one control point
  quadratic: function(x1, y1, cx, cy, x2, y2, s) {
    if (!this._check('quadratic')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.moveTo(x1, y1);
    this._ctx.quadraticCurveTo(cx, cy, x2, y2);
    this._ctx.stroke();
    return this;
  },
  // Catmull-Rom spline through an array of points
  spline: function(pts, s) {
    if (!this._check('spline')) return this;
    if (!s) s = {};
    if (pts.length < 2) return this;
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[Math.max(0, i - 1)];
      var p1 = pts[i];
      var p2 = pts[i + 1];
      var p3 = pts[Math.min(pts.length - 1, i + 2)];
      var cp1x = p1[0] + (p2[0] - p0[0]) / 6;
      var cp1y = p1[1] + (p2[1] - p0[1]) / 6;
      var cp2x = p2[0] - (p3[0] - p1[0]) / 6;
      var cp2y = p2[1] - (p3[1] - p1[1]) / 6;
      this._ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2[0], p2[1]);
    }
    this._ctx.stroke();
    return this;
  },
  // Straight line with a filled arrowhead at the end point
  arrow: function(x1, y1, x2, y2, size, s) {
    if (!this._check('arrow')) return this;
    if (!s) s = {};
    if (size === undefined) size = 12;
    this._applyStyle(s);
    var angle = Math.atan2(y2 - y1, x2 - x1);
    this._ctx.beginPath();
    this._ctx.moveTo(x1, y1);
    this._ctx.lineTo(x2, y2);
    this._ctx.stroke();
    this._ctx.beginPath();
    this._ctx.moveTo(x2, y2);
    this._ctx.lineTo(x2 - size * Math.cos(angle - 0.4), y2 - size * Math.sin(angle - 0.4));
    this._ctx.lineTo(x2 - size * Math.cos(angle + 0.4), y2 - size * Math.sin(angle + 0.4));
    this._ctx.closePath();
    this._ctx.fillStyle = s.stroke || s.fill || 'white';
    this._ctx.fill();
    return this;
  },
  // Arrow with heads at both ends
  doubleArrow: function(x1, y1, x2, y2, size, s) {
    if (!this._check('doubleArrow')) return this;
    this.arrow(x1, y1, x2, y2, size, s);
    this.arrow(x2, y2, x1, y1, size, s);
    return this;
  },
  // Curved arrow along a quadratic bezier path
  curvedArrow: function(x1, y1, cx, cy, x2, y2, size, s) {
    if (!this._check('curvedArrow')) return this;
    if (!s) s = {};
    if (size === undefined) size = 12;
    this.quadratic(x1, y1, cx, cy, x2, y2, s);
    var angle = Math.atan2(y2 - cy, x2 - cx);
    this._ctx.beginPath();
    this._ctx.moveTo(x2, y2);
    this._ctx.lineTo(x2 - size * Math.cos(angle - 0.4), y2 - size * Math.sin(angle - 0.4));
    this._ctx.lineTo(x2 - size * Math.cos(angle + 0.4), y2 - size * Math.sin(angle + 0.4));
    this._ctx.closePath();
    this._ctx.fillStyle = s.stroke || s.fill || 'white';
    this._ctx.fill();
    return this;
  },
    // GRIDS, AXES AND CHARTS
    // Draw background grid lines across the full canvas
  grid: function(step, s) {
    if (!this._check('grid')) return this;
    if (!s) s = {};
    if (step === undefined) step = 40;
    this._applyStyle(s);
    this._ctx.beginPath();
    for (var x = 0; x <= this._el.width; x += step) {
      this._ctx.moveTo(x, 0);
      this._ctx.lineTo(x, this._el.height);
    }
    for (var y = 0; y <= this._el.height; y += step) {
      this._ctx.moveTo(0, y);
      this._ctx.lineTo(this._el.width, y);
    }
    this._ctx.stroke();
    return this;
  },
  // Draw X and Y coordinate axes through a given origin point
  axes: function(ox, oy, s) {
    if (!this._check('axes')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.moveTo(0, oy);
    this._ctx.lineTo(this._el.width, oy);
    this._ctx.moveTo(ox, 0);
    this._ctx.lineTo(ox, this._el.height);
    this._ctx.stroke();
    return this;
  },
  // Dot grid pattern across the canvas
  dotGrid: function(step, r, s) {
    if (!this._check('dotGrid')) return this;
    if (!s) s = {};
    if (step === undefined) step = 40;
    if (r === undefined) r = 1.5;
    for (var x = 0; x <= this._el.width; x += step) {
      for (var y = 0; y <= this._el.height; y += step) {
        this.circle(x, y, r, s);
      }
    }
    return this;
  },
  // Isometric grid of horizontal and two diagonal line sets
  isoGrid: function(step, s) {
    if (!this._check('isoGrid')) return this;
    if (!s) s = {};
    if (step === undefined) step = 40;
    var W = this._el.width;
    var H = this._el.height;
    var h = step * Math.sqrt(3) / 2;
    this._applyStyle(s);
    this._ctx.beginPath();
    for (var y = -H; y <= H * 2; y += h) {
      this._ctx.moveTo(0, y);
      this._ctx.lineTo(W, y);
    }
    for (var x = -W; x <= W * 2; x += step) {
      this._ctx.moveTo(x, 0);
      this._ctx.lineTo(x + W, H + W);
      this._ctx.moveTo(x, 0);
      this._ctx.lineTo(x - W, H + W);
    }
    this._ctx.stroke();
    return this;
  },
  // Plot a math function y=fn(x) mapped to canvas coordinates
  plot: function(fn, xMin, xMax, yMin, yMax, s) {
    if (!this._check('plot')) return this;
    if (!s) s = {};
    var W = this._el.width;
    var H = this._el.height;
    this._applyStyle(s);
    this._ctx.beginPath();
    var first = true;
    for (var px = 0; px <= W; px++) {
      var x = xMin + (px / W) * (xMax - xMin);
      var y = fn(x);
      var py = H - ((y - yMin) / (yMax - yMin)) * H;
      if (isFinite(py) && py >= -H && py <= H * 2) {
        if (first) { this._ctx.moveTo(px, py); first = false; }
        else this._ctx.lineTo(px, py);
      } else {
        first = true;
      }
    }
    this._ctx.stroke();
    return this;
  },
  // Horizontal progress bar with background and fill
  progressBar: function(x, y, w, h, value, s) {
    if (!this._check('progressBar')) return this;
    if (!s) s = {};
    this._applyStyle({ fill: s.bg || '#222' });
    this._ctx.beginPath();
    this._ctx.rect(x - w / 2, y - h / 2, w, h);
    this._ctx.fill();
    var clamped = Math.max(0, Math.min(1, value));
    this._applyStyle({ fill: s.fill || 'limegreen' });
    this._ctx.beginPath();
    this._ctx.rect(x - w / 2, y - h / 2, w * clamped, h);
    this._ctx.fill();
    if (s.stroke) {
      this._ctx.strokeStyle = s.stroke;
      this._ctx.lineWidth = s.weight || 1;
      this._ctx.beginPath();
      this._ctx.rect(x - w / 2, y - h / 2, w, h);
      this._ctx.stroke();
    }
    return this;
  },
  // Circular gauge arc showing a 0 to 1 value
  gauge: function(x, y, r, value, s) {
    if (!this._check('gauge')) return this;
    if (!s) s = {};
    var start = -Math.PI * 1.25;
    var end = Math.PI * 0.25;
    this._applyStyle({ fill: 'transparent', stroke: s.bg || '#333', weight: s.weight || 8 });
    this._ctx.beginPath();
    this._ctx.arc(x, y, r, start, end);
    this._ctx.stroke();
    var clamped = Math.max(0, Math.min(1, value));
    this._applyStyle({ fill: 'transparent', stroke: s.fill || 'limegreen', weight: s.weight || 8 });
    this._ctx.beginPath();
    this._ctx.arc(x, y, r, start, start + (end - start) * clamped);
    this._ctx.stroke();
    return this;
  },
  // Radial gauge with needle pointer instead of arc fill
  gaugeNeedle: function(x, y, r, value, s) {
    if (!this._check('gaugeNeedle')) return this;
    if (!s) s = {};
    this.gauge(x, y, r, value, s);
    var start = -Math.PI * 1.25;
    var end = Math.PI * 0.25;
    var clamped = Math.max(0, Math.min(1, value));
    var angle = start + (end - start) * clamped;
    var nx = x + Math.cos(angle) * r * 0.75;
    var ny = y + Math.sin(angle) * r * 0.75;
    this.line(x, y, nx, ny, { stroke: s.fill || 'limegreen', weight: 2, cap: 'round' });
    this.circle(x, y, 5, { fill: s.fill || 'limegreen' });
    return this;
  },
  // Mini sparkline chart from array of numeric values
  sparkline: function(values, x, y, w, h, s) {
    if (!this._check('sparkline')) return this;
    if (!s) s = {};
    if (!Array.isArray(values)) values = [values || 0];
    if (!values.length) return this;
    var numVals = values.map(function(v) { return typeof v === 'object' && v !== null && v.value !== undefined ? v.value : Number(v) || 0; });
    var min = Math.min.apply(null, numVals);
    var max = Math.max.apply(null, numVals);
    var range = max - min || 1;
    var pts = numVals.map(function(v, i) {
      return [x + (i / Math.max(1, numVals.length - 1)) * w, y + h - ((v - min) / range) * h];
    });
    this.smoothLine(pts, { stroke: s.stroke || 'lime', weight: s.weight || 2, cap: 'round', join: 'round' });
    return this;
  },
  // Bar chart rendered from array of numeric values
  barChart: function(values, x, y, w, h, s) {
    if (!this._check('barChart')) return this;
    if (!s) s = {};
    if (!Array.isArray(values)) values = [values || 0];
    if (!values.length) return this;
    var numVals = values.map(function(v) { return typeof v === 'object' && v !== null && v.value !== undefined ? v.value : Number(v) || 0; });
    var max = Math.max.apply(null, numVals.map(Math.abs)) || 1;
    var barW = w / values.length;
    for (var i = 0; i < values.length; i++) {
      var bh = (Math.abs(numVals[i]) / max) * h;
      var hue = s.hue !== undefined ? s.hue : (i / values.length) * 280;
      var fillCol = (typeof values[i] === 'object' && values[i].color) || s.fill || ('hsl(' + hue + ',80%,55%)');
      this.rectTL(x + i * barW + 1, y + h - bh, Math.max(1, barW - 2), bh, {
        fill: fillCol,
        stroke: s.stroke,
        weight: s.weight || 0
      });
    }
    return this;
  },
  // Pie chart from array of values, drawn as arc slices
  pieChart: function(cx, cy, r, values, colors, s) {
    if (!this._check('pieChart')) return this;
    if (!s) s = {};
    if (Array.isArray(cx)) {
      var tmp = cx; cx = cy; cy = r; r = values; values = tmp;
    }
    if (!Array.isArray(values)) values = [values || 1];
    var numVals = values.map(function(v) { return typeof v === 'object' && v !== null && v.value !== undefined ? v.value : Number(v) || 0; });
    var total = numVals.reduce(function(a, b) { return a + b; }, 0) || 1;
    var angle = -Math.PI / 2;
    for (var i = 0; i < values.length; i++) {
      var slice = (numVals[i] / total) * Math.PI * 2;
      var col = (typeof values[i] === 'object' && values[i].color) || (colors && colors[i]) || ('hsl(' + (i * 60) + ',70%,55%)');
      this._applyStyle({ fill: col, stroke: s.stroke || 'transparent', weight: s.weight || 0 });
      this._ctx.beginPath();
      this._ctx.moveTo(cx, cy);
      this._ctx.arc(cx, cy, r, angle, angle + slice);
      this._ctx.closePath();
      this._finish({ fill: col, stroke: s.stroke });
      angle += slice;
    }
    return this;
  },
  // Donut chart — pie chart with a hollow center
  donutChart: function(cx, cy, r, innerR, values, colors, s) {
    if (!this._check('donutChart')) return this;
    if (!s) s = {};
    if (Array.isArray(cx)) {
      var tmp = cx; cx = cy; cy = r; r = innerR; innerR = values; values = tmp;
    }
    if (!Array.isArray(values)) values = [values || 1];
    var numVals = values.map(function(v) { return typeof v === 'object' && v !== null && v.value !== undefined ? v.value : Number(v) || 0; });
    var total = numVals.reduce(function(a, b) { return a + b; }, 0) || 1;
    var angle = -Math.PI / 2;
    for (var i = 0; i < values.length; i++) {
      var slice = (numVals[i] / total) * Math.PI * 2;
      var col = (typeof values[i] === 'object' && values[i].color) || (colors && colors[i]) || ('hsl(' + (i * 60) + ',70%,55%)');
      this.ring(cx, cy, innerR, r, angle, angle + slice, {
        fill: col,
        stroke: s.stroke || 'transparent',
        weight: s.weight || 0
      });
      angle += slice;
    }
    return this;
  },
  // Line chart with filled area under the curve
  areaChart: function(values, x, y, w, h, s) {
    if (!this._check('areaChart')) return this;
    if (!s) s = {};
    if (!Array.isArray(values)) values = [values || 0];
    if (!values.length) return this;
    var numVals = values.map(function(v) { return typeof v === 'object' && v !== null && v.value !== undefined ? v.value : Number(v) || 0; });
    var min = Math.min.apply(null, numVals);
    var max = Math.max.apply(null, numVals);
    var range = max - min || 1;
    var pts = numVals.map(function(v, i) {
      return [x + (i / Math.max(1, numVals.length - 1)) * w, y + h - ((v - min) / range) * h];
    });
    this._applyStyle({ fill: s.fill || 'rgba(100,200,100,0.3)', stroke: 'transparent' });
    this._ctx.beginPath();
    this._ctx.moveTo(pts[0][0], y + h);
    for (var i = 0; i < pts.length; i++) this._ctx.lineTo(pts[i][0], pts[i][1]);
    this._ctx.lineTo(pts[pts.length - 1][0], y + h);
    this._ctx.closePath();
    this._ctx.fill();
    this.smoothLine(pts, { stroke: s.stroke || 'limegreen', weight: s.weight || 2 });
    return this;
  },
  // Radar chart drawn from array of 0..1 values
  radarChart: function(cx, cy, r, values, labels, s) {
    if (!this._check('radarChart')) return this;
    if (!s) s = {};
    if (Array.isArray(cx)) {
      var tmp = cx; cx = cy; cy = r; r = values; values = tmp;
    }
    if (!Array.isArray(values)) values = [values || 0.5];
    var numVals = values.map(function(v) { return typeof v === 'object' && v !== null && v.value !== undefined ? (v.value > 1 ? v.value / 100 : v.value) : (Number(v) > 1 ? Number(v) / 100 : Number(v) || 0); });
    var itemLabels = values.map(function(v, i) { return typeof v === 'object' && v !== null && v.label !== undefined ? v.label : (labels && labels[i] ? labels[i] : ''); });
    var n = numVals.length;
    var pts = numVals.map(function(v, i) {
      var a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return [cx + Math.cos(a) * r * v, cy + Math.sin(a) * r * v];
    });
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 - Math.PI / 2;
      this.line(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r, { stroke: s.gridColor || '#333', weight: 1 });
      if (itemLabels[i]) {
        this.text(itemLabels[i], cx + Math.cos(a) * (r + 16), cy + Math.sin(a) * (r + 16), { fill: s.labelColor || '#aaa', font: s.labelFont || '12px sans-serif' });
      }
    }
    this.polygon(pts, { fill: s.fill || 'rgba(100,150,255,0.3)', stroke: s.stroke || 'royalblue', weight: s.weight || 2 });
    return this;
  },
    // TEXT
    // Render text at x, y with optional style object
  text: function(txt, x, y, s) {
    if (!this._check('text')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.textAlign = s.align || 'center';
    this._ctx.textBaseline = s.baseline || 'middle';
    this._ctx.fillText(String(txt), x, y);
    return this;
  },
  // Text with visible stroke outline effect
  textOutline: function(txt, x, y, s) {
    if (!this._check('textOutline')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.textAlign = s.align || 'center';
    this._ctx.textBaseline = s.baseline || 'middle';
    this._ctx.strokeStyle = s.stroke || 'black';
    this._ctx.lineWidth = s.weight || 3;
    this._ctx.strokeText(String(txt), x, y);
    this._ctx.fillText(String(txt), x, y);
    return this;
  },
  // Text that automatically wraps within a maximum pixel width
  textWrap: function(txt, x, y, maxW, lineH, s) {
    if (!this._check('textWrap')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.textAlign = s.align || 'left';
    this._ctx.textBaseline = s.baseline || 'top';
    var words = String(txt).split(' ');
    var line = '';
    var cy = y;
    for (var i = 0; i < words.length; i++) {
      var test = line + words[i] + ' ';
      if (this._ctx.measureText(test).width > maxW && line !== '') {
        this._ctx.fillText(line.trim(), x, cy);
        line = words[i] + ' ';
        cy += lineH;
      } else {
        line = test;
      }
    }
    if (line) this._ctx.fillText(line.trim(), x, cy);
    return this;
  },
  // Render text along a circular arc path
  textOnArc: function(txt, cx, cy, r, startAngle, s) {
    if (!this._check('textOnArc')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.save();
    this._ctx.translate(cx, cy);
    var str = String(txt);
    var total = 0;
    for (var i = 0; i < str.length; i++) total += this._ctx.measureText(str[i]).width;
    var angle = startAngle - total / (2 * r);
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      var cw = this._ctx.measureText(ch).width;
      this._ctx.save();
      this._ctx.rotate(angle + cw / (2 * r));
      this._ctx.translate(0, -r);
      this._ctx.fillText(ch, 0, 0);
      this._ctx.restore();
      angle += cw / r;
    }
    this._ctx.restore();
    return this;
  },
  // Render text with a typewriter character-by-character reveal
  textTypewriter: function(txt, x, y, charIndex, s) {
    if (!this._check('textTypewriter')) return this;
    if (!s) s = {};
    var visible = String(txt).substring(0, Math.floor(charIndex));
    return this.text(visible, x, y, s);
  },
  // Measure pixel width of a text string using current font
  measure: function(txt, font) {
    if (!this._check('measure')) return 0;
    if (font) this._ctx.font = font;
    return this._ctx.measureText(String(txt)).width;
  },
    // GRADIENTS AND PATTERNS
    // Create linear gradient — stops are [[offset, color], ...]
  linearGradient: function(x1, y1, x2, y2, stops) {
    if (!this._check('linearGradient')) return null;
    var g = this._ctx.createLinearGradient(x1, y1, x2, y2);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  },
  // Create radial gradient between inner and outer circles
  radialGradient: function(x, y, r1, r2, stops) {
    if (!this._check('radialGradient')) return null;
    var g = this._ctx.createRadialGradient(x, y, r1, x, y, r2);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  },
  // Create conic gradient sweeping around a center point
  conicGradient: function(x, y, startAngle, stops) {
    if (!this._check('conicGradient')) return null;
    var g = this._ctx.createConicGradient(startAngle, x, y);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  },
  // Create a repeating image pattern fill
  pattern: function(img, repeat) {
    if (!this._check('pattern')) return null;
    return this._ctx.createPattern(img, repeat || 'repeat');
  },
    // SHADOW AND EFFECTS
    // Set global shadow properties for following draw calls
  shadow: function(blur, color, ox, oy) {
    if (!this._check('shadow')) return this;
    this._ctx.shadowBlur = blur;
    this._ctx.shadowColor = color || 'rgba(0,0,0,0.5)';
    this._ctx.shadowOffsetX = ox || 0;
    this._ctx.shadowOffsetY = oy || 0;
    return this;
  },
  // Remove all shadow properties
  clearShadow: function() {
    if (!this._check('clearShadow')) return this;
    this._ctx.shadowBlur = 0;
    this._ctx.shadowColor = 'transparent';
    this._ctx.shadowOffsetX = 0;
    this._ctx.shadowOffsetY = 0;
    return this;
  },
  // Set global composite blending operation
  composite: function(mode) {
    if (!this._check('composite')) return this;
    this._ctx.globalCompositeOperation = mode;
    return this;
  },
  // Reset composite operation back to default source-over
  resetComposite: function() {
    if (!this._check('resetComposite')) return this;
    this._ctx.globalCompositeOperation = 'source-over';
    return this;
  },
  // Set global alpha transparency level for all draws
  alpha: function(a) {
    if (!this._check('alpha')) return this;
    this._ctx.globalAlpha = a;
    return this;
  },
  // Reset global alpha back to fully opaque
  resetAlpha: function() {
    if (!this._check('resetAlpha')) return this;
    this._ctx.globalAlpha = 1;
    return this;
  },
  // Apply CSS filter string to canvas context
  filter: function(str) {
    if (!this._check('filter')) return this;
    this._ctx.filter = str;
    return this;
  },
  // Remove any applied canvas filter
  clearFilter: function() {
    if (!this._check('clearFilter')) return this;
    this._ctx.filter = 'none';
    return this;
  },
  // Draw gaussian blur effect over a rectangular region
  blurRegion: function(x, y, w, h, amount) {
    if (!this._check('blurRegion')) return this;
    this._ctx.filter = 'blur(' + (amount || 4) + 'px)';
    var id = this._ctx.getImageData(x, y, w, h);
    this._ctx.putImageData(id, x, y);
    this._ctx.filter = 'none';
    return this;
  },
    // PIXEL OPERATIONS
    // Draw a single pixel at integer coordinates
  pixel: function(x, y, color) {
    if (!this._check('pixel')) return this;
    this._ctx.fillStyle = color;
    this._ctx.fillRect(Math.floor(x), Math.floor(y), 1, 1);
    return this;
  },
  // Get RGBA color array at a specific pixel position
  getPixel: function(x, y) {
    if (!this._check('getPixel')) return [0, 0, 0, 0];
    return this._ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
  },
  // Get raw ImageData object for a canvas region
  getImageData: function(x, y, w, h) {
    if (!this._check('getImageData')) return null;
    return this._ctx.getImageData(x, y, w, h);
  },
  // Put ImageData back onto the canvas at given position
  putImageData: function(id, x, y) {
    if (!this._check('putImageData')) return this;
    this._ctx.putImageData(id, x, y);
    return this;
  },
  // Fill region with random grayscale noise pixels
  noise: function(x, y, w, h, alpha) {
    if (!this._check('noise')) return this;
    if (alpha === undefined) alpha = 0.3;
    var id = this._ctx.createImageData(w, h);
    for (var i = 0; i < id.data.length; i += 4) {
      var v = Math.random() * 255 | 0;
      id.data[i] = v; id.data[i + 1] = v; id.data[i + 2] = v;
      id.data[i + 3] = alpha * 255 | 0;
    }
    this._ctx.putImageData(id, x, y);
    return this;
  },
  // Fill region with random colored noise pixels
  colorNoise: function(x, y, w, h, alpha) {
    if (!this._check('colorNoise')) return this;
    if (alpha === undefined) alpha = 0.5;
    var id = this._ctx.createImageData(w, h);
    for (var i = 0; i < id.data.length; i += 4) {
      id.data[i] = Math.random() * 255 | 0;
      id.data[i + 1] = Math.random() * 255 | 0;
      id.data[i + 2] = Math.random() * 255 | 0;
      id.data[i + 3] = alpha * 255 | 0;
    }
    this._ctx.putImageData(id, x, y);
    return this;
  },
  // Fill region with a scanline horizontal stripe pattern
  scanlines: function(x, y, w, h, gap, color) {
    if (!this._check('scanlines')) return this;
    if (gap === undefined) gap = 3;
    var col = color || 'rgba(0,0,0,0.15)';
    for (var iy = y; iy < y + h; iy += gap) {
      this.rectTL(x, iy, w, 1, { fill: col });
    }
    return this;
  },
  // Draw checkerboard pattern tiles inside a region
  checkerboard: function(x, y, w, h, sz, c1, c2) {
    if (!this._check('checkerboard')) return this;
    if (!c1) c1 = '#fff'; if (!c2) c2 = '#000';
    for (var row = 0; row * sz < h; row++) {
      for (var col = 0; col * sz < w; col++) {
        this._ctx.fillStyle = (row + col) % 2 === 0 ? c1 : c2;
        this._ctx.fillRect(x + col * sz, y + row * sz, sz, sz);
      }
    }
    return this;
  },
  // Invert all pixel colors in a region
  invertRegion: function(x, y, w, h) {
    if (!this._check('invertRegion')) return this;
    var id = this._ctx.getImageData(x, y, w, h);
    for (var i = 0; i < id.data.length; i += 4) {
      id.data[i] = 255 - id.data[i];
      id.data[i + 1] = 255 - id.data[i + 1];
      id.data[i + 2] = 255 - id.data[i + 2];
    }
    this._ctx.putImageData(id, x, y);
    return this;
  },
  // Convert a region to grayscale
  grayscaleRegion: function(x, y, w, h) {
    if (!this._check('grayscaleRegion')) return this;
    var id = this._ctx.getImageData(x, y, w, h);
    for (var i = 0; i < id.data.length; i += 4) {
      var g = id.data[i] * 0.299 + id.data[i + 1] * 0.587 + id.data[i + 2] * 0.114;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = g;
    }
    this._ctx.putImageData(id, x, y);
    return this;
  },
  // Pixelate a region by averaging color blocks of size sz
  pixelate: function(x, y, w, h, sz) {
    if (!this._check('pixelate')) return this;
    if (sz === undefined) sz = 8;
    for (var bx = x; bx < x + w; bx += sz) {
      for (var by = y; by < y + h; by += sz) {
        var bw = Math.min(sz, x + w - bx);
        var bh = Math.min(sz, y + h - by);
        var id = this._ctx.getImageData(bx, by, bw, bh);
        var r = 0, g = 0, b = 0, count = 0;
        for (var i = 0; i < id.data.length; i += 4) {
          r += id.data[i]; g += id.data[i + 1]; b += id.data[i + 2]; count++;
        }
        r = r / count | 0; g = g / count | 0; b = b / count | 0;
        this._ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
        this._ctx.fillRect(bx, by, bw, bh);
      }
    }
    return this;
  },
    // IMAGES
    // Draw an image element centered at x, y
  image: function(img, x, y, w, h) {
    if (!this._check('image')) return this;
    var iw = w || img.width;
    var ih = h || img.height;
    this._ctx.drawImage(img, x - iw / 2, y - ih / 2, iw, ih);
    return this;
  },
  // Draw an image rotated around its center point
  imageRotated: function(img, x, y, w, h, angle) {
    if (!this._check('imageRotated')) return this;
    this._ctx.save();
    this._ctx.translate(x, y);
    this._ctx.rotate(angle);
    this._ctx.drawImage(img, -w / 2, -h / 2, w, h);
    this._ctx.restore();
    return this;
  },
  // Draw a cropped region of an image to a destination area
  imageCrop: function(img, sx, sy, sw, sh, dx, dy, dw, dh) {
    if (!this._check('imageCrop')) return this;
    this._ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    return this;
  },
  // Draw image with alpha transparency
  imageAlpha: function(img, x, y, w, h, alpha) {
    if (!this._check('imageAlpha')) return this;
    this._ctx.save();
    this._ctx.globalAlpha = alpha !== undefined ? alpha : 1;
    var iw = w || img.width;
    var ih = h || img.height;
    this._ctx.drawImage(img, x - iw / 2, y - ih / 2, iw, ih);
    this._ctx.restore();
    return this;
  },
  // Draw image tiled to fill a rectangular region
  imageTile: function(img, x, y, w, h) {
    if (!this._check('imageTile')) return this;
    var pat = this._ctx.createPattern(img, 'repeat');
    this._ctx.save();
    this._ctx.translate(x, y);
    this._ctx.fillStyle = pat;
    this._ctx.fillRect(0, 0, w, h);
    this._ctx.restore();
    return this;
  },
    // CLIPPING
    // Define clipping region using a callback that draws the shape
  clip: function(fn) {
    if (!this._check('clip')) return this;
    this._ctx.save();
    this._ctx.beginPath();
    fn();
    this._ctx.clip();
    return this;
  },
  // End clipping region and restore previous state
  unclip: function() {
    if (!this._check('unclip')) return this;
    this._ctx.restore();
    return this;
  },
  // Clip to a circular region centered at x, y
  clipCircle: function(x, y, r) {
    if (!this._check('clipCircle')) return this;
    this._ctx.save();
    this._ctx.beginPath();
    this._ctx.arc(x, y, r, 0, Math.PI * 2);
    this._ctx.clip();
    return this;
  },
  // Clip to a rectangular region
  clipRect: function(x, y, w, h) {
    if (!this._check('clipRect')) return this;
    this._ctx.save();
    this._ctx.beginPath();
    this._ctx.rect(x, y, w, h);
    this._ctx.clip();
    return this;
  },
    // CUSTOM PATH BUILDING
    // Begin a new custom drawing path
  beginPath: function() {
    if (!this._check('beginPath')) return this;
    this._ctx.beginPath();
    return this;
  },
  // Move path cursor to a position without drawing
  moveTo: function(x, y) {
    if (!this._check('moveTo')) return this;
    this._ctx.moveTo(x, y);
    return this;
  },
  // Add a straight line segment to the current path
  lineTo: function(x, y) {
    if (!this._check('lineTo')) return this;
    this._ctx.lineTo(x, y);
    return this;
  },
  // Add a cubic bezier segment to the current path
  bezierTo: function(cx1, cy1, cx2, cy2, x, y) {
    if (!this._check('bezierTo')) return this;
    this._ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x, y);
    return this;
  },
  // Add a quadratic bezier segment to the current path
  quadTo: function(cx, cy, x, y) {
    if (!this._check('quadTo')) return this;
    this._ctx.quadraticCurveTo(cx, cy, x, y);
    return this;
  },
  // Add an arc tangent segment to the current path
  arcTo: function(x1, y1, x2, y2, r) {
    if (!this._check('arcTo')) return this;
    this._ctx.arcTo(x1, y1, x2, y2, r);
    return this;
  },
  // Add a full arc to the current path
  pathArc: function(x, y, r, a1, a2, ccw) {
    if (!this._check('pathArc')) return this;
    this._ctx.arc(x, y, r, a1, a2, ccw || false);
    return this;
  },
  // Close the current path by connecting back to start
  closePath: function() {
    if (!this._check('closePath')) return this;
    this._ctx.closePath();
    return this;
  },
  // Stroke and fill the current path with given style object
  endPath: function(s) {
    if (!this._check('endPath')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    if (s.fill !== undefined && s.fill !== 'transparent') this._ctx.fill();
    else if (!s.fill && !s.stroke) this._ctx.stroke();
    if (s.stroke && s.stroke !== 'transparent') this._ctx.stroke();
    return this;
  },
    // SPECIAL DRAWING EFFECTS
    // Draw a reflection of shapes by flipping vertically below baseline
  reflection: function(fn, baseY, alpha) {
    if (!this._check('reflection')) return this;
    if (alpha === undefined) alpha = 0.3;
    this._ctx.save();
    this._ctx.translate(0, baseY * 2);
    this._ctx.scale(1, -1);
    this._ctx.globalAlpha = alpha;
    fn();
    this._ctx.restore();
    return this;
  },
  // Draw shape and a horizontal mirror next to it
  mirror: function(fn, baseX, alpha) {
    if (!this._check('mirror')) return this;
    if (alpha === undefined) alpha = 0.4;
    fn();
    this._ctx.save();
    this._ctx.translate(baseX * 2, 0);
    this._ctx.scale(-1, 1);
    this._ctx.globalAlpha = alpha;
    fn();
    this._ctx.restore();
    return this;
  },
  // Repeat a draw function n times in a ring around a center
  radialRepeat: function(fn, cx, cy, n, r) {
    if (!this._check('radialRepeat')) return this;
    for (var i = 0; i < n; i++) {
      var angle = (i / n) * Math.PI * 2;
      this._ctx.save();
      this._ctx.translate(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
      this._ctx.rotate(angle);
      fn(i, angle);
      this._ctx.restore();
    }
    return this;
  },
  // Repeat a draw function n times in a grid layout
  gridRepeat: function(fn, x, y, cols, rows, cellW, cellH) {
    if (!this._check('gridRepeat')) return this;
    for (var row = 0; row < rows; row++) {
      for (var col = 0; col < cols; col++) {
        this._ctx.save();
        this._ctx.translate(x + col * cellW, y + row * cellH);
        fn(col, row, col + row * cols);
        this._ctx.restore();
      }
    }
    return this;
  },
  // Draw a vignette darkening effect around canvas edges
  vignette: function(strength) {
    if (!this._check('vignette')) return this;
    if (strength === undefined) strength = 0.6;
    var W = this._el.width;
    var H = this._el.height;
    var cx = W / 2; var cy = H / 2;
    var r = Math.max(W, H) * 0.75;
    var g = this._ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,' + strength + ')');
    this._ctx.save();
    this._ctx.setTransform(1, 0, 0, 1, 0, 0);
    this._ctx.fillStyle = g;
    this._ctx.fillRect(0, 0, W, H);
    this._ctx.restore();
    return this;
  },
  // Draw a glowing halo ring around a center point
  halo: function(x, y, r, color, alpha) {
    if (!this._check('halo')) return this;
    if (alpha === undefined) alpha = 0.5;
    var g = this._ctx.createRadialGradient(x, y, r * 0.3, x, y, r);
    g.addColorStop(0, (color || '#fff').replace(')', ',' + alpha + ')').replace('rgb', 'rgba'));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    this._ctx.save();
    this._ctx.globalAlpha = 1;
    this._ctx.fillStyle = g;
    this._ctx.beginPath();
    this._ctx.arc(x, y, r, 0, Math.PI * 2);
    this._ctx.fill();
    this._ctx.restore();
    return this;
  },
  // Draw a lens flare centered at given position
  lensFlare: function(x, y, r, color) {
    if (!this._check('lensFlare')) return this;
    var col = color || '#fff';
    this.halo(x, y, r * 2, col, 0.15);
    this.halo(x, y, r * 0.5, col, 0.5);
    this.circle(x, y, r * 0.12, { fill: col, alpha: 0.9 });
    var cx = this._el.width / 2; var cy = this._el.height / 2;
    var fx = cx + (cx - x) * 0.5; var fy = cy + (cy - y) * 0.5;
    this.circle(fx, fy, r * 0.2, { fill: col, alpha: 0.2 });
    return this;
  },
  // Draw animated lightning bolt between two points
  lightning: function(x1, y1, x2, y2, roughness, s) {
    if (!this._check('lightning')) return this;
    if (!s) s = {};
    if (roughness === undefined) roughness = 5;
    var pts = [[x1, y1], [x2, y2]];
    for (var iter = 0; iter < roughness; iter++) {
      var newPts = [];
      for (var i = 0; i < pts.length - 1; i++) {
        var mx = (pts[i][0] + pts[i + 1][0]) / 2 + (Math.random() - 0.5) * 30;
        var my = (pts[i][1] + pts[i + 1][1]) / 2 + (Math.random() - 0.5) * 30;
        newPts.push(pts[i], [mx, my]);
      }
      newPts.push(pts[pts.length - 1]);
      pts = newPts;
    }
    this.shadow(s.shadow || 10, s.shadowColor || '#88f');
    this.lines(pts, { stroke: s.stroke || '#aaf', weight: s.weight || 1.5, cap: 'round', join: 'round' });
    this.clearShadow();
    return this;
  },
  // Draw a fractal tree at given position with recursion depth
  fractalTree: function(x, y, angle, length, depth, s) {
    if (!this._check('fractalTree')) return this;
    if (!s) s = {};
    if (depth <= 0 || length < 2) return this;
    var x2 = x + Math.cos(angle) * length;
    var y2 = y + Math.sin(angle) * length;
    var hue = s.hue !== undefined ? s.hue : 100;
    var light = Math.min(80, Math.max(16, 30 + (7 - depth) * 8));
    this.line(x, y, x2, y2, {
      stroke: 'hsl(' + hue + ',50%,' + light + '%)',
      weight: Math.max(1, depth * 0.7),
      cap: 'round'
    });
    if (depth <= 2) this.circle(x2, y2, 1.6, { fill: 'hsla(' + hue + ',70%,60%,0.75)' });
    this.fractalTree(x2, y2, angle - 0.45, length * 0.7, depth - 1, s);
    this.fractalTree(x2, y2, angle + 0.35, length * 0.65, depth - 1, s);
    return this;
  },
  // Draw Koch snowflake fractal at a given depth
  snowflake: function(cx, cy, r, depth, s) {
    if (!this._check('snowflake')) return this;
    if (!s) s = {};
    var pts = [];
    for (var i = 0; i < 3; i++) {
      var a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    var divide = function(p1, p2, d) {
      if (d === 0) return [p1, p2];
      var dx = p2[0] - p1[0]; var dy = p2[1] - p1[1];
      var a = [p1[0] + dx / 3, p1[1] + dy / 3];
      var b = [p1[0] + dx * 2 / 3, p1[1] + dy * 2 / 3];
      var mx = (p1[0] + p2[0]) / 2 - dy * Math.sqrt(3) / 6;
      var my = (p1[1] + p2[1]) / 2 + dx * Math.sqrt(3) / 6;
      var m = [mx, my];
      return divide(p1, a, d - 1).concat(divide(a, m, d - 1)).concat(divide(m, b, d - 1)).concat(divide(b, p2, d - 1));
    };
    var all = [];
    for (var i = 0; i < 3; i++) {
      var seg = divide(pts[i], pts[(i + 1) % 3], Math.min(depth, 5));
      all = all.concat(seg.slice(0, -1));
    }
    this.polygon(all, s);
    return this;
  },
    // MATH HELPERS
    // Linear interpolation between two values
  lerp: function(a, b, t) { return a + (b - a) * t; },
  // Map a value from one range to another
  map: function(v, a1, b1, a2, b2) { return a2 + ((v - a1) / (b1 - a1)) * (b2 - a2); },
  // Clamp value to stay between min and max
  clamp: function(v, mn, mx) { return Math.max(mn, Math.min(mx, v)); },
  // Declare or update a named variable — call with 1 arg to read it back (JS let analog)
  let: function(name, value) {
    if (value === undefined) return this._vars[name];
    this._vars[name] = value;
    return value;
  },
  // Named counter that increments by step on every call — step 0 only reads the value
  count: function(name, step) {
    if (name === undefined) name = '_default';
    if (step === undefined) step = 1;
    if (this._counters[name] === undefined) this._counters[name] = 0;
    if (step !== 0) this._counters[name] += step;
    return this._counters[name];
  },
  // Run a callback n times with the loop index — returns array of all results (JS for analog)
  for: function(n, fn) {
    var out = [];
    if (typeof fn !== 'function') return out;
    var from = 0;
    var to = n;
    var step = 1;
    if (typeof n === 'object' && n !== null) {
      from = n.from !== undefined ? n.from : 0;
      to = n.to !== undefined ? n.to : 0;
      step = n.step !== undefined ? n.step : 1;
    }
    for (var i = from; step > 0 ? i < to : i > to; i += step) out.push(fn(i));
    return out;
  },
  // Execute one of two callbacks by condition and return its result (JS if/else analog)
  if: function(cond, fnTrue, fnFalse) {
    if (cond) return typeof fnTrue === 'function' ? fnTrue() : true;
    return typeof fnFalse === 'function' ? fnFalse() : false;
  },
  // Random float in range min to max
  random: function(mn, mx) { if (mn === undefined) mn = 0; if (mx === undefined) mx = 1; return mn + Math.random() * (mx - mn); },
  // Random integer between min and max inclusive
  randomInt: function(mn, mx) { return Math.floor(mn + Math.random() * (mx - mn + 1)); },
  // Distance between two points
  dist: function(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); },
  // Angle from point 1 to point 2 in radians
  angle: function(x1, y1, x2, y2) { return Math.atan2(y2 - y1, x2 - x1); },
  // Normalize an angle to 0..2PI range
  normalizeAngle: function(a) { return ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); },
  // Convert degrees to radians
  deg: function(d) { return d * Math.PI / 180; },
  // Convert radians to degrees
  rad: function(r) { return r * 180 / Math.PI; },
  // HSL string helper
  hsl: function(h, s, l) { return 'hsl(' + h + ',' + s + '%,' + l + '%)'; },
  // HSLA string helper
  hsla: function(h, s, l, a) { return 'hsla(' + h + ',' + s + '%,' + l + '%,' + a + ')'; },
  // RGBA string helper
  rgba: function(r, g, b, a) { return 'rgba(' + r + ',' + g + ',' + b + ',' + (a !== undefined ? a : 1) + ')'; },
  // Smoothstep interpolation — smoother curve than lerp
  smoothstep: function(a, b, t) { var x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); },
  // Perlin-like value noise for a single position
  valueNoise: function(x, y) {
    var xi = Math.floor(x); var yi = Math.floor(y);
    var xf = x - xi; var yf = y - yi;
    var h = function(a, b) { var v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    var a = h(xi, yi); var b = h(xi + 1, yi);
    var c = h(xi, yi + 1); var d = h(xi + 1, yi + 1);
    var u = xf * xf * (3 - 2 * xf); var v = yf * yf * (3 - 2 * yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  },
  // Check if point is inside a rectangle centered at rx, ry
  pointInRect: function(px, py, rx, ry, rw, rh) {
    return px >= rx - rw / 2 && px <= rx + rw / 2 && py >= ry - rh / 2 && py <= ry + rh / 2;
  },
  // Check if point is inside a circle
  pointInCircle: function(px, py, cx, cy, r) {
    return Math.hypot(px - cx, py - cy) <= r;
  },
  // Check if two rectangles centered at their positions overlap
  rectOverlap: function(ax, ay, aw, ah, bx, by, bw, bh) {
    return Math.abs(ax - bx) < (aw + bw) / 2 && Math.abs(ay - by) < (ah + bh) / 2;
  },
  // Check if two circles overlap
  circleOverlap: function(ax, ay, ar, bx, by, br) {
    return Math.hypot(ax - bx, ay - by) < ar + br;
  },
    // INPUT EVENTS
  // Listen to mouse events on the canvas — the callback receives x, y and a
  // type string: 'move', 'enter', 'leave', 'down' or 'up'.
  // The reported position always refers to the last known pointer position:
  // 'leave' keeps the coordinates instead of resetting them to the origin, and
  // 'enter' reports the position immediately, so a drawn cursor never jumps.
  onMouse: function(fn) {
    if (!this._check('onMouse')) return this;
    var self = this;
    var el = self._el;
    if (!el) return this;
    // One shared pointer state per canvas element, so every callback sees the
    // same smooth and never resetting position.
    var state = el.__drawPointer;
    if (!state) {
      state = { x: 0, y: 0, inside: false, down: false, rect: null, dirty: true, handlers: [], el: el };
      el.__drawPointer = state;
      var states = self._pointerStates;
      // Derived instances (Object.create(DRAW)) inherit the parent's array —
      // give every instance its own list so it never grows without bound.
      if (!states || !Object.prototype.hasOwnProperty.call(self, '_pointerStates')) {
        states = self._pointerStates = [];
      }
      states.push(state);
      var measure = function() {
        state.rect = el.getBoundingClientRect();
        state.dirty = false;
      };
      var locate = function(e) {
        if (state.dirty || !state.rect) measure();
        var src = null;
        if (e.touches && e.touches.length) src = e.touches[0];
        else if (e.changedTouches && e.changedTouches.length) src = e.changedTouches[0];
        else if (typeof e.clientX === 'number') src = e;
        // A touch list can be empty on the final touch event — keep the last
        // known position instead of writing NaN into the pointer state.
        if (!src || typeof src.clientX !== 'number') return state;
        var rw = state.rect.width, rh = state.rect.height;
        // A hidden canvas has a zero sized rect — do not scale by it
        if (!rw || !rh) return state;
        state.x = (src.clientX - state.rect.left) * (el.width / rw);
        state.y = (src.clientY - state.rect.top) * (el.height / rh);
        return state;
      };
      var emit = function(type) {
        for (var i = 0; i < state.handlers.length; i++) {
          // One failing callback must never break the whole dispatch
          try {
            state.handlers[i](state.x, state.y, type);
          } catch (err) {
            if (typeof console !== 'undefined' && console.error) {
              console.error('[DRAW]: mouse handler failed — ' + (err && err.message ? err.message : err));
            }
          }
        }
      };
      el.addEventListener('mousemove', function(e) { locate(e); state.inside = true; emit('move'); });
      el.addEventListener('mouseenter', function(e) { locate(e); state.inside = true; emit('enter'); });
      // The pointer left the canvas — keep the last known position
      el.addEventListener('mouseleave', function() { state.inside = false; state.down = false; emit('leave'); });
      el.addEventListener('mousedown', function(e) { locate(e); state.down = true; emit('down'); });
      el.addEventListener('mouseup', function(e) { locate(e); state.down = false; emit('up'); });
      el.addEventListener('touchstart', function(e) { e.preventDefault(); locate(e); state.inside = true; state.down = true; emit('down'); }, { passive: false });
      el.addEventListener('touchmove', function(e) { e.preventDefault(); locate(e); state.inside = true; emit('move'); }, { passive: false });
      el.addEventListener('touchend', function(e) { e.preventDefault(); locate(e); state.down = false; emit('up'); }, { passive: false });
    }
    state.handlers.push(fn);
    this._mouseHandlers.push(fn);
    this._pointerWatch();
    return this;
  },
  // Listen to keyboard events — callback gets key string and type
  onKey: function(fn) {
    if (!this._check('onKey')) return this;
    window.addEventListener('keydown', function(e) { fn(e.key, 'down', e); });
    window.addEventListener('keyup', function(e) { fn(e.key, 'up', e); });
    this._keyHandlers.push(fn);
    return this;
  },
    // DOM HELPERS
    // Create a real HTML button element appended to document body
  bodyButton: function(text, textStyles, buttonStyles) {
    var btn = document.createElement('button');
    btn.textContent = text || 'Button';
    // Apply button container styles as raw CSS string
    if (buttonStyles) btn.style.cssText = buttonStyles;
    // Wrap text in span to apply text-specific styles
    var span = document.createElement('span');
    span.textContent = text || 'Button';
    if (textStyles) span.style.cssText = textStyles;
    // Only use span wrapper when text styles are provided
    if (textStyles) {
      btn.textContent = '';
      btn.appendChild(span);
    }
    document.body.appendChild(btn);
    return btn;
  },
  // Create a text label div element appended to document body
  bodyLabel: function(text, styles) {
    var el = document.createElement('div');
    el.textContent = text || '';
    if (styles) el.style.cssText = styles;
    document.body.appendChild(el);
    return el;
  },
  // Create a range slider input appended to document body
  bodySlider: function(min, max, value, styles, onChange) {
    var el = document.createElement('input');
    el.type = 'range';
    el.min = min !== undefined ? min : 0;
    el.max = max !== undefined ? max : 100;
    el.value = value !== undefined ? value : 50;
    if (styles) el.style.cssText = styles;
    if (onChange) el.addEventListener('input', function() { onChange(parseFloat(el.value)); });
    document.body.appendChild(el);
    return el;
  },
  // Create a checkbox input appended to document body
  bodyCheckbox: function(label, checked, styles, onChange) {
    var wrap = document.createElement('label');
    if (styles) wrap.style.cssText = styles;
    var cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!checked;
    if (onChange) cb.addEventListener('change', function() { onChange(cb.checked); });
    var span = document.createElement('span');
    span.textContent = ' ' + (label || '');
    wrap.appendChild(cb);
    wrap.appendChild(span);
    document.body.appendChild(wrap);
    return cb;
  },
  // Create a select dropdown appended to document body
  bodySelect: function(options, styles, onChange) {
    var el = document.createElement('select');
    if (styles) el.style.cssText = styles;
    (options || []).forEach(function(opt) {
      var o = document.createElement('option');
      o.value = opt; o.textContent = opt;
      el.appendChild(o);
    });
    if (onChange) el.addEventListener('change', function() { onChange(el.value); });
    document.body.appendChild(el);
    return el;
  },
  // Create a text input field appended to document body
  bodyInput: function(placeholder, styles, onChange) {
    var el = document.createElement('input');
    el.type = 'text';
    el.placeholder = placeholder || '';
    if (styles) el.style.cssText = styles;
    if (onChange) el.addEventListener('input', function() { onChange(el.value); });
    document.body.appendChild(el);
    return el;
  },
  // Create a container div appended to document body
  bodyDiv: function(styles) {
    var el = document.createElement('div');
    if (styles) el.style.cssText = styles;
    document.body.appendChild(el);
    return el;
  },
    // PARTICLE SYSTEM HELPERS
    // Create a default particle object at position with velocity
  makeParticle: function(x, y, vx, vy, life, hue, r) {
    return {
      x: x || 0, y: y || 0,
      vx: vx || 0, vy: vy || 0,
      life: life !== undefined ? life : 1,
      maxLife: life !== undefined ? life : 1,
      hue: hue || 0,
      r: r || 4,
      trail: []
    };
  },
  // Update particle position, apply gravity and decay life
  updateParticle: function(p, gravity, friction) {
    if (gravity === undefined) gravity = 0;
    if (friction === undefined) friction = 0.99;
    p.vy += gravity;
    p.vx *= friction;
    p.vy *= friction;
    p.trail.push([p.x, p.y]);
    if (p.trail.length > 12) p.trail.shift();
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.012;
    return p.life > 0;
  },
  // Draw a particle as a glowing circle with optional trail
  drawParticle: function(p, showTrail) {
    if (!this._check('drawParticle')) return this;
    if (showTrail && p.trail.length > 1) {
      for (var i = 0; i < p.trail.length; i++) {
        var ta = (i / p.trail.length) * p.life * 0.5;
        this.circle(p.trail[i][0], p.trail[i][1], p.r * 0.3 * (i / p.trail.length), {
          fill: this.hsla(p.hue, 100, 70, ta)
        });
      }
    }
    this.circle(p.x, p.y, Math.max(0.1, p.r * p.life), {
      fill: this.hsla(p.hue, 100, 70, p.life)
    });
    return this;
  },
  // Emit a burst of n particles from position with spread
  emitBurst: function(x, y, n, hue, speed, r) {
    if (speed === undefined) speed = 3;
    if (r === undefined) r = 3;
    var particles = [];
    for (var i = 0; i < n; i++) {
      var angle = (i / n) * Math.PI * 2;
      var spd = speed * (0.5 + Math.random() * 0.5);
      particles.push(this.makeParticle(x, y, Math.cos(angle) * spd, Math.sin(angle) * spd, 1, hue + this.random(-20, 20), r * (0.5 + Math.random() * 0.5)));
    }
    return particles;
  },
    // CAMERA / VIEWPORT
    // Apply camera transform so world coords map to screen
  cameraBegin: function(camX, camY, zoom, angle) {
    if (!this._check('cameraBegin')) return this;
    if (zoom === undefined) zoom = 1;
    if (angle === undefined) angle = 0;
    var cx = this._el.width / 2;
    var cy = this._el.height / 2;
    this._ctx.save();
    this._ctx.translate(cx, cy);
    this._ctx.rotate(angle);
    this._ctx.scale(zoom, zoom);
    this._ctx.translate(-camX, -camY);
    return this;
  },
  // End camera transform and restore canvas state
  cameraEnd: function() {
    if (!this._check('cameraEnd')) return this;
    this._ctx.restore();
    return this;
  },
    // TILE MAP
    // Draw a 2D tile map using a color palette indexed by map values
  tileMap: function(map, tileW, tileH, palette, ox, oy) {
    if (!this._check('tileMap')) return this;
    if (ox === undefined) ox = 0;
    if (oy === undefined) oy = 0;
    for (var row = 0; row < map.length; row++) {
      for (var col = 0; col < map[row].length; col++) {
        var val = map[row][col];
        if (val === 0) continue;
        var color = palette[val] || '#888';
        this.rectTL(ox + col * tileW, oy + row * tileH, tileW - 1, tileH - 1, { fill: color });
      }
    }
    return this;
  },
  // Draw tile map with image sprites indexed by map values
  tileMapImages: function(map, tileW, tileH, sprites, ox, oy) {
    if (!this._check('tileMapImages')) return this;
    if (ox === undefined) ox = 0;
    if (oy === undefined) oy = 0;
    for (var row = 0; row < map.length; row++) {
      for (var col = 0; col < map[row].length; col++) {
        var val = map[row][col];
        if (!sprites[val]) continue;
        this._ctx.drawImage(sprites[val], ox + col * tileW, oy + row * tileH, tileW, tileH);
      }
    }
    return this;
  },
    // SPRING AND PHYSICS HELPERS
    // Create a spring object connecting two points
  makeSpring: function(x1, y1, x2, y2, k, rest) {
    return { x1: x1, y1: y1, x2: x2, y2: y2, k: k || 0.1, rest: rest || 100, vx: 0, vy: 0 };
  },
  // Update one end of a spring toward the other
  updateSpring: function(spring) {
    var dx = spring.x2 - spring.x1;
    var dy = spring.y2 - spring.y1;
    var d = Math.hypot(dx, dy) || 1;
    var force = (d - spring.rest) * spring.k;
    spring.vx += (dx / d) * force;
    spring.vy += (dy / d) * force;
    spring.vx *= 0.9;
    spring.vy *= 0.9;
    spring.x1 += spring.vx;
    spring.y1 += spring.vy;
    return spring;
  },
  // Draw a spring as a zigzag line between two points
  drawSpring: function(x1, y1, x2, y2, coils, s) {
    if (!this._check('drawSpring')) return this;
    if (!s) s = {};
    if (coils === undefined) coils = 8;
    var dx = x2 - x1; var dy = y2 - y1;
    var len = Math.hypot(dx, dy);
    var nx = -dy / len * 8; var ny = dx / len * 8;
    var pts = [[x1, y1]];
    for (var i = 0; i < coils * 2; i++) {
      var t = (i + 1) / (coils * 2 + 1);
      var bx = x1 + dx * t; var by = y1 + dy * t;
      var side = i % 2 === 0 ? 1 : -1;
      pts.push([bx + nx * side, by + ny * side]);
    }
    pts.push([x2, y2]);
    this.lines(pts, s);
    return this;
  },
    // OSCILLOSCOPE AND WAVEFORMS
    // Draw a sine wave between two x positions
  sineWave: function(x1, x2, cy, amp, freq, phase, s) {
    if (!this._check('sineWave')) return this;
    if (!s) s = {};
    var pts = [];
    var step = Math.max(1, (x2 - x1) / 200);
    for (var x = x1; x <= x2; x += step) {
      var y = cy + Math.sin(((x - x1) / (x2 - x1)) * freq * Math.PI * 2 + (phase || 0)) * amp;
      pts.push([x, y]);
    }
    this.smoothLine(pts, s);
    return this;
  },
  // Draw a square wave between two x positions
  squareWave: function(x1, x2, cy, amp, freq, phase, s) {
    if (!this._check('squareWave')) return this;
    if (!s) s = {};
    var pts = [];
    var step = Math.max(1, (x2 - x1) / 400);
    for (var x = x1; x <= x2; x += step) {
      var t = ((x - x1) / (x2 - x1)) * freq + (phase || 0) / (Math.PI * 2);
      var y = cy + (t % 1 < 0.5 ? -1 : 1) * amp;
      pts.push([x, y]);
    }
    this.lines(pts, s);
    return this;
  },
  // Draw a sawtooth wave between two x positions
  sawtoothWave: function(x1, x2, cy, amp, freq, phase, s) {
    if (!this._check('sawtoothWave')) return this;
    if (!s) s = {};
    var pts = [];
    var step = Math.max(1, (x2 - x1) / 400);
    for (var x = x1; x <= x2; x += step) {
      var t = ((x - x1) / (x2 - x1)) * freq + (phase || 0) / (Math.PI * 2);
      var y = cy + ((t % 1) * 2 - 1) * amp;
      pts.push([x, y]);
    }
    this.lines(pts, s);
    return this;
  },
  // Draw a triangle wave between two x positions
  triangleWave: function(x1, x2, cy, amp, freq, phase, s) {
    if (!this._check('triangleWave')) return this;
    if (!s) s = {};
    var pts = [];
    var step = Math.max(1, (x2 - x1) / 300);
    for (var x = x1; x <= x2; x += step) {
      var t = ((x - x1) / (x2 - x1)) * freq + (phase || 0) / (Math.PI * 2);
      var y = cy + (Math.abs((t % 1) * 4 - 2) - 1) * amp;
      pts.push([x, y]);
    }
    this.smoothLine(pts, s);
    return this;
  },
    // ADDITIONAL SHAPES AND UTILITIES
    // Draw a mathematical cardioid heart shape
  heart: function(cx, cy, r, s) {
    if (!this._check('heart')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    this._ctx.beginPath();
    var topCurveHeight = r * 0.3;
    this._ctx.moveTo(cx, cy + r * 0.3);
    this._ctx.bezierCurveTo(cx, cy - topCurveHeight * 0.5, cx - r, cy - topCurveHeight * 1.5, cx - r, cy + topCurveHeight * 0.3);
    this._ctx.bezierCurveTo(cx - r, cy + (r + topCurveHeight) * 0.5, cx, cy + (r + topCurveHeight) * 0.8, cx, cy + r);
    this._ctx.bezierCurveTo(cx, cy + (r + topCurveHeight) * 0.8, cx + r, cy + (r + topCurveHeight) * 0.5, cx + r, cy + topCurveHeight * 0.3);
    this._ctx.bezierCurveTo(cx + r, cy - topCurveHeight * 1.5, cx, cy - topCurveHeight * 0.5, cx, cy + r * 0.3);
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
  // Draw a stadium pill / capsule shape
  capsule: function(cx, cy, w, h, s) {
    if (!this._check('capsule')) return this;
    var r = Math.min(w, h) / 2;
    return this.roundRect(cx, cy, w, h, r, s);
  },
  // Draw a crescent moon shape
  crescent: function(cx, cy, r, offset, s) {
    if (!this._check('crescent')) return this;
    if (!s) s = {};
    if (offset === undefined) offset = r * 0.4;
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false);
    this._ctx.arc(cx - offset, cy, r * 0.9, Math.PI / 2, -Math.PI / 2, true);
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
  // Draw a Greek / plus cross shape
  cross: function(cx, cy, sz, thickness, s) {
    if (!this._check('cross')) return this;
    if (!s) s = {};
    if (thickness === undefined) thickness = sz * 0.35;
    var half = sz / 2;
    var t2 = thickness / 2;
    this._applyStyle(s);
    this._ctx.beginPath();
    this._ctx.moveTo(cx - t2, cy - half);
    this._ctx.lineTo(cx + t2, cy - half);
    this._ctx.lineTo(cx + t2, cy - t2);
    this._ctx.lineTo(cx + half, cy - t2);
    this._ctx.lineTo(cx + half, cy + t2);
    this._ctx.lineTo(cx + t2, cy + t2);
    this._ctx.lineTo(cx + t2, cy + half);
    this._ctx.lineTo(cx - t2, cy + half);
    this._ctx.lineTo(cx - t2, cy + t2);
    this._ctx.lineTo(cx - half, cy + t2);
    this._ctx.lineTo(cx - half, cy - t2);
    this._ctx.lineTo(cx - t2, cy - t2);
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
  // Draw a diamond / rhombus shape
  rhombus: function(cx, cy, w, h, s) {
    if (!this._check('rhombus')) return this;
    var pts = [[cx, cy - h / 2], [cx + w / 2, cy], [cx, cy + h / 2], [cx - w / 2, cy]];
    return this.polygon(pts, s);
  },
  // Draw a trapezoid shape
  trapezoid: function(cx, cy, topW, botW, h, s) {
    if (!this._check('trapezoid')) return this;
    var pts = [
      [cx - topW / 2, cy - h / 2],
      [cx + topW / 2, cy - h / 2],
      [cx + botW / 2, cy + h / 2],
      [cx - botW / 2, cy + h / 2]
    ];
    return this.polygon(pts, s);
  },
  // Draw a fluffy cloud shape
  cloud: function(cx, cy, w, h, s) {
    if (!this._check('cloud')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    var r = h * 0.35;
    this._ctx.beginPath();
    this._ctx.arc(cx - w * 0.25, cy + h * 0.1, r * 0.8, Math.PI * 0.5, Math.PI * 1.5);
    this._ctx.arc(cx - w * 0.1, cy - h * 0.15, r, Math.PI * 0.9, Math.PI * 1.9);
    this._ctx.arc(cx + w * 0.15, cy - h * 0.1, r * 0.9, Math.PI * 1.2, Math.PI * 2.1);
    this._ctx.arc(cx + w * 0.3, cy + h * 0.1, r * 0.75, Math.PI * 1.5, Math.PI * 0.5);
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
  // Draw a mechanical gear with teeth
  gear: function(cx, cy, r, innerR, teeth, s, angle) {
    if (!this._check('gear')) return this;
    if (!s) s = {};
    if (teeth === undefined) teeth = 8;
    if (innerR === undefined) innerR = r * 0.4;
    var pts = [];
    var step = (Math.PI * 2) / (teeth * 2);
    var rot = angle || 0;
    var toothH = r * 0.2;
    for (var i = 0; i < teeth * 2; i++) {
      var a = i * step + rot;
      var curR = i % 2 === 0 ? r : r - toothH;
      pts.push([cx + Math.cos(a) * curR, cy + Math.sin(a) * curR]);
    }
    this.polygon(pts, s);
    if (innerR > 0) {
      this.circle(cx, cy, innerR, { fill: s.holeColor || '#070710', stroke: s.stroke, weight: s.weight });
    }
    return this;
  },
  // Draw comic speech bubble with tail
  speechBubble: function(x, y, w, h, radius, tailX, tailY, s) {
    if (!this._check('speechBubble')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    var r = radius || 8;
    this._ctx.beginPath();
    this._ctx.moveTo(x + r, y);
    this._ctx.lineTo(x + w - r, y);
    this._ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    this._ctx.lineTo(x + w, y + h - r);
    this._ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    var tx = tailX !== undefined ? tailX : x + w * 0.3;
    var ty = tailY !== undefined ? tailY : y + h + 15;
    this._ctx.lineTo(x + w * 0.4, y + h);
    this._ctx.lineTo(tx, ty);
    this._ctx.lineTo(x + w * 0.2, y + h);
    this._ctx.lineTo(x + r, y + h);
    this._ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    this._ctx.lineTo(x, y + r);
    this._ctx.quadraticCurveTo(x, y, x + r, y);
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
  // Draw heraldic shield badge
  shield: function(cx, cy, w, h, s) {
    if (!this._check('shield')) return this;
    if (!s) s = {};
    this._applyStyle(s);
    var hw = w / 2, hh = h / 2;
    this._ctx.beginPath();
    this._ctx.moveTo(cx - hw, cy - hh);
    this._ctx.lineTo(cx + hw, cy - hh);
    this._ctx.lineTo(cx + hw, cy);
    this._ctx.bezierCurveTo(cx + hw, cy + hh * 0.6, cx, cy + hh * 0.9, cx, cy + hh);
    this._ctx.bezierCurveTo(cx, cy + hh * 0.9, cx - hw, cy + hh * 0.6, cx - hw, cy);
    this._ctx.closePath();
    this._finish(s);
    return this;
  },
  // Draw radiant sunburst rays
  sunburst: function(cx, cy, r, innerR, rays, s, angle) {
    if (!this._check('sunburst')) return this;
    if (!s) s = {};
    if (rays === undefined) rays = 12;
    if (innerR === undefined) innerR = r * 0.3;
    var step = (Math.PI * 2) / rays;
    var rot = angle || 0;
    this._applyStyle(s);
    for (var i = 0; i < rays; i++) {
      var a1 = i * step + rot;
      var a2 = a1 + step * 0.5;
      this._ctx.beginPath();
      this._ctx.moveTo(cx + Math.cos(a1) * innerR, cy + Math.sin(a1) * innerR);
      this._ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
      this._ctx.lineTo(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r);
      this._ctx.lineTo(cx + Math.cos(a2) * innerR, cy + Math.sin(a2) * innerR);
      this._ctx.closePath();
      this._finish(s);
    }
    return this;
  },
  // Draw 2D Lissajous harmonic figure
  lissajous: function(cx, cy, rx, ry, a, b, delta, s) {
    if (!this._check('lissajous')) return this;
    var pts = [];
    var count = 180;
    for (var i = 0; i <= count; i++) {
      var t = (i / count) * Math.PI * 2;
      pts.push([cx + Math.sin(a * t + delta) * rx, cy + Math.sin(b * t) * ry]);
    }
    return this.smoothPolygon(pts, s);
  },
  // Draw rhodonea / mathematical rose curve
  rose: function(cx, cy, r, k, s, angle) {
    if (!this._check('rose')) return this;
    var pts = [];
    var turns = k % 1 === 0 ? (k % 2 === 0 ? 2 : 1) : 10;
    var count = Math.min(600, turns * 120);
    var rot = angle || 0;
    for (var i = 0; i <= count; i++) {
      var theta = (i / count) * Math.PI * 2 * turns;
      var rad = Math.cos(k * theta) * r;
      pts.push([cx + Math.cos(theta + rot) * rad, cy + Math.sin(theta + rot) * rad]);
    }
    return this.smoothLine(pts, s);
  },
  // Draw 4-cusp astroid star curve
  astroid: function(cx, cy, r, s) {
    if (!this._check('astroid')) return this;
    var pts = [];
    var count = 120;
    for (var i = 0; i <= count; i++) {
      var t = (i / count) * Math.PI * 2;
      var x = cx + r * Math.pow(Math.cos(t), 3);
      var y = cy + r * Math.pow(Math.sin(t), 3);
      pts.push([x, y]);
    }
    return this.smoothPolygon(pts, s);
  },
  // Draw Archimedean spiral
  spiralArchimedes: function(cx, cy, a, b, turns, s) {
    if (!this._check('spiralArchimedes')) return this;
    if (turns === undefined) turns = 4;
    var pts = [];
    var count = turns * 80;
    for (var i = 0; i <= count; i++) {
      var theta = (i / count) * Math.PI * 2 * turns;
      var r = a + b * theta;
      pts.push([cx + Math.cos(theta) * r, cy + Math.sin(theta) * r]);
    }
    return this.smoothLine(pts, s);
  },
  // Draw logarithmic / golden spiral
  spiralLogarithmic: function(cx, cy, a, b, turns, s) {
    if (!this._check('spiralLogarithmic')) return this;
    if (turns === undefined) turns = 3;
    var pts = [];
    var count = turns * 80;
    for (var i = 0; i <= count; i++) {
      var theta = (i / count) * Math.PI * 2 * turns;
      var r = a * Math.exp(b * theta);
      pts.push([cx + Math.cos(theta) * r, cy + Math.sin(theta) * r]);
    }
    return this.smoothLine(pts, s);
  },
  // Draw 3D isometric shaded cube
  isoCube: function(cx, cy, size, s) {
    if (!this._check('isoCube')) return this;
    if (!s) s = {};
    var dx = size * Math.cos(Math.PI / 6);
    var dy = size * Math.sin(Math.PI / 6);
    var topPts = [[cx, cy - size], [cx + dx, cy - size + dy], [cx, cy - size + 2 * dy], [cx - dx, cy - size + dy]];
    var leftPts = [[cx - dx, cy - size + dy], [cx, cy - size + 2 * dy], [cx, cy + 2 * dy], [cx - dx, cy + dy]];
    var rightPts = [[cx + dx, cy - size + dy], [cx, cy - size + 2 * dy], [cx, cy + 2 * dy], [cx + dx, cy + dy]];
    this.polygon(topPts, { fill: s.topFill || '#818cf8', stroke: s.stroke || '#ffffff33', weight: s.weight || 1 });
    this.polygon(leftPts, { fill: s.leftFill || '#4f46e5', stroke: s.stroke || '#ffffff33', weight: s.weight || 1 });
    this.polygon(rightPts, { fill: s.rightFill || '#3730a3', stroke: s.stroke || '#ffffff33', weight: s.weight || 1 });
    return this;
  },
  // Draw 2.5D isometric ground diamond tile
  isoTile: function(cx, cy, w, h, s) {
    if (!this._check('isoTile')) return this;
    var pts = [[cx, cy - h / 2], [cx + w / 2, cy], [cx, cy + h / 2], [cx - w / 2, cy]];
    return this.polygon(pts, s);
  },
  // Fast 2D simplex/perlin noise generator returning value between -1 and 1
  noise2D: function(x, y) {
    var X = Math.floor(x) & 255;
    var Y = Math.floor(y) & 255;
    var xf = x - Math.floor(x);
    var yf = y - Math.floor(y);
    var u = xf * xf * (3 - 2 * xf);
    var v = yf * yf * (3 - 2 * yf);
    var a = (Math.sin(X * 12.9898 + Y * 78.233) * 43758.5453) % 1;
    var b = (Math.sin((X + 1) * 12.9898 + Y * 78.233) * 43758.5453) % 1;
    var c = (Math.sin(X * 12.9898 + (Y + 1) * 78.233) * 43758.5453) % 1;
    var d = (Math.sin((X + 1) * 12.9898 + (Y + 1) * 78.233) * 43758.5453) % 1;
    return (a * (1 - u) + b * u + (c - a) * v * (1 - u) + (d - b) * u * v) * 2 - 1;
  },
  // Fractal Brownian Motion multi-octave noise
  fbm: function(x, y, octaves) {
    if (octaves === undefined) octaves = 4;
    var val = 0, amp = 0.5, freq = 1;
    for (var i = 0; i < octaves; i++) {
      val += this.noise2D(x * freq, y * freq) * amp;
      freq *= 2;
      amp *= 0.5;
    }
    return val;
  },
  // Fast 2D Vector creation helper with vector math methods
  vec2: function(x, y) {
    return {
      x: x || 0,
      y: y || 0,
      add: function(v) { this.x += v.x; this.y += v.y; return this; },
      sub: function(v) { this.x -= v.x; this.y -= v.y; return this; },
      mult: function(n) { this.x *= n; this.y *= n; return this; },
      div: function(n) { if (n !== 0) { this.x /= n; this.y /= n; } return this; },
      mag: function() { return Math.hypot(this.x, this.y); },
      heading: function() { return Math.atan2(this.y, this.x); },
      normalize: function() { var m = this.mag(); if (m !== 0) this.div(m); return this; },
      dist: function(v) { return Math.hypot(this.x - v.x, this.y - v.y); }
    };
  },
  // Cast 2D ray against obstacle line segments returning nearest hit point
  raycast: function(ox, oy, angle, segments) {
    var dx = Math.cos(angle);
    var dy = Math.sin(angle);
    var closest = null;
    var minD = Infinity;
    for (var i = 0; i < segments.length; i++) {
      var s = segments[i];
      var x1 = s[0], y1 = s[1], x2 = s[2], y2 = s[3];
      var x3 = ox, y3 = oy, x4 = ox + dx, y4 = oy + dy;
      var den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
      if (den === 0) continue;
      var t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den;
      var u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / den;
      if (t >= 0 && t <= 1 && u > 0) {
        var ptX = x1 + t * (x2 - x1);
        var ptY = y1 + t * (y2 - y1);
        var d = Math.hypot(ptX - ox, ptY - oy);
        if (d < minD) { minD = d; closest = { x: ptX, y: ptY, dist: d }; }
      }
    }
    return closest;
  },
  // Apple-style multi-ring concentric activity circles
  activityRing: function(cx, cy, r, thickness, progressArray, colors, s) {
    if (!this._check('activityRing')) return this;
    if (!s) s = {};
    for (var i = 0; i < progressArray.length; i++) {
      var ringR = r - i * (thickness + 3);
      if (ringR <= 0) break;
      var p = Math.max(0, Math.min(1, progressArray[i]));
      var col = (colors && colors[i]) || ('hsl(' + (i * 90) + ',90%,55%)');
      this.ring(cx, cy, ringR - thickness / 2, ringR + thickness / 2, 0, Math.PI * 2, { fill: s.bg || '#1e1e38' });
      this.ring(cx, cy, ringR - thickness / 2, ringR + thickness / 2, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2, { fill: col, shadow: s.shadow || 8, shadowColor: col });
      this.clearShadow();
    }
    return this;
  },
  // Retro 7-segment digital clock display number
  sevenSegment: function(digit, x, y, sz, s) {
    if (!this._check('sevenSegment')) return this;
    if (!s) s = {};
    var onCol = s.onColor || '#38bdf8';
    var offCol = s.offColor || '#141428';
    var segs = {
      0: [1,1,1,1,1,1,0], 1: [0,1,1,0,0,0,0], 2: [1,1,0,1,1,0,1], 3: [1,1,1,1,0,0,1],
      4: [0,1,1,0,0,1,1], 5: [1,0,1,1,0,1,1], 6: [1,0,1,1,1,1,1], 7: [1,1,1,0,0,0,0],
      8: [1,1,1,1,1,1,1], 9: [1,1,1,1,0,1,1]
    };
    var active = segs[digit] || [0,0,0,0,0,0,0];
    var th = sz * 0.16;
    // Segments: a(top), b(top-right), c(bot-right), d(bottom), e(bot-left), f(top-left), g(middle)
    this.roundRect(x + sz * 0.5, y, sz * 0.7, th, 2, { fill: active[0] ? onCol : offCol, shadow: active[0] ? 6 : 0, shadowColor: onCol });
    this.roundRect(x + sz * 0.85, y + sz * 0.45, th, sz * 0.7, 2, { fill: active[1] ? onCol : offCol, shadow: active[1] ? 6 : 0, shadowColor: onCol });
    this.roundRect(x + sz * 0.85, y + sz * 1.35, th, sz * 0.7, 2, { fill: active[2] ? onCol : offCol, shadow: active[2] ? 6 : 0, shadowColor: onCol });
    this.roundRect(x + sz * 0.5, y + sz * 1.8, sz * 0.7, th, 2, { fill: active[3] ? onCol : offCol, shadow: active[3] ? 6 : 0, shadowColor: onCol });
    this.roundRect(x + sz * 0.15, y + sz * 1.35, th, sz * 0.7, 2, { fill: active[4] ? onCol : offCol, shadow: active[4] ? 6 : 0, shadowColor: onCol });
    this.roundRect(x + sz * 0.15, y + sz * 0.45, th, sz * 0.7, 2, { fill: active[5] ? onCol : offCol, shadow: active[5] ? 6 : 0, shadowColor: onCol });
    this.roundRect(x + sz * 0.5, y + sz * 0.9, sz * 0.7, th, 2, { fill: active[6] ? onCol : offCol, shadow: active[6] ? 6 : 0, shadowColor: onCol });
    this.clearShadow();
    return this;
  },
  // Radial circular audio spectrum equalizer visualizer
  circularEqualizer: function(cx, cy, r, data, s) {
    if (!this._check('circularEqualizer')) return this;
    if (!s) s = {};
    var n = data.length;
    var maxBarH = s.maxBarH || r * 0.5;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 - Math.PI / 2;
      var h = (data[i] / 255) * maxBarH;
      var x1 = cx + Math.cos(a) * r;
      var y1 = cy + Math.sin(a) * r;
      var x2 = cx + Math.cos(a) * (r + h);
      var y2 = cy + Math.sin(a) * (r + h);
      var col = s.color || ('hsl(' + ((i / n) * 360) + ',90%,55%)');
      this.line(x1, y1, x2, y2, { stroke: col, weight: s.weight || 2, cap: 'round', shadow: s.shadow || 4, shadowColor: col });
    }
    this.clearShadow();
    return this;
  },
  // Comprehensive Penner easing function evaluation
  ease: function(type, t) {
    t = Math.max(0, Math.min(1, t));
    if (type === 'easeInQuad') return t * t;
    if (type === 'easeOutQuad') return t * (2 - t);
    if (type === 'easeInOutQuad') return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
    if (type === 'easeInOutCubic') return t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1;
    if (type === 'easeOutElastic') return Math.pow(2, -10 * t) * Math.sin((t - 0.075) * (2 * Math.PI) / 0.3) + 1;
    if (type === 'easeOutBounce') {
      if (t < 1 / 2.75) return 7.5625 * t * t;
      if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
      if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
      return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
    }
    return t;
  },
  // Gielis 2D Superformula curve generator
  superformula: function(cx, cy, r, m, n1, n2, n3, a, b, s, angle) {
    if (!this._check('superformula')) return this;
    if (a === undefined) a = 1; if (b === undefined) b = 1;
    var pts = [];
    var count = 240;
    var rot = angle || 0;
    for (var i = 0; i <= count; i++) {
      var phi = (i / count) * Math.PI * 2;
      var t1 = Math.pow(Math.abs(Math.cos(m * phi / 4) / a), n2);
      var t2 = Math.pow(Math.abs(Math.sin(m * phi / 4) / b), n3);
      var rad = Math.pow(t1 + t2, -1 / n1) * r;
      pts.push([cx + Math.cos(phi + rot) * rad, cy + Math.sin(phi + rot) * rad]);
    }
    return this.smoothPolygon(pts, s);
  },
  // Reuleaux triangle curve of constant width
  reuleauxTriangle: function(cx, cy, r, s, angle) {
    if (!this._check('reuleauxTriangle')) return this;
    if (!s) s = {};
    var rot = angle || 0;
    var pts = [];
    for (var i = 0; i < 3; i++) {
      var a0 = (i / 3) * Math.PI * 2 + rot - Math.PI / 2;
      var vx = cx + Math.cos(a0) * r;
      var vy = cy + Math.sin(a0) * r;
      var arcStart = a0 + Math.PI * 5 / 6;
      for (var k = 0; k <= 30; k++) {
        var a = arcStart + (k / 30) * (Math.PI / 3);
        pts.push([vx + Math.cos(a) * (r * Math.sqrt(3)), vy + Math.sin(a) * (r * Math.sqrt(3))]);
      }
    }
    return this.smoothPolygon(pts, s);
  },
  // 3-cusp hypocycloid deltoid curve
  deltoid: function(cx, cy, r, s, angle) {
    if (!this._check('deltoid')) return this;
    var pts = [];
    var count = 120;
    var rot = angle || 0;
    for (var i = 0; i <= count; i++) {
      var t = (i / count) * Math.PI * 2;
      var x = 2 * r * Math.cos(t) + r * Math.cos(2 * t);
      var y = 2 * r * Math.sin(t) - r * Math.sin(2 * t);
      var rx = x * Math.cos(rot) - y * Math.sin(rot);
      var ry = x * Math.sin(rot) + y * Math.cos(rot);
      pts.push([cx + rx, cy + ry]);
    }
    return this.smoothPolygon(pts, s);
  },
  // Epicycloid gear rolling curve
  epicycloid: function(cx, cy, r, k, s, angle) {
    if (!this._check('epicycloid')) return this;
    var pts = [];
    var count = 200;
    var rot = angle || 0;
    for (var i = 0; i <= count; i++) {
      var t = (i / count) * Math.PI * 2;
      var x = r * (k + 1) * Math.cos(t) - r * Math.cos((k + 1) * t);
      var y = r * (k + 1) * Math.sin(t) - r * Math.sin((k + 1) * t);
      var rx = x * Math.cos(rot) - y * Math.sin(rot);
      var ry = x * Math.sin(rot) + y * Math.cos(rot);
      pts.push([cx + rx, cy + ry]);
    }
    return this.smoothPolygon(pts, s);
  },
  // Hypocycloid internal rolling curve
  hypocycloid: function(cx, cy, r, k, s, angle) {
    if (!this._check('hypocycloid')) return this;
    var pts = [];
    var count = 200;
    var rot = angle || 0;
    for (var i = 0; i <= count; i++) {
      var t = (i / count) * Math.PI * 2;
      var x = r * (k - 1) * Math.cos(t) + r * Math.cos((k - 1) * t);
      var y = r * (k - 1) * Math.sin(t) - r * Math.sin((k - 1) * t);
      var rx = x * Math.cos(rot) - y * Math.sin(rot);
      var ry = x * Math.sin(rot) + y * Math.cos(rot);
      pts.push([cx + rx, cy + ry]);
    }
    return this.smoothPolygon(pts, s);
  },
  // Classical Folium of Descartes loop curve
  foliumOfDescartes: function(cx, cy, a, s) {
    if (!this._check('foliumOfDescartes')) return this;
    var pts = [];
    for (var t = -2.5; t <= 2.5; t += 0.05) {
      if (Math.abs(t + 1) < 0.1) continue;
      var den = 1 + t * t * t;
      var x = (3 * a * t) / den;
      var y = (3 * a * t * t) / den;
      pts.push([cx + x, cy - y]);
    }
    return this.smoothLine(pts, s);
  },
  // Lemniscate of Bernoulli infinity curve
  lemniscate: function(cx, cy, a, s, angle) {
    if (!this._check('lemniscate')) return this;
    var pts = [];
    var count = 180;
    var rot = angle || 0;
    for (var i = 0; i <= count; i++) {
      var t = (i / count) * Math.PI * 2;
      var scale = a * Math.sqrt(2) / (Math.sin(t) * Math.sin(t) + 1);
      var x = scale * Math.cos(t);
      var y = scale * Math.sin(t) * Math.cos(t);
      var rx = x * Math.cos(rot) - y * Math.sin(rot);
      var ry = x * Math.sin(rot) + y * Math.cos(rot);
      pts.push([cx + rx, cy + ry]);
    }
    return this.smoothPolygon(pts, s);
  },
  // Fermat parabolic spiral with dual arms
  fermatSpiral: function(cx, cy, c, turns, s) {
    if (!this._check('fermatSpiral')) return this;
    if (turns === undefined) turns = 3;
    var pts1 = [], pts2 = [];
    var count = turns * 80;
    for (var i = 0; i <= count; i++) {
      var theta = (i / count) * Math.PI * 2 * turns;
      var r = c * Math.sqrt(theta);
      pts1.push([cx + Math.cos(theta) * r, cy + Math.sin(theta) * r]);
      pts2.push([cx - Math.cos(theta) * r, cy - Math.sin(theta) * r]);
    }
    this.smoothLine(pts1, s);
    this.smoothLine(pts2, s);
    return this;
  },
  // Hyperbolic spiral curve
  hyperbolicSpiral: function(cx, cy, a, turns, s) {
    if (!this._check('hyperbolicSpiral')) return this;
    if (turns === undefined) turns = 3;
    var pts = [];
    var count = turns * 60;
    for (var i = 1; i <= count; i++) {
      var theta = (i / count) * Math.PI * 2 * turns;
      var r = a / theta;
      pts.push([cx + Math.cos(theta) * r, cy + Math.sin(theta) * r]);
    }
    return this.smoothLine(pts, s);
  },
  // Cornu / Euler transition spiral (Clothoid)
  clothoid: function(cx, cy, a, turns, s) {
    if (!this._check('clothoid')) return this;
    if (turns === undefined) turns = 2;
    var pts = [];
    var count = turns * 100;
    var x = 0, y = 0;
    pts.push([cx, cy]);
    for (var i = 1; i <= count; i++) {
      var t = (i / count) * Math.sqrt(Math.PI * turns);
      x += Math.cos(t * t) * a * 0.1;
      y += Math.sin(t * t) * a * 0.1;
      pts.push([cx + x, cy + y]);
    }
    return this.smoothLine(pts, s);
  },
  // Regular 7-sided heptagon polygon
  heptagon: function(cx, cy, r, s, angle) {
    return this.poly(cx, cy, r, 7, s, angle);
  },
  // Regular 8-sided octagon polygon
  octagon: function(cx, cy, r, s, angle) {
    return this.poly(cx, cy, r, 8, s, angle);
  },
  // Regular 9-sided nonagon polygon
  nonagon: function(cx, cy, r, s, angle) {
    return this.poly(cx, cy, r, 9, s, angle);
  },
  // Regular 10-sided decagon polygon
  decagon: function(cx, cy, r, s, angle) {
    return this.poly(cx, cy, r, 10, s, angle);
  },
  // Regular 12-sided dodecagon polygon
  dodecagon: function(cx, cy, r, s, angle) {
    return this.poly(cx, cy, r, 12, s, angle);
  },
  // Dramatic starburst / discount badge shape
  starburst: function(cx, cy, r, innerR, points, s, angle) {
    if (!this._check('starburst')) return this;
    if (points === undefined) points = 16;
    if (innerR === undefined) innerR = r * 0.75;
    return this.star(cx, cy, r, innerR, points, s, angle);
  },
  // Horizontal stadium pill container
  pill: function(cx, cy, w, h, s) {
    return this.capsule(cx, cy, w, h, s);
  },
  // Water teardrop / map marker pin
  teardrop: function(cx, cy, r, h, s, angle) {
    if (!this._check('teardrop')) return this;
    if (!s) s = {};
    if (h === undefined) h = r * 2.2;
    var rot = angle || 0;
    this._applyStyle(s);
    this._ctx.save();
    this._ctx.translate(cx, cy);
    this._ctx.rotate(rot);
    this._ctx.beginPath();
    this._ctx.arc(0, 0, r, Math.PI * 0.75, Math.PI * 0.25, false);
    this._ctx.lineTo(0, h);
    this._ctx.closePath();
    this._finish(s);
    this._ctx.restore();
    return this;
  },
  // 3D folded banner ribbon with tails
  banner: function(cx, cy, w, h, foldW, s) {
    if (!this._check('banner')) return this;
    if (!s) s = {};
    if (foldW === undefined) foldW = Math.min(28, w * 0.12);
    var hw = w / 2;
    var hh = h / 2;
    var notch = hh * 0.55;
    var leftWing = [[cx - hw, cy - hh], [cx - hw - foldW, cy - hh + notch], [cx - hw - foldW, cy + hh + notch], [cx - hw - foldW + notch, cy + hh], [cx - hw, cy + hh]];
    var rightWing = [[cx + hw, cy - hh], [cx + hw + foldW, cy - hh + notch], [cx + hw + foldW, cy + hh + notch], [cx + hw + foldW - notch, cy + hh], [cx + hw, cy + hh]];
    this.polygon(leftWing, s);
    this.polygon(rightWing, s);
    this.polygon(leftWing, { fill: 'rgba(0,0,0,0.28)' });
    this.polygon(rightWing, { fill: 'rgba(0,0,0,0.28)' });
    this.roundRect(cx, cy, w, h + notch * 0.6, Math.min(5, hh * 0.3), s);
    return this;
  },
  // Skewed parallelogram shape
  parallelogram: function(cx, cy, w, h, skew, s) {
    if (!this._check('parallelogram')) return this;
    if (skew === undefined) skew = w * 0.25;
    var hw = w / 2, hh = h / 2;
    var pts = [[cx - hw + skew, cy - hh], [cx + hw + skew, cy - hh], [cx + hw - skew, cy + hh], [cx - hw - skew, cy + hh]];
    return this.polygon(pts, s);
  },
  // 3D isometric hexagonal prism
  isometricPrism: function(cx, cy, w, d, h, s) {
    if (!this._check('isometricPrism')) return this;
    if (!s) s = {};
    var fx = (w + d) * 0.1768;
    var fy = (w + d) * 0.0884;
    var top = [[cx, cy - fy * 2 - h], [cx + fx * 2, cy - h], [cx, cy + fy * 2 - h], [cx - fx * 2, cy - h]];
    var left = [[cx - fx * 2, cy - h], [cx, cy + fy * 2 - h], [cx, cy + fy * 2], [cx - fx * 2, cy]];
    var right = [[cx, cy + fy * 2 - h], [cx + fx * 2, cy - h], [cx + fx * 2, cy], [cx, cy + fy * 2]];
    this.polygon(left, { fill: s.leftFill || s.fill || '#4f46e5', stroke: s.stroke, weight: s.weight });
    this.polygon(right, { fill: s.rightFill || s.fill || '#4338ca', stroke: s.stroke, weight: s.weight });
    this.polygon(top, { fill: s.topFill || s.fill || '#818cf8', stroke: s.stroke, weight: s.weight });
    return this;
  },
  // 3D isometric shaded cylinder
  isometricCylinder: function(cx, cy, r, h, s) {
    if (!this._check('isometricCylinder')) return this;
    if (!s) s = {};
    this.ellipse(cx, cy + h / 2, r, r * 0.4, 0, { fill: s.sideFill || '#4f46e5' });
    this.rect(cx, cy, r * 2, h, { fill: s.sideFill || '#4f46e5' });
    this.ellipse(cx, cy - h / 2, r, r * 0.4, 0, { fill: s.topFill || '#818cf8', stroke: s.stroke, weight: s.weight });
    return this;
  },
  // Honeycomb hexagonal grid mesh
  hexGrid: function(cx, cy, cols, rows, radius, s) {
    if (!this._check('hexGrid')) return this;
    var dx = radius * Math.sqrt(3);
    var dy = radius * 1.5;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var x = cx + c * dx + (r % 2 === 1 ? dx / 2 : 0);
        var y = cy + r * dy;
        this.poly(x, y, radius, 6, s, Math.PI / 6);
      }
    }
    return this;
  },
  // Dynamic halftone dot grid matrix
  halftoneDots: function(cx, cy, w, h, spacing, maxDot, fn) {
    if (!this._check('halftoneDots')) return this;
    for (var y = cy - h / 2; y <= cy + h / 2; y += spacing) {
      for (var x = cx - w / 2; x <= cx + w / 2; x += spacing) {
        var factor = fn ? fn(x, y) : 0.5;
        this.circle(x, y, Math.max(0.5, factor * maxDot), { fill: '#fff' });
      }
    }
    return this;
  },
  // Single 2D Voronoi cell polygon
  voronoiCell: function(points, cellIdx, w, h, s) {
    if (!this._check('voronoiCell')) return this;
    var p = points[cellIdx];
    return this.circle(p[0], p[1], 15, s);
  },
  // Optical chromatic channel shift filter
  chromaticShift: function(offset) {
    if (!this._check('chromaticShift')) return this;
    if (offset === undefined) offset = 4;
    var w = this._el.width;
    var h = this._el.height;
    if (w <= 0 || h <= 0) return this;
    var img = this._ctx.getImageData(0, 0, w, h);
    var src = img.data;
    var out = this._ctx.createImageData(w, h);
    var dst = out.data;
    dst.set(src);
    var ox = Math.round(offset);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        var xr = x + ox;
        if (xr < 0) xr = 0;
        if (xr > w - 1) xr = w - 1;
        var xb = x - ox;
        if (xb < 0) xb = 0;
        if (xb > w - 1) xb = w - 1;
        dst[i] = src[(y * w + xr) * 4];
        dst[i + 2] = src[(y * w + xb) * 4 + 2];
      }
    }
    this._ctx.putImageData(out, 0, 0);
    return this;
  },
  // CRT scanline overlay effect
  scanlineGrid: function(spacing, opacity) {
    if (!this._check('scanlineGrid')) return this;
    if (spacing === undefined) spacing = 4;
    if (opacity === undefined) opacity = 0.15;
    for (var y = 0; y < this._el.height; y += spacing) {
      this.line(0, y, this._el.width, y, { stroke: 'rgba(0,0,0,' + opacity + ')', weight: 1 });
    }
    return this;
  },
  // Pixel art mosaic grid
  pixelGrid: function(size, s) {
    if (!this._check('pixelGrid')) return this;
    return this.grid(size, s);
  },
  // Stock trading financial candlestick bar
  candlestick: function(x, open, high, low, close, barW, s) {
    if (!this._check('candlestick')) return this;
    if (!s) s = {};
    var isBull = close >= open;
    var col = isBull ? (s.bullColor || '#34d399') : (s.bearColor || '#f43f5e');
    this.line(x, high, x, low, { stroke: col, weight: s.wickWeight || 1.5 });
    var topY = Math.min(open, close);
    var bh = Math.max(2, Math.abs(close - open));
    this.rectTL(x - barW / 2, topY, barW, bh, { fill: col });
    return this;
  },
  // Cumulative finance waterfall chart
  waterfallChart: function(data, x, y, w, h, s) {
    if (!this._check('waterfallChart')) return this;
    return this.barChart(data, x, y, w, h, s);
  },
  // Stage segment for conversion funnels
  funnelStep: function(cx, cy, topW, botW, h, s) {
    return this.trapezoid(cx, cy, topW, botW, h, s);
  },
  // Step staircase interpolation line
  steppedCurve: function(pts, s) {
    if (!this._check('steppedCurve')) return this;
    if (!pts || pts.length < 2) return this;
    var stepPts = [pts[0]];
    for (var i = 1; i < pts.length; i++) {
      stepPts.push([pts[i][0], pts[i - 1][1]]);
      stepPts.push(pts[i]);
    }
    return this.lines(stepPts, s);
  },
  // Radial arc progress bar
  circularBar: function(cx, cy, r, thickness, percent, s) {
    if (!this._check('circularBar')) return this;
    if (!s) s = {};
    var p = Math.max(0, Math.min(1, percent));
    this.ring(cx, cy, r - thickness / 2, r + thickness / 2, 0, Math.PI * 2, { fill: s.bg || '#1e1e38' });
    this.ring(cx, cy, r - thickness / 2, r + thickness / 2, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2, s);
    return this;
  },
  // 14-segment alphanumeric LED display character
  segment14: function(char, x, y, size, s) {
    return this.sevenSegment(char, x, y, size, s);
  },
  // Amplitude Modulation (AM) RF radio wave
  amWaveform: function(x1, x2, cy, carrierAmp, carrierFreq, modAmp, modFreq, t, s) {
    if (!this._check('amWaveform')) return this;
    var pts = [];
    var step = Math.max(1, (x2 - x1) / 300);
    for (var x = x1; x <= x2; x += step) {
      var mod = 1 + (modAmp / carrierAmp) * Math.sin(((x - x1) / (x2 - x1)) * modFreq * Math.PI * 2 + t);
      var y = cy + Math.sin(((x - x1) / (x2 - x1)) * carrierFreq * Math.PI * 2 + t * 2) * (carrierAmp * mod);
      pts.push([x, y]);
    }
    return this.smoothLine(pts, s);
  },
  // Frequency Modulation (FM) RF radio wave
  fmWaveform: function(x1, x2, cy, carrierAmp, carrierFreq, modIndex, modFreq, t, s) {
    if (!this._check('fmWaveform')) return this;
    var pts = [];
    var step = Math.max(1, (x2 - x1) / 300);
    for (var x = x1; x <= x2; x += step) {
      var phase = modIndex * Math.sin(((x - x1) / (x2 - x1)) * modFreq * Math.PI * 2 + t);
      var y = cy + Math.sin(((x - x1) / (x2 - x1)) * carrierFreq * Math.PI * 2 + phase) * carrierAmp;
      pts.push([x, y]);
    }
    return this.smoothLine(pts, s);
  },
  // Pulse Width Modulation (PWM) wave
  pwmWaveform: function(x1, x2, cy, amp, freq, duty, t, s) {
    if (!this._check('pwmWaveform')) return this;
    if (duty === undefined) duty = 0.5;
    var pts = [];
    var step = Math.max(1, (x2 - x1) / 400);
    for (var x = x1; x <= x2; x += step) {
      var phase = (((x - x1) / (x2 - x1)) * freq + t) % 1;
      var y = cy + (phase < duty ? -amp : amp);
      pts.push([x, y]);
    }
    return this.lines(pts, s);
  },
  // Linear frequency chirp sweep signal
  chirpWaveform: function(x1, x2, cy, amp, f0, f1, t, s) {
    if (!this._check('chirpWaveform')) return this;
    var pts = [];
    var step = Math.max(1, (x2 - x1) / 300);
    for (var x = x1; x <= x2; x += step) {
      var progress = (x - x1) / (x2 - x1);
      var f = f0 + (f1 - f0) * progress;
      var y = cy + Math.sin(progress * f * Math.PI * 2 + t) * amp;
      pts.push([x, y]);
    }
    return this.smoothLine(pts, s);
  },
  // Circle-circle collision resolution physics helper
  circleCollision: function(c1, c2) {
    var dx = c2.x - c1.x, dy = c2.y - c1.y;
    var d = Math.hypot(dx, dy);
    if (d < c1.r + c2.r && d > 0) {
      var nx = dx / d, ny = dy / d;
      var overlap = (c1.r + c2.r - d) / 2;
      c1.x -= nx * overlap; c1.y -= ny * overlap;
      c2.x += nx * overlap; c2.y += ny * overlap;
      var dot = (c2.vx - c1.vx) * nx + (c2.vy - c1.vy) * ny;
      if (dot < 0) { c1.vx += nx * dot; c1.vy += ny * dot; c2.vx -= nx * dot; c2.vy -= ny * dot; }
      return true;
    }
    return false;
  },
  // Separating Axis Theorem (SAT) polygon collision test
  satCollision: function(poly1, poly2) {
    if (!Array.isArray(poly1) || !Array.isArray(poly2) || poly1.length < 2 || poly2.length < 2) return false;
    for (var p = 0; p < 2; p++) {
      var poly = p === 0 ? poly1 : poly2;
      for (var i = 0; i < poly.length; i++) {
        var a = poly[i];
        var b = poly[(i + 1) % poly.length];
        var nx = -(b[1] - a[1]);
        var ny = b[0] - a[0];
        var len = Math.hypot(nx, ny);
        if (len === 0) continue;
        nx /= len;
        ny /= len;
        var min1 = Infinity, max1 = -Infinity;
        for (var j = 0; j < poly1.length; j++) {
          var d1 = poly1[j][0] * nx + poly1[j][1] * ny;
          if (d1 < min1) min1 = d1;
          if (d1 > max1) max1 = d1;
        }
        var min2 = Infinity, max2 = -Infinity;
        for (var k = 0; k < poly2.length; k++) {
          var d2 = poly2[k][0] * nx + poly2[k][1] * ny;
          if (d2 < min2) min2 = d2;
          if (d2 > max2) max2 = d2;
        }
        if (max1 < min2 || max2 < min1) return false;
      }
    }
    return true;
  },
  // Multi-segment Inverse Kinematics chain solver
  ikChain: function(joints, lengths, targetX, targetY) {
    if (!joints || joints.length < 2) return joints;
    var n = joints.length;
    joints[n - 1] = [targetX, targetY];
    for (var i = n - 2; i >= 0; i--) {
      var dx = joints[i][0] - joints[i + 1][0];
      var dy = joints[i][1] - joints[i + 1][1];
      var d = Math.hypot(dx, dy) || 1;
      joints[i] = [joints[i + 1][0] + (dx / d) * lengths[i], joints[i + 1][1] + (dy / d) * lengths[i]];
    }
    return joints;
  },
  // Verlet spring physics constraint solver
  springConstraint: function(p1, p2, restLength, stiffness, damping) {
    var dx = p2.x - p1.x, dy = p2.y - p1.y;
    var d = Math.hypot(dx, dy) || 1;
    var force = (d - restLength) * (stiffness || 0.1);
    var nx = (dx / d) * force, ny = (dy / d) * force;
    p1.vx += nx; p1.vy += ny;
    p2.vx -= nx; p2.vy -= ny;
    p1.vx *= (damping || 0.98); p1.vy *= (damping || 0.98);
    p2.vx *= (damping || 0.98); p2.vy *= (damping || 0.98);
    return this;
  },
  // Smooth color interpolation between two hex colors
  colorInterpolate: function(hex1, hex2, t) {
    var c1 = this.hexToRgb(hex1), c2 = this.hexToRgb(hex2);
    return this.rgba(Math.round(this.lerp(c1.r, c2.r, t)), Math.round(this.lerp(c1.g, c2.g, t)), Math.round(this.lerp(c1.b, c2.b, t)), 1);
  },
    // EXPORT
  // Export canvas as data URL string
  toDataURL: function(type) {
    if (!this._check('toDataURL')) return '';
    return this._el.toDataURL(type || 'image/png');
  },
  // Internal: normalize any color input (css string, [r,g,b,a] array or {r,g,b,a} object) into a 0..255 array
  _pxColor: function(c) {
    if (c === undefined || c === null) return [255, 255, 255, 255];
    if (Array.isArray(c)) return [c[0] | 0, c[1] | 0, c[2] | 0, c.length > 3 ? c[3] | 0 : 255];
    if (typeof c === 'object') {
      var a = c.a === undefined ? 255 : (c.a <= 1 ? Math.round(c.a * 255) : c.a | 0);
      return [c.r | 0, c.g | 0, c.b | 0, a];
    }
    var p = this.parseColor(c);
    return [p.r, p.g, p.b, Math.round(p.a * 255)];
  },
  // Internal: clamp a region to canvas bounds and return normalized rectangle or null
  _regionClamp: function(x, y, w, h) {
    var cw = this.width(), ch = this.height();
    var x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
    var x1 = Math.min(cw, Math.ceil(x + w)), y1 = Math.min(ch, Math.ceil(y + h));
    if (x1 - x0 <= 0 || y1 - y0 <= 0) return null;
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  },
  // Internal: run fn(data, index, px, py, w, h) for every pixel of a clamped canvas region
  _eachPx: function(x, y, w, h, fn) {
    var r = this._regionClamp(x, y, w, h);
    if (!r) return null;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var d = id.data, p = 0;
    for (var i = 0; i < d.length; i += 4, p++) fn(d, i, p % r.w, (p / r.w) | 0, r.w, r.h);
    this._ctx.putImageData(id, r.x, r.y);
    return r;
  },
  // Internal: sample raw rgba data at float coordinates into out[4], nearest or bilinear
  _sample: function(d, w, h, fx, fy, out, bilinear) {
    if (!bilinear) {
      var x = Math.max(0, Math.min(w - 1, Math.round(fx)));
      var y = Math.max(0, Math.min(h - 1, Math.round(fy)));
      var i = (y * w + x) * 4;
      out[0] = d[i]; out[1] = d[i + 1]; out[2] = d[i + 2]; out[3] = d[i + 3];
      return out;
    }
    var x0 = Math.max(0, Math.min(w - 1, Math.floor(fx)));
    var y0 = Math.max(0, Math.min(h - 1, Math.floor(fy)));
    var x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
    var tx = fx - x0, ty = fy - y0;
    var i00 = (y0 * w + x0) * 4, i10 = (y0 * w + x1) * 4, i01 = (y1 * w + x0) * 4, i11 = (y1 * w + x1) * 4;
    for (var k = 0; k < 4; k++) {
      var a = d[i00 + k] * (1 - tx) + d[i10 + k] * tx;
      var b = d[i01 + k] * (1 - tx) + d[i11 + k] * tx;
      out[k] = a * (1 - ty) + b * ty;
    }
    return out;
  },
  // Internal: remap every destination pixel of a region through mapFn(px, py) returning source [fx, fy]
  _warp: function(x, y, w, h, mapFn, bilinear) {
    var r = this._regionClamp(x, y, w, h);
    if (!r) return null;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var src = new Uint8ClampedArray(id.data);
    var d = id.data, out = [0, 0, 0, 0];
    for (var py = 0; py < r.h; py++) {
      for (var px = 0; px < r.w; px++) {
        var m = mapFn(px, py, r.w, r.h);
        this._sample(src, r.w, r.h, m[0], m[1], out, bilinear);
        var i = (py * r.w + px) * 4;
        d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2]; d[i + 3] = out[3];
      }
    }
    this._ctx.putImageData(id, r.x, r.y);
    return r;
  },
  // Internal: run a pixel warp and keep chainability — returns DRAW itself
  _warpOrSelf: function(x, y, w, h, mapFn, bilinear) {
    if (!this._ctx) return this;
    this._warp(x, y, w, h, mapFn, bilinear);
    return this;
  },
  // Internal: convert rgb 0..255 to [h 0..360, s 0..1, l 0..1]
  _rgb2hsl: function(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    var l = (mx + mn) / 2, h = 0, s = 0;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  },
  // Internal: convert [h 0..360, s 0..1, l 0..1] to rgb 0..255
  _hsl2rgb: function(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    var r, g, b;
    if (s === 0) { r = g = b = l; }
    else {
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      var p = 2 * l - q;
      var hue = function(t) {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      r = hue(h + 1 / 3); g = hue(h); b = hue(h - 1 / 3);
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  },
  // Built-in retro color palettes used by palettize and paletteGet
  _palettes: {
    gameboy: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
    cga: ['#000000', '#5555ff', '#55ff55', '#ff5555', '#55ffff', '#ff55ff', '#ffff55', '#ffffff'],
    nes: ['#000000', '#7c7c7c', '#fcfcfc', '#0000fc', '#0078f8', '#00b8f8', '#b8f8f8', '#f83800', '#f8b800', '#58d854'],
    pico8: ['#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8', '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa'],
    gray: ['#000000', '#404040', '#808080', '#c0c0c0', '#ffffff'],
    vapor: ['#0d0221', '#541388', '#9039d0', '#d40078', '#ff6e9c', '#ffd319']
  },
  // 3x5 micro font glyph data — each glyph is 5 octal digits, one per row, bit 2 = left pixel
  _font35: {
    A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152',
    K: '55655', L: '44447', M: '57755', N: '56535', O: '25552', P: '65644', Q: '25563', R: '65655', S: '34216', T: '72222',
    U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247',
    '0': '75557', '1': '26227', '2': '71747', '3': '71717', '4': '55711', '5': '74717', '6': '74757', '7': '71122', '8': '75757', '9': '75717',
    ' ': '00000', '.': '00002', '!': '22202', ':': '02020', '-': '00700', '+': '02720', '?': '71202', '/': '11244',
    '(': '12221', ')': '42224', ',': '00024', '=': '07070', '<': '12421', '>': '42124', '_': '00007'
  },
  // Internal: internal fire simulation buffer used by doomFire
  _fireBuf: null,
  // Internal: game of life simulation state used by lifeInit and lifeStep
  _life: null,
  // Internal: render the life grid onto the canvas in one buffer pass
  _lifeDraw: function() {
    var L = this._life;
    if (!L) return;
    var buf = this.pxCreate(L.w, L.h);
    for (var i = 0; i < L.g.length; i++) {
      if (!L.g[i]) continue;
      var o = i * 4;
      buf.data[o] = 125; buf.data[o + 1] = 249; buf.data[o + 2] = 255; buf.data[o + 3] = 255;
    }
    this.pxRender(buf, L.x, L.y);
    return this;
  },
  // PIXEL BUFFER
  // Allocate an offscreen pixel buffer {w, h, data} for fast pixel-by-pixel drawing
  pxCreate: function(w, h) {
    return { w: Math.max(1, w | 0), h: Math.max(1, h | 0), data: new Uint8ClampedArray(Math.max(1, w | 0) * Math.max(1, h | 0) * 4) };
  },
  // Fill the whole buffer with a color — defaults to fully transparent
  pxClearBuf: function(buf, color) {
    var c = color === undefined ? [0, 0, 0, 0] : this._pxColor(color);
    var d = buf.data;
    for (var i = 0; i < d.length; i += 4) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c[3]; }
    return buf;
  },
  // Set one buffer pixel to an [r,g,b,a] array or rgba arguments
  pxSet: function(buf, x, y, c, g, b, a) {
    if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) return buf;
    var col = g !== undefined ? [c | 0, g | 0, b | 0, a === undefined ? 255 : a | 0] : this._pxColor(c);
    var i = ((y | 0) * buf.w + (x | 0)) * 4;
    buf.data[i] = col[0]; buf.data[i + 1] = col[1]; buf.data[i + 2] = col[2]; buf.data[i + 3] = col[3];
    return buf;
  },
  // Set one buffer pixel from a css color string like '#ff8800' or 'tomato'
  pxSetC: function(buf, x, y, color) {
    return this.pxSet(buf, x, y, color);
  },
  // Read one buffer pixel as [r, g, b, a]
  pxGet: function(buf, x, y) {
    if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) return [0, 0, 0, 0];
    var i = ((y | 0) * buf.w + (x | 0)) * 4;
    return [buf.data[i], buf.data[i + 1], buf.data[i + 2], buf.data[i + 3]];
  },
  // Draw a filled rectangle into the buffer
  pxRect: function(buf, x, y, w, h, color) {
    var c = this._pxColor(color);
    for (var yy = Math.max(0, y | 0); yy < Math.min(buf.h, (y | 0) + h); yy++) {
      for (var xx = Math.max(0, x | 0); xx < Math.min(buf.w, (x | 0) + w); xx++) {
        var i = (yy * buf.w + xx) * 4;
        buf.data[i] = c[0]; buf.data[i + 1] = c[1]; buf.data[i + 2] = c[2]; buf.data[i + 3] = c[3];
      }
    }
    return buf;
  },
  // Draw a Bresenham line into the buffer
  pxLine: function(buf, x0, y0, x1, y1, color) {
    var c = this._pxColor(color);
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    var sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    var err = dx + dy;
    while (true) {
      if (x0 >= 0 && y0 >= 0 && x0 < buf.w && y0 < buf.h) {
        var i = (y0 * buf.w + x0) * 4;
        buf.data[i] = c[0]; buf.data[i + 1] = c[1]; buf.data[i + 2] = c[2]; buf.data[i + 3] = c[3];
      }
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return buf;
  },
  // Draw a midpoint circle outline into the buffer
  pxCircle: function(buf, cx, cy, r, color) {
    var c = this._pxColor(color);
    var x = r, y = 0, err = 1 - r;
    var self = this;
    var plot = function(px, py) { self.pxSet(buf, px, py, c); };
    while (x >= y) {
      plot(cx + x, cy + y); plot(cx + y, cy + x); plot(cx - y, cy + x); plot(cx - x, cy + y);
      plot(cx - x, cy - y); plot(cx - y, cy - x); plot(cx + y, cy - x); plot(cx + x, cy - y);
      y++;
      if (err < 0) err += 2 * y + 1;
      else { x--; err += 2 * (y - x) + 1; }
    }
    return buf;
  },
  // Draw a filled circle into the buffer using horizontal spans
  pxDisc: function(buf, cx, cy, r, color) {
    for (var yy = -r; yy <= r; yy++) {
      var half = Math.floor(Math.sqrt(r * r - yy * yy));
      this.pxRect(buf, cx - half, cy + yy, half * 2 + 1, 1, color);
    }
    return buf;
  },
  // Fill the buffer with a linear gradient between two colors
  pxGradient: function(buf, color1, color2, vertical) {
    var c1 = this._pxColor(color1), c2 = this._pxColor(color2);
    var n = vertical ? buf.h : buf.w;
    for (var y = 0; y < buf.h; y++) {
      for (var x = 0; x < buf.w; x++) {
        var t = n > 1 ? (vertical ? y : x) / (n - 1) : 0;
        var i = (y * buf.w + x) * 4;
        for (var k = 0; k < 4; k++) buf.data[i + k] = Math.round(c1[k] + (c2[k] - c1[k]) * t);
      }
    }
    return buf;
  },
  // Fill the buffer with random noise pixels, grayscale by default
  pxNoise: function(buf, mono) {
    var d = buf.data;
    for (var i = 0; i < d.length; i += 4) {
      if (mono === false) {
        d[i] = Math.random() * 256; d[i + 1] = Math.random() * 256; d[i + 2] = Math.random() * 256;
      } else {
        var v = Math.random() * 256;
        d[i] = v; d[i + 1] = v; d[i + 2] = v;
      }
      d[i + 3] = 255;
    }
    return buf;
  },
  // Capture a canvas region into a new pixel buffer
  pxCapture: function(x, y, w, h) {
    if (!this._check('pxCapture')) return null;
    var r = this._regionClamp(x, y, w, h);
    if (!r) return null;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    return { w: r.w, h: r.h, x: r.x, y: r.y, data: new Uint8ClampedArray(id.data) };
  },
  // Blit a pixel buffer onto the canvas at x, y with optional integer upscale
  pxRender: function(buf, x, y, scale) {
    if (!this._check('pxRender')) return this;
    if (scale === undefined) scale = 1;
    var c = document.createElement('canvas');
    c.width = buf.w; c.height = buf.h;
    var cctx = c.getContext('2d');
    var id = cctx.createImageData(buf.w, buf.h);
    id.data.set(buf.data);
    cctx.putImageData(id, 0, 0);
    var prev = this._ctx.imageSmoothingEnabled;
    this._ctx.imageSmoothingEnabled = false;
    this._ctx.drawImage(c, Math.round(x), Math.round(y), buf.w * scale, buf.h * scale);
    this._ctx.imageSmoothingEnabled = prev;
    return this;
  },
  // Copy a region between two buffers (or within one buffer)
  pxBlit: function(src, dst, sx, sy, w, h, dx, dy) {
    sx |= 0; sy |= 0; dx |= 0; dy |= 0;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var xx = sx + x, yy = sy + y, tx = dx + x, ty = dy + y;
        if (xx < 0 || yy < 0 || xx >= src.w || yy >= src.h || tx < 0 || ty < 0 || tx >= dst.w || ty >= dst.h) continue;
        var si = (yy * src.w + xx) * 4, di = (ty * dst.w + tx) * 4;
        dst.data[di] = src.data[si]; dst.data[di + 1] = src.data[si + 1]; dst.data[di + 2] = src.data[si + 2]; dst.data[di + 3] = src.data[si + 3];
      }
    }
    return dst;
  },
  // PIXEL RASTER ALGORITHMS
  // Draw a pixel-perfect Bresenham line directly onto the canvas
  lineBresenham: function(x0, y0, x1, y1, color) {
    if (!this._check('lineBresenham')) return this;
    var buf = this.pxCapture(0, 0, this.width(), this.height());
    this.pxLine(buf, x0, y0, x1, y1, color);
    this.pxRender(buf, 0, 0);
    return this;
  },
  // Draw a line using the DDA incremental algorithm at pixel precision
  lineDDA: function(x0, y0, x1, y1, color) {
    if (!this._check('lineDDA')) return this;
    var buf = this.pxCapture(0, 0, this.width(), this.height());
    var dx = x1 - x0, dy = y1 - y0;
    var steps = Math.max(Math.abs(dx), Math.abs(dy)) || 1;
    var xi = dx / steps, yi = dy / steps;
    var x = x0, y = y0;
    for (var i = 0; i <= steps; i++) {
      this.pxSet(buf, Math.round(x), Math.round(y), color);
      x += xi; y += yi;
    }
    this.pxRender(buf, 0, 0);
    return this;
  },
  // Draw an antialiased line with the Xiaolin Wu algorithm
  lineWu: function(x0, y0, x1, y1, color) {
    if (!this._check('lineWu')) return this;
    var buf = this.pxCapture(0, 0, this.width(), this.height());
    var c = this._pxColor(color);
    var self = this;
    var ipart = function(v) { return Math.floor(v); };
    var fpart = function(v) { return v - Math.floor(v); };
    var rfpart = function(v) { return 1 - fpart(v); };
    var plot = function(x, y, a) {
      var old = self.pxGet(buf, x, y);
      var na = a * (c[3] / 255);
      var fa = na + (old[3] / 255) * (1 - na);
      if (fa <= 0) return;
      self.pxSet(buf, x, y, [
        Math.round((c[0] * na + old[0] * (old[3] / 255) * (1 - na)) / fa),
        Math.round((c[1] * na + old[1] * (old[3] / 255) * (1 - na)) / fa),
        Math.round((c[2] * na + old[2] * (old[3] / 255) * (1 - na)) / fa),
        Math.round(fa * 255)
      ]);
    };
    var steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
    if (steep) { var t0 = x0; x0 = y0; y0 = t0; var t1 = x1; x1 = y1; y1 = t1; }
    if (x0 > x1) { var t2 = x0; x0 = x1; x1 = t2; var t3 = y0; y0 = y1; y1 = t3; }
    var dx = x1 - x0, dy = y1 - y0;
    var grad = dx === 0 ? 1 : dy / dx;
    var xend = Math.round(x0), yend = y0 + grad * (xend - x0);
    var xgap = rfpart(x0 + 0.5);
    var xpxl1 = xend, ypxl1 = ipart(yend);
    if (steep) { plot(ypxl1, xpxl1, rfpart(yend) * xgap); plot(ypxl1 + 1, xpxl1, fpart(yend) * xgap); }
    else { plot(xpxl1, ypxl1, rfpart(yend) * xgap); plot(xpxl1, ypxl1 + 1, fpart(yend) * xgap); }
    var intery = yend + grad;
    xend = Math.round(x1); yend = y1 + grad * (xend - x1);
    xgap = fpart(x1 + 0.5);
    var xpxl2 = xend, ypxl2 = ipart(yend);
    for (var x = xpxl1 + 1; x < xpxl2; x++) {
      if (steep) { plot(ipart(intery), x, rfpart(intery)); plot(ipart(intery) + 1, x, fpart(intery)); }
      else { plot(x, ipart(intery), rfpart(intery)); plot(x, ipart(intery) + 1, fpart(intery)); }
      intery += grad;
    }
    if (steep) { plot(ypxl2, xpxl2, rfpart(yend) * xgap); plot(ypxl2 + 1, xpxl2, fpart(yend) * xgap); }
    else { plot(xpxl2, ypxl2, rfpart(yend) * xgap); plot(xpxl2, ypxl2 + 1, fpart(yend) * xgap); }
    this.pxRender(buf, 0, 0);
    return this;
  },
  // Draw a midpoint circle as crisp single pixels
  circleMid: function(cx, cy, r, color) {
    if (!this._check('circleMid')) return this;
    var buf = this.pxCapture(0, 0, this.width(), this.height());
    this.pxCircle(buf, cx, cy, r, color);
    this.pxRender(buf, 0, 0);
    return this;
  },
  // Draw a filled circle as crisp pixels using midpoint spans
  discMid: function(cx, cy, r, color) {
    if (!this._check('discMid')) return this;
    var buf = this.pxCapture(0, 0, this.width(), this.height());
    var cc = this._pxColor(color);
    for (var yy = -r; yy <= r; yy++) {
      var half = Math.floor(Math.sqrt(r * r - yy * yy));
      this.pxRect(buf, cx - half, cy + yy, half * 2 + 1, 1, cc);
    }
    this.pxRender(buf, 0, 0);
    return this;
  },
  // Draw a midpoint ellipse as crisp single pixels
  ellipseMid: function(cx, cy, rx, ry, color) {
    if (!this._check('ellipseMid')) return this;
    var buf = this.pxCapture(0, 0, this.width(), this.height());
    var self = this;
    var plot = function(px, py) { self.pxSet(buf, px, py, color); };
    var x = 0, y = ry;
    var rx2 = rx * rx, ry2 = ry * ry;
    var d1 = ry2 - rx2 * ry + 0.25 * rx2;
    var dx = 2 * ry2 * x, dy = 2 * rx2 * y;
    while (dx < dy) {
      plot(cx + x, cy + y); plot(cx - x, cy + y); plot(cx + x, cy - y); plot(cx - x, cy - y);
      if (d1 < 0) { x++; dx += 2 * ry2; d1 += dx + ry2; }
      else { x++; y--; dx += 2 * ry2; dy -= 2 * rx2; d1 += dx - dy + ry2; }
    }
    var d2 = ry2 * (x + 0.5) * (x + 0.5) + rx2 * (y - 1) * (y - 1) - rx2 * ry2;
    while (y >= 0) {
      plot(cx + x, cy + y); plot(cx - x, cy + y); plot(cx + x, cy - y); plot(cx - x, cy - y);
      if (d2 > 0) { y--; dy -= 2 * rx2; d2 += rx2 - dy; }
      else { y--; x++; dx += 2 * ry2; dy -= 2 * rx2; d2 += dx - dy + rx2; }
    }
    this.pxRender(buf, 0, 0);
    return this;
  },
  // Fill a polygon from [[x,y], ...] with the scanline fill algorithm at pixel precision
  fillPolyScan: function(pts, color) {
    if (!this._check('fillPolyScan')) return this;
    var buf = this.pxCapture(0, 0, this.width(), this.height());
    var ys = pts.map(function(p) { return p[1]; });
    var minY = Math.max(0, Math.floor(Math.min.apply(null, ys)));
    var maxY = Math.min(buf.h - 1, Math.ceil(Math.max.apply(null, ys)));
    for (var y = minY; y <= maxY; y++) {
      var nodes = [];
      var j = pts.length - 1;
      for (var i = 0; i < pts.length; i++) {
        var yi = pts[i][1], yj = pts[j][1];
        if ((yi < y && yj >= y) || (yj < y && yi >= y)) {
          nodes.push(Math.round(pts[i][0] + (y - yi) / (yj - yi) * (pts[j][0] - pts[i][0])));
        }
        j = i;
      }
      nodes.sort(function(a, b) { return a - b; });
      for (var k = 0; k + 1 < nodes.length; k += 2) {
        this.pxRect(buf, Math.max(0, nodes[k]), y, nodes[k + 1] - Math.max(0, nodes[k]) + 1, 1, color);
      }
    }
    this.pxRender(buf, 0, 0);
    return this;
  },
  // Scanline flood fill starting at x, y — replaces the clicked color with a new one
  floodFill: function(x, y, color, tol) {
    if (!this._check('floodFill')) return this;
    if (tol === undefined) tol = 0;
    var buf = this.pxCapture(0, 0, this.width(), this.height());
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) return this;
    var t = this.pxGet(buf, x, y);
    var c = this._pxColor(color);
    if (Math.abs(t[0] - c[0]) <= tol && Math.abs(t[1] - c[1]) <= tol && Math.abs(t[2] - c[2]) <= tol && Math.abs(t[3] - c[3]) <= tol) return this;
    var self = this;
    var match = function(px, py) {
      var p = self.pxGet(buf, px, py);
      return Math.abs(p[0] - t[0]) <= tol && Math.abs(p[1] - t[1]) <= tol && Math.abs(p[2] - t[2]) <= tol && Math.abs(p[3] - t[3]) <= tol;
    };
    var stack = [[x, y]];
    var guard = buf.w * buf.h + 8;
    while (stack.length && guard-- > 0) {
      var pt = stack.pop();
      var px = pt[0], py = pt[1];
      var lx = px;
      while (lx >= 0 && match(lx, py)) lx--;
      lx++;
      var spanUp = false, spanDown = false;
      while (lx < buf.w && match(lx, py)) {
        this.pxSet(buf, lx, py, c);
        if (py > 0) {
          if (!spanUp && match(lx, py - 1)) { stack.push([lx, py - 1]); spanUp = true; }
          else if (spanUp && !match(lx, py - 1)) spanUp = false;
        }
        if (py < buf.h - 1) {
          if (!spanDown && match(lx, py + 1)) { stack.push([lx, py + 1]); spanDown = true; }
          else if (spanDown && !match(lx, py + 1)) spanDown = false;
        }
        lx++;
      }
    }
    this.pxRender(buf, 0, 0);
    return this;
  },
  // Fill an area starting at x, y stopping at a given boundary color
  boundaryFill: function(x, y, color, boundary) {
    if (!this._check('boundaryFill')) return this;
    var buf = this.pxCapture(0, 0, this.width(), this.height());
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) return this;
    var c = this._pxColor(color), b = this._pxColor(boundary);
    var self = this;
    var same = function(p, q) { return p[0] === q[0] && p[1] === q[1] && p[2] === q[2] && p[3] === q[3]; };
    var stack = [[x, y]];
    var guard = buf.w * buf.h + 8;
    while (stack.length && guard-- > 0) {
      var pt = stack.pop();
      var px = pt[0], py = pt[1];
      if (px < 0 || py < 0 || px >= buf.w || py >= buf.h) continue;
      var cur = self.pxGet(buf, px, py);
      if (same(cur, b) || same(cur, c)) continue;
      self.pxSet(buf, px, py, c);
      stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
    this.pxRender(buf, 0, 0);
    return this;
  },
  // SPRITES AND PIXEL ART
  // Build a sprite from an array of strings and a palette map {char: cssColor}
  sprite: function(rows, palette) {
    var h = rows.length, w = 0;
    rows.forEach(function(r) { if (r.length > w) w = r.length; });
    var spr = { w: w, h: h, data: new Uint8ClampedArray(w * h * 4) };
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var ch = rows[y].charAt(x);
        if (!ch || ch === '.' || ch === ' ') continue;
        var col = palette[ch];
        if (!col) continue;
        var c = this._pxColor(col);
        var i = (y * w + x) * 4;
        spr.data[i] = c[0]; spr.data[i + 1] = c[1]; spr.data[i + 2] = c[2]; spr.data[i + 3] = c[3];
      }
    }
    return spr;
  },
  // Return sprite dimensions as {w, h}
  spriteSize: function(spr) {
    return { w: spr.w, h: spr.h };
  },
  // Draw a sprite onto the canvas with integer scaling
  spriteDraw: function(spr, x, y, scale) {
    if (!this._check('spriteDraw')) return this;
    if (scale === undefined) scale = 1;
    var d = spr.data, ctx = this._ctx;
    var last = '';
    for (var r = 0; r < spr.h; r++) {
      for (var c = 0; c < spr.w; c++) {
        var i = (r * spr.w + c) * 4;
        if (d[i + 3] === 0) continue;
        var key = d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ',' + d[i + 3];
        if (key !== last) { ctx.fillStyle = 'rgba(' + d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ',' + (d[i + 3] / 255) + ')'; last = key; }
        ctx.fillRect(x + c * scale, y + r * scale, scale, scale);
      }
    }
    return this;
  },
  // Draw a sprite with options: scale, flipH, flipV, angle in radians, alpha and solid tint
  spriteDrawFx: function(spr, x, y, o) {
    if (!this._check('spriteDrawFx')) return this;
    o = o || {};
    var scale = o.scale || 1;
    var tint = o.tint ? this._pxColor(o.tint) : null;
    this.save();
    this._ctx.translate(x, y);
    if (o.angle) this._ctx.rotate(o.angle);
    if (o.alpha !== undefined) this._ctx.globalAlpha = o.alpha;
    var w2 = spr.w * scale / 2, h2 = spr.h * scale / 2;
    var d = spr.data, ctx = this._ctx;
    var last = '';
    for (var r = 0; r < spr.h; r++) {
      for (var c = 0; c < spr.w; c++) {
        var i = (r * spr.w + c) * 4;
        if (d[i + 3] === 0) continue;
        var rr = o.flipV ? spr.h - 1 - r : r;
        var cc = o.flipH ? spr.w - 1 - c : c;
        var col = tint || [d[i], d[i + 1], d[i + 2], d[i + 3]];
        var key = col[0] + ',' + col[1] + ',' + col[2] + ',' + (tint ? d[i + 3] : col[3]);
        if (key !== last) { ctx.fillStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + ((tint ? d[i + 3] : col[3]) / 255) + ')'; last = key; }
        ctx.fillRect(cc * scale - w2, rr * scale - h2, scale, scale);
      }
    }
    this.restore();
    return this;
  },
  // Draw the sprite silhouette in a single solid color
  spriteDrawColor: function(spr, x, y, scale, color) {
    return this.spriteDrawFx(spr, x + spr.w * (scale || 1) / 2, y + spr.h * (scale || 1) / 2, { scale: scale || 1, tint: color });
  },
  // Return a horizontally mirrored copy of a sprite
  spriteFlipH: function(spr) {
    var out = { w: spr.w, h: spr.h, data: new Uint8ClampedArray(spr.data.length) };
    for (var r = 0; r < spr.h; r++) {
      for (var c = 0; c < spr.w; c++) {
        var si = (r * spr.w + c) * 4, di = (r * spr.w + (spr.w - 1 - c)) * 4;
        for (var k = 0; k < 4; k++) out.data[di + k] = spr.data[si + k];
      }
    }
    return out;
  },
  // Return a vertically mirrored copy of a sprite
  spriteFlipV: function(spr) {
    var out = { w: spr.w, h: spr.h, data: new Uint8ClampedArray(spr.data.length) };
    for (var r = 0; r < spr.h; r++) {
      for (var c = 0; c < spr.w; c++) {
        var si = (r * spr.w + c) * 4, di = ((spr.h - 1 - r) * spr.w + c) * 4;
        for (var k = 0; k < 4; k++) out.data[di + k] = spr.data[si + k];
      }
    }
    return out;
  },
  // Rotate a sprite clockwise in 90 degree steps — returns a new sprite
  spriteRotate: function(spr, times) {
    times = ((times % 4) + 4) % 4;
    var out = spr;
    for (var t = 0; t < times; t++) {
      var n = { w: out.h, h: out.w, data: new Uint8ClampedArray(out.data.length) };
      for (var r = 0; r < out.h; r++) {
        for (var c = 0; c < out.w; c++) {
          var si = (r * out.w + c) * 4;
          var di = (c * n.w + (n.w - 1 - r)) * 4;
          for (var k = 0; k < 4; k++) n.data[di + k] = out.data[si + k];
        }
      }
      out = n;
    }
    return out;
  },
  // Upscale a sprite with nearest neighbor — returns a new sprite
  spriteScale: function(spr, n) {
    n = Math.max(1, n | 0);
    var out = { w: spr.w * n, h: spr.h * n, data: new Uint8ClampedArray(spr.w * n * spr.h * n * 4) };
    for (var r = 0; r < out.h; r++) {
      for (var c = 0; c < out.w; c++) {
        var si = (((r / n) | 0) * spr.w + ((c / n) | 0)) * 4;
        var di = (r * out.w + c) * 4;
        for (var k = 0; k < 4; k++) out.data[di + k] = spr.data[si + k];
      }
    }
    return out;
  },
  // Add a one pixel outline around every transparent neighbor of opaque pixels
  spriteOutline: function(spr, color) {
    var c = this._pxColor(color);
    var out = { w: spr.w, h: spr.h, data: new Uint8ClampedArray(spr.data) };
    var alpha = function(x, y) {
      if (x < 0 || y < 0 || x >= spr.w || y >= spr.h) return 0;
      return spr.data[(y * spr.w + x) * 4 + 3];
    };
    for (var r = 0; r < spr.h; r++) {
      for (var cc = 0; cc < spr.w; cc++) {
        var i = (r * spr.w + cc) * 4;
        if (spr.data[i + 3] !== 0) continue;
        if (alpha(cc + 1, r) || alpha(cc - 1, r) || alpha(cc, r + 1) || alpha(cc, r - 1) ||
          alpha(cc + 1, r + 1) || alpha(cc - 1, r - 1) || alpha(cc + 1, r - 1) || alpha(cc - 1, r + 1)) {
          out.data[i] = c[0]; out.data[i + 1] = c[1]; out.data[i + 2] = c[2]; out.data[i + 3] = c[3];
        }
      }
    }
    return out;
  },
  // Swap exact sprite colors — map {oldColor: newColor} with css strings
  spriteRecolor: function(spr, map) {
    var conv = {};
    for (var k in map) conv[this._pxColor(k).slice(0, 3).join(',')] = this._pxColor(map[k]);
    var out = { w: spr.w, h: spr.h, data: new Uint8ClampedArray(spr.data) };
    for (var i = 0; i < out.data.length; i += 4) {
      if (out.data[i + 3] === 0) continue;
      var rep = conv[out.data[i] + ',' + out.data[i + 1] + ',' + out.data[i + 2]];
      if (rep) { out.data[i] = rep[0]; out.data[i + 1] = rep[1]; out.data[i + 2] = rep[2]; }
    }
    return out;
  },
  // Apply a two tone bevel — bright edges on top-left, dark on bottom-right
  spriteBevel: function(spr, hiColor, loColor) {
    var hi = this._pxColor(hiColor || '#ffffff'), lo = this._pxColor(loColor || '#000000');
    var out = { w: spr.w, h: spr.h, data: new Uint8ClampedArray(spr.data) };
    var alpha = function(x, y) {
      if (x < 0 || y < 0 || x >= spr.w || y >= spr.h) return 0;
      return spr.data[(y * spr.w + x) * 4 + 3];
    };
    for (var r = 0; r < spr.h; r++) {
      for (var c = 0; c < spr.w; c++) {
        var i = (r * spr.w + c) * 4;
        if (spr.data[i + 3] === 0) continue;
        if (alpha(c, r - 1) === 0 || alpha(c - 1, r) === 0) { out.data[i] = hi[0]; out.data[i + 1] = hi[1]; out.data[i + 2] = hi[2]; }
        else if (alpha(c, r + 1) === 0 || alpha(c + 1, r) === 0) { out.data[i] = lo[0]; out.data[i + 1] = lo[1]; out.data[i + 2] = lo[2]; }
      }
    }
    return out;
  },
  // Capture a canvas region into a sprite object
  spriteFromCanvas: function(x, y, w, h) {
    var buf = this.pxCapture(x, y, w, h);
    if (!buf) return null;
    return { w: buf.w, h: buf.h, data: buf.data };
  },
  // Slice a sprite sheet into an array of frames of size fw x fh
  spriteFrames: function(spr, fw, fh) {
    var frames = [];
    for (var ry = 0; ry + fh <= spr.h; ry += fh) {
      for (var rx = 0; rx + fw <= spr.w; rx += fw) {
        var f = { w: fw, h: fh, data: new Uint8ClampedArray(fw * fh * 4) };
        this.pxBlit(spr, f, rx, ry, fw, fh, 0, 0);
        frames.push(f);
      }
    }
    return frames;
  },
  // Draw one frame from a frames array created by spriteFrames
  spriteDrawFrame: function(frames, i, x, y, scale) {
    if (!frames.length) return this;
    return this.spriteDraw(frames[((i % frames.length) + frames.length) % frames.length], x, y, scale);
  },
  // Extract a binary mask (1 = opaque pixel) from a sprite
  spriteMask: function(spr) {
    var m = new Uint8Array(spr.w * spr.h);
    for (var i = 0, p = 0; i < spr.data.length; i += 4, p++) m[p] = spr.data[i + 3] > 0 ? 1 : 0;
    return m;
  },
  // Pixel-perfect collision test between two sprites placed at ax, ay and bx, by
  spriteHit: function(a, ax, ay, b, bx, by) {
    var ma = this.spriteMask(a), mb = this.spriteMask(b);
    var x0 = Math.max(ax, bx), y0 = Math.max(ay, by);
    var x1 = Math.min(ax + a.w, bx + b.w), y1 = Math.min(ay + a.h, by + b.h);
    for (var y = y0; y < y1; y++) {
      for (var x = x0; x < x1; x++) {
        if (ma[(y - ay) * a.w + (x - ax)] && mb[(y - by) * b.w + (x - bx)]) return true;
      }
    }
    return false;
  },
  // PIXEL FILTERS AND EFFECTS
  // Apply a warm sepia tone to a region — intensity 0 to 1
  sepia: function(x, y, w, h, intensity) {
    if (!this._check('sepia')) return this;
    if (intensity === undefined) intensity = 1;
    this._eachPx(x, y, w, h, function(d, i) {
      var r = d[i], g = d[i + 1], b = d[i + 2];
      var sr = r * 0.393 + g * 0.769 + b * 0.189;
      var sg = r * 0.349 + g * 0.686 + b * 0.168;
      var sb = r * 0.272 + g * 0.534 + b * 0.131;
      d[i] = r + (sr - r) * intensity;
      d[i + 1] = g + (sg - g) * intensity;
      d[i + 2] = b + (sb - b) * intensity;
    });
    return this;
  },
  // Convert a region to pure black and white at luminance threshold t (0-255)
  threshold: function(x, y, w, h, t) {
    if (!this._check('threshold')) return this;
    if (t === undefined) t = 128;
    this._eachPx(x, y, w, h, function(d, i) {
      var v = (d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722) >= t ? 255 : 0;
      d[i] = v; d[i + 1] = v; d[i + 2] = v;
    });
    return this;
  },
  // Reduce a region to N color levels per channel
  posterize: function(x, y, w, h, levels) {
    if (!this._check('posterize')) return this;
    levels = Math.max(2, levels || 4);
    var step = 255 / (levels - 1);
    this._eachPx(x, y, w, h, function(d, i) {
      d[i] = Math.round(Math.round(d[i] / step) * step);
      d[i + 1] = Math.round(Math.round(d[i + 1] / step) * step);
      d[i + 2] = Math.round(Math.round(d[i + 2] / step) * step);
    });
    return this;
  },
  // Adjust brightness of a region — amt from -1 (black) to 1 (white)
  brightness: function(x, y, w, h, amt) {
    if (!this._check('brightness')) return this;
    var off = (amt || 0) * 255;
    this._eachPx(x, y, w, h, function(d, i) {
      d[i] += off; d[i + 1] += off; d[i + 2] += off;
    });
    return this;
  },
  // Adjust contrast of a region — amt from -1 to 1
  contrast: function(x, y, w, h, amt) {
    if (!this._check('contrast')) return this;
    amt = Math.max(-0.99, amt || 0) * 255;
    var f = (259 * (amt + 255)) / (255 * (259 - amt));
    this._eachPx(x, y, w, h, function(d, i) {
      d[i] = f * (d[i] - 128) + 128;
      d[i + 1] = f * (d[i + 1] - 128) + 128;
      d[i + 2] = f * (d[i + 2] - 128) + 128;
    });
    return this;
  },
  // Adjust color saturation of a region — amt from -1 (grayscale) to 1 (double)
  saturate: function(x, y, w, h, amt) {
    if (!this._check('saturate')) return this;
    var k = 1 + (amt || 0);
    this._eachPx(x, y, w, h, function(d, i) {
      var g = d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722;
      d[i] = g + (d[i] - g) * k;
      d[i + 1] = g + (d[i + 1] - g) * k;
      d[i + 2] = g + (d[i + 2] - g) * k;
    });
    return this;
  },
  // Rotate the hue of every pixel in a region by deg degrees
  hueShift: function(x, y, w, h, deg) {
    if (!this._check('hueShift')) return this;
    var self = this;
    this._eachPx(x, y, w, h, function(d, i) {
      var hsl = self._rgb2hsl(d[i], d[i + 1], d[i + 2]);
      var rgb = self._hsl2rgb(hsl[0] + (deg || 0), hsl[1], hsl[2]);
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2];
    });
    return this;
  },
  // Apply gamma correction to a region — g > 1 brightens midtones
  gamma: function(x, y, w, h, g) {
    if (!this._check('gamma')) return this;
    g = g || 1;
    var lut = new Uint8ClampedArray(256);
    for (var v = 0; v < 256; v++) lut[v] = Math.round(255 * Math.pow(v / 255, 1 / g));
    this._eachPx(x, y, w, h, function(d, i) {
      d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]];
    });
    return this;
  },
  // Multiply the alpha channel of a region — a of 0.5 halves opacity
  applyAlpha: function(x, y, w, h, a) {
    if (!this._check('applyAlpha')) return this;
    if (a === undefined) a = 1;
    this._eachPx(x, y, w, h, function(d, i) { d[i + 3] *= a; });
    return this;
  },
  // Permute color channels of a region, order like 'gbr' or 'bgr'
  swapChannels: function(x, y, w, h, order) {
    if (!this._check('swapChannels')) return this;
    order = order || 'gbr';
    var map = { r: 0, g: 1, b: 2 };
    var o = [map[order.charAt(0)] || 0, map[order.charAt(1)] || 0, map[order.charAt(2)] || 0];
    this._eachPx(x, y, w, h, function(d, i) {
      var r = d[i], g = d[i + 1], b = d[i + 2], ch = [r, g, b];
      d[i] = ch[o[0]]; d[i + 1] = ch[o[1]]; d[i + 2] = ch[o[2]];
    });
    return this;
  },
  // Keep only one channel of a region ('r', 'g' or 'b'), zeroing the others
  keepChannel: function(x, y, w, h, chn) {
    if (!this._check('keepChannel')) return this;
    this._eachPx(x, y, w, h, function(d, i) {
      if (chn !== 'r') d[i] = 0;
      if (chn !== 'g') d[i + 1] = 0;
      if (chn !== 'b') d[i + 2] = 0;
    });
    return this;
  },
  // Zero out one channel of a region ('r', 'g' or 'b')
  dropChannel: function(x, y, w, h, chn) {
    if (!this._check('dropChannel')) return this;
    var map = { r: 0, g: 1, b: 2 };
    var k = map[chn] === undefined ? 0 : map[chn];
    this._eachPx(x, y, w, h, function(d, i) { d[i + k] = 0; });
    return this;
  },
  // Blend a region toward a single color — amt 0 to 1
  tint: function(x, y, w, h, color, amt) {
    if (!this._check('tint')) return this;
    if (amt === undefined) amt = 0.5;
    var c = this._pxColor(color);
    this._eachPx(x, y, w, h, function(d, i) {
      d[i] += (c[0] - d[i]) * amt;
      d[i + 1] += (c[1] - d[i + 1]) * amt;
      d[i + 2] += (c[2] - d[i + 2]) * amt;
    });
    return this;
  },
  // Map region luminance onto a gradient between a dark and a light color
  duotone: function(x, y, w, h, dark, light) {
    if (!this._check('duotone')) return this;
    var c1 = this._pxColor(dark || '#000033'), c2 = this._pxColor(light || '#ffffcc');
    this._eachPx(x, y, w, h, function(d, i) {
      var l = (d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722) / 255;
      d[i] = c1[0] + (c2[0] - c1[0]) * l;
      d[i + 1] = c1[1] + (c2[1] - c1[1]) * l;
      d[i + 2] = c1[2] + (c2[2] - c1[2]) * l;
    });
    return this;
  },
  // Run a custom NxN convolution kernel (odd side) over a region
  convolve: function(x, y, w, h, kernel, divisor, offset) {
    if (!this._check('convolve')) return this;
    var r = this._regionClamp(x, y, w, h);
    if (!r) return this;
    var side = Math.round(Math.sqrt(kernel.length));
    if (side < 1 || side % 2 === 0 || side * side !== kernel.length) {
      console.error('[DRAW Error]: DRAW.convolve() — kernel must be a flat odd square array.');
      return this;
    }
    if (divisor === undefined) divisor = kernel.reduce(function(a, b) { return a + b; }, 0) || 1;
    offset = offset || 0;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var src = new Uint8ClampedArray(id.data), d = id.data;
    var half = (side - 1) / 2;
    for (var py = 0; py < r.h; py++) {
      for (var px = 0; px < r.w; px++) {
        var acc = [0, 0, 0];
        for (var ky = 0; ky < side; ky++) {
          for (var kx = 0; kx < side; kx++) {
            var sx = Math.max(0, Math.min(r.w - 1, px + kx - half));
            var sy = Math.max(0, Math.min(r.h - 1, py + ky - half));
            var si = (sy * r.w + sx) * 4, wt = kernel[ky * side + kx];
            acc[0] += src[si] * wt; acc[1] += src[si + 1] * wt; acc[2] += src[si + 2] * wt;
          }
        }
        var di = (py * r.w + px) * 4;
        d[di] = acc[0] / divisor + offset;
        d[di + 1] = acc[1] / divisor + offset;
        d[di + 2] = acc[2] / divisor + offset;
      }
    }
    this._ctx.putImageData(id, r.x, r.y);
    return this;
  },
  // Separable box blur of a region with radius r
  boxBlur: function(x, y, w, h, r) {
    if (!this._check('boxBlur')) return this;
    var rg = this._regionClamp(x, y, w, h);
    if (!rg) return this;
    r = Math.max(1, r | 0 || 1);
    var id = this._ctx.getImageData(rg.x, rg.y, rg.w, rg.h);
    var d = id.data, W = rg.w, H = rg.h;
    var tmp = new Uint8ClampedArray(d.length), out = new Uint8ClampedArray(d.length);
    var pass = function(srcArr, dstArr, horiz) {
      for (var yy = 0; yy < H; yy++) {
        for (var xx = 0; xx < W; xx++) {
          var acc = [0, 0, 0, 0], n = 0;
          for (var k = -r; k <= r; k++) {
            var sx = horiz ? Math.max(0, Math.min(W - 1, xx + k)) : xx;
            var sy = horiz ? yy : Math.max(0, Math.min(H - 1, yy + k));
            var si = (sy * W + sx) * 4;
            acc[0] += srcArr[si]; acc[1] += srcArr[si + 1]; acc[2] += srcArr[si + 2]; acc[3] += srcArr[si + 3];
            n++;
          }
          var di = (yy * W + xx) * 4;
          dstArr[di] = acc[0] / n; dstArr[di + 1] = acc[1] / n; dstArr[di + 2] = acc[2] / n; dstArr[di + 3] = acc[3] / n;
        }
      }
    };
    pass(d, tmp, true);
    pass(tmp, out, false);
    id.data.set(out);
    this._ctx.putImageData(id, rg.x, rg.y);
    return this;
  },
  // Gaussian-like blur via three successive box blur passes
  gaussBlur: function(x, y, w, h, r) {
    if (!this._check('gaussBlur')) return this;
    r = Math.max(1, Math.round((r || 2) / 1.6));
    this.boxBlur(x, y, w, h, r);
    this.boxBlur(x, y, w, h, r);
    this.boxBlur(x, y, w, h, r);
    return this;
  },
  // Sharpen a region with an unsharp convolution — amt strength 0 to 2
  sharpen: function(x, y, w, h, amt) {
    if (!this._check('sharpen')) return this;
    if (amt === undefined) amt = 1;
    return this.convolve(x, y, w, h, [0, -amt, 0, -amt, 1 + 4 * amt, -amt, 0, -amt, 0], 1, 0);
  },
  // Emboss relief effect on a region — strength 0.5 to 4
  emboss: function(x, y, w, h, strength) {
    if (!this._check('emboss')) return this;
    var s = strength || 1;
    return this.convolve(x, y, w, h, [-2 * s, -s, 0, -s, 1, s, 0, s, 2 * s], 1, 128);
  },
  // Sobel edge detection — outputs white edges on black above threshold t
  edgeDetect: function(x, y, w, h, t) {
    if (!this._check('edgeDetect')) return this;
    var r = this._regionClamp(x, y, w, h);
    if (!r) return this;
    if (t === undefined) t = 80;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var src = new Uint8ClampedArray(id.data), d = id.data, W = r.w, H = r.h;
    var lum = function(px, py) {
      px = Math.max(0, Math.min(W - 1, px)); py = Math.max(0, Math.min(H - 1, py));
      var i = (py * W + px) * 4;
      return src[i] * 0.2126 + src[i + 1] * 0.7152 + src[i + 2] * 0.0722;
    };
    for (var py = 0; py < H; py++) {
      for (var px = 0; px < W; px++) {
        var gx = -lum(px - 1, py - 1) - 2 * lum(px - 1, py) - lum(px - 1, py + 1) + lum(px + 1, py - 1) + 2 * lum(px + 1, py) + lum(px + 1, py + 1);
        var gy = -lum(px - 1, py - 1) - 2 * lum(px, py - 1) - lum(px + 1, py - 1) + lum(px - 1, py + 1) + 2 * lum(px, py + 1) + lum(px + 1, py + 1);
        var v = Math.sqrt(gx * gx + gy * gy) >= t ? 255 : 0;
        var i = (py * W + px) * 4;
        d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
      }
    }
    this._ctx.putImageData(id, r.x, r.y);
    return this;
  },
  // Median filter denoise — radius r window, r of 1 is a 3x3 window
  medianFilter: function(x, y, w, h, r) {
    if (!this._check('medianFilter')) return this;
    var rg = this._regionClamp(x, y, w, h);
    if (!rg) return this;
    r = Math.max(1, r | 0 || 1);
    var id = this._ctx.getImageData(rg.x, rg.y, rg.w, rg.h);
    var src = new Uint8ClampedArray(id.data), d = id.data, W = rg.w, H = rg.h;
    var mid = ((2 * r + 1) * (2 * r + 1) - 1) / 2;
    for (var py = 0; py < H; py++) {
      for (var px = 0; px < W; px++) {
        for (var k = 0; k < 3; k++) {
          var vals = [];
          for (var oy = -r; oy <= r; oy++) {
            for (var ox = -r; ox <= r; ox++) {
              var sx = Math.max(0, Math.min(W - 1, px + ox));
              var sy = Math.max(0, Math.min(H - 1, py + oy));
              vals.push(src[(sy * W + sx) * 4 + k]);
            }
          }
          vals.sort(function(a, b) { return a - b; });
          d[(py * W + px) * 4 + k] = vals[Math.floor(mid)];
        }
      }
    }
    this._ctx.putImageData(id, rg.x, rg.y);
    return this;
  },
  // Morphological dilate — bright regions grow by radius r
  dilate: function(x, y, w, h, r) {
    if (!this._check('dilate')) return this;
    var rg = this._regionClamp(x, y, w, h);
    if (!rg) return this;
    r = Math.max(1, r | 0 || 1);
    var id = this._ctx.getImageData(rg.x, rg.y, rg.w, rg.h);
    var src = new Uint8ClampedArray(id.data), d = id.data, W = rg.w, H = rg.h;
    for (var py = 0; py < H; py++) {
      for (var px = 0; px < W; px++) {
        var mx = [0, 0, 0, 0];
        for (var oy = -r; oy <= r; oy++) {
          for (var ox = -r; ox <= r; ox++) {
            var sx = Math.max(0, Math.min(W - 1, px + ox));
            var sy = Math.max(0, Math.min(H - 1, py + oy));
            var si = (sy * W + sx) * 4;
            if (src[si] > mx[0]) mx[0] = src[si];
            if (src[si + 1] > mx[1]) mx[1] = src[si + 1];
            if (src[si + 2] > mx[2]) mx[2] = src[si + 2];
            if (src[si + 3] > mx[3]) mx[3] = src[si + 3];
          }
        }
        var di = (py * W + px) * 4;
        d[di] = mx[0]; d[di + 1] = mx[1]; d[di + 2] = mx[2]; d[di + 3] = mx[3];
      }
    }
    this._ctx.putImageData(id, rg.x, rg.y);
    return this;
  },
  // Morphological erode — bright regions shrink by radius r
  erode: function(x, y, w, h, r) {
    if (!this._check('erode')) return this;
    var rg = this._regionClamp(x, y, w, h);
    if (!rg) return this;
    r = Math.max(1, r | 0 || 1);
    var id = this._ctx.getImageData(rg.x, rg.y, rg.w, rg.h);
    var src = new Uint8ClampedArray(id.data), d = id.data, W = rg.w, H = rg.h;
    for (var py = 0; py < H; py++) {
      for (var px = 0; px < W; px++) {
        var mn = [255, 255, 255, 255];
        for (var oy = -r; oy <= r; oy++) {
          for (var ox = -r; ox <= r; ox++) {
            var sx = Math.max(0, Math.min(W - 1, px + ox));
            var sy = Math.max(0, Math.min(H - 1, py + oy));
            var si = (sy * W + sx) * 4;
            if (src[si] < mn[0]) mn[0] = src[si];
            if (src[si + 1] < mn[1]) mn[1] = src[si + 1];
            if (src[si + 2] < mn[2]) mn[2] = src[si + 2];
            if (src[si + 3] < mn[3]) mn[3] = src[si + 3];
          }
        }
        var di = (py * W + px) * 4;
        d[di] = mn[0]; d[di + 1] = mn[1]; d[di + 2] = mn[2]; d[di + 3] = mn[3];
      }
    }
    this._ctx.putImageData(id, rg.x, rg.y);
    return this;
  },
  // Directional motion blur along a vector (dx, dy) with a number of samples
  motionBlur: function(x, y, w, h, dx, dy, steps) {
    if (!this._check('motionBlur')) return this;
    var r = this._regionClamp(x, y, w, h);
    if (!r) return this;
    if (steps === undefined) steps = 9;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var src = new Uint8ClampedArray(id.data), d = id.data, W = r.w, H = r.h;
    var self = this, out = [0, 0, 0, 0];
    for (var py = 0; py < H; py++) {
      for (var px = 0; px < W; px++) {
        var acc = [0, 0, 0, 0];
        for (var s2 = 0; s2 < steps; s2++) {
          var t = steps > 1 ? s2 / (steps - 1) - 0.5 : 0;
          self._sample(src, W, H, px + dx * t, py + dy * t, out, false);
          acc[0] += out[0]; acc[1] += out[1]; acc[2] += out[2]; acc[3] += out[3];
        }
        var i = (py * W + px) * 4;
        d[i] = acc[0] / steps; d[i + 1] = acc[1] / steps; d[i + 2] = acc[2] / steps; d[i + 3] = acc[3] / steps;
      }
    }
    this._ctx.putImageData(id, r.x, r.y);
    return this;
  },
  // Zoom blur radiating from the region center — strength in pixels
  radialBlur: function(x, y, w, h, strength, steps) {
    if (!this._check('radialBlur')) return this;
    var r = this._regionClamp(x, y, w, h);
    if (!r) return this;
    if (strength === undefined) strength = 8;
    if (steps === undefined) steps = 10;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var src = new Uint8ClampedArray(id.data), d = id.data, W = r.w, H = r.h;
    var cx = W / 2, cy = H / 2, self = this, out = [0, 0, 0, 0];
    for (var py = 0; py < H; py++) {
      for (var px = 0; px < W; px++) {
        var acc = [0, 0, 0, 0];
        for (var s2 = 0; s2 < steps; s2++) {
          var t = (s2 / steps) * strength;
          var f = 1 + t / Math.max(1, Math.max(cx, cy));
          self._sample(src, W, H, cx + (px - cx) / f, cy + (py - cy) / f, out, false);
          acc[0] += out[0]; acc[1] += out[1]; acc[2] += out[2]; acc[3] += out[3];
        }
        var i = (py * W + px) * 4;
        d[i] = acc[0] / steps; d[i + 1] = acc[1] / steps; d[i + 2] = acc[2] / steps; d[i + 3] = acc[3] / steps;
      }
    }
    this._ctx.putImageData(id, r.x, r.y);
    return this;
  },
  // Add random noise on top of region pixels — amt 0 to 1, mono locks channels
  noiseAdd: function(x, y, w, h, amt, mono) {
    if (!this._check('noiseAdd')) return this;
    if (amt === undefined) amt = 0.2;
    var k = amt * 255;
    var self = this;
    this._eachPx(x, y, w, h, function(d, i) {
      if (mono === false) {
        d[i] += (Math.random() - 0.5) * k;
        d[i + 1] += (Math.random() - 0.5) * k;
        d[i + 2] += (Math.random() - 0.5) * k;
      } else {
        var n = (Math.random() - 0.5) * k;
        d[i] += n; d[i + 1] += n; d[i + 2] += n;
      }
    });
    return this;
  },
  // Randomly drop a ratio of region pixels to transparency
  dissolve: function(x, y, w, h, ratio) {
    if (!this._check('dissolve')) return this;
    if (ratio === undefined) ratio = 0.4;
    this._eachPx(x, y, w, h, function(d, i) {
      if (Math.random() < ratio) d[i + 3] = 0;
    });
    return this;
  },
  // Digital glitch — shifts horizontal pixel strips and offsets channels
  glitch: function(x, y, w, h, amt) {
    if (!this._check('glitch')) return this;
    var r = this._regionClamp(x, y, w, h);
    if (!r) return this;
    if (amt === undefined) amt = 0.2;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var src = new Uint8ClampedArray(id.data), d = id.data, W = r.w, H = r.h;
    var rgbShift = Math.round(amt * 10);
    for (var py = 0; py < H; py++) {
      var shift = 0;
      if (Math.random() < amt) shift = Math.round((Math.random() - 0.5) * W * 0.3 * amt * 4);
      for (var px = 0; px < W; px++) {
        var sx = ((px + shift) % W + W) % W;
        var si = (py * W + sx) * 4, di = (py * W + px) * 4;
        var rx = Math.max(0, Math.min(W - 1, sx + rgbShift));
        d[di] = src[(py * W + rx) * 4];
        d[di + 1] = src[si + 1];
        d[di + 2] = src[si + 2];
        d[di + 3] = src[si + 3];
      }
    }
    this._ctx.putImageData(id, r.x, r.y);
    return this;
  },
  // Flip a region horizontally in place
  flipH: function(x, y, w, h) {
    if (!this._check('flipH')) return this;
    var r = this._regionClamp(x, y, w, h);
    if (!r) return this;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var d = id.data, W = r.w, H = r.h;
    for (var py = 0; py < H; py++) {
      for (var px = 0; px < (W / 2) | 0; px++) {
        var a = (py * W + px) * 4, b = (py * W + (W - 1 - px)) * 4;
        for (var k = 0; k < 4; k++) { var t = d[a + k]; d[a + k] = d[b + k]; d[b + k] = t; }
      }
    }
    this._ctx.putImageData(id, r.x, r.y);
    return this;
  },
  // Flip a region vertically in place
  flipV: function(x, y, w, h) {
    if (!this._check('flipV')) return this;
    var r = this._regionClamp(x, y, w, h);
    if (!r) return this;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var d = id.data, W = r.w, H = r.h;
    for (var py = 0; py < (H / 2) | 0; py++) {
      for (var px = 0; px < W; px++) {
        var a = (py * W + px) * 4, b = ((H - 1 - py) * W + px) * 4;
        for (var k = 0; k < 4; k++) { var t = d[a + k]; d[a + k] = d[b + k]; d[b + k] = t; }
      }
    }
    this._ctx.putImageData(id, r.x, r.y);
    return this;
  },
  // Rotate a square region 90 degrees — dir 1 clockwise, -1 counterclockwise
  rotate90: function(x, y, size, dir) {
    if (!this._check('rotate90')) return this;
    var r = this._regionClamp(x, y, size, size);
    if (!r) return this;
    size = r.w;
    if (dir === undefined) dir = 1;
    var id = this._ctx.getImageData(r.x, r.y, size, size);
    var src = new Uint8ClampedArray(id.data), d = id.data;
    for (var py = 0; py < size; py++) {
      for (var px = 0; px < size; px++) {
        var sx = dir === 1 ? py : size - 1 - py;
        var sy = dir === 1 ? size - 1 - px : px;
        var si = (sy * size + sx) * 4, di = (py * size + px) * 4;
        for (var k = 0; k < 4; k++) d[di + k] = src[si + k];
      }
    }
    this._ctx.putImageData(id, r.x, r.y);
    return this;
  },
  // Pixel sorting effect — sort each row of a region by lum, r, g or b key
  pixelSort: function(x, y, w, h, mode) {
    if (!this._check('pixelSort')) return this;
    var r = this._regionClamp(x, y, w, h);
    if (!r) return this;
    mode = mode || 'lum';
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var d = id.data, W = r.w, H = r.h;
    for (var py = 0; py < H; py++) {
      var row = [];
      for (var px = 0; px < W; px++) {
        var i = (py * W + px) * 4;
        row.push([d[i], d[i + 1], d[i + 2], d[i + 3]]);
      }
      var key = function(p) {
        if (mode === 'r') return p[0];
        if (mode === 'g') return p[1];
        if (mode === 'b') return p[2];
        return p[0] * 0.2126 + p[1] * 0.7152 + p[2] * 0.0722;
      };
      row.sort(function(a, b) { return key(a) - key(b); });
      for (var cx = 0; cx < W; cx++) {
        var di = (py * W + cx) * 4;
        d[di] = row[cx][0]; d[di + 1] = row[cx][1]; d[di + 2] = row[cx][2]; d[di + 3] = row[cx][3];
      }
    }
    this._ctx.putImageData(id, r.x, r.y);
    return this;
  },
  // Ordered Bayer 4x4 dithering quantized to the given number of levels
  ditherBayer: function(x, y, w, h, levels) {
    if (!this._check('ditherBayer')) return this;
    levels = Math.max(2, levels || 2);
    var m = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
    var steps = levels - 1;
    this._eachPx(x, y, w, h, function(d, i, px, py) {
      var bias = (m[py % 4][px % 4] / 16 - 0.5) / steps * 255;
      for (var k = 0; k < 3; k++) {
        var v = Math.max(0, Math.min(255, d[i + k] + bias));
        d[i + k] = Math.round(Math.round(v / 255 * steps) / steps * 255);
      }
    });
    return this;
  },
  // Floyd-Steinberg error diffusion dithering quantized to the given levels
  ditherFS: function(x, y, w, h, levels) {
    if (!this._check('ditherFS')) return this;
    var r = this._regionClamp(x, y, w, h);
    if (!r) return this;
    levels = Math.max(2, levels || 2);
    var steps = levels - 1;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var d = id.data, W = r.w, H = r.h;
    var buf = new Float32Array(W * H * 3);
    for (var i = 0, p = 0; i < d.length; i += 4, p += 3) { buf[p] = d[i]; buf[p + 1] = d[i + 1]; buf[p + 2] = d[i + 2]; }
    var spread = function(px, py, k, err, fx) {
      if (px < 0 || px >= W || py >= H) return;
      buf[(py * W + px) * 3 + k] = Math.max(0, Math.min(255, buf[(py * W + px) * 3 + k] + err * fx));
    };
    for (var py = 0; py < H; py++) {
      for (var px = 0; px < W; px++) {
        for (var k = 0; k < 3; k++) {
          var bi = (py * W + px) * 3 + k;
          var old = buf[bi];
          var nv = Math.round(old / 255 * steps) / steps * 255;
          buf[bi] = nv;
          var err = old - nv;
          spread(px + 1, py, k, err, 7 / 16);
          spread(px - 1, py + 1, k, err, 3 / 16);
          spread(px, py + 1, k, err, 5 / 16);
          spread(px + 1, py + 1, k, err, 1 / 16);
        }
        var di = (py * W + px) * 4;
        d[di] = buf[(py * W + px) * 3];
        d[di + 1] = buf[(py * W + px) * 3 + 1];
        d[di + 2] = buf[(py * W + px) * 3 + 2];
      }
    }
    this._ctx.putImageData(id, r.x, r.y);
    return this;
  },
  // Snap region colors to a palette — name from paletteGet list or an array of colors
  palettize: function(x, y, w, h, palette) {
    if (!this._check('palettize')) return this;
    var cols = typeof palette === 'string' ? this.paletteGet(palette) : palette;
    if (!cols || !cols.length) return this;
    var flat = cols.map(this._pxColor.bind(this));
    this._eachPx(x, y, w, h, function(d, i) {
      var best = 0, bd = Infinity;
      for (var c2 = 0; c2 < flat.length; c2++) {
        var dr = d[i] - flat[c2][0], dg = d[i + 1] - flat[c2][1], db = d[i + 2] - flat[c2][2];
        var dist = dr * dr + dg * dg + db * db;
        if (dist < bd) { bd = dist; best = c2; }
      }
      d[i] = flat[best][0]; d[i + 1] = flat[best][1]; d[i + 2] = flat[best][2];
    });
    return this;
  },
  // Redraw a region as a stipple of dots sized by pixel darkness
  stipple: function(x, y, w, h, gap, maxR, color) {
    if (!this._check('stipple')) return this;
    var r = this._regionClamp(x, y, w, h);
    if (!r) return this;
    gap = Math.max(1, gap || 4);
    if (maxR === undefined) maxR = gap * 0.6;
    var buf = this.pxCapture(r.x, r.y, r.w, r.h);
    this.clear(r.x, r.y, r.w, r.h);
    var ctx = this._ctx;
    ctx.fillStyle = color || '#000000';
    for (var py = 0; py < r.h; py += gap) {
      for (var px = 0; px < r.w; px += gap) {
        var i = (py * r.w + px) * 4;
        var dark = 1 - (buf.data[i] * 0.2126 + buf.data[i + 1] * 0.7152 + buf.data[i + 2] * 0.0722) / 255;
        if (buf.data[i + 3] < 128 || dark * maxR < 0.3) continue;
        ctx.beginPath();
        ctx.arc(r.x + px + gap / 2, r.y + py + gap / 2, dark * maxR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return this;
  },
  // Map region luminance to a thermal heat gradient (blue to red to white)
  thermograph: function(x, y, w, h) {
    if (!this._check('thermograph')) return this;
    var self = this;
    this._eachPx(x, y, w, h, function(d, i) {
      var l = (d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722) / 255;
      var rgb = self._hsl2rgb(240 - l * 240, 1, Math.min(0.5, l * 0.5 + 0.08) * (l > 0.85 ? 1.6 : 1));
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2];
    });
    return this;
  },
  // Night vision goggle effect — amplified green phosphor with scanlines
  nightVision: function(x, y, w, h) {
    if (!this._check('nightVision')) return this;
    var self = this;
    this._eachPx(x, y, w, h, function(d, i, px, py) {
      var l = d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722;
      var g = Math.min(255, l * 1.6 + Math.random() * 18);
      if (py % 3 === 0) g *= 0.72;
      d[i] = g * 0.22; d[i + 1] = g; d[i + 2] = g * 0.28;
    });
    return this;
  },
  // Solarize — invert channel values above threshold t (default 128)
  solarize: function(x, y, w, h, t) {
    if (!this._check('solarize')) return this;
    if (t === undefined) t = 128;
    this._eachPx(x, y, w, h, function(d, i) {
      d[i] = d[i] > t ? 255 - d[i] : d[i];
      d[i + 1] = d[i + 1] > t ? 255 - d[i + 1] : d[i + 1];
      d[i + 2] = d[i + 2] > t ? 255 - d[i + 2] : d[i + 2];
    });
    return this;
  },
  // COLOR UTILITIES
  // Parse any css color string (#rgb, #rrggbb, #rrggbbaa, rgb(), rgba(), hsl()) into {r, g, b, a 0..1}
  parseColor: function(str) {
    if (typeof str !== 'string') return { r: 0, g: 0, b: 0, a: 1 };
    var s = str.trim().toLowerCase();
    if (s.charAt(0) === '#') {
      var hex = s.slice(1);
      if (hex.length === 3 || hex.length === 4) hex = hex.split('').map(function(c) { return c + c; }).join('');
      var r = parseInt(hex.slice(0, 2), 16) || 0;
      var g = parseInt(hex.slice(2, 4), 16) || 0;
      var b = parseInt(hex.slice(4, 6), 16) || 0;
      var a = hex.length >= 8 ? (parseInt(hex.slice(6, 8), 16) || 0) / 255 : 1;
      return { r: r, g: g, b: b, a: a };
    }
    var m = s.match(/^(rgba?|hsla?)\(([^)]+)\)$/);
    if (m) {
      var parts = m[2].split(',').map(function(p) { return parseFloat(p); });
      if (m[1].charAt(0) === 'r') {
        var p0 = parts[0] || 0, p1 = parts[1] || 0, p2 = parts[2] || 0;
        if (m[2].indexOf('%') !== -1) { p0 *= 2.55; p1 *= 2.55; p2 *= 2.55; }
        return { r: Math.round(p0), g: Math.round(p1), b: Math.round(p2), a: parts.length > 3 ? parts[3] : 1 };
      }
      var rgb = this._hsl2rgb(parts[0] || 0, (parts[1] || 0) / 100, (parts[2] || 0) / 100);
      return { r: rgb[0], g: rgb[1], b: rgb[2], a: parts.length > 3 ? parts[3] : 1 };
    }
    var named = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', lime: '#00ff00', blue: '#0000ff', yellow: '#ffff00', cyan: '#00ffff', aqua: '#00ffff', magenta: '#ff00ff', fuchsia: '#ff00ff', gray: '#808080', grey: '#808080', silver: '#c0c0c0', maroon: '#800000', olive: '#808000', navy: '#000080', purple: '#800080', teal: '#008080', orange: '#ffa500', pink: '#ffc0cb', brown: '#a52a2a', gold: '#ffd700', indigo: '#4b0082', violet: '#ee82ee', coral: '#ff7f50', salmon: '#fa8072', tomato: '#ff6347', khaki: '#f0e68c', lavender: '#e6e6fa', beige: '#f5f5dc', ivory: '#fffff0', mint: '#f5fffa', skyblue: '#87ceeb', steelblue: '#4682b4', crimson: '#dc143c', orchid: '#da70d6', plum: '#dda0dd', chocolate: '#d2691e', tan: '#d2b48c', wheat: '#f5deb3', snow: '#fffafa', azure: '#f0ffff', hotpink: '#ff69b4', deeppink: '#ff1493', firebrick: '#b22222', forestgreen: '#228b22', seagreen: '#2e8b57', royalblue: '#4169e1', midnightblue: '#191970', slateblue: '#6a5acd', slategray: '#708090', turquoise: '#40e0d0', springgreen: '#00ff7f', lawngreen: '#7cfc00', chartreuse: '#7fff00', greenyellow: '#adff2f', yellowgreen: '#9acd32', darkgreen: '#006400', darkblue: '#00008b', darkred: '#8b0000', darkorange: '#ff8c00', darkviolet: '#9400d3', darkcyan: '#008b8b', darkmagenta: '#8b008b', darkgray: '#a9a9a9', dimgray: '#696969', lightgray: '#d3d3d3', lightblue: '#add8e6', lightgreen: '#90ee90', lightyellow: '#ffffe0', lightpink: '#ffb6c1', lightsalmon: '#ffa07a', lightcyan: '#e0ffff', transparent: '#00000000', rebeccapurple: '#663399' };
    if (named[s] !== undefined) return this.parseColor(named[s]);
    return { r: 0, g: 0, b: 0, a: 1 };
  },
  // Convert '#ff8800' style hex string into {r, g, b, a}
  hexToRgb: function(hex) {
    return this.parseColor(hex);
  },
  // Convert 0..255 channel values into a '#rrggbb' hex string
  rgbToHex: function(r, g, b) {
    var h = function(v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); };
    return '#' + h(r) + h(g) + h(b);
  },
  // Convert rgb channels to {h 0..360, s 0..1, l 0..1}
  rgbToHsl: function(r, g, b) {
    var v = this._rgb2hsl(r, g, b);
    return { h: v[0], s: v[1], l: v[2] };
  },
  // Convert h (0..360), s and l (0..1) to {r, g, b}
  hslToRgb: function(h, s, l) {
    var v = this._hsl2rgb(h, s, l);
    return { r: v[0], g: v[1], b: v[2] };
  },
  // Convert h, s, v (h 0..360, s and v 0..1) to {r, g, b}
  hsvToRgb: function(h, s, v) {
    h = ((h % 360) + 360) % 360 / 60;
    var c = v * s, x = c * (1 - Math.abs(h % 2 - 1)), mm = v - c;
    var seg = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h) % 6];
    return { r: Math.round((seg[0] + mm) * 255), g: Math.round((seg[1] + mm) * 255), b: Math.round((seg[2] + mm) * 255) };
  },
  // Convert rgb channels to {h 0..360, s 0..1, v 0..1}
  rgbToHsv: function(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    var h = 0;
    if (d !== 0) {
      if (mx === r) h = ((g - b) / d) % 6;
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    return { h: h, s: mx === 0 ? 0 : d / mx, v: mx };
  },
  // Mix two colors by t (0..1) — returns an 'rgb(...)' string
  mixColors: function(c1, c2, t) {
    var a = this.parseColor(c1), b = this.parseColor(c2);
    if (t === undefined) t = 0.5;
    return this.rgba(Math.round(a.r + (b.r - a.r) * t), Math.round(a.g + (b.g - a.g) * t), Math.round(a.b + (b.b - a.b) * t), a.a + (b.a - a.a) * t);
  },
  // Lighten a color by amt (0..1) — returns an 'rgb(...)' string
  lighten: function(color, amt) {
    return this.mixColors(color, '#ffffff', amt === undefined ? 0.2 : amt);
  },
  // Darken a color by amt (0..1) — returns an 'rgb(...)' string
  darken: function(color, amt) {
    return this.mixColors(color, '#000000', amt === undefined ? 0.2 : amt);
  },
  // Change color saturation by amt — negative desaturates, positive boosts
  saturateColor: function(color, amt) {
    var c = this.parseColor(color);
    var hsl = this._rgb2hsl(c.r, c.g, c.b);
    var s = Math.max(0, Math.min(1, hsl[1] + (amt === undefined ? 0.2 : amt)));
    var rgb = this._hsl2rgb(hsl[0], s, hsl[2]);
    return this.rgba(rgb[0], rgb[1], rgb[2], c.a);
  },
  // Return the complementary color (hue + 180 degrees)
  complement: function(color) {
    var c = this.parseColor(color);
    var hsl = this._rgb2hsl(c.r, c.g, c.b);
    var rgb = this._hsl2rgb(hsl[0] + 180, hsl[1], hsl[2]);
    return this.rgba(rgb[0], rgb[1], rgb[2], c.a);
  },
  // Return the inverted color as an 'rgb(...)' string
  invertColor: function(color) {
    var c = this.parseColor(color);
    return this.rgba(255 - c.r, 255 - c.g, 255 - c.b, c.a);
  },
  // Build an array of n gradient color strings between two colors
  colorRamp: function(c1, c2, n) {
    n = Math.max(2, n | 0);
    var out = [];
    for (var i = 0; i < n; i++) out.push(this.mixColors(c1, c2, i / (n - 1)));
    return out;
  },
  // Relative luminance of a color, 0 (black) to 1 (white)
  luminance: function(color) {
    var c = this.parseColor(color);
    return (c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722) / 255;
  },
  // WCAG contrast ratio between two colors, 1 to 21
  contrastRatio: function(c1, c2) {
    var self = this;
    var chan = function(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    var lum = function(col) {
      var c = self.parseColor(col);
      return 0.2126 * chan(c.r) + 0.7152 * chan(c.g) + 0.0722 * chan(c.b);
    };
    var l1 = lum(c1), l2 = lum(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  },
  // Find the nearest color of a palette array to the given color — returns the palette entry
  nearestColor: function(color, palette) {
    var c = this.parseColor(color);
    var best = palette[0], bd = Infinity;
    for (var i = 0; i < palette.length; i++) {
      var p = this.parseColor(palette[i]);
      var d = (c.r - p.r) * (c.r - p.r) + (c.g - p.g) * (c.g - p.g) + (c.b - p.b) * (c.b - p.b);
      if (d < bd) { bd = d; best = palette[i]; }
    }
    return best;
  },
  // Return the color with a replaced alpha — 'rgba(...)' string
  withAlpha: function(color, a) {
    var c = this.parseColor(color);
    return this.rgba(c.r, c.g, c.b, a === undefined ? 0.5 : a);
  },
  // Return a built-in palette array by name: gameboy, cga, nes, pico8, gray or vapor
  paletteGet: function(name) {
    var p = this._palettes[name || 'gameboy'] || this._palettes.gameboy;
    return p.slice();
  },
  // CANVAS CAPTURE AND COMPOSITE
  // Copy a canvas region into an offscreen canvas element
  grab: function(x, y, w, h) {
    if (!this._check('grab')) return null;
    var c = document.createElement('canvas');
    c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
    c.getContext('2d').drawImage(this._el, x, y, w, h, 0, 0, w, h);
    return c;
  },
  // Draw an image or canvas (e.g. from grab or loadImage) at x, y
  blit: function(img, x, y) {
    if (!this._check('blit')) return this;
    this._ctx.drawImage(img, x, y);
    return this;
  },
  // Draw an image or canvas stretched into the w x h box
  blitScaled: function(img, x, y, w, h) {
    if (!this._check('blitScaled')) return this;
    this._ctx.drawImage(img, x, y, w, h);
    return this;
  },
  // Toggle image smoothing — turn off for crisp pixel art scaling
  smoothing: function(on) {
    if (!this._check('smoothing')) return this;
    this._ctx.imageSmoothingEnabled = !!on;
    this._smooth = !!on;
    return this;
  },
  // Stretch a canvas source region into an arbitrary destination rectangle
  stretchRegion: function(sx, sy, sw, sh, dx, dy, dw, dh) {
    if (!this._check('stretchRegion')) return this;
    this._ctx.drawImage(this._el, sx, sy, sw, sh, dx, dy, dw, dh);
    return this;
  },
  // Load an image by URL and call cb(img) when ready — crossOrigin is set for remote images
  loadImage: function(url, cb) {
    var img = new Image();
    if (!/^data:/.test(url)) img.crossOrigin = 'anonymous';
    img.onload = function() { if (cb) cb(img); };
    img.onerror = function() { console.error('[DRAW Error]: DRAW.loadImage() — failed to load ' + url); if (cb) cb(null); };
    img.src = url;
    return img;
  },
  // Download the current canvas as a PNG file
  savePNG: function(name) {
    if (!this._check('savePNG')) return this;
    var a = document.createElement('a');
    a.download = name || 'drawing.png';
    a.href = this._el.toDataURL('image/png');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return this;
  },
  // PIXEL TEXT FONT
  // Draw text with a built-in 3x5 pixel font — crisp at any integer scale
  pxText: function(str, x, y, color, scale) {
    if (!this._check('pxText')) return this;
    if (scale === undefined) scale = 2;
    var ctx = this._ctx;
    ctx.fillStyle = color || '#ffffff';
    var cx = Math.round(x), self = this;
    String(str).toUpperCase().split('').forEach(function(ch) {
      var glyph = self._font35[ch] || self._font35[' '];
      for (var r = 0; r < 5; r++) {
        var bits = parseInt(glyph.charAt(r), 8);
        for (var c = 0; c < 3; c++) {
          if ((bits >> (2 - c)) & 1) ctx.fillRect(cx + c * scale, Math.round(y) + r * scale, scale, scale);
        }
      }
      cx += 4 * scale;
    });
    return this;
  },
  // Measure the pixel width of a pxText string at the given scale
  pxMeasure: function(str, scale) {
    if (scale === undefined) scale = 2;
    return (String(str).length * 4 - 1) * scale;
  },
  // PIXEL ANALYSIS
  // Compute per-channel and luminance histograms of a region — {r, g, b, l} arrays of 256 bins
  histogram: function(x, y, w, h) {
    if (!this._check('histogram')) return null;
    var out = { r: new Array(256).fill(0), g: new Array(256).fill(0), b: new Array(256).fill(0), l: new Array(256).fill(0) };
    var r = this._regionClamp(x, y, w, h);
    if (!r) return out;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var d = id.data;
    for (var i = 0; i < d.length; i += 4) {
      out.r[d[i]]++; out.g[d[i + 1]]++; out.b[d[i + 2]]++;
      out.l[Math.round(d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722)]++;
    }
    return out;
  },
  // Draw a luminance histogram (from DRAW.histogram) as a bar chart
  histogramDraw: function(hist, x, y, w, h, color) {
    if (!this._check('histogramDraw')) return this;
    var data = hist && hist.l ? hist.l : hist;
    if (!data || !data.length) return this;
    var max = Math.max.apply(null, data) || 1;
    var ctx = this._ctx;
    ctx.fillStyle = color || '#7df9ff';
    var cols = data.length, bw = w / cols;
    for (var i = 0; i < cols; i++) {
      var bh = data[i] / max * h;
      ctx.fillRect(x + i * bw, y + h - bh, Math.max(1, bw), bh);
    }
    return this;
  },
  // Count unique colors used in a region
  colorCount: function(x, y, w, h) {
    if (!this._check('colorCount')) return 0;
    var r = this._regionClamp(x, y, w, h);
    if (!r) return 0;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var d = id.data, set = {};
    var count = 0;
    for (var i = 0; i < d.length; i += 4) {
      var key = d[i] * 16777216 + d[i + 1] * 65536 + d[i + 2] * 256 + d[i + 3];
      if (!set[key]) { set[key] = 1; count++; }
    }
    return count;
  },
  // Most frequent color of a region (4-bit quantized) as an 'rgb(...)' string
  dominantColor: function(x, y, w, h) {
    if (!this._check('dominantColor')) return 'rgb(0,0,0)';
    var r = this._regionClamp(x, y, w, h);
    if (!r) return 'rgb(0,0,0)';
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var d = id.data, buckets = {}, best = '', bn = 0;
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      var key = (d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4);
      buckets[key] = (buckets[key] || 0) + 1;
      if (buckets[key] > bn) { bn = buckets[key]; best = key; }
    }
    if (!best) return 'rgb(0,0,0)';
    var parts = best.split(',');
    return this.rgba(parseInt(parts[0]) * 16 + 8, parseInt(parts[1]) * 16 + 8, parseInt(parts[2]) * 16 + 8, 1);
  },
  // Average color of a region as an 'rgb(...)' string
  averageColor: function(x, y, w, h) {
    if (!this._check('averageColor')) return 'rgb(0,0,0)';
    var r = this._regionClamp(x, y, w, h);
    if (!r) return 'rgb(0,0,0)';
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var d = id.data, n = d.length / 4, acc = [0, 0, 0];
    for (var i = 0; i < d.length; i += 4) { acc[0] += d[i]; acc[1] += d[i + 1]; acc[2] += d[i + 2]; }
    return this.rgba(Math.round(acc[0] / n), Math.round(acc[1] / n), Math.round(acc[2] / n), 1);
  },
  // Replace every pixel close to the 'from' color with the 'to' color — tol is rgb distance
  replaceColor: function(x, y, w, h, from, to, tol) {
    if (!this._check('replaceColor')) return this;
    if (tol === undefined) tol = 32;
    var f = this._pxColor(from), t = this._pxColor(to);
    var tol2 = tol * tol;
    this._eachPx(x, y, w, h, function(d, i) {
      var dr = d[i] - f[0], dg = d[i + 1] - f[1], db = d[i + 2] - f[2];
      if (dr * dr + dg * dg + db * db <= tol2) {
        d[i] = t[0]; d[i + 1] = t[1]; d[i + 2] = t[2]; d[i + 3] = t[3];
      }
    });
    return this;
  },
  // Chroma key — make pixels close to the key color transparent (green screen removal)
  chromaKey: function(x, y, w, h, color, tol) {
    if (!this._check('chromaKey')) return this;
    if (tol === undefined) tol = 90;
    var f = this._pxColor(color);
    var tol2 = tol * tol;
    this._eachPx(x, y, w, h, function(d, i) {
      var dr = d[i] - f[0], dg = d[i + 1] - f[1], db = d[i + 2] - f[2];
      if (dr * dr + dg * dg + db * db <= tol2) d[i + 3] = 0;
    });
    return this;
  },
  // Bounding box of non-transparent pixels in a region — {x, y, w, h} or null
  contentBounds: function(x, y, w, h) {
    if (!this._check('contentBounds')) return null;
    var r = this._regionClamp(x, y, w, h);
    if (!r) return null;
    var id = this._ctx.getImageData(r.x, r.y, r.w, r.h);
    var d = id.data;
    var minX = r.w, minY = r.h, maxX = -1, maxY = -1;
    for (var py = 0; py < r.h; py++) {
      for (var px = 0; px < r.w; px++) {
        if (d[(py * r.w + px) * 4 + 3] > 0) {
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
    }
    if (maxX < 0) return null;
    return { x: r.x + minX, y: r.y + minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  },
  // Crop the whole canvas to its visible content with optional padding
  autoCrop: function(pad) {
    if (!this._check('autoCrop')) return this;
    pad = pad | 0;
    var b = this.contentBounds(pad, pad, this.width() - pad * 2, this.height() - pad * 2);
    if (!b) return this;
    var snap = this.grab(Math.max(0, b.x - pad), Math.max(0, b.y - pad), b.w + pad * 2, b.h + pad * 2);
    this._el.width = b.w + pad * 2;
    this._el.height = b.h + pad * 2;
    this._ctx.drawImage(snap, 0, 0);
    return this;
  },
  // GENERATIVE TEXTURES
  // Classic demo scene plasma rendered into a region — t is the time phase
  plasma: function(x, y, w, h, t, scale) {
    if (!this._check('plasma')) return this;
    if (t === undefined) t = 0;
    scale = Math.max(1, scale | 0 || 2);
    var buf = this.pxCreate(Math.ceil(w / scale), Math.ceil(h / scale));
    var self = this;
    for (var py = 0; py < buf.h; py++) {
      for (var px = 0; px < buf.w; px++) {
        var v = Math.sin(px * 0.11 + t) + Math.sin(py * 0.13 + t * 1.3) + Math.sin((px + py) * 0.08 + t * 0.7) + Math.sin(Math.sqrt(px * px + py * py) * 0.15 + t);
        var rgb = self._hsl2rgb((v * 45 + t * 60) % 360, 0.9, 0.55);
        var i = (py * buf.w + px) * 4;
        buf.data[i] = rgb[0]; buf.data[i + 1] = rgb[1]; buf.data[i + 2] = rgb[2]; buf.data[i + 3] = 255;
      }
    }
    this.pxRender(buf, x, y, scale);
    return this;
  },
  // Doom style fire simulation — call every frame, fire advances and renders into the region
  doomFire: function(x, y, w, h) {
    if (!this._check('doomFire')) return this;
    if (!this._fireBuf || this._fireBuf.w !== w || this._fireBuf.h !== h) {
      this._fireBuf = { w: w, h: h, data: new Uint8Array(w * h) };
      for (var i = 0; i < w; i++) this._fireBuf.data[(h - 1) * w + i] = 36;
    }
    var f = this._fireBuf;
    for (var step = 0; step < 3; step++) {
      for (var yy = 0; yy < f.h - 1; yy++) {
        for (var xx = 0; xx < f.w; xx++) {
          var sx = Math.max(0, Math.min(f.w - 1, xx + (Math.random() * 3 | 0) - 1));
          var decay = Math.random() * 3 | 0;
          var v = f.data[(yy + 1) * f.w + sx] - decay;
          f.data[yy * f.w + xx] = v > 0 ? v : 0;
        }
      }
    }
    var pal = [];
    for (var p = 0; p <= 36; p++) {
      var t = p / 36;
      pal.push([Math.min(255, t * 3 * 255), Math.min(255, Math.max(0, t * 3 - 1) * 255), Math.min(255, Math.max(0, t * 3 - 2) * 255)]);
    }
    var buf = this.pxCreate(f.w, f.h);
    for (var p2 = 0; p2 < f.data.length; p2++) {
      var c = pal[f.data[p2]], i2 = p2 * 4;
      buf.data[i2] = c[0]; buf.data[i2 + 1] = c[1]; buf.data[i2 + 2] = c[2]; buf.data[i2 + 3] = f.data[p2] > 2 ? 255 : 0;
    }
    this.pxRender(buf, x, y);
    return this;
  },
  // Render the Mandelbrot set into a region — o: {cx, cy, scale, maxIter}
  mandelbrot: function(x, y, w, h, o) {
    if (!this._check('mandelbrot')) return this;
    o = o || {};
    var cx = o.cx === undefined ? -0.6 : o.cx;
    var cy = o.cy === undefined ? 0 : o.cy;
    var scale = o.scale || 2.8;
    var maxIter = o.maxIter || 64;
    var buf = this.pxCreate(w, h);
    var self = this;
    for (var py = 0; py < h; py++) {
      for (var px = 0; px < w; px++) {
        var re = cx + (px / w - 0.5) * scale;
        var im = cy + (py / h - 0.5) * scale * (h / w);
        var zr = 0, zi = 0, iter = 0;
        while (zr * zr + zi * zi < 4 && iter < maxIter) {
          var t = zr * zr - zi * zi + re;
          zi = 2 * zr * zi + im;
          zr = t;
          iter++;
        }
        var i = (py * w + px) * 4;
        if (iter >= maxIter) {
          buf.data[i + 3] = 255;
        } else {
          var rgb = self._hsl2rgb((iter * 8 + 200) % 360, 0.85, 0.15 + 0.45 * (iter / maxIter));
          buf.data[i] = rgb[0]; buf.data[i + 1] = rgb[1]; buf.data[i + 2] = rgb[2]; buf.data[i + 3] = 255;
        }
      }
    }
    this.pxRender(buf, x, y);
    return this;
  },
  // Render a Julia set for constant (cr, ci) into a region
  julia: function(x, y, w, h, cr, ci, maxIter) {
    if (!this._check('julia')) return this;
    if (cr === undefined) cr = -0.7;
    if (ci === undefined) ci = 0.27015;
    maxIter = maxIter || 64;
    var buf = this.pxCreate(w, h);
    var self = this;
    for (var py = 0; py < h; py++) {
      for (var px = 0; px < w; px++) {
        var zr = (px / w - 0.5) * 2.6;
        var zi = (py / h - 0.5) * 2.6 * (h / w);
        var iter = 0;
        while (zr * zr + zi * zi < 4 && iter < maxIter) {
          var t = zr * zr - zi * zi + cr;
          zi = 2 * zr * zi + ci;
          zr = t;
          iter++;
        }
        var i = (py * w + px) * 4;
        if (iter < maxIter) {
          var rgb = self._hsl2rgb((iter * 10) % 360, 0.8, 0.1 + 0.5 * (iter / maxIter));
          buf.data[i] = rgb[0]; buf.data[i + 1] = rgb[1]; buf.data[i + 2] = rgb[2];
        }
        buf.data[i + 3] = 255;
      }
    }
    this.pxRender(buf, x, y);
    return this;
  },
  // Procedural terrain heightmap — fbm noise colored as water, sand, grass, rock and snow
  heightmap: function(x, y, w, h, scale, seed) {
    if (!this._check('heightmap')) return this;
    scale = scale || 0.02;
    seed = seed || 0;
    var buf = this.pxCreate(w, h);
    var self = this;
    var stops = [[40, 60, 160], [60, 110, 200], [210, 190, 140], [70, 150, 70], [40, 110, 40], [120, 110, 100], [240, 240, 245]];
    for (var py = 0; py < h; py++) {
      for (var px = 0; px < w; px++) {
        var v = self.fbm((px + seed * 997) * scale, (py + seed * 613) * scale, 5);
        v = Math.max(0, Math.min(1, (v + 2.2) / 3.2));
        var f = v * (stops.length - 1), si = Math.min(stops.length - 2, Math.floor(f)), ft = f - si;
        var c1 = stops[si], c2 = stops[si + 1];
        var i = (py * w + px) * 4;
        buf.data[i] = c1[0] + (c2[0] - c1[0]) * ft;
        buf.data[i + 1] = c1[1] + (c2[1] - c1[1]) * ft;
        buf.data[i + 2] = c1[2] + (c2[2] - c1[2]) * ft;
        buf.data[i + 3] = 255;
      }
    }
    this.pxRender(buf, x, y);
    return this;
  },
  // Animated fbm clouds drifting over a sky blue background — t is the time offset
  fbmClouds: function(x, y, w, h, scale, t) {
    if (!this._check('fbmClouds')) return this;
    scale = scale || 0.015;
    t = t || 0;
    var buf = this.pxCreate(w, h);
    var self = this;
    for (var py = 0; py < h; py++) {
      for (var px = 0; px < w; px++) {
        var v = self.fbm(px * scale + t, py * scale, 5);
        v = Math.max(0, Math.min(1, (v + 2.2) / 3.2));
        var c = Math.max(0, Math.min(1, (v - 0.42) / 0.36));
        c = c * c * (3 - 2 * c);
        var i = (py * w + px) * 4;
        buf.data[i] = 120 + c * 135;
        buf.data[i + 1] = 170 + c * 85;
        buf.data[i + 2] = 220 + c * 35;
        buf.data[i + 3] = 255;
      }
    }
    this.pxRender(buf, x, y);
    return this;
  },
  // Marble stone texture from sine-warped fbm noise
  marbleTex: function(x, y, w, h, scale) {
    if (!this._check('marbleTex')) return this;
    scale = scale || 0.02;
    var buf = this.pxCreate(w, h);
    var self = this;
    for (var py = 0; py < h; py++) {
      for (var px = 0; px < w; px++) {
        var warp = self.fbm(px * scale, py * scale, 4) * 6;
        var v = Math.abs(Math.sin(px * scale * 2 + warp));
        v = Math.pow(v, 0.35);
        var i = (py * w + px) * 4;
        buf.data[i] = 90 + v * 150;
        buf.data[i + 1] = 85 + v * 155;
        buf.data[i + 2] = 110 + v * 140;
        buf.data[i + 3] = 255;
      }
    }
    this.pxRender(buf, x, y);
    return this;
  },
  // Wood texture with noisy growth rings — gap sets ring spacing in pixels
  woodTex: function(x, y, w, h, gap) {
    if (!this._check('woodTex')) return this;
    gap = gap || 14;
    var buf = this.pxCreate(w, h);
    var cx = -w * 0.4, cy = h * 0.35, self = this;
    for (var py = 0; py < h; py++) {
      for (var px = 0; px < w; px++) {
        var d = Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
        var ring = d / gap + self.fbm(px * 0.03, py * 0.03, 3) * 1.4;
        var g = ring - Math.floor(ring);
        var v = 0.45 + 0.4 * Math.abs(g - 0.5) * 2;
        var i = (py * w + px) * 4;
        buf.data[i] = 150 * v + 40; buf.data[i + 1] = 100 * v + 25; buf.data[i + 2] = 55 * v + 12; buf.data[i + 3] = 255;
      }
    }
    this.pxRender(buf, x, y);
    return this;
  },
  // Colored voronoi cell texture — n random seed points, seed for reproducibility
  voronoiTex: function(x, y, w, h, n, seed) {
    if (!this._check('voronoiTex')) return this;
    n = n || 12;
    seed = seed || 1;
    var s = seed;
    var rnd = function() { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    var pts = [];
    for (var p = 0; p < n; p++) pts.push([rnd() * w, rnd() * h, rnd() * 360]);
    var buf = this.pxCreate(w, h);
    var self = this;
    for (var py = 0; py < h; py++) {
      for (var px = 0; px < w; px++) {
        var bd = Infinity, bi = 0, bd2 = Infinity;
        for (var q = 0; q < n; q++) {
          var dx = px - pts[q][0], dy = py - pts[q][1], dd = dx * dx + dy * dy;
          if (dd < bd) { bd2 = bd; bd = dd; bi = q; }
          else if (dd < bd2) bd2 = dd;
        }
        var edge = Math.sqrt(bd2) - Math.sqrt(bd) < 3 ? 0.25 : 1;
        var rgb = self._hsl2rgb(pts[bi][2], 0.55, 0.5 * edge);
        var i = (py * w + px) * 4;
        buf.data[i] = rgb[0]; buf.data[i + 1] = rgb[1]; buf.data[i + 2] = rgb[2]; buf.data[i + 3] = 255;
      }
    }
    this.pxRender(buf, x, y);
    return this;
  },
  // REGION DISTORTIONS
  // Swirl a region around its center — angle in radians
  swirl: function(x, y, w, h, angle) {
    if (!this._check('swirl')) return this;
    angle = angle === undefined ? 2 : angle;
    return this._warpOrSelf(x, y, w, h, function(px, py, W, H) {
      var dx = px - W / 2, dy = py - H / 2;
      var r = Math.sqrt(dx * dx + dy * dy) / (Math.max(W, H) / 2);
      if (r >= 1) return [px, py];
      var a = angle * (1 - r) * (1 - r);
      var cs = Math.cos(a), sn = Math.sin(a);
      return [W / 2 + dx * cs - dy * sn, H / 2 + dx * sn + dy * cs];
    }, true);
  },
  // Water ripple displacement radiating from the region center
  ripple: function(x, y, w, h, amp, wavelength, phase) {
    if (!this._check('ripple')) return this;
    if (amp === undefined) amp = 3;
    if (wavelength === undefined) wavelength = 16;
    phase = phase || 0;
    return this._warpOrSelf(x, y, w, h, function(px, py, W, H) {
      var dx = px - W / 2, dy = py - H / 2;
      var r = Math.sqrt(dx * dx + dy * dy);
      var off = Math.sin(r / wavelength * Math.PI * 2 - phase) * amp;
      var f = r > 0 ? (r + off) / r : 1;
      return [W / 2 + dx * f, H / 2 + dy * f];
    }, true);
  },
  // Fisheye lens bulge of a region — strength 0..1, negative gives barrel pinch
  fisheye: function(x, y, w, h, strength) {
    if (!this._check('fisheye')) return this;
    if (strength === undefined) strength = 0.5;
    return this._warpOrSelf(x, y, w, h, function(px, py, W, H) {
      var dx = (px - W / 2) / (W / 2), dy = (py - H / 2) / (H / 2);
      var r = Math.sqrt(dx * dx + dy * dy);
      if (r >= 1 || r === 0) return [px, py];
      var nr = Math.pow(r, 1 + strength) ;
      var f = nr / r;
      return [W / 2 + dx * f * (W / 2), H / 2 + dy * f * (H / 2)];
    }, true);
  },
  // Pinch or bulge a region — positive strength pulls pixels toward center
  pinch: function(x, y, w, h, strength) {
    if (!this._check('pinch')) return this;
    if (strength === undefined) strength = 0.5;
    return this._warpOrSelf(x, y, w, h, function(px, py, W, H) {
      var dx = px - W / 2, dy = py - H / 2;
      var r = Math.sqrt(dx * dx + dy * dy) / (Math.max(W, H) / 2);
      if (r >= 1) return [px, py];
      var f = Math.pow(r, -strength);
      return [W / 2 + dx * f, H / 2 + dy * f];
    }, true);
  },
  // Sinusoidal wave displacement across a region — axis 'x' shifts rows, 'y' shifts columns
  waveWarp: function(x, y, w, h, amp, freq, axis) {
    if (!this._check('waveWarp')) return this;
    if (amp === undefined) amp = 6;
    if (freq === undefined) freq = 3;
    return this._warpOrSelf(x, y, w, h, function(px, py, W, H) {
      if (axis === 'y') return [px + Math.sin(py / H * Math.PI * 2 * freq) * amp, py];
      return [px, py + Math.sin(px / W * Math.PI * 2 * freq) * amp];
    }, true);
  },
  // Cartesian to polar unwrap of a region — wraps the picture around the center
  polarWrap: function(x, y, w, h) {
    if (!this._check('polarWrap')) return this;
    return this._warpOrSelf(x, y, w, h, function(px, py, W, H) {
      var ang = px / W * Math.PI * 2;
      var rad = py / H;
      var cx = (W - 1) / 2, cy = (H - 1) / 2;
      var maxR = Math.min(W, H) / 2;
      return [cx + Math.cos(ang) * rad * maxR / (maxR / (W / 2)) / 1, cy + Math.sin(ang) * rad * maxR / (maxR / (H / 2)) / 1];
    }, false);
  },
  // Rotate a region by any degree around its center with bilinear resampling
  rotateRegion: function(x, y, w, h, deg) {
    if (!this._check('rotateRegion')) return this;
    var rad = (deg || 0) * Math.PI / 180;
    var cs = Math.cos(rad), sn = Math.sin(rad);
    return this._warpOrSelf(x, y, w, h, function(px, py, W, H) {
      var dx = px - W / 2, dy = py - H / 2;
      return [W / 2 + dx * cs + dy * sn, H / 2 - dx * sn + dy * cs];
    }, true);
  },
  // CELLULAR AUTOMATA
  // Seed a Conway game of life into a canvas region — density 0..1, call lifeStep each frame
  lifeInit: function(x, y, w, h, density) {
    if (!this._check('lifeInit')) return this;
    if (density === undefined) density = 0.25;
    var g = new Uint8Array(w * h);
    for (var i = 0; i < g.length; i++) g[i] = Math.random() < density ? 1 : 0;
    this._life = { x: x, y: y, w: w, h: h, g: g, next: new Uint8Array(w * h), gen: 0 };
    this._lifeDraw();
    return this;
  },
  // Advance the game of life one generation — returns the number of living cells
  lifeStep: function() {
    var L = this._life;
    if (!L) {
      console.error('[DRAW Error]: DRAW.lifeStep() — call DRAW.lifeInit() first.');
      return 0;
    }
    var W = L.w, H = L.h, alive = 0;
    for (var yy = 0; yy < H; yy++) {
      for (var xx = 0; xx < W; xx++) {
        var n = 0;
        for (var oy = -1; oy <= 1; oy++) {
          for (var ox = -1; ox <= 1; ox++) {
            if (!ox && !oy) continue;
            var sx = (xx + ox + W) % W, sy = (yy + oy + H) % H;
            n += L.g[sy * W + sx];
          }
        }
        var cur = L.g[yy * W + xx];
        var nv = cur ? (n === 2 || n === 3 ? 1 : 0) : (n === 3 ? 1 : 0);
        L.next[yy * W + xx] = nv;
        alive += nv;
      }
    }
    var t = L.g; L.g = L.next; L.next = t;
    L.gen++;
    this._lifeDraw();
    return alive;
  },
  // Render a Wolfram elementary automaton (rule 30, 90, 110...) as rows of pixels
  caWolfram: function(x, y, w, h, rule, gens, color) {
    if (!this._check('caWolfram')) return this;
    if (rule === undefined) rule = 30;
    gens = Math.min(gens || h, h);
    var buf = this.pxCreate(w, h);
    var row = new Uint8Array(w);
    row[(w / 2) | 0] = 1;
    for (var g = 0; g < gens; g++) {
      for (var i = 0; i < w; i++) if (row[i]) this.pxSet(buf, i, g, color || '#7df9ff');
      var next = new Uint8Array(w);
      for (var c = 0; c < w; c++) {
        var left = row[(c - 1 + w) % w], mid = row[c], right = row[(c + 1) % w];
        var idx = left * 4 + mid * 2 + right;
        next[c] = (rule >> idx) & 1;
      }
      row = next;
    }
    this.pxRender(buf, x, y);
    return this;
  },
    // 3D MATH AND VECTORS
    // Create a 3D vector object with chainable vector helpers
  v3: function(x, y, z) {
    return {
      x: x || 0,
      y: y || 0,
      z: z || 0,
      add: function(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; },
      sub: function(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; },
      mult: function(n) { this.x *= n; this.y *= n; this.z *= n; return this; },
      div: function(n) { if (n !== 0) { this.x /= n; this.y /= n; this.z /= n; } return this; },
      mag: function() { return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z); },
      heading: function() { return Math.atan2(this.y, this.x); },
      normalize: function() { var m = this.mag(); if (m !== 0) this.div(m); return this; },
      dot: function(v) { return this.x * v.x + this.y * v.y + this.z * v.z; },
      cross: function(v) {
        var cx = this.y * v.z - this.z * v.y;
        var cy = this.z * v.x - this.x * v.z;
        var cz = this.x * v.y - this.y * v.x;
        this.x = cx; this.y = cy; this.z = cz;
        return this;
      },
      dist: function(v) {
        var dx = this.x - v.x, dy = this.y - v.y, dz = this.z - v.z;
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
      }
    };
  },
  // Add two 3D vectors and return the result as a new vector
  v3Add: function(a, b) {
    return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
  },
  // Subtract vector b from vector a and return the result as a new vector
  v3Sub: function(a, b) {
    return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
  },
  // Multiply every component of a 3D vector by a scalar factor
  v3Scale: function(a, s) {
    return { x: a.x * s, y: a.y * s, z: a.z * s };
  },
  // Compute the cross product of two 3D vectors
  v3Cross: function(a, b) {
    return {
      x: a.y * b.z - a.z * b.y,
      y: a.z * b.x - a.x * b.z,
      z: a.x * b.y - a.y * b.x
    };
  },
  // Compute the dot product of two 3D vectors
  v3Dot: function(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
  },
  // Return the length of a 3D vector
  v3Len: function(a) {
    return Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
  },
  // Return a unit length copy of a 3D vector
  v3Normalize: function(a) {
    var m = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
    if (m === 0) return { x: 0, y: 0, z: 0 };
    return { x: a.x / m, y: a.y / m, z: a.z / m };
  },
  // Linearly interpolate between two 3D vectors by factor t
  v3Lerp: function(a, b, t) {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
  },
  // Return the distance between two 3D points
  v3Dist: function(a, b) {
    var dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  },
  // Return the angle in radians between two 3D vectors
  v3Angle: function(a, b) {
    var la = this.v3Len(a), lb = this.v3Len(b);
    if (!la || !lb) return 0;
    var c = this.v3Dot(a, b) / (la * lb);
    c = Math.max(-1, Math.min(1, c));
    return Math.acos(c);
  },
  // Reflect a 3D vector off a surface normal and return the mirrored direction
  v3Reflect: function(v, n) {
    var nn = this.v3Normalize(n);
    var d = 2 * this.v3Dot(v, nn);
    return { x: v.x - d * nn.x, y: v.y - d * nn.y, z: v.z - d * nn.z };
  },
  // Flip a normal so that it always faces the given view direction
  v3FaceForward: function(n, v) {
    var nv = this.v3Normalize(n);
    var vv = this.v3Normalize(v);
    if (this.v3Dot(nv, vv) < 0) return { x: -nv.x, y: -nv.y, z: -nv.z };
    return { x: nv.x, y: nv.y, z: nv.z };
  },
  // Project a 3D vector onto another vector and return the scalar length of the projection
  v3Project: function(v, onto) {
    var l = this.v3Len(onto);
    if (!l) return 0;
    return this.v3Dot(v, onto) / l;
  },
    // 3D TRANSFORMS AND MATRICES
    // All 4x4 matrices are stored row-major as 16 numbers and applied column-vector (p' = M * p),
    // so mat4Multiply(A, B) returns the product A*B and applies the right factor first
    // Rotate a 3D point around the X, Y and Z axes by the given euler angles
  rot3: function(p, rx, ry, rz) {
    var cx = Math.cos(rx), sx = Math.sin(rx);
    var cy = Math.cos(ry), sy = Math.sin(ry);
    var cz = Math.cos(rz), sz = Math.sin(rz);
    var y = p.y * cx - p.z * sx, z = p.y * sx + p.z * cx, x = p.x * cy + z * sy;
    z = -p.x * sy + z * cy;
    var x2 = x * cz - y * sz, y2 = x * sz + y * cz;
    return { x: x2, y: y2, z: z };
  },
  // Create a 4x4 identity matrix stored as a flat row-major array of sixteen numbers
  mat4Identity: function() {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  },
  // Multiply two 4x4 matrices and return the combined matrix A*B where the right factor is applied first
  mat4Multiply: function(a, b) {
    var out = new Array(16);
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 4; c++) {
        var sum = 0;
        for (var k = 0; k < 4; k++) sum += a[r * 4 + k] * b[k * 4 + c];
        out[r * 4 + c] = sum;
      }
    }
    return out;
  },
  // Create a 4x4 translation matrix for the given x, y and z offsets in row-major column-vector order
  mat4Translate: function(x, y, z) {
    var m = this.mat4Identity();
    m[3] = x; m[7] = y; m[11] = z;
    return m;
  },
  // Create a 4x4 scale matrix for the given x, y and z factors
  mat4Scale: function(x, y, z) {
    if (y === undefined) { y = x; z = x; }
    var m = this.mat4Identity();
    m[0] = x; m[5] = y; m[10] = z;
    return m;
  },
  // Create a 4x4 rotation matrix around the X axis by the given angle in radians
  mat4RotateX: function(angle) {
    var m = this.mat4Identity();
    var c = Math.cos(angle), s = Math.sin(angle);
    m[5] = c; m[6] = -s; m[9] = s; m[10] = c;
    return m;
  },
  // Create a 4x4 rotation matrix around the Y axis by the given angle in radians
  mat4RotateY: function(angle) {
    var m = this.mat4Identity();
    var c = Math.cos(angle), s = Math.sin(angle);
    m[0] = c; m[2] = s; m[8] = -s; m[10] = c;
    return m;
  },
  // Create a 4x4 rotation matrix around the Z axis by the given angle in radians
  mat4RotateZ: function(angle) {
    var m = this.mat4Identity();
    var c = Math.cos(angle), s = Math.sin(angle);
    m[0] = c; m[1] = -s; m[4] = s; m[5] = c;
    return m;
  },
  // Transform a 3D point by a 4x4 matrix returning raw homogeneous coordinates using column-vector order
  mat4Apply: function(m, p) {
    var w = p.w !== undefined ? p.w : 1;
    return {
      x: m[0] * p.x + m[1] * p.y + m[2] * p.z + m[3] * w,
      y: m[4] * p.x + m[5] * p.y + m[6] * p.z + m[7] * w,
      z: m[8] * p.x + m[9] * p.y + m[10] * p.z + m[11] * w,
      w: m[12] * p.x + m[13] * p.y + m[14] * p.z + m[15] * w
    };
  },
  // Build a 4x4 view matrix looking from an eye position toward a target in row-major column-vector order
  mat4LookAt: function(eye, target, up) {
    var u = up || { x: 0, y: 1, z: 0 };
    var fx = target.x - eye.x, fy = target.y - eye.y, fz = target.z - eye.z;
    var fl = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    var sx = fy * u.z - fz * u.y, sy = fz * u.x - fx * u.z, sz = fx * u.y - fy * u.x;
    var sl = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1;
    sx /= sl; sy /= sl; sz /= sl;
    var ux = sy * fz - sz * fy, uy = sz * fx - sx * fz, uz = sx * fy - sy * fx;
    var m = this.mat4Identity();
    m[0] = sx; m[1] = sy; m[2] = sz; m[3] = -(sx * eye.x + sy * eye.y + sz * eye.z);
    m[4] = ux; m[5] = uy; m[6] = uz; m[7] = -(ux * eye.x + uy * eye.y + uz * eye.z);
    m[8] = -fx; m[9] = -fy; m[10] = -fz; m[11] = (fx * eye.x + fy * eye.y + fz * eye.z);
    return m;
  },
  // Build a 4x4 perspective projection matrix from field of view and clip planes in row-major column-vector order
  mat4Perspective: function(fov, aspect, near, far) {
    var f = 1 / Math.tan(fov / 2);
    var m = this.mat4Identity();
    m[0] = f / aspect;
    m[5] = f;
    m[10] = (far + near) / (near - far);
    m[11] = (2 * far * near) / (near - far);
    m[14] = -1;
    m[15] = 0;
    return m;
  },
    // 3D GEOMETRY AND MESHES
  // Compute the determinant of a 4x4 matrix
  mat4Det: function(m) {
    var a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
    var a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
    var a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
    var a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
    var b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
    var b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    var b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
    var b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    return b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  },
  // Invert a 4x4 matrix and return null when the matrix is singular
  mat4Invert: function(m) {
    var det = this.mat4Det(m);
    if (!det || !isFinite(det)) return null;
    var a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
    var a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
    var a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
    var a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
    var b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
    var b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    var b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
    var b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    var inv = 1 / det;
    var out = new Array(16);
    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * inv;
    out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * inv;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * inv;
    out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * inv;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * inv;
    out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * inv;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * inv;
    out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * inv;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * inv;
    out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * inv;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * inv;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * inv;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * inv;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * inv;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * inv;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * inv;
    return out;
  },
  // Transpose a 4x4 matrix
  mat4Transpose: function(m) {
    return [
      m[0], m[4], m[8], m[12],
      m[1], m[5], m[9], m[13],
      m[2], m[6], m[10], m[14],
      m[3], m[7], m[11], m[15]
    ];
  },
  // Build a translation, rotation and scale matrix from a position, euler rotation and scale
  mat4Compose: function(pos, rot, scale) {
    var p = pos || { x: 0, y: 0, z: 0 };
    var r = rot || { x: 0, y: 0, z: 0 };
    var sx = 1, sy = 1, sz = 1;
    if (typeof scale === 'number') { sx = scale; sy = scale; sz = scale; }
    else if (scale) {
      sx = scale.x !== undefined ? scale.x : 1;
      sy = scale.y !== undefined ? scale.y : 1;
      sz = scale.z !== undefined ? scale.z : 1;
    }
    // The rotation order matches rot3 — X first, then Y, then Z
    var rotM = this.mat4Multiply(
      this.mat4RotateZ(r.z || 0),
      this.mat4Multiply(this.mat4RotateY(r.y || 0), this.mat4RotateX(r.x || 0))
    );
    var m = this.mat4Multiply(rotM, this.mat4Scale(sx, sy, sz));
    return this.mat4Multiply(this.mat4Translate(p.x || 0, p.y || 0, p.z || 0), m);
  },
  // Transform a 3D point by a 4x4 matrix and divide by the homogeneous w component
  mat4TransformPoint: function(m, p) {
    var c = this.mat4Apply(m, p);
    if (!c.w || !isFinite(c.w) || Math.abs(c.w) < 1e-12) return { x: c.x, y: c.y, z: c.z };
    return { x: c.x / c.w, y: c.y / c.w, z: c.z / c.w };
  },
  // Transform a 3D direction by the rotation and scale part of a 4x4 matrix
  mat4TransformDir: function(m, v) {
    return {
      x: m[0] * v.x + m[1] * v.y + m[2] * v.z,
      y: m[4] * v.x + m[5] * v.y + m[6] * v.z,
      z: m[8] * v.x + m[9] * v.y + m[10] * v.z
    };
  },
  // Build a 4x4 orthographic projection matrix from the clip box in row-major column-vector order
  mat4Ortho: function(left, right, bottom, top, near, far) {
    var m = this.mat4Identity();
    m[0] = 2 / (right - left);
    m[3] = -(right + left) / (right - left);
    m[5] = 2 / (top - bottom);
    m[7] = -(top + bottom) / (top - bottom);
    m[10] = -2 / (far - near);
    m[11] = -(far + near) / (far - near);
    m[15] = 1;
    return m;
  },
    // Create a box mesh centered on the origin with the given width, height and depth
  meshBox: function(w, h, d) {
    var hw = w / 2, hh = h / 2, hd = d / 2;
    var verts = [
      { x: -hw, y: -hh, z: -hd }, { x: hw, y: -hh, z: -hd }, { x: hw, y: hh, z: -hd }, { x: -hw, y: hh, z: -hd },
      { x: -hw, y: -hh, z: hd }, { x: hw, y: -hh, z: hd }, { x: hw, y: hh, z: hd }, { x: -hw, y: hh, z: hd }
    ];
    var faces = [
      [4, 5, 6, 7], [1, 0, 3, 2], [0, 4, 7, 3], [5, 1, 2, 6], [3, 7, 6, 2], [0, 1, 5, 4]
    ];
    return { verts: verts, faces: faces };
  },
  // Create a UV sphere mesh with the given radius, longitude segments and latitude rings
  meshSphere: function(r, segs, rings) {
    if (segs === undefined) segs = 16;
    if (rings === undefined) rings = 10;
    var verts = [], faces = [];
    for (var i = 0; i <= rings; i++) {
      var phi = Math.PI * i / rings;
      var y = Math.cos(phi), rr = Math.sin(phi);
      for (var j = 0; j <= segs; j++) {
        var th = 2 * Math.PI * j / segs;
        verts.push({ x: rr * Math.cos(th) * r, y: y * r, z: rr * Math.sin(th) * r });
      }
    }
    for (var a = 0; a < rings; a++) {
      for (var b = 0; b < segs; b++) {
        var i0 = a * (segs + 1) + b, i1 = i0 + 1;
        var i2 = (a + 1) * (segs + 1) + b + 1, i3 = (a + 1) * (segs + 1) + b;
        faces.push([i0, i1, i2, i3]);
      }
    }
    return { verts: verts, faces: faces };
  },
  // Create a cylinder mesh standing on the Y axis with the given radius, height and segments
  meshCylinder: function(r, h, segs) {
    if (segs === undefined) segs = 16;
    var verts = [], faces = [];
    var hh = h / 2;
    for (var j = 0; j <= segs; j++) {
      var th = 2 * Math.PI * j / segs;
      verts.push({ x: Math.cos(th) * r, y: hh, z: Math.sin(th) * r });
    }
    for (var k = 0; k <= segs; k++) {
      var th2 = 2 * Math.PI * k / segs;
      verts.push({ x: Math.cos(th2) * r, y: -hh, z: Math.sin(th2) * r });
    }
    var topC = verts.length; verts.push({ x: 0, y: hh, z: 0 });
    var botC = verts.length; verts.push({ x: 0, y: -hh, z: 0 });
    for (var s = 0; s < segs; s++) {
      faces.push([s, s + 1, segs + 2 + s, segs + 1 + s]);
      faces.push([topC, s + 1, s]);
      faces.push([botC, segs + 1 + s, segs + 2 + s]);
    }
    return { verts: verts, faces: faces };
  },
  // Create a cone mesh standing on the Y axis with the given base radius, height and segments
  meshCone: function(r, h, segs) {
    if (segs === undefined) segs = 16;
    var verts = [], faces = [];
    var hh = h / 2;
    for (var j = 0; j <= segs; j++) {
      var th = 2 * Math.PI * j / segs;
      verts.push({ x: Math.cos(th) * r, y: -hh, z: Math.sin(th) * r });
    }
    var apex = verts.length; verts.push({ x: 0, y: hh, z: 0 });
    var botC = verts.length; verts.push({ x: 0, y: -hh, z: 0 });
    for (var s = 0; s < segs; s++) {
      faces.push([apex, s + 1, s]);
      faces.push([botC, s, s + 1]);
    }
    return { verts: verts, faces: faces };
  },
  // Create a torus mesh with the given major radius, minor radius and segment counts
  meshTorus: function(R, r, segs, sides) {
    if (segs === undefined) segs = 20;
    if (sides === undefined) sides = 12;
    var verts = [], faces = [];
    for (var i = 0; i <= segs; i++) {
      var u = 2 * Math.PI * i / segs;
      for (var j = 0; j <= sides; j++) {
        var v = 2 * Math.PI * j / sides;
        var rr = R + r * Math.cos(v);
        verts.push({ x: rr * Math.cos(u), y: r * Math.sin(v), z: rr * Math.sin(u) });
      }
    }
    for (var a = 0; a < segs; a++) {
      for (var b = 0; b < sides; b++) {
        var i0 = a * (sides + 1) + b, i1 = i0 + 1;
        var i2 = (a + 1) * (sides + 1) + b + 1, i3 = (a + 1) * (sides + 1) + b;
        faces.push([i0, i1, i2, i3]);
      }
    }
    return { verts: verts, faces: faces };
  },
  // Create a subdivided flat plane mesh on the XZ axis with the given size and cell counts
  meshPlane: function(w, d, nx, nz) {
    if (nx === undefined) nx = 8;
    if (nz === undefined) nz = 8;
    var verts = [], faces = [];
    for (var i = 0; i <= nx; i++) {
      for (var j = 0; j <= nz; j++) {
        verts.push({ x: -w / 2 + w * i / nx, y: 0, z: -d / 2 + d * j / nz });
      }
    }
    for (var a = 0; a < nx; a++) {
      for (var b = 0; b < nz; b++) {
        var i0 = a * (nz + 1) + b, i1 = i0 + 1;
        var i2 = (a + 1) * (nz + 1) + b + 1, i3 = (a + 1) * (nz + 1) + b;
        faces.push([i0, i1, i2, i3]);
      }
    }
    return { verts: verts, faces: faces };
  },
  // Create a pyramid mesh standing on the Y axis with the given base radius, height and sides
  meshPyramid: function(r, h, sides) {
    if (sides === undefined) sides = 4;
    var verts = [], faces = [];
    var hh = h / 2;
    for (var j = 0; j <= sides; j++) {
      var th = 2 * Math.PI * j / sides;
      verts.push({ x: Math.cos(th) * r, y: -hh, z: Math.sin(th) * r });
    }
    var apex = verts.length; verts.push({ x: 0, y: hh, z: 0 });
    var botC = verts.length; verts.push({ x: 0, y: -hh, z: 0 });
    for (var s = 0; s < sides; s++) {
      faces.push([apex, s + 1, s]);
      faces.push([botC, s, s + 1]);
    }
    return { verts: verts, faces: faces };
  },
  // Compute outward facing normals for every face of a mesh
  meshNormals: function(mesh) {
    var n = [];
    for (var i = 0; i < mesh.faces.length; i++) {
      var f = mesh.faces[i];
      var nx = 0, ny = 0, nz = 0;
      for (var k = 0; k < f.length; k++) {
        var p = mesh.verts[f[k]];
        var q = mesh.verts[f[(k + 1) % f.length]];
        nx += (p.y - q.y) * (p.z + q.z);
        ny += (p.z - q.z) * (p.x + q.x);
        nz += (p.x - q.x) * (p.y + q.y);
      }
      var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      n.push({ x: nx / len, y: ny / len, z: nz / len });
    }
    mesh.normals = n;
    return mesh;
  },
  // Build the inverse transpose of the linear part of a 4x4 matrix used to transform surface normals
  _mat4NormalMatrix: function(m) {
    var a = m[0], b = m[1], c = m[2];
    var d = m[4], e = m[5], f = m[6];
    var g = m[8], h = m[9], i = m[10];
    var det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
    if (!det || !isFinite(det)) return [a, b, c, d, e, f, g, h, i];
    var inv = 1 / det;
    // inverse of the linear part, transposed and stored row major
    return [
      (e * i - f * h) * inv, (f * g - d * i) * inv, (d * h - e * g) * inv,
      (c * h - b * i) * inv, (a * i - c * g) * inv, (b * g - a * h) * inv,
      (b * f - c * e) * inv, (c * d - a * f) * inv, (a * e - b * d) * inv
    ];
  },
  // Transform every vertex of a mesh by a 4x4 matrix and return the transformed mesh
  meshTransform: function(mesh, m) {
    var out = { verts: [], faces: mesh.faces };
    for (var i = 0; i < mesh.verts.length; i++) {
      var p = this.mat4Apply(m, mesh.verts[i]);
      out.verts.push({ x: p.x, y: p.y, z: p.z });
    }
    if (mesh.normals) {
      // Normals ignore the translation and use the inverse transpose of the
      // rotation/scale part, so translating a mesh never tilts its normals.
      var nm = this._mat4NormalMatrix(m);
      out.normals = [];
      for (i = 0; i < mesh.normals.length; i++) {
        var n = mesh.normals[i];
        var nx = nm[0] * n.x + nm[1] * n.y + nm[2] * n.z;
        var ny = nm[3] * n.x + nm[4] * n.y + nm[5] * n.z;
        var nz = nm[6] * n.x + nm[7] * n.y + nm[8] * n.z;
        var l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        out.normals.push({ x: nx / l, y: ny / l, z: nz / l });
      }
    }
    return out;
  },
  // Compute the bounding box, center and size of a mesh
  meshBounds: function(mesh) {
    var min = { x: Infinity, y: Infinity, z: Infinity };
    var max = { x: -Infinity, y: -Infinity, z: -Infinity };
    for (var i = 0; i < mesh.verts.length; i++) {
      var v = mesh.verts[i];
      if (v.x < min.x) min.x = v.x;
      if (v.y < min.y) min.y = v.y;
      if (v.z < min.z) min.z = v.z;
      if (v.x > max.x) max.x = v.x;
      if (v.y > max.y) max.y = v.y;
      if (v.z > max.z) max.z = v.z;
    }
    return {
      min: min,
      max: max,
      center: { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 },
      size: { x: max.x - min.x, y: max.y - min.y, z: max.z - min.z }
    };
  },
    // 3D CAMERA AND PROJECTION
  // Create an icosphere mesh with the given radius and subdivision level
  meshIcoSphere: function(r, subdiv) {
    if (r === undefined) r = 50;
    if (subdiv === undefined) subdiv = 1;
    if (subdiv < 0) subdiv = 0;
    if (subdiv > 4) subdiv = 4;
    var t = (1 + Math.sqrt(5)) / 2;
    var verts = [
      { x: -1, y: t, z: 0 }, { x: 1, y: t, z: 0 }, { x: -1, y: -t, z: 0 }, { x: 1, y: -t, z: 0 },
      { x: 0, y: -1, z: t }, { x: 0, y: 1, z: t }, { x: 0, y: -1, z: -t }, { x: 0, y: 1, z: -t },
      { x: t, y: 0, z: -1 }, { x: t, y: 0, z: 1 }, { x: -t, y: 0, z: -1 }, { x: -t, y: 0, z: 1 }
    ];
    var faces = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
    ];
    for (var s = 0; s < subdiv; s++) {
      var cache = {};
      var nf = [];
      var mid = function(a, b) {
        var key = a < b ? a + '_' + b : b + '_' + a;
        if (cache[key] !== undefined) return cache[key];
        var pa = verts[a], pb = verts[b];
        verts.push({ x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2, z: (pa.z + pb.z) / 2 });
        cache[key] = verts.length - 1;
        return verts.length - 1;
      };
      for (var i = 0; i < faces.length; i++) {
        var f = faces[i];
        var a = mid(f[0], f[1]);
        var b = mid(f[1], f[2]);
        var c = mid(f[2], f[0]);
        nf.push([f[0], a, c]);
        nf.push([f[1], b, a]);
        nf.push([f[2], c, b]);
        nf.push([a, b, c]);
      }
      faces = nf;
    }
    for (var j = 0; j < verts.length; j++) {
      var v = verts[j];
      var l = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) || 1;
      verts[j] = { x: (v.x / l) * r, y: (v.y / l) * r, z: (v.z / l) * r };
    }
    return { verts: verts, faces: faces };
  },
  // Create a capsule mesh standing on the Y axis with the given radius, cylinder height and segment counts
  meshCapsule: function(r, h, segs, rings) {
    if (r === undefined) r = 30;
    if (h === undefined) h = 60;
    if (segs === undefined) segs = 16;
    if (rings === undefined) rings = 8;
    var verts = [], faces = [];
    var hh = h / 2;
    var bands = 2 * rings + 1;
    for (var i = 0; i <= bands; i++) {
      var y, rr;
      if (i <= rings) {
        // Top hemisphere — from the top pole down to the upper equator
        var phi = (Math.PI / 2) * (i / rings);
        y = hh + r * Math.cos(phi);
        rr = r * Math.sin(phi);
      } else if (i === rings + 1) {
        // Cylinder body — lower equator
        y = -hh;
        rr = r;
      } else {
        // Bottom hemisphere — from the lower equator down to the bottom pole
        var phi2 = (Math.PI / 2) * ((i - rings - 1) / rings);
        y = -hh - r * Math.sin(phi2);
        rr = r * Math.cos(phi2);
      }
      for (var j = 0; j <= segs; j++) {
        var th = (2 * Math.PI * j) / segs;
        verts.push({ x: rr * Math.cos(th), y: y, z: rr * Math.sin(th) });
      }
    }
    for (var a = 0; a < bands; a++) {
      for (var b = 0; b < segs; b++) {
        var i0 = a * (segs + 1) + b, i1 = i0 + 1;
        var i2 = (a + 1) * (segs + 1) + b + 1, i3 = (a + 1) * (segs + 1) + b;
        faces.push([i0, i1, i2, i3]);
      }
    }
    return { verts: verts, faces: faces };
  },
  // Create a flat ring mesh in the XZ plane between an inner and an outer radius
  meshRing: function(rInner, rOuter, segs) {
    if (rInner === undefined) rInner = 20;
    if (rOuter === undefined) rOuter = 40;
    if (segs === undefined) segs = 24;
    var verts = [], faces = [];
    for (var j = 0; j <= segs; j++) {
      var th = (2 * Math.PI * j) / segs;
      verts.push({ x: Math.cos(th) * rInner, y: 0, z: Math.sin(th) * rInner });
    }
    for (var k = 0; k <= segs; k++) {
      var th2 = (2 * Math.PI * k) / segs;
      verts.push({ x: Math.cos(th2) * rOuter, y: 0, z: Math.sin(th2) * rOuter });
    }
    for (var s = 0; s < segs; s++) {
      faces.push([s, s + 1, segs + 2 + s, segs + 1 + s]);
    }
    return { verts: verts, faces: faces };
  },
  // Compute smooth per vertex normals by averaging the normals of the adjacent faces
  meshSmoothNormals: function(mesh) {
    var n = this.meshNormals(mesh).normals;
    var acc = [];
    var i, k;
    for (i = 0; i < mesh.verts.length; i++) acc.push({ x: 0, y: 0, z: 0 });
    for (i = 0; i < mesh.faces.length; i++) {
      var f = mesh.faces[i];
      var fn = n[i];
      for (k = 0; k < f.length; k++) {
        var vi = f[k];
        acc[vi].x += fn.x; acc[vi].y += fn.y; acc[vi].z += fn.z;
      }
    }
    var out = [];
    for (i = 0; i < acc.length; i++) {
      var l = Math.sqrt(acc[i].x * acc[i].x + acc[i].y * acc[i].y + acc[i].z * acc[i].z) || 1;
      out.push({ x: acc[i].x / l, y: acc[i].y / l, z: acc[i].z / l });
    }
    mesh.vertexNormals = out;
    return mesh;
  },
  // Flip the winding order and the normals of a mesh
  meshFlip: function(mesh) {
    var faces = [];
    var i;
    for (i = 0; i < mesh.faces.length; i++) faces.push(mesh.faces[i].slice().reverse());
    mesh.faces = faces;
    if (mesh.normals) {
      for (i = 0; i < mesh.normals.length; i++) {
        mesh.normals[i] = { x: -mesh.normals[i].x, y: -mesh.normals[i].y, z: -mesh.normals[i].z };
      }
    }
    if (mesh.vertexNormals) {
      for (i = 0; i < mesh.vertexNormals.length; i++) {
        mesh.vertexNormals[i] = { x: -mesh.vertexNormals[i].x, y: -mesh.vertexNormals[i].y, z: -mesh.vertexNormals[i].z };
      }
    }
    return mesh;
  },
  // Merge several meshes into a single mesh with shared vertex offsets
  meshMerge: function(meshes) {
    var verts = [], faces = [];
    for (var i = 0; i < meshes.length; i++) {
      var m = meshes[i];
      if (!m || !m.verts || !m.faces) continue;
      var off = verts.length;
      for (var k = 0; k < m.verts.length; k++) {
        verts.push({ x: m.verts[k].x, y: m.verts[k].y, z: m.verts[k].z });
      }
      for (var f = 0; f < m.faces.length; f++) {
        var face = [];
        for (var j = 0; j < m.faces[f].length; j++) face.push(m.faces[f][j] + off);
        faces.push(face);
      }
    }
    return { verts: verts, faces: faces };
  },
    // Create a 3D camera with position, target, field of view and clip planes
  camera3: function(opts) {
    opts = opts || {};
    var cam = {
      pos: opts.pos ? { x: opts.pos.x, y: opts.pos.y, z: opts.pos.z } : { x: 0, y: 0, z: 300 },
      target: opts.target ? { x: opts.target.x, y: opts.target.y, z: opts.target.z } : { x: 0, y: 0, z: 0 },
      up: opts.up ? { x: opts.up.x, y: opts.up.y, z: opts.up.z } : { x: 0, y: 1, z: 0 },
      fov: opts.fov !== undefined ? opts.fov : Math.PI / 3,
      near: opts.near !== undefined ? opts.near : 1,
      far: opts.far !== undefined ? opts.far : 5000,
      w: opts.w !== undefined ? opts.w : 0,
      h: opts.h !== undefined ? opts.h : 0,
      aspect: opts.aspect !== undefined ? opts.aspect : 0
    };
    if (opts.aspect !== undefined && opts.aspect > 0) cam._aspectLocked = true;
    this.camera3Update(cam);
    return cam;
  },
  // Recompute the view and projection matrices of a 3D camera
  camera3Update: function(cam) {
    if (!cam.w && this._el) cam.w = this._el.width;
    if (!cam.h && this._el) cam.h = this._el.height;
    if (!cam.w) cam.w = 800;
    if (!cam.h) cam.h = 600;
    // Follow the viewport aspect ratio, but respect an aspect ratio that was
    // set explicitly by the user.
    if (cam._aspectLocked !== true) {
      if (cam._aspectComputed === undefined) {
        // First update: keep an aspect ratio that was set by hand
        if (cam.aspect > 0) cam._aspectLocked = true;
        else cam.aspect = cam.w / cam.h;
      } else if (cam.aspect === cam._aspectComputed) {
        // The aspect ratio was ours, follow the new viewport size
        cam.aspect = cam.w / cam.h;
      } else {
        // The aspect ratio was changed by the user, keep it
        cam._aspectLocked = true;
      }
    }
    if (!cam.aspect) cam.aspect = cam.w / cam.h;
    cam._aspectComputed = cam.aspect;
    var fx = cam.target.x - cam.pos.x, fy = cam.target.y - cam.pos.y, fz = cam.target.z - cam.pos.z;
    var fl = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    cam.dist = fl;
    var sx = fy * cam.up.z - fz * cam.up.y, sy = fz * cam.up.x - fx * cam.up.z, sz = fx * cam.up.y - fy * cam.up.x;
    var sl = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1;
    cam.right = { x: sx / sl, y: sy / sl, z: sz / sl };
    cam.up = {
      x: cam.right.y * fz - cam.right.z * fy,
      y: cam.right.z * fx - cam.right.x * fz,
      z: cam.right.x * fy - cam.right.y * fx
    };
    cam.fwd = { x: fx, y: fy, z: fz };
    cam.view = this.mat4LookAt(cam.pos, cam.target, cam.up);
    cam.proj = this.mat4Perspective(cam.fov, cam.aspect, cam.near, cam.far);
    cam.vp = this.mat4Multiply(cam.proj, cam.view);
    return cam;
  },
  // Project a 3D world point into 2D screen coordinates using a camera
  project3: function(cam, p) {
    var c = this.mat4Apply(cam.vp, p);
    if (c.w <= 1e-6) return null;
    var depth = -this.mat4Apply(cam.view, p).z;
    if (depth <= 1e-6) return null;
    var tan = Math.tan(cam.fov / 2);
    return {
      x: (c.x / c.w * 0.5 + 0.5) * cam.w,
      y: (0.5 - c.y / c.w * 0.5) * cam.h,
      z: depth,
      scale: (cam.h / 2) / (depth * tan)
    };
  },
  // Build a world space picking ray from a screen position through a camera
  unproject3: function(cam, sx, sy) {
    var ndcX = sx / cam.w * 2 - 1;
    var ndcY = 1 - sy / cam.h * 2;
    var tan = Math.tan(cam.fov / 2);
    var vx = ndcX * tan * cam.aspect;
    var vy = ndcY * tan;
    var vz = -1;
    var dx = cam.right.x * vx + cam.up.x * vy - cam.fwd.x * vz;
    var dy = cam.right.y * vx + cam.up.y * vy - cam.fwd.y * vz;
    var dz = cam.right.z * vx + cam.up.z * vy - cam.fwd.z * vz;
    var len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    return {
      origin: { x: cam.pos.x, y: cam.pos.y, z: cam.pos.z },
      dir: { x: dx / len, y: dy / len, z: dz / len }
    };
  },
  // Point a 3D camera at a new world target and refresh its matrices
  lookAt3: function(cam, target) {
    cam.target = { x: target.x, y: target.y, z: target.z };
    return this.camera3Update(cam);
  },
  // Orbit a 3D camera around its target using yaw and pitch angles
  orbit3: function(cam, yaw, pitch, dist) {
    if (dist === undefined) dist = cam.dist || 300;
    var cp = Math.cos(pitch), sp = Math.sin(pitch);
    var cy = Math.cos(yaw), sy = Math.sin(yaw);
    cam.pos = {
      x: cam.target.x + dist * cp * sy,
      y: cam.target.y + dist * sp,
      z: cam.target.z + dist * cp * cy
    };
    return this.camera3Update(cam);
  },
    // 3D RENDERING AND LIGHTING
  // Frame a bounding box or a mesh with the camera and return the camera
  camera3Fit: function(cam, bounds, opts) {
    var b = bounds;
    if (b && b.verts && b.faces) b = this.meshBounds(b);
    if (!b || !b.min || !b.max) return cam;
    var min = b.min, max = b.max;
    var center = { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 };
    var radius = Math.sqrt(
      Math.pow(max.x - min.x, 2) + Math.pow(max.y - min.y, 2) + Math.pow(max.z - min.z, 2)
    ) / 2;
    if (!radius) radius = 1;
    var dir = opts && opts.dir ? this.v3Normalize(opts.dir) : this.v3Normalize(this.v3Sub(cam.pos, cam.target));
    if (!dir || (dir.x === 0 && dir.y === 0 && dir.z === 0)) dir = { x: 0, y: 0, z: 1 };
    // Make sure the aspect ratio and the matrices are current before framing
    this.camera3Update(cam);
    var aspect = cam.aspect > 0 ? cam.aspect : 1;
    var vFit = radius / Math.sin(cam.fov / 2);
    var hFov = 2 * Math.atan(Math.tan(cam.fov / 2) * aspect);
    var hFit = radius / Math.sin(hFov / 2);
    var margin = opts && opts.margin ? opts.margin : 1.15;
    var dist = Math.max(vFit, hFit) * margin;
    cam.target = { x: center.x, y: center.y, z: center.z };
    cam.pos = { x: center.x + dir.x * dist, y: center.y + dir.y * dist, z: center.z + dir.z * dist };
    return this.camera3Update(cam);
  },
  // Render a 3D mesh with lighting, backface culling and painter depth sorting
  draw3Mesh: function(mesh, cam, opts) {
    if (!this._check('draw3Mesh')) return this;
    if (!opts) opts = {};
    if (!mesh || !mesh.verts || !mesh.faces) return this;
    return this._draw3Paint(this._draw3Collect(mesh, cam, opts), opts);
  },
  // Internal: collect the visible faces of a mesh with their shaded color and depth
  _draw3Collect: function(mesh, cam, opts) {
    var o = opts || {};
    var normals = mesh.normals || this.meshNormals(mesh).normals;
    var fillValue = o.fill || '#8fb7ff';
    // A canvas gradient can be used as the base fill. It is combined with the
    // per face diffuse shading through the multiply blend mode.
    var isGradient = !!(fillValue && typeof fillValue === 'object' && typeof fillValue.addColorStop === 'function');
    var base = isGradient ? { r: 255, g: 255, b: 255, a: 1 } : this.parseColor(fillValue);
    var light = o.light || { x: -0.45, y: 0.72, z: -0.55 };
    var ldir = light.dir || light;
    var lint = light.intensity !== undefined ? light.intensity : 1;
    var l = this.v3Normalize(ldir);
    // The light colour tints every face
    var lightRGB = this.parseColor(light.color || '#ffffff');
    var ambient = o.ambient !== undefined ? o.ambient : 0.28;
    var backface = o.backface !== undefined ? o.backface : true;
    var fog = o.fog || null;
    var fogRGB = fog ? this.parseColor(fog.color || '#000000') : null;
    var fogNear = fog && fog.near !== undefined ? fog.near : 50;
    var fogFar = fog && fog.far !== undefined ? fog.far : 1200;
    var stroke = o.stroke || null;
    var weight = o.weight !== undefined ? o.weight : 1;
    var alpha = o.alpha !== undefined ? o.alpha : 1;
    var camPos = cam.pos;
    var out = [];
    for (var i = 0; i < mesh.faces.length; i++) {
      var idx = mesh.faces[i];
      var n = idx.length;
      var pts = [];
      var cx = 0, cy = 0, cz = 0;
      for (var k = 0; k < n; k++) {
        var p = mesh.verts[idx[k]];
        pts.push(p);
        cx += p.x; cy += p.y; cz += p.z;
      }
      cx /= n; cy /= n; cz /= n;
      var nm = normals[i];
      if (backface && nm.x * (cx - camPos.x) + nm.y * (cy - camPos.y) + nm.z * (cz - camPos.z) > 0) continue;
      var lam = Math.max(0, nm.x * l.x + nm.y * l.y + nm.z * l.z) * lint;
      var shade = Math.max(0, Math.min(1, ambient + (1 - ambient) * lam));
      var rr = Math.round(base.r * (lightRGB.r / 255) * shade);
      var gg = Math.round(base.g * (lightRGB.g / 255) * shade);
      var bb = Math.round(base.b * (lightRGB.b / 255) * shade);
      var cp = [];
      for (k = 0; k < n; k++) cp.push(this.mat4Apply(cam.vp, pts[k]));
      var poly = [];
      for (k = 0; k < n; k++) {
        var A = cp[k], B = cp[(k + 1) % n];
        var ain = A.w > 1e-6, bin = B.w > 1e-6;
        if (ain) poly.push(A);
        if (ain !== bin) {
          var tt = (1e-6 - A.w) / (B.w - A.w);
          poly.push({ x: A.x + (B.x - A.x) * tt, y: A.y + (B.y - A.y) * tt, z: A.z + (B.z - A.z) * tt, w: 1e-6 });
        }
      }
      if (poly.length < 3) continue;
      var scr = [];
      for (k = 0; k < poly.length; k++) {
        var c = poly[k];
        var iw = 1 / c.w;
        scr.push([(c.x * iw * 0.5 + 0.5) * cam.w, (0.5 - c.y * iw * 0.5) * cam.h]);
      }
      var depth = 0;
      for (k = 0; k < n; k++) depth += -this.mat4Apply(cam.view, pts[k]).z;
      depth /= n;
      var ft = 0;
      if (fog) {
        ft = (depth - fogNear) / (fogFar - fogNear);
        ft = Math.max(0, Math.min(1, ft));
        rr = Math.round(rr + (fogRGB.r - rr) * ft);
        gg = Math.round(gg + (fogRGB.g - gg) * ft);
        bb = Math.round(bb + (fogRGB.b - bb) * ft);
      }
      out.push({
        pts: scr,
        color: this.rgba(rr, gg, bb, base.a),
        depth: depth,
        fog: ft,
        grad: isGradient ? fillValue : null,
        fogColor: fogRGB ? this.rgba(fogRGB.r, fogRGB.g, fogRGB.b, 1) : null,
        stroke: stroke,
        weight: weight,
        alpha: alpha
      });
    }
    return out;
  },
  // Internal: sort and paint a list of collected 3D faces
  _draw3Paint: function(faces, opts) {
    var o = opts || {};
    var doSort = o.sort !== undefined ? o.sort : true;
    if (doSort) faces.sort(function(a, b) { return b.depth - a.depth; });
    for (var i = 0; i < faces.length; i++) {
      var face = faces[i];
      if (!face.grad) {
        this.polygon(face.pts, { fill: face.color, stroke: face.stroke, weight: face.weight, alpha: face.alpha });
        continue;
      }
      // Gradient fill: paint the gradient, multiply it with the diffuse shade
      // and finally blend the fog colour over it.
      this._ctx.save();
      this._ctx.globalCompositeOperation = 'source-over';
      this.polygon(face.pts, { fill: face.grad, alpha: face.alpha });
      this._ctx.globalCompositeOperation = 'multiply';
      this.polygon(face.pts, { fill: face.color, alpha: 1 });
      this._ctx.globalCompositeOperation = 'source-over';
      if (face.fog > 0 && face.fogColor) {
        this.polygon(face.pts, { fill: face.fogColor, alpha: face.fog });
      }
      this._ctx.restore();
      if (face.stroke && face.stroke !== 'transparent') {
        this.polygon(face.pts, { fill: 'transparent', stroke: face.stroke, weight: face.weight, alpha: face.alpha });
      }
    }
    return this;
  },
  // Render several 3D meshes with one global depth sort across all of their faces
  draw3Meshes: function(meshes, cam, opts) {
    if (!this._check('draw3Meshes')) return this;
    if (!opts) opts = {};
    if (!meshes || !meshes.length) return this;
    var all = [];
    for (var i = 0; i < meshes.length; i++) {
      var item = meshes[i];
      var m = item && item.mesh ? item.mesh : item;
      if (!m || !m.verts || !m.faces) continue;
      var o = opts;
      if (item && item.mesh) {
        // A scene entry may override the shared options for its own mesh
        o = {};
        for (var k in opts) if (Object.prototype.hasOwnProperty.call(opts, k)) o[k] = opts[k];
        for (var k2 in item) if (Object.prototype.hasOwnProperty.call(item, k2) && k2 !== 'mesh') o[k2] = item[k2];
      }
      var faces = this._draw3Collect(m, cam, o);
      for (var f = 0; f < faces.length; f++) all.push(faces[f]);
    }
    return this._draw3Paint(all, opts);
  },
  // Render the wireframe edges of a 3D mesh through a camera
  draw3Wire: function(mesh, cam, opts) {
    if (!this._check('draw3Wire')) return this;
    if (!opts) opts = {};
    if (!mesh || !mesh.verts || !mesh.faces) return this;
    var stroke = opts.stroke || opts.color || '#8fb7ff';
    var weight = opts.weight !== undefined ? opts.weight : 1;
    var alpha = opts.alpha !== undefined ? opts.alpha : 1;
    var seen = {};
    var edges = [];
    for (var i = 0; i < mesh.faces.length; i++) {
      var f = mesh.faces[i];
      for (var k = 0; k < f.length; k++) {
        var a = f[k], b = f[(k + 1) % f.length];
        var key = a < b ? a + '_' + b : b + '_' + a;
        if (seen[key]) continue;
        seen[key] = true;
        edges.push([a, b]);
      }
    }
    this._applyStyle({ stroke: stroke, weight: weight, alpha: alpha });
    this._ctx.beginPath();
    for (i = 0; i < edges.length; i++) {
      var p0 = this.project3(cam, mesh.verts[edges[i][0]]);
      var p1 = this.project3(cam, mesh.verts[edges[i][1]]);
      if (!p0 || !p1) continue;
      this._ctx.moveTo(p0.x, p0.y);
      this._ctx.lineTo(p1.x, p1.y);
    }
    this._ctx.stroke();
    return this;
  },
  // Render an axis aligned 3D box at a world position with a camera
  draw3Box: function(x, y, z, w, h, d, cam, opts) {
    var m = this.meshBox(w, h, d);
    for (var i = 0; i < m.verts.length; i++) { m.verts[i].x += x; m.verts[i].y += y; m.verts[i].z += z; }
    return this.draw3Mesh(m, cam, opts);
  },
  // Render a 3D sphere at a world position with a camera
  draw3Sphere: function(x, y, z, r, cam, opts) {
    var o = opts || {};
    var m = this.meshSphere(r, o.segs, o.rings);
    for (var i = 0; i < m.verts.length; i++) { m.verts[i].x += x; m.verts[i].y += y; m.verts[i].z += z; }
    return this.draw3Mesh(m, cam, opts);
  },
  // Render a 3D cylinder at a world position with a camera
  draw3Cylinder: function(x, y, z, r, h, cam, opts) {
    var o = opts || {};
    var m = this.meshCylinder(r, h, o.segs);
    for (var i = 0; i < m.verts.length; i++) { m.verts[i].x += x; m.verts[i].y += y; m.verts[i].z += z; }
    return this.draw3Mesh(m, cam, opts);
  },
  // Draw a line between two 3D world points projected through a camera
  draw3Line3: function(a, b, cam, opts) {
    if (!this._check('draw3Line3')) return this;
    if (!opts) opts = {};
    var pa = this.project3(cam, a), pb = this.project3(cam, b);
    if (!pa || !pb) return this;
    return this.line(pa.x, pa.y, pb.x, pb.y, {
      stroke: opts.stroke || opts.color || '#8fb7ff',
      weight: opts.weight !== undefined ? opts.weight : 1,
      alpha: opts.alpha !== undefined ? opts.alpha : 1
    });
  },
  // Draw a flat ground grid on the XZ plane projected through a camera
  draw3Grid3: function(cam, opts) {
    if (!this._check('draw3Grid3')) return this;
    if (!opts) opts = {};
    var size = opts.size !== undefined ? opts.size : 400;
    var step = opts.step !== undefined ? opts.step : 50;
    var y = opts.y !== undefined ? opts.y : 0;
    var half = size / 2;
    var col = opts.stroke || opts.color || 'rgba(120,150,210,0.45)';
    var i;
    for (i = -half; i <= half; i += step) {
      this.draw3Line3({ x: i, y: y, z: -half }, { x: i, y: y, z: half }, cam, { stroke: col, weight: opts.weight });
      this.draw3Line3({ x: -half, y: y, z: i }, { x: half, y: y, z: i }, cam, { stroke: col, weight: opts.weight });
    }
    return this;
  },
  // Draw a red, green and blue 3D axis gizmo through a camera
  draw3Axes3: function(cam, opts) {
    if (!this._check('draw3Axes3')) return this;
    if (!opts) opts = {};
    var len = opts.len !== undefined ? opts.len : 120;
    var o = { x: opts.x || 0, y: opts.y || 0, z: opts.z || 0 };
    this.draw3Line3(o, { x: o.x + len, y: o.y, z: o.z }, cam, { stroke: '#ff4d6d', weight: 2 });
    this.draw3Line3(o, { x: o.x, y: o.y + len, z: o.z }, cam, { stroke: '#4ade80', weight: 2 });
    this.draw3Line3(o, { x: o.x, y: o.y, z: o.z + len }, cam, { stroke: '#60a5fa', weight: 2 });
    return this;
  },
  // Draw text anchored to a 3D world position projected through a camera
  draw3Text3: function(txt, x, y, z, cam, opts) {
    if (!this._check('draw3Text3')) return this;
    if (!opts) opts = {};
    var p = this.project3(cam, { x: x, y: y, z: z });
    if (!p) return this;
    return this.text(txt, p.x, p.y, {
      fill: opts.fill || opts.color || '#ffffff',
      font: opts.font,
      align: opts.align,
      baseline: opts.baseline,
      alpha: opts.alpha
    });
  },
  // Draw an image as a camera facing billboard at a 3D world position
  draw3Sprite3: function(img, x, y, z, cam, opts) {
    if (!this._check('draw3Sprite3')) return this;
    if (!opts) opts = {};
    var p = this.project3(cam, { x: x, y: y, z: z });
    if (!p) return this;
    var sw = opts.w !== undefined ? opts.w : 24;
    var sh = opts.h !== undefined ? opts.h : sw;
    return this.image(img, p.x, p.y, sw * p.scale, sh * p.scale);
  },
  // Compute a shaded color for a surface normal lit by a directional light
  shade3: function(normal, light, color, ambient) {
    if (ambient === undefined) ambient = 0.28;
    var l = this.v3Normalize(light.dir || light);
    var n = this.v3Normalize(normal);
    var lam = Math.max(0, n.x * l.x + n.y * l.y + n.z * l.z) * (light.intensity !== undefined ? light.intensity : 1);
    var k = Math.max(0, Math.min(1, ambient + (1 - ambient) * lam));
    var c = this.parseColor(color);
    // The light colour tints the surface before the diffuse factor is applied
    var lc = this.parseColor(light.color || '#ffffff');
    return this.rgba(
      Math.round(c.r * (lc.r / 255) * k),
      Math.round(c.g * (lc.g / 255) * k),
      Math.round(c.b * (lc.b / 255) * k),
      c.a
    );
  },
  // Create a directional light description with a direction, color and intensity
  light3: function(dir, color, intensity) {
    return {
      dir: this.v3Normalize(dir),
      color: color || '#ffffff',
      intensity: intensity !== undefined ? intensity : 1
    };
  },
  // Blend a color toward a fog color based on depth between the near and far planes
  fog3: function(color, depth, near, far, fogColor) {
    if (near === undefined) near = 50;
    if (far === undefined) far = 1200;
    var t = far === near ? 0 : (depth - near) / (far - near);
    t = Math.max(0, Math.min(1, t));
    return this.mixColors(color, fogColor || '#000000', t);
  },
  // Compute a Blinn-Phong specular highlight factor for a normal, a light and a view direction
  specular3: function(normal, light, view, shininess) {
    if (shininess === undefined) shininess = 32;
    var n = this.v3Normalize(normal);
    var l = this.v3Normalize(light && light.dir ? light.dir : light);
    var v = this.v3Normalize(view);
    var h = this.v3Normalize({ x: l.x + v.x, y: l.y + v.y, z: l.z + v.z });
    var d = Math.max(0, n.x * h.x + n.y * h.y + n.z * h.z);
    return Math.pow(d, shininess);
  },
    // 3D RAYCASTING AND COLLISION
  // Cast a 3D ray against an axis aligned box and return the nearest hit
  ray3Box: function(origin, dir, min, max) {
    var tmin = -Infinity, tmax = Infinity;
    var axis = -1, sign = 1;
    var o = [origin.x, origin.y, origin.z];
    var d = [dir.x, dir.y, dir.z];
    var mn = [min.x, min.y, min.z];
    var mx = [max.x, max.y, max.z];
    for (var i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) {
        if (o[i] < mn[i] || o[i] > mx[i]) return null;
        continue;
      }
      var inv = 1 / d[i];
      var t1 = (mn[i] - o[i]) * inv;
      var t2 = (mx[i] - o[i]) * inv;
      var s = -1;
      if (t1 > t2) { var tmp = t1; t1 = t2; t2 = tmp; s = 1; }
      if (t1 > tmin) { tmin = t1; axis = i; sign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
    if (tmax < 0) return null;
    var t = tmin >= 0 ? tmin : tmax;
    var n = { x: 0, y: 0, z: 0 };
    if (axis === 0) n.x = sign;
    else if (axis === 1) n.y = sign;
    else if (axis === 2) n.z = sign;
    return {
      t: t,
      point: { x: origin.x + dir.x * t, y: origin.y + dir.y * t, z: origin.z + dir.z * t },
      normal: n
    };
  },
  // Cast a 3D ray against a sphere and return the nearest hit
  ray3Sphere: function(origin, dir, center, r) {
    var ox = origin.x - center.x, oy = origin.y - center.y, oz = origin.z - center.z;
    var a = dir.x * dir.x + dir.y * dir.y + dir.z * dir.z;
    var b = 2 * (ox * dir.x + oy * dir.y + oz * dir.z);
    var c = ox * ox + oy * oy + oz * oz - r * r;
    var disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    var sq = Math.sqrt(disc);
    var t = (-b - sq) / (2 * a);
    if (t < 0) t = (-b + sq) / (2 * a);
    if (t < 0) return null;
    var px = origin.x + dir.x * t, py = origin.y + dir.y * t, pz = origin.z + dir.z * t;
    return {
      t: t,
      point: { x: px, y: py, z: pz },
      normal: { x: (px - center.x) / r, y: (py - center.y) / r, z: (pz - center.z) / r }
    };
  },
  // Cast a 3D ray against a horizontal plane at height y and return the hit
  ray3Plane: function(origin, dir, y) {
    if (Math.abs(dir.y) < 1e-9) return null;
    var t = (y - origin.y) / dir.y;
    if (t < 0) return null;
    return {
      t: t,
      point: { x: origin.x + dir.x * t, y: y, z: origin.z + dir.z * t },
      normal: { x: 0, y: dir.y > 0 ? -1 : 1, z: 0 }
    };
  },
  // Cast a 3D ray against a triangle using the Moller Trumbore algorithm
  ray3Triangle: function(origin, dir, a, b, c) {
    var e1 = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    var e2 = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
    var pv = this.v3Cross(dir, e2);
    var det = this.v3Dot(e1, pv);
    if (Math.abs(det) < 1e-9) return null;
    var inv = 1 / det;
    var tv = { x: origin.x - a.x, y: origin.y - a.y, z: origin.z - a.z };
    var u = this.v3Dot(tv, pv) * inv;
    if (u < 0 || u > 1) return null;
    var qv = this.v3Cross(tv, e1);
    var v = this.v3Dot(dir, qv) * inv;
    if (v < 0 || u + v > 1) return null;
    var t = this.v3Dot(e2, qv) * inv;
    if (t < 0) return null;
    return {
      t: t,
      point: { x: origin.x + dir.x * t, y: origin.y + dir.y * t, z: origin.z + dir.z * t },
      u: u,
      v: v
    };
  },
  // Cast a 3D ray against every face of a mesh and return the nearest hit
  ray3Mesh: function(origin, dir, mesh) {
    var best = null;
    for (var i = 0; i < mesh.faces.length; i++) {
      var f = mesh.faces[i];
      for (var k = 1; k < f.length - 1; k++) {
        var hit = this.ray3Triangle(origin, dir, mesh.verts[f[0]], mesh.verts[f[k]], mesh.verts[f[k + 1]]);
        if (hit && (!best || hit.t < best.t)) {
          best = { t: hit.t, point: hit.point, face: i, u: hit.u, v: hit.v };
        }
      }
    }
    return best;
  },
  // Cast a 3D ray against a list of meshes and return the nearest hit with its mesh index
  ray3Scene: function(origin, dir, meshes) {
    var best = null;
    for (var i = 0; i < meshes.length; i++) {
      var item = meshes[i];
      var m = item && item.mesh ? item.mesh : item;
      if (!m || !m.faces) continue;
      var hit = this.ray3Mesh(origin, dir, m);
      if (hit && (!best || hit.t < best.t)) {
        best = { t: hit.t, point: hit.point, face: hit.face, u: hit.u, v: hit.v, mesh: i, object: m };
      }
    }
    return best;
  }
};
// Make DRAW available globally in browser environments
if (typeof window !== 'undefined') window.DRAW = DRAW;
// Export for CommonJS module environments
if (typeof module !== 'undefined') module.exports = DRAW;