(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  // Pure Canvas 6-Ending Collection Atlas (X/6)
  function EndingAtlasScene(app) {
    this.app = app;
    this.pressedId = null;
  }

  EndingAtlasScene.prototype.enter = function () {
    this.pressedId = null;
  };

  EndingAtlasScene.prototype.update = function () {};

  EndingAtlasScene.prototype.render = function (ctx, w, h, insets, hitRegistry, time) {
    var U = NS.Utils;
    var CR = NS.CowRenderer;
    var app = this.app;

    CR.drawPastureBackground(ctx, w, h, time, app.assets, { horizonY: h * 0.42 });
    ctx.fillStyle = 'rgba(46, 34, 24, 0.48)';
    ctx.fillRect(0, 0, w, h);

    var safeL = insets.left;
    var safeR = w - insets.right;
    var safeT = insets.top;
    var safeB = h - insets.bottom;
    var safeW = Math.max(260, safeR - safeL);
    var safeH = Math.max(480, safeB - safeT);
    var centerX = safeL + safeW * 0.5;

    var cardW = Math.min(safeW - 6, 376);
    var cardH = Math.min(safeH - 8, 628);
    var cardX = centerX - cardW * 0.5;
    var cardY = safeT + (safeH - cardH) * 0.5;

    U.drawCard(ctx, cardX, cardY, cardW, cardH, 24, '#FFFDF7', '#DFC08F');

    var unlockedCnt = app.getUnlockedEndingCount();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 18px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.ink;
    ctx.fillText('多结局收藏图鉴 (' + unlockedCnt + '/6)', centerX, cardY + 26);
    ctx.font = '600 11px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.inkSoft;
    ctx.fillText('自由搭配 8 种工具与顺序，收集全部 6 种牧场结局！', centerX, cardY + 46);
    ctx.restore();

    var pad = 12;
    var ix = cardX + pad;
    var iw = cardW - pad * 2;
    var listTop = cardY + 62;
    var listBot = cardY + cardH - 62;
    var listH = listBot - listTop;
    var gap = 6;
    var itemH = Math.floor((listH - gap * 5) / 6);

    for (var i = 0; i < NS.ENDING_LIST.length; i++) {
      var ed = NS.ENDING_LIST[i];
      var unlocked = !!app.unlockedEndings[ed.id];
      var iy = listTop + i * (itemH + gap);

      U.fillRoundRect(ctx, ix, iy, iw, itemH, 13, unlocked ? ed.bgColor : '#F4EFE6');
      U.strokeRoundRect(ctx, ix, iy, iw, itemH, 13, unlocked ? ed.borderColor : '#DFD4C4', 1.4);

      var br = Math.min(18, itemH * 0.34);
      var bx = ix + 12 + br;
      var by = iy + itemH * 0.5;
      ctx.fillStyle = unlocked ? ed.color : '#BEB3A4';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.font = '600 12px ' + NS.FONT_FAMILY;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(unlocked ? ed.grade : '?', bx, by + 0.5);

      var tx = bx + br + 10;
      var tw = iw - (tx - ix) - 8;
      ctx.textAlign = 'left';
      ctx.font = '600 13px ' + NS.FONT_FAMILY;
      ctx.fillStyle = unlocked ? NS.COLORS.ink : '#8C7E6E';
      ctx.fillText(unlocked ? (ed.title + ' · ' + ed.subtitle) : ('未解锁结局 #' + ed.order), tx, iy + 18);

      ctx.font = '600 10px ' + NS.FONT_FAMILY;
      ctx.fillStyle = unlocked ? NS.COLORS.inkSoft : '#9C8F80';
      var hintStr = unlocked ? ed.unlockHint : ('线索：' + ed.unlockHint);
      U.drawWrappedText(ctx, hintStr, tx, iy + 34, tw, 14, 'left');
      ctx.restore();
    }

    U.drawButton(ctx, hitRegistry, 'close_atlas', ix, cardY + cardH - 52, iw, 42, '返回牧场巡检', {
      bg: NS.COLORS.primary,
      bgDark: NS.COLORS.primaryDark,
      fontSize: 15,
      pressed: this.pressedId === 'close_atlas'
    });
  };

  EndingAtlasScene.prototype.onPointerDown = function (x, y, hit) {
    this.pressedId = hit ? hit.id : null;
  };

  EndingAtlasScene.prototype.onPointerMove = function () {};

  EndingAtlasScene.prototype.onPointerUp = function (x, y, hit) {
    this.pressedId = null;
    if (hit && hit.id === 'close_atlas') {
      this.app.audio.playSfx('tap');
      this.app.goToScene('pasture');
    }
  };

  EndingAtlasScene.prototype.onPointerCancel = function () {
    this.pressedId = null;
  };

  NS.EndingAtlasScene = EndingAtlasScene;
})(typeof globalThis !== 'undefined' ? globalThis : window);
