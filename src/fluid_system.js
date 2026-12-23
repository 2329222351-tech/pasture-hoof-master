(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  // Non-Occluding Gravity Wet Pus Flow System
  // - Droplets swell briefly at the breach lip then slide slowly downward along the hoof with
  //   viscous damping & gentle sinusoidal meandering, trailing slender teardrop filaments, and
  //   drip cleanly off the bottom rim—leaving the wound core & hollow dead-skin rim unobstructed!
  // - 3-Layer Pure Canvas 2D Glossy Wet Shading (ZERO ctx.filter!):
  //   1) Offset bottom-right subtle shadow
  //   2) Semi-transparent pastel creamy-yellow liquid (alpha 0.78-0.86, soothing non-gory)
  //   3) Crisp upper-left white specular highlight dot
  // - Equal-size transparent wetCanvas (<= 2048px) records subtle glossy wet streaks;
  //   Cotton/Spray absorbs active droplets & wipes wetCanvas with destination-out!
  function FluidSystem() {
    this.viewW = 390;
    this.viewH = 844;
    this.dpr = 1;
    this.bufW = 390;
    this.bufH = 844;
    this.wetCanvas = null;
    this.hoofMaskCanvas = null;

    this.droplets = [];
    this.wetPoints = []; // lightweight logical tracker for wetness evaluation
  }

  FluidSystem.prototype._ensureCanvas = function (viewW, viewH, dpr) {
    var safeScale = dpr;
    if (viewW * safeScale > 2048) safeScale = 2048 / viewW;
    if (viewH * safeScale > 2048) safeScale = Math.min(safeScale, 2048 / viewH);
    var bw = Math.max(1, Math.round(viewW * safeScale));
    var bh = Math.max(1, Math.round(viewH * safeScale));
    var changed = !this.wetCanvas || this.bufW !== bw || this.bufH !== bh;
    this.viewW = viewW;
    this.viewH = viewH;
    this.dpr = safeScale;
    this.bufW = bw;
    this.bufH = bh;

    if (changed) {
      if (!this.wetCanvas) {
        this.wetCanvas = NS.Utils.createOffscreen(bw, bh);
      } else {
        this.wetCanvas.width = bw;
        this.wetCanvas.height = bh;
      }
    }
  };

  FluidSystem.prototype.reset = function (viewW, viewH, dpr, hoofMaskCanvas) {
    this._ensureCanvas(viewW, viewH, dpr);
    this.hoofMaskCanvas = hoofMaskCanvas;
    this.droplets = [];
    this.wetPoints = [];
    var wctx = this.wetCanvas.getContext('2d');
    wctx.setTransform(1, 0, 0, 1, 0, 0);
    wctx.clearRect(0, 0, this.bufW, this.bufH);
  };

  FluidSystem.prototype.resize = function (viewW, viewH, dpr, hoofMaskCanvas) {
    this._ensureCanvas(viewW, viewH, dpr);
    this.hoofMaskCanvas = hoofMaskCanvas;
  };

  FluidSystem.prototype.spawnSurge = function (x, y, exitY, count, scale) {
    var s = scale || 1;
    for (var i = 0; i < count; i++) {
      var spreadX = (Math.random() - 0.5) * 18 * s;
      var spreadY = (Math.random() - 0.5) * 8 * s;
      this.droplets.push({
        x: x + spreadX,
        y: y + spreadY,
        originX: x + spreadX,
        exitY: exitY,
        vy: 30 + Math.random() * 26,
        r: (4.2 + Math.random() * 2.8) * s,
        phase: 'swell', // 'swell' -> 'slide' -> 'drip'
        age: 0,
        swellDur: 0.16 + i * 0.08,
        meanderFreq: 2.6 + Math.random() * 2.2,
        meanderAmp: (7 + Math.random() * 9) * s,
        seed: Math.random() * Math.PI * 2,
        trail: [],
        wetTick: 0
      });
    }
  };

  FluidSystem.prototype._stampWetTrail = function (x, y, r) {
    if (!this.wetCanvas) return;
    var wctx = this.wetCanvas.getContext('2d');
    wctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    wctx.globalCompositeOperation = 'source-over';
    // Whisper-thin glossy translucent wet sheen (non-occluding!)
    wctx.fillStyle = 'rgba(255, 248, 210, 0.18)';
    wctx.beginPath();
    wctx.arc(x, y, r * 1.15, 0, Math.PI * 2);
    wctx.fill();
    // Crisp micro wet specular highlight
    wctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    wctx.beginPath();
    wctx.arc(x - r * 0.35, y - r * 0.35, Math.max(1.2, r * 0.32), 0, Math.PI * 2);
    wctx.fill();

    // Keep wet sheen cleanly bounded to hoof silhouette via equal-size hoofMaskCanvas
    if (this.hoofMaskCanvas) {
      wctx.globalCompositeOperation = 'destination-in';
      wctx.setTransform(1, 0, 0, 1, 0, 0);
      wctx.drawImage(this.hoofMaskCanvas, 0, 0);
      wctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      wctx.globalCompositeOperation = 'source-over';
    }

    if (this.wetPoints.length < 90) {
      this.wetPoints.push({ x: x, y: y, cleaned: false });
    }
  };

  // Cotton + Spray wipes away active droplets AND dries wetCanvas via destination-out!
  FluidSystem.prototype.wipeAt = function (x, y, radius) {
    var removed = 0;
    for (var i = this.droplets.length - 1; i >= 0; i--) {
      var d = this.droplets[i];
      if (NS.Utils.dist(x, y, d.x, d.y) <= radius + d.r + 6) {
        this.droplets.splice(i, 1);
        removed++;
      }
    }
    this.dryArea(x, y, radius);
    return removed;
  };

  FluidSystem.prototype.dryArea = function (x, y, radius) {
    if (!this.wetCanvas) return;
    var wctx = this.wetCanvas.getContext('2d');
    wctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    wctx.globalCompositeOperation = 'destination-out';
    wctx.fillStyle = '#000000';
    wctx.beginPath();
    wctx.arc(x, y, radius, 0, Math.PI * 2);
    wctx.fill();
    wctx.globalCompositeOperation = 'source-over';

    var r2 = radius * radius;
    for (var i = 0; i < this.wetPoints.length; i++) {
      var wp = this.wetPoints[i];
      if (wp.cleaned) continue;
      var dx = wp.x - x;
      var dy = wp.y - y;
      if (dx * dx + dy * dy <= r2) wp.cleaned = true;
    }
  };

  FluidSystem.prototype.getRemainingWetRatio = function () {
    if (this.wetPoints.length === 0) return this.droplets.length > 0 ? 0.5 : 0;
    var dirty = 0;
    for (var i = 0; i < this.wetPoints.length; i++) {
      if (!this.wetPoints[i].cleaned) dirty++;
    }
    return dirty / this.wetPoints.length;
  };

  FluidSystem.prototype.update = function (dt) {
    for (var i = this.droplets.length - 1; i >= 0; i--) {
      var d = this.droplets[i];
      d.age += dt;

      if (d.phase === 'swell') {
        if (d.age >= d.swellDur) {
          d.phase = 'slide';
          d.trail.push({ x: d.x, y: d.y });
        }
        continue;
      }

      if (d.phase === 'slide') {
        // Viscous gravity slide downward with gentle organic meandering
        d.vy = Math.min(72, d.vy + 22 * dt);
        d.y += d.vy * dt;
        d.x += Math.sin(d.age * d.meanderFreq + d.seed) * d.meanderAmp * dt;

        d.trail.push({ x: d.x, y: d.y });
        if (d.trail.length > 10) d.trail.shift();

        d.wetTick += dt;
        if (d.wetTick >= 0.08) {
          d.wetTick = 0;
          this._stampWetTrail(d.x, d.y, d.r);
        }

        if (d.y >= d.exitY) {
          d.phase = 'drip';
          d.vy = Math.max(d.vy, 95);
        }
      } else {
        // Elongated vertical fall off the bottom rim of the hoof & out of view!
        d.vy += 420 * dt;
        d.y += d.vy * dt;
        d.trail.push({ x: d.x, y: d.y });
        if (d.trail.length > 6) d.trail.shift();

        if (d.y > this.viewH + 30) {
          this.droplets.splice(i, 1);
        }
      }
    }
  };

  FluidSystem.prototype.render = function (ctx, viewW, viewH) {
    // 1. Blit equal-size transparent wetCanvas glossy trail sheen at (0, 0)
    if (this.wetCanvas) {
      ctx.drawImage(this.wetCanvas, 0, 0, viewW, viewH);
    }

    // 2. Render active droplets with 3-layer glossy wet shading (NO ctx.filter!)
    for (var i = 0; i < this.droplets.length; i++) {
      var d = this.droplets[i];
      var grow = d.phase === 'swell' ? NS.Utils.clamp(d.age / d.swellDur, 0.25, 1) : 1;
      var rad = d.r * grow;
      var stretchY = d.phase === 'drip' ? 1.55 : (d.phase === 'slide' ? 1.22 : 1.0);

      // Slender teardrop filament tail
      if (d.trail.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Layer A: Subtle bottom-right shadow
        ctx.strokeStyle = 'rgba(122, 88, 38, 0.22)';
        ctx.lineWidth = rad * 0.9;
        ctx.beginPath();
        ctx.moveTo(d.trail[0].x + 1.5, d.trail[0].y + 1.5);
        for (var t1 = 1; t1 < d.trail.length; t1++) {
          ctx.lineTo(d.trail[t1].x + 1.5, d.trail[t1].y + 1.5);
        }
        ctx.stroke();

        // Layer B: Semi-transparent creamy-yellow glossy filament (alpha 0.80)
        ctx.strokeStyle = 'rgba(250, 224, 134, 0.80)';
        ctx.lineWidth = rad * 0.78;
        ctx.beginPath();
        ctx.moveTo(d.trail[0].x, d.trail[0].y);
        for (var t2 = 1; t2 < d.trail.length; t2++) {
          ctx.lineTo(d.trail[t2].x, d.trail[t2].y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Main teardrop bead (3-layer wet gloss!)
      ctx.save();
      ctx.translate(d.x, d.y);
      // Layer 1: Bottom-right soft offset shadow
      ctx.fillStyle = 'rgba(116, 84, 38, 0.24)';
      ctx.beginPath();
      ctx.ellipse(1.8, 2.0, rad, rad * stretchY, 0, 0, Math.PI * 2);
      ctx.fill();

      // Layer 2: Semi-transparent creamy-yellow body (alpha 0.84)
      ctx.fillStyle = 'rgba(252, 226, 136, 0.84)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rad, rad * stretchY, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle glossy rim
      ctx.strokeStyle = 'rgba(214, 174, 82, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Layer 3: Sharp crisp upper-left white specular dot
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.ellipse(-rad * 0.34, -rad * 0.36 * stretchY, Math.max(1.2, rad * 0.28), Math.max(1.4, rad * 0.36), -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  NS.FluidSystem = FluidSystem;
})(typeof globalThis !== 'undefined' ? globalThis : window);
