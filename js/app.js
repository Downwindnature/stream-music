/* =========================================================
 * 直播音樂台 — 播放引擎與介面
 * 歌單在 js/songs.js，平常只要改那個檔案；這個檔案不用動。
 * ========================================================= */
(() => {
  'use strict';

  // ---------- 基本設定 ----------
  const SCENES = [
    { id: 'opening', name: '開場音樂', key: '1' },
    { id: 'prebattle', name: '戰鬥前音樂', key: '2' },
    { id: 'battle', name: '戰鬥音樂', key: '3' },
    { id: 'ending', name: '散場音樂', key: '4' },
  ];
  const SCENE = Object.fromEntries(SCENES.map((s) => [s.id, s]));
  const MODES = [
    { id: 'order', label: '順序' },
    { id: 'shuffle', label: '隨機' },
    { id: 'smart', label: '智能隨機' },
    { id: 'repeat', label: '單曲循環' },
  ];
  const DEFAULTS = {
    fadeOut: 4,
    fadeIn: 3,
    overlap: true,
    normalize: true,
    volume: 80,
    modes: { opening: 'order', prebattle: 'order', battle: 'smart', ending: 'order' },
    smartMinutes: { opening: 7, prebattle: 7, battle: 7, ending: 7 },
  };
  const STORE_KEY = 'stream-music-console/v1';
  const TARGET_LUFS = -16; // 平衡後每首歌的目標響度
  const ASSUMED_LUFS = -9; // 沒量過的歌，先當作一般流行歌的響度
  const PEAK_CEILING_DB = -1; // 平衡時峰值壓在 -1 dB 以下，避免破音
  const MAX_FADE = 20;
  const RESUME_MIN_LENGTH = 600; // 10 分鐘以上的長曲，停下後下次接著播
  const REPLAN_MIN_LEFT = 45; // 智能隨機：本局剩不到 45 秒時按下一首，就直接開新的一局
  const FILTER_MIN_SONGS = 13; // 超過 12 首的分類會出現搜尋框

  const $ = (id) => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const now = () => performance.now() / 1000;

  function fmt(sec, round) {
    if (!isNum(sec) || sec < 0) return '–:––';
    const s = round ? Math.round(sec) : Math.floor(sec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ---------- 讀取歌單 ----------
  const RAW = window.MUSIC_LIBRARY;
  const library = {};
  for (const sc of SCENES) {
    const list = RAW && Array.isArray(RAW[sc.id]) ? RAW[sc.id] : [];
    library[sc.id] = list.map(normalizeSong).filter(Boolean);
  }
  const hasAnySong = SCENES.some((s) => library[s.id].length > 0);

  function normalizeSong(x) {
    if (!x) return null;
    const clean = (f) => (typeof f === 'string' ? f.trim() : '');
    let files = Array.isArray(x.files) ? x.files.map(clean).filter(Boolean) : [];
    if (!files.length && clean(x.file)) files = [clean(x.file)];
    if (!files.length) return null;
    const lengths = Array.isArray(x.lengths) ? x.lengths : [];
    return {
      title: String(x.title || titleFromFile(files[0])),
      artist: x.artist ? String(x.artist) : '',
      parts: files.map((f, i) => ({ file: f, length: isNum(lengths[i]) && lengths[i] > 0 ? lengths[i] : null })),
      start: isNum(x.start) && x.start > 0 ? x.start : 0,
      end: isNum(x.end) && x.end > 0 ? x.end : null,
      lufs: isNum(x.lufs) ? x.lufs : null,
      peak: isNum(x.peak) ? x.peak : null,
      resume: typeof x.resume === 'boolean' ? x.resume : null,
      key: files.join('|'),
    };
  }

  function titleFromFile(f) {
    const base = String(f).split('/').pop().replace(/\.[^.]+$/, '');
    try { return decodeURIComponent(base); } catch (e) { return base; }
  }

  // 每個音檔的狀態（長度、是否缺檔），同一個檔案放在多個分類時共用
  const files = new Map();
  function fileState(f) {
    if (!files.has(f)) files.set(f, { duration: null, missing: false });
    return files.get(f);
  }

  function partLength(p) {
    return p.length != null ? p.length : fileState(p.file).duration;
  }

  function totalLength(song) {
    let sum = 0;
    for (const p of song.parts) {
      const L = partLength(p);
      if (!isNum(L)) return NaN;
      sum += L;
    }
    return sum;
  }

  function songLength(song) {
    const total = totalLength(song);
    const end = song.end != null ? (isNum(total) ? Math.min(song.end, total) : song.end) : total;
    return isNum(end) ? Math.max(0, end - song.start) : NaN;
  }

  function isMissing(song) {
    return song.parts.some((p) => fileState(p.file).missing);
  }

  function isResumable(song) {
    if (song.resume != null) return song.resume;
    const L = songLength(song);
    return isNum(L) && L >= RESUME_MIN_LENGTH;
  }

  // ---------- 設定（記在這台電腦的瀏覽器裡） ----------
  const settings = loadSettings();

  function loadSettings() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { saved = {}; }
    const s = Object.assign({}, DEFAULTS, saved);
    s.modes = Object.assign({}, DEFAULTS.modes, saved.modes || {});
    s.smartMinutes = Object.assign({}, DEFAULTS.smartMinutes, saved.smartMinutes || {});
    s.fadeOut = sanitizeFade(s.fadeOut, DEFAULTS.fadeOut);
    s.fadeIn = sanitizeFade(s.fadeIn, DEFAULTS.fadeIn);
    s.overlap = s.overlap !== false;
    s.normalize = s.normalize !== false;
    s.volume = isNum(s.volume) ? clamp(Math.round(s.volume), 0, 100) : DEFAULTS.volume;
    for (const sc of SCENES) {
      if (!MODES.some((m) => m.id === s.modes[sc.id])) s.modes[sc.id] = DEFAULTS.modes[sc.id];
      s.smartMinutes[sc.id] = sanitizeMinutes(s.smartMinutes[sc.id], DEFAULTS.smartMinutes[sc.id]);
    }
    return s;
  }

  function sanitizeFade(v, fallback) {
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return isNum(n) ? Math.round(clamp(n, 0, MAX_FADE) * 10) / 10 : fallback;
  }

  function sanitizeMinutes(v, fallback) {
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return isNum(n) ? Math.round(clamp(n, 1, 60) * 2) / 2 : fallback;
  }

  function saveSettings() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch (e) { /* 存不了就只在這次有效 */ }
  }

  // ---------- 聲音引擎 ----------
  // 用網址開（GitHub Pages）時走 Web Audio：淡入淡出在音訊執行緒上跑，分頁放在背景也一樣順。
  // 直接雙擊 index.html（file://）時，瀏覽器不讓 Web Audio 讀本機音檔，改用相容模式調整音量。
  const AC = window.AudioContext || window.webkitAudioContext;
  const engine = {
    webAudio: location.protocol !== 'file:' && !!AC,
    ctx: null,
    master: null,
    voices: new Set(),
    ticker: 0,
    muted: false,
  };

  function ensureEngine() {
    if (!engine.webAudio) return;
    if (!engine.ctx) {
      try {
        try { engine.ctx = new AC({ latencyHint: 'playback' }); } catch (e) { engine.ctx = new AC(); }
        engine.master = engine.ctx.createGain();
        engine.master.gain.value = masterLevel();
        engine.master.connect(engine.ctx.destination);
      } catch (e) {
        engine.webAudio = false;
        engine.ctx = null;
        engine.master = null;
        showModeNote();
        return;
      }
    }
    if (engine.ctx.state !== 'running') engine.ctx.resume().catch(() => {});
  }

  const clock = () => (engine.ctx ? engine.ctx.currentTime : performance.now() / 1000);

  // 音量滑桿 0–100 → 實際音量（平方曲線，聽起來比較線性）
  function masterLevel() {
    return engine.muted ? 0 : Math.pow(settings.volume / 100, 2);
  }

  function applyMaster(fast) {
    if (engine.ctx) {
      const t = engine.ctx.currentTime;
      const g = engine.master.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.setTargetAtTime(masterLevel(), t, fast ? 0.015 : 0.05);
    } else {
      engine.voices.forEach((v) => v.applyVolume());
    }
  }

  // 每首歌的音量校正（把響度拉到差不多）
  function trimGain(song) {
    if (!settings.normalize) return 1;
    const lufs = song.lufs != null ? song.lufs : ASSUMED_LUFS;
    let g = Math.pow(10, (TARGET_LUFS - lufs) / 20);
    if (song.peak != null) g = Math.min(g, Math.pow(10, (PEAK_CEILING_DB - song.peak) / 20));
    return clamp(g, 0.05, 1);
  }

  // 淡入用 sin、淡出用 cos（等功率曲線，交叉淡化時總音量不會凹一塊）
  function envShape(from, to, x) {
    x = clamp(x, 0, 1);
    return to >= from
      ? from + (to - from) * Math.sin((x * Math.PI) / 2)
      : to + (from - to) * Math.cos((x * Math.PI) / 2);
  }

  function kickTicker() {
    if (engine.ctx || engine.ticker) return;
    engine.ticker = setInterval(() => {
      const t = clock();
      let busy = false;
      engine.voices.forEach((v) => {
        v.applyVolume();
        if (t <= v.env.t0 + v.env.dur + 0.05) busy = true;
      });
      if (!busy) {
        clearInterval(engine.ticker);
        engine.ticker = 0;
      }
    }, 25);
  }

  // 一個 Voice = 一首正在（或即將）發聲的歌。換歌時舊的淡出、新的淡入，兩個可以同時存在。
  // 很長的曲子可以拆成好幾個檔案（parts），會一段接一段無縫播放。
  let voiceSeq = 0;
  class Voice {
    constructor(sceneId, index) {
      this.id = ++voiceSeq;
      this.sceneId = sceneId;
      this.index = index;
      this.song = library[sceneId][index];
      this.parts = this.song.parts;
      this.state = 'pending'; // pending → starting → live ⇄ pausing/paused → out → dead
      this.env = { from: 0, to: 0, t0: 0, dur: 0 };
      this.trim = trimGain(this.song);
      this.timers = {};
      this.advanced = false;
      this.k = 0; // 目前在播第幾段
      this.elems = [];
      if (engine.ctx) {
        this.envNode = engine.ctx.createGain();
        this.envNode.gain.value = 0;
        this.trimNode = engine.ctx.createGain();
        this.trimNode.gain.value = this.trim;
        this.envNode.connect(this.trimNode);
        this.trimNode.connect(engine.master);
      }
      engine.voices.add(this);
    }

    get audio() {
      const r = this.elems[this.k];
      return r ? r.audio : null;
    }

    get startAt() { return this.song.start; }

    get endAt() {
      const total = totalLength(this.song);
      const e = this.song.end;
      if (e != null) return isNum(total) ? Math.min(e, total) : e;
      return total;
    }

    partStart(k) {
      let t = 0;
      for (let i = 0; i < k; i++) {
        const L = partLength(this.parts[i]);
        if (!isNum(L)) return NaN;
        t += L;
      }
      return t;
    }

    // 整首歌目前播到第幾秒
    pos() {
      const a = this.audio;
      const base = this.partStart(this.k);
      return (isNum(base) ? base : 0) + (a ? a.currentTime || 0 : 0);
    }

    // 整首歌的第 t 秒在哪一段
    locate(t) {
      let acc = 0;
      for (let k = 0; k < this.parts.length; k++) {
        const L = partLength(this.parts[k]);
        if (k === this.parts.length - 1 || !isNum(L) || t < acc + L) return { k, offset: Math.max(0, t - acc) };
        acc += L;
      }
      return { k: 0, offset: Math.max(0, t) };
    }

    el(k) {
      if (this.elems[k]) return this.elems[k];
      const a = new Audio();
      a.preload = 'auto';
      const rec = { audio: a, source: null, failed: false };
      if (engine.ctx) {
        rec.source = engine.ctx.createMediaElementSource(a);
        rec.source.connect(this.envNode);
      } else {
        a.volume = 0;
      }
      const file = this.parts[k].file;
      a.addEventListener('loadedmetadata', () => {
        const fs = fileState(file);
        const changed = fs.missing || !isNum(fs.duration);
        fs.missing = false;
        if (isNum(a.duration)) fs.duration = a.duration;
        if (changed) renderScenes();
      });
      a.addEventListener('timeupdate', () => {
        if (this.elems[this.k] !== rec) return;
        this.preloadNext();
        onVoiceTime(this);
      });
      a.addEventListener('ended', () => {
        if (this.elems[this.k] === rec) this.partEnded();
      });
      a.addEventListener('error', () => {
        if (this.state === 'dead' || !a.getAttribute('src')) return;
        rec.failed = true;
        fileState(file).missing = true;
        if (this.elems[this.k] === rec) onVoiceError(this);
      });
      a.src = file;
      this.elems[k] = rec;
      return rec;
    }

    release(rec) {
      if (!rec) return;
      const a = rec.audio;
      try { a.pause(); } catch (e) { /* 忽略 */ }
      try { a.removeAttribute('src'); a.load(); } catch (e) { /* 忽略 */ }
      if (rec.source) {
        try { rec.source.disconnect(); } catch (e) { /* 忽略 */ }
      }
    }

    // 下一段剩 30 秒時先載入，接起來才不會卡
    preloadNext() {
      if (this.k + 1 >= this.parts.length || this.elems[this.k + 1]) return;
      const a = this.audio;
      if (a && isNum(a.duration) && a.duration - a.currentTime < 30) this.el(this.k + 1);
    }

    partEnded() {
      if (this.state === 'dead') return;
      if (this.k + 1 >= this.parts.length) {
        onVoiceEnded(this);
        return;
      }
      const prev = this.elems[this.k];
      this.k += 1;
      const rec = this.el(this.k);
      if (rec.failed) {
        onVoiceError(this);
        return;
      }
      const a = rec.audio;
      if (a.currentTime > 0.05) {
        try { a.currentTime = 0; } catch (e) { /* 忽略 */ }
      }
      this.applyVolume();
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
      this.release(prev);
      this.elems[this.k - 1] = null;
    }

    seek(t) {
      const { k, offset } = this.locate(t);
      if (k === this.k && this.audio) {
        try { this.audio.currentTime = offset; } catch (e) { /* 忽略 */ }
        return;
      }
      const cur = this.audio;
      const wasPlaying = !!cur && !cur.paused;
      this.elems.forEach((r, i) => {
        if (r && i !== k) {
          this.release(r);
          this.elems[i] = null;
        }
      });
      this.k = k;
      const a = this.el(k).audio;
      this.applyVolume();
      const go = () => {
        try { a.currentTime = offset; } catch (e) { /* 忽略 */ }
        if (wasPlaying && this.state !== 'dead') {
          const p = a.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      };
      if (a.readyState >= 1) go();
      else a.addEventListener('loadedmetadata', go, { once: true });
    }

    get fadingIn() {
      const e = this.env;
      return e.to > e.from && clock() < e.t0 + e.dur;
    }

    level(t = clock()) {
      const e = this.env;
      if (t >= e.t0 + e.dur) return e.to;
      if (t <= e.t0) return e.from;
      return envShape(e.from, e.to, (t - e.t0) / e.dur);
    }

    applyVolume() {
      if (this.envNode || this.state === 'dead') return;
      const v = clamp(this.level() * this.trim * masterLevel(), 0, 1);
      this.elems.forEach((r) => { if (r) r.audio.volume = v; });
    }

    ramp(target, dur) {
      const t = clock();
      const cur = this.level(t);
      const d = Math.max(0.03, dur || 0);
      const lead = engine.ctx ? 0.012 : 0;
      this.env = { from: cur, to: target, t0: t + lead, dur: d };
      if (this.envNode) {
        const p = this.envNode.gain;
        try {
          p.cancelScheduledValues(t);
          p.setValueAtTime(cur, t);
          const n = clamp(Math.round(d * 60), 8, 1200);
          const curve = new Float32Array(n);
          for (let i = 0; i < n; i++) curve[i] = envShape(cur, target, i / (n - 1));
          p.setValueCurveAtTime(curve, t + lead, d);
        } catch (err) {
          try {
            p.cancelScheduledValues(t);
            p.setValueAtTime(cur, t);
            p.linearRampToValueAtTime(target, t + d);
          } catch (e) {
            p.value = target;
          }
        }
      } else {
        this.applyVolume();
        kickTicker();
      }
    }

    setTrim(g) {
      this.trim = g;
      if (this.trimNode) {
        const t = engine.ctx.currentTime;
        const p = this.trimNode.gain;
        p.cancelScheduledValues(t);
        p.setValueAtTime(p.value, t);
        p.setTargetAtTime(g, t, 0.15);
      } else {
        this.applyVolume();
      }
    }

    begin(fadeIn, delay, startPos) {
      this.startPos = isNum(startPos) ? startPos : this.song.start;
      const go = () => {
        if (this.state !== 'pending') return;
        this.state = 'starting';
        const { k, offset } = this.locate(this.startPos);
        this.k = k;
        const a = this.el(k).audio;
        const kick = () => {
          if (this.state !== 'starting') return;
          if (offset > 0 && Math.abs(a.currentTime - offset) > 0.25) {
            try { a.currentTime = offset; } catch (e) { /* 有些瀏覽器還沒準備好時會丟錯，忽略 */ }
          }
          a.addEventListener('playing', () => {
            if (this.state !== 'starting') return;
            this.state = 'live';
            player.errorStreak = 0;
            this.ramp(1, fadeIn);
            refresh();
          }, { once: true });
          const p = a.play();
          if (p && typeof p.catch === 'function') {
            p.catch((err) => {
              if (this.state === 'dead' || (err && err.name === 'AbortError')) return;
              if (err && err.name === 'NotAllowedError') blockedByBrowser(this);
              else onVoiceError(this);
            });
          }
          refresh();
        };
        if (a.readyState >= 1) kick();
        else a.addEventListener('loadedmetadata', kick, { once: true });
      };
      if (delay > 0.02) this.timers.delay = setTimeout(go, delay * 1000);
      else go();
    }

    pause(fadeOut) {
      if (this.state !== 'live') return;
      this.state = 'pausing';
      this.ramp(0, fadeOut);
      clearTimeout(this.timers.pause);
      this.timers.pause = setTimeout(() => {
        if (this.state !== 'pausing') return;
        if (this.audio) this.audio.pause();
        this.state = 'paused';
        refresh();
      }, Math.max(0.03, fadeOut) * 1000 + 40);
    }

    resume(fadeIn) {
      if (this.state !== 'pausing' && this.state !== 'paused') return;
      clearTimeout(this.timers.pause);
      this.state = 'live';
      const a = this.audio;
      if (a && a.paused) {
        const p = a.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      this.ramp(1, fadeIn);
    }

    isAudible() {
      const a = this.audio;
      return (this.state === 'live' || this.state === 'pausing') && !!a && !a.paused && this.level() > 0.0005;
    }

    stop(fadeOut) {
      if (this.state === 'dead' || this.state === 'out') return;
      Object.values(this.timers).forEach(clearTimeout);
      this.timers = {};
      if (!this.isAudible()) {
        this.destroy();
        return;
      }
      const d = Math.max(0.03, fadeOut);
      this.state = 'out';
      this.ramp(0, d);
      this.timers.kill = setTimeout(() => this.destroy(), d * 1000 + 150);
    }

    destroy() {
      if (this.state === 'dead') return;
      this.state = 'dead';
      Object.values(this.timers).forEach(clearTimeout);
      this.timers = {};
      this.elems.forEach((r) => this.release(r));
      this.elems = [];
      if (this.envNode) {
        try {
          this.envNode.disconnect();
          this.trimNode.disconnect();
        } catch (e) { /* 忽略 */ }
      }
      engine.voices.delete(this);
    }
  }

  // ---------- 播放邏輯 ----------
  const player = {
    current: null, // 正在播的 Voice
    scene: null, // 目前（或最後）的情境
    last: null, // 停止後記住最後一首 { sceneId, index }
    errorStreak: 0,
  };

  const sceneState = {};
  for (const sc of SCENES) sceneState[sc.id] = { next: 0, bag: [], queued: null, last: -1, recent: [], set: null, nextSet: null };

  const resumeAt = new Map(); // 長曲上次停在哪裡

  function playable(sceneId, i) {
    const s = library[sceneId][i];
    return !!s && !isMissing(s);
  }

  // 這個情境接下來要播哪一首（畫面上的「下一首」也是用這個）
  function upcoming(sceneId, opts) {
    const skip = !!(opts && opts.skip);
    const n = library[sceneId].length;
    if (!n) return -1;
    const st = sceneState[sceneId];
    const mode = settings.modes[sceneId];
    const v = player.current;
    const live = !!v && v.sceneId === sceneId;
    if (mode === 'smart') {
      if (live && st.set && st.set.pos + 1 < st.set.plan.length) return st.set.plan[st.set.pos + 1];
      return ensureNextSet(sceneId).plan[0];
    }
    if (mode === 'repeat' && !skip && live) return v.index;
    if (mode === 'shuffle') {
      if (st.queued == null || st.queued >= n || !playable(sceneId, st.queued)) st.queued = drawFromBag(sceneId);
      return st.queued;
    }
    for (let k = 0; k < n; k++) {
      const i = (st.next + k) % n;
      if (playable(sceneId, i)) return i;
    }
    return st.next % n;
  }

  // 隨機：整輪播完才會重複，也不會連續播同一首
  function drawFromBag(sceneId) {
    const n = library[sceneId].length;
    const st = sceneState[sceneId];
    const ok = (i) => playable(sceneId, i);
    st.bag = st.bag.filter((i) => i < n);
    if (!st.bag.some(ok)) st.bag = Array.from({ length: n }, (_, i) => i);
    const cur = player.current && player.current.sceneId === sceneId ? player.current.index : -1;
    const rules = [
      (i) => ok(i) && i !== cur && i !== st.last,
      (i) => ok(i) && i !== cur,
      (i) => ok(i),
      () => true,
    ];
    for (const rule of rules) {
      const pool = st.bag.filter(rule);
      if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
    }
    return 0;
  }

  function consume(sceneId, idx) {
    const st = sceneState[sceneId];
    const n = library[sceneId].length;
    st.next = (idx + 1) % n;
    st.bag = st.bag.filter((i) => i !== idx);
    st.queued = null;
    st.last = idx;
    st.recent.push(idx);
    const cap = Math.max(1, Math.min(30, Math.floor(n / 2)));
    while (st.recent.length > cap) st.recent.shift();
    if (st.nextSet && st.nextSet.plan.includes(idx)) st.nextSet = null;
  }

  // ---------- 智能隨機：每局隨機湊滿目標分鐘數 ----------
  function smartTarget(sceneId) {
    return settings.smartMinutes[sceneId] * 60;
  }

  // 換歌時兩首會重疊多久（同時淡出淡入才會重疊）
  function overlapFor(len) {
    return settings.overlap ? Math.min(settings.fadeOut, Math.max(0, len / 3)) : 0;
  }

  // 第一首完全隨機；不夠長就再隨機挑「塞得進剩下時間」的歌補上。
  // 試很多種隨機組合，留下最接近目標的那一組；湊不滿也沒關係。
  function buildSet(sceneId, opts) {
    const o = opts || {};
    const list = library[sceneId];
    const n = list.length;
    const st = sceneState[sceneId];
    const budget = isNum(o.budget) ? o.budget : smartTarget(sceneId);
    const ex = new Set(o.exclude || []);
    const cur = player.current && player.current.sceneId === sceneId ? player.current.index : -1;
    const recent = new Set(st.recent);
    const lenOf = (i) => songLength(list[i]);
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

    let pool = [];
    for (let i = 0; i < n; i++) if (playable(sceneId, i) && !ex.has(i) && i !== cur && !recent.has(i)) pool.push(i);
    if (pool.length < 3) {
      pool = [];
      for (let i = 0; i < n; i++) if (playable(sceneId, i) && !ex.has(i) && i !== cur) pool.push(i);
    }
    if (!pool.length) for (let i = 0; i < n; i++) if (playable(sceneId, i)) pool.push(i);
    if (!pool.length) pool = [0];

    const first = isNum(o.first) ? o.first : pick(pool);
    const firstLen = lenOf(first);
    const set = { plan: [first], total: firstLen, pos: 0 };
    if (!isNum(firstLen) || firstLen >= budget) return set;

    const fill = pool.filter((i) => i !== first && isNum(lenOf(i)) && lenOf(i) > 0);
    let best = { seq: [], total: firstLen };
    for (let attempt = 0; attempt < 240 && fill.length; attempt++) {
      const avail = fill.slice();
      const seq = [];
      let tot = firstLen;
      let prevLen = firstLen;
      for (;;) {
        const room = budget - (tot - overlapFor(prevLen));
        const fits = avail.filter((i) => lenOf(i) <= room);
        if (!fits.length) break;
        const x = pick(fits);
        const L = lenOf(x);
        seq.push(x);
        tot = tot - overlapFor(prevLen) + L;
        prevLen = L;
        avail.splice(avail.indexOf(x), 1);
      }
      if (tot > best.total) best = { seq, total: tot };
      if (budget - best.total < 2) break;
    }
    set.plan.push(...best.seq);
    set.total = best.total;
    return set;
  }

  function ensureNextSet(sceneId) {
    const st = sceneState[sceneId];
    if (!st.nextSet) {
      const exclude = st.set ? st.set.plan.slice() : [];
      st.nextSet = buildSet(sceneId, { exclude });
    }
    return st.nextSet;
  }

  function beginRound(sceneId, set, elapsed) {
    const st = sceneState[sceneId];
    set.pos = 0;
    set.roundTarget = smartTarget(sceneId);
    set.planStart = elapsed || 0;
    set.before = 0;
    set.t0 = now() - (elapsed || 0);
    st.set = set;
    st.nextSet = null;
  }

  // 同一局裡重新安排剩下的時間（按下一首或手動點歌時）
  function replanRound(sceneId, first) {
    const st = sceneState[sceneId];
    const old = st.set;
    const elapsed = now() - old.t0;
    const left = old.roundTarget - elapsed;
    if (left <= REPLAN_MIN_LEFT) return false;
    const played = old.plan.slice(0, old.pos + 1).filter((i) => i !== first);
    const set = buildSet(sceneId, { budget: left, first, exclude: played });
    set.pos = 0;
    set.roundTarget = old.roundTarget;
    set.planStart = elapsed;
    set.before = old.before + old.pos + 1;
    set.t0 = old.t0;
    st.set = set;
    st.nextSet = null;
    return true;
  }

  function endRound(sceneId) {
    const st = sceneState[sceneId];
    if (st) st.set = null;
  }

  function smartNext(sceneId, auto) {
    const st = sceneState[sceneId];
    const v = player.current;
    const live = !!v && v.sceneId === sceneId;
    if (auto && st.set && st.set.pos + 1 < st.set.plan.length) {
      st.set.pos += 1;
      startTrack(sceneId, st.set.plan[st.set.pos], { keepRound: true });
      return;
    }
    if (!auto && live && st.set && replanRound(sceneId)) {
      startTrack(sceneId, st.set.plan[0], { keepRound: true, remember: false });
      return;
    }
    const set = auto && st.nextSet ? st.nextSet : buildSet(sceneId, { exclude: live ? [v.index] : [] });
    beginRound(sceneId, set);
    startTrack(sceneId, set.plan[0], { keepRound: true, remember: auto });
  }

  // ---------- 換歌 ----------
  function remainingFadeOut() {
    const t = clock();
    let r = 0;
    engine.voices.forEach((v) => {
      if (v.state === 'out') r = Math.max(r, v.env.t0 + v.env.dur - t);
    });
    return Math.max(0, r);
  }

  // 長曲被打斷時記住位置；自然播完或手動跳過就忘掉
  function rememberPosition(v, keep) {
    const song = v.song;
    if (!isResumable(song)) return;
    if (!keep || v.advanced) {
      resumeAt.delete(song.key);
      return;
    }
    if (v.state !== 'live' && v.state !== 'pausing' && v.state !== 'paused') return;
    const p = v.pos();
    const end = v.endAt;
    if (isNum(end) && p > end - 30) resumeAt.delete(song.key);
    else resumeAt.set(song.key, Math.max(song.start, p - 1.5));
  }

  let skyTimer = 0;

  function startTrack(sceneId, index, opts) {
    const o = opts || {};
    const list = library[sceneId];
    if (!list || !list[index]) return;
    ensureEngine();
    const fadeIn = settings.fadeIn;
    const fadeOut = settings.fadeOut;
    const prevSky = stage.dataset.sky || '';
    const old = player.current;
    if (old) {
      rememberPosition(old, o.remember !== false);
      if (old.sceneId !== sceneId) endRound(old.sceneId);
      old.stop(fadeOut);
    }
    if (!o.keepRound && settings.modes[sceneId] !== 'smart') endRound(sceneId);
    const delay = settings.overlap ? 0 : remainingFadeOut();

    const song = list[index];
    const startPos = isResumable(song) && resumeAt.has(song.key) ? resumeAt.get(song.key) : song.start;
    const v = new Voice(sceneId, index);
    v.resumed = startPos > song.start + 1;
    player.current = v;
    player.scene = sceneId;
    player.last = null;
    consume(sceneId, index);
    v.begin(fadeIn, delay, startPos);

    // 上方的天空跟著音樂一起換
    clearTimeout(skyTimer);
    if (prevSky !== sceneId) {
      if (delay > 0.05) {
        skyTo('', delay);
        skyTimer = setTimeout(() => skyTo(sceneId, fadeIn), delay * 1000);
      } else {
        skyTo(sceneId, fadeIn);
      }
    }
    refresh();
    revealPlaying();
  }

  function goScene(sceneId) {
    if (!library[sceneId].length) {
      toast(`「${SCENE[sceneId].name}」還沒有歌，請先在 js/songs.js 加歌。`);
      return;
    }
    const v = player.current;
    if (v && v.sceneId === sceneId) {
      // 已經在播這一類：暫停中就繼續，播放中就不打斷
      if (v.state === 'pausing' || v.state === 'paused') resume(v);
      return;
    }
    if (settings.modes[sceneId] === 'smart') {
      const set = ensureNextSet(sceneId);
      beginRound(sceneId, set);
      startTrack(sceneId, set.plan[0], { keepRound: true });
      return;
    }
    startTrack(sceneId, upcoming(sceneId));
  }

  function playTrack(sceneId, index) {
    const v = player.current;
    const live = !!v && v.sceneId === sceneId;
    if (live && v.index === index) {
      if (v.state === 'pausing' || v.state === 'paused') resume(v);
      return;
    }
    if (settings.modes[sceneId] === 'smart') {
      const st = sceneState[sceneId];
      if (!(live && st.set && replanRound(sceneId, index))) beginRound(sceneId, buildSet(sceneId, { first: index }));
      startTrack(sceneId, index, { keepRound: true });
      return;
    }
    startTrack(sceneId, index);
  }

  function next(opts) {
    const auto = !!(opts && opts.auto);
    const v = player.current;
    const sceneId = v ? v.sceneId : player.scene;
    if (!sceneId || !library[sceneId].length) return;
    if (settings.modes[sceneId] === 'smart') {
      smartNext(sceneId, auto);
      return;
    }
    startTrack(sceneId, upcoming(sceneId, { skip: !auto }), { remember: auto });
  }

  function pause(v) {
    stage.style.setProperty('--pause-dur', Math.max(0.2, settings.fadeOut) + 's');
    v.pause(settings.fadeOut);
    refresh();
  }

  function resume(v) {
    stage.style.setProperty('--pause-dur', Math.max(0.2, settings.fadeIn) + 's');
    ensureEngine();
    v.resume(settings.fadeIn);
    refresh();
  }

  function togglePlay() {
    const v = player.current;
    if (v) {
      if (v.state === 'live') pause(v);
      else if (v.state === 'pausing' || v.state === 'paused') resume(v);
      else stopAll(); // 還在載入／等上一首淡出時按，就取消
      return;
    }
    const first = SCENES.find((s) => library[s.id].length);
    const sceneId = player.scene || (first && first.id);
    if (sceneId) goScene(sceneId);
  }

  function stopAll() {
    const v = player.current;
    clearTimeout(skyTimer);
    if (!v) return;
    rememberPosition(v, true);
    endRound(v.sceneId);
    player.last = { sceneId: v.sceneId, index: v.index };
    v.stop(settings.fadeOut);
    player.current = null;
    skyTo('', Math.max(0.3, settings.fadeOut));
    refresh();
  }

  function toggleMute() {
    ensureEngine();
    engine.muted = !engine.muted;
    applyMaster(true);
    refresh();
  }

  function nudgeVolume(delta) {
    setVolume(settings.volume + delta);
    saveSettings();
  }

  function setVolume(val) {
    settings.volume = clamp(Math.round(val), 0, 100);
    el.volume.value = settings.volume;
    el.volumeOut.textContent = settings.volume;
    if (engine.muted) engine.muted = false;
    applyMaster();
    renderStage();
  }

  function setMode(sceneId, mode) {
    if (!SCENE[sceneId] || !MODES.some((m) => m.id === mode)) return;
    if (settings.modes[sceneId] === mode) return;
    settings.modes[sceneId] = mode;
    const st = sceneState[sceneId];
    st.queued = null;
    st.nextSet = null;
    st.set = null;
    const v = player.current;
    if (mode === 'smart' && v && v.sceneId === sceneId) {
      // 正在播的這首算本局第一首
      beginRound(sceneId, buildSet(sceneId, { first: v.index }), Math.max(0, v.pos() - v.startAt));
    }
    saveSettings();
    refresh();
  }

  function invalidatePlans() {
    for (const sc of SCENES) sceneState[sc.id].nextSet = null;
  }

  // 快播完時自動接下一首：在結尾前「淡出秒數」就開始換
  function onVoiceTime(v) {
    if (v !== player.current || v.advanced || v.state !== 'live') return;
    const end = v.endAt;
    if (!isNum(end)) return;
    const lead = Math.min(settings.fadeOut, Math.max(0, (end - v.startAt) / 3));
    if (v.pos() >= end - lead - 0.05) {
      v.advanced = true;
      next({ auto: true });
    }
  }

  function onVoiceEnded(v) {
    if (v !== player.current || v.advanced) return;
    v.advanced = true;
    next({ auto: true });
  }

  function onVoiceError(v) {
    if (v.state === 'dead') return;
    const wasCurrent = v === player.current;
    const song = v.song;
    v.destroy();
    if (!wasCurrent) {
      renderScenes();
      return;
    }
    player.current = null;
    player.errorStreak += 1;
    const bad = song.parts.find((p) => fileState(p.file).missing) || song.parts[0];
    toast(`播不了「${song.title}」：找不到或讀不了 ${bad.file}`);
    const canRetry = library[v.sceneId].some((s) => !isMissing(s));
    if (canRetry && player.errorStreak < 5) {
      setTimeout(() => {
        if (player.current) return;
        if (settings.modes[v.sceneId] === 'smart') smartNext(v.sceneId, true);
        else startTrack(v.sceneId, upcoming(v.sceneId, { skip: true }));
      }, 700);
    } else {
      player.last = { sceneId: v.sceneId, index: v.index };
      endRound(v.sceneId);
      skyTo('', 0.6);
    }
    refresh();
  }

  function blockedByBrowser(v) {
    toast('瀏覽器擋住了播放：先在頁面上點一下，再按一次播放。');
    if (v !== player.current) return;
    const st = sceneState[v.sceneId];
    st.next = v.index;
    st.queued = settings.modes[v.sceneId] === 'shuffle' ? v.index : null;
    v.destroy();
    player.current = null;
    player.last = { sceneId: v.sceneId, index: v.index };
    endRound(v.sceneId);
    skyTo('', 0.4);
    refresh();
  }

  // ---------- 畫面 ----------
  const stage = $('stage');
  const el = {
    sceneName: $('stageScene'),
    pos: $('stagePos'),
    status: $('stageStatus'),
    title: $('stageTitle'),
    artist: $('stageArtist'),
    progress: $('progress'),
    fill: $('progressFill'),
    timeNow: $('timeNow'),
    timeTotal: $('timeTotal'),
    btnPlay: $('btnPlay'),
    btnPlayText: $('btnPlayText'),
    btnNext: $('btnNext'),
    btnStop: $('btnStop'),
    btnMute: $('btnMute'),
    btnMuteText: $('btnMuteText'),
    volume: $('volume'),
    volumeOut: $('volumeOut'),
    upNext: $('upNext'),
    scenes: $('scenes'),
    toast: $('toast'),
    fadeIn: $('fadeIn'),
    fadeOut: $('fadeOut'),
    normalize: $('normalize'),
    reset: $('resetSettings'),
    modeNote: $('modeNote'),
  };

  const skyLayers = {};
  stage.querySelectorAll('.sky').forEach((n) => { skyLayers[n.dataset.sky] = n; });
  let skyZ = 1;
  let skyCleanTimer = 0;

  // 天空換色的時間跟音樂淡入淡出一樣長
  function skyTo(sceneId, dur) {
    const d = Math.max(0.15, dur || 0);
    clearTimeout(skyCleanTimer);
    stage.style.setProperty('--sky-dur', d + 's');
    stage.style.setProperty('--ink-delay', (d / 2).toFixed(2) + 's');
    if (sceneId) {
      if (stage.dataset.sky === sceneId) return;
      const layer = skyLayers[sceneId];
      const isTop = layer.style.zIndex === String(skyZ);
      const from = isTop ? parseFloat(getComputedStyle(layer).opacity) || 0 : 0;
      layer.style.transitionDuration = '0s';
      layer.style.opacity = String(from);
      void layer.offsetWidth; // 讓瀏覽器先套用起點
      layer.style.zIndex = String(++skyZ);
      layer.style.transitionDuration = d + 's';
      layer.style.opacity = '1';
      skyCleanTimer = setTimeout(() => {
        for (const id in skyLayers) {
          if (id === sceneId) continue;
          skyLayers[id].style.transitionDuration = '0s';
          skyLayers[id].style.opacity = '0';
        }
      }, d * 1000 + 80);
      stage.dataset.sky = sceneId;
      stage.setAttribute('data-lit', '');
    } else {
      for (const id in skyLayers) {
        skyLayers[id].style.transitionDuration = d + 's';
        skyLayers[id].style.opacity = '0';
      }
      stage.dataset.sky = '';
      stage.removeAttribute('data-lit');
    }
  }

  const sceneEls = {};

  function buildScenes() {
    const frag = document.createDocumentFragment();
    for (const sc of SCENES) {
      const list = library[sc.id];
      const art = document.createElement('article');
      art.className = 'scene' + (list.length ? '' : ' is-empty');
      art.dataset.scene = sc.id;
      const modes = MODES.map((m) => `<button type="button" data-mode="${m.id}" data-scene="${sc.id}" aria-pressed="false">${m.label}</button>`).join('');
      const controls = list.length ? `
        <div class="seg seg--mode" role="group" aria-label="${sc.name}的播放方式">${modes}</div>
        <label class="smart-target" hidden>
          <span>每局</span>
          <input type="number" min="1" max="60" step="0.5" inputmode="decimal" data-smart="${sc.id}" aria-label="${sc.name}每局分鐘數">
          <span>分鐘，隨機湊滿</span>
        </label>
        ${list.length >= FILTER_MIN_SONGS ? `<input type="search" class="filter" data-filter="${sc.id}" placeholder="搜尋歌名或演出者" aria-label="搜尋${sc.name}">` : ''}
        <ol class="tracks">${list.map((s, i) => trackHTML(sc.id, s, i)).join('')}</ol>
        <p class="filter-empty" hidden>沒有符合的歌。</p>` : `
        <p class="empty"><b>這一類還沒有歌。</b>把 mp3 放進 music 資料夾，再寫進 js/songs.js 的「${sc.name}」。</p>`;
      art.innerHTML = `
        <button type="button" class="scene-key" data-go="${sc.id}" aria-label="切換到${sc.name}（快捷鍵 ${sc.key}）">
          <span class="scene-name">${sc.name}</span>
          <span class="scene-count">${list.length ? list.length + ' 首' : '還沒有歌'}</span>
          <kbd>${sc.key}</kbd>
          <span class="scene-flag"><span class="flag-text">播放中</span></span>
        </button>
        ${controls}
      `;
      frag.appendChild(art);
      sceneEls[sc.id] = {
        root: art,
        flag: art.querySelector('.flag-text'),
        list: art.querySelector('.tracks'),
        tracks: Array.from(art.querySelectorAll('.track')),
        modes: Array.from(art.querySelectorAll('[data-mode]')),
        smart: art.querySelector('.smart-target'),
        smartInput: art.querySelector('[data-smart]'),
        filter: art.querySelector('.filter'),
        filterEmpty: art.querySelector('.filter-empty'),
        lastPlaying: -1,
      };
    }
    el.scenes.appendChild(frag);
  }

  function trackHTML(sceneId, s, i) {
    return `<li><button type="button" class="track" data-scene="${sceneId}" data-index="${i}">
      <span class="track-n"><span class="track-num">${i + 1}</span><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></span>
      <span class="track-t"><b>${esc(s.title)}</b>${s.artist ? `<small>${esc(s.artist)}</small>` : ''}</span>
      <span class="track-end"><span class="track-len">${fmt(songLength(s), true)}</span><span class="track-tag"></span></span>
    </button></li>`;
  }

  // 清單上每首歌旁邊的小標籤（下一首、先播、本局第幾首）
  function tagsFor(sceneId) {
    const tags = new Map();
    const list = library[sceneId];
    if (!list.length) return tags;
    const v = player.current;
    const live = !!v && v.sceneId === sceneId;
    const mode = settings.modes[sceneId];
    const st = sceneState[sceneId];
    if (mode === 'smart') {
      if (live && st.set) {
        const set = st.set;
        set.plan.forEach((idx, i) => {
          if (i > set.pos && !tags.has(idx)) tags.set(idx, `本局 ${set.before + i + 1}`);
        });
        if (set.pos + 1 >= set.plan.length) {
          const first = ensureNextSet(sceneId).plan[0];
          if (first !== v.index) tags.set(first, '下一局');
        }
      } else {
        const set = ensureNextSet(sceneId);
        set.plan.forEach((idx, i) => tags.set(idx, set.plan.length > 1 ? `預排 ${i + 1}` : '先播'));
      }
      return tags;
    }
    if (live && mode === 'repeat') return tags;
    const nx = upcoming(sceneId);
    if (nx >= 0 && !(live && v.index === nx)) tags.set(nx, live ? '下一首' : '先播');
    return tags;
  }

  function renderScenes() {
    const v = player.current;
    for (const sc of SCENES) {
      const ref = sceneEls[sc.id];
      if (!ref) continue;
      const live = !!v && v.sceneId === sc.id;
      const held = live && (v.state === 'paused' || v.state === 'pausing');
      ref.root.classList.toggle('is-live', live);
      ref.flag.textContent = held ? '已暫停' : '播放中';
      const mode = settings.modes[sc.id];
      ref.modes.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
      if (ref.smart) {
        ref.smart.hidden = mode !== 'smart';
        if (document.activeElement !== ref.smartInput) ref.smartInput.value = settings.smartMinutes[sc.id];
      }
      const list = library[sc.id];
      if (!list.length) continue;
      const tags = tagsFor(sc.id);
      ref.tracks.forEach((btn, i) => {
        const song = list[i];
        const missing = isMissing(song);
        const playing = live && v.index === i;
        const tag = tags.get(i);
        btn.classList.toggle('is-playing', playing);
        btn.classList.toggle('is-held', playing && held);
        btn.classList.toggle('is-next', !!tag && !playing);
        btn.classList.toggle('is-missing', missing);
        btn.querySelector('.track-tag').textContent = tag || '';
        btn.querySelector('.track-len').textContent = missing ? '缺檔' : fmt(songLength(song), true);
        if (playing) btn.setAttribute('aria-current', 'true');
        else btn.removeAttribute('aria-current');
      });
    }
  }

  // 正在播的歌捲到看得到的位置（只捲清單，不捲整頁）
  function revealPlaying(force) {
    const v = player.current;
    if (!v) return;
    const ref = sceneEls[v.sceneId];
    if (!ref || !ref.list || (!force && ref.lastPlaying === v.index)) return;
    const row = ref.tracks[v.index] && ref.tracks[v.index].parentElement;
    if (!row || row.hidden) return;
    ref.lastPlaying = v.index;
    const box = ref.list;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    if (top < box.scrollTop) box.scrollTop = Math.max(0, top - 6);
    else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight + 6;
  }

  function upNextParts() {
    const v = player.current;
    const sceneId = v ? v.sceneId : player.scene;
    if (!sceneId || !library[sceneId].length) return ['', ''];
    const list = library[sceneId];
    const mode = settings.modes[sceneId];
    const st = sceneState[sceneId];
    if (v && mode === 'repeat') return [`單曲循環：播完會再播一次「${v.song.title}」`, ''];
    const s = list[upcoming(sceneId)];
    if (!v) {
      return [mode === 'smart' ? `按播放會開始新的一局，從「${s.title}」開始` : `按播放會從「${s.title}」開始`, ''];
    }
    if (mode === 'smart' && st.set) {
      const set = st.set;
      const lastInRound = set.pos + 1 >= set.plan.length;
      const head = lastInRound ? `下一首（新的一局）：${s.title}` : `下一首：${s.title}`;
      const count = set.before + set.plan.length;
      const extra = `本局第 ${set.before + set.pos + 1}／${count} 首，預計 ${fmt(set.planStart + set.total, true)}（目標 ${fmt(set.roundTarget, true)}）`;
      return [head, extra];
    }
    return [`下一首：${s.title}${mode === 'shuffle' ? '（隨機）' : ''}`, ''];
  }

  function renderStage() {
    const v = player.current;
    const ref = v || (player.last ? Object.assign({ song: library[player.last.sceneId][player.last.index] }, player.last) : null);
    stage.classList.toggle('is-idle', !ref);
    if (ref) {
      el.sceneName.textContent = SCENE[ref.sceneId].name;
      el.pos.textContent = `第 ${ref.index + 1} 首，共 ${library[ref.sceneId].length} 首`;
      if (el.title.textContent !== ref.song.title) el.title.textContent = ref.song.title;
      el.artist.textContent = ref.song.artist || '';
      el.title.classList.remove('is-idle');
      el.title.classList.toggle('is-stopped', !v);
    } else {
      el.sceneName.textContent = '';
      el.pos.textContent = '';
      el.title.textContent = hasAnySong ? '選一個情境開始播放' : '歌單是空的';
      el.artist.textContent = hasAnySong ? '點下方的情境卡片，或按鍵盤 1～4。' : '在 js/songs.js 加歌之後重新整理這一頁。';
      el.title.classList.add('is-idle');
      el.title.classList.remove('is-stopped');
    }

    const held = !!v && (v.state === 'paused' || v.state === 'pausing');
    const showPause = !!v && !held;
    el.btnPlay.classList.toggle('is-pause', showPause);
    el.btnPlayText.textContent = held ? '繼續' : showPause ? '暫停' : '播放';
    el.btnPlay.disabled = !v && !hasAnySong;
    el.btnNext.disabled = !v && !player.scene;
    el.btnStop.disabled = !v;
    el.btnMute.setAttribute('aria-pressed', String(engine.muted));
    el.btnMuteText.textContent = engine.muted ? '取消靜音' : '靜音';
    stage.classList.toggle('is-paused', held);
    const [head, extra] = upNextParts();
    el.upNext.innerHTML = head ? `<span>${esc(head)}</span>${extra ? `<span class="upnext-extra">${esc(extra)}</span>` : ''}` : '';
    document.title = v ? `${held ? '⏸' : '▶'} ${v.song.title}｜直播音樂台` : '直播音樂台';
  }

  function statusInfo() {
    const v = player.current;
    if (engine.muted && v) return { text: '靜音中', warn: true };
    if (!v) {
      for (const x of engine.voices) if (x.state === 'out') return { text: '淡出中' };
      return { text: player.last ? '已停止' : '待命' };
    }
    switch (v.state) {
      case 'pending': return { text: '等上一首淡出' };
      case 'starting': return { text: v.resumed ? `從 ${fmt(v.startPos - v.startAt)} 接著播` : '載入中' };
      case 'pausing': return { text: '淡出後暫停' };
      case 'paused': return { text: '已暫停' };
      case 'live':
        if (v.fadingIn) return { text: v.resumed ? `淡入中，從 ${fmt(v.startPos - v.startAt)} 接著播` : '淡入中' };
        return { text: '播放中' };
      default: return { text: '' };
    }
  }

  let lastStatus = '';
  function renderStatus() {
    const s = statusInfo();
    const key = s.text + (s.warn ? '!' : '');
    if (key === lastStatus) return;
    lastStatus = key;
    el.status.textContent = s.text;
    el.status.classList.toggle('is-warn', !!s.warn);
  }

  function renderProgress() {
    const v = player.current;
    let pos = 0;
    let total = NaN;
    if (v) {
      total = isNum(v.endAt) ? v.endAt - v.startAt : NaN;
      if (v.state === 'pending' || v.state === 'starting') pos = Math.max(0, (v.startPos || v.startAt) - v.startAt);
      else pos = Math.max(0, v.pos() - v.startAt);
    } else if (player.last) {
      total = songLength(library[player.last.sceneId][player.last.index]);
    }
    const f = isNum(total) && total > 0 ? clamp(pos / total, 0, 1) : 0;
    el.fill.style.width = (f * 100).toFixed(2) + '%';
    el.progress.setAttribute('aria-valuenow', String(Math.round(f * 100)));
    el.progress.setAttribute('aria-valuetext', `${fmt(pos)} / ${fmt(total, true)}`);
    const a = fmt(isNum(total) ? Math.min(pos, total) : pos);
    const b = fmt(total, true);
    if (el.timeNow.textContent !== a) el.timeNow.textContent = a;
    if (el.timeTotal.textContent !== b) el.timeTotal.textContent = b;
  }

  let msVoiceId = 0;
  function updateMediaSession() {
    if (!('mediaSession' in navigator)) return;
    const v = player.current;
    try {
      if (v) {
        if (msVoiceId !== v.id && typeof MediaMetadata === 'function') {
          msVoiceId = v.id;
          navigator.mediaSession.metadata = new MediaMetadata({ title: v.song.title, artist: v.song.artist || '', album: SCENE[v.sceneId].name });
        }
        navigator.mediaSession.playbackState = v.state === 'paused' || v.state === 'pausing' ? 'paused' : 'playing';
      } else {
        navigator.mediaSession.playbackState = 'none';
      }
    } catch (e) { /* 不支援就算了 */ }
  }

  function refresh() {
    renderStage();
    renderScenes();
    renderStatus();
    updateMediaSession();
  }

  function frame() {
    renderProgress();
    renderStatus();
    requestAnimationFrame(frame);
  }

  let toastTimer = 0;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 4200);
  }

  function showModeNote() {
    el.modeNote.hidden = false;
    el.modeNote.textContent = '現在是直接開檔案的相容模式；放上 GitHub 後用網址開，淡入淡出會更順。';
  }

  function renderSettings() {
    el.fadeOut.value = settings.fadeOut;
    el.fadeIn.value = settings.fadeIn;
    el.normalize.checked = settings.normalize;
    document.querySelectorAll('[data-overlap]').forEach((b) => {
      b.setAttribute('aria-pressed', String((b.dataset.overlap === '1') === settings.overlap));
    });
    el.volume.value = settings.volume;
    el.volumeOut.textContent = settings.volume;
  }

  // ---------- 操作綁定 ----------
  function bindFade(input, key) {
    input.addEventListener('input', () => {
      const n = parseFloat(input.value);
      if (isNum(n)) {
        settings[key] = sanitizeFade(n, settings[key]);
        invalidatePlans();
        saveSettings();
      }
    });
    const commit = () => {
      settings[key] = sanitizeFade(input.value, settings[key]);
      input.value = settings[key];
      invalidatePlans();
      saveSettings();
      renderScenes();
    };
    input.addEventListener('change', commit);
    input.addEventListener('blur', commit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        commit();
        input.blur();
      }
    });
  }
  bindFade(el.fadeOut, 'fadeOut');
  bindFade(el.fadeIn, 'fadeIn');

  document.querySelectorAll('[data-overlap]').forEach((b) => {
    b.addEventListener('click', () => {
      settings.overlap = b.dataset.overlap === '1';
      invalidatePlans();
      saveSettings();
      renderSettings();
      renderScenes();
    });
  });

  el.normalize.addEventListener('change', () => {
    settings.normalize = el.normalize.checked;
    saveSettings();
    engine.voices.forEach((v) => v.setTrim(trimGain(v.song)));
  });

  el.reset.addEventListener('click', () => {
    settings.fadeOut = DEFAULTS.fadeOut;
    settings.fadeIn = DEFAULTS.fadeIn;
    settings.overlap = DEFAULTS.overlap;
    settings.normalize = DEFAULTS.normalize;
    invalidatePlans();
    saveSettings();
    renderSettings();
    renderScenes();
    engine.voices.forEach((v) => v.setTrim(trimGain(v.song)));
    toast(`已恢復預設：淡出 ${DEFAULTS.fadeOut} 秒、淡入 ${DEFAULTS.fadeIn} 秒、同時淡出淡入。`);
  });

  el.volume.addEventListener('input', () => setVolume(+el.volume.value));
  el.volume.addEventListener('change', saveSettings);

  el.btnPlay.addEventListener('click', togglePlay);
  el.btnNext.addEventListener('click', () => next());
  el.btnStop.addEventListener('click', stopAll);
  el.btnMute.addEventListener('click', toggleMute);

  el.scenes.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]');
    if (go) { goScene(go.dataset.go); return; }
    const tr = e.target.closest('.track');
    if (tr) { playTrack(tr.dataset.scene, Number(tr.dataset.index)); return; }
    const md = e.target.closest('[data-mode]');
    if (md) setMode(md.dataset.scene, md.dataset.mode);
  });

  el.scenes.addEventListener('change', (e) => {
    const inp = e.target.closest('[data-smart]');
    if (!inp) return;
    const id = inp.dataset.smart;
    settings.smartMinutes[id] = sanitizeMinutes(inp.value, settings.smartMinutes[id]);
    inp.value = settings.smartMinutes[id];
    sceneState[id].nextSet = null;
    saveSettings();
    refresh();
  });

  el.scenes.addEventListener('input', (e) => {
    const box = e.target.closest('[data-filter]');
    if (!box) return;
    const ref = sceneEls[box.dataset.filter];
    const q = box.value.trim().toLowerCase();
    let shown = 0;
    ref.tracks.forEach((btn, i) => {
      const s = library[box.dataset.filter][i];
      const hit = !q || (s.title + ' ' + s.artist).toLowerCase().includes(q);
      btn.parentElement.hidden = !hit;
      if (hit) shown += 1;
    });
    ref.filterEmpty.hidden = shown > 0;
    if (!q) revealPlaying(true);
  });

  function seekTo(fraction) {
    const v = player.current;
    if (!v || !(v.state === 'live' || v.state === 'paused' || v.state === 'pausing')) return;
    const end = v.endAt;
    if (!isNum(end)) return;
    const t = v.startAt + clamp(fraction, 0, 1) * (end - v.startAt);
    v.seek(Math.min(t, Math.max(v.startAt, end - 0.25)));
    renderProgress();
  }

  el.progress.addEventListener('pointerdown', (e) => {
    const r = el.progress.getBoundingClientRect();
    seekTo((e.clientX - r.left) / r.width);
  });

  el.progress.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    const v = player.current;
    if (!v || !isNum(v.endAt)) return;
    const len = v.endAt - v.startAt;
    const cur = v.pos() - v.startAt;
    seekTo((cur + (e.key === 'ArrowRight' ? 5 : -5)) / len);
  });

  // 鍵盤快捷鍵（用實體按鍵判斷，中文輸入法開著也能用）
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    const tag = t && t.tagName;
    const typing = (tag === 'INPUT' && !['range', 'checkbox', 'button'].includes(t.type))
      || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable);
    if (typing) return;
    const code = e.code || '';
    const key = e.key || '';
    const digit = /^(Digit|Numpad)([1-4])$/.exec(code) || (/^[1-4]$/.test(key) ? [0, 0, key] : null);
    if (digit) {
      e.preventDefault();
      if (!e.repeat) goScene(SCENES[Number(digit[2]) - 1].id);
    } else if (code === 'Space' || key === ' ') {
      e.preventDefault();
      if (!e.repeat) togglePlay();
    } else if (code === 'KeyN' || key === 'n' || key === 'N') {
      if (!e.repeat) next();
    } else if (code === 'KeyS' || key === 's' || key === 'S') {
      if (!e.repeat) stopAll();
    } else if (code === 'KeyM' || key === 'm' || key === 'M') {
      if (!e.repeat) toggleMute();
    } else if (code === 'ArrowUp' || key === 'ArrowUp') {
      e.preventDefault();
      nudgeVolume(5);
    } else if (code === 'ArrowDown' || key === 'ArrowDown') {
      e.preventDefault();
      nudgeVolume(-5);
    }
  });

  // 空白鍵已經拿來暫停／繼續，不要順便按到目前焦點所在的按鈕
  document.addEventListener('keyup', (e) => {
    if ((e.code === 'Space' || e.key === ' ') && e.target && e.target.tagName === 'BUTTON') e.preventDefault();
  });

  // 鍵盤上的播放／暫停／下一首媒體鍵（遊戲視窗在前面時也能用）
  if ('mediaSession' in navigator) {
    const setHandler = (action, fn) => {
      try { navigator.mediaSession.setActionHandler(action, fn); } catch (e) { /* 不支援就略過 */ }
    };
    setHandler('play', () => {
      const v = player.current;
      if (v && (v.state === 'paused' || v.state === 'pausing')) resume(v);
      else if (!v) togglePlay();
    });
    setHandler('pause', () => {
      const v = player.current;
      if (v && v.state === 'live') pause(v);
    });
    setHandler('nexttrack', () => next());
    setHandler('stop', () => stopAll());
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });

  // 檢查 songs.js 裡的檔案是不是都有上傳（只在用網址開的時候檢查）
  async function checkFiles() {
    if (!/^https?:$/.test(location.protocol) || !window.fetch) return;
    const list = Array.from(new Set(SCENES.flatMap((s) => library[s.id].flatMap((x) => x.parts.map((p) => p.file)))));
    let i = 0;
    const worker = async () => {
      while (i < list.length) {
        const f = list[i++];
        try {
          const r = await fetch(f, { method: 'HEAD', cache: 'no-cache' });
          if (r.status === 404) fileState(f).missing = true;
        } catch (e) { /* 連線問題不算缺檔 */ }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    invalidatePlans();
    refresh();
    const missing = list.filter((f) => fileState(f).missing);
    if (missing.length) toast(`有 ${missing.length} 個音檔找不到（清單上標「缺檔」）。剛上傳的話，GitHub 更新網站要 1～2 分鐘，之後再重新整理。`);
  }

  // ---------- 啟動 ----------
  buildScenes();
  renderSettings();
  refresh();
  requestAnimationFrame(frame);
  if (!engine.webAudio) showModeNote();
  if (!RAW) toast('讀不到歌單 js/songs.js，請確認這個檔案有一起上傳。');
  checkFiles();

  // 給除錯用
  window.__musicConsole = { player, engine, settings, library, sceneState, upcoming, files, buildSet, songLength, resumeAt };
})();
