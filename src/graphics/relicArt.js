import { RELICS } from '../data/relics.js';

// 统一加载并管理 Gemini 生成的全部 24 件像素遗物精灵图 + 6 张博物馆/UI 精灵图

const relicImageCache = new Map();
const uiImageCache = new Map();
const loadListeners = new Set();

const UI_SPRITE_FILES = [
  'pedestal_marble',
  'pedestal_gold',
  'icon_pack',
  'icon_uv',
  'icon_shard',
  'icon_promo'
];

export function onAssetsLoaded(fn) {
  loadListeners.add(fn);
  return () => loadListeners.delete(fn);
}

function notifyAssetLoaded(key) {
  for (const fn of loadListeners) fn(key);
}

const BASE = import.meta.env.BASE_URL;

export function preloadAllGameSprites() {
  for (const r of RELICS) {
    if (relicImageCache.has(r.id)) continue;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      relicImageCache.set(r.id, img);
      notifyAssetLoaded(r.id);
    };
    img.src = `${BASE}assets/relics/${r.id}.png`;
  }

  for (const name of UI_SPRITE_FILES) {
    if (uiImageCache.has(name)) continue;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      uiImageCache.set(name, img);
      notifyAssetLoaded(name);
    };
    img.src = `${BASE}assets/ui/${name}.png`;
  }
}

export function preloadExternalRelicImage(relicId, onLoaded) {
  if (relicImageCache.has(relicId)) return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    relicImageCache.set(relicId, img);
    onLoaded?.(relicId);
    notifyAssetLoaded(relicId);
  };
  img.src = `${BASE}assets/relics/${relicId}.png`;
}

export function getRelicImage(relicId) {
  return relicImageCache.get(relicId) || null;
}

export function getUiSprite(name) {
  return uiImageCache.get(name) || null;
}

/**
 * 绘制遗物在 3D 藏品卡画框内的完整像素艺术画面（含复古像素放射星芒背景 + Gemini 锐利像素遗物）
 */
export function drawRelicArtwork(ctx, relic, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);

  const isCrown = Boolean(relic.crown);
  const isFull = Boolean(relic.fullArt);

  // 1. Digseum 复古像素深色/金辉背景
  const bg = ctx.createRadialGradient(w / 2, h * 0.48, 12, w / 2, h / 2, Math.max(w, h) * 0.72);
  if (isCrown) {
    bg.addColorStop(0, '#5E430F');
    bg.addColorStop(0.55, '#2E2009');
    bg.addColorStop(1, '#120D05');
  } else if (isFull) {
    bg.addColorStop(0, '#1D3C3A');
    bg.addColorStop(0.6, '#132423');
    bg.addColorStop(1, '#0B1212');
  } else {
    bg.addColorStop(0, '#303238');
    bg.addColorStop(1, '#18191D');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 2. 细腻像素棋盘暗格纹（纯正 16-bit 游戏展柜质感）
  const tile = 16;
  ctx.fillStyle = isCrown ? 'rgba(248, 216, 72, 0.06)' : 'rgba(255, 255, 255, 0.035)';
  for (let py = 0; py < h; py += tile) {
    for (let px = 0; px < w; px += tile) {
      if (((px / tile) + (py / tile)) % 2 === 0) {
        ctx.fillRect(px, py, tile, tile);
      }
    }
  }

  // 3. 稀有度像素星光点缀
  if (isCrown || isFull) {
    ctx.fillStyle = isCrown ? '#F8D848' : '#5CE1D6';
    const stars = [[0.16, 0.2], [0.84, 0.22], [0.2, 0.78], [0.82, 0.75], [0.5, 0.12]];
    for (const [sx, sy] of stars) {
      const px = Math.round(w * sx);
      const py = Math.round(h * sy);
      ctx.fillRect(px - 2, py - 8, 4, 16);
      ctx.fillRect(px - 8, py - 2, 16, 4);
    }
  }

  // 4. 居中锐利绘制 Gemini 像素遗物精灵图！
  const img = relicImageCache.get(relic.id);
  if (img) {
    ctx.imageSmoothingEnabled = false;
    const pad = Math.min(w, h) * 0.1;
    const maxS = Math.min(w - pad * 2, h - pad * 2);
    const scale = Math.min(maxS / img.width, maxS / img.height);
    const dw = Math.round(img.width * scale);
    const dh = Math.round(img.height * scale);
    const dx = Math.round((w - dw) / 2);
    const dy = Math.round((h - dh) / 2);
    ctx.drawImage(img, dx, dy, dw, dh);
  } else {
    // 极短加载间隙的像素占位框
    ctx.fillStyle = '#444444';
    ctx.fillRect(w / 2 - 40, h / 2 - 40, 80, 80);
  }

  ctx.restore();
}
