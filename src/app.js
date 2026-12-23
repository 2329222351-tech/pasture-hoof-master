(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  // Main State Machine for 《牧场修蹄大师》（荷兰五步修蹄法完整版）
  // States: 'feed' -> 'pasture' <-> 'trimming' -> 'recovery' -> 'archive' <-> 'atlas'
  function App() {
    this.canvas = null;
    this.ctx = null;
    this.viewW = 390;
    this.viewH = 844;
    this.dpr = 1;

    this.platform = new NS.Platform();
    this.audio = new NS.AudioManager();
    this.assets = new NS.AssetLoader();
    this.hitRegistry = new NS.Utils.HitRegistry();
    this.gradCache = new NS.Utils.GradientCache();
    this.fluidSystem = new NS.FluidSystem();
    this.thicknessField = new NS.ThicknessField();

    this.scenes = {
      feed: new NS.FeedScene(this),
      pasture: new NS.PastureScene(this),
      trimming: new NS.TrimmingScene(this),
      recovery: new NS.RecoveryScene(this),
      archive: new NS.ArchiveCardScene(this),
      atlas: new NS.EndingAtlasScene(this)
    };

    this.sceneName = 'feed';
    this.selectedCowIndex = 0;
    this.cowStates = {};
    this.unlockedEndings = {};
    this._initDefaultState();

    this.frameId = null;
    this.lastTimestamp = 0;
    this.time = 0;
    this.isPaused = false;
    this.activePointerId = null;
  }

  App.prototype._initDefaultState = function () {
    this.cowStates = {};
    this.unlockedEndings = {};
    // Seed each cow with a distinct anatomical archetype on first visit while still keeping 85/15 random side & jitter!
    var initialArchetypes = ['white_line', 'sole_ulcer', 'foreign_body', 'double_sole'];
    for (var i = 0; i < NS.COW_SPECS.length; i++) {
      var sp = NS.COW_SPECS[i];
      var caseData = NS.CaseGenerator.generateCase(initialArchetypes[i % initialArchetypes.length]);
      this.cowStates[sp.id] = {
        status: 'pending', // 'pending' | 'rework' | 'healed'
        health: caseData.lesionSide === 'both' ? 20 : 28,
        lastEndingId: null,
        lastDiagnosis: '',
        lastElapsedSec: 0,
        caseData: caseData
      };
    }
  };

  App.prototype._applyArchiveData = function (data) {
    if (!data || typeof data !== 'object') return;
    if (typeof data.selectedCowIndex === 'number') {
      this.selectedCowIndex = NS.Utils.clamp(Math.floor(data.selectedCowIndex), 0, NS.COW_SPECS.length - 1);
    }
    if (data.unlockedEndings && typeof data.unlockedEndings === 'object') {
      var eKeys = Object.keys(data.unlockedEndings);
      for (var k = 0; k < eKeys.length; k++) {
        if (NS.ENDINGS[eKeys[k]] && data.unlockedEndings[eKeys[k]]) {
          this.unlockedEndings[eKeys[k]] = true;
        }
      }
    }
    if (data.cowStates && typeof data.cowStates === 'object') {
      for (var i = 0; i < NS.COW_SPECS.length; i++) {
        var id = NS.COW_SPECS[i].id;
        var saved = data.cowStates[id];
        if (saved && typeof saved === 'object') {
          var st = this.cowStates[id];
          if (saved.status === 'pending' || saved.status === 'rework' || saved.status === 'healed') {
            st.status = saved.status;
          }
          if (typeof saved.health === 'number') st.health = NS.Utils.clamp(saved.health, 0, 100);
          if (saved.lastEndingId && NS.ENDINGS[saved.lastEndingId]) st.lastEndingId = saved.lastEndingId;
          if (typeof saved.lastDiagnosis === 'string') st.lastDiagnosis = saved.lastDiagnosis;
          if (typeof saved.lastElapsedSec === 'number') st.lastElapsedSec = Math.max(0, Math.round(saved.lastElapsedSec));
          if (saved.caseData && saved.caseData.lesions && saved.caseData.lesions.length > 0) {
            st.caseData = saved.caseData;
          }
        }
      }
    }
  };

  App.prototype.saveProgress = function () {
    this.platform.saveArchive({
      version: 3,
      selectedCowIndex: this.selectedCowIndex,
      unlockedEndings: this.unlockedEndings,
      cowStates: this.cowStates
    });
  };

  App.prototype.getCowSpecById = function (id) {
    for (var i = 0; i < NS.COW_SPECS.length; i++) {
      if (NS.COW_SPECS[i].id === id) return NS.COW_SPECS[i];
    }
    return NS.COW_SPECS[0];
  };

  App.prototype.getSelectedCowState = function () {
    return this.cowStates[NS.COW_SPECS[this.selectedCowIndex].id];
  };

  App.prototype.selectCowRelative = function (delta) {
    var n = NS.COW_SPECS.length;
    this.selectedCowIndex = (this.selectedCowIndex + delta + n) % n;
    this.saveProgress();
  };

  App.prototype.rerollSelectedCowCase = function () {
    var st = this.getSelectedCowState();
    st.caseData = NS.CaseGenerator.generateCase();
    st.status = 'pending';
    st.health = st.caseData.lesionSide === 'both' ? 20 : 28;
    this.saveProgress();
    return st.caseData;
  };

  App.prototype.getHealedCount = function () {
    var c = 0;
    for (var i = 0; i < NS.COW_SPECS.length; i++) {
      if (this.cowStates[NS.COW_SPECS[i].id].status === 'healed') c++;
    }
    return c;
  };

  App.prototype.getUnlockedEndingCount = function () {
    return Object.keys(this.unlockedEndings).length;
  };

  App.prototype.findNextUnhealedCowIndex = function (excludeId) {
    for (var i = 0; i < NS.COW_SPECS.length; i++) {
      var id = NS.COW_SPECS[i].id;
      if (id !== excludeId && this.cowStates[id].status !== 'healed') return i;
    }
    return -1;
  };

  App.prototype.enterDetailFromFeed = function () {
    this.platform.enterDetail();
    this.goToScene('pasture');
  };

  App.prototype.startTrimmingSelectedCow = function () {
    var spec = NS.COW_SPECS[this.selectedCowIndex];
    var st = this.cowStates[spec.id];
    if (!st.caseData) st.caseData = NS.CaseGenerator.generateCase();
    this.sceneName = 'trimming';
    this.scenes.trimming.enter(spec, st.caseData);
  };

  App.prototype.submitTrimmingResult = function (elapsedSec) {
    var spec = NS.COW_SPECS[this.selectedCowIndex];
    var st = this.cowStates[spec.id];
    var evalResult = NS.Evaluator.evaluate(this.thicknessField, st.caseData, elapsedSec);
    var ed = evalResult.ending;

    this.unlockedEndings[ed.id] = true;
    st.lastEndingId = ed.id;
    st.lastDiagnosis = evalResult.diagnosis;
    st.lastElapsedSec = evalResult.metrics.elapsedSec;

    if (ed.isPerfect) {
      st.status = 'healed';
      st.health = 100;
    } else if (st.status !== 'healed') {
      st.status = 'rework';
      st.health = ed.id === 'slacked_off' ? 28 : 48;
    }

    this.saveProgress();
    this.sceneName = 'recovery';
    this.scenes.recovery.enter(spec, evalResult);
  };

  App.prototype.openArchiveCard = function (cowId, evalResult) {
    this.sceneName = 'archive';
    this.scenes.archive.enter(cowId, evalResult);
  };

  App.prototype.reopenLastCardForSelectedCow = function () {
    var spec = NS.COW_SPECS[this.selectedCowIndex];
    var st = this.cowStates[spec.id];
    var ed = (st.lastEndingId && NS.ENDINGS[st.lastEndingId]) ? NS.ENDINGS[st.lastEndingId] : NS.ENDINGS.master_splus;
    this.openArchiveCard(spec.id, {
      ending: ed,
      diagnosis: st.lastDiagnosis || ed.comment,
      metrics: { elapsedSec: st.lastElapsedSec || 55 }
    });
  };

  App.prototype.openEndingAtlas = function () {
    this.sceneName = 'atlas';
    this.scenes.atlas.enter();
  };

  App.prototype.goToScene = function (name) {
    this.sceneName = name;
    if (this.scenes[name] && typeof this.scenes[name].enter === 'function') {
      this.scenes[name].enter();
    }
  };

  App.prototype.getInsets = function (isFeed) {
    return this.platform.getSafeInsets(this.viewW, this.viewH, isFeed);
  };

  App.prototype._setupCanvas = function () {
    var existing = typeof document !== 'undefined' ? document.getElementById('gameCanvas') : null;
    if (existing) {
      this.canvas = existing;
    } else if (typeof canvas !== 'undefined' && canvas && typeof canvas.getContext === 'function') {
      this.canvas = canvas;
    } else if (typeof document !== 'undefined') {
      this.canvas = document.createElement('canvas');
      this.canvas.id = 'gameCanvas';
      this.canvas.style.display = 'block';
      this.canvas.style.width = '100%';
      this.canvas.style.height = '100%';
      this.canvas.style.touchAction = 'none';
      if (document.body) document.body.appendChild(this.canvas);
    }

    this.ctx = this.canvas.getContext('2d');
    this._resize();
  };

  App.prototype._resize = function () {
    var w = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 390;
    var h = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 844;
    var rawDpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;
    var dpr = Math.min(rawDpr, 2);
    if (w * dpr > 2048) dpr = 2048 / w;
    if (h * dpr > 2048) dpr = Math.min(dpr, 2048 / h);

    this.viewW = w;
    this.viewH = h;
    this.dpr = dpr;

    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    if (this.canvas.style) {
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
    }

    if (this.sceneName === 'trimming' && this.scenes.trimming.onResize) {
      this.scenes.trimming.onResize();
    }
  };

  App.prototype._bindEvents = function () {
    var self = this;

    // Strictly single pointer event chain ONLY (ZERO click binding!)
    var toLogical = function (ev) {
      var rect = self.canvas.getBoundingClientRect ? self.canvas.getBoundingClientRect() : { left: 0, top: 0, width: self.viewW, height: self.viewH };
      var scaleX = rect.width > 0 ? self.viewW / rect.width : 1;
      var scaleY = rect.height > 0 ? self.viewH / rect.height : 1;
      return {
        x: (ev.clientX - rect.left) * scaleX,
        y: (ev.clientY - rect.top) * scaleY
      };
    };

    this.canvas.addEventListener('pointerdown', function (ev) {
      if (self.activePointerId !== null && self.activePointerId !== ev.pointerId) return;
      self.activePointerId = ev.pointerId;
      self.audio.unlock();
      if (self.canvas.setPointerCapture) {
        try { self.canvas.setPointerCapture(ev.pointerId); } catch (e) {}
      }
      var pt = toLogical(ev);
      var hit = self.hitRegistry.hitTest(pt.x, pt.y);
      var sc = self.scenes[self.sceneName];
      if (sc && sc.onPointerDown) sc.onPointerDown(pt.x, pt.y, hit);
    });

    this.canvas.addEventListener('pointermove', function (ev) {
      if (self.activePointerId !== null && self.activePointerId !== ev.pointerId) return;
      var pt = toLogical(ev);
      var sc = self.scenes[self.sceneName];
      if (sc && sc.onPointerMove) sc.onPointerMove(pt.x, pt.y);
    });

    this.canvas.addEventListener('pointerup', function (ev) {
      if (self.activePointerId !== null && self.activePointerId !== ev.pointerId) return;
      self.activePointerId = null;
      var pt = toLogical(ev);
      var hit = self.hitRegistry.hitTest(pt.x, pt.y);
      var sc = self.scenes[self.sceneName];
      if (sc && sc.onPointerUp) sc.onPointerUp(pt.x, pt.y, hit);
    });

    this.canvas.addEventListener('pointercancel', function (ev) {
      if (self.activePointerId !== null && self.activePointerId !== ev.pointerId) return;
      self.activePointerId = null;
      var sc = self.scenes[self.sceneName];
      if (sc && sc.onPointerCancel) sc.onPointerCancel();
    });

    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', function () {
        self._resize();
      });
    }
  };

  App.prototype._startLoop = function () {
    if (this.frameId !== null) return;
    this.isPaused = false;
    this.lastTimestamp = 0;
    var self = this;

    var tick = function (ts) {
      self.frameId = null;
      if (self.isPaused) return;

      if (self.lastTimestamp === 0) self.lastTimestamp = ts;
      var rawDt = (ts - self.lastTimestamp) / 1000;
      self.lastTimestamp = ts;
      var dt = Math.min(Math.max(rawDt, 0), 0.05);
      self.time += dt;

      var sc = self.scenes[self.sceneName];
      if (sc && sc.update) sc.update(dt);

      var ctx = self.ctx;
      ctx.setTransform(self.dpr, 0, 0, self.dpr, 0, 0);
      ctx.clearRect(0, 0, self.viewW, self.viewH);
      self.hitRegistry.clear();
      var insets = self.getInsets(self.sceneName === 'feed');
      if (sc && sc.render) {
        sc.render(ctx, self.viewW, self.viewH, insets, self.hitRegistry, self.time);
      }

      if (!self.isPaused) {
        self.frameId = requestAnimationFrame(tick);
      }
    };

    this.frameId = requestAnimationFrame(tick);
  };

  App.prototype._stopLoop = function () {
    this.isPaused = true;
    if (this.frameId !== null) {
      cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }
  };

  App.prototype.start = function () {
    var self = this;
    this.platform.init();
    this.audio.init();
    this._setupCanvas();
    this._bindEvents();

    this.platform.onLifecycle(function (state) {
      if (state === 'hide') {
        self._stopLoop();
        self.audio.pauseAll();
      } else if (state === 'show') {
        self.audio.resumeAll();
        if (self.frameId === null) {
          self._startLoop();
        }
      }
    });

    if (this.platform.inDetail) {
      this.sceneName = 'pasture';
      this.scenes.pasture.enter();
    } else {
      this.sceneName = 'feed';
      this.scenes.feed.enter();
    }

    this.platform.loadArchive().then(function (data) {
      self._applyArchiveData(data);
    });
    this.assets.loadAll();

    this._startLoop();
  };

  NS.App = App;
})(typeof globalThis !== 'undefined' ? globalThis : window);
