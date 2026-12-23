(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  // Dutch 5-Step 6-Ending Operation Evaluation Engine:
  // 1. dermis_maniac (🚨 电动狂魔 - overground <16 / <6mm dermis or dug ulcer core)
  // 2. stilt_cow     (👠 踩高跷的牛 - block glued on sick claw or both claws)
  // 3. slacked_off   (🤷 修了个寂寞 - barely touched sick claw)
  // 4. abscess_relapse (🫧 脓包复发 - un-drained / hollow rim left / un-disinfected / unbandaged / stones left)
  // 5. block_flew    (💨 木块飞了 - right claw block glued WITHOUT drying healthy claw with Heat Gun first!)
  // 6. master_splus  (🏆 荷兰五步法大师 - S+ perfection!)
  function evaluate(field, caseData, elapsedSec) {
    var stats = {
      left: { sum: 0, cnt: 0, worked: 0, overground: 0 },
      right: { sum: 0, cnt: 0, worked: 0, overground: 0 }
    };

    var rimTotal = 0, rimClean = 0;
    var coreTotal = 0, coreDisinfected = 0;

    var sides = ['left', 'right'];
    for (var s = 0; s < sides.length; s++) {
      var sk = sides[s];
      var g = field.grids[sk];
      var st = stats[sk];
      for (var i = 0; i < g.mask.length; i++) {
        if (!g.mask[i]) continue;
        var th = g.thickness[i];
        st.sum += th;
        st.cnt++;
        if (g.initThickness[i] - th >= 14) st.worked++;
        if (th < 16) st.overground++;

        if (g.lesionRole[i] === 1) {
          coreTotal++;
          if (g.disinfected[i] >= 0.45) coreDisinfected++;
        } else if (g.lesionRole[i] === 2) {
          rimTotal++;
          if (th <= 32) rimClean++;
        }
      }
    }

    var leftAvg = stats.left.cnt > 0 ? stats.left.sum / stats.left.cnt : 80;
    var rightAvg = stats.right.cnt > 0 ? stats.right.sum / stats.right.cnt : 80;
    var leftWorkRatio = stats.left.cnt > 0 ? stats.left.worked / stats.left.cnt : 0;
    var rightWorkRatio = stats.right.cnt > 0 ? stats.right.worked / stats.right.cnt : 0;
    var totalOverground = stats.left.overground + stats.right.overground;

    // Check lesions drainage / exposure
    var allLesionsHandled = true;
    var anyLesionTouched = false;
    for (var li = 0; li < field.lesions.length; li++) {
      var les = field.lesions[li];
      if (les.exposed || les.drainedCount > 0) anyLesionTouched = true;
      if (les.hasPus) {
        if (les.drainedCount < 1) allLesionsHandled = false;
      } else {
        if (!les.exposed) allLesionsHandled = false;
      }
    }

    var stonesLeft = 0;
    for (var si = 0; si < field.stones.length; si++) {
      if (!field.stones[si].removed) stonesLeft++;
    }

    var hollowCleanRatio = rimTotal > 0 ? rimClean / rimTotal : 1;
    var disinfectRatio = coreTotal > 0 ? coreDisinfected / coreTotal : 1;
    var wetRemaining = field.fluidSystem ? field.fluidSystem.getRemainingWetRatio() : 0;

    var isDual = caseData.lesionSide === 'both';
    var sickSide = caseData.lesionSide;
    var healthySide = sickSide === 'left' ? 'right' : 'left';

    var sickWorkRatio = isDual
      ? Math.min(leftWorkRatio, rightWorkRatio)
      : (sickSide === 'left' ? leftWorkRatio : rightWorkRatio);

    var sickBandaged = isDual
      ? (field.bandageProgress.left >= 0.60 && field.bandageProgress.right >= 0.60)
      : (field.bandageProgress[sickSide] >= 0.60);

    var blockOnBoth = !!(field.blocks.left && field.blocks.right);
    var blockOnSick = isDual ? blockOnBoth : !!field.blocks[sickSide];
    var blockOnHealthyOnly = !isDual && !!field.blocks[healthySide] && !field.blocks[sickSide];
    var healthyBlockDryBonded = !isDual && blockOnHealthyOnly && !!field.blockBondedDry[healthySide];

    var metrics = {
      elapsedSec: Math.max(5, Math.round(elapsedSec || 0)),
      leftMm: NS.thicknessToMm(leftAvg).toFixed(1),
      rightMm: NS.thicknessToMm(rightAvg).toFixed(1),
      overgroundCells: totalOverground,
      dermisDamageCount: field.dermisDamageCount,
      allLesionsHandled: allLesionsHandled,
      hollowCleanRatio: hollowCleanRatio,
      disinfectRatio: disinfectRatio,
      wetRemaining: wetRemaining,
      stonesLeft: stonesLeft,
      sickBandaged: sickBandaged,
      blockOnHealthyOnly: blockOnHealthyOnly,
      healthyBlockDryBonded: healthyBlockDryBonded
    };

    // --- 6-Ending Priority Engine ---
    // 1. 🚨 电动狂魔 (Overground into L1 < 16 / < 6mm dermis or dug into ulcer!)
    if (field.dermisDamageCount >= 18 || totalOverground >= 20 || field.ulcerDugCount >= 8) {
      return {
        ending: NS.ENDINGS.dermis_maniac,
        diagnosis: field.ulcerDugCount >= 8
          ? '蹄底溃疡区严禁深挖！真皮创面受损，触发兽医急诊救场！'
          : '在薄区持续打磨磨穿了真皮红线（<6mm），奶牛委屈踢飞了工具箱！',
        metrics: metrics
      };
    }

    // 2. 👠 踩高跷的牛 (Glued wooden block onto sick claw or both claws!)
    if (blockOnBoth || (!isDual && blockOnSick)) {
      return {
        ending: NS.ENDINGS.stilt_cow,
        diagnosis: blockOnBoth
          ? '左右双趾都粘了增高木块，小牛直接原地踩上高跷！'
          : '增高木块误粘到了患趾（' + (sickSide === 'left' ? '左趾' : '右趾') + '）上，正确应粘在健趾减压！',
        metrics: metrics
      };
    }

    // 3. 🤷 修了个寂寞 (Barely worked on the sick claw at all)
    if (sickWorkRatio < 0.16 && !anyLesionTouched) {
      return {
        ending: NS.ENDINGS.slacked_off,
        diagnosis: isDual
          ? '双趾病变区几乎原封不动！请先用检蹄钳定位再逐层打薄。'
          : '真正的患趾（' + (sickSide === 'left' ? '左趾' : '右趾') + '）几乎没处理，小牛白来一趟修蹄架！',
        metrics: metrics
      };
    }

    // 4. 🫧 脓包复发 (Incomplete clinical debridement / hygiene / protection)
    var reasons = [];
    if (!allLesionsHandled) reasons.push(caseData.primaryName + '尚未打薄开窗处理到位');
    else {
      if (hollowCleanRatio < 0.56) reasons.push('周围发白悬空的「空壳死皮」未修平');
      if (disinfectRatio < 0.45 || wetRemaining > 0.35) reasons.push('滑落脓液湿痕未用喷雾棉球吸干消毒');
    }
    if (stonesLeft > 0) reasons.push('还有 ' + stonesLeft + ' 颗嵌石/异物未用撬钩拔出');
    if (leftAvg > 58 || rightAvg > 58) reasons.push('蹄底角质整体仍过厚（理想 6-8mm）');
    if (!sickBandaged) reasons.push('患趾未撒抗菌药粉并缠绕透气绷带');
    if (!isDual && !blockOnHealthyOnly) reasons.push('健趾（' + (healthySide === 'left' ? '左趾' : '右趾') + '）未粘增高木块减压');

    if (reasons.length > 0) {
      return {
        ending: NS.ENDINGS.abscess_relapse,
        diagnosis: '复发原因：' + reasons.slice(0, 2).join('；'),
        metrics: metrics
      };
    }

    // 5. 💨 木块飞了 (Glued block on the RIGHT healthy claw, but forgot Heat Gun drying first!)
    if (!isDual && blockOnHealthyOnly && !healthyBlockDryBonded) {
      return {
        ending: NS.ENDINGS.block_flew,
        diagnosis: '未先用「热风枪」烘干健趾就湿着粘木块，刚走两步速干胶脱落木块“啪”飞了！',
        metrics: metrics
      };
    }

    // 6. 🏆 荷兰五步法大师 (S+ Perfect!)
    return {
      ending: NS.ENDINGS.master_splus,
      diagnosis: isDual
        ? '高难双趾彩蛋完美通关！双侧控厚 6-8mm、排脓清壳消毒上药零失误！'
        : '荷兰五步法教科书级操作！控厚 ' + metrics.leftMm + '/' + metrics.rightMm + 'mm，健趾烘干粘块稳如泰山！',
      metrics: metrics
    };
  }

  NS.Evaluator = {
    evaluate: evaluate
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
