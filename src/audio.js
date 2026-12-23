(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  // Static 44.1 kHz MP3 bank - strictly new Audio(), ZERO runtime audio synthesis
  var SFX_FILES = {
    tap: 'assets/audio/sfx_tap.mp3',
    tester: 'assets/audio/sfx_tester.mp3',
    grinder: 'assets/audio/sfx_grinder.mp3',
    spark: 'assets/audio/sfx_spark.mp3',
    trim: 'assets/audio/sfx_trim.mp3',
    stone: 'assets/audio/sfx_stone.mp3',
    pop: 'assets/audio/sfx_pop.mp3',
    ooze: 'assets/audio/sfx_ooze.mp3',
    spray: 'assets/audio/sfx_spray.mp3',
    wipe: 'assets/audio/sfx_wipe.mp3',
    heatgun: 'assets/audio/sfx_heatgun.mp3',
    glue: 'assets/audio/sfx_glue.mp3',
    fly: 'assets/audio/sfx_fly.mp3',
    bandage: 'assets/audio/sfx_bandage.mp3',
    warn: 'assets/audio/sfx_warn.mp3',
    moo: 'assets/audio/sfx_moo.mp3',
    success: 'assets/audio/sfx_success.mp3',
    comedy: 'assets/audio/sfx_comedy.mp3'
  };

  var BGM_FILE = 'assets/audio/bgm_pasture.mp3';

  function createAudioElement(src, loop, volume) {
    if (typeof Audio === 'undefined') return null;
    try {
      var a = new Audio();
      a.preload = 'auto';
      a.loop = !!loop;
      a.volume = volume;
      a.src = src;
      return a;
    } catch (e) {
      return null;
    }
  }

  function AudioManager() {
    this.muted = false;
    this.unlocked = false;
    this.hidden = false;
    this.bgm = null;
    this.pools = {};
    this.poolCursor = {};
    this.lastPlayedAt = {};
  }

  AudioManager.prototype.init = function () {
    this.bgm = createAudioElement(BGM_FILE, true, 0.24);
    var keys = Object.keys(SFX_FILES);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var poolSize = (k === 'tap' || k === 'stone' || k === 'wipe') ? 3 : 2;
      var vol = (k === 'grinder' || k === 'heatgun') ? 0.45 : (k === 'moo' ? 0.56 : 0.66);
      var arr = [];
      for (var j = 0; j < poolSize; j++) {
        var el = createAudioElement(SFX_FILES[k], false, vol);
        if (el) arr.push(el);
      }
      this.pools[k] = arr;
      this.poolCursor[k] = 0;
      this.lastPlayedAt[k] = 0;
    }
  };

  AudioManager.prototype.unlock = function () {
    if (this.unlocked) return;
    this.unlocked = true;
    if (!this.muted && !this.hidden) this.playBgm();
  };

  AudioManager.prototype.playBgm = function () {
    if (!this.bgm || this.muted || this.hidden) return;
    try {
      var p = this.bgm.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) {}
  };

  AudioManager.prototype.pauseAll = function () {
    this.hidden = true;
    if (this.bgm) {
      try { this.bgm.pause(); } catch (e) {}
    }
  };

  AudioManager.prototype.resumeAll = function () {
    this.hidden = false;
    if (this.unlocked && !this.muted) this.playBgm();
  };

  AudioManager.prototype.toggleMute = function () {
    this.muted = !this.muted;
    if (this.muted) {
      if (this.bgm) { try { this.bgm.pause(); } catch (e) {} }
    } else if (this.unlocked && !this.hidden) {
      this.playBgm();
    }
    return this.muted;
  };

  AudioManager.prototype.playSfx = function (name, minIntervalMs) {
    if (this.muted || this.hidden) return;
    var pool = this.pools[name];
    if (!pool || pool.length === 0) return;

    var now = Date.now();
    var throttle = minIntervalMs || 0;
    if (throttle > 0 && now - (this.lastPlayedAt[name] || 0) < throttle) return;
    this.lastPlayedAt[name] = now;

    var idx = this.poolCursor[name] % pool.length;
    this.poolCursor[name] = idx + 1;
    var a = pool[idx];
    if (!a) return;

    try {
      if (a.readyState >= 2) a.currentTime = 0;
      var p = a.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) {}
  };

  NS.AudioManager = AudioManager;
})(typeof globalThis !== 'undefined' ? globalThis : window);
