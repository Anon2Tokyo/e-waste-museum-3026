import * as THREE from 'three';
import { RARITY, getConditionGrade } from '../data/relics.js';
import { drawRelicArtwork, preloadExternalRelicImage } from './relicArt.js';

const slabCache = new Map();
const bagCache = new Map();
let cachedBack = null;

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

/**
 * 温暖复古《Digseum》风格博物收藏卡正面贴图
 */
export function getSpecimenTextures(relic, ownedCount = 1) {
  const grade = getConditionGrade(Math.max(1, ownedCount));
  const cacheKey = `${relic.id}_${grade.level}`;
  if (slabCache.has(cacheKey)) return slabCache.get(cacheKey);

  preloadExternalRelicImage(relic.id, () => {
    slabCache.delete(cacheKey);
  });

  const W = 720;
  const H = 1020;
  const r = RARITY[relic.rarity];
  const isCrown = Boolean(relic.crown);
  const isFull = Boolean(relic.fullArt);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. 温暖厚卡外框（奶油纸 / 星空蓝 / 复古鎏金）
  const borderG = ctx.createLinearGradient(0, 0, W, H);
  if (isCrown) {
    borderG.addColorStop(0, '#FFE484');
    borderG.addColorStop(0.5, '#D99621');
    borderG.addColorStop(1, '#FFF3B8');
  } else if (isFull) {
    borderG.addColorStop(0, '#3C4C82');
    borderG.addColorStop(1, '#1E2647');
  } else {
    borderG.addColorStop(0, '#FFF9EC');
    borderG.addColorStop(1, '#EDDDBB');
  }
  ctx.fillStyle = borderG;
  ctx.fillRect(0, 0, W, H);

  // 厚可可棕手绘描边
  ctx.strokeStyle = '#3E2A20';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);

  // 2. 顶部温暖标题头（品相小印章 + 中文卡名 + 年代）
  const headY = 30;
  ctx.fillStyle = isCrown ? '#3E2A20' : '#6B4A37';
  ctx.beginPath();
  ctx.roundRect(32, headY, W - 64, 94, 18);
  ctx.fill();
  ctx.strokeStyle = isCrown ? '#FFD46E' : '#3E2A20';
  ctx.lineWidth = 4;
  ctx.stroke();

  // 品相胶囊
  ctx.fillStyle = isCrown ? '#FFD46E' : '#F5B841';
  ctx.beginPath();
  ctx.roundRect(48, headY + 14, 148, 66, 12);
  ctx.fill();
  ctx.strokeStyle = '#3E2A20';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#3E2A20';
  ctx.textAlign = 'center';
  ctx.font = '900 22px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(grade.name, 122, headY + 46);
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(`AD ${relic.year}`, 122, headY + 70);

  // 遗物名
  ctx.textAlign = 'left';
  ctx.fillStyle = isCrown ? '#FFD46E' : '#FFF9EC';
  ctx.font = '900 38px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(relic.name, 214, headY + 61, W - 340);

  // 右侧稀有度星标
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFD46E';
  ctx.font = '900 24px "PingFang SC", sans-serif';
  ctx.fillText(r.cn, W - 48, headY + 58);

  // 3. 中央展品插画画框
  const artX = 36;
  const artY = 144;
  const artW = W - 72;
  const artH = 556;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(artX, artY, artW, artH, 20);
  ctx.clip();
  drawRelicArtwork(ctx, relic, artX, artY, artW, artH);
  ctx.restore();

  ctx.strokeStyle = '#3E2A20';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(artX, artY, artW, artH, 20);
  ctx.stroke();

  // 4. 底部手写博物馆鉴定卡面板
  const botY = 720;
  const botH = H - botY - 34;
  ctx.fillStyle = '#FFF9EC';
  ctx.beginPath();
  ctx.roundRect(36, botY, W - 72, botH, 18);
  ctx.fill();
  ctx.strokeStyle = '#3E2A20';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#8A644B';
  ctx.textAlign = 'left';
  ctx.font = '800 20px "PingFang SC", sans-serif';
  ctx.fillText('馆长鉴定笔记', 58, botY + 38);

  ctx.fillStyle = '#3E2A20';
  ctx.font = '700 27px "PingFang SC", "Microsoft YaHei", sans-serif';
  wrapText(ctx, relic.appraisal, 58, botY + 82, W - 116, 40);

  // 底部收益铜牌
  const footY = H - 72;
  ctx.fillStyle = '#6B4A37';
  ctx.font = '800 22px "PingFang SC", sans-serif';
  ctx.fillText(`基础门票 $${relic.baseIncome}  ·  稀有倍率 ×${r.incomeMult}`, 58, footY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#B54444';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.fillText(relic.id, W - 58, footY);

  // 生成全息 Mask 贴图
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
    mctx.fillRect(18, 72, 324, 280);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const result = {
    map,
    maskMap: new THREE.CanvasTexture(maskCanvas),
    dataUrl: canvas.toDataURL('image/webp', 0.86)
  };
  slabCache.set(cacheKey, result);
  return result;
}

/**
 * 复古博物馆藏品卡背面贴图
 */
export function getSpecimenBackTexture() {
  if (cachedBack) return cachedBack;
  const W = 512;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#6B4A37';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#FFD46E';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.roundRect(24, 24, W - 48, H - 48, 22); ctx.stroke();

  ctx.fillStyle = '#FFF9EC';
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 110, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3E2A20';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#3E2A20';
  ctx.textAlign = 'center';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText('3026', W / 2, H / 2 + 2);
  ctx.font = '800 24px "PingFang SC", sans-serif';
  ctx.fillText('考古藏品', W / 2, H / 2 + 44);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedBack = tex;
  return tex;
}

/**
 * 复古玩具铝箔盲袋贴图（温暖怀旧配色，带清晰撕裂虚线）
 */
export function getVacuumBagTexture(stratum, bagCount = 1) {
  const key = `${stratum.id}_${bagCount}`;
  if (bagCache.has(key)) return bagCache.get(key);

  const W = 768;
  const H = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 温暖复古金属箔渐变
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, stratum.stripeColor);
  g.addColorStop(0.45, stratum.bagColor);
  g.addColorStop(0.75, stratum.bagAccent);
  g.addColorStop(1, stratum.stripeColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // 顶部与底部锯齿铝箔封口
  const crimpH = 92;
  for (const y0 of [0, H - crimpH]) {
    ctx.fillStyle = '#F5E7CE';
    ctx.fillRect(0, y0, W, crimpH);
    ctx.fillStyle = 'rgba(62,42,32,0.16)';
    for (let x = 8; x < W; x += 18) ctx.fillRect(x, y0, 6, crimpH);
  }

  // 撕裂虚线（y = 180）
  const tearY = 180;
  ctx.fillStyle = 'rgba(62, 42, 32, 0.42)';
  ctx.fillRect(0, tearY - 14, W, 28);
  ctx.strokeStyle = '#FFF9EC';
  ctx.lineWidth = 5;
  ctx.setLineDash([18, 12]);
  ctx.beginPath(); ctx.moveTo(20, tearY); ctx.lineTo(W - 20, tearY); ctx.stroke();
  ctx.setLineDash([]);

  // 中央复古奶油大贴纸
  ctx.fillStyle = '#FFF9EC';
  ctx.strokeStyle = '#3E2A20';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(54, 280, W - 108, 680, 36);
  ctx.fill();
  ctx.stroke();

  // 年代印章徽标
  ctx.fillStyle = stratum.bagColor;
  ctx.beginPath();
  ctx.roundRect(108, 336, W - 216, 118, 22);
  ctx.fill();
  ctx.strokeStyle = '#3E2A20';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#FFF9EC';
  ctx.textAlign = 'center';
  ctx.font = '900 66px system-ui, sans-serif';
  ctx.fillText(stratum.era, W / 2, 418);

  // 盲袋中文主标题
  ctx.fillStyle = '#3E2A20';
  ctx.font = '900 58px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(stratum.name, W / 2, 566, W - 180);

  // 叠袋徽章或单袋说明
  ctx.fillStyle = bagCount > 1 ? '#C9453B' : '#6B4A37';
  ctx.beginPath();
  ctx.roundRect(174, 624, W - 348, 72, 36);
  ctx.fill();
  ctx.fillStyle = '#FFF9EC';
  ctx.font = '900 32px "PingFang SC", sans-serif';
  ctx.fillText(bagCount > 1 ? `三袋叠撕 ×${bagCount}` : '内含复古电子遗物', W / 2, 672);

  // 出土物预告
  ctx.fillStyle = '#755847';
  ctx.font = '700 30px "PingFang SC", sans-serif';
  ctx.fillText(stratum.desc, W / 2, 792, W - 170);

  // 复古小星星装饰
  ctx.fillStyle = '#F5B841';
  ctx.font = '900 44px sans-serif';
  ctx.fillText('★  ★  ★', W / 2, 886);

  // 底部标识
  ctx.fillStyle = '#FFF9EC';
  ctx.font = '900 32px "PingFang SC", sans-serif';
  ctx.fillText('公元 3026 · 电子垃圾考古馆', W / 2, 1068);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  bagCache.set(key, tex);
  return tex;
}
