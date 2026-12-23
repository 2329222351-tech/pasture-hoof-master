(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  function drawCloud(ctx, cx, cy, scale) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.arc(-28, 6, 18, 0, Math.PI * 2);
    ctx.arc(-6, -4, 24, 0, Math.PI * 2);
    ctx.arc(20, 2, 20, 0, Math.PI * 2);
    ctx.arc(38, 10, 14, 0, Math.PI * 2);
    ctx.arc(-10, 12, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPastureBackground(ctx, w, h, time, assets, opts) {
    opts = opts || {};
    var skyImg = assets ? assets.get('pasture_sky') : null;
    if (skyImg) {
      ctx.drawImage(skyImg, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#B8E5FC';
      ctx.fillRect(0, 0, w, h);
    }

    var c1x = ((time * 9 + 40) % (w + 180)) - 90;
    var c2x = ((time * 6 + w * 0.55) % (w + 200)) - 100;
    var c3x = ((time * 4.5 + w * 0.25) % (w + 220)) - 110;
    drawCloud(ctx, c1x, h * 0.12, 0.82);
    drawCloud(ctx, c2x, h * 0.20, 0.66);
    drawCloud(ctx, c3x, h * 0.08, 0.52);

    var horizonY = opts.horizonY != null ? opts.horizonY : h * 0.46;
    ctx.fillStyle = '#A8DE78';
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 18);
    ctx.quadraticCurveTo(w * 0.28, horizonY - 40, w * 0.58, horizonY + 8);
    ctx.quadraticCurveTo(w * 0.82, horizonY + 40, w, horizonY - 12);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Distant cozy red barn
    var barnX = w * 0.14;
    var barnY = horizonY - 15;
    ctx.save();
    ctx.translate(barnX, barnY);
    ctx.fillStyle = '#E8735E';
    ctx.fillRect(-20, -14, 40, 26);
    ctx.fillStyle = '#FFFDF5';
    ctx.fillRect(-7, -2, 14, 14);
    ctx.strokeStyle = '#E8735E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -2); ctx.lineTo(7, 12);
    ctx.moveTo(7, -2); ctx.lineTo(-7, 12);
    ctx.stroke();
    ctx.fillStyle = '#B84B39';
    ctx.beginPath();
    ctx.moveTo(-25, -13); ctx.lineTo(0, -30); ctx.lineTo(25, -13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Midground meadow
    ctx.fillStyle = '#89CE5B';
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 38);
    ctx.quadraticCurveTo(w * 0.45, horizonY + 10, w, horizonY + 44);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Wooden fence
    var fenceY = horizonY + 30;
    ctx.fillStyle = NS.COLORS.fenceDark;
    ctx.fillRect(0, fenceY + 6, w, 6);
    ctx.fillRect(0, fenceY + 20, w, 6);
    ctx.fillStyle = NS.COLORS.fenceLight;
    ctx.fillRect(0, fenceY + 5, w, 4);
    ctx.fillRect(0, fenceY + 19, w, 4);

    var postSpacing = Math.max(46, Math.round(w / 7));
    for (var px = 18; px < w; px += postSpacing) {
      NS.Utils.fillRoundRect(ctx, px - 5, fenceY - 4, 10, 38, 3, NS.COLORS.fenceDark);
      NS.Utils.fillRoundRect(ctx, px - 4, fenceY - 4, 7, 36, 3, NS.COLORS.fenceLight);
    }

    // Foreground meadow
    ctx.fillStyle = '#79C14E';
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 68);
    ctx.quadraticCurveTo(w * 0.5, horizonY + 50, w, horizonY + 72);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(220, 248, 152, 0.28)';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, horizonY + 145, w * 0.44, 66, 0, 0, Math.PI * 2);
    ctx.fill();

    if (opts.hayZone) {
      var hy = opts.hayZoneY != null ? opts.hayZoneY : horizonY + 150;
      ctx.fillStyle = '#DFAA46';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, hy + 6, w * 0.36, 44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F7CD68';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, hy, w * 0.34, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#D19632';
      ctx.lineWidth = 2;
      for (var s = -5; s <= 5; s++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + s * 18 - 10, hy - 8 + (s % 2) * 10);
        ctx.lineTo(w * 0.5 + s * 18 + 14, hy - 2 + (s % 2) * 10);
        ctx.stroke();
      }
    }

    var daisies = [
      { rx: 0.14, ry: 0.15 }, { rx: 0.84, ry: 0.17 }, { rx: 0.22, ry: 0.34 },
      { rx: 0.78, ry: 0.36 }, { rx: 0.10, ry: 0.46 }, { rx: 0.90, ry: 0.44 }
    ];
    for (var i = 0; i < daisies.length; i++) {
      var dx = w * daisies[i].rx;
      var dy = horizonY + 75 + (h - horizonY - 75) * daisies[i].ry;
      var sway = Math.sin(time * 2.4 + i * 1.3) * 2.5;
      ctx.strokeStyle = '#539B38';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(dx, dy + 8);
      ctx.quadraticCurveTo(dx + sway * 0.5, dy, dx + sway, dy - 6);
      ctx.stroke();

      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.arc(dx + sway, dy - 7, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFD34E';
      ctx.beginPath();
      ctx.arc(dx + sway, dy - 7, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSpeechBubble(ctx, x, y, text, opts) {
    opts = opts || {};
    var fs = opts.fontSize || 13;
    var bg = opts.bg || '#FFFDF7';
    var border = opts.border || '#E7C99B';
    var color = opts.color || NS.COLORS.ink;
    var bob = opts.bob || 0;

    ctx.save();
    ctx.font = '600 ' + fs + 'px ' + NS.FONT_FAMILY;
    var tw = ctx.measureText(text).width;
    var bw = Math.max(92, tw + 28);
    var bh = fs + 20;
    var bx = x - bw * 0.5;
    var by = y - bh + bob;

    NS.Utils.fillRoundRect(ctx, bx, by + 4, bw, bh, bh * 0.48, 'rgba(62, 45, 32, 0.12)');
    NS.Utils.fillRoundRect(ctx, bx, by, bw, bh, bh * 0.48, bg);
    NS.Utils.strokeRoundRect(ctx, bx, by, bw, bh, bh * 0.48, border, 2.2);

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(x - 7, by + bh - 2);
    ctx.lineTo(x + 7, by + bh - 2);
    ctx.lineTo(x, by + bh + 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x - 7, by + bh - 1);
    ctx.lineTo(x, by + bh + 9);
    ctx.lineTo(x + 7, by + bh - 1);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, by + bh * 0.5 + 0.5);
    ctx.restore();
  }

  // Modes: 'severe' | 'mild' | 'resting' | 'recovering' | 'healthy' | 'stilt' | 'kick' | 'relapse'
  function drawCow(ctx, spec, cx, cy, scale, time, opts) {
    opts = opts || {};
    var mode = opts.mode || 'severe';
    var facing = opts.facing != null ? opts.facing : 1;
    var hasBoot = !!opts.hasBoot;
    var highlight = !!opts.selected;

    var bodyBob = 0;
    var bodyTilt = 0;
    var headNod = 0;
    var legFL = 0, legFR = 0, legBL = 0, legBR = 0;
    var liftHurtLeg = 0;
    var isLying = false;
    var stiltHeight = mode === 'stilt' ? 20 : 0;

    if (mode === 'severe' || mode === 'relapse') {
      var limpWave = Math.sin(time * 4.4);
      liftHurtLeg = 0.65 + 0.35 * Math.sin(time * 5.8);
      bodyBob = Math.abs(limpWave) * 2.5;
      bodyTilt = -0.055 - 0.025 * Math.sin(time * 4.4);
      headNod = 0.14 + 0.04 * Math.sin(time * 3.1);
      legBL = Math.sin(time * 2.1) * 0.06;
      legBR = -legBL;
    } else if (mode === 'mild') {
      var slow = time * 2.6;
      bodyBob = Math.abs(Math.sin(slow)) * 3;
      bodyTilt = Math.sin(slow) * 0.025;
      headNod = 0.15 + 0.04 * Math.sin(slow * 0.8);
      legFL = Math.sin(slow) * 0.22;
      legBR = Math.sin(slow) * 0.22;
      legFR = -Math.sin(slow) * 0.12;
      legBL = -Math.sin(slow) * 0.22;
      liftHurtLeg = 0.16;
    } else if (mode === 'resting') {
      isLying = true;
      bodyBob = Math.sin(time * 2.2) * 1.8;
      headNod = Math.sin(time * 2.0) * 0.04 + Math.sin(time * 12) * 0.04;
    } else if (mode === 'recovering') {
      var steady = time * 4.4;
      bodyBob = Math.abs(Math.sin(steady)) * 4;
      bodyTilt = Math.sin(steady) * 0.02;
      headNod = -0.04 + Math.sin(steady * 0.5) * 0.04;
      legFL = Math.sin(steady) * 0.34;
      legBR = Math.sin(steady) * 0.34;
      legFR = -Math.sin(steady) * 0.34;
      legBL = -Math.sin(steady) * 0.34;
    } else if (mode === 'stilt') {
      // Hilarious wobbling stilt walk!
      var wob = time * 5.6;
      bodyBob = 16 + Math.abs(Math.sin(wob)) * 12;
      bodyTilt = Math.sin(wob) * 0.16;
      headNod = -0.08 + Math.sin(wob * 2) * 0.08;
      legFL = Math.sin(wob) * 0.42;
      legBR = Math.sin(wob) * 0.32;
      legFR = -Math.sin(wob) * 0.45;
      legBL = -Math.sin(wob) * 0.32;
    } else if (mode === 'kick') {
      // Comical kick pose sending toolbox flying!
      bodyBob = 4 + Math.abs(Math.sin(time * 8)) * 4;
      bodyTilt = -0.14;
      headNod = -0.10;
      legFR = -0.85 - Math.sin(time * 12) * 0.18;
      legFL = 0.15;
      legBL = -0.18;
      legBR = 0.12;
    } else if (mode === 'block_fly') {
      // Cow steps forward and wet wooden block pops flying out!
      var stepCycle = time * 4.8;
      bodyBob = Math.abs(Math.sin(stepCycle)) * 6;
      bodyTilt = Math.sin(stepCycle) * 0.06;
      headNod = -0.08;
      legFL = Math.sin(stepCycle) * 0.36;
      legBR = Math.sin(stepCycle) * 0.30;
      legFR = -0.45 - Math.sin(stepCycle) * 0.25;
      legBL = -Math.sin(stepCycle) * 0.30;
    } else {
      var happy = time * 7.0;
      bodyBob = Math.abs(Math.sin(happy)) * 8;
      bodyTilt = Math.sin(happy) * 0.05;
      headNod = -0.06 + Math.sin(happy * 0.6) * 0.06;
      legFL = Math.sin(happy) * 0.50;
      legBR = Math.sin(happy) * 0.46;
      legFR = -Math.sin(happy) * 0.50;
      legBL = -Math.sin(happy) * 0.46;
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Shadow
    ctx.fillStyle = highlight ? 'rgba(255, 224, 118, 0.42)' : 'rgba(54, 96, 36, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 56, isLying ? 78 : 66, isLying ? 20 : 15, 0, 0, Math.PI * 2);
    ctx.fill();
    if (highlight) {
      ctx.strokeStyle = '#FFF5B8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 56, isLying ? 80 : 68, isLying ? 22 : 17, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.scale(facing, 1);
    var baseY = isLying ? 22 : 0;
    ctx.translate(0, baseY - bodyBob);
    ctx.rotate(bodyTilt);

    var drawLeg = function (lx, ly, angle, isFrontRight, isBack) {
      ctx.save();
      ctx.translate(lx, ly);
      if (isLying) {
        ctx.rotate(isFrontRight ? -0.65 : (isBack ? 0.95 : -0.95));
      } else if (isFrontRight && liftHurtLeg > 0.05) {
        ctx.translate(0, -14 * liftHurtLeg);
        ctx.rotate(-0.42 * liftHurtLeg + Math.sin(time * 18) * 0.04 * liftHurtLeg);
      } else {
        ctx.rotate(angle);
      }

      NS.Utils.fillRoundRect(ctx, -9, 0, 18, 36, 8, isBack ? '#E6DFD5' : spec.baseColor);
      NS.Utils.strokeRoundRect(ctx, -9, 0, 18, 36, 8, '#5B4636', 2.4);

      if (mode === 'stilt' && !isBack) {
        // Tall funny wooden platform stilts!
        NS.Utils.fillRoundRect(ctx, -11, 30, 22, 10, 4, '#5E4B3E');
        NS.Utils.fillRoundRect(ctx, -12, 38, 24, stiltHeight, 5, '#DF9F58');
        NS.Utils.strokeRoundRect(ctx, -12, 38, 24, stiltHeight, 5, '#7A4A1D', 2.2);
      } else if (isFrontRight && hasBoot) {
        NS.Utils.fillRoundRect(ctx, -11, 20, 22, 22, 7, spec.bandageColor);
        NS.Utils.strokeRoundRect(ctx, -11, 20, 22, 22, 7, '#5B4636', 2.2);
        ctx.fillStyle = spec.bandageAccent;
        ctx.fillRect(-10, 27, 20, 4);
      } else {
        var hoofFill = (isFrontRight && (mode === 'severe' || mode === 'relapse')) ? '#8F6A4A' : '#5E4B3E';
        NS.Utils.fillRoundRect(ctx, -10, 30, 20, 12, 5, hoofFill);
        NS.Utils.strokeRoundRect(ctx, -10, 30, 20, 12, 5, '#463528', 2.2);

        if (isFrontRight && mode === 'relapse') {
          // Cute cartoon pulsing relapse bubble!
          var bp = 0.5 + 0.5 * Math.sin(time * 9);
          ctx.fillStyle = '#FCE08A';
          ctx.strokeStyle = '#C97B22';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(8, 36, 6 + bp * 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (isFrontRight && (mode === 'severe' || mode === 'mild')) {
          var pulse = 0.5 + 0.5 * Math.sin(time * 7);
          ctx.strokeStyle = 'rgba(255, 118, 86, ' + (0.45 + 0.4 * pulse) + ')';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 36, 15 + pulse * 4, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    drawLeg(-36, 16, legBL, false, true);
    drawLeg(22, 16, legFL, false, true);

    // Tail
    var tailWag = Math.sin(time * (mode === 'healthy' ? 9 : 3.5)) * 0.25;
    ctx.save();
    ctx.translate(-56, -6);
    ctx.rotate(tailWag);
    ctx.strokeStyle = '#5B4636';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-18, 12, -12, 28);
    ctx.stroke();
    ctx.fillStyle = spec.spotColor;
    ctx.beginPath();
    ctx.ellipse(-12, 32, 6, 9, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Body
    ctx.fillStyle = spec.baseColor;
    ctx.beginPath();
    ctx.ellipse(-6, 0, 56, 36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Coat patches
    ctx.fillStyle = spec.spotColor;
    if (spec.coatType === 'holstein') {
      ctx.beginPath(); ctx.ellipse(-28, -10, 18, 13, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(10, -14, 15, 11, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-8, 14, 14, 9, 0.1, 0, Math.PI * 2); ctx.fill();
    } else if (spec.coatType === 'jersey') {
      ctx.beginPath(); ctx.ellipse(-24, -12, 24, 12, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F7D9B4';
      ctx.beginPath(); ctx.ellipse(-4, 18, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
    } else if (spec.coatType === 'brown') {
      ctx.beginPath(); ctx.ellipse(-22, -14, 26, 12, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#C9A489';
      ctx.beginPath(); ctx.ellipse(-6, 18, 32, 10, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(-30, -6, 15, 12, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(4, 10, 14, 10, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(16, -12, 11, 8, -0.1, 0, Math.PI * 2); ctx.fill();
    }

    ctx.strokeStyle = '#5B4636';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-6, 0, 56, 36, 0, 0, Math.PI * 2);
    ctx.stroke();

    drawLeg(-22, 18, legBR, false, false);
    drawLeg(32, 18, legFR, true, false);

    // Collar + bell
    ctx.strokeStyle = spec.collarColor;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(34, -14);
    ctx.quadraticCurveTo(44, 2, 34, 16);
    ctx.stroke();
    ctx.fillStyle = '#FFD34E';
    ctx.strokeStyle = '#B87D14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(41, 14, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.save();
    ctx.translate(46, -16);
    ctx.rotate(headNod);

    // Horns
    ctx.fillStyle = spec.hornColor;
    ctx.strokeStyle = '#5B4636';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, -24); ctx.quadraticCurveTo(-20, -40, -6, -42); ctx.quadraticCurveTo(-4, -32, -2, -26);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -24); ctx.quadraticCurveTo(22, -38, 12, -43); ctx.quadraticCurveTo(6, -33, 2, -26);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Ears
    var earWiggle = Math.sin(time * 3.8) * 0.08;
    ctx.save();
    ctx.translate(-22, -16); ctx.rotate(-0.35 + earWiggle);
    ctx.fillStyle = spec.baseColor;
    ctx.beginPath(); ctx.ellipse(-10, 0, 14, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = spec.earInner;
    ctx.beginPath(); ctx.ellipse(-10, 1, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(18, -16); ctx.rotate(0.35 - earWiggle);
    ctx.fillStyle = spec.spotColor;
    ctx.beginPath(); ctx.ellipse(10, 0, 14, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = spec.earInner;
    ctx.beginPath(); ctx.ellipse(10, 1, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Face
    ctx.fillStyle = spec.baseColor;
    ctx.beginPath(); ctx.ellipse(0, -4, 27, 25, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = spec.spotColor;
    ctx.beginPath(); ctx.ellipse(10, -14, 12, 10, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5B4636';
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.ellipse(0, -4, 27, 25, 0, 0, Math.PI * 2); ctx.stroke();

    // Snout
    ctx.fillStyle = spec.muzzleColor;
    ctx.beginPath(); ctx.ellipse(4, 12, 23, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5B4636';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#9D6A68';
    ctx.beginPath(); ctx.ellipse(-4, 10, 3.2, 4.2, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(12, 10, 3.2, 4.2, 0.25, 0, Math.PI * 2); ctx.fill();

    // Mouth
    ctx.strokeStyle = '#6D4842';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (mode === 'severe' || mode === 'relapse' || mode === 'kick') {
      ctx.arc(4, 21, 5, Math.PI * 1.15, Math.PI * 1.85);
    } else if (mode === 'stilt') {
      ctx.ellipse(4, 19, 4, 3, 0, 0, Math.PI * 2);
    } else if (mode === 'mild') {
      ctx.moveTo(-1, 19); ctx.lineTo(9, 19);
    } else {
      ctx.arc(4, 16, 6, Math.PI * 0.15, Math.PI * 0.85);
    }
    ctx.stroke();

    // Eyes
    var blink = (time % 4.2) > 4.06;
    if (mode === 'healthy' || mode === 'resting') {
      ctx.strokeStyle = '#3E2D20';
      ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(-8, -6, 5, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      ctx.beginPath(); ctx.arc(12, -6, 5, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 134, 158, 0.45)';
      ctx.beginPath(); ctx.ellipse(-16, 2, 5.5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(20, 2, 5.5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    } else if (mode === 'stilt') {
      // Wide bewildered dizzy cartoon eyes
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#3E2D20';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-8, -7, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(12, -7, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3E2D20';
      ctx.beginPath(); ctx.arc(-8 + Math.sin(time * 6) * 2, -7, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(12 - Math.sin(time * 6) * 2, -7, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (blink) {
      ctx.strokeStyle = '#3E2D20';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-12, -7); ctx.lineTo(-4, -7); ctx.moveTo(8, -7); ctx.lineTo(16, -7); ctx.stroke();
    } else {
      ctx.fillStyle = '#3E2D20';
      ctx.beginPath(); ctx.arc(-8, -7, 4.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(12, -7, 4.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(-9.5, -8.8, 1.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(10.5, -8.8, 1.7, 0, Math.PI * 2); ctx.fill();
      if (mode === 'severe' || mode === 'relapse' || mode === 'kick') {
        ctx.strokeStyle = '#5B4636';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(-5, -16); ctx.moveTo(18, -14); ctx.lineTo(9, -16); ctx.stroke();
        var dropY = -16 + ((time * 18) % 10);
        ctx.fillStyle = '#7ED6FF';
        ctx.beginPath(); ctx.arc(-22, dropY, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    ctx.restore(); // end head
    ctx.restore(); // end cow

    // Extra comedy effects: floating ??? for stilt cow, flying toolbox for kick!
    if (mode === 'stilt') {
      ctx.save();
      ctx.font = '600 ' + Math.round(18 * scale) + 'px ' + NS.FONT_FAMILY;
      ctx.fillStyle = '#E07A18';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      for (var q = 0; q < 3; q++) {
        var qx = cx + (-36 + q * 36) * scale;
        var qy = cy - (56 + Math.sin(time * 6 + q * 1.4) * 10) * scale;
        ctx.strokeText('?', qx, qy);
        ctx.fillText('?', qx, qy);
      }
      ctx.restore();
    } else if (mode === 'kick') {
      // Spinning comic red toolbox launched into the air!
      var kt = (time * 0.9) % 1;
      var tx = cx + (62 + kt * 72) * scale;
      var ty = cy + (10 - Math.sin(kt * Math.PI) * 110) * scale;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(time * 9);
      NS.Utils.fillRoundRect(ctx, -18 * scale, -12 * scale, 36 * scale, 24 * scale, 5, '#E85D4A');
      NS.Utils.strokeRoundRect(ctx, -18 * scale, -12 * scale, 36 * scale, 24 * scale, 5, '#78261C', 2.2);
      ctx.fillStyle = '#FFD34E';
      ctx.fillRect(-5 * scale, -3 * scale, 10 * scale, 6 * scale);
      ctx.restore();
    } else if (mode === 'block_fly') {
      // Spinning wooden elevation block popping off wet hoof with "啪!"
      var bt = (time * 0.85) % 1;
      var bx = cx + (46 + bt * 92) * scale;
      var by = cy + (26 - Math.sin(bt * Math.PI) * 120) * scale;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(time * 11);
      NS.Utils.fillRoundRect(ctx, -16 * scale, -10 * scale, 32 * scale, 20 * scale, 6, '#DF9F58');
      NS.Utils.strokeRoundRect(ctx, -16 * scale, -10 * scale, 32 * scale, 20 * scale, 6, '#6E421B', 2.2);
      ctx.restore();
      if (bt < 0.35) {
        ctx.save();
        ctx.font = '600 ' + Math.round(16 * scale) + 'px ' + NS.FONT_FAMILY;
        ctx.fillStyle = '#2F82C4';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.strokeText('啪!', cx + 58 * scale, cy + 20 * scale);
        ctx.fillText('啪!', cx + 58 * scale, cy + 20 * scale);
        ctx.restore();
      }
    } else if (mode === 'healthy' && opts.showHearts !== false) {
      for (var hIdx = 0; hIdx < 2; hIdx++) {
        var phase = (time * 0.75 + hIdx * 0.5) % 1;
        var hx = cx + (hIdx === 0 ? -36 : 44) * scale + Math.sin(time * 3 + hIdx) * 8;
        var hy = cy - (36 + phase * 46) * scale;
        ctx.save();
        ctx.globalAlpha = Math.sin(phase * Math.PI);
        var heartImg = opts.assets ? opts.assets.get('icon_heart') : null;
        if (heartImg) {
          var hs = 20 * scale;
          ctx.drawImage(heartImg, hx - hs * 0.5, hy - hs * 0.5, hs, hs);
        }
        ctx.restore();
      }
    }
  }

  function drawHoofCompareThumb(ctx, cx, cy, r, isAfter, isPerfect) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = !isAfter ? '#F7EFE4' : (isPerfect ? '#EBFBF2' : '#FFF4E8');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = !isAfter ? '#D5B895' : (isPerfect ? '#68CA92' : '#E89B62');
    ctx.lineWidth = 2.4;
    ctx.stroke();

    var s = r * 0.015;
    ctx.scale(s, s);
    ctx.fillStyle = !isAfter ? '#DEC074' : (isPerfect ? '#FFE1E4' : '#F2D6B8');
    ctx.strokeStyle = '#6A4E3B';
    ctx.lineWidth = 3.5;

    ctx.beginPath(); ctx.ellipse(-18, 2, 16, 30, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(18, 2, 16, 30, 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    if (!isAfter) {
      ctx.fillStyle = '#7A5438';
      ctx.beginPath(); ctx.ellipse(-14, 8, 13, 11, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(14, -4, 14, 12, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8F9AA6';
      ctx.beginPath(); ctx.arc(16, 12, 6, 0, Math.PI * 2); ctx.fill();
    } else if (isPerfect) {
      // Wooden block on left + rosy pink clean claw on right!
      NS.Utils.fillRoundRect(ctx, -31, -18, 26, 40, 8, '#DF9F58');
      NS.Utils.strokeRoundRect(ctx, -31, -18, 26, 40, 8, '#7A4A1D', 2.4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath(); ctx.ellipse(14, -8, 5, 11, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFD154';
      ctx.beginPath(); ctx.arc(32, -18, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#F28B72';
      ctx.beginPath(); ctx.arc(16, 6, 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  NS.CowRenderer = {
    drawPastureBackground: drawPastureBackground,
    drawSpeechBubble: drawSpeechBubble,
    drawCow: drawCow,
    drawHoofCompareThumb: drawHoofCompareThumb
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
