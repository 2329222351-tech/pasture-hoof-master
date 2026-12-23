(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  // Procedural Anatomical Case Generator (Dutch 5-Step Veterinary Edition)
  // - 85% single-claw lesion (random left/right), 15% dual-claw high-difficulty easter egg
  // - 4 authentic anatomical lesion archetypes with randomized coordinates & radii inside real hotzones:
  //   1. white_line (abaxial outer white-line border, ~2/3 back from toe tip)
  //   2. sole_ulcer (posterior 2/3 axial inner center)
  //   3. foreign_body (weight-bearing sole zone with embedded stone/thorn over puncture tract)
  //   4. double_sole (wide mid-posterior false-sole delamination pocket)
  var ARCHETYPE_IDS = ['white_line', 'sole_ulcer', 'foreign_body', 'double_sole'];

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function makeLesionDescriptor(side, typeId) {
    var cfg = NS.LESION_TYPES[typeId] || NS.LESION_TYPES.white_line;
    // Per-claw normalized coords: u in [-1, +1] (abaxial outer is -1 for left claw, +1 for right claw),
    // v in [-1, +1] (-1 = toe tip, +1 = heel)
    var outerSign = side === 'left' ? -1 : 1;
    var u, v, coreRu, coreRv, rimRu, rimRv;

    if (typeId === 'white_line') {
      // Abaxial white line junction, ~2/3 back from toe tip
      u = outerSign * randRange(0.54, 0.66);
      v = randRange(0.18, 0.34);
      coreRu = randRange(0.16, 0.21);
      coreRv = randRange(0.13, 0.17);
      rimRu = coreRu + 0.15;
      rimRv = coreRv + 0.14;
    } else if (typeId === 'sole_ulcer') {
      // Typical sole ulcer site: posterior 2/3, axial/inner center
      u = -outerSign * randRange(0.16, 0.30);
      v = randRange(0.22, 0.38);
      coreRu = randRange(0.20, 0.25);
      coreRv = randRange(0.14, 0.18);
      rimRu = coreRu + 0.16;
      rimRv = coreRv + 0.14;
    } else if (typeId === 'foreign_body') {
      // Weight-bearing central sole with puncture tract + embedded stone/thorn
      u = randRange(-0.22, 0.22);
      v = randRange(-0.14, 0.18);
      coreRu = randRange(0.15, 0.20);
      coreRv = randRange(0.12, 0.16);
      rimRu = coreRu + 0.14;
      rimRv = coreRv + 0.13;
    } else {
      // double_sole: broad mid-posterior separated false-sole flap
      u = randRange(-0.12, 0.12);
      v = randRange(0.08, 0.28);
      coreRu = randRange(0.28, 0.36);
      coreRv = randRange(0.20, 0.26);
      rimRu = coreRu + 0.20;
      rimRv = coreRv + 0.17;
    }

    return {
      side: side,
      typeId: typeId,
      name: cfg.name,
      hasPus: cfg.hasPus,
      canOverDig: cfg.canOverDig,
      thresholds: cfg.thresholds.slice(),
      u: u,
      v: v,
      coreRu: coreRu,
      coreRv: coreRv,
      rimRu: rimRu,
      rimRv: rimRv
    };
  }

  function generateCase(preferredTypeId, forceSide) {
    // 85% single-claw lesion (left/right 50-50), 15% dual-claw easter egg
    var lesionSide = forceSide;
    if (!lesionSide) {
      var roll = Math.random();
      if (roll < 0.15) {
        lesionSide = 'both';
      } else {
        lesionSide = Math.random() < 0.5 ? 'left' : 'right';
      }
    }

    var primaryType = preferredTypeId || ARCHETYPE_IDS[Math.floor(Math.random() * ARCHETYPE_IDS.length)];
    var lesions = [];

    if (lesionSide === 'both') {
      var secondType = ARCHETYPE_IDS[Math.floor(Math.random() * ARCHETYPE_IDS.length)];
      lesions.push(makeLesionDescriptor('left', primaryType));
      lesions.push(makeLesionDescriptor('right', secondType));
    } else {
      lesions.push(makeLesionDescriptor(lesionSide, primaryType));
    }

    // Build stones list (foreign_body always places a stone directly over the puncture site!)
    var stones = [];
    for (var i = 0; i < lesions.length; i++) {
      if (lesions[i].typeId === 'foreign_body') {
        stones.push({
          side: lesions[i].side,
          u: lesions[i].u,
          v: lesions[i].v,
          isThorn: Math.random() < 0.45,
          overLesion: true
        });
      }
    }
    // Add 1-2 extra random pasture pebbles on sole
    var extraCount = 1 + (Math.random() < 0.55 ? 1 : 0);
    for (var e = 0; e < extraCount; e++) {
      stones.push({
        side: e % 2 === 0 ? 'left' : 'right',
        u: randRange(-0.34, 0.34),
        v: randRange(-0.46, 0.44),
        isThorn: false,
        overLesion: false
      });
    }

    var primaryCfg = NS.LESION_TYPES[primaryType];
    var sideLabel = lesionSide === 'both' ? '双趾高难彩蛋' : '单边待检（需检蹄确认）';

    return {
      caseId: 'C' + Math.floor(1000 + Math.random() * 9000),
      lesionSide: lesionSide, // 'left' | 'right' | 'both'
      primaryType: primaryType,
      primaryName: primaryCfg.name,
      sideLabel: sideLabel,
      symptomHint: lesionSide === 'both'
        ? '双前蹄交替抬脚！疑似双趾病变高难病例'
        : '前蹄不敢承重，建议先用检蹄钳测痛点定位患趾',
      issues: lesionSide === 'both'
        ? ['双趾彩蛋', primaryCfg.name, 'L5厚泥壳']
        : ['待检患趾', primaryCfg.shortTag, '过长蹄尖'],
      mudBias: randRange(0.95, 1.12),
      tipOvergrown: true,
      lesions: lesions,
      stones: stones
    };
  }

  NS.CaseGenerator = {
    generateCase: generateCase
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
