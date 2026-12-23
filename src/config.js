(function (root) {
  'use strict';

  var NS = root.PastureHoof = root.PastureHoof || {};

  NS.FONT_FAMILY = '"PastureSC", "PingFang SC", "Microsoft YaHei", sans-serif';

  NS.COLORS = {
    ink: '#3E2D20',
    inkSoft: '#6E5745',
    cream: '#FFFDF6',
    creamWarm: '#FFF5E1',
    cardBorder: '#EBD3B0',
    fenceLight: '#E8B87E',
    fenceDark: '#B87D44',
    primary: '#FF8A4C',
    primaryDark: '#D96429',
    mint: '#48C296',
    mintDark: '#2F9470',
    sky: '#56B8F5',
    skyDark: '#338AC8',
    rose: '#FF7EA5',
    roseDark: '#D14F78',
    gold: '#F6B93B',
    goldDark: '#C98718',
    purple: '#947AE8',
    purpleDark: '#6A52BA',
    warnBg: '#FFF0E6',
    warnText: '#D95D39',
    okBg: '#E6FAEF',
    okText: '#2A915B',
    careBg: '#EAF5FF',
    careText: '#2C7AB8',
    reworkBg: '#FFF3E0',
    reworkText: '#C96A1B'
  };

  NS.COW_SPECS = [
    {
      id: 'xiaohua',
      name: '小花',
      breed: '荷斯坦奶牛',
      coatType: 'holstein',
      baseColor: '#FFFDF8',
      spotColor: '#3B3432',
      muzzleColor: '#FFC9CE',
      hornColor: '#F3DFB6',
      earInner: '#FFAAB5',
      collarColor: '#FF7062',
      bandageColor: '#FF9BB8',
      bandageAccent: '#FFFFFF',
      feedBubble: '蹄子痛痛…不敢踩地'
    },
    {
      id: 'jiaotang',
      name: '焦糖',
      breed: '焦糖娟姗奶牛',
      coatType: 'jersey',
      baseColor: '#E9B982',
      spotColor: '#C5864D',
      muzzleColor: '#FBE0CE',
      hornColor: '#EFE0BF',
      earInner: '#F6B0A8',
      collarColor: '#56B8F5',
      bandageColor: '#7ED6DF',
      bandageAccent: '#FFF7D6',
      feedBubble: '一瘸一拐…走不动啦'
    },
    {
      id: 'xueqiu',
      name: '雪球',
      breed: '奶油斑点奶牛',
      coatType: 'cream',
      baseColor: '#FFF6E8',
      spotColor: '#B88968',
      muzzleColor: '#FFD5CF',
      hornColor: '#F4E5C8',
      earInner: '#FFB6B0',
      collarColor: '#78C868',
      bandageColor: '#B8A6FF',
      bandageAccent: '#FFFDF6',
      feedBubble: '蹄底发胀…帮我查查'
    },
    {
      id: 'keke',
      name: '可可',
      breed: '瑞士褐牛',
      coatType: 'brown',
      baseColor: '#9C7358',
      spotColor: '#6D4C37',
      muzzleColor: '#E8C5B4',
      hornColor: '#EFE3CA',
      earInner: '#E5A49B',
      collarColor: '#F6B93B',
      bandageColor: '#FFBE76',
      bandageAccent: '#FFFDF6',
      feedBubble: '脚底刺痛…快牵我去修蹄'
    }
  ];

  // 4 Authentic Veterinary Anatomical Lesion Archetypes (Dutch 5-Step Method)
  NS.LESION_TYPES = {
    white_line: {
      id: 'white_line',
      name: '白线脓肿',
      hasPus: true,
      canOverDig: false,
      thresholds: [48, 32],
      clue: '外侧白线见细小黑线，打薄开窗排脓并清净空壳',
      shortTag: '外侧白线黑线'
    },
    sole_ulcer: {
      id: 'sole_ulcer',
      name: '蹄底溃疡',
      hasPus: false,
      canOverDig: true,
      thresholds: [],
      clue: '后内侧中央见暗黄淤斑，清净松动边缘+健趾垫高（不可深挖）',
      shortTag: '后内侧淤斑溃疡'
    },
    foreign_body: {
      id: 'foreign_body',
      name: '异物嵌石脓肿',
      hasPus: true,
      canOverDig: false,
      thresholds: [48, 32],
      clue: '承重区嵌有尖石异物，先撬钩取出再顺孔削薄排脓',
      shortTag: '承重区嵌石刺入'
    },
    double_sole: {
      id: 'double_sole',
      name: '双层假底',
      hasPus: true,
      canOverDig: false,
      thresholds: [50, 34],
      clue: '中后部大面积夹层分离，削开硬壳排积液并彻底修平假底',
      shortTag: '中后部双层假底'
    }
  };

  // 8 Free-Order Tools ("Cake-Style" open workbench, NEVER locked!)
  NS.TOOLS = [
    {
      id: 'tester',
      name: '检蹄钳',
      shortName: '检蹄钳',
      icon: 'tool_tester',
      color: '#886CE2',
      desc: '点按蹄面测痛点，按到隐藏病灶时奶牛抖腿并冒痛觉波纹'
    },
    {
      id: 'grinder',
      name: '电动打磨机',
      shortName: '电磨机',
      icon: 'tool_grinder',
      color: '#46A4EC',
      desc: '温和匀速大面积打薄；碰未拔嵌石冒火星，薄区硬磨易穿真皮'
    },
    {
      id: 'knife',
      name: '弯头修蹄刀',
      shortName: '弯头刀',
      icon: 'tool_knife',
      color: '#E87358',
      desc: '精细削薄、内侧掏浅C槽、开窗流脓并修平周围空壳死皮'
    },
    {
      id: 'nipper',
      name: '撬钩/修蹄钳',
      shortName: '撬钩钳',
      icon: 'tool_nipper',
      color: '#E39A42',
      desc: '点按或划过撬出嵌石异物，修剪过长发黄蹄尖'
    },
    {
      id: 'spray',
      name: '喷雾+棉球',
      shortName: '洗消毒',
      icon: 'tool_spray',
      color: '#42BD92',
      desc: '划过直接吸走滑落脓滴与湿痕，并对创面冲洗消毒杀菌'
    },
    {
      id: 'heatgun',
      name: '热风枪烘干',
      shortName: '热风枪',
      icon: 'tool_heatgun',
      color: '#F28B3B',
      desc: '吹干蹄面水分使健趾干燥粗糙，确保后续粘木块牢固不飞脱'
    },
    {
      id: 'block',
      name: '增高木块+胶',
      shortName: '粘木块',
      icon: 'tool_block',
      color: '#B67B3E',
      desc: '点左/右趾粘贴垫高（正确：先烘干健趾，再粘在健趾减压）'
    },
    {
      id: 'bandage',
      name: '药粉+自粘绷带',
      shortName: '上药包',
      icon: 'tool_bandage',
      color: '#EA78A4',
      desc: '沿患趾拖动撒入抗菌药粉并缠绕透气自粘保护绷带'
    }
  ];

  // 6 Collectible Multi-Endings + 3-Stage Accelerated Pasture Recovery (Day 1 -> Day 3 -> Week 4)
  NS.ENDINGS = {
    master_splus: {
      id: 'master_splus',
      order: 1,
      grade: 'S+',
      title: '荷兰五步法大师',
      subtitle: '完美治愈结局',
      isPerfect: true,
      color: '#2A915B',
      bgColor: '#E8FAF0',
      borderColor: '#76D19E',
      unlockHint: '精准定位患趾、控厚 6-8mm 零磨穿、清净空壳消毒上药，先烘干健趾再粘木块',
      comment: '严格遵循荷兰五步修蹄法！厚度精准、创面清净、健趾烘干粘块稳如泰山，4 周彻底康复！',
      stages: [
        { label: '术后第 1 天 · 静养观察', mode: 'resting', bubble: '木块粘得好稳，患趾悬空好舒服～', note: '喂草喝水观察步态，健趾增高木块牢牢承重，小牛安稳吃草。' },
        { label: '术后第 3 天 · 复查拆绷带', mode: 'recovering', bubble: '拆开绷带啦，创面干爽收口咯！', note: '点按拆掉透气绷带：病灶干燥粉嫩、边缘平滑无红肿。' },
        { label: '术后第 4 周 · 拆木块痊愈', mode: 'healthy', bubble: '拆掉木块啦！两脚平衡撒欢奔跑♥', note: '拆除健趾木块后双趾平衡着地，健康值 100% 满格！' }
      ]
    },
    block_flew: {
      id: 'block_flew',
      order: 2,
      grade: 'A-',
      title: '木块飞了',
      subtitle: '顺序翻车结局',
      isPerfect: false,
      color: '#2F82C4',
      bgColor: '#EBF5FF',
      borderColor: '#88C4F5',
      unlockHint: '没用热风枪烘干健趾就湿着直接粘木块，回牧场刚走两步木块“啪”飞出去',
      comment: '湿漉漉的表面胶水粘不牢呀！刚走两步增高木块就“啪”地原地起飞，记得先用热风枪烘干！',
      stages: [
        { label: '术后第 1 天 · 刚走两步', mode: 'block_fly', bubble: '啪！我的木块怎么飞出去啦？！', note: '健趾未烘干导致速干胶脱胶，小牛刚迈步木块直接弹飞！' },
        { label: '术后第 3 天 · 失去减压', mode: 'mild', bubble: '没有木块垫高，走路还是有点酸…', note: '复查拆绷带时发现患趾重新受压，需要回去烘干补粘木块。' },
        { label: '术后第 4 周 · 返工提醒', mode: 'mild', bubble: '下次一定先用热风枪吹干再粘胶！', note: '牢记顺序：热风枪吹干健趾 → 再粘增高木块！' }
      ]
    },
    stilt_cow: {
      id: 'stilt_cow',
      order: 3,
      grade: 'B+',
      title: '踩高跷的牛',
      subtitle: '操作搞笑结局',
      isPerfect: false,
      color: '#C8781C',
      bgColor: '#FFF6E3',
      borderColor: '#F2C068',
      unlockHint: '把增高木块粘到了患趾上，或左右两只脚趾都粘了增高木块',
      comment: '一摇一摆走出了牧场高跷杂技秀！记住：木块只能粘在健趾上帮患趾悬空减压哦～',
      stages: [
        { label: '术后第 1 天 · 摇摆起步', mode: 'stilt', bubble: '？？？我怎么踩上高跷了？', note: '木块贴错脚趾，小牛一摇一摆满头问号走猫步。' },
        { label: '术后第 3 天 · 牧场巡演', mode: 'stilt', bubble: '哒哒哒…根本停不下来呀！', note: '复查拆绷带时小牛依然踩着木块摇摇晃晃。' },
        { label: '术后第 4 周 · 拆跷返工', mode: 'stilt', bubble: '快帮我拆掉高跷重新贴健趾吧！', note: '喜提「牧场高跷喜剧之王」，牵回修蹄架返工吧！' }
      ]
    },
    abscess_relapse: {
      id: 'abscess_relapse',
      order: 4,
      grade: 'B',
      title: '脓包复发',
      subtitle: '清创不全结局',
      isPerfect: false,
      color: '#D46238',
      bgColor: '#FFF0E8',
      borderColor: '#F2A384',
      unlockHint: '未彻底排脓、残留悬空空壳死皮、未吸干消毒或未上药包扎就放回',
      comment: '术后第 3 天拆开绷带时创面又鼓包复发啦！空壳死皮修净、吸干湿痕并消毒缺一不可！',
      stages: [
        { label: '术后第 1 天 · 隐患暗藏', mode: 'mild', bubble: '包好绷带了，但里面还是闷闷的…', note: '表面看似包扎完毕，深层空壳或残液还在悄悄发酵。' },
        { label: '术后第 3 天 · 拆带复发', mode: 'relapse', bubble: '哎呀！拆开绷带又鼓包复发了！', note: '中期复查拆绷带发现病灶鼓包，必须牵回彻底清创！' },
        { label: '术后第 4 周 · 等待返工', mode: 'severe', bubble: '医生快牵我回去修净空壳吧…', note: '按下方诊断记录逐项补齐，即可稳拿 S+！' }
      ]
    },
    dermis_maniac: {
      id: 'dermis_maniac',
      order: 5,
      grade: 'C',
      title: '电动狂魔',
      subtitle: '磨穿真皮结局',
      isPerfect: false,
      color: '#D1455A',
      bgColor: '#FFEBF0',
      borderColor: '#F298A8',
      unlockHint: '在薄区用打磨机狂磨或深挖溃疡，磨穿进入 L1 真皮层（<6mm）',
      comment: '打磨机下手太猛磨穿真皮层啦！小牛委屈踢飞工具箱，幸好老兽医火速急诊救场！',
      stages: [
        { label: '术后第 1 天 · 踢飞工具箱', mode: 'kick', bubble: '太薄了发软好敏感！踢飞电磨！', note: '磨穿真皮触发小牛委屈暴走，一脚把工具箱踢上天！' },
        { label: '术后第 3 天 · 兽医急诊', mode: 'resting', bubble: '老兽医帮我敷了厚厚舒缓护垫…', note: '牧场兽医紧急救场包扎，小牛委屈巴巴休养中。' },
        { label: '术后第 4 周 · 重学控厚', mode: 'mild', bubble: '下次控在 6-8mm 嫩白层就好啦！', note: '薄区请切弯头修蹄刀轻修，牵回雪耻吧！' }
      ]
    },
    slacked_off: {
      id: 'slacked_off',
      order: 6,
      grade: 'D',
      title: '修了个寂寞',
      subtitle: '漏诊糊弄结局',
      isPerfect: false,
      color: '#6C6478',
      bgColor: '#F3F0F8',
      borderColor: '#C5BBD4',
      unlockHint: '只把健趾磨得锃亮却没处理患趾，或直接点完成放回牧场',
      comment: '只把好脚趾磨得亮晶晶，真正的患趾却压根没碰！小牛原地瘸腿叹气：我白来一趟？',
      stages: [
        { label: '术后第 1 天 · 原地叹气', mode: 'severe', bubble: '嗯？我痛的那边好像没修过…', note: '小牛低头端详原封不动的患趾，长叹一口气。' },
        { label: '术后第 3 天 · 依旧跛行', mode: 'severe', bubble: '我好像白上了一趟修蹄架…', note: '复查发现患趾依旧厚泥缠身、跛行抬脚。' },
        { label: '术后第 4 周 · 重新检蹄', mode: 'severe', bubble: '先用检蹄钳按一按找痛点吧！', note: '提示：先用检蹄钳测痛点，再针对患趾细心打薄！' }
      ]
    }
  };

  NS.ENDING_LIST = [
    NS.ENDINGS.master_splus,
    NS.ENDINGS.block_flew,
    NS.ENDINGS.stilt_cow,
    NS.ENDINGS.abscess_relapse,
    NS.ENDINGS.dermis_maniac,
    NS.ENDINGS.slacked_off
  ];
})(typeof globalThis !== 'undefined' ? globalThis : window);
