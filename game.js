(function (root) {
  'use strict';

  // Dual-runtime bootstrap: H5 WebView (index.html) & Douyin Mini-Game (game.js require)
  if (typeof require === 'function' && (!root.PastureHoof || !root.PastureHoof.App)) {
    require('./src/config.js');
    require('./src/platform.js');
    require('./src/audio.js');
    require('./src/assets.js');
    require('./src/canvas_utils.js');
    require('./src/cow_renderer.js');
    require('./src/case_generator.js');
    require('./src/fluid_system.js');
    require('./src/thickness_field.js');
    require('./src/evaluator.js');
    require('./src/scenes/feed.js');
    require('./src/scenes/pasture.js');
    require('./src/scenes/trimming.js');
    require('./src/scenes/recovery.js');
    require('./src/scenes/archive_card.js');
    require('./src/scenes/ending_atlas.js');
    require('./src/app.js');
  }

  function boot() {
    if (root.__PASTURE_HOOF_STARTED__) return;
    root.__PASTURE_HOOF_STARTED__ = true;
    var app = new root.PastureHoof.App();
    root.__PASTURE_HOOF_APP__ = app;
    app.start();
  }

  if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
