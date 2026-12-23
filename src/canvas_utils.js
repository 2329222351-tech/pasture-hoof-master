(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  // Strictly NO ctx.clip(), NO ctx.isPointInPath(), NO ctx.createConicGradient()
  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeOutCubic(t) {
    var k = 1 - clamp(t, 0, 1);
    return 1 - k * k * k;
  }

  function easeOutBack(t) {
    var c1 = 1.70158;
    var c3 = c1 + 1;
    var x = clamp(t, 0, 1) - 1;
    return 1 + c3 * x * x * x + c1 * x * x;
  }

  function dist(x1, y1, x2, y2) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function pointInRect(px, py, x, y, w, h) {
    return px >= x && px <= x + w && py >= y && py <= y + h;
  }

  function createOffscreen(w, h) {
    var safeW = Math.max(1, Math.min(2048, Math.round(w)));
    var safeH = Math.max(1, Math.min(2048, Math.round(h)));
    var c = document.createElement('canvas');
    c.width = safeW;
    c.height = safeH;
    return c;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w * 0.5, h * 0.5);
    if (rad < 0) rad = 0;
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function fillRoundRect(ctx, x, y, w, h, r, fillStyle) {
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }

  function strokeRoundRect(ctx, x, y, w, h, r, strokeStyle, lineWidth) {
    roundRectPath(ctx, x, y, w, h, r);
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth || 2;
    ctx.stroke();
  }

  function drawCard(ctx, x, y, w, h, r, bgColor, borderColor) {
    // Soft grounded shadow (solid alpha rounded rect, no inline gradient after alpha)
    fillRoundRect(ctx, x, y + 5, w, h, r, 'rgba(62, 45, 32, 0.12)');
    fillRoundRect(ctx, x, y, w, h, r, bgColor || NS.COLORS.cream);
    if (borderColor) {
      strokeRoundRect(ctx, x, y, w, h, r, borderColor, 2);
    }
  }

  function drawButton(ctx, hitRegistry, id, x, y, w, h, label, opts) {
    opts = opts || {};
    var r = opts.radius != null ? opts.radius : h * 0.5;
    var bg = opts.bg || NS.COLORS.primary;
    var bgDark = opts.bgDark || NS.COLORS.primaryDark;
    var textColor = opts.textColor || '#FFFFFF';
    var fontSize = opts.fontSize || 17;
    var pressed = !!opts.pressed;
    var pulse = opts.pulse || 0;
    var disabled = !!opts.disabled;

    var scale = 1 + pulse * 0.025;
    var bw = w * scale;
    var bh = h * scale;
    var bx = x + (w - bw) * 0.5;
    var by = y + (h - bh) * 0.5 + (pressed ? 3 : 0);

    // Register exact hitbox in same logical coordinates
    if (hitRegistry && !disabled) {
      hitRegistry.add(id, x, y, w, h, opts.data);
    }

    // 3D pill base
    if (!pressed) {
      fillRoundRect(ctx, bx, by + 4, bw, bh, r, disabled ? '#B9B0A6' : bgDark);
    }
    // Top face
    fillRoundRect(ctx, bx, by, bw, bh, r, disabled ? '#D5CCC2' : bg);
    // Subtle glossy rim highlight
    if (!disabled) {
      fillRoundRect(ctx, bx + 10, by + 3, bw - 20, Math.max(5, bh * 0.24), bh * 0.2, 'rgba(255, 255, 255, 0.26)');
    }

    ctx.save();
    ctx.font = '600 ' + fontSize + 'px ' + NS.FONT_FAMILY;
    ctx.fillStyle = disabled ? '#8D847B' : textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + bw * 0.5, by + bh * 0.5 + 1);
    ctx.restore();
  }

  function drawProgressBar(ctx, x, y, w, h, progress, fillColor, trackColor) {
    var p = clamp(progress, 0, 1);
    var r = h * 0.5;
    fillRoundRect(ctx, x, y, w, h, r, trackColor || '#EFE2CF');
    if (p > 0.01) {
      var fw = Math.max(h, w * p);
      if (fw > w) fw = w;
      fillRoundRect(ctx, x, y, fw, h, r, fillColor || NS.COLORS.mint);
      fillRoundRect(ctx, x + 4, y + 2, Math.max(4, fw - 8), Math.max(2, h * 0.28), r * 0.5, 'rgba(255,255,255,0.34)');
    }
  }

  function drawTagPill(ctx, x, y, text, bgColor, textColor, fontSize) {
    var fs = fontSize || 12;
    ctx.save();
    ctx.font = '600 ' + fs + 'px ' + NS.FONT_FAMILY;
    var tw = ctx.measureText(text).width;
    var pw = tw + 18;
    var ph = fs + 12;
    fillRoundRect(ctx, x, y, pw, ph, ph * 0.5, bgColor);
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + pw * 0.5, y + ph * 0.5 + 0.5);
    ctx.restore();
    return pw;
  }

  function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, align) {
    ctx.textAlign = align || 'left';
    var chars = text.split('');
    var line = '';
    var curY = y;
    for (var i = 0; i < chars.length; i++) {
      var test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        ctx.fillText(line, x, curY);
        line = chars[i];
        curY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line.length > 0) {
      ctx.fillText(line, x, curY);
    }
    return curY + lineHeight;
  }

  // Unified logical hitbox registry (rebuilt cleanly per frame)
  function HitRegistry() {
    this.items = [];
  }

  HitRegistry.prototype.clear = function () {
    this.items.length = 0;
  };

  HitRegistry.prototype.add = function (id, x, y, w, h, data) {
    this.items.push({ id: id, x: x, y: y, w: w, h: h, data: data });
  };

  HitRegistry.prototype.hitTest = function (px, py) {
    // Iterate top-most (last drawn) first
    for (var i = this.items.length - 1; i >= 0; i--) {
      var it = this.items[i];
      if (pointInRect(px, py, it.x, it.y, it.w, it.h)) {
        return it;
      }
    }
    return null;
  };

  // Offscreen gradient cache: pre-renders soft gradients onto reusable transparent offscreen canvases
  // Avoids inline gradients right after semi-transparent fillRect (DouBridge native 2D pitfall)
  function GradientCache() {
    this.cache = {};
  }

  GradientCache.prototype.getRadialGlow = function (key, size, innerColor, outerColor) {
    var entry = this.cache[key];
    if (entry) return entry;
    var s = Math.min(512, Math.max(32, Math.round(size)));
    var c = createOffscreen(s, s);
    var gctx = c.getContext('2d');
    var half = s * 0.5;
    var grad = gctx.createRadialGradient(half, half, 2, half, half, half);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(1, outerColor);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, s, s);
    this.cache[key] = c;
    return c;
  };

  GradientCache.prototype.getLinearBox = function (key, w, h, topColor, bottomColor) {
    var entry = this.cache[key];
    if (entry && entry.width === w && entry.height === h) return entry;
    var sw = Math.min(1024, Math.max(8, Math.round(w)));
    var sh = Math.min(1024, Math.max(8, Math.round(h)));
    var c = createOffscreen(sw, sh);
    var gctx = c.getContext('2d');
    var grad = gctx.createLinearGradient(0, 0, 0, sh);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, sw, sh);
    this.cache[key] = c;
    return c;
  };

  NS.Utils = {
    clamp: clamp,
    lerp: lerp,
    easeOutCubic: easeOutCubic,
    easeOutBack: easeOutBack,
    dist: dist,
    pointInRect: pointInRect,
    createOffscreen: createOffscreen,
    roundRectPath: roundRectPath,
    fillRoundRect: fillRoundRect,
    strokeRoundRect: strokeRoundRect,
    drawCard: drawCard,
    drawButton: drawButton,
    drawProgressBar: drawProgressBar,
    drawTagPill: drawTagPill,
    drawWrappedText: drawWrappedText,
    HitRegistry: HitRegistry,
    GradientCache: GradientCache
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
