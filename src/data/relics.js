// 公元 3026：电子垃圾考古馆 — 遗物档案、地层卡池、品相系统与特展羁绊

export const RARITY = {
  C:     { code: 'C',     rank: 'I',     label: 'COMMON',   cn: '常见遗物', tier: 1, holoType: 0, edgeColor: 0xcbd5e1, glowColor: 0x94a3b8, sparkle: 0.0,  foilIntensity: 0.08, incomeMult: 1.0,  colorHex: '#64748b' },
  R:     { code: 'R',     rank: 'II',    label: 'RARE',     cn: '稀缺标本', tier: 2, holoType: 1, edgeColor: 0x38bdf8, glowColor: 0x0ea5e9, sparkle: 0.25, foilIntensity: 0.42, incomeMult: 2.5,  colorHex: '#0284c7' },
  SR:    { code: 'SR',    rank: 'III',   label: 'FOIL',     cn: '全息典藏', tier: 3, holoType: 2, edgeColor: 0xc084fc, glowColor: 0xa855f7, sparkle: 0.65, foilIntensity: 0.82, incomeMult: 6.0,  colorHex: '#9333ea' },
  SSR:   { code: 'SSR',   rank: 'IV',    label: 'SPECIMEN', cn: '无框特藏', tier: 4, holoType: 4, edgeColor: 0xfffa00, glowColor: 0xeab308, sparkle: 0.95, foilIntensity: 1.05, incomeMult: 15.0, colorHex: '#ca8a04' },
  CR:    { code: 'CR',    rank: 'CROWN', label: 'CROWN',    cn: '镇馆金品', tier: 5, holoType: 5, edgeColor: 0xfacc15, glowColor: 0xf59e0b, sparkle: 1.30, foilIntensity: 1.30, incomeMult: 40.0, colorHex: '#b45309' }
};

// 重复抽到自动提升品相
export const CONDITION_GRADES = [
  { level: 1, minCount: 1,  code: 'G-1', name: '伊拉克战损',   mult: 1.0 },
  { level: 2, minCount: 2,  code: 'G-2', name: '叙利亚成色',   mult: 1.6 },
  { level: 3, minCount: 4,  code: 'G-3', name: '女生自用95新', mult: 2.4 },
  { level: 4, minCount: 7,  code: 'G-4', name: '盒说全充新',   mult: 3.6 },
  { level: 5, minCount: 12, code: 'G-5', name: '绝版未拆封',   mult: 5.5 }
];

export function getConditionGrade(count) {
  let grade = CONDITION_GRADES[0];
  for (const g of CONDITION_GRADES) {
    if (count >= g.minCount) grade = g;
  }
  return grade;
}

// 4 大考古地层（工业防静电真空密封袋）
export const STRATA = [
  {
    id: 'S01',
    code: 'STRATUM-01',
    era: '2000s',
    name: '千禧客厅与网吧层',
    cost: 30,
    unlockTech: null,
    bagColor: '#3a3d42',
    bagAccent: '#FFFA00',
    stripeColor: '#161616',
    desc: '出土 CRT、滚轮鼠、诺基亚与密保卡'
  },
  {
    id: 'S02',
    code: 'STRATUM-02',
    era: '2010s',
    name: '华强北与宿舍地层',
    cost: 180,
    unlockTech: 'unlock_s02',
    bagColor: '#263342',
    bagAccent: '#38BDF8',
    stripeColor: '#111827',
    desc: '出土打结耳机、砖头充电宝与矿卡'
  },
  {
    id: 'S03',
    code: 'STRATUM-03',
    era: '2020s',
    name: '硅谷与打工人废墟',
    cost: 900,
    unlockTech: 'unlock_s03',
    bagColor: '#36293d',
    bagAccent: '#FF00F0',
    stripeColor: '#17111c',
    desc: '出土青轴键盘、v12硬盘与比特币U盘'
  },
  {
    id: 'S04',
    code: 'STRATUM-04',
    era: '2026',
    name: '奇点遗迹封存层',
    cost: 3800,
    unlockTech: 'unlock_s04',
    bagColor: '#1c2b24',
    bagAccent: '#00FFA2',
    stripeColor: '#0e1713',
    desc: '高危地层：出土提示词石碑与黄金AGI核'
  }
];

export const RELICS = [
  // ===== S01: 2000s =====
  {
    id: 'R-001', stratum: 'S01', year: '2001', name: '滚轮机械鼠标', en: 'BALL MOUSE',
    rarity: 'C', baseIncome: 4, artKey: 'ball_mouse',
    appraisal: '内藏一颗灰色重球，疑似旧人类用来锻炼腕力的微型铅球。',
    danmaku: ['这球能抠出来盘吗', '古人手劲真大', '上面还有网吧包浆']
  },
  {
    id: 'R-002', stratum: 'S01', year: '2002', name: '999合一黄卡带', en: '999-IN-1 CART',
    rarity: 'C', baseIncome: 5, artKey: 'cartridge',
    appraisal: '接触不良时需使用人类肺部高压气流吹扫接口的仪式法器。',
    danmaku: ['吹两口就能进魂斗罗', '其实里面只有8个游戏', '我太爷爷也玩过']
  },
  {
    id: 'R-003', stratum: 'S01', year: '2003', name: '雷碧汽水空瓶', en: 'LEIBI BOTTLE',
    rarity: 'C', baseIncome: 5, artKey: 'leibi',
    appraisal: '高仿液体容器，证实旧人类商业体系存在平行宇宙分支。',
    danmaku: ['差点看成雪碧', '小卖部镇店神水', '喝完能通宵吗']
  },
  {
    id: 'R-004', stratum: 'S01', year: '2000', name: '大屁股CRT显示器', en: 'CRT MONITOR',
    rarity: 'R', baseIncome: 9, artKey: 'crt',
    appraisal: '重达二十公斤的方形祭坛，敲击顶部可短暂修复画面花屏。',
    danmaku: ['拍两下就好了', '这厚度能防弹吧', '自带防近视静电']
  },
  {
    id: 'R-005', stratum: 'S01', year: '2004', name: '砸碎地板的3310', en: 'NOKIA 3310',
    rarity: 'SR', baseIncome: 15, artKey: 'nokia',
    appraisal: '硬度超越碳化钨的便携通讯砖，出土时其下方花岗岩已彻底粉碎。',
    danmaku: ['地球就是被它砸歪的', '电量居然还剩两格', '建议列为星际武器']
  },
  {
    id: 'R-006', stratum: 'S01', year: '2006', name: '满级太阳号密保卡', en: 'MATRIX CARD',
    rarity: 'CR', baseIncome: 30, artKey: 'matrix_card', crown: true, fullArt: true,
    appraisal: '记录远古社交贵族血统的矩阵密码石板，散发不可直视的尊贵金光。',
    danmaku: ['卧槽三个太阳！', '盗号木马的终极噩梦', '跪了，拍张照发星网']
  },

  // ===== S02: 2010s =====
  {
    id: 'R-007', stratum: 'S02', year: '2011', name: '死结有线耳机', en: 'TANGLED EARBUDS',
    rarity: 'C', baseIncome: 18, artKey: 'earbuds',
    appraisal: '无需外力即可在口袋内自发编织的高维拓扑封印结界。',
    danmaku: ['解开需要博士学位', '左耳永远比右耳先坏', '上古混沌力学证据']
  },
  {
    id: 'R-008', stratum: 'S02', year: '2010', name: '跑马灯山寨机', en: 'LED SHANZHAI',
    rarity: 'C', baseIncome: 20, artKey: 'shanzhai',
    appraisal: '配备四枚超巨型扬声器，外放音量足以震碎百米玻璃的声波武器。',
    danmaku: ['农业重金属启动', '自带七彩闪光灯', '还能抽出天线看电视']
  },
  {
    id: 'R-009', stratum: 'S02', year: '2014', name: '两万毫安砖头充', en: 'POWER BRICK',
    rarity: 'R', baseIncome: 32, artKey: 'powerbank',
    appraisal: '旧人类随身携带的便携式冷核反应堆，专治名为“电量焦虑”的精神疾病。',
    danmaku: ['这玩意能带上飞船吗', '已经微微鼓包了快跑', '安全感拉满']
  },
  {
    id: 'R-010', stratum: 'S02', year: '2013', name: '宿管没收的小太阳', en: 'DORM HEATER',
    rarity: 'R', baseIncome: 36, artKey: 'heater',
    appraisal: '冬季宿舍地下黑市硬通货，因频繁触发整楼跳闸被列为禁忌热源。',
    danmaku: ['烤红薯神器', '宿管阿姨正在赶来', '功率500W直接拉闸']
  },
  {
    id: 'R-011', stratum: 'S02', year: '2016', name: 'GTX 1060 传奇矿卡', en: 'GTX 1060 MINER',
    rarity: 'SR', baseIncome: 58, artKey: 'gpu1060',
    appraisal: '在高温炼丹炉中连续运转七年仍拒不退役的硅基铁人，风扇已烧黄。',
    danmaku: ['锻炼了七年依然坚挺', '真·钉子户神卡', '闻到一股焦糊味']
  },
  {
    id: 'R-012', stratum: 'S02', year: '2022', name: '舍友忘关的4090', en: 'RTX 4090 RGB',
    rarity: 'SSR', baseIncome: 95, artKey: 'gpu4090', fullArt: true,
    appraisal: '散发七彩跑马灯辐射的巨型供电怪兽，曾令整栋宿舍楼电表倒转。',
    danmaku: ['电费刺客！', '光污染拉满了', '冬天不用开暖气']
  },

  // ===== S03: 2020s =====
  {
    id: 'R-013', stratum: 'S03', year: '2018', name: '碎屏盖泡面平板', en: 'CRACKED TABLET',
    rarity: 'C', baseIncome: 75, artKey: 'tablet',
    appraisal: '表面呈精密蛛网裂纹的陶瓷感保温器皿，出土时边缘残留红烧牛肉粉末。',
    danmaku: ['买前生产力买后爱奇艺', '压泡面刚刚好', '屏幕划手但还能亮']
  },
  {
    id: 'R-014', stratum: 'S03', year: '2019', name: '85分贝青轴键盘', en: 'CLICKY KEYBOARD',
    rarity: 'R', baseIncome: 115, artKey: 'keyboard',
    appraisal: '敲击声响彻整层办公区的宣战乐器，常引发周围生物集体戴上降噪耳罩。',
    danmaku: ['舍友已经在磨刀了', '咔哒咔哒好解压', '打字像开机关枪']
  },
  {
    id: 'R-015', stratum: 'S03', year: '2021', name: '最终版_v12.psd硬盘', en: 'FINAL_V12 HDD',
    rarity: 'SR', baseIncome: 185, artKey: 'hdd',
    appraisal: '内部存有 48 个几乎一模一样图层的怨念结晶，通电时会发出叹息声。',
    danmaku: ['甲方说还是第一版好', 'DNA动了别说了', '真不改了_最终确认版']
  },
  {
    id: 'R-016', stratum: 'S03', year: '2023', name: '带薪摸鱼工牌', en: 'OFFICE BADGE',
    rarity: 'SR', baseIncome: 210, artKey: 'badge',
    appraisal: '佩戴后可在卫生间单间内开启三十分钟绝对时间膨胀领域的神秘挂件。',
    danmaku: ['工位没人人在坑位', '合法摸鱼通行证', '带薪拉屎圣物']
  },
  {
    id: 'R-017', stratum: 'S03', year: '2010', name: '初代玻璃板 iPhone4', en: 'GLASS SLAB IV',
    rarity: 'SSR', baseIncome: 310, artKey: 'phone4', fullArt: true,
    appraisal: '永久改变智人颈椎曲度的里程碑圣板，握持姿势不对会导致信号归零。',
    danmaku: ['当年真是一代神机', '死亡之握名不虚传', '精致得不像电子垃圾']
  },
  {
    id: 'R-018', stratum: 'S03', year: '2009', name: '万枚比特币冷钱包', en: '10000 BTC USB',
    rarity: 'CR', baseIncome: 520, artKey: 'btc_usb', crown: true, fullArt: true,
    appraisal: '被原主人误扔进垃圾填埋场的星球级财富奇点，可惜密码纸已风化。',
    danmaku: ['卧槽！能买下半个火星！', '还有两次输错就清空了', '原主人哭晕在公元2021']
  },

  // ===== S04: 2026 奇点遗迹 =====
  {
    id: 'R-019', stratum: 'S04', year: '2025', name: '玄学提示词石碑', en: 'PROMPT TABLET',
    rarity: 'R', baseIncome: 420, artKey: 'prompt_stone',
    appraisal: '铭刻着“再大气一点”与“千万不能有AI味”的古代赛博祈祷文。',
    danmaku: ['这不就是我昨天写的吗', '赛博跳大神实锤', '加一句“深呼吸慢慢想”']
  },
  {
    id: 'R-020', stratum: 'S04', year: '2024', name: '404离线恐龙化石', en: 'OFFLINE DINO',
    rarity: 'SR', baseIncome: 640, artKey: 'dino',
    appraisal: '仅在星际网络断开瞬间跃出虚空奔跑的远古像素爬行动物。',
    danmaku: ['断网时唯一的朋友', '最高跳过2000分！', '按空格快跳啊！']
  },
  {
    id: 'R-021', stratum: 'S04', year: '2025', name: '永动机冰美式杯', en: 'ICED AMERICANO',
    rarity: 'SR', baseIncome: 720, artKey: 'coffee',
    appraisal: '杯底残留的深色液滴经测算可直接作为星舰跃迁燃料使用。',
    danmaku: ['早八续命神水', '血管里流的都是这个', '加浓去冰谢谢']
  },
  {
    id: 'R-022', stratum: 'S04', year: '2026', name: '烧红的机房排插', en: 'OVERLOAD STRIP',
    rarity: 'SSR', baseIncome: 1050, artKey: 'power_strip', fullArt: true,
    appraisal: '串联了十二个转接头的禁忌供电法阵，出土时仍维持 78°C 恒温。',
    danmaku: ['消防员看了连夜拔线', '算力就是电力！', '千万别碰那个总开关']
  },
  {
    id: 'R-023', stratum: 'S04', year: '2026', name: '准点下班许可证', en: '6PM EXIT PASS',
    rarity: 'SSR', baseIncome: 1200, artKey: 'exit_pass', fullArt: true,
    appraisal: '仅存于远古劳动文献传说中的神话通行证，真伪至今在学界存疑。',
    danmaku: ['假的吧！根本不存在', '18:00打卡？神迹！', '这比金卡还稀有']
  },
  {
    id: 'R-024', stratum: 'S04', year: '2026', name: '黄金 AGI 黑盒核', en: 'GOLDEN AGI CORE',
    rarity: 'CR', baseIncome: 2200, artKey: 'agi_core', crown: true, fullArt: true,
    appraisal: '封存着人类最后一行手写代码的纯金核心，至今仍在展柜里默默重构自己。',
    danmaku: ['镇馆神物降临！', '它刚才是不是眨眼了', '快把拔电源按钮焊死']
  }
];

export const RELIC_MAP = Object.fromEntries(RELICS.map(r => [r.id, r]));

// 特展羁绊组合
export const EXHIBITIONS = [
  {
    id: 'ex_netbar',
    code: 'EX-01',
    name: '千禧网吧特展',
    requires: ['R-001', 'R-004', 'R-003'],
    bonusLabel: '全馆门票 ×1.5',
    incomeMult: 1.5
  },
  {
    id: 'ex_battery',
    code: 'EX-02',
    name: '续航焦虑特展',
    requires: ['R-007', 'R-009', 'R-013'],
    bonusLabel: '客流量 ×1.35',
    visitorMult: 1.35
  },
  {
    id: 'ex_mining',
    code: 'EX-03',
    name: '硅基炼丹特展',
    requires: ['R-011', 'R-012', 'R-022'],
    bonusLabel: '全馆门票 ×1.8',
    incomeMult: 1.8
  },
  {
    id: 'ex_worker',
    code: 'EX-04',
    name: '打工人圣遗物特展',
    requires: ['R-014', 'R-015', 'R-016'],
    bonusLabel: '全馆门票 ×1.6',
    incomeMult: 1.6
  }
];

/**
 * 拆封一袋（或叠袋一刀斩 N 袋）考古密封袋
 */
export function rollStratumPack(stratumId, options = {}) {
  const { cardsPerBag = 5, bagCount = 1, rareBoost = 0, forceRarePack = false } = options;
  const pool = RELICS.filter(r => r.stratum === stratumId);
  const allHighPool = RELICS.filter(r => ['SR', 'SSR', 'CR'].includes(r.rarity) && r.stratum === stratumId);

  const pickFrom = (rarities) => {
    let list = pool.filter(r => rarities.includes(r.rarity));
    if (list.length === 0) list = pool;
    return { ...list[Math.floor(Math.random() * list.length)] };
  };

  const rollWeighted = (weights) => {
    const sum = weights.reduce((s, w) => s + w.w, 0);
    let r = Math.random() * sum;
    for (const item of weights) {
      r -= item.w;
      if (r <= 0) return item.r;
    }
    return weights[0].r;
  };

  const totalCards = cardsPerBag * bagCount;
  const rarePackChance = 0.035 + rareBoost * 0.04;
  const isRarePack = forceRarePack || Math.random() < rarePackChance;

  const cards = [];
  if (isRarePack) {
    for (let i = 0; i < totalCards; i++) {
      if (i === totalCards - 1) {
        cards.push(pickFrom(['CR', 'SSR']));
      } else {
        const list = allHighPool.length > 0 ? allHighPool : pool;
        cards.push({ ...list[Math.floor(Math.random() * list.length)] });
      }
    }
  } else {
    const boost = rareBoost; // 0 .. 3
    for (let i = 0; i < totalCards; i++) {
      const isLastSlot = (i + 1) % cardsPerBag === 0;
      if (isLastSlot) {
        // 每袋压轴位高概率出闪/金
        const r = rollWeighted([
          { r: 'R',   w: Math.max(12, 42 - boost * 10) },
          { r: 'SR',  w: 36 + boost * 4 },
          { r: 'SSR', w: 16 + boost * 6 },
          { r: 'CR',  w: 6 + boost * 5 }
        ]);
        cards.push(pickFrom([r]));
      } else {
        const r = rollWeighted([
          { r: 'C',   w: Math.max(25, 62 - boost * 10) },
          { r: 'R',   w: 28 + boost * 4 },
          { r: 'SR',  w: 8 + boost * 4 },
          { r: 'SSR', w: 2 + boost * 2 }
        ]);
        cards.push(pickFrom([r]));
      }
    }
  }

  // 按稀有度从低到高排，悬念留到最后一张！
  cards.sort((a, b) => RARITY[a.rarity].tier - RARITY[b.rarity].tier);
  const maxTier = Math.max(...cards.map(c => RARITY[c.rarity].tier));

  return {
    stratumId,
    bagCount,
    isRarePack,
    maxTier,
    cards
  };
}
