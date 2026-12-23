(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  // Stage 1: Pasture Inspection Scene (with Procedural Random Anatomical Cases!)
  function PastureScene(app) {
    this.app = app;
    this.pressedId = null;
    this.downPos = null;
    this.displayHealth = 28;
    this.toastText = '';
    this.toastTimer = 0;
  }

  PastureScene.prototype.enter = function () {
    this.pressedId = null;
    this.downPos = null;
    this.displayHealth = this.app.getSelectedCowState().health;
  };

  PastureScene.prototype.showToast = function (msg) {
    this.toastText = msg;
    this.toastTimer = 1.8;
  };

  PastureScene.prototype.update = function (dt) {
    var st = this.app.getSelectedCowState();
    this.displayHealth += (st.health - this.displayHealth) * Math.min(1, dt * 8);
    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
  };

  PastureScene.prototype._getGait = function (st) {
    if (st.status === 'healed') return 'healthy';
    if (st.status === 'rework') {
      if (st.lastEndingId === 'stilt_cow') return 'stilt';
      if (st.lastEndingId === 'abscess_relapse') return 'relapse';
      if (st.lastEndingId === 'block_flew') return 'mild';
      return 'mild';
    }
    return 'severe';
  };

  PastureScene.prototype._getStatusBadge = function (st) {
    if (st.status === 'healed') {
      return { text: '已康复 · 大师S+', bg: NS.COLORS.okBg, color: NS.COLORS.okText };
    }
    if (st.status === 'rework') {
      var ed = NS.ENDINGS[st.lastEndingId];
      return { text: '需返工 · ' + (ed ? ed.title : '再修一次'), bg: NS.COLORS.reworkBg, color: NS.COLORS.reworkText };
    }
    return { text: '待修蹄 · 跛行抬脚', bg: NS.COLORS.warnBg, color: NS.COLORS.warnText };
  };

  PastureScene.prototype.render = function (ctx, w, h, insets, hitRegistry, time) {
    var U = NS.Utils;
    var CR = NS.CowRenderer;
    var app = this.app;

    CR.drawPastureBackground(ctx, w, h, time, app.assets, { horizonY: h * 0.36 });

    var safeL = insets.left;
    var safeR = w - insets.right;
    var safeT = insets.top;
    var safeB = h - insets.bottom;
    var safeW = Math.max(240, safeR - safeL);
    var centerX = safeL + safeW * 0.5;

    // Top bar: Healed count | Ending Atlas X/6 | Sound toggle
    var healedCnt = app.getHealedCount();
    var unlockedCnt = app.getUnlockedEndingCount();

    var pillW = Math.min(154, safeW - 148);
    U.drawCard(ctx, safeL, safeT, pillW, 36, 18, 'rgba(255, 253, 246, 0.94)', '#DFC39B');
    ctx.save();
    ctx.font = '600 12px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('已康复 ' + healedCnt + '/' + NS.COW_SPECS.length + ' 只', safeL + pillW * 0.5, safeT + 18.5);
    ctx.restore();

    var sndSize = 36;
    var sndX = safeR - sndSize;
    hitRegistry.add('toggle_sound', sndX, safeT, sndSize, sndSize);
    var sndImg = app.assets.get(app.audio.muted ? 'icon_sound_off' : 'icon_sound_on');
    if (sndImg) ctx.drawImage(sndImg, sndX, safeT, sndSize, sndSize);

    var atlasW = 100;
    var atlasX = sndX - atlasW - 8;
    U.drawButton(ctx, hitRegistry, 'open_atlas', atlasX, safeT, atlasW, 36, '图鉴 ' + unlockedCnt + '/6', {
      bg: NS.COLORS.purple,
      bgDark: NS.COLORS.purpleDark,
      fontSize: 12,
      pressed: this.pressedId === 'open_atlas'
    });

    // Pasture stage with cows
    var n = NS.COW_SPECS.length;
    var selIdx = app.selectedCowIndex;
    var leftIdx = (selIdx + n - 1) % n;
    var rightIdx = (selIdx + 1) % n;

    var stageTop = safeT + 46;
    var panelH = 224;
    var panelY = safeB - panelH - 6;
    var stageMidY = stageTop + (panelY - stageTop) * 0.54;

    var sideScale = U.clamp(safeW / 540, 0.52, 0.70);
    var drawSideCow = function (idx, sx, sy, facing) {
      var sp = NS.COW_SPECS[idx];
      var st = app.cowStates[sp.id];
      var mode = this._getGait(st);
      var roamX = mode === 'healthy' ? Math.sin(time * 1.4 + idx) * 14 : 0;
      hitRegistry.add('select_cow', sx + roamX - 50, sy - 44, 100, 88, { index: idx });
      CR.drawCow(ctx, sp, sx + roamX, sy, sideScale, time + idx * 1.5, {
        mode: mode,
        facing: facing,
        assets: app.assets,
        showHearts: false
      });
      ctx.save();
      ctx.font = '600 11px ' + NS.FONT_FAMILY;
      var nw = ctx.measureText(sp.name).width + 16;
      U.fillRoundRect(ctx, sx + roamX - nw * 0.5, sy + 42 * sideScale + 10, nw, 20, 10, 'rgba(255,253,246,0.9)');
      ctx.fillStyle = NS.COLORS.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sp.name, sx + roamX, sy + 42 * sideScale + 20.5);
      ctx.restore();
    }.bind(this);

    drawSideCow(leftIdx, safeL + safeW * 0.17, stageMidY - 38, 1);
    drawSideCow(rightIdx, safeL + safeW * 0.83, stageMidY - 38, -1);

    // Featured cow
    var selSpec = NS.COW_SPECS[selIdx];
    var selState = app.cowStates[selSpec.id];
    var selCase = selState.caseData;
    var selMode = this._getGait(selState);
    var mainScale = U.clamp(safeW / 285, 0.90, 1.22);
    var walkOffset = selMode === 'healthy' ? Math.sin(time * 2.1) * 18 : (selMode === 'stilt' ? Math.sin(time * 2.8) * 10 : 0);
    var cowX = centerX + walkOffset;
    var cowY = stageMidY + 26;

    hitRegistry.add('pet_cow', cowX - 78 * mainScale, cowY - 68 * mainScale, 156 * mainScale, 128 * mainScale);
    CR.drawCow(ctx, selSpec, cowX, cowY, mainScale, time, {
      mode: selMode,
      facing: walkOffset < -4 ? -1 : 1,
      selected: true,
      assets: app.assets
    });

    var bubbleMsg = selState.status === 'healed'
      ? '双趾平衡啦！可随机生成新病例练手♥'
      : (selState.status === 'rework' ? '上次没完全过关，牵我回去返工吧～' : selSpec.feedBubble);
    CR.drawSpeechBubble(ctx, cowX + 16 * mainScale, cowY - 70 * mainScale, bubbleMsg, {
      fontSize: 12,
      bg: '#FFFDF7',
      border: selState.status === 'healed' ? '#7CD49E' : '#F2B28C',
      color: selState.status === 'healed' ? NS.COLORS.okText : NS.COLORS.ink,
      bob: Math.sin(time * 3.2) * 4
    });

    // Arrows
    var arrowY = cowY - 10;
    var arrowSize = 38;
    U.drawButton(ctx, hitRegistry, 'prev_cow', safeL + 2, arrowY - arrowSize * 0.5, arrowSize, arrowSize, '←', {
      bg: 'rgba(255, 253, 246, 0.92)',
      bgDark: '#D8C29F',
      textColor: NS.COLORS.ink,
      fontSize: 18,
      pressed: this.pressedId === 'prev_cow'
    });
    U.drawButton(ctx, hitRegistry, 'next_cow', safeR - arrowSize - 2, arrowY - arrowSize * 0.5, arrowSize, arrowSize, '→', {
      bg: 'rgba(255, 253, 246, 0.92)',
      bgDark: '#D8C29F',
      textColor: NS.COLORS.ink,
      fontSize: 18,
      pressed: this.pressedId === 'next_cow'
    });

    // Dots
    for (var d = 0; d < n; d++) {
      var dotX = centerX + (d - (n - 1) * 0.5) * 16;
      var dotY = panelY - 13;
      ctx.fillStyle = d === selIdx ? '#FFFDF6' : 'rgba(255, 253, 246, 0.5)';
      ctx.beginPath();
      ctx.arc(dotX, dotY, d === selIdx ? 4.8 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bottom Pure Canvas Status Panel
    var cardW = Math.min(safeW, 384);
    var cardX = centerX - cardW * 0.5;
    U.drawCard(ctx, cardX, panelY, cardW, panelH, 24, NS.COLORS.cream, NS.COLORS.cardBorder);

    var pad = 16;
    var ix = cardX + pad;
    var iw = cardW - pad * 2;
    var badge = this._getStatusBadge(selState);

    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = '600 20px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.ink;
    ctx.fillText(selSpec.name, ix, panelY + 26);

    var nameW = ctx.measureText(selSpec.name).width;
    var isDual = selCase && selCase.lesionSide === 'both';
    U.drawTagPill(ctx, ix + nameW + 8, panelY + 15, isDual ? '双趾彩蛋' : selCase.primaryName,
      isDual ? '#F3ECFF' : '#F6EFE2',
      isDual ? '#704FC7' : NS.COLORS.inkSoft, 11);

    ctx.font = '600 11px ' + NS.FONT_FAMILY;
    var btw = ctx.measureText(badge.text).width + 16;
    U.fillRoundRect(ctx, cardX + cardW - pad - btw, panelY + 15, btw, 23, 11.5, badge.bg);
    ctx.fillStyle = badge.color;
    ctx.textAlign = 'center';
    ctx.fillText(badge.text, cardX + cardW - pad - btw * 0.5, panelY + 27);
    ctx.restore();

    // Health bar
    var barY = panelY + 56;
    ctx.save();
    ctx.font = '600 12px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.inkSoft;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('蹄部健康度 · ' + selSpec.breed, ix, barY);
    ctx.textAlign = 'right';
    ctx.fillStyle = this.displayHealth >= 85 ? NS.COLORS.okText : NS.COLORS.warnText;
    ctx.fillText(Math.round(this.displayHealth) + '%', cardX + cardW - pad, barY);
    ctx.restore();

    var barColor = this.displayHealth >= 85 ? NS.COLORS.mint : (this.displayHealth >= 50 ? NS.COLORS.gold : '#F27D57');
    U.drawProgressBar(ctx, ix, barY + 11, iw, 11, this.displayHealth / 100, barColor, '#F2E5D2');

    // Randomized clinical clue
    ctx.save();
    ctx.font = '600 12px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.inkSoft;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(selCase ? selCase.symptomHint : '', ix, barY + 36);
    ctx.restore();

    // Case tags + Random Re-roll Case pill
    var tagY = barY + 52;
    var curTagX = ix;
    var tags = selState.status === 'healed' ? ['已掌握荷兰五步法', '可点右侧换随机病例'] : (selCase ? selCase.issues : []);
    var tagBg = selState.status === 'healed' ? NS.COLORS.okBg : NS.COLORS.warnBg;
    var tagCol = selState.status === 'healed' ? NS.COLORS.okText : NS.COLORS.warnText;
    for (var ti = 0; ti < tags.length; ti++) {
      var tw = U.drawTagPill(ctx, curTagX, tagY, tags[ti], tagBg, tagCol, 11);
      curTagX += tw + 6;
      if (curTagX > cardX + cardW - 110) break;
    }

    // Small "换病例" button to experience different random anatomical cases anytime
    var rrW = 68;
    U.drawButton(ctx, hitRegistry, 'reroll_case', cardX + cardW - pad - rrW, tagY - 1, rrW, 25, '换新病例', {
      bg: '#F4E8D6',
      bgDark: '#D6BE9B',
      textColor: NS.COLORS.inkSoft,
      fontSize: 11,
      radius: 12,
      pressed: this.pressedId === 'reroll_case'
    });

    // Bottom CTA
    var ctaY = panelY + panelH - 56;
    var ctaH = 46;
    if (selState.lastEndingId) {
      var halfW = (iw - 10) * 0.5;
      U.drawButton(ctx, hitRegistry, 'view_last_card', ix, ctaY, halfW, ctaH, '查看上次档案', {
        bg: NS.COLORS.gold,
        bgDark: NS.COLORS.goldDark,
        fontSize: 14,
        pressed: this.pressedId === 'view_last_card'
      });
      U.drawButton(ctx, hitRegistry, 'start_trim', ix + halfW + 10, ctaY, halfW, ctaH,
        selState.status === 'rework' ? '牵回返工重修' : '再次上修蹄架', {
          bg: NS.COLORS.primary,
          bgDark: NS.COLORS.primaryDark,
          fontSize: 14,
          pressed: this.pressedId === 'start_trim',
          pulse: selState.status === 'rework' ? Math.sin(time * 4.5) : 0
        });
    } else {
      U.drawButton(ctx, hitRegistry, 'start_trim', ix, ctaY, iw, ctaH, '牵上修蹄架', {
        bg: NS.COLORS.primary,
        bgDark: NS.COLORS.primaryDark,
        fontSize: 17,
        pressed: this.pressedId === 'start_trim',
        pulse: Math.sin(time * 4)
      });
    }

    if (this.toastTimer > 0 && this.toastText) {
      ctx.save();
      ctx.globalAlpha = U.clamp(this.toastTimer * 2, 0, 1);
      ctx.font = '600 13px ' + NS.FONT_FAMILY;
      var msgW = ctx.measureText(this.toastText).width + 32;
      U.fillRoundRect(ctx, centerX - msgW * 0.5, safeT + 46, msgW, 32, 16, 'rgba(62, 45, 32, 0.86)');
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.toastText, centerX, safeT + 62.5);
      ctx.restore();
    }
  };

  PastureScene.prototype.onPointerDown = function (x, y, hit) {
    this.downPos = { x: x, y: y };
    this.pressedId = hit ? hit.id : null;
  };

  PastureScene.prototype.onPointerMove = function () {};

  PastureScene.prototype.onPointerUp = function (x, y, hit) {
    var down = this.downPos;
    this.downPos = null;
    this.pressedId = null;
    if (!down) return;

    var dx = x - down.x;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(y - down.y) * 1.4) {
      this.app.audio.playSfx('tap');
      this.app.selectCowRelative(dx < 0 ? 1 : -1);
      return;
    }

    if (!hit) return;
    var app = this.app;

    if (hit.id === 'toggle_sound') {
      app.audio.toggleMute();
      app.audio.playSfx('tap');
    } else if (hit.id === 'prev_cow') {
      app.audio.playSfx('tap');
      app.selectCowRelative(-1);
    } else if (hit.id === 'next_cow') {
      app.audio.playSfx('tap');
      app.selectCowRelative(1);
    } else if (hit.id === 'select_cow' && hit.data) {
      app.audio.playSfx('tap');
      app.selectedCowIndex = hit.data.index;
    } else if (hit.id === 'pet_cow') {
      app.audio.playSfx('moo');
      this.showToast(NS.COW_SPECS[app.selectedCowIndex].name + '轻叫了一声：哞～');
    } else if (hit.id === 'reroll_case') {
      app.audio.playSfx('tap');
      var newCase = app.rerollSelectedCowCase();
      this.showToast('已随机生成新病例：' + newCase.primaryName + (newCase.lesionSide === 'both' ? '（双趾彩蛋!）' : ''));
    } else if (hit.id === 'start_trim') {
      app.audio.playSfx('tap');
      app.startTrimmingSelectedCow();
    } else if (hit.id === 'open_atlas') {
      app.audio.playSfx('tap');
      app.openEndingAtlas();
    } else if (hit.id === 'view_last_card') {
      app.audio.playSfx('tap');
      app.reopenLastCardForSelectedCow();
    }
  };

  PastureScene.prototype.onPointerCancel = function () {
    this.downPos = null;
    this.pressedId = null;
  };

  NS.PastureScene = PastureScene;
})(typeof globalThis !== 'undefined' ? globalThis : window);
