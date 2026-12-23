(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  // Feed Scene (Tap-only entry hook, strictly avoids Douyin Feed overlays)
  function FeedScene(app) {
    this.app = app;
    this.downPos = null;
    this.pressedId = null;
  }

  FeedScene.prototype.enter = function () {
    this.downPos = null;
    this.pressedId = null;
  };

  FeedScene.prototype.update = function () {};

  FeedScene.prototype.render = function (ctx, w, h, insets, hitRegistry, time) {
    var U = NS.Utils;
    var CR = NS.CowRenderer;

    CR.drawPastureBackground(ctx, w, h, time, this.app.assets, { horizonY: h * 0.44 });

    var safeL = insets.left;
    var safeR = w - insets.right;
    var safeT = insets.top;
    var safeB = h - insets.bottom;
    // Optically centered while guaranteed clear of Douyin's right like/comment/share column
    var symmetricMaxW = Math.max(220, w - Math.max(safeL, insets.right) * 2);
    var centerX = Math.min(w * 0.5, safeR - symmetricMaxW * 0.5);

    // Title signboard
    var signW = Math.min(symmetricMaxW, 254);
    var signH = 68;
    var signX = centerX - signW * 0.5;
    var signY = safeT + 8;

    U.drawCard(ctx, signX, signY, signW, signH, 20, '#FFFBF0', '#DFB67C');
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 24px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.ink;
    ctx.fillText('牧场修蹄大师', centerX, signY + 26);
    ctx.font = '600 12px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.inkSoft;
    ctx.fillText('分层打薄 · 爆浆排脓 · 自由工具多结局', centerX, signY + 50);
    ctx.restore();

    // Limping hero cow
    var cowSpec = NS.COW_SPECS[0];
    var cowScale = U.clamp(symmetricMaxW / 228, 0.94, 1.28);
    var cowY = safeT + (safeB - safeT) * 0.54;
    var cowX = centerX - 6;

    hitRegistry.add('feed_cow', cowX - 95 * cowScale, cowY - 82 * cowScale, 190 * cowScale, 155 * cowScale);
    CR.drawCow(ctx, cowSpec, cowX, cowY, cowScale, time, {
      mode: 'severe',
      facing: 1,
      assets: this.app.assets
    });

    CR.drawSpeechBubble(ctx, cowX + 34 * cowScale, cowY - 72 * cowScale, '右蹄好痛！快帮我修修…', {
      fontSize: 14,
      bg: '#FFFDF7',
      border: '#FF9A7B',
      color: '#D65232',
      bob: Math.sin(time * 3.8) * 5
    });

    var ripple = (time * 1.1) % 1;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, ' + (1 - ripple) * 0.8 + ')';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cowX + 36 * cowScale, cowY + 42 * cowScale, (16 + ripple * 26) * cowScale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Prominent CTA button "牵上修蹄架"
    var btnW = Math.min(symmetricMaxW, 244);
    var btnH = 56;
    var btnX = centerX - btnW * 0.5;
    var btnY = safeB - btnH - 22;

    U.drawButton(ctx, hitRegistry, 'feed_start', btnX, btnY, btnW, btnH, '牵上修蹄架', {
      bg: NS.COLORS.primary,
      bgDark: NS.COLORS.primaryDark,
      fontSize: 19,
      pressed: this.pressedId === 'feed_start',
      pulse: Math.sin(time * 4.5)
    });

    ctx.save();
    ctx.font = '600 12px ' + NS.FONT_FAMILY;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('轻点奶牛或按钮，即刻巡检牧场', centerX, btnY + btnH + 14);
    ctx.restore();
  };

  // Strictly Tap-only in Feed mode (no drag response)
  FeedScene.prototype.onPointerDown = function (x, y, hit) {
    this.downPos = { x: x, y: y };
    this.pressedId = hit ? hit.id : null;
  };

  FeedScene.prototype.onPointerMove = function () {};

  FeedScene.prototype.onPointerUp = function (x, y, hit) {
    if (!this.downPos) return;
    var moved = NS.Utils.dist(this.downPos.x, this.downPos.y, x, y);
    var wasPressed = this.pressedId;
    this.downPos = null;
    this.pressedId = null;

    if (moved <= 22 && ((hit && (hit.id === 'feed_start' || hit.id === 'feed_cow')) || wasPressed === 'feed_start' || wasPressed === 'feed_cow')) {
      this.app.audio.playSfx('tap');
      this.app.audio.playSfx('moo');
      this.app.enterDetailFromFeed();
    }
  };

  FeedScene.prototype.onPointerCancel = function () {
    this.downPos = null;
    this.pressedId = null;
  };

  NS.FeedScene = FeedScene;
})(typeof globalThis !== 'undefined' ? globalThis : window);
