(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};
  var STORAGE_KEY = 'pasture_hoof_dutch_v3';

  function getSDK() {
    if (typeof dy !== 'undefined' && dy) return dy;
    if (root && root.dy) return root.dy;
    if (typeof tt !== 'undefined' && tt) return tt;
    if (root && root.tt) return root.tt;
    return null;
  }

  function Platform() {
    this.sdk = getSDK();
    this.lifecycleCallbacks = [];
    this.inDetail = false;
    this._bound = false;
  }

  Platform.prototype.init = function () {
    if (this._bound) return;
    this._bound = true;
    var self = this;

    // Detect if launched directly in detail view via DouBridge SDK
    try {
      if (this.sdk && typeof this.sdk.getLaunchOptionsSync === 'function') {
        var opts = this.sdk.getLaunchOptionsSync();
        if (opts && (opts.scene === 'detail' || opts.mode === 'detail' || opts.isDetail === true)) {
          this.inDetail = true;
        }
      }
    } catch (e) {
      // ignore fallback
    }

    // Primary DouBridge lifecycle listener: dy.onLifecycleChange
    if (this.sdk && typeof this.sdk.onLifecycleChange === 'function') {
      try {
        this.sdk.onLifecycleChange(function (ev) {
          var state = typeof ev === 'string' ? ev : (ev && (ev.type || ev.state || ev.lifecycle || ev.event));
          if (state === 'hide' || state === 'background' || state === 'pause') {
            self._emitLifecycle('hide');
          } else if (state === 'show' || state === 'foreground' || state === 'resume') {
            self._emitLifecycle('show');
          }
        });
      } catch (e) {
        // ignore fallback
      }
    } else if (this.sdk) {
      if (typeof this.sdk.onHide === 'function') {
        this.sdk.onHide(function () { self._emitLifecycle('hide'); });
      }
      if (typeof this.sdk.onShow === 'function') {
        this.sdk.onShow(function () { self._emitLifecycle('show'); });
      }
    }

    // Browser visibility fallback for local H5 preview
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
          self._emitLifecycle('hide');
        } else {
          self._emitLifecycle('show');
        }
      });
    }
  };

  Platform.prototype.onLifecycle = function (cb) {
    if (typeof cb === 'function') {
      this.lifecycleCallbacks.push(cb);
    }
  };

  Platform.prototype._emitLifecycle = function (state) {
    for (var i = 0; i < this.lifecycleCallbacks.length; i++) {
      try {
        this.lifecycleCallbacks[i](state);
      } catch (e) {
        // isolate listener error
      }
    }
  };

  Platform.prototype.enterDetail = function () {
    this.inDetail = true;
    try {
      if (this.sdk && typeof this.sdk.enterDetail === 'function') {
        this.sdk.enterDetail();
      } else if (this.sdk && typeof this.sdk.openDetail === 'function') {
        this.sdk.openDetail();
      }
    } catch (e) {
      // safe noop in standalone preview
    }
  };

  Platform.prototype.getSafeInsets = function (viewW, viewH, isFeed) {
    // Baseline safe margins tailored for Douyin portrait feed & detail overlay chrome
    var insets = {
      top: isFeed ? 54 : 42,
      right: isFeed ? 68 : 16,
      bottom: isFeed ? 112 : 24,
      left: 16
    };

    var sdk = this.sdk;
    if (!sdk) return insets;

    try {
      var sys = typeof sdk.getSystemInfoSync === 'function' ? sdk.getSystemInfoSync() : null;
      var sa = (sys && sys.safeArea) || sdk.safeArea || (typeof sdk.getSafeArea === 'function' ? sdk.getSafeArea() : null);
      if (sa) {
        if (typeof sa.top === 'number') {
          insets.top = Math.max(insets.top, sa.top + 8);
        }
        if (typeof sa.left === 'number') {
          insets.left = Math.max(insets.left, sa.left + 8);
        }
        if (typeof sa.right === 'number' && viewW > 0) {
          var rGap = Math.max(0, viewW - sa.right);
          insets.right = Math.max(insets.right, rGap + 8);
        }
        if (typeof sa.bottom === 'number' && viewH > 0) {
          var bGap = Math.max(0, viewH - sa.bottom);
          insets.bottom = Math.max(insets.bottom, bGap + (isFeed ? 88 : 12));
        }
      }

      // Check dy.avoidAreas (supports object insets or array of occluded rects)
      var avoid = (sys && sys.avoidAreas) || sdk.avoidAreas || (typeof sdk.getAvoidAreas === 'function' ? sdk.getAvoidAreas() : null);
      if (avoid) {
        if (Array.isArray(avoid)) {
          for (var i = 0; i < avoid.length; i++) {
            var rect = avoid[i];
            if (!rect) continue;
            var rx = rect.left != null ? rect.left : (rect.x || 0);
            var ry = rect.top != null ? rect.top : (rect.y || 0);
            var rw = rect.width || 0;
            var rh = rect.height || 0;
            if (ry <= 8 && rh < viewH * 0.3) {
              insets.top = Math.max(insets.top, ry + rh + 8);
            } else if (ry + rh >= viewH - 12 && rh < viewH * 0.35) {
              insets.bottom = Math.max(insets.bottom, viewH - ry + 8);
            } else if (rx + rw >= viewW - 12 && rw < viewW * 0.35) {
              insets.right = Math.max(insets.right, viewW - rx + 8);
            } else if (rx <= 8 && rw < viewW * 0.35) {
              insets.left = Math.max(insets.left, rx + rw + 8);
            }
          }
        } else if (typeof avoid === 'object') {
          if (typeof avoid.top === 'number') insets.top = Math.max(insets.top, avoid.top + 8);
          if (typeof avoid.right === 'number') insets.right = Math.max(insets.right, avoid.right + 8);
          if (typeof avoid.bottom === 'number') insets.bottom = Math.max(insets.bottom, avoid.bottom + 8);
          if (typeof avoid.left === 'number') insets.left = Math.max(insets.left, avoid.left + 8);
        }
      }
    } catch (e) {
      // keep safe defaults
    }

    // Never collapse playable area on unusually narrow viewports
    insets.top = Math.min(insets.top, Math.round(viewH * 0.18));
    insets.bottom = Math.min(insets.bottom, Math.round(viewH * 0.24));
    insets.right = Math.min(insets.right, Math.round(viewW * 0.24));
    insets.left = Math.min(insets.left, Math.round(viewW * 0.12));
    return insets;
  };

  Platform.prototype.loadArchive = function () {
    var sdk = this.sdk;
    var parseLocal = function () {
      try {
        if (typeof localStorage !== 'undefined') {
          var raw = localStorage.getItem(STORAGE_KEY);
          if (raw) return JSON.parse(raw);
        }
      } catch (e) {
        // ignore storage parse error
      }
      return null;
    };

    var parseArchiveRes = function (res) {
      // Strictly validate res?.ok && res.exist before JSON.parse(res.archive)
      if (res && res.ok && res.exist && typeof res.archive === 'string' && res.archive.length > 0) {
        try {
          return JSON.parse(res.archive);
        } catch (e) {
          return null;
        }
      }
      return null;
    };

    if (sdk && typeof sdk.loadArchive === 'function') {
      try {
        var result = sdk.loadArchive();
        if (result && typeof result.then === 'function') {
          return result.then(function (res) {
            return parseArchiveRes(res) || parseLocal();
          }, function () {
            return parseLocal();
          });
        }
        return Promise.resolve(parseArchiveRes(result) || parseLocal());
      } catch (e) {
        return Promise.resolve(parseLocal());
      }
    }

    return Promise.resolve(parseLocal());
  };

  Platform.prototype.saveArchive = function (dataObj) {
    var jsonStr = '';
    try {
      jsonStr = JSON.stringify(dataObj);
    } catch (e) {
      return;
    }

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, jsonStr);
      }
    } catch (e) {
      // ignore quota/private mode error
    }

    var sdk = this.sdk;
    if (sdk && typeof sdk.saveArchive === 'function') {
      try {
        var p = sdk.saveArchive(jsonStr);
        if (p && typeof p.catch === 'function') {
          p.catch(function () {});
        }
      } catch (e) {
        try {
          sdk.saveArchive({ archive: jsonStr });
        } catch (e2) {
          // safe fallback
        }
      }
    }
  };

  NS.Platform = Platform;
})(typeof globalThis !== 'undefined' ? globalThis : window);
