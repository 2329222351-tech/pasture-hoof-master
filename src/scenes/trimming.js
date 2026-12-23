(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  // Stage 2: Free-Order 8-Tool Dutch 5-Step Hoof Trimming Workbench
  // - ALL 8 tools unlocked from second 0 in a sleek 2x4 thumb-friendly dock
  // - Live mm thickness probe (6-8mm target!) + non-overlapping dermis warning pill
  // - Always-available "完成 · 放回牧场" button submits to 6-Ending Evaluator
  function TrimmingScene(app) {
    this.app = app;
    this.cowSpec = null;
    this.caseData = null;
    this.activeToolIndex = 0; // Start on Hoof Tester (检蹄钳), all 8 tools freely switchable!
    this.elapsedSec = 0;
    this.isWorking = false;
    this.pointer = { x: 0, y: 0 };
    this.pressedId = null;
  }

  TrimmingScene.prototype.enter = function (cowSpec, caseData) {
    this.cowSpec = cowSpec;
    this.caseData = caseData;
    this.activeToolIndex = 0;
    this.elapsedSec = 0;
    this.isWorking = false;
    this.pressedId = null;
    var insets = this.app.getInsets(false);
    this.app.thicknessField.setupSession(
      cowSpec, caseData, this.app.fluidSystem,
      this.app.viewW, this.app.viewH, this.app.dpr, insets
    );
  };

  TrimmingScene.prototype.onResize = function () {
    if (!this.cowSpec) return;
    var insets = this.app.getInsets(false);
    this.app.thicknessField.handleResize(this.app.viewW, this.app.viewH, this.app.dpr, insets);
  };

  TrimmingScene.prototype.update = function (dt) {
    this.elapsedSec += dt;
    this.app.thicknessField.update(dt);
  };

  TrimmingScene.prototype.render = function (ctx, w, h, insets, hitRegistry, time) {
    var U = NS.Utils;
    var app = this.app;
    var field = app.thicknessField;
    var tool = NS.TOOLS[this.activeToolIndex];

    // Warm grooming workshop backdrop (pre-rendered offscreen linear box)
    var bgCanvas = app.gradCache.getLinearBox('trim_bg', 64, 256, '#FBF3E4', '#EEDBBE');
    ctx.drawImage(bgCanvas, 0, 0, w, h);

    ctx.fillStyle = '#E2C7A2';
    ctx.fillRect(0, h * 0.66, w, h * 0.34);
    ctx.fillStyle = '#D4B387';
    ctx.fillRect(0, h * 0.66, w, 4);

    var halo = app.gradCache.getRadialGlow('trim_halo', 220, 'rgba(255, 253, 245, 0.78)', 'rgba(255, 253, 245, 0)');
    var hs = Math.min(w, h) * 0.78;
    ctx.drawImage(halo, field.hoof.cx - hs * 0.5, field.hoof.cy - hs * 0.5, hs, hs);

    // Render Dual-Claw 64x80 Thickness Field + Wet Pus Gravity Flow + Stones + Blocks + Bandages
    field.render(ctx, time, app.gradCache);

    if (this.isWorking) {
      this._drawToolCursor(ctx, tool, this.pointer.x, this.pointer.y, time);
    }

    // --- Safe-Area HUD ---
    var safeL = insets.left;
    var safeR = w - insets.right;
    var safeT = insets.top;
    var safeB = h - insets.bottom;
    var safeW = Math.max(240, safeR - safeL);
    var centerX = safeL + safeW * 0.5;

    // Top bar: Back | Cow + Timer | Always-ready "完成 · 放回牧场" | Sound
    U.drawButton(ctx, hitRegistry, 'back_pasture', safeL, safeT, 58, 36, '← 牧场', {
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

    var submitW = 116;
    var submitX = sndX - submitW - 6;
    U.drawButton(ctx, hitRegistry, 'submit_hoof', submitX, safeT, submitW, 36, '完成 · 放回牧场', {
      bg: NS.COLORS.mint,
      bgDark: NS.COLORS.mintDark,
      fontSize: 12,
      pressed: this.pressedId === 'submit_hoof'
    });

    var midL = safeL + 64;
    var midW = Math.max(68, submitX - midL - 6);
    U.drawCard(ctx, midL, safeT, midW, 36, 18, '#FFFDF6', '#DFC39B');
    ctx.save();
    ctx.font = '600 12px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.cowSpec.name + ' · ' + Math.floor(this.elapsedSec) + 's', midL + midW * 0.5, safeT + 18.5);
    ctx.restore();

    // Live Thickness mm Probe + Active Tool Description Card
    var infoY = safeT + 44;
    var infoH = 52;
    var infoW = Math.min(safeW, 388);
    var infoX = centerX - infoW * 0.5;
    var probe = field.lastProbe;
    var isDanger = probe && probe.danger;

    U.drawCard(ctx, infoX, infoY, infoW, infoH, 16,
      isDanger ? '#FFF0F2' : 'rgba(255, 253, 246, 0.96)',
      isDanger ? '#EA6878' : '#E6CFAF');

    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = '600 12px ' + NS.FONT_FAMILY;
    ctx.fillStyle = probe ? probe.color : tool.color;
    var topLine = probe
      ? (probe.clawName + ' ' + probe.mmStr + ' · ' + probe.label)
      : (tool.name + '（全 8 工具自由切换）');
    ctx.fillText(topLine, infoX + 12, infoY + 17);

    if (field.dermisDamageCount > 0) {
      var warnStr = '真皮预警 ' + Math.min(99, field.dermisDamageCount);
      ctx.font = '600 10px ' + NS.FONT_FAMILY;
      var wbw = ctx.measureText(warnStr).width + 14;
      U.fillRoundRect(ctx, infoX + infoW - 10 - wbw, infoY + 7, wbw, 20, 10, '#FFE4E8');
      ctx.textAlign = 'center';
      ctx.fillStyle = '#D93B4E';
      ctx.fillText(warnStr, infoX + infoW - 10 - wbw * 0.5, infoY + 17.5);
    }

    ctx.textAlign = 'left';
    ctx.font = '600 10px ' + NS.FONT_FAMILY;
    ctx.fillStyle = NS.COLORS.inkSoft;
    ctx.fillText(tool.desc, infoX + 12, infoY + 37);
    ctx.restore();

    // --- Bottom 8-Tool Free Workbench Dock (2 rows x 4 cols, clean & thumb-friendly!) ---
    var dockW = Math.min(safeW, 396);
    var dockX = centerX - dockW * 0.5;
    var dockH = 136;
    var dockY = safeB - dockH - 4;
    U.drawCard(ctx, dockX, dockY, dockW, dockH, 20, 'rgba(255, 253, 246, 0.97)', '#E6CFAF');

    var padX = 7;
    var padY = 7;
    var gapX = 6;
    var gapY = 6;
    var cols = 4;
    var slotW = (dockW - padX * 2 - gapX * (cols - 1)) / cols;
    var slotH = (dockH - padY * 2 - gapY) / 2;

    for (var i = 0; i < NS.TOOLS.length; i++) {
      var tCfg = NS.TOOLS[i];
      var col = i % cols;
      var row = Math.floor(i / cols);
      var sx = dockX + padX + col * (slotW + gapX);
      var sy = dockY + padY + row * (slotH + gapY);
      var active = i === this.activeToolIndex;

      hitRegistry.add('pick_tool', sx, sy, slotW, slotH, { index: i });

      U.fillRoundRect(ctx, sx, sy, slotW, slotH, 12, active ? '#FFF3DE' : '#F6EFE4');
      U.strokeRoundRect(ctx, sx, sy, slotW, slotH, 12, active ? tCfg.color : '#E2D4C0', active ? 2.4 : 1.3);

      var iconImg = app.assets.get(tCfg.icon);
      var iconSz = Math.min(34, slotH - 22);
      if (iconImg) {
        ctx.drawImage(iconImg, sx + (slotW - iconSz) * 0.5, sy + 4, iconSz, iconSz);
      }

      ctx.save();
      ctx.font = '600 10px ' + NS.FONT_FAMILY;
      ctx.fillStyle = active ? tCfg.color : NS.COLORS.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tCfg.shortName, sx + slotW * 0.5, sy + slotH - 10);
      ctx.restore();
    }
  };

  TrimmingScene.prototype._drawToolCursor = function (ctx, tool, px, py, time) {
    ctx.save();
    if (tool.id === 'grinder') {
      ctx.strokeStyle = 'rgba(70, 164, 236, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, 22 + Math.sin(time * 36) * 2.2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tool.id === 'knife') {
      ctx.strokeStyle = 'rgba(232, 115, 88, 0.9)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(px, py, 14, -0.7, 1.4);
      ctx.stroke();
    } else if (tool.id === 'spray') {
      ctx.fillStyle = 'rgba(130, 240, 206, 0.34)';
      ctx.beginPath();
      ctx.arc(px, py, 26, 0, Math.PI * 2);
      ctx.fill();
    } else if (tool.id === 'heatgun') {
      ctx.fillStyle = 'rgba(255, 178, 86, 0.28)';
      ctx.beginPath();
      ctx.arc(px, py, 28 + Math.sin(time * 24) * 3, 0, Math.PI * 2);
      ctx.fill();
    }

    var iconImg = this.app.assets.get(tool.icon);
    if (iconImg) {
      ctx.drawImage(iconImg, px + 8, py - 52, 46, 46);
    }
    ctx.restore();
  };

  TrimmingScene.prototype.onPointerDown = function (x, y, hit) {
    this.pointer = { x: x, y: y };
    this.pressedId = hit ? hit.id : null;

    if (hit && (hit.id === 'back_pasture' || hit.id === 'toggle_sound' || hit.id === 'submit_hoof' || hit.id === 'pick_tool')) {
      return;
    }

    var tool = NS.TOOLS[this.activeToolIndex];
    this.isWorking = true;
    this.app.thicknessField.beginTool(tool.id, x, y, this.app.audio);
  };

  TrimmingScene.prototype.onPointerMove = function (x, y) {
    this.pointer = { x: x, y: y };
    if (this.isWorking) {
      var tool = NS.TOOLS[this.activeToolIndex];
      this.app.thicknessField.moveTool(tool.id, x, y, this.app.audio);
    }
  };

  TrimmingScene.prototype.onPointerUp = function (x, y, hit) {
    this.isWorking = false;
    this.app.thicknessField.endTool();
    var wasPressed = this.pressedId;
    this.pressedId = null;

    if (!hit) return;
    if (hit.id === 'back_pasture' && wasPressed === 'back_pasture') {
      this.app.audio.playSfx('tap');
      this.app.goToScene('pasture');
    } else if (hit.id === 'toggle_sound') {
      this.app.audio.toggleMute();
      this.app.audio.playSfx('tap');
    } else if (hit.id === 'pick_tool' && hit.data) {
      this.app.audio.playSfx('tap');
      this.activeToolIndex = hit.data.index;
    } else if (hit.id === 'submit_hoof' && wasPressed === 'submit_hoof') {
      this.app.audio.playSfx('tap');
      this.app.submitTrimmingResult(this.elapsedSec);
    }
  };

  TrimmingScene.prototype.onPointerCancel = function () {
    this.isWorking = false;
    this.pressedId = null;
    this.app.thicknessField.endTool();
  };

  NS.TrimmingScene = TrimmingScene;
})(typeof globalThis !== 'undefined' ? globalThis : window);
