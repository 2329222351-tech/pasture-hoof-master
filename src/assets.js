(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  var IMAGE_MANIFEST = {
    tool_tester: 'assets/images/tool_tester.png',
    tool_grinder: 'assets/images/tool_grinder.png',
    tool_knife: 'assets/images/tool_knife.png',
    tool_nipper: 'assets/images/tool_nipper.png',
    tool_spray: 'assets/images/tool_spray.png',
    tool_heatgun: 'assets/images/tool_heatgun.png',
    tool_block: 'assets/images/tool_block.png',
    tool_bandage: 'assets/images/tool_bandage.png',
    icon_hay: 'assets/images/icon_hay.png',
    icon_water: 'assets/images/icon_water.png',
    icon_heart: 'assets/images/icon_heart.png',
    icon_sound_on: 'assets/images/icon_sound_on.png',
    icon_sound_off: 'assets/images/icon_sound_off.png',
    badge_stamp: 'assets/images/badge_stamp.png',
    badge_funny: 'assets/images/badge_funny.png',
    pasture_sky: 'assets/images/pasture_sky.jpg'
  };

  function AssetLoader() {
    this.images = {};
    this.loaded = false;
  }

  AssetLoader.prototype.loadAll = function () {
    var self = this;
    var promises = [];

    if (typeof FontFace !== 'undefined' && typeof document !== 'undefined' && document.fonts) {
      try {
        var face = new FontFace('PastureSC', 'url(assets/fonts/NotoSansSC-Subset.ttf)', {
          weight: '600',
          style: 'normal'
        });
        promises.push(
          face.load().then(function (loadedFace) {
            document.fonts.add(loadedFace);
          }).catch(function () {})
        );
      } catch (e) {}
    }

    var keys = Object.keys(IMAGE_MANIFEST);
    for (var i = 0; i < keys.length; i++) {
      (function (key, src) {
        promises.push(new Promise(function (resolve) {
          var img = typeof Image !== 'undefined' ? new Image() : null;
          if (!img) { resolve(); return; }
          img.onload = function () { self.images[key] = img; resolve(); };
          img.onerror = function () { resolve(); };
          img.src = src;
        }));
      })(keys[i], IMAGE_MANIFEST[keys[i]]);
    }

    return Promise.all(promises).then(function () {
      self.loaded = true;
      return self;
    });
  };

  AssetLoader.prototype.get = function (key) {
    return this.images[key] || null;
  };

  NS.AssetLoader = AssetLoader;
})(typeof globalThis !== 'undefined' ? globalThis : window);
