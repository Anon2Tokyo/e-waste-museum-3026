import './styles/endfield.css';
import { STRATA, RELICS, RARITY, EXHIBITIONS, getConditionGrade, rollStratumPack } from './data/relics.js';
import { TECH_NODES, getTechCost } from './data/techTree.js';
import { gameState } from './core/gameState.js';
import { soundEngine } from './core/soundEngine.js';
import { getSpecimenTextures } from './graphics/cardTexture.js';
import { UnpackStage } from './unpack/UnpackStage.js';
import { MuseumCanvas } from './museum/MuseumCanvas.js';

let currentTab = 'unpack'; // hall | unpack | tech | archive
let pendingDraw = null;
let lastUnpackReport = [];

// DOM refs
const hudCredits = document.getElementById('hud-credits');
const hudIncome = document.getElementById('hud-income');
const btnSound = document.getElementById('btn-sound');
const icoSndOn = document.getElementById('ico-snd-on');
const icoSndOff = document.getElementById('ico-snd-off');

const views = {
  unpack: document.getElementById('view-unpack'),
  hall: document.getElementById('view-hall'),
  tech: document.getElementById('view-tech'),
  archive: document.getElementById('view-archive')
};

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

const hallSlotsInfo = document.getElementById('hall-slots-info');
const hallSynergyBar = document.getElementById('hall-synergy-bar');
const hallEmptyTip = document.getElementById('hall-empty-tip');

const techListEl = document.getElementById('tech-list');
const prestigeShardsBadge = document.getElementById('prestige-shards-badge');
const prestigeDesc = document.getElementById('prestige-desc');
const btnPrestige = document.getElementById('btn-prestige');

const archiveTitle = document.getElementById('archive-title');
const exhibitionList = document.getElementById('exhibition-list');
const archiveGrid = document.getElementById('archive-grid');

const tabUnpackDot = document.getElementById('tab-unpack-dot');
const tabTechDot = document.getElementById('tab-tech-dot');

function fmt(n) {
  return Math.floor(n).toLocaleString('en-US');
}

// ===== 初始化 3D 拆封舞台 & 2.5D 考古展馆 =====
const unpackStage = new UnpackStage(document.getElementById('unpack-canvas'), {
  onStratumChange: () => renderStratumBar(),
  onBagClick: (idx) => tryOpenStratum(STRATA[idx]),
  onStateChange: (st) => {
    if (st === 'OPENING' && pendingDraw && !pendingDraw._recorded) {
      pendingDraw._recorded = true;
      lastUnpackReport = gameState.recordUnpackedCards(pendingDraw.cards);
      museumCanvas.syncExhibits();
    }
    showUnpackHud(st);
  },
  onActiveCardChange: (idx, relic, total) => {
    const r = RARITY[relic.rarity];
    const rep = lastUnpackReport[idx];
    revealIndexEl.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    revealRankEl.textContent = `${r.rank} · ${r.cn}`;

    revealTagStatus.classList.add('hidden');
    if (rep?.isNew) {
      revealTagStatus.textContent = 'NEW';
      revealTagStatus.classList.remove('hidden');
    } else if (rep?.upgradedGrade) {
      revealTagStatus.textContent = `升阶 ${rep.upgradedGrade.name}`;
      revealTagStatus.classList.remove('hidden');
    }

    btnRevealSkip.classList.toggle('hidden', total <= 5);
    btnRevealNext.textContent = idx === total - 1 ? '查看登记单' : '下一件';
  }
});

const museumCanvas = new MuseumCanvas(document.getElementById('museum-canvas'), (relic, count) => {
  openRelicInspect(relic, count, 'hall');
});

let inspectReturnTab = 'unpack';

function openRelicInspect(relic, count, fromTab) {
  inspectReturnTab = fromTab;
  const grade = getConditionGrade(Math.max(1, count));
  const r = RARITY[relic.rarity];
  inspectMeta.textContent = `${relic.id} │ ${grade.code} ${grade.name} │ ${r.rank}`;
  inspectTitle.textContent = `${relic.name}  (${relic.en})`;
  inspectDesc.textContent = relic.appraisal;

  if (currentTab !== 'unpack') switchTab('unpack', false);
  unpackStage.inspectRelic(relic, count, fromTab === 'summary' ? 'SUMMARY' : 'SELECT');
}

function showUnpackHud(state) {
  Object.values(unpackHuds).forEach(el => el.classList.remove('active'));
  if (unpackHuds[state]) unpackHuds[state].classList.add('active');
  if (state === 'SUMMARY') renderSummary();
  if (state === 'SELECT') renderStratumBar();
}

function renderStratumBar() {
  const s = STRATA[unpackStage.selectedIdx];
  const unlocked = gameState.isStratumUnlocked(s);
  const cost = gameState.getCurrentBagCost(s);
  const canAfford = gameState.canAffordBag(s);
  const hasTriple = gameState.getTechLevel('triple_slash') > 0;
  const activeCount = gameState.getActiveBagCount();

  unpackStage.syncBagCount(activeCount);
  stratumCodeEl.textContent = `// ${s.code} · ${s.era}`;

  stratumPriceEl.classList.remove('locked', 'cant-afford');
  if (!unlocked) {
    stratumPriceEl.textContent = '未钻探';
    stratumPriceEl.classList.add('locked');
  } else if (cost === 0) {
    stratumPriceEl.textContent = '首袋免费 · 点击袋身开封';
  } else {
    stratumPriceEl.textContent = `${fmt(cost)} CR`;
    if (!canAfford) stratumPriceEl.classList.add('cant-afford');
  }

  stratumLockBanner.classList.toggle('hidden', unlocked);
  btnTripleToggle.classList.toggle('hidden', !hasTriple || !unlocked || gameState.data.freeStarterBag);
  btnTripleToggle.textContent = gameState.data.tripleMode ? '×3 叠袋一刀斩' : '×1 单袋';
}

function tryOpenStratum(stratum) {
  if (!gameState.isStratumUnlocked(stratum)) {
    soundEngine.playClick();
    switchTab('tech');
    return;
  }
  const cost = gameState.getCurrentBagCost(stratum);
  if (cost > 0 && !gameState.spendCredits(cost)) {
    // 钱不够时闪烁价格提醒
    soundEngine.playClick();
    stratumPriceEl.style.transform = 'scale(1.12)';
    setTimeout(() => { stratumPriceEl.style.transform = ''; }, 140);
    return;
  }

  const bagCount = gameState.getActiveBagCount();
  const draw = rollStratumPack(stratum.id, {
    cardsPerBag: gameState.getCardsPerBag(),
    bagCount,
    rareBoost: gameState.getTechLevel('luck_detector')
  });
  pendingDraw = draw;
  revealRareFlag.classList.toggle('hidden', !draw.isRarePack);
  summaryRareFlag.classList.toggle('hidden', !draw.isRarePack);

  const uvOn = gameState.getTechLevel('uv_scanner') > 0;
  unpackStage.enterTear(draw, gameState.data.owned, uvOn);
}

function renderSummary() {
  if (!pendingDraw) return;
  summaryGrid.innerHTML = '';
  pendingDraw.cards.forEach((relic, i) => {
    const rep = lastUnpackReport[i];
    const tex = getSpecimenTextures(relic, rep ? rep.count : 1);
    const el = document.createElement('div');
    el.className = 'sum-card' + (relic.crown ? ' is-crown' : '');
    let badgeHtml = '';
    if (rep?.isNew) badgeHtml = '<span class="sum-badge">NEW</span>';
    else if (rep?.upgradedGrade) badgeHtml = `<span class="sum-badge up">${rep.upgradedGrade.code}↑</span>`;
    el.innerHTML = `<img src="${tex.dataUrl}" alt="${relic.name}" />${badgeHtml}`;
    el.onclick = () => openRelicInspect(relic, rep ? rep.count : 1, 'summary');
    summaryGrid.appendChild(el);
  });
}

// ===== 渲染顶部指标 & 提示红点 =====
function renderTopMetrics() {
  hudCredits.textContent = fmt(gameState.data.credits);
  hudIncome.textContent = `+${fmt(gameState.getEstimatedIncomePerSec())}/s`;

  // 检查当前是否有可买的新袋 / 可升级的科技，亮起极简墨色提醒点
  const curStratum = STRATA[unpackStage.selectedIdx];
  tabUnpackDot.classList.toggle('hidden', !gameState.canAffordBag(curStratum) || currentTab === 'unpack');

  const hasAffordableTech = TECH_NODES.some(n => {
    if (!gameState.isTechUnlocked(n)) return false;
    const lv = gameState.getTechLevel(n.id);
    return lv < n.maxLevel && gameState.data.credits >= getTechCost(n, lv);
  });
  tabTechDot.classList.toggle('hidden', !hasAffordableTech || currentTab === 'tech');

  if (currentTab === 'unpack' && unpackStage.state === 'SELECT') {
    renderStratumBar();
  }
}

// ===== 渲染展馆顶部信息 =====
function renderHallHud() {
  const disp = gameState.getDisplayedRelics();
  const max = gameState.getMaxDisplaySlots();
  hallSlotsInfo.textContent = `陈列 ${disp.length} / ${max}`;
  hallEmptyTip.classList.toggle('hidden', disp.length > 0);

  const activeEx = gameState.getActiveExhibitions();
  hallSynergyBar.innerHTML = activeEx.map(ex => `<span class="synergy-chip">${ex.name} ${ex.bonusLabel}</span>`).join('');
  museumCanvas.syncExhibits();
}

// ===== 渲染科技树 =====
function renderTechTree() {
  const groups = [
    { key: 'UNPACK', title: '// 01 UNPACK · 手撕强化' },
    { key: 'HALL',   title: '// 02 HALL · 展馆经营' },
    { key: 'STRATA', title: '// 03 STRATA · 地层钻探' }
  ];

  techListEl.innerHTML = '';
  groups.forEach(g => {
    const sec = document.createElement('div');
    sec.innerHTML = `<div class="tech-group-title">${g.title}</div>`;
    TECH_NODES.filter(n => n.branch === g.key).forEach(node => {
      const lv = gameState.getTechLevel(node.id);
      const unlocked = gameState.isTechUnlocked(node);
      const maxed = lv >= node.maxLevel;
      const cost = getTechCost(node, lv);
      const canBuy = unlocked && !maxed && gameState.data.credits >= cost;

      const row = document.createElement('div');
      row.className = 'tech-row' + (!unlocked ? ' locked' : '');
      row.innerHTML = `
        <div class="tech-info">
          <div class="tech-name-line">
            <span class="ef-code-tag">${node.code}</span>
            <span class="tech-name">${node.name}</span>
            <span class="tech-lv">LV ${lv}/${node.maxLevel}</span>
          </div>
          <div class="tech-desc">${node.desc}</div>
        </div>
      `;

      const btn = document.createElement('button');
      btn.className = 'ef-btn tech-buy-btn' + (canBuy ? ' primary' : '');
      if (!unlocked) {
        btn.textContent = '前置未解';
        btn.disabled = true;
      } else if (maxed) {
        btn.textContent = '已满级';
        btn.disabled = true;
      } else {
        btn.textContent = `${fmt(cost)} CR`;
        btn.disabled = !canBuy;
        btn.onclick = () => {
          if (gameState.buyTech(node.id)) {
            soundEngine.playUpgrade();
            renderTechTree();
            renderHallHud();
            renderStratumBar();
          }
        };
      }
      row.appendChild(btn);
      sec.appendChild(row);
    });
    techListEl.appendChild(sec);
  });

  // 银河升格状态
  const reward = gameState.getPrestigeRewardShards();
  prestigeShardsBadge.textContent = `时空碎片 ${gameState.data.shards}`;
  if (reward > 0) {
    prestigeDesc.textContent = `已达升格标准！立即升格可获得 +${reward} 枚永久时空碎片（永久全收益 +${(gameState.data.shards + reward) * 25}%），并保留全部图鉴。`;
    btnPrestige.textContent = `确认升格 (+${reward} 碎片)`;
    btnPrestige.disabled = false;
  } else {
    const st = gameState.getCollectionStats();
    prestigeDesc.textContent = `收录进度 ${st.unique} / 12 件后可申请星际特级馆升格（每枚时空碎片永久全收益 +25%）。`;
    btnPrestige.textContent = `需收录 12 件 (${st.unique}/12)`;
    btnPrestige.disabled = true;
  }
}

// ===== 渲染图鉴档案 =====
function renderArchive() {
  const st = gameState.getCollectionStats();
  archiveTitle.textContent = `遗物档案 ${st.unique} / ${st.total}`;

  const activeIds = new Set(gameState.getActiveExhibitions().map(e => e.id));
  exhibitionList.innerHTML = EXHIBITIONS.map(ex => `
    <div class="ex-card ${activeIds.has(ex.id) ? 'active' : ''}">
      <div class="ex-card-title">${ex.code} ${ex.name}</div>
      <div>${ex.bonusLabel} ${activeIds.has(ex.id) ? '· 已生效' : '· 未集齐'}</div>
    </div>
  `).join('');

  archiveGrid.innerHTML = '';
  RELICS.forEach(relic => {
    const count = gameState.data.owned[relic.id] || 0;
    const item = document.createElement('div');
    if (count > 0) {
      const tex = getSpecimenTextures(relic, count);
      const grade = getConditionGrade(count);
      item.className = 'arc-item';
      item.innerHTML = `<img src="${tex.dataUrl}" alt="${relic.name}" loading="lazy" /><span class="arc-count">${grade.code} ×${count}</span>`;
      item.onclick = () => openRelicInspect(relic, count, 'archive');
    } else {
      item.className = 'arc-item locked';
      item.innerHTML = `<span>${relic.id}</span><span>${RARITY[relic.rarity].rank}</span>`;
    }
    archiveGrid.appendChild(item);
  });
}

// ===== Tab 切换 =====
function switchTab(tab, resetInspect = true) {
  currentTab = tab;
  Object.entries(views).forEach(([k, el]) => el.classList.toggle('active', k === tab));
  document.querySelectorAll('.tab-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  unpackStage.setActive(tab === 'unpack');
  museumCanvas.setActive(tab === 'hall');

  if (tab === 'unpack') {
    if (resetInspect && unpackStage.state === 'INSPECT') unpackStage.returnToSelect();
    renderStratumBar();
  } else if (tab === 'hall') {
    renderHallHud();
  } else if (tab === 'tech') {
    renderTechTree();
  } else if (tab === 'archive') {
    renderArchive();
  }
  renderTopMetrics();
}

// ===== 事件绑定 =====
document.querySelectorAll('.tab-item').forEach(btn => {
  btn.onclick = () => {
    soundEngine.playClick();
    switchTab(btn.dataset.tab);
  };
});

document.getElementById('btn-bag-prev').onclick = () => unpackStage.switchStratum(-1);
document.getElementById('btn-bag-next').onclick = () => unpackStage.switchStratum(1);
btnTripleToggle.onclick = () => {
  soundEngine.playClick();
  gameState.toggleTripleMode();
  renderStratumBar();
};

document.getElementById('btn-tear-back').onclick = () => {
  // 未撕开返回则全额退还刚扣的费用（防误点扣钱！）
  if (pendingDraw && !pendingDraw._recorded) {
    const s = STRATA.find(x => x.id === pendingDraw.stratumId);
    if (s && !(gameState.data.freeStarterBag && s.id === 'S01')) {
      const refund = gameState.getCurrentBagCost(s);
      gameState.addCredits(refund);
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
  switchTab('hall');
};
document.getElementById('btn-sum-again').onclick = () => {
  soundEngine.playClick();
  unpackStage.returnToSelect();
};

document.getElementById('btn-inspect-back').onclick = () => {
  soundEngine.playClick();
  if (inspectReturnTab === 'hall' || inspectReturnTab === 'archive') {
    unpackStage.returnToSelect();
    switchTab(inspectReturnTab);
  } else {
    unpackStage.exitInspect();
  }
};

document.getElementById('btn-goto-unpack').onclick = () => {
  soundEngine.playClick();
  switchTab('unpack');
};

btnPrestige.onclick = () => {
  if (gameState.performPrestige()) {
    soundEngine.playUpgrade();
    renderTechTree();
    renderHallHud();
    switchTab('unpack');
  }
};

document.getElementById('btn-reset-save').onclick = () => {
  if (window.confirm('确认清空全部考古记录与存档？')) {
    gameState.resetAll();
    unpackStage.returnToSelect();
    renderArchive();
    renderTechTree();
    renderHallHud();
    renderStratumBar();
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
  if (currentTab !== 'unpack') return;
  if (unpackStage.state === 'SELECT') {
    if (e.key === 'ArrowLeft') unpackStage.switchStratum(-1);
    else if (e.key === 'ArrowRight') unpackStage.switchStratum(1);
    else if (e.key === 'Enter' || e.key === ' ') tryOpenStratum(STRATA[unpackStage.selectedIdx]);
  } else if (unpackStage.state === 'TEAR') {
    if (e.key === 'Enter' || e.key === ' ') unpackStage.triggerQuickTear();
  } else if (unpackStage.state === 'REVEAL') {
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      unpackStage.nextCard();
    }
  } else if (unpackStage.state === 'INSPECT' && e.key === 'Escape') {
    document.getElementById('btn-inspect-back').click();
  }
});

gameState.subscribe(() => {
  renderTopMetrics();
  if (currentTab === 'tech') renderTechTree();
});

// 启动初始化
renderStratumBar();
renderTopMetrics();
switchTab('unpack');
