(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  // Pure Canvas Recovery / 6-Ending Archive Settlement Card
  function ArchiveCardScene(app) {
    this.app = app;
    this.cowId = 'xiaohua';
    this.evalResult = null;
    this.openAnim = 0;
    this.pressedId = null;
  }

  ArchiveCardScene.prototype.enter = function (cowId, evalResult) {
    this.cowId = cowId || 'xiaohua';
    this.evalResult = evalResult;
    this.openAnim = 0;
    this.pressedId = null;
  };

  ArchiveCardScene.prototype.update = function (dt) {
    this.openAnim = Math.min(1, this.openAnim + dt * 3.5);
  };

  ArchiveCardScene.prototype.render = function (ctx, w, h, insets, hitRegistry, time) {
    var U = NS.Utils;
    var CR = NS.CowRenderer;
    var app = this.app;

    CR.drawPastureBackground(ctx, w, h, time, app.assets, { horizonY: h * 0.40 });
    ctx.fillStyle = 'rgba(46, 34, 24, 0.48)';
    ctx.fillRect(0, 0, w, h);

    var safeL = insets.left;
    var safeR = w - insets.right;
    var safeT = insets.top;
    var safeB = h - insets.bottom;
    var safeW = Math.max(260, safeR - safeL);
    var safeH = Math.max(440, safeB - safeT);
    var centerX = safeL + safeW * 0.5;

    var spec = app.getCowSpecById(this.cowId);
    var ed = this.evalResult ? this.evalResult.ending : NS.ENDINGS.master_splus;
    var diagnosis = this.evalResult ? this.evalResult.diagnosis : ed.comment;
    var sec = (this.evalResult && this.evalResult.metrics) ? this.evalResult.metrics.elapsedSec : 55;
    var unlockedCnt = app.getUnlockedEndingCount();

    var cardW = Math.min(safeW - 6, 368);
    var cardH = Math.min(safeH - 12, 566);
    var cardX = centerX - cardW * 0.5;
    var cardY = safeT + (safeH - cardH) * 0.5;

    var pop = U.easeOutBack(this.openAnim);
    ctx.save();
    ctx.translate(centerX, cardY + cardH * 0.5);
    ctx.scale(0.9 + 0.1 * pop, 0.9 + 0.1 * pop);
    ctx.translate(-centerX, -(cardY + cardH * 0.5));

    U.drawCard(ctx, cardX, cardY, cardW, cardH, 26, '#FFFDF7', ed.borderColor);
    U.strokeRoundRect(ctx, cardX + 8, cardY + 8, cardW - 16, cardH - 16, 20, '#F1DFC0', 1.6);

    var ribW = Math.min(cardW - 56, 238);
    U.fillRoundRect(ctx, centerX - ribW * 0.5, cardY - 14, ribW, 38, 19, ed.isPerfect ? NS.COLORS.mint : NS.COLORS.primary);
    U.strokeRoundRect(ctx, centerX - ribW * 0.5, cardY - 14, ribW, 38, 19, '#FFFDF7', 2.5);
    ctx.font = '600 16px ' + NS.FONT_FAMILY;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ed.isPerfect ? '牧场康复档案卡' : '牧场诊治结局卡', centerX, cardY + 5.5);

    var stampImg = app.assets.get(ed.isPerfect ? 'badge_stamp' : 'badge_funny');
    if (stampImg) {
      ctx.save();
      ctx.translate(cardX + cardW - 46, cardY + 58);
      ctx.rotate(0.18);
      ctx.drawImage(stampImg, -28, -28, 56, 56);
      ctx.restore();
    }

    var pad = 18;
    var ix = cardX + pad;
    var iw = cardW - pad * 2;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '600 12px ' + NS.FONT_FAMILY;
    ctx.fillStyle = ed.color;
    ctx.fillText('结局评定 [' + ed.grade + '] · ' + ed.subtitle, ix, cardY + 42);

    ctx.font = '600 22px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.ink;
    ctx.fillText(ed.title, ix, cardY + 69);

    ctx.font = '600 12px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.inkSoft;
    ctx.fillText(spec.name + '（' + spec.breed + '） · 用时 ' + sec + ' 秒', ix, cardY + 93);

    // Before / After Comparison
    var cmpY = cardY + 110;
    var cmpH = 132;
    U.fillRoundRect(ctx, ix, cmpY, iw, cmpH, 16, '#FAF3E6');
    U.strokeRoundRect(ctx, ix, cmpY, iw, cmpH, 16, '#EBD6B7', 1.4);

    ctx.font = '600 11px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.inkSoft;
    ctx.textAlign = 'center';
    ctx.fillText('修蹄前后对比图示', centerX, cmpY + 16);

    var thumbR = Math.min(36, iw * 0.13);
    var lx = ix + iw * 0.25;
    var rx = ix + iw * 0.75;
    var ty = cmpY + 64;

    CR.drawHoofCompareThumb(ctx, lx, ty, thumbR, false, false);
    CR.drawHoofCompareThumb(ctx, rx, ty, thumbR, true, ed.isPerfect);

    ctx.fillStyle = ed.color;
    ctx.font = '600 20px ' + NS.FONT_FAMILY;
    ctx.fillText('→', centerX, ty);

    ctx.font = '600 11px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.warnText;
    ctx.fillText('修蹄前 · 泥壳病灶', lx, cmpY + cmpH - 14);
    ctx.fillStyle = ed.color;
    ctx.fillText(ed.isPerfect ? '修蹄后 · 6-8mm健康' : '修蹄后 · ' + ed.title, rx, cmpY + cmpH - 14);

    // Clinical Diagnosis
    var diagY = cmpY + cmpH + 12;
    var diagH = 74;
    U.fillRoundRect(ctx, ix, diagY, iw, diagH, 14, ed.bgColor);
    U.strokeRoundRect(ctx, ix, diagY, iw, diagH, 14, ed.borderColor, 1.4);
    ctx.textAlign = 'left';
    ctx.font = '600 11px ' + NS.FONT_FAMILY;
    ctx.fillStyle = ed.color;
    ctx.fillText('荷兰五步法操作诊断', ix + 12, diagY + 18);
    ctx.font = '600 12px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.ink;
    U.drawWrappedText(ctx, diagnosis, ix + 12, diagY + 38, iw - 24, 17, 'left');

    // Recovery Commentary
    var comY = diagY + diagH + 10;
    var comH = 72;
    U.fillRoundRect(ctx, ix, comY, iw, comH, 14, '#FFF7F9');
    U.strokeRoundRect(ctx, ix, comY, iw, comH, 14, '#F5C9D8', 1.4);
    ctx.font = '600 11px ' + NS.FONT_FAMILY;
    ctx.fillStyle = '#D1557E';
    ctx.fillText('牧场康复评语', ix + 12, comY + 18);
    ctx.font = '600 12px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.ink;
    U.drawWrappedText(ctx, ed.comment, ix + 12, comY + 38, iw - 24, 17, 'left');

    ctx.textAlign = 'center';
    ctx.font = '600 12px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.purpleDark;
    ctx.fillText('已收集结局图鉴：' + unlockedCnt + ' / 6 · 截屏即可分享档案卡', centerX, cardY + cardH - 80);

    ctx.restore();

    var btnY = cardY + cardH - 64;
    var btnH = 46;
    var gap = 10;
    var halfW = (iw - gap) * 0.5;

    if (!ed.isPerfect) {
      U.drawButton(ctx, hitRegistry, 'back_pasture', ix, btnY, halfW, btnH, '返回牧场 · 图鉴', {
        bg: '#F4E7D4',
        bgDark: '#D4BE9E',
        textColor: NS.COLORS.ink,
        fontSize: 13,
        pressed: this.pressedId === 'back_pasture'
      });
      U.drawButton(ctx, hitRegistry, 'rework_now', ix + halfW + gap, btnY, halfW, btnH, '牵回修蹄架返工', {
        bg: NS.COLORS.primary,
        bgDark: NS.COLORS.primaryDark,
        fontSize: 14,
        pressed: this.pressedId === 'rework_now',
        pulse: Math.sin(time * 4.5)
      });
    } else {
      var nextIdx = app.findNextUnhealedCowIndex(spec.id);
      U.drawButton(ctx, hitRegistry, 'open_atlas', ix, btnY, halfW, btnH, '结局图鉴 ' + unlockedCnt + '/6', {
        bg: NS.COLORS.purple,
        bgDark: NS.COLORS.purpleDark,
        fontSize: 13,
        pressed: this.pressedId === 'open_atlas'
      });
      if (nextIdx >= 0) {
        U.drawButton(ctx, hitRegistry, 'next_cow', ix + halfW + gap, btnY, halfW, btnH, '下一只：' + NS.COW_SPECS[nextIdx].name, {
          bg: NS.COLORS.primary,
          bgDark: NS.COLORS.primaryDark,
          fontSize: 14,
          pressed: this.pressedId === 'next_cow',
          pulse: Math.sin(time * 4.5),
          data: { index: nextIdx }
        });
      } else {
        U.drawButton(ctx, hitRegistry, 'back_pasture', ix + halfW + gap, btnY, halfW, btnH, '返回牧场巡检', {
          bg: NS.COLORS.mint,
          bgDark: NS.COLORS.mintDark,
          fontSize: 14,
          pressed: this.pressedId === 'back_pasture'
        });
      }
    }
  };

  ArchiveCardScene.prototype.onPointerDown = function (x, y, hit) {
    this.pressedId = hit ? hit.id : null;
  };

  ArchiveCardScene.prototype.onPointerMove = function () {};

  ArchiveCardScene.prototype.onPointerUp = function (x, y, hit) {
    this.pressedId = null;
    if (!hit) return;
    var app = this.app;
    if (hit.id === 'back_pasture') {
      app.audio.playSfx('tap');
      app.goToScene('pasture');
    } else if (hit.id === 'rework_now') {
      app.audio.playSfx('tap');
      app.startTrimmingSelectedCow();
    } else if (hit.id === 'open_atlas') {
      app.audio.playSfx('tap');
      app.openEndingAtlas();
    } else if (hit.id === 'next_cow' && hit.data) {
      app.audio.playSfx('tap');
      app.selectedCowIndex = hit.data.index;
      app.goToScene('pasture');
    }
  };

  ArchiveCardScene.prototype.onPointerCancel = function () {
    this.pressedId = null;
  };

  NS.ArchiveCardScene = ArchiveCardScene;
})(typeof globalThis !== 'undefined' ? globalThis : window);
