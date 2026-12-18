// 考古科技树（坚决不做无脑跳过拆封，强化「手撕爽感 + 展馆滚雪球」）

export const TECH_NODES = [
  // ===== 拆封强化线 (UNPACK) =====
  {
    id: 'uv_scanner',
    branch: 'UNPACK',
    code: 'T-01',
    name: '紫外透视鉴宝灯',
    desc: '拆袋前袋口透出最高稀有度光色，提前预判出金',
    maxLevel: 1,
    baseCost: 45,
    costScale: 1,
    requires: null
  },
  {
    id: 'luck_detector',
    branch: 'UNPACK',
    code: 'T-02',
    name: '高能遗物探测仪',
    desc: '每级大幅提升闪卡、特藏与镇馆金品爆率及神袋概率',
    maxLevel: 3,
    baseCost: 110,
    costScale: 2.6,
    requires: 'uv_scanner'
  },
  {
    id: 'bag_expand',
    branch: 'UNPACK',
    code: 'T-03',
    name: '扩容真空袋',
    desc: '单袋出土遗物从 5 张提升至 7 张，一刀收获拉满',
    maxLevel: 1,
    baseCost: 320,
    costScale: 1,
    requires: 'uv_scanner'
  },
  {
    id: 'triple_slash',
    branch: 'UNPACK',
    code: 'T-04',
    name: '叠袋一刀斩',
    desc: '解锁「3 袋叠撕模式」：三袋一摞亲手一刀劈开，三倍爆闪',
    maxLevel: 1,
    baseCost: 850,
    costScale: 1,
    requires: 'bag_expand'
  },

  // ===== 展馆经营线 (HALL) =====
  {
    id: 'hall_slots',
    branch: 'HALL',
    code: 'M-01',
    name: '增设玻璃展柜',
    desc: '每级展厅额外增加 3 个可陈列展位（基础 6 格）',
    maxLevel: 4,
    baseCost: 40,
    costScale: 2.3,
    requires: null
  },
  {
    id: 'star_promo',
    branch: 'HALL',
    code: 'M-02',
    name: '星际短视频投流',
    desc: '每级吸引更多未来游客入馆，客流速度 +35%',
    maxLevel: 4,
    baseCost: 75,
    costScale: 2.2,
    requires: null
  },
  {
    id: 'ticket_price',
    branch: 'HALL',
    code: 'M-03',
    name: '周边纪念品商店',
    desc: '每级使全馆门票与小费收益永久 +45%',
    maxLevel: 5,
    baseCost: 140,
    costScale: 2.4,
    requires: 'star_promo'
  },
  {
    id: 'vip_tour',
    branch: 'HALL',
    code: 'M-04',
    name: '星际 VIP 鉴宝团',
    desc: '周期性刷新酸黄西装 VIP 富豪游客，单次打赏 4 倍信用点',
    maxLevel: 1,
    baseCost: 620,
    costScale: 1,
    requires: 'ticket_price'
  },

  // ===== 地层解锁线 (STRATA) =====
  {
    id: 'unlock_s02',
    branch: 'STRATA',
    code: 'S-02',
    name: '钻探：华强北与宿舍地层',
    desc: '解锁 2010s 真空考古袋（耳机、充电宝、传奇矿卡、4090）',
    maxLevel: 1,
    baseCost: 220,
    costScale: 1,
    requires: null
  },
  {
    id: 'unlock_s03',
    branch: 'STRATA',
    code: 'S-03',
    name: '钻探：硅谷与打工人废墟',
    desc: '解锁 2020s 真空考古袋（青轴键盘、v12硬盘、比特币U盘）',
    maxLevel: 1,
    baseCost: 1100,
    costScale: 1,
    requires: 'unlock_s02'
  },
  {
    id: 'unlock_s04',
    branch: 'STRATA',
    code: 'S-04',
    name: '解封：2026 奇点遗迹',
    desc: '解锁终极高危地层（提示词石碑、准点下班证、黄金 AGI 核）',
    maxLevel: 1,
    baseCost: 4800,
    costScale: 1,
    requires: 'unlock_s03'
  }
];

export function getTechCost(node, currentLevel) {
  return Math.round(node.baseCost * Math.pow(node.costScale, currentLevel));
}
