(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  // Dual-Claw Independent 64x80 Grid Thickness Field (Dutch 5-Step Method)
  // - Separate 64x80 Float32Array thickness grids for Left Claw and Right Claw
  // - Value 0..100 mapped to real veterinary mm: L2 (16..30) = 6.0..8.0 mm safe sole!
  // - Deliberately SLOWER, tactile layer-by-layer thinning speed ("修的速度慢一点")
  // - Equal-size reusable transparent offscreen canvases (<= 2048px) with dirty-rect local updates
  // - Strictly ZERO ctx.clip(), ZERO ctx.isPointInPath(), ZERO ctx.createConicGradient(), ZERO ctx.filter!
  var CLAW_COLS = 64;
  var CLAW_ROWS = 80;
  var CLAW_LEN = CLAW_COLS * CLAW_ROWS;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerpColor(r1, g1, b1, r2, g2, b2, t) {
    var k = clamp(t, 0, 1);
    var r = Math.round(r1 + (r2 - r1) * k);
    var g = Math.round(g1 + (g2 - g1) * k);
    var b = Math.round(b1 + (b2 - b1) * k);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  // Maps logical thickness (0..100) to veterinary mm readout:
  // 0..16 -> 0.0..6.0mm (Danger <6mm), 16..30 -> 6.0..8.0mm (Ideal Dutch 5-step!), 30..100 -> 8.0..24.0mm
  function thicknessToMm(th) {
    if (th <= 16) return (th / 16) * 6.0;
    if (th <= 30) return 6.0 + ((th - 16) / 14) * 2.0;
    return 8.0 + ((th - 30) / 70) * 16.0;
  }

  function createClawGrid() {
    return {
      mask: new Uint8Array(CLAW_LEN),
      thickness: new Float32Array(CLAW_LEN),
      initThickness: new Float32Array(CLAW_LEN),
      noise: new Float32Array(CLAW_LEN),
      lesionRole: new Uint8Array(CLAW_LEN), // 0=none, 1=core, 2=hollowRim
      lesionIdx: new Int8Array(CLAW_LEN),
      disinfected: new Float32Array(CLAW_LEN),
      powdered: new Float32Array(CLAW_LEN),
      damaged: new Uint8Array(CLAW_LEN)
    };
  }

  function ThicknessField() {
    this.viewW = 390;
    this.viewH = 844;
    this.dpr = 1;
    this.bufW = 390;
    this.bufH = 844;

    this.hoofMaskCanvas = null;
    this.hoofFieldCanvas = null;

    this.cowSpec = null;
    this.caseData = null;
    this.fluidSystem = null;

    this.hoof = { cx: 195, cy: 360, rx: 112, ry: 136, scale: 1 };
    this.clawRects = {
      left: { x0: 80, y0: 220, w: 108, h: 240, cellW: 1.7, cellH: 3.0, cx: 134, cy: 340, rx: 52, ry: 118 },
      right: { x0: 202, y0: 220, w: 108, h: 240, cellW: 1.7, cellH: 3.0, cx: 256, cy: 340, rx: 52, ry: 118 }
    };

    this.grids = {
      left: createClawGrid(),
      right: createClawGrid()
    };

    this.lesions = [];
    this.stones = [];
    this.tips = { left: 1, right: 1 };

    // Moisture & drying state per claw (Heat gun raises dryness -> 1.0 before gluing block!)
    this.clawDryness = { left: 0.25, right: 0.25 };
    this.blocks = { left: false, right: false };
    this.blockBondedDry = { left: false, right: false };
    this.bandageProgress = { left: 0, right: 0 };

    // Telemetry & feedback
    this.dermisDamageCount = 0;
    this.ulcerDugCount = 0;
    this.legShakeTimer = 0;
    this.lastProbe = null;
    this.painRipples = [];
    this.particles = [];
    this.floatingTexts = [];
    this.lastPt = null;
    this._toolAccDist = 0;
  }

  ThicknessField.prototype._ensureCanvases = function (viewW, viewH, dpr) {
    var safeScale = dpr;
    if (viewW * safeScale > 2048) safeScale = 2048 / viewW;
    if (viewH * safeScale > 2048) safeScale = Math.min(safeScale, 2048 / viewH);
    var bw = Math.max(1, Math.round(viewW * safeScale));
    var bh = Math.max(1, Math.round(viewH * safeScale));

    var changed = !this.hoofFieldCanvas || this.bufW !== bw || this.bufH !== bh;
    this.viewW = viewW;
    this.viewH = viewH;
    this.dpr = safeScale;
    this.bufW = bw;
    this.bufH = bh;

    if (changed) {
      if (!this.hoofFieldCanvas) {
        this.hoofMaskCanvas = NS.Utils.createOffscreen(bw, bh);
        this.hoofFieldCanvas = NS.Utils.createOffscreen(bw, bh);
      } else {
        this.hoofMaskCanvas.width = bw;
        this.hoofMaskCanvas.height = bh;
        this.hoofFieldCanvas.width = bw;
        this.hoofFieldCanvas.height = bh;
      }
    }
  };

  ThicknessField.prototype.computeBounds = function (viewW, viewH, insets) {
    // Bottom dock is 2 rows x 4 cols (~136px), top HUD ~102px
    var topY = insets.top + 102;
    var bottomY = viewH - insets.bottom - 150;
    var availH = Math.max(210, bottomY - topY);
    var availW = Math.max(220, viewW - insets.left - insets.right - 16);
    var scale = Math.min(availW / 264, availH / 300, 1.22);
    var cx = viewW * 0.5;
    var cy = topY + availH * 0.53;
    var rx = 112 * scale;
    var ry = 132 * scale;
    this.hoof = { cx: cx, cy: cy, rx: rx, ry: ry, scale: scale };

    var cRx = 52 * scale;
    var cRy = 116 * scale;
    var makeRect = function (sideSign) {
      var ccx = cx + sideSign * 55 * scale;
      var ccy = cy + 4 * scale;
      var x0 = ccx - cRx;
      var y0 = ccy - cRy;
      var w = cRx * 2;
      var h = cRy * 2;
      return {
        cx: ccx, cy: ccy, rx: cRx, ry: cRy,
        x0: x0, y0: y0, w: w, h: h,
        cellW: w / CLAW_COLS,
        cellH: h / CLAW_ROWS
      };
    };
    this.clawRects.left = makeRect(-1);
    this.clawRects.right = makeRect(1);
  };

  ThicknessField.prototype._traceClaw = function (ctx, sideKey) {
    var r = this.clawRects[sideKey];
    var tilt = sideKey === 'left' ? -0.05 : 0.05;
    ctx.beginPath();
    ctx.ellipse(r.cx, r.cy, r.rx, r.ry, tilt, 0, Math.PI * 2);
  };

  ThicknessField.prototype._buildMaskCanvas = function () {
    var mctx = this.hoofMaskCanvas.getContext('2d');
    mctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    mctx.clearRect(0, 0, this.viewW, this.viewH);
    mctx.fillStyle = '#FFFFFF';
    this._traceClaw(mctx, 'left');
    mctx.fill();
    this._traceClaw(mctx, 'right');
    mctx.fill();
  };

  ThicknessField.prototype.handleResize = function (viewW, viewH, dpr, insets) {
    this._ensureCanvases(viewW, viewH, dpr);
    this.computeBounds(viewW, viewH, insets);
    this._buildMaskCanvas();
    if (this.fluidSystem) {
      this.fluidSystem.resize(viewW, viewH, this.dpr, this.hoofMaskCanvas);
    }
    if (this.cowSpec) {
      this._repositionStones();
      this.paintDirtyRect('left', 0, 0, CLAW_COLS - 1, CLAW_ROWS - 1);
      this.paintDirtyRect('right', 0, 0, CLAW_COLS - 1, CLAW_ROWS - 1);
    }
  };

  ThicknessField.prototype._repositionStones = function () {
    var s = this.hoof.scale;
    for (var i = 0; i < this.stones.length; i++) {
      var st = this.stones[i];
      if (!st.removed && !st.popping) {
        var r = this.clawRects[st.side];
        st.x = r.cx + st.u * r.rx;
        st.y = r.cy + st.v * r.ry;
        st.r = (st.isThorn ? 10 : 12) * s;
      }
    }
  };

  ThicknessField.prototype.setupSession = function (cowSpec, caseData, fluidSystem, viewW, viewH, dpr, insets) {
    this.cowSpec = cowSpec;
    this.caseData = caseData;
    this.fluidSystem = fluidSystem;
    this._ensureCanvases(viewW, viewH, dpr);
    this.computeBounds(viewW, viewH, insets);
    this._buildMaskCanvas();

    if (this.fluidSystem) {
      this.fluidSystem.reset(viewW, viewH, this.dpr, this.hoofMaskCanvas);
    }

    this.dermisDamageCount = 0;
    this.ulcerDugCount = 0;
    this.legShakeTimer = 0;
    this.lastProbe = null;
    this.painRipples = [];
    this.particles = [];
    this.floatingTexts = [];
    this.lastPt = null;
    this._toolAccDist = 0;

    this.clawDryness = { left: 0.25, right: 0.25 };
    this.blocks = { left: false, right: false };
    this.blockBondedDry = { left: false, right: false };
    this.bandageProgress = { left: 0, right: 0 };
    this.tips = { left: caseData.tipOvergrown ? 1 : 0, right: caseData.tipOvergrown ? 1 : 0 };

    // Runtime lesion instances with dual-depth fluid surge state!
    this.lesions = [];
    for (var li = 0; li < caseData.lesions.length; li++) {
      var ld = caseData.lesions[li];
      this.lesions.push({
        side: ld.side,
        typeId: ld.typeId,
        name: ld.name,
        hasPus: ld.hasPus,
        canOverDig: ld.canOverDig,
        thresholds: ld.thresholds.slice(),
        triggered: ld.thresholds.map(function () { return false; }),
        u: ld.u,
        v: ld.v,
        coreRu: ld.coreRu,
        coreRv: ld.coreRv,
        rimRu: ld.rimRu,
        rimRv: ld.rimRv,
        exposed: false,
        drainedCount: 0
      });
    }

    // Initialize separate 64x80 grids for left & right claws
    var sides = ['left', 'right'];
    var mudBias = caseData.mudBias || 1.0;

    for (var si = 0; si < sides.length; si++) {
      var sideKey = sides[si];
      var g = this.grids[sideKey];
      g.lesionIdx.fill(-1);
      g.lesionRole.fill(0);
      g.disinfected.fill(0);
      g.powdered.fill(0);
      g.damaged.fill(0);

      for (var gy = 0; gy < CLAW_ROWS; gy++) {
        var v = ((gy + 0.5) / CLAW_ROWS) * 2 - 1; // -1 toe .. +1 heel
        for (var gx = 0; gx < CLAW_COLS; gx++) {
          var u = ((gx + 0.5) / CLAW_COLS) * 2 - 1;
          var idx = gy * CLAW_COLS + gx;

          // Analytic ellipse inside claw bounds (NO isPointInPath)
          if (u * u + v * v > 0.99) {
            g.mask[idx] = 0;
            g.thickness[idx] = 0;
            continue;
          }
          g.mask[idx] = 1;

          // Textured deterministic mud/keratin height map (78..100)
          var wave = Math.sin(gx * 0.28 + gy * 0.19 + si * 2.1) * 6 + Math.cos(gx * 0.17 - gy * 0.34) * 5;
          var mudZone = Math.sin(gx * 0.12 + gy * 0.14 + si) > -0.15 ? 7 : -3;
          var th = clamp((84 + wave + mudZone) * mudBias, 74, 100);
          g.thickness[idx] = th;
          g.initThickness[idx] = th;
          g.noise[idx] = ((gx * 41 + gy * 19 + si * 7) % 17) / 17;

          // Tag anatomical lesion core & hollow rim
          for (var j = 0; j < this.lesions.length; j++) {
            var les = this.lesions[j];
            if (les.side !== sideKey) continue;
            var duC = (u - les.u) / les.coreRu;
            var dvC = (v - les.v) / les.coreRv;
            if (duC * duC + dvC * dvC <= 1.0) {
              g.lesionRole[idx] = 1;
              g.lesionIdx[idx] = j;
              break;
            }
            var duR = (u - les.u) / les.rimRu;
            var dvR = (v - les.v) / les.rimRv;
            if (duR * duR + dvR * dvR <= 1.0) {
              g.lesionRole[idx] = 2;
              g.lesionIdx[idx] = j;
              break;
            }
          }
        }
      }
    }

    // Seed embedded stones/thorns
    this.stones = [];
    for (var k = 0; k < caseData.stones.length; k++) {
      var st = caseData.stones[k];
      this.stones.push({
        side: st.side,
        u: st.u,
        v: st.v,
        isThorn: !!st.isThorn,
        overLesion: !!st.overLesion,
        x: 0,
        y: 0,
        r: 12,
        removed: false,
        popping: false,
        vx: 0,
        vy: 0,
        rot: k * 0.9,
        vrot: 0,
        alpha: 1
      });
    }
    this._repositionStones();

    // Initial full paint for both claws
    this.paintDirtyRect('left', 0, 0, CLAW_COLS - 1, CLAW_ROWS - 1);
    this.paintDirtyRect('right', 0, 0, CLAW_COLS - 1, CLAW_ROWS - 1);
  };

  ThicknessField.prototype._cellColor = function (g, idx, sideKey) {
    var th = g.thickness[idx];
    var n = (g.noise[idx] - 0.5) * 14;
    var role = g.lesionRole[idx];
    var lIdx = g.lesionIdx[idx];
    var les = lIdx >= 0 ? this.lesions[lIdx] : null;
    var dryBoost = this.clawDryness[sideKey] >= 0.65 ? 8 : 0;

    // L1 Danger Over-thin Dermis (< 16, < 6mm)
    if (th < 16) {
      return lerpColor(255, 112, 120, 255, 174, 178, th / 16);
    }

    // L5 Mud Crust (85 - 100)
    if (th >= 85) {
      var km = (th - 85) / 15;
      return lerpColor(138 + n, 102 + n * 0.8, 66 + n * 0.5, 92 + n, 64 + n * 0.7, 42 + n * 0.4, km);
    }

    // L4 Overgrown Keratin (55 - 85): dark amber -> pale ivory
    if (th >= 55) {
      var kk = (th - 55) / 30;
      var r = 244 + (208 - 244) * kk + n * 0.55;
      var gC = 228 + (164 - 228) * kk + n * 0.45;
      var b = 178 + (78 - 178) * kk + n * 0.35;
      // Subtle anatomical shadow/black-line/bruise emerges as L4 nears 55!
      if (les && role === 1 && th <= 68) {
        var rev = clamp((68 - th) / 13, 0, 1);
        if (les.typeId === 'sole_ulcer') {
          // Amber-rose ulcer bruise tint
          r = r * (1 - rev * 0.25) + 216 * (rev * 0.25);
          gC = gC * (1 - rev * 0.42) + 132 * (rev * 0.42);
          b = b * (1 - rev * 0.42) + 108 * (rev * 0.42);
        } else {
          // White-line dark fissure / puncture tract / double-sole dark shadow
          r = r * (1 - rev * 0.48) + 86 * (rev * 0.48);
          gC = gC * (1 - rev * 0.50) + 74 * (rev * 0.50);
          b = b * (1 - rev * 0.48) + 60 * (rev * 0.48);
        }
      }
      return 'rgb(' + Math.round(clamp(r, 0, 255)) + ',' + Math.round(clamp(gC, 0, 255)) + ',' + Math.round(clamp(b, 0, 255)) + ')';
    }

    // L3 Lesion Core & Overhanging Hollow Dead-Skin Rim
    if (les) {
      if (role === 1) {
        if (les.typeId === 'sole_ulcer') {
          // Sensitive rosy-coral ulcer surface (non-graphic soft cartoon blush!)
          if (g.disinfected[idx] > 0.5) {
            return lerpColor(252, 206, 208, 212, 246, 232, g.disinfected[idx] * 0.42);
          }
          return lerpColor(246, 174, 174, 242, 204, 168, clamp((th - 22) / 33, 0, 1));
        }
        // Pus-bearing lesion cavity: amber-cream before full drainage, clean rosy-mint after disinfection
        if (les.drainedCount === 0 && th > 34) {
          return lerpColor(242, 210, 114, 224, 176, 76, clamp((th - 34) / 21, 0, 1));
        }
        if (g.disinfected[idx] > 0.5) {
          return lerpColor(255, 224, 228, 214, 248, 234, g.disinfected[idx] * 0.45);
        }
        return lerpColor(248, 224, 206, 236, 206, 166, clamp((th - 22) / 30, 0, 1));
      }
      if (role === 2 && (les.exposed || les.drainedCount > 0) && th > 30) {
        // Distinct pale whitish overhanging "空壳死皮" rim that needs careful trimming!
        return lerpColor(250, 248, 238, 234, 228, 206, clamp((th - 30) / 28, 0, 1));
      }
    }

    // L3 Normal transitional thin keratin (30 - 55)
    if (th >= 30) {
      var kt = (th - 30) / 25;
      return lerpColor(255, 232, 234, 246, 230, 184, kt);
    }

    // L2 Healthy Safe Sole Layer (16 - 30, 6-8 mm!)
    var kh = (th - 16) / 14;
    var rr = 255;
    var gg = Math.round(218 + 20 * kh - dryBoost * 0.4);
    var bb = Math.round(224 + 16 * kh - dryBoost * 0.7);
    if (g.powdered[idx] > 0.35) {
      return lerpColor(rr, gg, bb, 214, 248, 236, g.powdered[idx] * 0.55);
    }
    return 'rgb(' + rr + ',' + gg + ',' + bb + ')';
  };

  // Dirty-rectangle local repaint onto reusable full-size hoofFieldCanvas
  ThicknessField.prototype.paintDirtyRect = function (sideKey, gx0, gy0, gx1, gy1) {
    var ctx = this.hoofFieldCanvas.getContext('2d');
    var r = this.clawRects[sideKey];
    var g = this.grids[sideKey];

    var x0 = clamp(Math.floor(gx0) - 1, 0, CLAW_COLS - 1);
    var y0 = clamp(Math.floor(gy0) - 1, 0, CLAW_ROWS - 1);
    var x1 = clamp(Math.ceil(gx1) + 1, 0, CLAW_COLS - 1);
    var y1 = clamp(Math.ceil(gy1) + 1, 0, CLAW_ROWS - 1);

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';

    var rx = r.x0 + x0 * r.cellW;
    var ry = r.y0 + y0 * r.cellH;
    var rw = (x1 - x0 + 1) * r.cellW;
    var rh = (y1 - y0 + 1) * r.cellH;
    ctx.clearRect(rx, ry, rw, rh);

    var cw = r.cellW + 0.55;
    var ch = r.cellH + 0.55;

    for (var gy = y0; gy <= y1; gy++) {
      var py = r.y0 + gy * r.cellH;
      for (var gx = x0; gx <= x1; gx++) {
        var idx = gy * CLAW_COLS + gx;
        if (!g.mask[idx]) continue;
        var px = r.x0 + gx * r.cellW;

        ctx.fillStyle = this._cellColor(g, idx, sideKey);
        ctx.fillRect(px, py, cw, ch);

        if (g.thickness[idx] > 88 && g.noise[idx] > 0.86) {
          ctx.fillStyle = '#8EA648';
          ctx.fillRect(px, py, cw * 0.7, ch * 0.5);
        }
        if (g.disinfected[idx] > 0.3) {
          ctx.fillStyle = 'rgba(136, 242, 206, ' + clamp(g.disinfected[idx] * 0.30, 0, 0.32) + ')';
          ctx.fillRect(px, py, cw, ch);
        }
        if (g.powdered[idx] > 0.3) {
          ctx.fillStyle = 'rgba(255, 255, 255, ' + clamp(g.powdered[idx] * 0.42, 0, 0.45) + ')';
          ctx.fillRect(px, py, cw * 0.55, ch * 0.55);
        }
      }
    }

    // Mask cleanly to hoof silhouette using equal-size transparent hoofMaskCanvas
    ctx.globalCompositeOperation = 'destination-in';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.hoofMaskCanvas, 0, 0);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  };

  ThicknessField.prototype._buildProbe = function (sideKey, g, idx) {
    var th = g.thickness[idx];
    var mmStr = thicknessToMm(th).toFixed(1) + 'mm';
    var clawName = sideKey === 'left' ? '左趾' : '右趾';
    var role = g.lesionRole[idx];
    var lIdx = g.lesionIdx[idx];
    var les = lIdx >= 0 ? this.lesions[lIdx] : null;

    if (th < 16) {
      return { clawName: clawName, mmStr: mmStr, label: 'L1 真皮红线预警!', color: '#E04355', danger: true };
    }
    if (les && role === 1 && th <= 54) {
      if (les.typeId === 'sole_ulcer') {
        return { clawName: clawName, mmStr: mmStr, label: '蹄底溃疡 · 勿深挖', color: '#D65E42', danger: false };
      }
      if (les.drainedCount < les.thresholds.length) {
        return { clawName: clawName, mmStr: mmStr, label: les.name + ' · 弯头刀开窗排脓', color: '#D97B1C', danger: false };
      }
      return { clawName: clawName, mmStr: mmStr, label: '已排脓 · 喷雾消毒上药', color: '#38A882', danger: false };
    }
    if (les && role === 2 && (les.exposed || les.drainedCount > 0) && th > 30) {
      return { clawName: clawName, mmStr: mmStr, label: '空壳死皮 · 弯头刀修平', color: '#B87828', danger: false };
    }
    if (th >= 85) {
      return { clawName: clawName, mmStr: mmStr, label: 'L5 泥垢硬壳', color: '#7D583B', danger: false };
    }
    if (th >= 55) {
      var sh = les && role === 1 && th <= 68;
      return {
        clawName: clawName,
        mmStr: mmStr,
        label: sh ? 'L4 透出底层病灶阴影!' : 'L4 老角质层',
        color: sh ? '#A65C26' : '#B58932',
        danger: false
      };
    }
    if (th >= 30) {
      return { clawName: clawName, mmStr: mmStr, label: 'L3 浅角质 · 轻柔打薄', color: '#C69948', danger: false };
    }
    var dryTag = this.clawDryness[sideKey] >= 0.65 ? ' · 已烘干' : '';
    return { clawName: clawName, mmStr: mmStr, label: 'L2 安全嫩白' + dryTag + ' ✓', color: '#2A915B', danger: false };
  };

  ThicknessField.prototype.beginTool = function (toolId, x, y, audio) {
    this.lastPt = { x: x, y: y };
    this._toolAccDist = 0;

    if (toolId === 'tester') {
      this._applyHoofTester(x, y, audio);
      return;
    }
    if (toolId === 'block') {
      this._applyBlockTap(x, y, audio);
      return;
    }
    this._applyToolSegment(toolId, x, y, x, y, audio);
  };

  ThicknessField.prototype.moveTool = function (toolId, x, y, audio) {
    if (toolId === 'tester' || toolId === 'block') return;
    var prev = this.lastPt || { x: x, y: y };
    this._applyToolSegment(toolId, prev.x, prev.y, x, y, audio);
    this.lastPt = { x: x, y: y };
  };

  ThicknessField.prototype.endTool = function () {
    this.lastPt = null;
  };

  // Tool 1: Hoof Tester (检蹄钳) - pinch-test pain zones to discover hidden lesions!
  ThicknessField.prototype._applyHoofTester = function (x, y, audio) {
    var sideKey = x < this.hoof.cx ? 'left' : 'right';
    var r = this.clawRects[sideKey];
    var u = (x - r.cx) / r.rx;
    var v = (y - r.cy) / r.ry;
    if (u * u + v * v > 1.15) return;

    if (audio) audio.playSfx('tester', 120);

    var hitPain = false;
    var nearPain = false;
    for (var i = 0; i < this.lesions.length; i++) {
      var les = this.lesions[i];
      if (les.side !== sideKey) continue;
      var d = Math.hypot((u - les.u) / (les.rimRu * 1.15), (v - les.v) / (les.rimRv * 1.15));
      if (d <= 1.0) hitPain = true;
      else if (d <= 1.75) nearPain = true;
    }

    if (hitPain) {
      this.legShakeTimer = 0.50;
      this.painRipples.push({ x: x, y: y, r: 8, maxR: 52 * this.hoof.scale, life: 0.75, maxLife: 0.75, color: '#F05A66' });
      this.floatingTexts.push({ x: x, y: y - 22, text: '痛点阳性! 病灶就在这里', color: '#E04355', life: 1.1, maxLife: 1.1 });
      if (audio) audio.playSfx('moo', 350);
    } else if (nearPain) {
      this.legShakeTimer = 0.22;
      this.painRipples.push({ x: x, y: y, r: 8, maxR: 36 * this.hoof.scale, life: 0.6, maxLife: 0.6, color: '#F0A442' });
      this.floatingTexts.push({ x: x, y: y - 18, text: '附近微痛 · 往周边再测测', color: '#D47B24', life: 0.9, maxLife: 0.9 });
    } else {
      this.painRipples.push({ x: x, y: y, r: 6, maxR: 26 * this.hoof.scale, life: 0.5, maxLife: 0.5, color: '#68CA92' });
      this.floatingTexts.push({ x: x, y: y - 16, text: (sideKey === 'left' ? '左趾' : '右趾') + '此处无明显痛感', color: '#2A915B', life: 0.85, maxLife: 0.85 });
    }
  };

  // Tool 7: Wooden Elevation Block + Glue (records whether claw was dried with Heat Gun!)
  ThicknessField.prototype._applyBlockTap = function (x, y, audio) {
    if (NS.Utils.dist(x, y, this.hoof.cx, this.hoof.cy) > this.hoof.ry + 40) return;
    var sideKey = x < this.hoof.cx ? 'left' : 'right';
    var r = this.clawRects[sideKey];
    this.blocks[sideKey] = !this.blocks[sideKey];
    if (this.blocks[sideKey]) {
      this.blockBondedDry[sideKey] = this.clawDryness[sideKey] >= 0.65;
    } else {
      this.blockBondedDry[sideKey] = false;
    }

    if (audio) audio.playSfx('glue', 100);
    this._spawnParticles(r.cx, r.cy + 10, '#74D2FF', 'drop', 10);
    var label = !this.blocks[sideKey]
      ? '已取下木块'
      : ((sideKey === 'left' ? '左趾' : '右趾') + (this.blockBondedDry[sideKey] ? '牢固粘好木块 ✓' : '湿面粘木块（易滑脱!）'));
    this.floatingTexts.push({
      x: r.cx,
      y: r.cy - 18,
      text: label,
      color: this.blockBondedDry[sideKey] ? '#2A915B' : '#D97B1C',
      life: 1.15,
      maxLife: 1.15
    });
  };

  ThicknessField.prototype._applyToolSegment = function (toolId, x1, y1, x2, y2, audio) {
    var h = this.hoof;
    var s = h.scale;
    var d = NS.Utils.dist(x1, y1, x2, y2);

    // Tool 4: Nipper / Pry Hook (pop stones/thorns + trim overgrown yellow tips)
    if (toolId === 'nipper') {
      for (var si = 0; si < this.stones.length; si++) {
        var st = this.stones[si];
        if (st.removed || st.popping) continue;
        if (NS.Utils.dist(x2, y2, st.x, st.y) <= st.r + 22 * s) {
          st.popping = true;
          st.vx = (st.x < h.cx ? -1 : 1) * (120 + Math.random() * 80);
          st.vy = -(210 + Math.random() * 80);
          st.vrot = (Math.random() - 0.5) * 14;
          this._spawnParticles(st.x, st.y, '#FFE26A', 'star', 10);
          this.floatingTexts.push({ x: st.x, y: st.y - 12, text: st.isThorn ? '尖刺取出!' : '嵌石撬出!', color: '#E39A42', life: 0.9, maxLife: 0.9 });
          if (audio) audio.playSfx('stone', 80);
        }
      }
      var tipSides = ['left', 'right'];
      for (var ti = 0; ti < tipSides.length; ti++) {
        var tk = tipSides[ti];
        var tr = this.clawRects[tk];
        if (this.tips[tk] > 0 && NS.Utils.dist(x2, y2, tr.cx, tr.y0 + 6 * s) <= 34 * s) {
          this.tips[tk] = 0;
          this._spawnParticles(tr.cx, tr.y0 + 6 * s, '#ECCB72', 'curl', 8);
          this.floatingTexts.push({ x: tr.cx, y: tr.y0 - 4 * s, text: '过长蹄尖修齐!', color: '#D98829', life: 0.9, maxLife: 0.9 });
          if (audio) audio.playSfx('stone', 90);
        }
      }
      return;
    }

    // Tool 6: Heat Gun (blows warm air, dries wetCanvas & increases clawDryness -> 1.0!)
    if (toolId === 'heatgun') {
      if (NS.Utils.dist(x2, y2, h.cx, h.cy) > h.ry + 44) return;
      var hSide = x2 < h.cx ? 'left' : 'right';
      var prevDry = this.clawDryness[hSide];
      var gain = Math.max(0.015, d * 0.0022);
      this.clawDryness[hSide] = clamp(prevDry + gain, 0, 1);

      if (this.fluidSystem) {
        this.fluidSystem.dryArea(x2, y2, 34 * s);
      }
      this._spawnParticles(x2, y2, '#FFB85C', 'warm', 3);
      if (audio) audio.playSfx('heatgun', 220);

      if (prevDry < 0.65 && this.clawDryness[hSide] >= 0.65) {
        this.paintDirtyRect(hSide, 0, 0, CLAW_COLS - 1, CLAW_ROWS - 1);
        var hr = this.clawRects[hSide];
        this.floatingTexts.push({
          x: hr.cx,
          y: hr.cy - 22,
          text: (hSide === 'left' ? '左趾' : '右趾') + '已烘干 · 可牢固粘木块 ✓',
          color: '#E07A22',
          life: 1.2,
          maxLife: 1.2
        });
      }
      return;
    }

    // Tool 8: Antibacterial Powder + Breathable Self-Adhesive Bandage
    if (toolId === 'bandage') {
      if (NS.Utils.dist(x2, y2, h.cx, h.cy) > h.ry + 44) return;
      var bSide = x2 < h.cx ? 'left' : 'right';
      var prevP = this.bandageProgress[bSide];
      var delta = Math.max(1.8, d);
      this.bandageProgress[bSide] = clamp(prevP + delta / (h.rx * 3.8), 0, 1);

      var bg = this.grids[bSide];
      for (var bi = 0; bi < CLAW_LEN; bi++) {
        if (bg.mask[bi]) bg.powdered[bi] = clamp(bg.powdered[bi] + 0.06, 0, 1);
      }
      this.paintDirtyRect(bSide, 0, 0, CLAW_COLS - 1, CLAW_ROWS - 1);
      if (delta > 3) {
        this._spawnParticles(x2, y2, '#9CF0D4', 'bubble', 2);
        if (audio) audio.playSfx('bandage', 210);
      }
      if (prevP < 0.95 && this.bandageProgress[bSide] >= 0.95) {
        this.bandageProgress[bSide] = 1;
        var br = this.clawRects[bSide];
        this._spawnParticles(br.cx, br.cy, '#FF9BB8', 'star', 10);
        this.floatingTexts.push({
          x: br.cx,
          y: br.cy - 20,
          text: (bSide === 'left' ? '左趾' : '右趾') + '已上药包扎 ✓',
          color: '#D65A8A',
          life: 1.0,
          maxLife: 1.0
        });
      }
      return;
    }

    // Grinder stone collision -> metallic skid & bright orange sparks!
    if (toolId === 'grinder') {
      for (var sj = 0; sj < this.stones.length; sj++) {
        var st2 = this.stones[sj];
        if (st2.removed || st2.popping) continue;
        if (NS.Utils.dist(x2, y2, st2.x, st2.y) <= st2.r + 18 * s) {
          this._spawnParticles(st2.x, st2.y, '#FFB830', 'spark', 7);
          if (audio) audio.playSfx('spark', 180);
          if (this.floatingTexts.length < 2) {
            this.floatingTexts.push({ x: st2.x, y: st2.y - 18, text: '碰嵌石冒火星! 先用撬钩拔出', color: '#E07224', life: 0.9, maxLife: 0.9 });
          }
          return;
        }
      }
    }

    // Spray + Cotton directly absorbs active falling droplets & dries wetCanvas trails!
    if (toolId === 'spray' && this.fluidSystem) {
      var wiped = this.fluidSystem.wipeAt(x2, y2, 30 * s);
      if (wiped > 0 && audio) audio.playSfx('wipe', 110);
    }

    // Rate-limit erosion slightly so trimming feels SLOW, deliberate, and layer-by-layer ("修的速度慢一点")!
    this._toolAccDist += Math.max(2, d);
    var spacing = (toolId === 'grinder') ? 13 : (toolId === 'knife' ? 11 : 12);
    if (d > 0 && this._toolAccDist < spacing * 0.55) {
      return;
    }
    this._toolAccDist = 0;

    var steps = Math.max(1, Math.min(3, Math.ceil(d / spacing)));
    var radiusPx = (toolId === 'grinder' ? 24 : (toolId === 'knife' ? 15 : 26)) * s;
    var touched = false;
    var hitDermisNow = false;
    var slowMudNotice = false;

    var sidesToCheck = ['left', 'right'];
    for (var sc = 0; sc < sidesToCheck.length; sc++) {
      var sk = sidesToCheck[sc];
      var rect = this.clawRects[sk];
      var grid = this.grids[sk];

      // Quick bounding box rejection
      if (Math.min(x1, x2) > rect.x0 + rect.w + radiusPx || Math.max(x1, x2) < rect.x0 - radiusPx) continue;
      if (Math.min(y1, y2) > rect.y0 + rect.h + radiusPx || Math.max(y1, y2) < rect.y0 - radiusPx) continue;

      var minGx = CLAW_COLS, maxGx = -1, minGy = CLAW_ROWS, maxGy = -1;

      for (var stp = 0; stp <= steps; stp++) {
        var t = stp / steps;
        var px = x1 + (x2 - x1) * t;
        var py = y1 + (y2 - y1) * t;

        var cGx = Math.floor((px - rect.x0) / rect.cellW);
        var cGy = Math.floor((py - rect.y0) / rect.cellH);
        var radGx = Math.ceil(radiusPx / rect.cellW);
        var radGy = Math.ceil(radiusPx / rect.cellH);

        if (cGx >= 0 && cGx < CLAW_COLS && cGy >= 0 && cGy < CLAW_ROWS) {
          var pIdx = cGy * CLAW_COLS + cGx;
          if (grid.mask[pIdx]) {
            this.lastProbe = this._buildProbe(sk, grid, pIdx);
          }
        }

        for (var gy2 = Math.max(0, cGy - radGy); gy2 <= Math.min(CLAW_ROWS - 1, cGy + radGy); gy2++) {
          var cellPy = rect.y0 + (gy2 + 0.5) * rect.cellH;
          for (var gx2 = Math.max(0, cGx - radGx); gx2 <= Math.min(CLAW_COLS - 1, cGx + radGx); gx2++) {
            var idx2 = gy2 * CLAW_COLS + gx2;
            if (!grid.mask[idx2]) continue;
            var cellPx = rect.x0 + (gx2 + 0.5) * rect.cellW;
            var cd = NS.Utils.dist(px, py, cellPx, cellPy);
            if (cd > radiusPx) continue;
            var falloff = 1 - (cd / radiusPx) * 0.55;

            var role = grid.lesionRole[idx2];
            var lIdx = grid.lesionIdx[idx2];
            var les = lIdx >= 0 ? this.lesions[lIdx] : null;

            if (toolId === 'grinder') {
              // SLOW, DELIBERATE LAYER-BY-LAYER GRINDING (~3x slower than v1!)
              var curTh = grid.thickness[idx2];
              var cut = (curTh > 55 ? 1.65 : (curTh > 30 ? 1.25 : 0.95)) * falloff;
              var nextTh = Math.max(4, curTh - cut);
              grid.thickness[idx2] = nextTh;

              if (nextTh < 16) {
                hitDermisNow = true;
                if (!grid.damaged[idx2]) {
                  grid.damaged[idx2] = 1;
                  this.dermisDamageCount++;
                }
              }
              if (les && role === 1) {
                if (nextTh <= 55) les.exposed = true;
                this._checkLesionSurge(les, nextTh, cellPx, cellPy, audio);
              }
              touched = true;
            } else if (toolId === 'knife') {
              var kTh = grid.thickness[idx2];
              if (kTh >= 85) {
                // Very low efficiency on L5 mud
                grid.thickness[idx2] = Math.max(83, kTh - 0.24 * falloff);
                slowMudNotice = true;
              } else {
                // Precision gentle curved-knife shaving
                var floorTh = (les && role === 1 && les.canOverDig) ? 10 : 19.5;
                if (kTh > floorTh) {
                  var kCut = 1.15 * falloff;
                  var knext = Math.max(floorTh, kTh - kCut);
                  grid.thickness[idx2] = knext;
                  if (les && role === 1 && les.canOverDig && knext < 16) {
                    hitDermisNow = true;
                    if (!grid.damaged[idx2]) {
                      grid.damaged[idx2] = 1;
                      this.dermisDamageCount++;
                      this.ulcerDugCount++;
                    }
                  }
                  if (les && role === 1) {
                    if (knext <= 55) les.exposed = true;
                    this._checkLesionSurge(les, knext, cellPx, cellPy, audio);
                  }
                }
              }
              touched = true;
            } else if (toolId === 'spray') {
              // Spray moistens claw slightly (requires Heat Gun before gluing block!) & disinfects lesions
              this.clawDryness[sk] = Math.max(0.15, this.clawDryness[sk] - 0.0004);
              if (grid.thickness[idx2] > 88) {
                grid.thickness[idx2] = Math.max(85, grid.thickness[idx2] - 0.35 * falloff);
              }
              if (les && (les.exposed || les.drainedCount > 0)) {
                grid.disinfected[idx2] = clamp(grid.disinfected[idx2] + 0.14 * falloff, 0, 1);
              }
              touched = true;
            }

            if (gx2 < minGx) minGx = gx2;
            if (gx2 > maxGx) maxGx = gx2;
            if (gy2 < minGy) minGy = gy2;
            if (gy2 > maxGy) maxGy = gy2;
          }
        }
      }

      if (maxGx >= minGx && maxGy >= minGy) {
        this.paintDirtyRect(sk, minGx, minGy, maxGx, maxGy);
      }
    }

    if (touched) {
      if (toolId === 'grinder') {
        this._spawnParticles(x2, y2, hitDermisNow ? '#FF7882' : '#FFF8EC', 'dust', 3);
        if (hitDermisNow) {
          this.legShakeTimer = 0.45;
          if (audio) audio.playSfx('warn', 240);
          if (this.floatingTexts.length < 2) {
            this.floatingTexts.push({ x: x2, y: y2 - 24, text: '太薄了(<6mm)! 真皮预警!', color: '#E04355', life: 0.9, maxLife: 0.9 });
          }
        } else if (audio) {
          audio.playSfx('grinder', 190);
        }
      } else if (toolId === 'knife') {
        this._spawnParticles(x2, y2, '#ECCB72', 'curl', 2);
        if (audio) audio.playSfx('trim', 175);
        if (slowMudNotice && this.floatingTexts.length < 1) {
          this.floatingTexts.push({ x: x2, y: y2 - 22, text: 'L5厚泥壳太硬，先用电磨机打薄', color: '#8F6438', life: 0.9, maxLife: 0.9 });
        }
      } else if (toolId === 'spray') {
        this._spawnParticles(x2, y2, '#8AF0D0', 'bubble', 3);
        if (audio) audio.playSfx('spray', 200);
      }
    }
  };

  // Dual-depth pus surge trigger (e.g. [48, 32]): spawns non-occluding gravity-flowing wet droplets!
  ThicknessField.prototype._checkLesionSurge = function (les, curTh, px, py, audio) {
    if (!les.hasPus || !this.fluidSystem) return;
    // Block pus release if foreign_body stone is still stuck right over it
    if (les.typeId === 'foreign_body') {
      for (var i = 0; i < this.stones.length; i++) {
        if (this.stones[i].overLesion && this.stones[i].side === les.side && !this.stones[i].removed) {
          return;
        }
      }
    }
    for (var tIdx = 0; tIdx < les.thresholds.length; tIdx++) {
      if (!les.triggered[tIdx] && curTh <= les.thresholds[tIdx]) {
        les.triggered[tIdx] = true;
        les.drainedCount++;
        var r = this.clawRects[les.side];
        var lx = r.cx + les.u * r.rx;
        var ly = r.cy + les.v * r.ry;
        var exitY = r.y0 + r.h + 4;
        this.fluidSystem.spawnSurge(lx, ly, exitY, tIdx === 0 ? 6 : 5, this.hoof.scale);
        this.floatingTexts.push({
          x: lx,
          y: ly - 24,
          text: tIdx === 0 ? '破口涌流! 向下滑落中…' : '深层排净! 请吸干消毒',
          color: '#D97B1C',
          life: 1.25,
          maxLife: 1.25
        });
        if (audio) audio.playSfx('ooze', 120);
      }
    }
  };

  ThicknessField.prototype._spawnParticles = function (x, y, color, kind, count) {
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = kind === 'spark' ? (120 + Math.random() * 170) : (kind === 'warm' ? (40 + Math.random() * 75) : (42 + Math.random() * 105));
      this.particles.push({
        kind: kind,
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: kind === 'warm' ? (-45 - Math.random() * 55) : (Math.sin(ang) * spd - 32),
        r: kind === 'dust' ? (2.2 + Math.random() * 2.6) : (3.6 + Math.random() * 4),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        color: color,
        life: 0.42 + Math.random() * 0.34,
        maxLife: 0.76,
        gravity: (kind === 'bubble' || kind === 'warm') ? -25 : 270
      });
    }
  };

  ThicknessField.prototype.update = function (dt) {
    if (this.legShakeTimer > 0) this.legShakeTimer = Math.max(0, this.legShakeTimer - dt);

    if (this.fluidSystem) {
      this.fluidSystem.update(dt);
    }

    for (var ri = this.painRipples.length - 1; ri >= 0; ri--) {
      var rp = this.painRipples[ri];
      rp.life -= dt;
      if (rp.life <= 0) {
        this.painRipples.splice(ri, 1);
      } else {
        rp.r = rp.maxR * (1 - rp.life / rp.maxLife);
      }
    }

    for (var si = 0; si < this.stones.length; si++) {
      var st = this.stones[si];
      if (st.popping && !st.removed) {
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        st.vy += 650 * dt;
        st.rot += st.vrot * dt;
        st.alpha -= dt * 1.45;
        if (st.alpha <= 0) {
          st.removed = true;
          st.popping = false;
        }
      }
    }

    for (var p = this.particles.length - 1; p >= 0; p--) {
      var pt = this.particles[p];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(p, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.gravity || 0) * dt;
      if (pt.vrot) pt.rot += pt.vrot * dt;
    }

    for (var f = this.floatingTexts.length - 1; f >= 0; f--) {
      var ft = this.floatingTexts[f];
      ft.life -= dt;
      ft.y -= 30 * dt;
      if (ft.life <= 0) this.floatingTexts.splice(f, 1);
    }
  };

  ThicknessField.prototype.render = function (ctx, time, gradCache) {
    var h = this.hoof;
    var s = h.scale;
    var spec = this.cowSpec;
    var shakeX = this.legShakeTimer > 0 ? Math.sin(time * 62) * 7 * (this.legShakeTimer / 0.5) : 0;

    ctx.save();
    ctx.translate(shakeX, 0);

    // 1. Cozy wooden hoof stand
    NS.Utils.fillRoundRect(ctx, h.cx - 96 * s, h.cy + 122 * s, 192 * s, 26 * s, 11 * s, '#C68A52');
    NS.Utils.strokeRoundRect(ctx, h.cx - 96 * s, h.cy + 122 * s, 192 * s, 26 * s, 11 * s, '#8C5B30', 2.4);
    NS.Utils.fillRoundRect(ctx, h.cx - 66 * s, h.cy + 146 * s, 22 * s, 44 * s, 8 * s, '#A66F3E');
    NS.Utils.fillRoundRect(ctx, h.cx + 44 * s, h.cy + 146 * s, 22 * s, 44 * s, 8 * s, '#A66F3E');

    // Furry cow ankle above hooves
    NS.Utils.fillRoundRect(ctx, h.cx - 72 * s, h.cy - 162 * s, 144 * s, 64 * s, 28 * s, spec.baseColor);
    ctx.fillStyle = spec.spotColor;
    ctx.beginPath();
    ctx.ellipse(h.cx - 26 * s, h.cy - 134 * s, 22 * s, 14 * s, -0.2, 0, Math.PI * 2);
    ctx.fill();
    NS.Utils.strokeRoundRect(ctx, h.cx - 72 * s, h.cy - 162 * s, 144 * s, 64 * s, 28 * s, '#634A38', 2.8);

    // Overgrown yellow hoof tips
    var tipSides = ['left', 'right'];
    for (var ti = 0; ti < tipSides.length; ti++) {
      var tk = tipSides[ti];
      if (this.tips[tk] <= 0) continue;
      var tr = this.clawRects[tk];
      var sign = tk === 'left' ? -1 : 1;
      ctx.fillStyle = '#D9B154';
      ctx.strokeStyle = '#6B4E34';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(tr.cx - 22 * s, tr.y0 + 18 * s);
      ctx.quadraticCurveTo(tr.cx + sign * 8 * s, tr.y0 - 24 * s, tr.cx + 22 * s, tr.y0 + 18 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Outer hoof wall shadow rim
    ctx.fillStyle = '#755A44';
    this._traceClaw(ctx, 'left');
    ctx.fill();
    this._traceClaw(ctx, 'right');
    ctx.fill();

    // 2. Blit equal-size transparent 64x80 thickness field at (0, 0)
    ctx.drawImage(this.hoofFieldCanvas, 0, 0, this.viewW, this.viewH);

    // Crisp claw borders
    ctx.strokeStyle = '#5D4635';
    ctx.lineWidth = 3.0 * s;
    this._traceClaw(ctx, 'left');
    ctx.stroke();
    this._traceClaw(ctx, 'right');
    ctx.stroke();

    // Claw labels & dry status indicators on wooden stand
    ctx.save();
    ctx.font = '600 11px ' + NS.FONT_FAMILY;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = this.clawDryness.left >= 0.65 ? '#FFF6D4' : '#5E3C1D';
    ctx.fillText(this.clawDryness.left >= 0.65 ? '左趾 · 已烘干' : '左趾', this.clawRects.left.cx, h.cy + 135 * s);
    ctx.fillStyle = this.clawDryness.right >= 0.65 ? '#FFF6D4' : '#5E3C1D';
    ctx.fillText(this.clawDryness.right >= 0.65 ? '右趾 · 已烘干' : '右趾', this.clawRects.right.cx, h.cy + 135 * s);
    ctx.restore();

    // 3. Embedded stones / thorns
    for (var si = 0; si < this.stones.length; si++) {
      var st = this.stones[si];
      if (st.removed) continue;
      ctx.save();
      ctx.globalAlpha = clamp(st.alpha, 0, 1);
      ctx.translate(st.x, st.y);
      ctx.rotate(st.rot);
      if (st.isThorn) {
        ctx.fillStyle = '#6D5440';
        ctx.strokeStyle = '#3E2D20';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-st.r * 1.1, 0);
        ctx.lineTo(st.r * 0.9, -st.r * 0.45);
        ctx.lineTo(st.r * 0.6, st.r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#8F9AA6';
        ctx.strokeStyle = '#4B5560';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, st.r, st.r * 0.82, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#CAD4DE';
        ctx.beginPath();
        ctx.ellipse(-st.r * 0.28, -st.r * 0.22, st.r * 0.34, st.r * 0.2, -0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Non-occluding wet glossy sheen (wetCanvas at (0,0)) + active sliding gravity droplets!
    if (this.fluidSystem) {
      this.fluidSystem.render(ctx, this.viewW, this.viewH);
    }

    // 5. Wooden Elevation Blocks glued onto Left and/or Right Claw
    var blockSides = ['left', 'right'];
    for (var bsi = 0; bsi < blockSides.length; bsi++) {
      var bsk = blockSides[bsi];
      if (!this.blocks[bsk]) continue;
      var br = this.clawRects[bsk];
      var bw = 80 * s;
      var bh = 148 * s;
      ctx.save();
      NS.Utils.fillRoundRect(ctx, br.cx - bw * 0.5 - 4, br.cy - bh * 0.5 + 4, bw + 8, bh + 10, 24 * s,
        this.blockBondedDry[bsk] ? 'rgba(110, 212, 255, 0.55)' : 'rgba(255, 190, 92, 0.55)');
      NS.Utils.fillRoundRect(ctx, br.cx - bw * 0.5, br.cy - bh * 0.5 + 8, bw, bh, 22 * s, '#A86B34');
      NS.Utils.fillRoundRect(ctx, br.cx - bw * 0.5, br.cy - bh * 0.5 + 2, bw, bh, 22 * s, '#DF9F58');
      NS.Utils.strokeRoundRect(ctx, br.cx - bw * 0.5, br.cy - bh * 0.5 + 2, bw, bh, 22 * s, '#6E421B', 2.4);
      ctx.strokeStyle = '#BD7E3B';
      ctx.lineWidth = 2;
      for (var wg = -2; wg <= 2; wg++) {
        ctx.beginPath();
        ctx.moveTo(br.cx - bw * 0.32, br.cy + wg * 24 * s);
        ctx.lineTo(br.cx + bw * 0.32, br.cy + wg * 24 * s + 5 * s);
        ctx.stroke();
      }
      ctx.font = '600 11px ' + NS.FONT_FAMILY;
      ctx.fillStyle = '#5C3412';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.blockBondedDry[bsk] ? '牢固木块' : '湿面木块', br.cx, br.cy);
      ctx.restore();
    }

    // 6. Breathable Self-Adhesive Bandage Wrap
    for (var bbi = 0; bbi < blockSides.length; bbi++) {
      var bbk = blockSides[bbi];
      var prog = this.bandageProgress[bbk];
      if (prog <= 0.02) continue;
      var bbr = this.clawRects[bbk];
      var signB = bbk === 'left' ? -1 : 1;
      var layers = 5;
      var shown = prog * layers;
      for (var li2 = 0; li2 < layers; li2++) {
        var lp = clamp(shown - li2, 0, 1);
        if (lp <= 0) break;
        var ly2 = bbr.cy + (66 - li2 * 32) * s;
        var fw = 94 * s;
        var bhh = 27 * s;
        ctx.save();
        ctx.translate(bbr.cx, ly2);
        ctx.rotate((li2 % 2 === 0 ? -0.06 : 0.06) * signB);
        NS.Utils.fillRoundRect(ctx, -fw * 0.5, -bhh * 0.5, fw * lp, bhh, 10 * s, spec.bandageColor);
        NS.Utils.strokeRoundRect(ctx, -fw * 0.5, -bhh * 0.5, fw * lp, bhh, 10 * s, '#964E6E', 2);
        ctx.fillStyle = spec.bandageAccent;
        for (var dd = -2; dd <= 2; dd++) {
          var ddx = dd * 18 * s;
          if (ddx + fw * 0.5 < fw * lp - 8) {
            ctx.beginPath();
            ctx.arc(ddx, 0, 3 * s, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    // 7. Hoof Tester Pain Ripple Rings
    for (var ri = 0; ri < this.painRipples.length; ri++) {
      var rp = this.painRipples[ri];
      ctx.save();
      ctx.globalAlpha = clamp(rp.life / rp.maxLife, 0, 1);
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Dermis danger glow
    if (this.legShakeTimer > 0) {
      var warnHalo = gradCache.getRadialGlow('dermis_warn', 180, 'rgba(255, 86, 98, 0.34)', 'rgba(255, 86, 98, 0)');
      var ws = 250 * s;
      ctx.drawImage(warnHalo, h.cx - ws * 0.5, h.cy - ws * 0.5, ws, ws);
    }

    // 9. Particles
    for (var p = 0; p < this.particles.length; p++) {
      var pt = this.particles[p];
      ctx.save();
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.translate(pt.x, pt.y);
      if (pt.rot) ctx.rotate(pt.rot);
      if (pt.kind === 'curl') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, pt.r, 0, Math.PI * 1.3);
        ctx.stroke();
      } else if (pt.kind === 'spark') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-pt.r, 0);
        ctx.lineTo(pt.r, 0);
        ctx.stroke();
      } else if (pt.kind === 'warm') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, pt.r, -0.5, 1.1);
        ctx.stroke();
      } else if (pt.kind === 'star') {
        ctx.fillStyle = pt.color;
        var sr = pt.r;
        ctx.beginPath();
        ctx.moveTo(0, -sr); ctx.lineTo(sr * 0.35, -sr * 0.35);
        ctx.lineTo(sr, 0); ctx.lineTo(sr * 0.35, sr * 0.35);
        ctx.lineTo(0, sr); ctx.lineTo(-sr * 0.35, sr * 0.35);
        ctx.lineTo(-sr, 0); ctx.lineTo(-sr * 0.35, -sr * 0.35);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(0, 0, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 10. Floating feedback texts
    for (var f = 0; f < this.floatingTexts.length; f++) {
      var ft = this.floatingTexts[f];
      ctx.save();
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.font = '600 13px ' + NS.FONT_FAMILY;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  };

  NS.ThicknessField = ThicknessField;
  NS.thicknessToMm = thicknessToMm;
  NS.CLAW_COLS = CLAW_COLS;
  NS.CLAW_ROWS = CLAW_ROWS;
})(typeof globalThis !== 'undefined' ? globalThis : window);
