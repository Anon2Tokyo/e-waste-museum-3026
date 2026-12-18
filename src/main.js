import './styles/digseum.css';
import { STRATA, RELICS, RARITY, EXHIBITIONS, getConditionGrade, rollStratumPack } from './data/relics.js';
import { TECH_NODES, getTechCost } from './data/techTree.js';
import { gameState } from './core/gameState.js';
import { soundEngine } from './core/soundEngine.js';
import { preloadAllGameSprites } from './graphics/relicArt.js';
import { getSpecimenTextures } from './graphics/cardTexture.js';
import { UnpackStage } from './unpack/UnpackStage.js';
import { MuseumCanvas } from './museum/MuseumCanvas.js';
import { SkillTreeCanvas } from './ui/SkillTreeCanvas.js';

// 启动立刻全量预加载 24 件 Gemini 像素遗物 + 6 张博物馆像素精灵图！
preloadAllGameSprites();

let activeOverlay = null; // null | 'unpack' | 'upgrades' | 'tree' | 'archive'
let pendingDraw = null;
let lastUnpackReport = [];
let inspectOrigin = 'hall'; // 'hall' | 'archive' | 'summary'

// 主 HUD DOM（1:1 复刻 Digseum shot_2.jpg）
const hudCredits = document.getElementById('hud-credits');
const hudShards = document.getElementById('hud-shards');
const hudDex = document.getElementById('hud-dex');
const hudPerVisitor = document.getElementById('hud-per-visitor');
const hudVpm = document.getElementById('hud-vpm');
const hudGpm = document.getElementById('hud-gpm');
const hudSynergyPills = document.getElementById('hud-synergy-pills');
const dotUp = document.getElementById('dot-up');
const dotTech = document.getElementById('dot-tech');
const heroPricePill = document.getElementById('hero-price-pill');
const btnSound = document.getElementById('btn-sound');
const icoSndOn = document.getElementById('ico-snd-on');
const icoSndOff = document.getElementById('ico-snd-off');

// 覆盖层 DOM
const overlayUpgrades = document.getElementById('overlay-upgrades');
const overlayUnpack = document.getElementById('overlay-unpack');
const overlayTree = document.getElementById('overlay-tree');
const overlayArchive = document.getElementById('overlay-archive');
const upgradesList = document.getElementById('upgrades-list');

const unpackHuds = {
  SELECT: document.getElementById('unpack-select-hud'),
  TEAR: document.getElementById('unpack-tear-hud'),
  REVEAL: document.getElementById('unpack-reveal-hud'),
  SUMMARY: document.getElementById('unpack-summary-hud'),
  INSPECT: document.getElementById('unpack-inspect-hud')
};

const stratumCodeEl = document.getElementById('stratum-code');
const stratumPriceEl = document.getElementById('stratum-price');
const btnTripleToggle = document.getElementById('btn-triple-toggle');
const stratumLockBanner = document.getElementById('stratum-lock-banner');

const revealRareFlag = document.getElementById('reveal-rare-flag');
const revealIndexEl = document.getElementById('reveal-index');
const revealRankEl = document.getElementById('reveal-rank');
const revealTagStatus = document.getElementById('reveal-tag-status');
const btnRevealSkip = document.getElementById('btn-reveal-skip');
const btnRevealNext = document.getElementById('btn-reveal-next');

const summaryRareFlag = document.getElementById('summary-rare-flag');
const summaryGrid = document.getElementById('summary-grid');

const inspectMeta = document.getElementById('inspect-meta');
const inspectTitle = document.getElementById('inspect-title');
const inspectDesc = document.getElementById('inspect-desc');

// 梦境树 Tooltip DOM
const treeCrVal = document.getElementById('tree-cr-val');
const treeShardVal = document.getElementById('tree-shard-val');
const treeTooltip = document.getElementById('tree-tooltip');
const ttLv = document.getElementById('tt-lv');
const ttName = document.getElementById('tt-name');
const ttDesc = document.getElementById('tt-desc');
const ttBuyBtn = document.getElementById('tt-buy-btn');

// 图鉴 DOM
const archiveTitle = document.getElementById('archive-title');
const exhibitionList = document.getElementById('exhibition-list');
const archiveGrid = document.getElementById('archive-grid');

function fmt(n) {
  const v = Math.floor(n);
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(2) + 'M';
  if (v >= 10_000) return (v / 1_000).toFixed(1) + 'K';
  return v.toLocaleString('en-US');
}

// ===== 1. 初始化全屏原味 Digseum 像素博物馆主世界 =====
const museum = new MuseumCanvas(document.getElementById('museum-canvas'), (relic, count) => {
  openInspect(relic, count, 'hall');
});

// ===== 2. 初始化 3D 宝可梦式撕盲袋覆盖层 =====
const unpackStage = new UnpackStage(document.getElementById('unpack-canvas'), {
  onStratumChange: () => renderStratumReadout(),
  onBagClick: (idx) => tryOpenStratum(STRATA[idx]),
  onStateChange: (st) => {
    if (st === 'OPENING' && pendingDraw && !pendingDraw._recorded) {
      pendingDraw._recorded = true;
      lastUnpackReport = gameState.recordUnpackedCards(pendingDraw.cards);
      museum.syncExhibits();
    }
    showUnpackHud(st);
  },
  onActiveCardChange: (idx, relic, total) => {
    const r = RARITY[relic.rarity];
    const rep = lastUnpackReport[idx];
    revealIndexEl.textContent = `${String(idx + 1).padStart(2, '0')}/${String(total).padStart(2, '0')}`;
    revealRankEl.textContent = `${r.rank} ${r.cn}`;

    revealTagStatus.classList.add('hidden');
    if (rep?.isNew) {
      revealTagStatus.textContent = 'NEW';
      revealTagStatus.classList.remove('hidden');
    } else if (rep?.upgradedGrade) {
      revealTagStatus.textContent = `${rep.upgradedGrade.code}↑`;
      revealTagStatus.classList.remove('hidden');
    }
    btnRevealSkip.classList.toggle('hidden', total <= 5);
    btnRevealNext.textContent = idx === total - 1 ? '查看收获' : '下一件';
  }
});
unpackStage.setActive(false);

// ===== 3. 初始化原味 Digseum 墨绿星空 Dream Tree =====
const skillTree = new SkillTreeCanvas(document.getElementById('tree-canvas'), (nodeId) => {
  renderTreeTooltip(nodeId);
});

// ===== 覆盖层调度 =====
function setOverlay(name) {
  activeOverlay = name;
  overlayUpgrades.classList.toggle('hidden', name !== 'upgrades');
  overlayUnpack.classList.toggle('hidden', name !== 'unpack');
  overlayTree.classList.toggle('hidden', name !== 'tree');
  overlayArchive.classList.toggle('hidden', name !== 'archive');

  // 弹窗类覆盖层（upgrades/archive）保持后台博物馆小人继续跑动，像 Digseum 一样鲜活！
  museum.setPausedVisual(name === 'unpack' || name === 'tree');
  unpackStage.setActive(name === 'unpack');
  skillTree.setActive(name === 'tree');

  // 按当前场景平滑 Crossfade 切换三首 16-bit BGM
  if (name === 'tree') soundEngine.setScene('tree');
  else if (name === 'unpack') soundEngine.setScene('unpack');
  else soundEngine.setScene('museum');

  if (name === 'unpack') {
    renderStratumReadout();
  } else if (name === 'upgrades') {
    renderUpgradesModal();
  } else if (name === 'tree') {
    treeCrVal.textContent = fmt(gameState.data.credits);
    treeShardVal.textContent = fmt(gameState.data.shards);
    renderTreeTooltip(skillTree.selectedId);
  } else if (name === 'archive') {
    renderArchive();
  } else {
    museum.syncExhibits();
  }
  renderMainHud();
}

function showUnpackHud(state) {
  Object.values(unpackHuds).forEach(el => el.classList.remove('active'));
  if (unpackHuds[state]) unpackHuds[state].classList.add('active');
  if (state === 'SUMMARY') renderSummary();
  if (state === 'SELECT') renderStratumReadout();
}

function renderStratumReadout() {
  const s = STRATA[unpackStage.selectedIdx];
  const unlocked = gameState.isStratumUnlocked(s);
  const cost = gameState.getCurrentBagCost(s);
  const canAfford = gameState.canAffordBag(s);
  const hasTriple = gameState.getTechLevel('triple_slash') > 0;

  unpackStage.syncBagCount(gameState.getActiveBagCount());
  stratumCodeEl.textContent = `${s.era} ${s.name}`;

  stratumPriceEl.classList.remove('locked', 'cant');
  if (!unlocked) {
    stratumPriceEl.textContent = '未解锁';
    stratumPriceEl.classList.add('locked');
  } else if (cost === 0) {
    stratumPriceEl.textContent = '免费首袋';
  } else {
    stratumPriceEl.textContent = `${fmt(cost)} G`;
    if (!canAfford) stratumPriceEl.classList.add('cant');
  }

  stratumLockBanner.classList.toggle('hidden', unlocked);
  btnTripleToggle.classList.toggle('hidden', !hasTriple || !unlocked || gameState.data.freeStarterBag);
  btnTripleToggle.textContent = gameState.data.tripleMode ? '×3 叠撕' : '×1 单袋';
}

function tryOpenStratum(stratum) {
  if (!gameState.isStratumUnlocked(stratum)) {
    soundEngine.playClick();
    setOverlay('tree');
    return;
  }
  const cost = gameState.getCurrentBagCost(stratum);
  if (cost > 0 && !gameState.spendCredits(cost)) {
    soundEngine.playClick();
    return;
  }

  const draw = rollStratumPack(stratum.id, {
    cardsPerBag: gameState.getCardsPerBag(),
    bagCount: gameState.getActiveBagCount(),
    rareBoost: gameState.getTechLevel('luck_detector')
  });
  pendingDraw = draw;
  revealRareFlag.classList.toggle('hidden', !draw.isRarePack);
  summaryRareFlag.classList.toggle('hidden', !draw.isRarePack);

  unpackStage.enterTear(draw, gameState.data.owned, gameState.getTechLevel('uv_scanner') > 0);
}

function renderSummary() {
  if (!pendingDraw) return;
  summaryGrid.innerHTML = '';
  pendingDraw.cards.forEach((relic, i) => {
    const rep = lastUnpackReport[i];
    const tex = getSpecimenTextures(relic, rep ? rep.count : 1);
    const el = document.createElement('div');
    el.className = 'sum-card' + (relic.crown ? ' is-crown' : '');
    let badge = '';
    if (rep?.isNew) badge = '<span class="sum-badge">NEW</span>';
    else if (rep?.upgradedGrade) badge = `<span class="sum-badge up">${rep.upgradedGrade.code}↑</span>`;
    el.innerHTML = `<img src="${tex.dataUrl}" alt="${relic.name}" />${badge}`;
    el.onclick = () => openInspect(relic, rep ? rep.count : 1, 'summary');
    summaryGrid.appendChild(el);
  });
}

function openInspect(relic, count, origin) {
  inspectOrigin = origin;
  const grade = getConditionGrade(Math.max(1, count));
  const r = RARITY[relic.rarity];
  inspectMeta.textContent = `${relic.id} | ${grade.code} ${grade.name} | ${r.cn}`;
  inspectTitle.textContent = `${relic.name} (${relic.en})`;
  inspectDesc.textContent = relic.appraisal;

  if (activeOverlay !== 'unpack') setOverlay('unpack');
  unpackStage.inspectRelic(relic, count, origin === 'summary' ? 'SUMMARY' : 'SELECT');
}

const BASE = import.meta.env.BASE_URL;

// ===== 渲染 Digseum 原味「Upgrades」快捷升级弹窗（1:1 复刻 shot_5.jpg） =====
const QUICK_UPGRADE_ITEMS = [
  { id: 'hall_slots',    icon: `${BASE}assets/ui/pedestal_marble.png`, stat: (lv) => `展位 ${6 + lv * 3} -> ${6 + (lv + 1) * 3} 格` },
  { id: 'star_promo',    icon: `${BASE}assets/ui/icon_promo.png`,      stat: (lv) => `客流 ×${(1 + lv * 0.35).toFixed(2)} -> ×${(1 + (lv + 1) * 0.35).toFixed(2)}` },
  { id: 'ticket_price',  icon: `${BASE}assets/ui/pedestal_gold.png`,   stat: (lv) => `门票 ×${(1 + lv * 0.45).toFixed(2)} -> ×${(1 + (lv + 1) * 0.45).toFixed(2)}` },
  { id: 'uv_scanner',    icon: `${BASE}assets/ui/icon_uv.png`,         stat: () => '拆袋前袋口透视最高稀有度微光' },
  { id: 'bag_expand',    icon: `${BASE}assets/ui/icon_pack.png`,       stat: () => '单袋出土遗物 5 -> 7 件' },
  { id: 'triple_slash',  icon: `${BASE}assets/relics/R-022.png`,       stat: () => '解锁 3 袋叠撕一刀斩（×3 爆闪）' }
];

function renderUpgradesModal() {
  upgradesList.innerHTML = '';

  for (const cfg of QUICK_UPGRADE_ITEMS) {
    const node = TECH_NODES.find(n => n.id === cfg.id);
    if (!node) continue;
    const lv = gameState.getTechLevel(node.id);
    const unlocked = gameState.isTechUnlocked(node);
    const maxed = lv >= node.maxLevel;
    const cost = getTechCost(node, lv);
    const canBuy = unlocked && !maxed && gameState.data.credits >= cost;

    const row = document.createElement('div');
    row.className = 'up-row';

    let subText = '';
    if (!unlocked) subText = '需先解锁前置科技';
    else if (maxed) subText = 'MAXED · 已满级';
    else subText = `<span class="hl">${cfg.stat(lv)}</span>`;

    const btnText = maxed ? 'MAXED' : !unlocked ? 'LOCKED' : `${fmt(cost)} G`;
    row.innerHTML = `
      <div class="up-ico"><img src="${cfg.icon}" alt="" /></div>
      <div class="up-body">
        <div class="up-name">${node.name} <span style="color:#888;font-size:11px;">(${lv}/${node.maxLevel})</span></div>
        <div class="up-sub">${subText}</div>
      </div>
      <button class="px-btn ${maxed ? 'px-dark is-max' : 'px-green'} up-buy-btn" ${canBuy ? '' : 'disabled'}>${btnText}</button>
    `;
    const btn = row.querySelector('button');
    btn.onclick = () => {
      if (gameState.buyTech(node.id)) {
        soundEngine.playUpgrade();
        museum.syncExhibits();
        renderUpgradesModal();
        renderMainHud();
      }
    };
    upgradesList.appendChild(row);
  }

  // 底部附带 Digseum 同款「银河升格 Prestige」行！
  const reward = gameState.getPrestigeRewardShards();
  const st = gameState.getCollectionStats();
  const pRow = document.createElement('div');
  pRow.className = 'up-row is-prestige';
  pRow.innerHTML = `
    <div class="up-ico"><img src="${BASE}assets/ui/icon_shard.png" alt="" /></div>
    <div class="up-body">
      <div class="up-name" style="color:#5CE1D6;">银河升格 · Prestige</div>
      <div class="up-sub">${reward > 0
        ? `重置金钱与科技，永久保留图鉴并获得 <span class="hl">+${reward} ✦ 梦境碎片</span>`
        : `需收录至少 12 件不同遗物解锁升格（当前 ${st.unique}/12）`}</div>
    </div>
    <button class="px-btn px-cyan up-buy-btn" style="color:#fff;" ${reward > 0 ? '' : 'disabled'}>${reward > 0 ? `+${reward} ✦` : `${st.unique}/12`}</button>
  `;
  pRow.querySelector('button').onclick = () => {
    if (gameState.performPrestige()) {
      soundEngine.playPrestige();
      museum.syncExhibits();
      renderUpgradesModal();
      renderMainHud();
    }
  };
  upgradesList.appendChild(pRow);
}

// ===== 渲染 Dream Tree 底部像素节点提示框 =====
function renderTreeTooltip(nodeId) {
  treeCrVal.textContent = fmt(gameState.data.credits);
  treeShardVal.textContent = fmt(gameState.data.shards);
  if (!nodeId) {
    treeTooltip.classList.add('hidden');
    return;
  }
  treeTooltip.classList.remove('hidden');

  if (nodeId === 'core') {
    const reward = gameState.getPrestigeRewardShards();
    const st = gameState.getCollectionStats();
    ttLv.textContent = `✦ ${gameState.data.shards}`;
    ttName.textContent = '银河升格 · 核心';
    ttDesc.textContent = reward > 0
      ? `立即升格获得 +${reward} 枚梦境碎片（永久全收益 +${(gameState.data.shards + reward) * 25}%），永久保留图鉴！`
      : `需收录至少 12 件不同遗物方可升格（当前 ${st.unique}/12）。`;
    ttBuyBtn.textContent = reward > 0 ? `升格 +${reward}✦` : `${st.unique}/12`;
    ttBuyBtn.disabled = reward <= 0;
    ttBuyBtn.onclick = () => {
      if (gameState.performPrestige()) {
        soundEngine.playPrestige();
        skillTree.emitNodeUpgradeBurst('core');
        museum.syncExhibits();
        renderTreeTooltip('core');
        renderMainHud();
      }
    };
    return;
  }

  const node = TECH_NODES.find(n => n.id === nodeId);
  if (!node) return;
  const lv = gameState.getTechLevel(nodeId);
  const unlocked = gameState.isTechUnlocked(node);
  const maxed = lv >= node.maxLevel;
  const cost = getTechCost(node, lv);
  const canBuy = unlocked && !maxed && gameState.data.credits >= cost;

  ttLv.textContent = `Lv.${lv}/${node.maxLevel}`;
  ttName.textContent = unlocked ? node.name : '???';
  ttDesc.textContent = unlocked ? node.desc : '需先点亮上一级相连的白色星轨节点。';

  if (!unlocked) {
    ttBuyBtn.textContent = 'LOCKED';
    ttBuyBtn.disabled = true;
  } else if (maxed) {
    ttBuyBtn.textContent = 'MAXED';
    ttBuyBtn.disabled = true;
  } else {
    ttBuyBtn.textContent = `${fmt(cost)} G`;
    ttBuyBtn.disabled = !canBuy;
  }

  ttBuyBtn.onclick = () => {
    if (gameState.buyTech(nodeId)) {
      soundEngine.playUpgrade();
      skillTree.emitNodeUpgradeBurst(nodeId);
      museum.syncExhibits();
      renderTreeTooltip(nodeId);
      renderMainHud();
    }
  };
}

// ===== 渲染图鉴弹窗（使用真实 Gemini 像素遗物精灵图，未解锁显示剪影！） =====
function renderArchive() {
  const st = gameState.getCollectionStats();
  archiveTitle.textContent = `馆藏图鉴 · ${st.unique} / ${st.total}`;

  const activeSet = new Set(gameState.getActiveExhibitions().map(e => e.id));
  exhibitionList.innerHTML = EXHIBITIONS.map(ex => `
    <div class="ex-pill ${activeSet.has(ex.id) ? 'active' : ''}">
      ${activeSet.has(ex.id) ? '★ ' : ''}${ex.name} · ${ex.bonusLabel}
    </div>
  `).join('');

  archiveGrid.innerHTML = '';
  RELICS.forEach(relic => {
    const count = gameState.data.owned[relic.id] || 0;
    const item = document.createElement('div');
    if (count > 0) {
      const grade = getConditionGrade(count);
      item.className = 'arc-item' + (relic.crown ? ' is-crown' : '');
      item.innerHTML = `
        <img src="${BASE}assets/relics/${relic.id}.png" alt="${relic.name}" loading="lazy" />
        <div class="arc-name">${relic.name}</div>
        <div class="arc-lv">${grade.code} ×${count}</div>
      `;
      item.onclick = () => openInspect(relic, count, 'archive');
    } else {
      item.className = 'arc-item locked';
      item.innerHTML = `
        <img src="${BASE}assets/relics/${relic.id}.png" alt="???" loading="lazy" />
        <div class="arc-name">???</div>
        <div class="arc-lv">${relic.id}</div>
      `;
    }
    archiveGrid.appendChild(item);
  });
}

// ===== 渲染主场景 Digseum 像素 HUD =====
function renderMainHud() {
  hudCredits.textContent = fmt(gameState.data.credits);
  hudShards.textContent = fmt(gameState.data.shards);
  const st = gameState.getCollectionStats();
  hudDex.textContent = `${st.unique}/${st.total}`;

  // 1:1 复刻 Digseum 左下角统计黑框 (G/客, 客/分, G/分)
  const displayed = gameState.getDisplayedRelics();
  const avgVal = displayed.length
    ? Math.round(displayed.reduce((s, d) => s + d.value, 0) / displayed.length)
    : 0;
  const vpm = displayed.length
    ? Math.round((28 + displayed.length * 14) * gameState.getVisitorRateMult())
    : 0;
  const gpm = Math.round(gameState.getEstimatedIncomePerSec() * 60);

  hudPerVisitor.textContent = fmt(avgVal);
  hudVpm.textContent = fmt(vpm);
  hudGpm.textContent = fmt(gpm);

  const activeEx = gameState.getActiveExhibitions();
  hudSynergyPills.innerHTML = activeEx.map(ex => `<span class="syn-tag">★ ${ex.name} ${ex.bonusLabel}</span>`).join('');

  const curStratum = STRATA[unpackStage.selectedIdx];
  const cost = gameState.getCurrentBagCost(curStratum);
  heroPricePill.textContent = cost === 0 ? '免费' : `${fmt(cost)}G`;

  const hasAffordableQuick = QUICK_UPGRADE_ITEMS.some(cfg => {
    const n = TECH_NODES.find(x => x.id === cfg.id);
    if (!n || !gameState.isTechUnlocked(n)) return false;
    const lv = gameState.getTechLevel(n.id);
    return lv < n.maxLevel && gameState.data.credits >= getTechCost(n, lv);
  });
  dotUp.classList.toggle('hidden', !hasAffordableQuick);

  const hasAffordableTech = TECH_NODES.some(n => {
    if (!gameState.isTechUnlocked(n)) return false;
    const lv = gameState.getTechLevel(n.id);
    return lv < n.maxLevel && gameState.data.credits >= getTechCost(n, lv);
  });
  dotTech.classList.toggle('hidden', !hasAffordableTech);

  if (activeOverlay === 'tree') {
    renderTreeTooltip(skillTree.selectedId);
  } else if (activeOverlay === 'upgrades') {
    renderUpgradesModal();
  }
}

// ===== 按钮事件绑定 =====
document.getElementById('btn-open-upgrades').onclick = () => {
  soundEngine.playClick();
  setOverlay('upgrades');
};

document.getElementById('btn-open-tree').onclick = () => {
  soundEngine.playClick();
  setOverlay('tree');
};

document.getElementById('btn-open-unpack').onclick = () => {
  soundEngine.playClick();
  unpackStage.returnToSelect();
  setOverlay('unpack');
};

document.getElementById('btn-open-archive').onclick = () => {
  soundEngine.playClick();
  setOverlay('archive');
};

document.getElementById('btn-close-upgrades').onclick = () => {
  soundEngine.playClick();
  setOverlay(null);
};

document.getElementById('btn-close-unpack').onclick = () => {
  soundEngine.playClick();
  setOverlay(null);
};

document.getElementById('btn-close-tree').onclick = () => {
  soundEngine.playClick();
  setOverlay(null);
};

document.getElementById('btn-close-archive').onclick = () => {
  soundEngine.playClick();
  setOverlay(null);
};

document.getElementById('btn-bag-prev').onclick = () => unpackStage.switchStratum(-1);
document.getElementById('btn-bag-next').onclick = () => unpackStage.switchStratum(1);
btnTripleToggle.onclick = () => {
  soundEngine.playClick();
  gameState.toggleTripleMode();
  renderStratumReadout();
};

document.getElementById('btn-tear-back').onclick = () => {
  if (pendingDraw && !pendingDraw._recorded) {
    const s = STRATA.find(x => x.id === pendingDraw.stratumId);
    if (s && !(gameState.data.freeStarterBag && s.id === 'S01')) {
      gameState.addCredits(gameState.getCurrentBagCost(s));
    }
  }
  soundEngine.playClick();
  unpackStage.returnToSelect();
};
document.getElementById('btn-tear-fast').onclick = () => unpackStage.triggerQuickTear();

btnRevealNext.onclick = () => unpackStage.nextCard();
btnRevealSkip.onclick = () => unpackStage.skipToSummary();

document.getElementById('btn-sum-hall').onclick = () => {
  soundEngine.playClick();
  unpackStage.returnToSelect();
  setOverlay(null);
};
document.getElementById('btn-sum-again').onclick = () => {
  soundEngine.playClick();
  unpackStage.returnToSelect();
};

document.getElementById('btn-inspect-back').onclick = () => {
  soundEngine.playClick();
  if (inspectOrigin === 'summary') {
    unpackStage.exitInspect();
  } else if (inspectOrigin === 'archive') {
    unpackStage.returnToSelect();
    setOverlay('archive');
  } else {
    unpackStage.returnToSelect();
    setOverlay(null);
  }
};

document.getElementById('btn-reset-save').onclick = () => {
  if (window.confirm('确认重置全部考古进度？')) {
    gameState.resetAll();
    museum.syncExhibits();
    renderArchive();
    renderMainHud();
  }
};

let muted = false;
btnSound.onclick = () => {
  muted = !muted;
  soundEngine.setMuted(muted);
  icoSndOn.classList.toggle('hidden', muted);
  icoSndOff.classList.toggle('hidden', !muted);
};

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && activeOverlay) {
    if (activeOverlay === 'unpack' && unpackStage.state === 'INSPECT') {
      document.getElementById('btn-inspect-back').click();
    } else if (activeOverlay === 'unpack' && unpackStage.state === 'SELECT') {
      setOverlay(null);
    } else if (activeOverlay !== 'unpack') {
      setOverlay(null);
    }
    return;
  }
  if (activeOverlay === 'unpack') {
    if (unpackStage.state === 'SELECT') {
      if (e.key === 'ArrowLeft') unpackStage.switchStratum(-1);
      else if (e.key === 'ArrowRight') unpackStage.switchStratum(1);
      else if (e.key === 'Enter' || e.key === ' ') tryOpenStratum(STRATA[unpackStage.selectedIdx]);
    } else if (unpackStage.state === 'TEAR' && (e.key === 'Enter' || e.key === ' ')) {
      unpackStage.triggerQuickTear();
    } else if (unpackStage.state === 'REVEAL' && [' ', 'Enter', 'ArrowUp', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      unpackStage.nextCard();
    }
  }
});

gameState.subscribe(() => renderMainHud());
renderMainHud();
