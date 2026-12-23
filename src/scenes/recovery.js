(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  // Stage 3: Interactive 3-Stage Pasture Recovery Cycle
  // Stage 0: 术后第 1 天 · 静养观察（点按喂草喝水，检验步态与木块是否稳固）
  // Stage 1: 术后第 3 天 · 复查拆绷带（点按拆带复查，未清净则此刻复发！）
  // Stage 2: 术后第 4 周 · 拆木块彻底痊愈（拆除增高木块，揭晓结局档案卡）
  function RecoveryScene(app) {
    this.app = app;
    this.cowSpec = null;
    this.evalResult = null;
    this.stageIdx = 0; // 0 = Day 1, 1 = Day 3, 2 = Week 4
    this.stageActDone = false;
    this.pressedId = null;
    this.particles = [];
    this.floating = [];
  }

  RecoveryScene.prototype.enter = function (cowSpec, evalResult) {
    this.cowSpec = cowSpec;
    this.evalResult = evalResult;
    this.stageIdx = 0;
    this.stageActDone = false;
    this.pressedId = null;
    this.particles = [];
    this.floating = [];
    this._playStageCue();
  };

  RecoveryScene.prototype._playStageCue = function () {
    if (!this.evalResult) return;
    var ed = this.evalResult.ending;
    if (this.stageIdx === 0 && ed.id === 'block_flew') {
      this.app.audio.playSfx('fly');
      this.app.audio.playSfx('comedy');
    } else if (this.stageIdx === 0 && ed.id === 'dermis_maniac') {
      this.app.audio.playSfx('comedy');
    } else if (this.stageIdx === 1 && ed.id === 'abscess_relapse') {
      this.app.audio.playSfx('comedy');
      this._spawnBurst('#FCE08A', '复发鼓包!');
    } else if (this.stageIdx === 2) {
      this.app.audio.playSfx(ed.isPerfect ? 'success' : 'comedy');
      this.app.audio.playSfx('moo');
      this._spawnBurst(ed.isPerfect ? '#68D391' : '#FF9F68', ed.isPerfect ? '彻底痊愈 100%!' : ed.title);
    } else {
      this.app.audio.playSfx('moo');
    }
  };

  RecoveryScene.prototype._spawnBurst = function (color, label) {
    var cx = this.app.viewW * 0.5;
    var cy = this.app.viewH * 0.43;
    for (var i = 0; i < 18; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = 65 + Math.random() * 145;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 80,
        r: 4 + Math.random() * 4,
        color: i % 2 === 0 ? color : '#FFD154',
        life: 0.85 + Math.random() * 0.35,
        maxLife: 1.2
      });
    }
    if (label) {
      var stagger = this.floating.length * 22;
      this.floating.push({
        x: cx,
        y: cy - 26 - stagger,
        text: label,
        color: color,
        life: 1.0,
        maxLife: 1.0
      });
    }
  };

  RecoveryScene.prototype.update = function (dt) {
    for (var i = this.particles.length - 1; i >= 0; i--) {
      var p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 210 * dt;
    }
    for (var f = this.floating.length - 1; f >= 0; f--) {
      var ft = this.floating[f];
      ft.life -= dt;
      ft.y -= 30 * dt;
      if (ft.life <= 0) this.floating.splice(f, 1);
    }
  };

  RecoveryScene.prototype.render = function (ctx, w, h, insets, hitRegistry, time) {
    var U = NS.Utils;
    var CR = NS.CowRenderer;
    var app = this.app;
    var ed = this.evalResult.ending;
    var stCfg = ed.stages[this.stageIdx];

    var safeL = insets.left;
    var safeR = w - insets.right;
    var safeT = insets.top;
    var safeB = h - insets.bottom;
    var safeW = Math.max(240, safeR - safeL);
    var centerX = safeL + safeW * 0.5;

    var panelH = 204;
    var panelY = safeB - panelH - 6;
    var cowY = safeT + 108 + (panelY - (safeT + 108)) * 0.56;

    CR.drawPastureBackground(ctx, w, h, time, app.assets, {
      horizonY: h * 0.36,
      hayZone: stCfg.mode === 'resting',
      hayZoneY: cowY + 44
    });

    // Top bar
    U.drawButton(ctx, hitRegistry, 'back_pasture', safeL, safeT, 64, 36, '← 牧场', {
      bg: '#FFFDF6',
      bgDark: '#D8C29F',
      textColor: NS.COLORS.ink,
      fontSize: 12,
      pressed: this.pressedId === 'back_pasture'
    });

    var sndX = safeR - 36;
    hitRegistry.add('toggle_sound', sndX, safeT, 36, 36);
    var sndImg = app.assets.get(app.audio.muted ? 'icon_sound_off' : 'icon_sound_on');
    if (sndImg) ctx.drawImage(sndImg, sndX, safeT, 36, 36);

    // 3-Stage Recovery Timeline (Day 1 -> Day 3 -> Week 4)
    var tlW = Math.min(safeW, 368);
    var tlX = centerX - tlW * 0.5;
    var tlY = safeT + 44;
    U.drawCard(ctx, tlX, tlY, tlW, 54, 16, 'rgba(255, 253, 246, 0.95)', '#E6CFAF');

    var stepNames = ['第1天 静养', '第3天 拆带', '第4周 拆块'];
    var segW = (tlW - 24) / 3;
    for (var s = 0; s < 3; s++) {
      var sx = tlX + 12 + s * segW + segW * 0.5;
      var sy = tlY + 20;
      var reached = s <= this.stageIdx;
      var col = ed.isPerfect ? NS.COLORS.mint : ed.color;
      if (s < 2) {
        ctx.strokeStyle = s < this.stageIdx ? col : '#E3D5C2';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx + 12, sy);
        ctx.lineTo(sx + segW - 12, sy);
        ctx.stroke();
      }
      ctx.fillStyle = reached ? col : '#E3D5C2';
      ctx.beginPath();
      ctx.arc(sx, sy, s === this.stageIdx ? 10 : 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 10px ' + NS.FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s < this.stageIdx ? '✓' : String(s + 1), sx, sy + 0.5);

      ctx.fillStyle = reached ? NS.COLORS.ink : '#A29282';
      ctx.font = '600 11px ' + NS.FONT_FAMILY;
      ctx.fillText(stepNames[s], sx, tlY + 41);
    }

    // Dynamic Cow Performance
    var cowScale = U.clamp(safeW / 270, 0.94, 1.24);
    var mode = stCfg.mode;
    var runX = 0;
    var facing = 1;
    if (mode === 'healthy') {
      runX = Math.sin(time * 2.4) * (safeW * 0.22);
      facing = Math.cos(time * 2.4) >= 0 ? 1 : -1;
    } else if (mode === 'recovering' || mode === 'stilt' || mode === 'block_fly') {
      runX = Math.sin(time * 1.4) * (safeW * 0.14);
      facing = Math.cos(time * 1.4) >= 0 ? 1 : -1;
    }

    CR.drawCow(ctx, this.cowSpec, centerX + runX, cowY, cowScale, time, {
      mode: mode,
      facing: facing,
      hasBoot: this.stageIdx === 0 && ed.id !== 'stilt_cow' && ed.id !== 'slacked_off' && ed.id !== 'block_flew',
      assets: app.assets
    });

    CR.drawSpeechBubble(ctx, centerX + runX, cowY - 76 * cowScale, stCfg.bubble, {
      fontSize: 13,
      bg: '#FFFDF7',
      border: ed.borderColor,
      color: ed.isPerfect ? NS.COLORS.okText : ed.color,
      bob: Math.sin(time * 3.6) * 4
    });

    for (var i = 0; i < this.particles.length; i++) {
      var p = this.particles[i];
      ctx.save();
      ctx.globalAlpha = U.clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (var f = 0; f < this.floating.length; f++) {
      var ft = this.floating[f];
      ctx.save();
      ctx.globalAlpha = U.clamp(ft.life / ft.maxLife, 0, 1);
      ctx.font = '600 14px ' + NS.FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Bottom Interactive Recovery Card
    var cardW = Math.min(safeW, 384);
    var cardX = centerX - cardW * 0.5;
    U.drawCard(ctx, cardX, panelY, cardW, panelH, 24, NS.COLORS.cream, NS.COLORS.cardBorder);

    var pad = 16;
    var ix = cardX + pad;
    var iw = cardW - pad * 2;

    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = '600 16px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.ink;
    ctx.fillText(stCfg.label, ix, panelY + 25);

    if (this.stageIdx === 2) {
      U.drawTagPill(ctx, cardX + cardW - pad - 120, panelY + 13, ed.title, ed.bgColor, ed.color, 11);
    }

    ctx.font = '600 12px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.inkSoft;
    U.drawWrappedText(ctx, stCfg.note, ix, panelY + 50, iw, 18, 'left');

    if (this.stageIdx >= 1) {
      U.fillRoundRect(ctx, ix, panelY + 86, iw, 40, 12, ed.bgColor);
      ctx.font = '600 11px ' + NS.FONT_FAMILY;
      ctx.fillStyle = ed.color;
      U.drawWrappedText(ctx, this.evalResult.diagnosis, ix + 10, panelY + 100, iw - 20, 15, 'left');
    }
    ctx.restore();

    // Interactive stage action button(s)
    var btnY = panelY + panelH - 60;
    var btnH = 48;

    if (this.stageIdx === 0 && !this.stageActDone) {
      var halfW = (iw - 10) * 0.5;
      U.drawButton(ctx, hitRegistry, 'feed_care', ix, btnY, halfW, btnH, '喂草喝水安抚', {
        bg: NS.COLORS.gold,
        bgDark: NS.COLORS.goldDark,
        fontSize: 14,
        pressed: this.pressedId === 'feed_care'
      });
      U.drawButton(ctx, hitRegistry, 'next_stage', ix + halfW + 10, btnY, halfW, btnH, '推进至第3天复查 →', {
        bg: ed.isPerfect ? NS.COLORS.mint : NS.COLORS.primary,
        bgDark: ed.isPerfect ? NS.COLORS.mintDark : NS.COLORS.primaryDark,
        fontSize: 13,
        pressed: this.pressedId === 'next_stage',
        pulse: Math.sin(time * 4.5)
      });
    } else if (this.stageIdx === 1) {
      U.drawButton(ctx, hitRegistry, 'next_stage', ix, btnY, iw, btnH,
        ed.id === 'abscess_relapse' ? '查看第 4 周返工诊断 →' : '拆掉绷带 · 推进至第 4 周拆木块 →', {
          bg: ed.isPerfect ? NS.COLORS.mint : NS.COLORS.primary,
          bgDark: ed.isPerfect ? NS.COLORS.mintDark : NS.COLORS.primaryDark,
          fontSize: 15,
          pressed: this.pressedId === 'next_stage',
          pulse: Math.sin(time * 4.5)
        });
    } else if (this.stageIdx === 0 && this.stageActDone) {
      U.drawButton(ctx, hitRegistry, 'next_stage', ix, btnY, iw, btnH, '推进至第 3 天 · 复查拆绷带 →', {
        bg: ed.isPerfect ? NS.COLORS.mint : NS.COLORS.primary,
        bgDark: ed.isPerfect ? NS.COLORS.mintDark : NS.COLORS.primaryDark,
        fontSize: 15,
        pressed: this.pressedId === 'next_stage',
        pulse: Math.sin(time * 4.5)
      });
    } else {
      U.drawButton(ctx, hitRegistry, 'open_card', ix, btnY, iw, btnH, '揭晓结局档案卡 · 收录图鉴', {
        bg: ed.isPerfect ? NS.COLORS.mint : NS.COLORS.primary,
        bgDark: ed.isPerfect ? NS.COLORS.mintDark : NS.COLORS.primaryDark,
        fontSize: 16,
        pressed: this.pressedId === 'open_card',
        pulse: Math.sin(time * 5)
      });
    }
  };

  RecoveryScene.prototype.onPointerDown = function (x, y, hit) {
    this.pressedId = hit ? hit.id : null;
  };

  RecoveryScene.prototype.onPointerMove = function () {};

  RecoveryScene.prototype.onPointerUp = function (x, y, hit) {
    this.pressedId = null;
    if (!hit) return;
    if (hit.id === 'back_pasture') {
      this.app.audio.playSfx('tap');
      this.app.goToScene('pasture');
    } else if (hit.id === 'toggle_sound') {
      this.app.audio.toggleMute();
      this.app.audio.playSfx('tap');
    } else if (hit.id === 'feed_care') {
      this.stageActDone = true;
      this.app.audio.playSfx('tap');
      this.app.audio.playSfx('moo');
      this._spawnBurst('#F6B93B', '新鲜牧草与清水 +10');
    } else if (hit.id === 'next_stage') {
      this.app.audio.playSfx('tap');
      this.stageIdx = Math.min(2, this.stageIdx + 1);
      this.stageActDone = false;
      this._playStageCue();
    } else if (hit.id === 'open_card') {
      this.app.audio.playSfx('tap');
      this.app.openArchiveCard(this.cowSpec.id, this.evalResult);
    }
  };

  RecoveryScene.prototype.onPointerCancel = function () {
    this.pressedId = null;
  };

  NS.RecoveryScene = RecoveryScene;
})(typeof globalThis !== 'undefined' ? globalThis : window);
