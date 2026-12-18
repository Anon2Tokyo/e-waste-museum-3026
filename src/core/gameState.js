import { RELICS, RELIC_MAP, RARITY, STRATA, EXHIBITIONS, getConditionGrade } from '../data/relics.js';
import { TECH_NODES, getTechCost } from '../data/techTree.js';

const SAVE_KEY = 'ewaste_museum_3026_save_v1';

function createInitialState() {
  return {
    credits: 30,             // 初始自带 30 CR（够立刻拆 1 袋 S01）
    totalEarned: 30,
    shards: 0,               // 飞升获得的永久时空碎片（每枚全收益 +25%）
    prestigeCount: 0,
    packsOpened: 0,
    freeStarterBag: true,    // 第一袋免费手撕，0 门槛进爽点！
    owned: {},               // { 'R-001': count }
    tech: {},                // { 'uv_scanner': level }
    selectedStratumId: 'S01',
    tripleMode: false        // 是否开启叠袋一刀斩（需解锁 triple_slash）
  };
}

class GameState {
  constructor() {
    this.data = this._load();
    this.listeners = new Set();
  }

  _load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        return { ...createInitialState(), ...JSON.parse(raw) };
      }
    } catch (_) {}
    return createInitialState();
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch (_) {}
  }

  resetAll() {
    this.data = createInitialState();
    this.save();
    this.notify();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    for (const fn of this.listeners) fn(this);
  }

  getTechLevel(id) {
    return this.data.tech[id] || 0;
  }

  isTechUnlocked(node) {
    if (!node.requires) return true;
    return this.getTechLevel(node.requires) > 0;
  }

  isStratumUnlocked(stratum) {
    if (!stratum.unlockTech) return true;
    return this.getTechLevel(stratum.unlockTech) > 0;
  }

  getMaxDisplaySlots() {
    return 6 + this.getTechLevel('hall_slots') * 3;
  }

  getCardsPerBag() {
    return this.getTechLevel('bag_expand') > 0 ? 7 : 5;
  }

  getActiveBagCount() {
    if (this.data.freeStarterBag) return 1;
    return this.getTechLevel('triple_slash') > 0 && this.data.tripleMode ? 3 : 1;
  }

  getCurrentBagCost(stratum) {
    if (this.data.freeStarterBag && stratum.id === 'S01') return 0;
    const count = this.getActiveBagCount();
    // 叠袋一刀斩享受 9 折批发价
    return count === 3 ? Math.round(stratum.cost * 3 * 0.9) : stratum.cost;
  }

  canAffordBag(stratum) {
    return this.isStratumUnlocked(stratum) && this.data.credits >= this.getCurrentBagCost(stratum);
  }

  // 计算激活的特展羁绊
  getActiveExhibitions() {
    return EXHIBITIONS.filter(ex => ex.requires.every(id => (this.data.owned[id] || 0) > 0));
  }

  // 单个遗物的实时单次参观价值
  getRelicValue(relicId) {
    const relic = RELIC_MAP[relicId];
    if (!relic) return 0;
    const count = this.data.owned[relicId] || 0;
    if (count === 0) return 0;
    const r = RARITY[relic.rarity];
    const cond = getConditionGrade(count);
    const ticketMult = 1 + this.getTechLevel('ticket_price') * 0.45;
    const shardMult = 1 + this.data.shards * 0.25;
    let exMult = 1;
    for (const ex of this.getActiveExhibitions()) {
      if (ex.incomeMult) exMult *= ex.incomeMult;
    }
    return Math.round(relic.baseIncome * r.incomeMult * cond.mult * ticketMult * shardMult * exMult);
  }

  // 当前在展厅陈列的最高价值 N 件遗物
  getDisplayedRelics() {
    const ownedIds = Object.keys(this.data.owned).filter(id => this.data.owned[id] > 0);
    const sorted = ownedIds
      .map(id => ({ relic: RELIC_MAP[id], count: this.data.owned[id], value: this.getRelicValue(id) }))
      .filter(item => item.relic)
      .sort((a, b) => b.value - a.value);
    return sorted.slice(0, this.getMaxDisplaySlots());
  }

  // 游客客流倍率
  getVisitorRateMult() {
    let m = 1 + this.getTechLevel('star_promo') * 0.35;
    for (const ex of this.getActiveExhibitions()) {
      if (ex.visitorMult) m *= ex.visitorMult;
    }
    return m;
  }

  // 估算实时每秒产出的信用点 CR/s（供顶部命令条与后台结算使用）
  getEstimatedIncomePerSec() {
    const displayed = this.getDisplayedRelics();
    if (displayed.length === 0) return 0;
    const avgVal = displayed.reduce((s, d) => s + d.value, 0) / displayed.length;
    const visitsPerSec = (0.35 + Math.min(displayed.length, 12) * 0.08) * this.getVisitorRateMult();
    const vipMult = this.getTechLevel('vip_tour') > 0 ? 1.35 : 1.0;
    return Math.max(1, Math.round(avgVal * visitsPerSec * vipMult * 0.55));
  }

  addCredits(amount) {
    if (amount <= 0) return;
    this.data.credits += amount;
    this.data.totalEarned += amount;
    this.notify();
  }

  spendCredits(amount) {
    if (this.data.credits < amount) return false;
    this.data.credits -= amount;
    this.save();
    this.notify();
    return true;
  }

  recordUnpackedCards(cards) {
    const report = [];
    for (const c of cards) {
      const prev = this.data.owned[c.id] || 0;
      const next = prev + 1;
      const prevGrade = prev > 0 ? getConditionGrade(prev) : null;
      const nextGrade = getConditionGrade(next);
      this.data.owned[c.id] = next;
      report.push({
        id: c.id,
        isNew: prev === 0,
        upgradedGrade: prevGrade && nextGrade.level > prevGrade.level ? nextGrade : null,
        count: next,
        grade: nextGrade
      });
    }
    this.data.packsOpened += 1;
    this.data.freeStarterBag = false;
    this.save();
    this.notify();
    return report;
  }

  buyTech(nodeId) {
    const node = TECH_NODES.find(n => n.id === nodeId);
    if (!node || !this.isTechUnlocked(node)) return false;
    const cur = this.getTechLevel(nodeId);
    if (cur >= node.maxLevel) return false;
    const cost = getTechCost(node, cur);
    if (!this.spendCredits(cost)) return false;
    this.data.tech[nodeId] = cur + 1;
    this.save();
    this.notify();
    return true;
  }

  toggleTripleMode() {
    if (this.getTechLevel('triple_slash') <= 0) return false;
    this.data.tripleMode = !this.data.tripleMode;
    this.save();
    this.notify();
    return this.data.tripleMode;
  }

  // 银河升格（Prestige）：已收录 >= 12 件遗物即可申请
  getPrestigeRewardShards() {
    const unique = Object.keys(this.data.owned).length;
    if (unique < 12) return 0;
    return Math.floor(unique / 3) + Math.floor(Math.log10(Math.max(100, this.data.totalEarned)));
  }

  performPrestige() {
    const gain = this.getPrestigeRewardShards();
    if (gain <= 0) return false;
    this.data.shards += gain;
    this.data.prestigeCount += 1;
    this.data.credits = 120;
    this.data.tech = { uv_scanner: 1 }; // 保留鉴宝灯加速二周目
    this.data.freeStarterBag = true;
    // 图鉴永久保留，但品相保留一半加速冲毕业
    for (const id of Object.keys(this.data.owned)) {
      this.data.owned[id] = Math.max(1, Math.ceil(this.data.owned[id] * 0.5));
    }
    this.save();
    this.notify();
    return true;
  }

  getCollectionStats() {
    const unique = Object.keys(this.data.owned).filter(id => this.data.owned[id] > 0).length;
    return { unique, total: RELICS.length };
  }
}

export const gameState = new GameState();
