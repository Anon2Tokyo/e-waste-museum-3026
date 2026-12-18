import * as THREE from 'three';
import { RARITY, getConditionGrade } from '../data/relics.js';
import { drawRelicArtwork, preloadExternalRelicImage } from './relicArt.js';

const slabCache = new Map();
const bagCache = new Map();
let cachedBack = null;

function drawHatch(ctx, x, y, w, h, color = 'rgba(22,22,22,0.16)', step = 12) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  for (let i = -h; i < w + h; i += step) {
    ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + h, y); ctx.stroke();
  }
  ctx.restore();
}

function drawBarcode(ctx, x, y, w, h, color = '#161616') {
  ctx.save();
  ctx.fillStyle = color;
  let cx = x;
  let seed = 17;
  while (cx < x + w - 4) {
    seed = (seed * 13 + 7) % 19;
    const bw = (seed % 3 === 0) ? 4 : 2;
    ctx.fillRect(cx, y, bw, h);
    cx += bw + (seed % 2 === 0 ? 3 : 2);
  }
  ctx.restore();
}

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
 * 生成 3026 终末地工业风「考古封存鉴定板（Graded Specimen Slab）」高清正面贴图
 */
export function getSpecimenTextures(relic, ownedCount = 1) {
  const grade = getConditionGrade(Math.max(1, ownedCount));
  const cacheKey = `${relic.id}_${grade.level}`;
  if (slabCache.has(cacheKey)) return slabCache.get(cacheKey);

  // 尝试异步预加载用户可能放入的 Gemini 图片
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

  // 1. 外部封存板底壳（直角硬朗工业框）
  ctx.fillStyle = isCrown ? '#161616' : isFull ? '#1A1C20' : '#F4F4F2';
  ctx.fillRect(0, 0, W, H);

  // 外边框
  ctx.strokeStyle = isCrown ? '#FFFA00' : isFull ? '#38BDF8' : '#161616';
  ctx.lineWidth = isCrown ? 12 : 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // 2. 顶部 3px 三色标识条（终末地灵魂元素）
  const stripY = 14;
  const segW = (W - 28) / 3;
  ctx.fillStyle = '#FF00F0'; ctx.fillRect(14, stripY, segW, 5);
  ctx.fillStyle = '#FFFA00'; ctx.fillRect(14 + segW, stripY, segW, 5);
  ctx.fillStyle = '#00FFA2'; ctx.fillRect(14 + segW * 2, stripY, segW, 5);

  // 3. 顶部工业评级铭牌区（PSA 工业封存头）
  const headY = 26;
  const headH = 104;
  ctx.fillStyle = '#161616';
  ctx.fillRect(20, headY, W - 40, headH);

  // 左侧品相黄块（切角感）
  ctx.fillStyle = isCrown ? '#FFFA00' : (r.tier >= 3 ? '#FFFA00' : '#E4E4E0');
  ctx.beginPath();
  ctx.moveTo(28, headY + 10);
  ctx.lineTo(156, headY + 10);
  ctx.lineTo(156, headY + headH - 22);
  ctx.lineTo(142, headY + headH - 10);
  ctx.lineTo(28, headY + headH - 10);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#161616';
  ctx.textAlign = 'center';
  ctx.font = '800 32px "Saira", system-ui, sans-serif';
  ctx.fillText(grade.code, 92, headY + 50);
  ctx.font = '700 17px "Microsoft YaHei", sans-serif';
  ctx.fillText(grade.name, 92, headY + 80);

  // 中部编号 + 遗物英文与中文名
  ctx.textAlign = 'left';
  ctx.fillStyle = '#A3A3A3';
  ctx.font = '700 18px "Saira", monospace';
  ctx.fillText(`// ${relic.id}  │  AD ${relic.year}  │  ${r.label}`, 176, headY + 34);

  ctx.fillStyle = isCrown ? '#FFFA00' : '#FFFFFF';
  ctx.font = '900 36px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(relic.name, 176, headY + 82, W - 260);

  // 右侧稀有度等级块
  ctx.textAlign = 'right';
  ctx.fillStyle = isCrown ? '#FFFA00' : '#FFFFFF';
  ctx.font = '900 28px "Saira", monospace';
  ctx.fillText(r.rank, W - 36, headY + 66);

  // 4. 中央遗物封存展示窗
  const artX = 24;
  const artY = 144;
  const artW = W - 48;
  const artH = 560;

  drawRelicArtwork(ctx, relic, artX, artY, artW, artH);
  ctx.strokeStyle = isCrown ? '#FFFA00' : '#161616';
  ctx.lineWidth = 3;
  ctx.strokeRect(artX, artY, artW, artH);

  // 5. 底部考古鉴定报告区
  const botY = 720;
  const botH = H - botY - 24;
  ctx.fillStyle = isCrown ? '#221C0A' : isFull ? '#22262E' : '#FFFFFF';
  ctx.fillRect(24, botY, W - 48, botH);
  ctx.strokeStyle = isCrown ? 'rgba(255,250,0,0.5)' : isFull ? '#3A3F4B' : '#161616';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, botY, W - 48, botH);

  // 斜线斑马装饰带
  drawHatch(ctx, 24, botY, W - 48, 28, isCrown ? 'rgba(255,250,0,0.22)' : 'rgba(22,22,22,0.12)', 10);

  ctx.fillStyle = isCrown ? '#FFFA00' : isFull ? '#FFFA00' : '#161616';
  ctx.textAlign = 'left';
  ctx.font = '800 17px "Saira", monospace';
  ctx.fillText('// ARCHAEOLOGICAL APPRAISAL · 3026 鉴定报告', 40, botY + 21);

  // 搞笑鉴定正文
  ctx.fillStyle = isCrown || isFull ? '#F4F4F2' : '#161616';
  ctx.font = '500 26px "Microsoft YaHei", "PingFang SC", sans-serif';
  wrapText(ctx, relic.appraisal, 42, botY + 68, W - 84, 38);

  // 底部元数据条（基础产出 + 条形码）
  const footY = H - 78;
  ctx.strokeStyle = isCrown ? 'rgba(255,250,0,0.35)' : '#D9D9D6';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(40, footY - 12); ctx.lineTo(W - 40, footY - 12); ctx.stroke();

  ctx.fillStyle = isCrown || isFull ? '#A3A3A3' : '#5C5C5C';
  ctx.font = '700 18px "Saira", monospace';
  ctx.fillText(`BASE ${relic.baseIncome} CR  │  MULT ×${r.incomeMult}`, 42, footY + 22);
  drawBarcode(ctx, W - 210, footY, 168, 28, isCrown || isFull ? '#EDEDED' : '#161616');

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
    mctx.fillRect(12, 72, 336, 280);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const maskMap = new THREE.CanvasTexture(maskCanvas);

  const result = {
    map,
    maskMap,
    dataUrl: canvas.toDataURL('image/webp', 0.86)
  };
  slabCache.set(cacheKey, result);
  return result;
}

/**
 * 3026 工业收容封存板背面贴图
 */
export function getSpecimenBackTexture() {
  if (cachedBack) return cachedBack;
  const W = 512;
  const H = 720;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#161616';
  ctx.fillRect(0, 0, W, H);
  drawHatch(ctx, 20, 20, W - 40, H - 40, 'rgba(255,255,255,0.06)', 18);

  ctx.strokeStyle = '#FFFA00';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // 中心工业徽章
  ctx.fillStyle = '#FFFA00';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 90, H / 2 - 46);
  ctx.lineTo(W / 2 + 90, H / 2 - 46);
  ctx.lineTo(W / 2 + 90, H / 2 + 28);
  ctx.lineTo(W / 2 + 68, H / 2 + 46);
  ctx.lineTo(W / 2 - 90, H / 2 + 46);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#161616';
  ctx.textAlign = 'center';
  ctx.font = '900 38px "Saira", monospace';
  ctx.fillText('3026', W / 2, H / 2 + 2);
  ctx.font = '800 18px "Saira", monospace';
  ctx.fillText('E-WASTE LAB', W / 2, H / 2 + 30);

  ctx.fillStyle = '#A3A3A3';
  ctx.font = '700 16px monospace';
  ctx.fillText('SEALED ARCHAEOLOGICAL SPECIMEN', W / 2, 86);
  ctx.fillText('DO NOT EXPOSE TO MOISTURE', W / 2, H - 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedBack = tex;
  return tex;
}

/**
 * 生成 3D 工业防静电真空考古密封袋正面贴图（完全原创工业美学！）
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

  // 工业防静电铝箔渐变底色
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, stratum.stripeColor);
  g.addColorStop(0.42, stratum.bagColor);
  g.addColorStop(0.65, '#4b5058');
  g.addColorStop(1, stratum.stripeColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // 顶部与底部热封机械压纹
  const crimpH = 96;
  for (const y0 of [0, H - crimpH]) {
    ctx.fillStyle = '#D4D4D0';
    ctx.fillRect(0, y0, W, crimpH);
    ctx.fillStyle = 'rgba(22,22,22,0.18)';
    for (let x = 8; x < W; x += 18) ctx.fillRect(x, y0, 6, crimpH);
  }

  // 撕裂虚线与工业箭头（y = 180，与 3D 撕裂顶点 86% 精准对齐）
  const tearY = 180;
  ctx.fillStyle = '#161616';
  ctx.fillRect(0, tearY - 18, W, 36);
  ctx.strokeStyle = stratum.bagAccent;
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.beginPath(); ctx.moveTo(16, tearY); ctx.lineTo(W - 16, tearY); ctx.stroke();
  ctx.setLineDash([]);

  // 顶部三色工业条
  const sw = (W - 96) / 3;
  ctx.fillStyle = '#FF00F0'; ctx.fillRect(48, 224, sw, 8);
  ctx.fillStyle = '#FFFA00'; ctx.fillRect(48 + sw, 224, sw, 8);
  ctx.fillStyle = '#00FFA2'; ctx.fillRect(48 + sw * 2, 224, sw, 8);

  // 顶部地层大编号
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.font = '800 32px "Saira", monospace';
  ctx.fillText(`// ${stratum.code}`, 52, 290);

  ctx.fillStyle = stratum.bagAccent;
  ctx.textAlign = 'right';
  ctx.font = '900 44px "Saira", monospace';
  ctx.fillText(stratum.era, W - 52, 294);

  // 中央超大工业警示标签卡（切角风格）
  ctx.fillStyle = '#F4F4F2';
  ctx.beginPath();
  ctx.moveTo(48, 336);
  ctx.lineTo(W - 48, 336);
  ctx.lineTo(W - 48, 868);
  ctx.lineTo(W - 104, 924);
  ctx.lineTo(48, 924);
  ctx.closePath();
  ctx.fill();

  // 斜线警示带
  drawHatch(ctx, 48, 336, W - 96, 52, 'rgba(22,22,22,0.16)', 14);
  ctx.fillStyle = '#161616';
  ctx.textAlign = 'left';
  ctx.font = '800 22px "Saira", monospace';
  ctx.fillText('ESD STATIC SHIELDING BAG · VACUUM SEALED', 68, 370);

  // 醒目酸黄时代主徽章
  ctx.fillStyle = '#161616';
  ctx.fillRect(72, 418, W - 144, 210);
  ctx.fillStyle = stratum.bagAccent;
  ctx.fillRect(72, 418, 18, 210);

  ctx.fillStyle = '#A3A3A3';
  ctx.font = '700 24px monospace';
  ctx.fillText('ARCHAEOLOGICAL EXCAVATION LOT', 114, 466);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 54px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(stratum.name, 114, 540, W - 200);

  ctx.fillStyle = stratum.bagAccent;
  ctx.font = '800 28px "Saira", monospace';
  ctx.fillText(bagCount > 1 ? `TRIPLE SLASH PACK ×${bagCount}` : 'SINGLE SPECIMEN BAG', 114, 598);

  // 袋内描述与防伪条形码
  ctx.fillStyle = '#161616';
  ctx.font = '600 28px "Microsoft YaHei", sans-serif';
  ctx.fillText(stratum.desc, 74, 690, W - 148);

  // 工业三角警示标 + 编号
  ctx.strokeStyle = '#161616';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(126, 756); ctx.lineTo(174, 844); ctx.lineTo(78, 844); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#161616';
  ctx.textAlign = 'center';
  ctx.font = '900 44px monospace';
  ctx.fillText('!', 126, 832);

  drawBarcode(ctx, 210, 760, 440, 82, '#161616');

  // 底部工业规格字
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.textAlign = 'center';
  ctx.font = '700 24px monospace';
  ctx.fillText('E-WASTE MUSEUM 3026 // GRADE-A SEALED SPECIMEN', W / 2, 1020);
  ctx.fillStyle = stratum.bagAccent;
  ctx.font = '900 28px "Saira", monospace';
  ctx.fillText('SLIDE ALONG DASHED LINE TO UNSEAL', W / 2, 1084);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  bagCache.set(key, tex);
  return tex;
}
