/* ============================================================================
   TACTILE KIT — Zero-Dependency 7-Style Tactile Design System Runtime
   Exposes window.TactileKit.init(options) & window.TactileKit.toast(msg, tone)
   ============================================================================ */
(function () {
  'use strict';

  var VALID_STYLES = ['basic', 'clear', 'paper', 'journal', 'neon', 'terminal', 'glass'];
  var VALID_MODES = ['system', 'light', 'dark'];
  var VALID_MOTIONS = ['full', 'subtle', 'off'];

  var STYLE_LABELS = {
    basic: 'Basic',
    clear: 'Clear',
    paper: 'Paper',
    journal: 'Journal',
    neon: 'Neon',
    terminal: 'Terminal',
    glass: 'Glass'
  };

  var STYLE_PRESETS = {
    basic:    { indicator: 'liquid-pill',       physics: 'spring-rail',     tilt: false, stagger: true,  slide: true  },
    clear:    { indicator: 'clear-frame',       physics: 'none',            tilt: false, stagger: false, slide: false },
    paper:    { indicator: 'paper-highlighter', physics: 'heavy-hinge',     tilt: false, stagger: true,  slide: true  },
    journal:  { indicator: 'journal-ink',       physics: 'page-turn',       tilt: false, stagger: false, slide: true  },
    neon:     { indicator: 'world-portal',      physics: 'split-flap',      tilt: true,  stagger: true,  slide: true  },
    terminal: { indicator: 'terminal-cursor',   physics: 'terminal-stdout', tilt: false, stagger: false, slide: true  },
    glass:    { indicator: 'liquid-pill',       physics: 'spatial-depth',   tilt: true,  stagger: true,  slide: true  }
  };

  var WORLD_SPECS = [
    { color: '#10b981', soft: 'rgba(16, 185, 129, 0.16)', glow: 'rgba(16, 185, 129, 0.55)', w: 13, h: 13, rot: 0  },
    { color: '#22d3ee', soft: 'rgba(34, 211, 238, 0.16)', glow: 'rgba(34, 211, 238, 0.62)', w: 11, h: 11, rot: 45 },
    { color: '#f59e0b', soft: 'rgba(245, 158, 11, 0.16)', glow: 'rgba(245, 158, 11, 0.55)', w: 12, h: 12, rot: 0  },
    { color: '#a78bfa', soft: 'rgba(167, 139, 250, 0.16)', glow: 'rgba(167, 139, 250, 0.58)', w: 15, h: 10, rot: 0  }
  ];

  var ACCENT_PRESETS = [
    { id: 'teal',   name: 'Teal',   hex: '#14b8a6' },
    { id: 'blue',   name: 'Blue',   hex: '#3b82f6' },
    { id: 'violet', name: 'Violet', hex: '#8b5cf6' },
    { id: 'pink',   name: 'Pink',   hex: '#ec4899' },
    { id: 'red',    name: 'Red',    hex: '#ef4444' },
    { id: 'orange', name: 'Orange', hex: '#f97316' },
    { id: 'green',  name: 'Green',  hex: '#22c55e' }
  ];

  var ACCENT_THEMES = {
    'basic-light':    { dark: false, text: '#0f172a', bs: '#cbd5e1', bgs: ['#e9edf2', '#dfe4eb', '#ffffff'] },
    'basic-dark':     { dark: true,  text: '#f1f5f9', bs: '#334155', bgs: ['#000000', '#090b0e', '#0c0f14', '#121720'] },
    'clear-light':    { dark: false, text: '#020617', bs: '#1e293b', bgs: ['#ffffff', '#f1f5f9'] },
    'clear-dark':     { dark: true,  text: '#ffffff', bs: '#cbd5e1', bgs: ['#000000', '#0a0f18', '#0b1019', '#111827'] },
    'paper-light':    { dark: false, text: '#27211b', muted: '#54483c', bs: '#8d7b64', bgs: ['#f4efe6', '#ebe4d7', '#fdfbf7', '#fffdf9'] },
    'paper-dark':     { dark: true,  text: '#f3ece1', muted: '#c2b4a3', bs: '#665848', bgs: ['#0c0b09', '#14120f', '#171411', '#1e1a16'] },
    'journal-light':  { dark: false, text: '#1c1917', bs: '#a8a296', bgs: ['#faf9f5', '#f2f0e9', '#ffffff'] },
    'journal-dark':   { dark: true,  text: '#f3f0e8', bs: '#39507f', bgs: ['#0b1120', '#0f172a', '#111c33', '#162442'] },
    'neon-light':     { dark: false, text: '#101228', bs: '#b4bef7', bgs: ['#f3f5ff', '#e9ecff', '#ffffff'] },
    'neon-dark':      { dark: true,  text: '#eef2ff', bs: '#2e385c', bgs: ['#000000', '#06070d', '#090b12', '#0f1320'] },
    'terminal-light': { dark: false, text: '#073642', bs: '#15803d', bgs: ['#fdf6e3', '#f4ecd6', '#fffdf5'] },
    'terminal-dark':  { dark: true,  text: '#dcfce7', bs: '#22c55e', bgs: ['#000000', '#040905', '#050c07', '#08140b'] },
    'glass-light':    { dark: false, text: '#0c1424', muted: '#2d3c52', bs: '#94a3b8', bgs: ['#dce4f0', '#e4ebf5', '#eef3fa', '#f4f7fc', '#ffffff'] },
    'glass-dark':     { dark: true,  text: '#f8fafc', muted: '#cbd5e1', bs: '#475569', bgs: ['#000000', '#0b101b', '#101726', '#172033', '#1e293b'] }
  };

  var BRAILLE_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

  /* ==========================================================================
     CONTRAST-CHECKED ACCENT ENGINE
     ========================================================================== */
  var AccentEngine = (function () {
    var WHITE = [255, 255, 255], BLACK = [0, 0, 0], TINTS = [0, 0.12, 0.22];
    var cache = {};
    var styleEl = null;

    function isHex(v) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); }
    function hexToRgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    function rnd(c) { return c.map(function (v) { return Math.round(Math.max(0, Math.min(255, v))); }); }
    function toHex(c) { return '#' + rnd(c).map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
    function chan(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    function lum(c) { return 0.2126 * chan(c[0]) + 0.7152 * chan(c[1]) + 0.0722 * chan(c[2]); }
    function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
    function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    function rgba(c, a) { return 'rgba(' + rnd(c).join(', ') + ', ' + a + ')'; }

    function hueRotate(c, deg) {
      var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
      var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, h = 0, s = 0, d = max - min;
      if (d) {
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        h /= 6;
      }
      h = (h + deg / 360) % 1;
      function f(p, q, t) {
        if (t < 0) t += 1; if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      }
      if (!s) return [l * 255, l * 255, l * 255];
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
      return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
    }

    function worstContrast(c, th) {
      var worst = 99;
      th.bgs.forEach(function (hex) {
        var bg = hexToRgb(hex);
        TINTS.forEach(function (a) { worst = Math.min(worst, contrast(c, rnd(mix(bg, c, a)))); });
      });
      return worst;
    }

    function textSafe(raw, th, target) {
      var goal = th.dark ? WHITE : BLACK;
      for (var i = 0; i <= 100; i++) {
        var c = rnd(mix(raw, goal, i / 100));
        if (worstContrast(c, th) >= target) return c;
      }
      return goal;
    }

    function onColor(colours) {
      var w = 99, b = 99;
      colours.forEach(function (c) { w = Math.min(w, contrast(WHITE, c)); b = Math.min(b, contrast(BLACK, c)); });
      return w >= b ? '#ffffff' : '#000000';
    }

    function hlAlpha(raw, th, ink) {
      var inks = [hexToRgb(th.text), hexToRgb(th.muted || th.text), ink];
      for (var a = 0.5; a > 0.05; a -= 0.02) {
        var ok = th.bgs.every(function (hex) {
          var under = rnd(mix(hexToRgb(hex), raw, a));
          return inks.every(function (c) { return contrast(c, under) >= 4.8; });
        });
        if (ok) return Math.round(a * 100) / 100;
      }
      return 0.05;
    }

    function derive(hex, key) {
      var id = hex + '|' + key;
      if (cache[id]) return cache[id];
      var th = ACCENT_THEMES[key];
      var style = key.split('-')[0];
      var raw = hexToRgb(hex);
      var target = style === 'clear' ? 7.2 : 4.7;
      var A = textSafe(raw, th, target);
      var raw2 = style === 'neon' ? hueRotate(raw, 55) : mix(raw, WHITE, 0.3);
      var A2 = textSafe(rnd(raw2), th, target);
      var d = {
        accent: toHex(A), accent2: toHex(A2), on: onColor([A, A2]),
        soft: rgba(A, th.dark ? 0.18 : 0.12), glow: rgba(A, 0.45),
        hl: rgba(raw, hlAlpha(raw, th, A)), A: A, A2: A2, th: th
      };
      cache[id] = d;
      return d;
    }

    function buildCss(hex) {
      var out = [];
      Object.keys(ACCENT_THEMES).forEach(function (key) {
        var d = derive(hex, key);
        var parts = key.split('-'), s = parts[0], m = parts[1];
        var A = d.A, A2 = d.A2, th = d.th;
        var v = [
          '--accent: ' + d.accent,
          '--accent-2: ' + d.accent2,
          '--accent-soft: ' + d.soft,
          '--accent-text: ' + d.on,
          '--pill-bg: ' + (s === 'neon' ? 'linear-gradient(135deg, ' + rgba(A, 0.2) + ', ' + rgba(A2, 0.2) + ')' : rgba(A, 0.16)),
          '--pill-glow: ' + d.glow,
          '--pill-text: ' + (s === 'clear' ? th.text : d.accent),
          '--glow-color: ' + rgba(A, 0.16),
          '--glow-color-2: ' + rgba(A2, 0.14),
          '--glow-border: ' + rgba(A, 0.6),
          '--accent-hl: ' + d.hl,
          '--accent-grid: ' + rgba(A, m === 'dark' ? 0.05 : 0.06),
          '--accent-scan: ' + rgba(A, 0.03)
        ];
        if (s === 'journal') v.push('--border-strong: ' + toHex(mix(hexToRgb(th.bs), A, 0.5)));
        if (s === 'terminal') {
          v.push('--border-strong: ' + d.accent);
          v.push('--text-muted: ' + toHex(textSafe(hexToRgb(hex), th, 7.2)));
          v.push('--text-soft: ' + d.accent);
        }
        if (s === 'glass') {
          var rawC = hexToRgb(hex);
          var deepBase = [9, 14, 26];
          var botBase = [7, 11, 20];
          var slabTop = deepBase;
          for (var gi = 12; gi <= 100; gi++) {
            var cand = rnd(mix(rawC, deepBase, gi / 100));
            if (contrast(WHITE, cand) >= 6.2) { slabTop = cand; break; }
          }
          var slabMid = rnd(mix(slabTop, botBase, 0.36));
          var slabBot = rnd(mix(rawC, botBase, 0.86));
          if (contrast([226, 232, 240], slabBot) < 9.0) slabBot = botBase;
          v.push('--glass-slab-top: ' + toHex(slabTop));
          v.push('--glass-slab-mid: ' + toHex(slabMid));
          v.push('--glass-slab-bot: ' + toHex(slabBot));
          v.push('--glass-room-tint: ' + rgba(rawC, m === 'dark' ? 0.22 : 0.30));
          v.push('--pill-bg: ' + (m === 'dark' ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.94)'));
          v.push('--pill-text: ' + (m === 'dark' ? '#ffffff' : d.accent));
        }
        out.push('html[data-accent][data-style="' + s + '"][data-resolved-mode="' + m + '"] {\n  ' + v.join(';\n  ') + ';\n}');
      });
      return out.join('\n');
    }

    function presetById(id) {
      for (var i = 0; i < ACCENT_PRESETS.length; i++) if (ACCENT_PRESETS[i].id === id) return ACCENT_PRESETS[i];
      return null;
    }

    function normalise(val) {
      if (val === 'auto' || presetById(val)) return val;
      if (isHex(val)) return val.toLowerCase();
      return 'auto';
    }

    function hexOf(val) {
      var p = presetById(val);
      return p ? p.hex : (isHex(val) ? val : null);
    }

    function apply(val) {
      val = normalise(val);
      if (!styleEl) {
        styleEl = document.getElementById('tactileAccentTokens');
        if (!styleEl) {
          styleEl = document.createElement('style');
          styleEl.id = 'tactileAccentTokens';
          document.head.appendChild(styleEl);
        }
      }
      var hex = hexOf(val);
      if (!hex) {
        document.documentElement.removeAttribute('data-accent');
        styleEl.textContent = '';
      } else {
        styleEl.textContent = buildCss(hex);
        document.documentElement.setAttribute('data-accent', presetById(val) ? val : 'custom');
      }
      return val;
    }

    function worldTint(val, style, resolvedMode) {
      var hex = hexOf(val);
      if (!hex) return null;
      var key = style + '-' + resolvedMode;
      if (!ACCENT_THEMES[key]) return null;
      var d = derive(hex, key);
      return { color: d.accent, soft: rgba(d.A, 0.16), glow: rgba(d.A, 0.55) };
    }

    return {
      apply: apply,
      normalise: normalise,
      hexOf: hexOf,
      worldTint: worldTint,
      onColor: function (hex) { return onColor([hexToRgb(hex)]); },
      labelOf: function (v) {
        if (v === 'auto') return 'Auto';
        var p = presetById(v);
        return p ? p.name : 'Custom ' + v;
      }
    };
  })();

  /* ==========================================================================
     STATE & CORE RUNTIME
     ========================================================================== */
  var root = document.documentElement;
  var osReducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var osDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  var cfg = {
    storagePrefix: 'tactile-',
    defaultStyle: 'basic',
    defaultMode: 'system',
    defaultMotion: 'full',
    defaultSound: 'off',
    defaultAccent: 'auto',
    styles: VALID_STYLES.slice(),
    includeAccent: true,
    onStyleChange: null,
    onModeChange: null,
    onTabChange: null
  };

  var state = {
    style: 'basic',
    mode: 'system',
    resolvedMode: 'light',
    motion: 'full',
    sound: false,
    accent: 'auto',
    lastCustomAccent: null
  };

  var initialized = false;
  var activeTransition = null;
  var activeTransitionApplied = false;
  var pendingStyle = null;
  var pendingMode = null;
  var toastRegion = null;
  var themeToast = null;
  var accentFadeTimer = 0;

  /* Audio Engine */
  var audioCtx = null;
  var cachedNoiseBuffer = null;

  function getAudioContext() {
    if (!state.sound) return null;
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
    return audioCtx;
  }

  function getNoiseBuffer(ctx) {
    if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) return cachedNoiseBuffer;
    var len = Math.floor(ctx.sampleRate * 0.04);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    cachedNoiseBuffer = buf;
    return buf;
  }

  function jitterPitch(freq) { return freq * (0.95 + Math.random() * 0.10); }

  function playClickSound() {
    var ctx = getAudioContext();
    if (!ctx) return;
    var now = ctx.currentTime;
    var style = state.style;

    if (style === 'paper' || style === 'journal') {
      var noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);
      var bpf = ctx.createBiquadFilter();
      bpf.type = 'bandpass';
      bpf.frequency.setValueAtTime(jitterPitch(style === 'paper' ? 1280 : 1080), now);
      bpf.Q.setValueAtTime(1.8, now);
      var gain = ctx.createGain();
      gain.gain.setValueAtTime(0.038, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
      noise.connect(bpf); bpf.connect(gain); gain.connect(ctx.destination);
      noise.start(now); noise.stop(now + 0.022);
      return;
    }

    if (style === 'terminal') {
      var tn = ctx.createBufferSource();
      tn.buffer = getNoiseBuffer(ctx);
      var tbpf = ctx.createBiquadFilter();
      tbpf.type = 'bandpass';
      tbpf.frequency.setValueAtTime(jitterPitch(3400), now);
      tbpf.Q.setValueAtTime(1.4, now);
      var tg = ctx.createGain();
      tg.gain.setValueAtTime(0.068, now);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);
      tn.connect(tbpf); tbpf.connect(tg); tg.connect(ctx.destination);
      tn.start(now); tn.stop(now + 0.016);

      var sp = ctx.createOscillator();
      sp.type = 'triangle';
      sp.frequency.setValueAtTime(jitterPitch(2100), now);
      sp.frequency.exponentialRampToValueAtTime(jitterPitch(420), now + 0.016);
      var pg = ctx.createGain();
      pg.gain.setValueAtTime(0.04, now);
      pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
      sp.connect(pg); pg.connect(ctx.destination);
      sp.start(now); sp.stop(now + 0.02);
      return;
    }

    if (style === 'neon') {
      var chirp = ctx.createOscillator();
      chirp.type = 'sine';
      chirp.frequency.setValueAtTime(jitterPitch(860), now);
      chirp.frequency.exponentialRampToValueAtTime(jitterPitch(1340), now + 0.018);
      var cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, now);
      cg.gain.linearRampToValueAtTime(0.028, now + 0.003);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
      chirp.connect(cg); cg.connect(ctx.destination);
      chirp.start(now); chirp.stop(now + 0.024);

      var sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(jitterPitch(145), now);
      sub.frequency.exponentialRampToValueAtTime(jitterPitch(62), now + 0.02);
      var sg = ctx.createGain();
      sg.gain.setValueAtTime(0.042, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
      sub.connect(sg); sg.connect(ctx.destination);
      sub.start(now); sub.stop(now + 0.024);
      return;
    }

    if (style === 'glass') {
      // Soft crystalline spatial glass tap (±5% pitch jitter)
      var ping = ctx.createOscillator();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(jitterPitch(1180), now);
      ping.frequency.exponentialRampToValueAtTime(jitterPitch(740), now + 0.032);
      var gg = ctx.createGain();
      gg.gain.setValueAtTime(0.001, now);
      gg.gain.linearRampToValueAtTime(0.032, now + 0.003);
      gg.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
      ping.connect(gg); gg.connect(ctx.destination);
      ping.start(now); ping.stop(now + 0.04);
      return;
    }

    // Basic / Clear: crisp damped micro-switch tick
    var bn = ctx.createBufferSource();
    bn.buffer = getNoiseBuffer(ctx);
    var hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.setValueAtTime(jitterPitch(2400), now);
    var bng = ctx.createGain();
    bng.gain.setValueAtTime(0.036, now);
    bng.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);
    bn.connect(hpf); hpf.connect(bng); bng.connect(ctx.destination);
    bn.start(now); bn.stop(now + 0.014);

    var osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(jitterPitch(120), now);
    osc.frequency.exponentialRampToValueAtTime(jitterPitch(30), now + 0.018);
    var og = ctx.createGain();
    og.gain.setValueAtTime(0.06, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
    osc.connect(og); og.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.022);
  }

  function playMarbleThock() {
    var ctx = getAudioContext();
    if (!ctx) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(jitterPitch(180), now);
    osc.frequency.exponentialRampToValueAtTime(jitterPitch(95), now + 0.032);
    var lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(580, now);
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    osc.connect(lpf); lpf.connect(gain); gain.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.038);
  }

  function playFlapTick(delaySec) {
    var ctx = getAudioContext();
    if (!ctx) return;
    var start = ctx.currentTime + (delaySec || 0);
    var noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    var bpf = ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.setValueAtTime(jitterPitch(1450), start);
    bpf.Q.setValueAtTime(2.2, start);
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.032, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.015);
    noise.connect(bpf); bpf.connect(gain); gain.connect(ctx.destination);
    noise.start(start); noise.stop(start + 0.017);
  }

  function playChime() {
    var ctx = getAudioContext();
    if (!ctx) return;
    var now = ctx.currentTime;
    [523.25, 783.99].forEach(function (freq, idx) {
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(jitterPitch(freq), now + idx * 0.018);
      var gain = ctx.createGain();
      var peak = idx === 0 ? 0.034 : 0.02;
      gain.gain.setValueAtTime(0.0005, now + idx * 0.018);
      gain.gain.linearRampToValueAtTime(peak, now + idx * 0.018 + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.018 + 0.14);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now + idx * 0.018); osc.stop(now + idx * 0.018 + 0.15);
    });
  }

  /* Helpers */
  function storageKey(name) { return cfg.storagePrefix + name; }
  function lsGet(name) { try { return localStorage.getItem(storageKey(name)); } catch (_) { return null; } }
  function lsSet(name, val) { try { localStorage.setItem(storageKey(name), val); } catch (_) {} }
  function resolveMode(mode) { return mode === 'system' ? (osDarkQuery.matches ? 'dark' : 'light') : mode; }
  function isReducedMotion() { return state.motion === 'off' || osReducedMotionQuery.matches; }
  function isMotionActive() { return !isReducedMotion() && state.style !== 'clear'; }
  function elFrom(target) {
    if (!target) return null;
    if (typeof target === 'string') return document.querySelector(target);
    return target;
  }

  /* ==========================================================================
     FLOATING TOASTS
     ========================================================================== */
  function ensureToastRegion() {
    if (toastRegion && toastRegion.isConnected) return toastRegion;
    toastRegion = document.querySelector('.tactile-toast-region');
    if (!toastRegion) {
      toastRegion = document.createElement('div');
      toastRegion.className = 'tactile-toast-region';
      toastRegion.setAttribute('aria-live', 'polite');
      toastRegion.setAttribute('aria-atomic', 'true');
      document.body.appendChild(toastRegion);
    }
    return toastRegion;
  }

  function showToast(message, tone) {
    var region = ensureToastRegion();
    while (region.children.length >= 2) region.firstElementChild.remove();

    var pill = document.createElement('div');
    pill.className = 'tactile-toast';

    var dot = document.createElement('span');
    dot.className = 'tactile-status-dot' + (tone === 'info' ? ' info' : tone === 'warn' ? ' warn' : '');
    dot.setAttribute('aria-hidden', 'true');

    var text = document.createElement('span');
    text.textContent = String(message || '');

    pill.appendChild(dot);
    pill.appendChild(text);
    region.appendChild(pill);
    playChime();

    setTimeout(function () {
      if (!pill.isConnected) return;
      if (isMotionActive()) {
        pill.classList.add('is-leaving');
        setTimeout(function () { if (pill.isConnected) pill.remove(); }, 190);
      } else {
        pill.remove();
      }
    }, 2300);

    return pill;
  }

  /* ==========================================================================
     THEME APPLICATION + PER-STYLE VIEW TRANSITION WIPES
     ========================================================================== */
  var popoverEl = null;
  var tabController = null;
  var headerController = null;

  function syncPopoverState() {
    if (!popoverEl) return;
    popoverEl.querySelectorAll('[data-tactile-pick-style]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.tactilePickStyle === (pendingStyle || state.style)));
    });
    popoverEl.querySelectorAll('[data-tactile-pick-mode]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.tactilePickMode === (pendingMode || state.mode)));
    });
    popoverEl.querySelectorAll('[data-tactile-pick-motion]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.tactilePickMotion === state.motion));
    });
    popoverEl.querySelectorAll('[data-tactile-pick-sound]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.tactilePickSound === 'on') === state.sound));
    });
    var isCustom = state.accent.charAt(0) === '#';
    popoverEl.querySelectorAll('[data-tactile-pick-accent]').forEach(function (b) {
      var k = b.dataset.tactilePickAccent;
      b.setAttribute('aria-pressed', String(k === 'custom' ? isCustom : k === state.accent));
    });
    var customBtn = popoverEl.querySelector('[data-tactile-pick-accent="custom"]');
    if (customBtn) {
      customBtn.classList.toggle('has-custom', Boolean(state.lastCustomAccent));
      if (state.lastCustomAccent) {
        customBtn.style.setProperty('--sw', state.lastCustomAccent);
        customBtn.style.setProperty('--sw-on', AccentEngine.onColor(state.lastCustomAccent));
      }
    }
  }

  function applyThemeImmediate(style, mode) {
    var prevStyle = state.style;
    var prevResolved = state.resolvedMode;
    state.style = style;
    state.mode = mode;
    state.resolvedMode = resolveMode(mode);

    var preset = STYLE_PRESETS[style] || STYLE_PRESETS.basic;
    root.dataset.style = style;
    root.dataset.mode = mode;
    root.dataset.resolvedMode = state.resolvedMode;
    root.dataset.indicator = preset.indicator;
    root.dataset.tabPhysics = preset.physics;
    root.dataset.motion = state.motion;

    lsSet('style', style);
    lsSet('mode', mode);
    syncPopoverState();

    requestAnimationFrame(function () {
      if (tabController) tabController.syncImmediate();
      if (headerController) headerController.update();
    });

    if (prevStyle !== style && typeof cfg.onStyleChange === 'function') cfg.onStyleChange(style, state);
    if (prevResolved !== state.resolvedMode && typeof cfg.onModeChange === 'function') cfg.onModeChange(mode, state.resolvedMode, state);
  }

  function applyPendingTheme() {
    if (pendingStyle && pendingMode && (state.style !== pendingStyle || state.mode !== pendingMode)) {
      applyThemeImmediate(pendingStyle, pendingMode);
    }
  }

  function requestTheme(nextStyle, nextMode, originEl, announce) {
    if (VALID_STYLES.indexOf(nextStyle) < 0 || VALID_MODES.indexOf(nextMode) < 0) return;
    if (nextStyle === pendingStyle && nextMode === pendingMode) return;

    var prevStyle = state.style;
    var prevResolved = state.resolvedMode;
    var nextResolved = resolveMode(nextMode);
    pendingStyle = nextStyle;
    pendingMode = nextMode;
    syncPopoverState();

    if (announce) {
      var modeLabel = nextMode === 'system'
        ? 'System (' + (nextResolved === 'dark' ? 'Dark' : 'Light') + ')'
        : (nextMode === 'dark' ? (nextStyle === 'journal' ? 'Midnight Navy' : nextStyle === 'terminal' ? 'CRT Dark' : 'OLED Dark') : 'Light');
      if (themeToast && themeToast.isConnected) themeToast.remove();
      themeToast = showToast((STYLE_LABELS[nextStyle] || nextStyle) + ' · ' + modeLabel, 'info');
    }

    if (activeTransition) {
      if (activeTransitionApplied) {
        try { activeTransition.skipTransition(); } catch (_) {}
        applyPendingTheme();
      }
      return;
    }

    var styleChanged = nextStyle !== prevStyle;
    var visualChanged = styleChanged || nextResolved !== prevResolved;
    var isInstantClear = styleChanged && (nextStyle === 'clear' || prevStyle === 'clear');
    var canTransition = visualChanged && !isInstantClear && !isReducedMotion() && typeof document.startViewTransition === 'function';

    if (!canTransition) {
      applyPendingTheme();
      return;
    }

    var x = window.innerWidth / 2;
    var y = window.innerHeight - 40;
    if (originEl && typeof originEl.getBoundingClientRect === 'function') {
      var r = originEl.getBoundingClientRect();
      x = r.left + r.width / 2;
      y = r.top + r.height / 2;
    }
    var endRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    activeTransitionApplied = false;
    var transition = document.startViewTransition(function () {
      activeTransitionApplied = true;
      applyPendingTheme();
    });
    activeTransition = transition;

    transition.ready.then(function () {
      if (!styleChanged || nextStyle === 'neon') {
        document.documentElement.animate(
          { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + endRadius + 'px at ' + x + 'px ' + y + 'px)'] },
          { duration: 720, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      } else if (nextStyle === 'journal') {
        document.documentElement.animate(
          { clipPath: ['inset(0 0 0 100%)', 'inset(0 0 0 0)'], transform: ['translateX(14px)', 'translateX(0)'] },
          { duration: 680, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      } else if (nextStyle === 'terminal') {
        document.documentElement.animate(
          { clipPath: ['inset(49% 0 49% 0)', 'inset(0 0 0 0)'] },
          { duration: 520, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      } else if (nextStyle === 'paper') {
        document.documentElement.animate(
          { clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0 0)'] },
          { duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      } else if (nextStyle === 'glass') {
        document.documentElement.animate(
          { opacity: [0, 1], transform: ['scale(0.96)', 'scale(1)'], filter: ['blur(8px)', 'blur(0px)'] },
          { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
        );
        document.documentElement.animate(
          { opacity: [1, 0], transform: ['scale(1)', 'scale(1.03)'], filter: ['blur(0px)', 'blur(6px)'] },
          { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-old(root)' }
        );
      } else {
        document.documentElement.animate(
          { opacity: [0, 1] },
          { duration: 420, easing: 'ease', pseudoElement: '::view-transition-new(root)' }
        );
      }
    }).catch(function () {});

    transition.finished.finally(function () {
      if (activeTransition === transition) {
        activeTransition = null;
        activeTransitionApplied = false;
      }
      applyPendingTheme();
    });
  }

  function applyMotion(level, announce) {
    if (VALID_MOTIONS.indexOf(level) < 0) level = 'full';
    state.motion = level;
    root.dataset.motion = level;
    lsSet('motion', level);
    syncPopoverState();
    if (tabController) tabController.syncImmediate();
    if (announce) showToast('Motion: ' + level.charAt(0).toUpperCase() + level.slice(1), 'info');
  }

  function applySound(enabled, announce) {
    state.sound = Boolean(enabled);
    lsSet('sound', state.sound ? 'on' : 'off');
    syncPopoverState();
    if (announce) showToast('Tactile Sound: ' + (state.sound ? 'On' : 'Off'), 'info');
  }

  function applyAccent(val, announce) {
    if (announce && isMotionActive()) {
      root.style.setProperty('--accent-fade', state.motion === 'subtle' ? '160ms' : '280ms');
      root.classList.add('accent-fading');
      clearTimeout(accentFadeTimer);
      accentFadeTimer = setTimeout(function () { root.classList.remove('accent-fading'); }, 340);
    }
    val = AccentEngine.apply(val);
    state.accent = val;
    if (val.charAt(0) === '#') {
      state.lastCustomAccent = val;
      lsSet('accent-custom', val);
    }
    lsSet('accent', val);
    syncPopoverState();
    if (tabController) tabController.refreshWorldTint();
    if (announce) showToast('Accent · ' + AccentEngine.labelOf(val), 'info');
  }

  /* ==========================================================================
     UNIFIED STYLE PICKER POPOVER
     ========================================================================== */
  function buildStylePopover(triggerEl) {
    if (!triggerEl) return null;
    var pop = document.createElement('div');
    pop.className = 'tactile-popover';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Appearance and motion settings');

    // Styles row
    var stylesHtml = cfg.styles.map(function (s) {
      return '<button class="tactile-style-btn" type="button" data-tactile-pick-style="' + s + '" aria-pressed="false">' + (STYLE_LABELS[s] || s) + '</button>';
    }).join('');

    // Accent row
    var accentHtml = '';
    if (cfg.includeAccent) {
      var swatches = '<button class="tactile-accent-swatch is-auto" type="button" data-tactile-pick-accent="auto" aria-pressed="true" title="Auto accent">Auto</button>';
      ACCENT_PRESETS.forEach(function (p) {
        swatches += '<button class="tactile-accent-swatch" type="button" data-tactile-pick-accent="' + p.id + '" aria-pressed="false" title="' + p.name + '" style="--sw:' + p.hex + ';--sw-on:' + AccentEngine.onColor(p.hex) + '">' +
          '<svg class="sw-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' +
          '<span class="tactile-sr-only">' + p.name + '</span></button>';
      });
      swatches += '<button class="tactile-accent-swatch is-custom" type="button" data-tactile-pick-accent="custom" aria-pressed="false" title="Custom colour">' +
        '<svg class="sw-plus" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>' +
        '<svg class="sw-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' +
        '<span class="tactile-sr-only">Custom colour</span></button>' +
        '<input class="tactile-accent-input" type="color" value="#8b5cf6" tabindex="-1" aria-hidden="true" />';
      accentHtml = '<div class="tactile-popover-row"><span class="tactile-popover-label">Accent</span><div class="tactile-accent-group" role="group" aria-label="Accent colour">' + swatches + '</div></div>';
    }

    pop.innerHTML =
      '<div class="tactile-popover-row"><span class="tactile-popover-label">Style</span><div class="tactile-style-group" role="group" aria-label="Visual style">' + stylesHtml + '</div></div>' +
      '<div class="tactile-popover-row"><span class="tactile-popover-label">Mode</span><div class="tactile-style-group" role="group" aria-label="Color mode">' +
        '<button class="tactile-style-btn" type="button" data-tactile-pick-mode="system" aria-pressed="false">System</button>' +
        '<button class="tactile-style-btn" type="button" data-tactile-pick-mode="light" aria-pressed="false">Light</button>' +
        '<button class="tactile-style-btn" type="button" data-tactile-pick-mode="dark" aria-pressed="false">Dark</button>' +
      '</div></div>' +
      accentHtml +
      '<div class="tactile-popover-row"><span class="tactile-popover-label">Motion</span><div class="tactile-style-group" role="group" aria-label="Motion intensity">' +
        '<button class="tactile-style-btn" type="button" data-tactile-pick-motion="full" aria-pressed="false">Full</button>' +
        '<button class="tactile-style-btn" type="button" data-tactile-pick-motion="subtle" aria-pressed="false">Subtle</button>' +
        '<button class="tactile-style-btn" type="button" data-tactile-pick-motion="off" aria-pressed="false">Off</button>' +
      '</div></div>' +
      '<div class="tactile-popover-row"><span class="tactile-popover-label">Sound</span><div class="tactile-style-group" role="group" aria-label="Tactile sound">' +
        '<button class="tactile-style-btn" type="button" data-tactile-pick-sound="off" aria-pressed="true">Off</button>' +
        '<button class="tactile-style-btn" type="button" data-tactile-pick-sound="on" aria-pressed="false">On</button>' +
      '</div></div>';

    document.body.appendChild(pop);
    popoverEl = pop;

    function positionPopover() {
      var rect = triggerEl.getBoundingClientRect();
      // Open above the whole dock (and its Neon rail), not just above the button.
      var dock = triggerEl.closest('.tactile-dock, .tactile-dock-host');
      if (dock) {
        var dr = dock.getBoundingClientRect();
        rect = { top: dr.top - 8, bottom: rect.bottom, right: rect.right };
      }
      var popRect = pop.getBoundingClientRect();
      var spaceAbove = rect.top;
      var top = spaceAbove > popRect.height + 16 ? rect.top - popRect.height - 10 : rect.bottom + 10;
      top = Math.max(10, Math.min(window.innerHeight - popRect.height - 10, top));
      var left = Math.max(10, Math.min(window.innerWidth - popRect.width - 10, rect.right - popRect.width));
      pop.style.top = top + 'px';
      pop.style.left = left + 'px';
    }

    function closePopover(returnFocus) {
      pop.classList.remove('is-open');
      triggerEl.setAttribute('aria-expanded', 'false');
      if (returnFocus) triggerEl.focus();
    }

    triggerEl.setAttribute('aria-expanded', 'false');
    triggerEl.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = pop.classList.toggle('is-open');
      triggerEl.setAttribute('aria-expanded', String(open));
      if (open) {
        syncPopoverState();
        positionPopover();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && pop.classList.contains('is-open')) {
        e.preventDefault();
        closePopover(true);
      }
    });

    document.addEventListener('click', function (e) {
      if (pop.classList.contains('is-open') && !pop.contains(e.target) && e.target !== triggerEl && !triggerEl.contains(e.target)) {
        closePopover(false);
      }
    });

    pop.querySelectorAll('[data-tactile-pick-style]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        requestTheme(btn.dataset.tactilePickStyle, pendingMode || state.mode, btn, true);
      });
    });
    pop.querySelectorAll('[data-tactile-pick-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        requestTheme(pendingStyle || state.style, btn.dataset.tactilePickMode, btn, true);
      });
    });
    pop.querySelectorAll('[data-tactile-pick-motion]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyMotion(btn.dataset.tactilePickMotion, true);
      });
    });
    pop.querySelectorAll('[data-tactile-pick-sound]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applySound(btn.dataset.tactilePickSound === 'on', true);
      });
    });

    var colorInput = pop.querySelector('.tactile-accent-input');
    pop.querySelectorAll('[data-tactile-pick-accent]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.dataset.tactilePickAccent;
        if (key === 'custom') {
          if (state.lastCustomAccent && state.accent !== state.lastCustomAccent) applyAccent(state.lastCustomAccent, true);
          if (colorInput) {
            try { if (typeof colorInput.showPicker === 'function') colorInput.showPicker(); else colorInput.click(); }
            catch (_) { colorInput.click(); }
          }
          return;
        }
        if (state.accent !== key) applyAccent(key, true);
      });
    });
    if (colorInput) {
      colorInput.addEventListener('input', function () { applyAccent(colorInput.value, false); });
      colorInput.addEventListener('change', function () { applyAccent(colorInput.value, true); });
    }

    syncPopoverState();
    return pop;
  }

  /* ==========================================================================
     BOTTOM-BAR TABS + 6 PER-STYLE INDICATORS + NEON WORLD HOP DOCK PET
     ========================================================================== */
  function createTabController(tabsEl, panelsList) {
    if (!tabsEl) return null;
    var tabButtons = Array.from(tabsEl.querySelectorAll('[data-tactile-tab]'));
    if (!tabButtons.length) return null;

    var tabPanels = panelsList && panelsList.length
      ? Array.from(panelsList)
      : tabButtons.map(function (btn) {
          var id = btn.getAttribute('aria-controls') || btn.dataset.tactileTab;
          return document.getElementById(id) || document.querySelector('[data-tactile-panel="' + id + '"]');
        });

    // Inject indicator elements automatically
    var navPill = tabsEl.querySelector('.tactile-nav-pill');
    if (!navPill) {
      navPill = document.createElement('div');
      navPill.className = 'tactile-nav-pill';
      navPill.setAttribute('aria-hidden', 'true');
      tabsEl.insertBefore(navPill, tabsEl.firstChild);
    }

    var writingTool = tabsEl.querySelector('.tactile-writing-tool');
    if (!writingTool) {
      writingTool = document.createElement('div');
      writingTool.className = 'tactile-writing-tool';
      writingTool.setAttribute('aria-hidden', 'true');
      writingTool.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none">' +
        '<path d="M15.2 4.2 L19.8 8.8 L11.5 17.1 L6.9 12.5 Z" fill="var(--accent)" stroke="var(--text)" stroke-width="1.1" stroke-linejoin="round"/>' +
        '<path d="M15.2 4.2 L18.2 1.2 L22.8 5.8 L19.8 8.8 Z" fill="#d97706" stroke="var(--text)" stroke-width="1"/>' +
        '<path d="M6.9 12.5 L11.5 17.1 L2.8 21.4 Z" fill="#fbbf24" stroke="#78350f" stroke-width="1.1" stroke-linejoin="round"/>' +
        '<path d="M2.8 21.4 L7.6 16.6" stroke="#78350f" stroke-width="1" stroke-linecap="round"/>' +
        '<circle cx="8" cy="16.2" r="1" fill="#78350f"/></svg>';
      tabsEl.insertBefore(writingTool, tabsEl.firstChild);
    }

    // Mount Neon World Hop elastic membrane on dock or tabs container
    // Host = the kit dock, else the app's own fixed bottom bar (tagged so the kit can
    // style it like the reference dock), else the tabs row itself.
    var dockHost = tabsEl.closest('.tactile-dock');
    if (!dockHost) {
      for (var anc = tabsEl.parentElement; anc && anc !== document.body; anc = anc.parentElement) {
        if (getComputedStyle(anc).position === 'fixed') { dockHost = anc; break; }
      }
      if (dockHost) dockHost.classList.add('tactile-dock-host');
    }
    if (!dockHost) dockHost = tabsEl;
    var elasticSurface = dockHost.querySelector('.tactile-elastic-surface');
    if (!elasticSurface) {
      elasticSurface = document.createElement('div');
      elasticSurface.className = 'tactile-elastic-surface';
      elasticSurface.setAttribute('aria-hidden', 'true');
      elasticSurface.innerHTML =
        '<svg class="tactile-elastic-svg" viewBox="0 0 360 28" preserveAspectRatio="none">' +
        '<path class="tactile-elastic-fill" d="" />' +
        '<path class="tactile-elastic-stroke" d="" />' +
        '</svg><div class="tactile-portal-token" data-world="0"></div>';
      dockHost.insertBefore(elasticSurface, dockHost.firstChild);
    }
    var elasticSvg = elasticSurface.querySelector('.tactile-elastic-svg');
    var elasticFill = elasticSurface.querySelector('.tactile-elastic-fill');
    var elasticStroke = elasticSurface.querySelector('.tactile-elastic-stroke');
    var portalToken = elasticSurface.querySelector('.tactile-portal-token');

    // Inject Paper pencil-scribble & Journal ink-stroke SVGs into each tab
    tabButtons.forEach(function (btn) {
      if (!btn.querySelector('.is-paper-stroke')) {
        var pSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        pSvg.setAttribute('class', 'tab-stroke-svg is-paper-stroke');
        pSvg.setAttribute('viewBox', '0 0 60 10');
        pSvg.setAttribute('preserveAspectRatio', 'none');
        pSvg.setAttribute('aria-hidden', 'true');
        pSvg.innerHTML = '<path d="M 3,6 C 9,2 13,9 19,5 S 27,1 31,6 S 39,9 44,4 S 53,2 57,6 M 6,8.6 Q 30,6.4 55,8.4" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>';
        btn.appendChild(pSvg);
      }
      if (!btn.querySelector('.is-journal-stroke')) {
        var jSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        jSvg.setAttribute('class', 'tab-stroke-svg is-journal-stroke');
        jSvg.setAttribute('viewBox', '0 0 60 10');
        jSvg.setAttribute('preserveAspectRatio', 'none');
        jSvg.setAttribute('aria-hidden', 'true');
        jSvg.innerHTML = '<path d="M 3,7.5 Q 30,6.2 57,7.2" fill="none" stroke-width="1.6" stroke-linecap="round"/>';
        btn.appendChild(jSvg);
      }
    });

    var activeIdx = tabButtons.findIndex(function (b) { return b.getAttribute('aria-selected') === 'true'; });
    if (activeIdx < 0) activeIdx = 0;

    var destroyed = false;
    var pillAnim = null, penAnim = null, exitTimer = 0;
    var pillRect = { left: 0, width: 0 };

    /* World Hop Dock Pet state */
    var REST_DEPTH = 6, BASELINE_Y = 10;
    var portal = {
      dimpleX: 30, tokenX: 30, depth: REST_DEPTH, depthVel: 0, targetDepth: REST_DEPTH,
      worldIdx: 0, tokenY: 0, tokenScale: 1, tokenOpacity: 1,
      leanX: 0, leanRot: 0, leanScaleX: 1, leanScaleY: 1,
      isPeering: false, inIdleMove: false,
      lastIdleMove: '', rafId: 0, hopRaf: 0, petRaf: 0, idleTimer: 0, lastTime: 0, width: 360
    };

    function getTabCenter(btn) {
      var surfRect = elasticSurface.getBoundingClientRect();
      var btnRect = btn.getBoundingClientRect();
      if (surfRect.width <= 0) return btn.offsetLeft + btn.offsetWidth / 2;
      return btnRect.left + btnRect.width / 2 - surfRect.left;
    }

    function applyWorldTint(idx) {
      var wi = idx % WORLD_SPECS.length;
      portal.worldIdx = wi;
      var tint = AccentEngine.worldTint(state.accent, state.style, state.resolvedMode) || WORLD_SPECS[wi];
      elasticSurface.style.setProperty('--world-color', tint.color);
      elasticSurface.style.setProperty('--world-soft', tint.soft);
      elasticSurface.style.setProperty('--world-glow', tint.glow);
      portalToken.dataset.world = String(wi);
    }

    function renderElastic() {
      var w = Math.max(140, elasticSurface.offsetWidth || portal.width);
      portal.width = w;
      elasticSvg.setAttribute('viewBox', '0 0 ' + w + ' 28');
      var x = portal.dimpleX, d = Math.max(0, portal.depth), halfW = 21, y0 = BASELINE_Y;
      var leftX = Math.max(0, x - halfW), rightX = Math.min(w, x + halfW);
      var path = 'M 0,' + y0 + ' L ' + leftX.toFixed(2) + ',' + y0 +
        ' C ' + (x - halfW * 0.46).toFixed(2) + ',' + y0 + ' ' + (x - halfW * 0.36).toFixed(2) + ',' + (y0 + d).toFixed(2) + ' ' + x.toFixed(2) + ',' + (y0 + d).toFixed(2) +
        ' C ' + (x + halfW * 0.36).toFixed(2) + ',' + (y0 + d).toFixed(2) + ' ' + (x + halfW * 0.46).toFixed(2) + ',' + y0 + ' ' + rightX.toFixed(2) + ',' + y0 +
        ' L ' + w + ',' + y0;
      elasticStroke.setAttribute('d', path);
      elasticFill.setAttribute('d', path + ' L ' + w + ',28 L 0,28 Z');

      var spec = WORLD_SPECS[portal.worldIdx] || WORLD_SPECS[0];
      var tx = (portal.tokenX - spec.w / 2 + portal.leanX).toFixed(2);
      var restingY = portal.hopRaf ? y0 : (y0 + d);
      var ty = (restingY - spec.h + 1.2 + portal.tokenY).toFixed(2);
      var rot = ((spec.rot || 0) + portal.leanRot);
      var sx = (portal.tokenScale * portal.leanScaleX).toFixed(3);
      var sy = (portal.tokenScale * portal.leanScaleY).toFixed(3);
      portalToken.style.opacity = String(portal.tokenOpacity);
      portalToken.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0) scale(' + sx + ',' + sy + ')' + (rot ? ' rotate(' + rot.toFixed(1) + 'deg)' : '');
    }

    function ensureElasticLoop() {
      if (portal.rafId) return;
      portal.lastTime = performance.now();
      portal.rafId = requestAnimationFrame(function step(now) {
        var dt = portal.lastTime ? Math.min((now - portal.lastTime) / 1000, 0.032) : 0.016;
        portal.lastTime = now;
        var ad = (portal.targetDepth - portal.depth) * 340 - portal.depthVel * 17;
        portal.depthVel += ad * dt;
        portal.depth = Math.max(0, portal.depth + portal.depthVel * dt);
        renderElastic();
        if (Math.abs(portal.targetDepth - portal.depth) < 0.08 && Math.abs(portal.depthVel) < 0.6) {
          portal.depth = portal.targetDepth; portal.depthVel = 0; portal.rafId = 0;
          renderElastic(); return;
        }
        portal.rafId = requestAnimationFrame(step);
      });
    }

    function clearPortalTimers() {
      if (portal.hopRaf) { cancelAnimationFrame(portal.hopRaf); portal.hopRaf = 0; }
      if (portal.petRaf) { cancelAnimationFrame(portal.petRaf); portal.petRaf = 0; }
      portal.isPeering = false;
      portal.inIdleMove = false;
      portal.tokenY = 0; portal.leanX = 0; portal.leanRot = 0; portal.leanScaleX = 1; portal.leanScaleY = 1;
      portalToken.classList.remove('is-peering');
    }

    function animatePetPose(targetX, targetRot, targetSX, targetSY, dur) {
      if (portal.hopRaf || portal.inIdleMove) return;
      if (portal.petRaf) cancelAnimationFrame(portal.petRaf);
      var sx0 = portal.leanX, sr0 = portal.leanRot, ssx0 = portal.leanScaleX, ssy0 = portal.leanScaleY;
      var start = performance.now();
      portal.petRaf = requestAnimationFrame(function frame(now) {
        var t = Math.min(1, (now - start) / dur);
        var e = 1 - Math.pow(1 - t, 3);
        portal.leanX = sx0 + (targetX - sx0) * e;
        portal.leanRot = sr0 + (targetRot - sr0) * e;
        portal.leanScaleX = ssx0 + (targetSX - ssx0) * e;
        portal.leanScaleY = ssy0 + (targetSY - ssy0) * e;
        renderElastic();
        portal.petRaf = t < 1 ? requestAnimationFrame(frame) : 0;
      });
    }

    function runCuteIdleMove(isPoke) {
      if (destroyed) return;
      if (root.dataset.indicator !== 'world-portal' || !isMotionActive() || (!isPoke && state.motion !== 'full') || portal.hopRaf) {
        if (!isPoke) schedulePetIdle();
        return;
      }
      if (portal.petRaf) { cancelAnimationFrame(portal.petRaf); portal.petRaf = 0; }
      portal.isPeering = false;
      portal.inIdleMove = true;
      portalToken.classList.remove('is-peering');
      portal.tokenY = 0; portal.leanX = 0; portal.leanRot = 0; portal.leanScaleX = 1; portal.leanScaleY = 1;

      var allMoves = ['double-hop', 'barrel-roll', 'look-around', 'wiggle', 'sleepy-squish', 'tilt-wave'];
      var cands = allMoves.filter(function (m) { return m !== portal.lastIdleMove; });
      var move = cands[Math.floor(Math.random() * cands.length)];
      portal.lastIdleMove = move;
      var start = performance.now();

      function finish() {
        portal.petRaf = 0; portal.inIdleMove = false;
        portal.tokenY = 0; portal.leanX = 0; portal.leanRot = 0; portal.leanScaleX = 1; portal.leanScaleY = 1;
        renderElastic(); schedulePetIdle();
      }

      if (move === 'double-hop') {
        var midDipped = false;
        portal.petRaf = requestAnimationFrame(function tick(now) {
          if (portal.hopRaf) return;
          var t = Math.min(1, (now - start) / 640);
          if (t < 0.48) {
            var p = t / 0.48;
            portal.tokenY = -40 * p * (1 - p);
            portal.leanScaleX = 1 - 0.08 * Math.sin(p * Math.PI);
            portal.leanScaleY = 1 + 0.12 * Math.sin(p * Math.PI);
          } else {
            if (!midDipped) { midDipped = true; portal.depthVel += 85; ensureElasticLoop(); if (isPoke) playMarbleThock(); }
            var p2 = (t - 0.48) / 0.52;
            portal.tokenY = -56 * p2 * (1 - p2);
            portal.leanScaleX = 1 - 0.1 * Math.sin(p2 * Math.PI);
            portal.leanScaleY = 1 + 0.14 * Math.sin(p2 * Math.PI);
          }
          renderElastic();
          if (t < 1) portal.petRaf = requestAnimationFrame(tick);
          else { portal.depthVel += 110; ensureElasticLoop(); if (isPoke) playMarbleThock(); finish(); }
        });
      } else if (move === 'barrel-roll') {
        portal.petRaf = requestAnimationFrame(function tick(now) {
          if (portal.hopRaf) return;
          var t = Math.min(1, (now - start) / 560);
          portal.tokenY = -64 * t * (1 - t);
          portal.leanRot = (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2) * 360;
          portal.leanScaleX = 1 + 0.12 * Math.sin(t * Math.PI);
          portal.leanScaleY = 1 + 0.12 * Math.sin(t * Math.PI);
          renderElastic();
          if (t < 1) portal.petRaf = requestAnimationFrame(tick);
          else { portal.depthVel += 120; ensureElasticLoop(); if (isPoke) playMarbleThock(); finish(); }
        });
      } else if (move === 'look-around') {
        portal.petRaf = requestAnimationFrame(function tick(now) {
          if (portal.hopRaf) return;
          var t = Math.min(1, (now - start) / 1100);
          var look = t < 0.2 ? -(t / 0.2) : t < 0.42 ? -1 : t < 0.62 ? -1 + 2 * ((t - 0.42) / 0.2) : t < 0.84 ? 1 : 1 - (t - 0.84) / 0.16;
          portal.leanX = look * 5.5; portal.leanRot = look * 19; portal.tokenY = -Math.abs(look) * 1.5;
          renderElastic();
          if (t < 1) portal.petRaf = requestAnimationFrame(tick); else finish();
        });
      } else if (move === 'wiggle') {
        portal.petRaf = requestAnimationFrame(function tick(now) {
          if (portal.hopRaf) return;
          var t = Math.min(1, (now - start) / 520), damp = 1 - t * 0.85;
          portal.leanRot = Math.sin(t * Math.PI * 6) * 20 * damp;
          portal.leanX = Math.sin(t * Math.PI * 6) * 3.2 * damp;
          renderElastic();
          if (t < 1) portal.petRaf = requestAnimationFrame(tick); else finish();
        });
      } else if (move === 'sleepy-squish') {
        portal.depthVel += 38; ensureElasticLoop();
        portal.petRaf = requestAnimationFrame(function tick(now) {
          if (portal.hopRaf) return;
          var t = Math.min(1, (now - start) / 1050);
          if (t < 0.58) {
            var s = Math.sin((t / 0.58) * Math.PI);
            portal.leanScaleX = 1 + 0.24 * s; portal.leanScaleY = 1 - 0.26 * s; portal.tokenY = 1.5 * s;
          } else {
            var s2 = Math.sin(((t - 0.58) / 0.42) * Math.PI);
            portal.leanScaleX = 1 - 0.1 * s2; portal.leanScaleY = 1 + 0.14 * s2; portal.tokenY = -3 * s2;
          }
          renderElastic();
          if (t < 1) portal.petRaf = requestAnimationFrame(tick); else finish();
        });
      } else {
        portal.petRaf = requestAnimationFrame(function tick(now) {
          if (portal.hopRaf) return;
          var t = Math.min(1, (now - start) / 680);
          portal.tokenY = -5 * Math.sin(t * Math.PI);
          portal.leanRot = Math.sin(t * Math.PI * 4) * 22 * (1 - t * 0.35);
          renderElastic();
          if (t < 1) portal.petRaf = requestAnimationFrame(tick); else finish();
        });
      }
    }

    function schedulePetIdle(baseDelay) {
      clearTimeout(portal.idleTimer);
      portal.idleTimer = 0;
      if (destroyed) return;
      var minMs = typeof baseDelay === 'number' ? baseDelay : 4200;
      portal.idleTimer = setTimeout(function () {
        portal.idleTimer = 0;
        if (!destroyed) runCuteIdleMove(false);
      }, minMs + Math.random() * 1800);
    }

    var pillRetry = 0;
    function setPillImmediate(btn) {
      if (destroyed || !btn) return;
      // Hidden or not laid out yet (collapsed bar, background tab): retry instead of
      // writing a 0px-wide pill that later shows as a 2px sliver.
      if (btn.offsetWidth < 4) {
        if (!pillRetry) pillRetry = setTimeout(function () { pillRetry = 0; if (!destroyed) setPillImmediate(tabButtons[activeIdx]); }, 250);
        return;
      }
      if (pillAnim) { pillAnim.cancel(); pillAnim = null; }
      navPill.classList.remove('is-stretching');
      pillRect = { left: btn.offsetLeft, width: btn.offsetWidth };
      navPill.style.width = pillRect.width + 'px';
      navPill.style.transform = 'translate3d(' + pillRect.left + 'px,0,0) scaleY(1)';
    }

    function animateLiquidPill(btn) {
      if (!isMotionActive() || typeof navPill.animate !== 'function') { setPillImmediate(btn); return; }
      var fromL = pillRect.left, fromW = pillRect.width || btn.offsetWidth;
      var toL = btn.offsetLeft, toW = btn.offsetWidth;
      if (pillAnim) { pillAnim.cancel(); pillAnim = null; }
      var right = toL >= fromL;
      var spanL = Math.min(fromL, toL), spanR = Math.max(fromL + fromW, toL + toW), span = spanR - spanL;
      var stretchW = Math.min(span, Math.max(fromW, toW) + (span - Math.max(fromW, toW)) * 0.78);
      var stretchL = right ? fromL + (span - stretchW) * 0.35 : spanR - stretchW - (span - stretchW) * 0.35;
      var over = right ? 3 : -3;

      pillRect = { left: toL, width: toW };
      navPill.style.width = toW + 'px';
      navPill.style.transform = 'translate3d(' + toL + 'px,0,0) scaleY(1)';
      navPill.classList.add('is-stretching');

      pillAnim = navPill.animate([
        { transform: 'translate3d(' + fromL + 'px,0,0) scaleY(1)', width: fromW + 'px', offset: 0 },
        { transform: 'translate3d(' + stretchL.toFixed(1) + 'px,0,0) scaleY(0.84)', width: stretchW.toFixed(1) + 'px', offset: 0.36 },
        { transform: 'translate3d(' + (toL + over) + 'px,0,0) scaleY(1.05)', width: Math.max(24, toW * 0.96).toFixed(1) + 'px', offset: 0.78 },
        { transform: 'translate3d(' + toL + 'px,0,0) scaleY(1)', width: toW + 'px', offset: 1 }
      ], { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      pillAnim.onfinish = pillAnim.oncancel = function () { navPill.classList.remove('is-stretching'); pillAnim = null; };
    }

    function setWorldPortalImmediate(btn, idx) {
      if (!btn) return;
      if (btn.offsetWidth < 4) return; // re-synced by the ResizeObserver once visible
      clearPortalTimers();
      if (portal.rafId) { cancelAnimationFrame(portal.rafId); portal.rafId = 0; }
      applyWorldTint(idx);
      var cx = getTabCenter(btn);
      portal.dimpleX = cx; portal.tokenX = cx; portal.depth = REST_DEPTH; portal.targetDepth = REST_DEPTH;
      portal.depthVel = 0; portal.tokenY = 0; portal.tokenScale = 1; portal.tokenOpacity = 1;
      lastSig = layoutSig(); // jitter is measured against the layout of the last sync
      renderElastic();
      if (root.dataset.indicator === 'world-portal' && isMotionActive() && state.motion === 'full') {
        schedulePetIdle(2800);
      }
    }

    function animateWorldPortal(targetBtn, prevBtn, nextIdx) {
      if (root.dataset.indicator !== 'world-portal' || !isMotionActive()) {
        setWorldPortalImmediate(targetBtn, nextIdx);
        return;
      }
      clearPortalTimers();
      var fromX = portal.tokenX, toX = getTabCenter(targetBtn), isSubtle = state.motion === 'subtle';
      if (prevBtn && prevBtn !== targetBtn) {
        prevBtn.classList.remove('is-squished', 'is-unsquishing');
        void prevBtn.offsetWidth;
        prevBtn.classList.add('is-unsquishing');
      }
      portal.targetDepth = 0;
      portal.depthVel -= isSubtle ? 40 : 80;
      ensureElasticLoop();

      var dur = isSubtle ? 260 : 330, arcH = isSubtle ? 10 : 21, start = performance.now(), morphed = false;
      portal.hopRaf = requestAnimationFrame(function hop(now) {
        var t = Math.min(1, (now - start) / dur);
        var easeX = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        portal.tokenX = fromX + (toX - fromX) * easeX;
        portal.tokenY = -4 * arcH * t * (1 - t);
        if (!morphed && t >= 0.48) {
          morphed = true;
          applyWorldTint(nextIdx);
          portal.dimpleX = toX; portal.depth = 0;
        }
        var apex = Math.abs(t - 0.5);
        portal.tokenScale = apex < 0.18 ? 1 + (1 - apex / 0.18) * (isSubtle ? 0.1 : 0.24) : 1;
        renderElastic();
        if (t < 1) {
          portal.hopRaf = requestAnimationFrame(hop);
        } else {
          portal.hopRaf = 0; portal.tokenX = toX; portal.dimpleX = toX; portal.tokenY = 0; portal.tokenScale = 1;
          portal.targetDepth = REST_DEPTH; portal.depthVel = isSubtle ? 95 : 185;
          ensureElasticLoop(); playMarbleThock();
          // A hop can cut short an idle move (its finish() never runs), so always queue the next idle here.
          if (state.motion === 'full') schedulePetIdle();
          targetBtn.classList.remove('is-unsquishing', 'is-squished');
          void targetBtn.offsetWidth;
          targetBtn.classList.add('is-squished');
        }
      });
    }

    function animateJournalPen(btn) {
      if (penAnim) { penAnim.cancel(); penAnim = null; }
      if (root.dataset.indicator !== 'journal-ink' || !isMotionActive() || typeof writingTool.animate !== 'function') {
        writingTool.style.opacity = '0'; return;
      }
      var sX = btn.offsetLeft + 6, eX = btn.offsetLeft + Math.max(12, btn.offsetWidth - 10);
      penAnim = writingTool.animate([
        { transform: 'translate3d(' + sX.toFixed(1) + 'px,-5px,0) rotate(-14deg)', opacity: 0, offset: 0 },
        { transform: 'translate3d(' + sX.toFixed(1) + 'px,0,0) rotate(-8deg)', opacity: 1, offset: 0.14 },
        { transform: 'translate3d(' + eX.toFixed(1) + 'px,0,0) rotate(-4deg)', opacity: 1, offset: 0.82 },
        { transform: 'translate3d(' + (eX + 4).toFixed(1) + 'px,-6px,0) rotate(-14deg)', opacity: 0, offset: 1 }
      ], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
      penAnim.onfinish = function () { writingTool.style.opacity = '0'; penAnim = null; };
    }

    function triggerCards(panel, cls) {
      if (!panel) return;
      var cards = Array.from(panel.querySelectorAll('.tactile-card'));
      cards.forEach(function (c, i) {
        c.style.setProperty('--stagger-index', String(i));
        c.classList.remove('is-revealing', 'is-flap-in', 'is-flap-out', 'is-stdout-in');
      });
      if (!cls || !isMotionActive()) return;
      void panel.offsetWidth;
      cards.forEach(function (c) { c.classList.add(cls); });
    }

    function syncTabStops() {
      tabButtons.forEach(function (b, i) { b.tabIndex = i === activeIdx ? 0 : -1; });
    }

    function activateTab(nextIndex) {
      if (typeof nextIndex === 'string') {
        nextIndex = tabButtons.findIndex(function (b) { return b.dataset.tactileTab === nextIndex; });
      }
      if (nextIndex < 0 || nextIndex >= tabButtons.length) return;
      if (nextIndex === activeIdx) {
        runCuteIdleMove(true);
        return;
      }

      var prevIdx = activeIdx;
      var dir = nextIndex > prevIdx ? 'right' : 'left';
      activeIdx = nextIndex;
      lastSig = layoutSig();
      syncTabStops();

      tabButtons.forEach(function (b, i) {
        var sel = i === nextIndex;
        b.setAttribute('aria-selected', String(sel));
        b.classList.remove('is-popping', 'is-squished', 'is-unsquishing');
        if (sel && isMotionActive() && root.dataset.indicator !== 'world-portal') {
          void b.offsetWidth;
          b.classList.add('is-popping');
        }
      });

      animateLiquidPill(tabButtons[nextIndex]);
      animateWorldPortal(tabButtons[nextIndex], tabButtons[prevIdx], nextIndex);
      animateJournalPen(tabButtons[nextIndex]);

      clearTimeout(exitTimer);
      tabPanels.forEach(function (p) {
        if (!p) return;
        p.classList.remove('is-exiting', 'enter-from-right', 'enter-from-left', 'exit-to-left', 'exit-to-right');
        triggerCards(p, null);
      });

      var outP = tabPanels[prevIdx], inP = tabPanels[nextIndex];
      var physics = root.dataset.tabPhysics || 'spring-rail';
      var useAnim = isMotionActive() && physics !== 'none';

      if (outP) {
        outP.classList.remove('is-active');
        if (useAnim && physics !== 'terminal-stdout') {
          outP.classList.add('is-exiting', dir === 'right' ? 'exit-to-left' : 'exit-to-right');
          if (physics === 'split-flap' && state.motion === 'full') triggerCards(outP, 'is-flap-out');
        }
      }
      if (inP) {
        inP.classList.add('is-active');
        if (useAnim) {
          inP.classList.add(dir === 'right' ? 'enter-from-right' : 'enter-from-left');
          if (physics === 'split-flap' && state.motion === 'full') {
            triggerCards(inP, 'is-flap-in');
            playFlapTick(0.04); playFlapTick(0.085); playFlapTick(0.13);
          } else if (physics === 'terminal-stdout') {
            triggerCards(inP, 'is-stdout-in');
          } else if (state.motion === 'full') {
            triggerCards(inP, 'is-revealing');
          }
        }
      }

      if (useAnim && outP) {
        var dur = physics === 'split-flap' ? 320 : physics === 'page-turn' ? 300 : physics === 'spatial-depth' ? 280 : 270;
        exitTimer = setTimeout(function () {
          outP.classList.remove('is-exiting', 'exit-to-left', 'exit-to-right');
          triggerCards(outP, null);
        }, dur);
      }

      if (headerController) headerController.update();
      if (typeof cfg.onTabChange === 'function') cfg.onTabChange(nextIndex, tabButtons[nextIndex].dataset.tactileTab);
    }

    var btnHandlers = [];
    tabButtons.forEach(function (btn, idx) {
      function onClick() { activateTab(idx); }
      function onEnter() {
        if (root.dataset.indicator !== 'world-portal' || !isMotionActive() || portal.hopRaf || idx === activeIdx) return;
        var dir = getTabCenter(btn) >= portal.dimpleX ? 1 : -1;
        var sub = state.motion === 'subtle';
        portal.inIdleMove = false;
        portal.isPeering = true;
        portalToken.classList.add('is-peering');
        animatePetPose(dir * (sub ? 3.5 : 6.5), dir * (sub ? 9 : 16), 1.08, 0.94, 180);
      }
      function onLeave() {
        if (!portal.isPeering) return;
        portal.isPeering = false;
        portalToken.classList.remove('is-peering');
        if (!portal.hopRaf && !portal.inIdleMove) animatePetPose(0, 0, 1, 1, 220);
      }
      btn.addEventListener('click', onClick);
      btn.addEventListener('pointerenter', onEnter);
      btn.addEventListener('pointerleave', onLeave);
      btnHandlers.push({ btn: btn, onClick: onClick, onEnter: onEnter, onLeave: onLeave });
    });

    function onTabsKeydown(e) {
      var idx = tabButtons.indexOf(document.activeElement);
      if (idx < 0) return;
      var n = tabButtons.length, next = -1;
      if (e.key === 'ArrowRight') next = (idx + 1) % n;
      else if (e.key === 'ArrowLeft') next = (idx - 1 + n) % n;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = n - 1;
      else return;
      e.preventDefault();
      activateTab(next);
      tabButtons[next].focus();
    }
    tabsEl.addEventListener('keydown', onTabsKeydown);

    // Horizontally scrolling tab rows (many tabs on a phone): keep the pet over the
    // active tab while the row scrolls, and fade it out when that tab is scrolled away.
    var scrollRaf = 0;
    function onTabsScroll() {
      if (destroyed || scrollRaf || elasticSurface.parentNode === tabsEl) return;
      scrollRaf = requestAnimationFrame(function () {
        scrollRaf = 0;
        if (destroyed || portal.hopRaf || root.dataset.indicator !== 'world-portal') return;
        var cx = getTabCenter(tabButtons[activeIdx]);
        var w = elasticSurface.offsetWidth || portal.width;
        portal.dimpleX = cx; portal.tokenX = cx;
        portal.tokenOpacity = (cx < 0 || cx > w) ? 0 : 1;
        renderElastic();
      });
    }
    tabsEl.addEventListener('scroll', onTabsScroll, { passive: true });

    // Re-sync on real layout changes only; ignore 1px ResizeObserver jitter.
    function layoutSig() {
      var b = tabButtons[activeIdx];
      return [tabsEl.offsetWidth || 0, b ? b.offsetLeft : 0, b ? b.offsetWidth : 0, elasticSurface.offsetWidth || 0];
    }
    var lastSig = layoutSig();
    var ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(function () {
        if (destroyed) return;
        elasticSurface.classList.toggle('is-tabs-hidden', !tabsEl.offsetWidth);
        var sig = layoutSig(), changed = false;
        for (var i = 0; i < sig.length; i++) { if (Math.abs(sig[i] - lastSig[i]) > 1) changed = true; }
        if (!changed) return;
        lastSig = sig;
        setPillImmediate(tabButtons[activeIdx]);
        setWorldPortalImmediate(tabButtons[activeIdx], activeIdx);
      });
      ro.observe(tabsEl);
      tabButtons.forEach(function (b) { ro.observe(b); });
      if (elasticSurface !== tabsEl) ro.observe(elasticSurface);
    }

    syncTabStops();
    schedulePetIdle();
    var initRaf = requestAnimationFrame(function () {
      initRaf = 0;
      if (destroyed) return;
      setPillImmediate(tabButtons[activeIdx]);
      setWorldPortalImmediate(tabButtons[activeIdx], activeIdx);
    });

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      clearTimeout(portal.idleTimer); portal.idleTimer = 0;
      clearTimeout(pillRetry); pillRetry = 0;
      clearTimeout(exitTimer); exitTimer = 0;
      clearPortalTimers();
      if (portal.rafId) { cancelAnimationFrame(portal.rafId); portal.rafId = 0; }
      if (scrollRaf) { cancelAnimationFrame(scrollRaf); scrollRaf = 0; }
      if (initRaf) { cancelAnimationFrame(initRaf); initRaf = 0; }
      if (pillAnim) { pillAnim.cancel(); pillAnim = null; }
      if (penAnim) { penAnim.cancel(); penAnim = null; }
      if (ro) { ro.disconnect(); ro = null; }
      tabsEl.removeEventListener('keydown', onTabsKeydown);
      tabsEl.removeEventListener('scroll', onTabsScroll);
      btnHandlers.forEach(function (h) {
        h.btn.removeEventListener('click', h.onClick);
        h.btn.removeEventListener('pointerenter', h.onEnter);
        h.btn.removeEventListener('pointerleave', h.onLeave);
      });
    }

    return {
      activate: activateTab,
      syncImmediate: function () {
        if (destroyed) return;
        setPillImmediate(tabButtons[activeIdx]);
        setWorldPortalImmediate(tabButtons[activeIdx], activeIdx);
      },
      refreshWorldTint: function () { if (!destroyed) applyWorldTint(activeIdx); },
      destroy: destroy
    };
  }

  /* ==========================================================================
     BUTTON PARTICLES, CARD 3D TILT + SPOTLIGHT, BRAILLE SPINNER, HEADER SCROLL
     ========================================================================== */
  function spawnParticles(cls, count, x, y, fn) {
    for (var i = 0; i < count; i++) {
      var el = document.createElement('span');
      el.className = cls;
      document.body.appendChild(el);
      fn(el, i, count, x, y);
    }
  }

  function animateAndRemove(el, keyframes, opts) {
    if (typeof el.animate === 'function') {
      var a = el.animate(keyframes, opts);
      a.onfinish = function () { if (el.isConnected) el.remove(); };
    } else {
      setTimeout(function () { if (el.isConnected) el.remove(); }, opts.duration || 450);
    }
  }

  function spawnInkBlot(x, y, big) {
    var blot = document.createElement('span');
    blot.className = 'tactile-ink-blot';
    var size = (big ? 54 : 30) * (0.85 + Math.random() * 0.3);
    blot.style.width = size.toFixed(1) + 'px';
    blot.style.height = (size * (0.8 + Math.random() * 0.3)).toFixed(1) + 'px';
    blot.style.left = (x - size / 2) + 'px';
    blot.style.top = (y - size / 2) + 'px';
    document.body.appendChild(blot);
    var rot = (Math.random() * 40 - 20).toFixed(1);
    animateAndRemove(blot, [
      { transform: 'scale(0.15) rotate(0deg)', opacity: 0.55 },
      { transform: 'scale(1) rotate(' + rot + 'deg)', opacity: 0.42, offset: 0.32 },
      { transform: 'scale(1.12) rotate(' + rot + 'deg)', opacity: 0 }
    ], { duration: 650, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' });
  }

  function bindGlobalButtonFeedback() {
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!btn || btn.hasAttribute('data-tactile-no-fx')) return;

      playClickSound();
      if (!isMotionActive()) return;

      var rect = btn.getBoundingClientRect();
      var isKbd = e.clientX === 0 && e.clientY === 0;
      var cx = isKbd ? rect.left + rect.width / 2 : e.clientX;
      var cy = isKbd ? rect.top + rect.height / 2 : e.clientY;
      var style = state.style;
      var isSubtle = state.motion === 'subtle';

      // Ripple
      var size = Math.max(rect.width, rect.height) * 0.95;
      var ripple = document.createElement('span');
      ripple.className = 'tactile-ripple is-animating';
      ripple.style.width = size + 'px';
      ripple.style.height = size + 'px';
      ripple.style.left = (cx - rect.left - size / 2) + 'px';
      ripple.style.top = (cy - rect.top - size / 2) + 'px';
      btn.appendChild(ripple);
      setTimeout(function () { if (ripple.isConnected) ripple.remove(); }, 440);

      // Spring rebound / Neon border flash
      btn.classList.remove('is-spring-pop', 'is-neon-flash');
      void btn.offsetWidth;
      btn.classList.add(style === 'neon' && !isSubtle ? 'is-neon-flash' : 'is-spring-pop');
      setTimeout(function () { btn.classList.remove('is-spring-pop', 'is-neon-flash'); }, 480);

      if (isSubtle) return;

      if (style === 'neon') {
        var ring = document.createElement('span');
        ring.className = 'tactile-shockwave';
        ring.style.left = rect.left + 'px'; ring.style.top = rect.top + 'px';
        ring.style.width = rect.width + 'px'; ring.style.height = rect.height + 'px';
        ring.style.borderRadius = getComputedStyle(btn).borderRadius || '10px';
        document.body.appendChild(ring);
        animateAndRemove(ring, [{ transform: 'scale(1)', opacity: 0.85 }, { transform: 'scale(1.16)', opacity: 0 }], { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });

        spawnParticles('tactile-spark', 9, cx, cy, function (el, i, n, x, y) {
          el.style.left = (x - 2.75) + 'px'; el.style.top = (y - 2.75) + 'px';
          var a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.38, dist = 26 + Math.random() * 18;
          animateAndRemove(el, [
            { transform: 'translate3d(0,0,0) scale(1.15)', opacity: 1 },
            { transform: 'translate3d(' + (Math.cos(a) * dist).toFixed(1) + 'px,' + (Math.sin(a) * dist).toFixed(1) + 'px,0) scale(0.15)', opacity: 0 }
          ], { duration: 480, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' });
        });
      } else if (style === 'paper') {
        spawnParticles('tactile-graphite', 6, cx, cy, function (el, i, n, x, y) {
          el.style.left = (x - 2.5) + 'px'; el.style.top = (y - 2.5) + 'px';
          var a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.55, dist = 14 + Math.random() * 14;
          animateAndRemove(el, [
            { transform: 'translate3d(0,0,0) scale(1)', opacity: 0.78 },
            { transform: 'translate3d(' + (Math.cos(a) * dist).toFixed(1) + 'px,' + (Math.sin(a) * dist).toFixed(1) + 'px,0) scale(1.6)', opacity: 0 }
          ], { duration: 400, easing: 'ease-out', fill: 'forwards' });
        });
      } else if (style === 'journal') {
        spawnInkBlot(cx, cy, false);
        spawnParticles('tactile-ink-drop', 6, cx, cy, function (el, i, n, x, y) {
          var s = 3 + Math.random() * 4;
          el.style.width = s.toFixed(1) + 'px'; el.style.height = (s * (0.85 + Math.random() * 0.35)).toFixed(1) + 'px';
          el.style.left = (x - s / 2) + 'px'; el.style.top = (y - s / 2) + 'px';
          var a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.5, dist = 16 + Math.random() * 16;
          animateAndRemove(el, [
            { transform: 'translate3d(0,0,0) scale(1)', opacity: 0.9 },
            { transform: 'translate3d(' + (Math.cos(a) * dist).toFixed(1) + 'px,' + (Math.sin(a) * dist + 4).toFixed(1) + 'px,0) scale(0.35)', opacity: 0 }
          ], { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
        });
      } else if (style === 'terminal') {
        var ok = document.createElement('span');
        ok.className = 'tactile-ok-flash';
        ok.textContent = '[ OK ]';
        ok.style.left = (cx - 18) + 'px'; ok.style.top = (cy - 12) + 'px';
        document.body.appendChild(ok);
        animateAndRemove(ok, [
          { transform: 'translate3d(0,0,0)', opacity: 1 },
          { transform: 'translate3d(0,-18px,0)', opacity: 0 }
        ], { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
      } else if (style === 'glass') {
        var gRing = document.createElement('span');
        gRing.className = 'tactile-glass-ripple';
        var gSize = 28;
        gRing.style.width = gSize + 'px'; gRing.style.height = gSize + 'px';
        gRing.style.left = (cx - gSize / 2) + 'px'; gRing.style.top = (cy - gSize / 2) + 'px';
        document.body.appendChild(gRing);
        animateAndRemove(gRing, [
          { transform: 'scale(0.55)', opacity: 0.85 },
          { transform: 'scale(2.4)', opacity: 0 }
        ], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
      }
    }, true);
  }

  function bindCardEffects() {
    var MAX_TILT = 2.5;
    document.addEventListener('pointermove', function (e) {
      var card = e.target && e.target.closest ? e.target.closest('.tactile-card') : null;
      if (!card || !isMotionActive()) return;
      var preset = STYLE_PRESETS[state.style] || STYLE_PRESETS.basic;
      var wantSpotlight = state.style === 'neon';
      var wantTilt = Boolean(preset.tilt) && state.motion === 'full';
      if (!wantSpotlight && !wantTilt) return;

      var rect = card.getBoundingClientRect();
      var mx = e.clientX - rect.left, my = e.clientY - rect.top;
      if (wantSpotlight) {
        card.style.setProperty('--mx', mx.toFixed(1) + 'px');
        card.style.setProperty('--my', my.toFixed(1) + 'px');
      }
      if (wantTilt && rect.width > 0 && rect.height > 0) {
        var nx = Math.max(-1, Math.min(1, (mx / rect.width - 0.5) * 2));
        var ny = Math.max(-1, Math.min(1, (my / rect.height - 0.5) * 2));
        card.classList.add('is-tilting');
        card.style.setProperty('--tilt-rx', (-ny * MAX_TILT).toFixed(2) + 'deg');
        card.style.setProperty('--tilt-ry', (nx * MAX_TILT).toFixed(2) + 'deg');
      }
    });

    document.addEventListener('pointerout', function (e) {
      var card = e.target && e.target.closest ? e.target.closest('.tactile-card') : null;
      if (!card) return;
      if (e.relatedTarget && card.contains(e.relatedTarget)) return;
      card.classList.remove('is-tilting');
      card.style.setProperty('--tilt-rx', '0deg');
      card.style.setProperty('--tilt-ry', '0deg');
    });

    document.addEventListener('pointerdown', function (e) {
      if (state.style !== 'journal' || !isMotionActive() || state.motion !== 'full') return;
      var card = e.target && e.target.closest ? e.target.closest('.tactile-card') : null;
      if (!card || (e.target.closest && e.target.closest('button'))) return;
      spawnInkBlot(e.clientX, e.clientY, true);
    });

    // Terminal Braille spinner for any .tactile-card.is-running-job .tactile-braille-spinner
    var bIdx = 0;
    setInterval(function () {
      if (state.style !== 'terminal' || isReducedMotion() || document.hidden) return;
      var spinners = document.querySelectorAll('.tactile-card.is-running-job .tactile-braille-spinner');
      if (!spinners.length) return;
      bIdx = (bIdx + 1) % BRAILLE_FRAMES.length;
      spinners.forEach(function (s) { s.textContent = BRAILLE_FRAMES[bIdx]; });
    }, 85);
  }

  function createHeaderController(headerEl) {
    if (!headerEl) return null;
    var bar = headerEl.querySelector('.tactile-header-progress');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'tactile-header-progress';
      bar.setAttribute('aria-hidden', 'true');
      headerEl.appendChild(bar);
    }
    var raf = 0;
    function update() {
      var y = window.scrollY || window.pageYOffset || 0;
      var max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      headerEl.classList.toggle('is-scrolled', isMotionActive() && y > 8);
      bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }
    function onScroll() {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; update(); });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', update);
    update();
    return {
      update: update,
      destroy: function () {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', update);
      }
    };
  }

  /* ==========================================================================
     PUBLIC API: window.TactileKit
     ========================================================================== */
  function init(options) {
    options = options || {};
    if (options.storagePrefix) cfg.storagePrefix = String(options.storagePrefix);
    if (options.defaultStyle && VALID_STYLES.indexOf(options.defaultStyle) >= 0) cfg.defaultStyle = options.defaultStyle;
    if (options.defaultMode && VALID_MODES.indexOf(options.defaultMode) >= 0) cfg.defaultMode = options.defaultMode;
    if (options.defaultMotion && VALID_MOTIONS.indexOf(options.defaultMotion) >= 0) cfg.defaultMotion = options.defaultMotion;
    if (options.defaultSound === 'on' || options.defaultSound === true) cfg.defaultSound = 'on';
    if (options.defaultAccent) cfg.defaultAccent = options.defaultAccent;
    if (Array.isArray(options.styles) && options.styles.length) {
      cfg.styles = options.styles.filter(function (s) { return VALID_STYLES.indexOf(s) >= 0; });
    }
    if (typeof options.includeAccent === 'boolean') cfg.includeAccent = options.includeAccent;
    if (typeof options.onStyleChange === 'function') cfg.onStyleChange = options.onStyleChange;
    if (typeof options.onModeChange === 'function') cfg.onModeChange = options.onModeChange;
    if (typeof options.onTabChange === 'function') cfg.onTabChange = options.onTabChange;

    // Load persisted state
    var savedStyle = lsGet('style');
    var savedMode = lsGet('mode');
    var savedMotion = lsGet('motion');
    var savedSound = lsGet('sound');
    var savedAccent = lsGet('accent');
    var savedCustom = lsGet('accent-custom');

    state.style = VALID_STYLES.indexOf(savedStyle) >= 0 ? savedStyle : cfg.defaultStyle;
    state.mode = VALID_MODES.indexOf(savedMode) >= 0 ? savedMode : cfg.defaultMode;
    state.motion = VALID_MOTIONS.indexOf(savedMotion) >= 0 ? savedMotion : cfg.defaultMotion;
    state.sound = savedSound ? savedSound === 'on' : cfg.defaultSound === 'on';
    state.accent = AccentEngine.normalise(savedAccent || cfg.defaultAccent);
    if (savedCustom && AccentEngine.normalise(savedCustom).charAt(0) === '#') state.lastCustomAccent = savedCustom;
    if (state.accent.charAt(0) === '#') state.lastCustomAccent = state.accent;

    pendingStyle = state.style;
    pendingMode = state.mode;

    AccentEngine.apply(state.accent);
    applyThemeImmediate(state.style, state.mode);

    if (!initialized) {
      initialized = true;
      bindGlobalButtonFeedback();
      bindCardEffects();

      if (typeof osDarkQuery.addEventListener === 'function') {
        osDarkQuery.addEventListener('change', function () {
          if (state.mode === 'system') applyThemeImmediate(state.style, 'system');
        });
      }
    }

    var triggerEl = elFrom(options.pickerTrigger || '[data-tactile-picker-trigger]');
    if (triggerEl && !popoverEl) buildStylePopover(triggerEl);

    var tabsEl = elFrom(options.tabs || '.tactile-tabs');
    if (tabsEl) {
      if (tabController && typeof tabController.destroy === 'function') {
        tabController.destroy();
        tabController = null;
      }
      var panels = options.panels
        ? (typeof options.panels === 'string' ? document.querySelectorAll(options.panels) : options.panels)
        : null;
      tabController = createTabController(tabsEl, panels);
    }

    var headerEl = elFrom(options.header || '.tactile-header');
    if (headerEl) {
      if (headerController && typeof headerController.destroy === 'function') {
        headerController.destroy();
        headerController = null;
      }
      headerController = createHeaderController(headerEl);
    }

    return window.TactileKit;
  }

  window.TactileKit = {
    init: init,
    toast: showToast,
    setStyle: function (style, originEl) { requestTheme(style, pendingMode || state.mode, originEl, false); },
    setMode: function (mode, originEl) { requestTheme(pendingStyle || state.style, mode, originEl, false); },
    setMotion: function (level) { applyMotion(level, false); },
    setSound: function (enabled) { applySound(enabled, false); },
    setAccent: function (val) { applyAccent(val, false); },
    activateTab: function (idxOrId) { if (tabController) tabController.activate(idxOrId); },
    getState: function () { return Object.assign({}, state); },
    playSound: function (type) {
      if (type === 'thock') playMarbleThock();
      else if (type === 'flap') playFlapTick(0);
      else if (type === 'chime') playChime();
      else playClickSound();
    }
  };
})();
