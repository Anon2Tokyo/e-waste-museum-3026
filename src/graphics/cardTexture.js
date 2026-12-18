import * as THREE from 'three';
import { RARITY, getConditionGrade } from '../data/relics.js';
import { drawRelicArtwork, getRelicImage, onAssetsLoaded } from './relicArt.js';

const slabCache = new Map();
const bagCache = new Map();
let cachedBack = null;

// 各年代盲袋封面的代表像素遗物 ID
const STRATUM_COVER_RELIC = {
  S01: 'R-005', // 诺基亚 3310
  S02: 'R-012', // RGB 4090
  S03: 'R-018', // 万枚比特币 U 盘
  S04: 'R-024'  // 黄金 AGI 黑盒核
};

// 当 Gemini 像素素材加载完成时，自动重绘已创建的 3D 贴图并标记 needsUpdate
onAssetsLoaded((assetKey) => {
  for (const [key, entry] of bagCache.entries()) {
    const stratumId = key.split('_')[0];
    if (STRATUM_COVER_RELIC[stratumId] === assetKey) {
      renderBagCanvas(entry.canvas, entry.stratum, entry.bagCount);
      entry.tex.needsUpdate = true;
    }
  }
  for (const [key, entry] of slabCache.entries()) {
    if (entry.relic.id === assetKey) {
      renderSlabCanvas(entry.canvas, entry.relic, entry.ownedCount);
      entry.map.needsUpdate = true;
      entry.dataUrl = entry.canvas.toDataURL('image/webp', 0.88);
    }
  }
});

function wrapText(ctx, text, x, y, maxW, lineH) {
  let line = '';
  let cy = y;
  for (const ch of text) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = ch;
      cy += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

function renderSlabCanvas(canvas, relic, ownedCount) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  const grade = getConditionGrade(Math.max(1, ownedCount));
  const r = RARITY[relic.rarity];
  const isCrown = Boolean(relic.crown);
  const isFull = Boolean(relic.fullArt);

  ctx.imageSmoothingEnabled = false;

  // 1. Digseum 硬核 0 圆角复古像素卡底板
  const bg = ctx.createLinearGradient(0, 0, W, H);
  if (isCrown) {
    bg.addColorStop(0, '#59400A');
    bg.addColorStop(0.5, '#F8D848');
    bg.addColorStop(1, '#59400A');
  } else if (isFull) {
    bg.addColorStop(0, '#1B3836');
    bg.addColorStop(1, '#101A1A');
  } else {
    bg.addColorStop(0, '#2C2E33');
    bg.addColorStop(1, '#1A1B1F');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 双层硬像素外边框
  ctx.strokeStyle = isCrown ? '#FFF4B8' : isFull ? '#5CE1D6' : '#FFFFFF';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, W - 44, H - 44);

  // 2. 顶部像素标题条
  const headY = 36;
  ctx.fillStyle = '#121214';
  ctx.fillRect(36, headY, W - 72, 92);
  ctx.strokeStyle = isCrown ? '#F8D848' : '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, headY, W - 72, 92);

  // 品相等级方块
  ctx.fillStyle = isCrown ? '#F8D848' : '#38AE74';
  ctx.fillRect(48, headY + 12, 140, 68);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, headY + 12, 140, 68);

  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.font = '700 22px "PingFang SC", "Microsoft YaHei", monospace';
  ctx.fillText(grade.code, 118, headY + 42);
  ctx.font = '700 17px "Silkscreen", monospace';
  ctx.fillText(`AD ${relic.year}`, 118, headY + 68);

  // 遗物名
  ctx.textAlign = 'left';
  ctx.fillStyle = isCrown ? '#F8D848' : '#FFFFFF';
  ctx.font = '700 34px "PingFang SC", "Microsoft YaHei", monospace';
  ctx.fillText(relic.name, 204, headY + 58, W - 340);

  // 右侧稀有度
  ctx.textAlign = 'right';
  ctx.fillStyle = isCrown ? '#F8D848' : '#5CE1D6';
  ctx.font = '700 22px "PingFang SC", monospace';
  ctx.fillText(r.cn, W - 52, headY + 56);

  // 3. 中央 Gemini 16-bit 像素遗物画框
  const artX = 36;
  const artY = 146;
  const artW = W - 72;
  const artH = 548;
  drawRelicArtwork(ctx, relic, artX, artY, artW, artH);

  ctx.strokeStyle = isCrown ? '#F8D848' : '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.strokeRect(artX, artY, artW, artH);

  // 4. 底部 Digseum 黑底白框鉴定笔记
  const botY = 714;
  const botH = H - botY - 38;
  ctx.fillStyle = '#141416';
  ctx.fillRect(36, botY, W - 72, botH);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, botY, W - 72, botH);

  ctx.fillStyle = '#5CE1D6';
  ctx.textAlign = 'left';
  ctx.font = '700 20px "PingFang SC", monospace';
  ctx.fillText(`馆长鉴定 · ${grade.name}`, 56, botY + 38);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px "PingFang SC", "Microsoft YaHei", monospace';
  wrapText(ctx, relic.appraisal, 56, botY + 80, W - 112, 38);

  // 底部收益栏
  const footY = H - 68;
  ctx.fillStyle = '#F8D848';
  ctx.font = '700 22px "Silkscreen", "PingFang SC", monospace';
  ctx.fillText(`基础 ${relic.baseIncome}G  ·  稀有 ×${r.incomeMult}`, 56, footY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#EC7958';
  ctx.font = '700 22px "Silkscreen", monospace';
  ctx.fillText(relic.id, W - 56, footY);
}

/**
 * 获取复古像素收藏卡正面贴图 + 全息遮罩
 */
export function getSpecimenTextures(relic, ownedCount = 1) {
  const grade = getConditionGrade(Math.max(1, ownedCount));
  const cacheKey = `${relic.id}_${grade.level}`;
  if (slabCache.has(cacheKey)) return slabCache.get(cacheKey);

  const W = 720;
  const H = 1020;
  const r = RARITY[relic.rarity];
  const isCrown = Boolean(relic.crown);
  const isFull = Boolean(relic.fullArt);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  renderSlabCanvas(canvas, relic, ownedCount);

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = 360;
  maskCanvas.height = 510;
  const mctx = maskCanvas.getContext('2d');
  if (isFull || isCrown || r.tier >= 3) {
    mctx.fillStyle = '#ffffff';
    mctx.fillRect(0, 0, 360, 510);
  } else {
    mctx.fillStyle = '#262626';
    mctx.fillRect(0, 0, 360, 510);
    mctx.fillStyle = '#ffffff';
    mctx.fillRect(18, 72, 324, 274);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const result = {
    canvas,
    relic,
    ownedCount,
    map,
    maskMap: new THREE.CanvasTexture(maskCanvas),
    dataUrl: canvas.toDataURL('image/webp', 0.88)
  };
  slabCache.set(cacheKey, result);
  return result;
}

/**
 * 复古像素博物馆藏品卡背面贴图
 */
export function getSpecimenBackTexture() {
  if (cachedBack) return cachedBack;
  const W = 512;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#182625';
  ctx.fillRect(0, 0, W, H);

  // 像素双线框
  ctx.strokeStyle = '#5CE1D6';
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.strokeStyle = '#F8D848';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // 像素菱形纹章
  ctx.fillStyle = '#141A1A';
  ctx.fillRect(W / 2 - 110, H / 2 - 90, 220, 180);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.strokeRect(W / 2 - 110, H / 2 - 90, 220, 180);

  ctx.fillStyle = '#F8D848';
  ctx.textAlign = 'center';
  ctx.font = '700 54px "Silkscreen", monospace';
  ctx.fillText('3026', W / 2, H / 2 - 4);
  ctx.fillStyle = '#5CE1D6';
  ctx.font = '700 24px "PingFang SC", monospace';
  ctx.fillText('电子垃圾考古馆', W / 2, H / 2 + 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedBack = tex;
  return tex;
}

function renderBagCanvas(canvas, stratum, bagCount) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // 1. 复古像素金属箔底色
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, stratum.stripeColor);
  g.addColorStop(0.42, stratum.bagColor);
  g.addColorStop(0.75, stratum.bagAccent);
  g.addColorStop(1, stratum.stripeColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // 像素格暗纹
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  for (let y = 96; y < H - 96; y += 24) {
    for (let x = 0; x < W; x += 24) {
      if (((x / 24) + (y / 24)) % 2 === 0) ctx.fillRect(x, y, 24, 24);
    }
  }

  // 2. 顶部与底部锯齿铝箔压痕封口
  const crimpH = 92;
  for (const y0 of [0, H - crimpH]) {
    ctx.fillStyle = '#D8D8D8';
    ctx.fillRect(0, y0, W, crimpH);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let x = 8; x < W; x += 18) ctx.fillRect(x, y0, 6, crimpH);
  }

  // 3. 撕裂虚线（y = 180，零文字遮挡）
  const tearY = 180;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(0, tearY - 14, W, 28);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.setLineDash([18, 12]);
  ctx.beginPath(); ctx.moveTo(20, tearY); ctx.lineTo(W - 20, tearY); ctx.stroke();
  ctx.setLineDash([]);

  // 4. 中央 Digseum 硬核像素黑底双白框封面窗口
  ctx.fillStyle = '#181A1E';
  ctx.fillRect(54, 250, W - 108, 760);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 10;
  ctx.strokeRect(54, 250, W - 108, 760);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 6;
  ctx.strokeRect(66, 262, W - 132, 736);

  // 顶部年代铭牌
  ctx.fillStyle = stratum.bagColor;
  ctx.fillRect(92, 290, W - 184, 88);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.strokeRect(92, 290, W - 184, 88);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '700 52px "Silkscreen", monospace';
  ctx.fillText(stratum.era, W / 2, 354);

  // 正中央巨幅展示该年代代表性的 Gemini 像素遗物！
  const coverId = STRATUM_COVER_RELIC[stratum.id];
  const coverImg = getRelicImage(coverId);
  if (coverImg) {
    const iconS = 360;
    ctx.drawImage(coverImg, Math.round((W - iconS) / 2), 404, iconS, iconS);
  }

  // 中文袋名
  ctx.fillStyle = '#F8D848';
  ctx.font = '700 50px "PingFang SC", "Microsoft YaHei", monospace';
  ctx.fillText(stratum.name, W / 2, 838, W - 160);

  // 叠袋徽章或出土提示
  if (bagCount > 1) {
    ctx.fillStyle = '#EF586F';
    ctx.fillRect(184, 876, W - 368, 66);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.strokeRect(184, 876, W - 368, 66);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 32px "PingFang SC", monospace';
    ctx.fillText(`三袋叠撕 ×${bagCount}`, W / 2, 922);
  } else {
    ctx.fillStyle = '#5CE1D6';
    ctx.font = '700 28px "PingFang SC", monospace';
    ctx.fillText(stratum.desc, W / 2, 922, W - 160);
  }

  // 底部像素版权条
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 30px "PingFang SC", monospace';
  ctx.fillText('AD 3026 · 电子垃圾考古馆', W / 2, 1106);
}

/**
 * 3D 复古像素铝箔盲袋贴图
 */
export function getVacuumBagTexture(stratum, bagCount = 1) {
  const key = `${stratum.id}_${bagCount}`;
  if (bagCache.has(key)) return bagCache.get(key).tex;

  const W = 768;
  const H = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  renderBagCanvas(canvas, stratum, bagCount);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  bagCache.set(key, { canvas, stratum, bagCount, tex });
  return tex;
}
