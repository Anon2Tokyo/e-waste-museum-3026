// 遗物插画渲染器：优先加载 public/assets/relics/<id>.png (Gemini 生图)，缺失时无缝使用内置高精矢量实物绘图

const externalImageCache = new Map();
const externalLoadAttempted = new Set();

export function preloadExternalRelicImage(relicId, onLoaded) {
  if (externalImageCache.has(relicId) || externalLoadAttempted.has(relicId)) return;
  externalLoadAttempted.add(relicId);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    externalImageCache.set(relicId, img);
    onLoaded?.(relicId);
  };
  img.src = `/assets/relics/${relicId}.png`;
}

export function drawRelicArtwork(ctx, relic, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);

  // 如果用户已放置 Gemini 生成的高清 PNG，优先绘制！
  const extImg = externalImageCache.get(relic.id);
  if (extImg) {
    const scale = Math.max(w / extImg.width, h / extImg.height);
    const dw = extImg.width * scale;
    const dh = extImg.height * scale;
    ctx.drawImage(extImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    ctx.restore();
    return;
  }

  const isCrown = Boolean(relic.crown);
  const isFull = Boolean(relic.fullArt);

  // 1. 工业考古棚拍底板（纸灰 / 皇冠金黑 / 高级深灰）
  const bg = ctx.createLinearGradient(0, 0, w, h);
  if (isCrown) {
    bg.addColorStop(0, '#1f1907');
    bg.addColorStop(0.5, '#664a0a');
    bg.addColorStop(1, '#1a1405');
  } else if (isFull) {
    bg.addColorStop(0, '#181a1f');
    bg.addColorStop(0.55, '#2b2f38');
    bg.addColorStop(1, '#121316');
  } else {
    bg.addColorStop(0, '#ECECE7');
    bg.addColorStop(1, '#DCDCD5');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 2. 极细工业坐标网格与对焦准星
  ctx.strokeStyle = isCrown ? 'rgba(255,250,0,0.16)' : isFull ? 'rgba(255,255,255,0.08)' : 'rgba(22,22,22,0.07)';
  ctx.lineWidth = 1;
  const step = Math.round(w / 10);
  for (let gx = step; gx < w; gx += step) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
  }
  for (let gy = step; gy < h; gy += step) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
  }

  // 四角工业取景框
  const m = 18;
  const cl = 20;
  ctx.strokeStyle = isCrown ? '#FFFA00' : isFull ? 'rgba(255,250,0,0.65)' : '#161616';
  ctx.lineWidth = 2.5;
  [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]].forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx + dx * cl, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * cl);
    ctx.stroke();
  });

  // 3. 居中绘制对应电子垃圾遗物（归一化 360x360）
  const s = Math.min(w, h) / 360;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(s, s);

  // 底部接触投影
  ctx.fillStyle = isCrown || isFull ? 'rgba(0,0,0,0.45)' : 'rgba(22,22,22,0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 118, 92, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  drawObjectByKey(ctx, relic.artKey, isCrown);
  ctx.restore();

  ctx.restore();
}

function drawObjectByKey(ctx, key, gold) {
  const ink = '#161616';
  const acid = '#FFFA00';

  switch (key) {
    case 'ball_mouse': {
      // 滚轮机械鼠标 + 抠出来的灰色重球
      ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, -85); ctx.bezierCurveTo(0, -135, 65, -130, 75, -160); ctx.stroke();
      ctx.fillStyle = '#E6E2D5';
      ctx.beginPath(); ctx.roundRect(-62, -88, 124, 178, 56); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-62, -16); ctx.lineTo(62, -16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -88); ctx.lineTo(0, -16); ctx.stroke();
      // 旁边展示掏出来的经典灰色滚球
      ctx.fillStyle = '#737373';
      ctx.beginPath(); ctx.arc(78, 66, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a3a3a3';
      ctx.beginPath(); ctx.arc(69, 57, 9, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'cartridge': {
      // 小霸王 999合一 黄卡带
      ctx.fillStyle = '#FACC15'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.roundRect(-84, -96, 168, 184, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#161616'; ctx.fillRect(-66, -72, 132, 108);
      ctx.fillStyle = '#EF4444'; ctx.fillRect(-58, -64, 116, 46);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '900 28px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('999 IN 1', 0, -32);
      ctx.fillStyle = acid; ctx.font = '700 18px monospace'; ctx.fillText('BLOW TO FIX', 0, 12);
      // 底部金手指
      ctx.fillStyle = '#D97706';
      for (let i = -54; i <= 54; i += 12) ctx.fillRect(i, 62, 6, 22);
      break;
    }
    case 'leibi': {
      // 雷碧塑料瓶
      ctx.fillStyle = '#22C55E'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.roundRect(-42, -45, 84, 148, 22); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-42, -32); ctx.lineTo(-18, -92); ctx.lineTo(18, -92); ctx.lineTo(42, -32); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#16A34A'; ctx.fillRect(-20, -108, 40, 18); ctx.strokeRect(-20, -108, 40, 18);
      // 标签
      ctx.fillStyle = '#15803D'; ctx.fillRect(-42, -4, 84, 58); ctx.strokeRect(-42, -4, 84, 58);
      ctx.fillStyle = acid; ctx.font = '900 32px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('雷 碧', 0, 36);
      break;
    }
    case 'crt': {
      // 大屁股 CRT 显示器
      ctx.fillStyle = '#DDD9C8'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.fillRect(-102, -96, 204, 160); ctx.strokeRect(-102, -96, 204, 160);
      // 蓝屏微弯显像管
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath(); ctx.roundRect(-80, -76, 160, 118, 18); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.font = '700 18px monospace'; ctx.textAlign = 'center';
      ctx.fillText(':( FATAL ERR', 0, -24);
      ctx.fillText('HIT TOP x2', 0, 8);
      // 底座
      ctx.fillStyle = '#C9C4B0';
      ctx.beginPath(); ctx.moveTo(-44, 64); ctx.lineTo(44, 64); ctx.lineTo(68, 98); ctx.lineTo(-68, 98); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    }
    case 'nokia': {
      // 砸碎地砖的诺基亚 3310
      // 裂开的花岗岩地板线
      ctx.strokeStyle = '#161616'; ctx.lineWidth = 4;
      [[-115, 76, -32, 92], [115, 74, 38, 92], [-76, 118, -18, 96], [85, 116, 28, 96]].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      });
      ctx.fillStyle = '#1E3A5F'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.roundRect(-52, -104, 104, 202, 26); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#CBD5E1'; ctx.beginPath(); ctx.roundRect(-40, -76, 80, 74, 10); ctx.fill(); ctx.stroke();
      // 经典绿屏 + 满格电
      ctx.fillStyle = '#84CC16'; ctx.fillRect(-32, -66, 64, 46); ctx.strokeRect(-32, -66, 64, 46);
      ctx.fillStyle = ink; ctx.font = '700 14px monospace'; ctx.textAlign = 'center'; ctx.fillText('NOKIA', 0, -50);
      ctx.fillText('BAT 98%', 0, -30);
      // 按键阵列
      ctx.fillStyle = '#E2E8F0';
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
          ctx.fillRect(-34 + c * 26, 14 + r * 18, 16, 10);
        }
      }
      break;
    }
    case 'matrix_card': {
      // 皇冠纯金 QQ 太阳号密保卡
      ctx.fillStyle = '#FACC15'; ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 6;
      ctx.fillRect(-108, -74, 216, 148); ctx.strokeRect(-108, -74, 216, 148);
      ctx.fillStyle = '#161616'; ctx.fillRect(-108, -74, 216, 36);
      ctx.fillStyle = acid; ctx.font = '900 18px monospace'; ctx.textAlign = 'center';
      ctx.fillText('LV.99  SUN-SUN-SUN', 0, -50);
      // 坐标矩阵格
      ctx.strokeStyle = '#713F12'; ctx.lineWidth = 2; ctx.fillStyle = '#422006'; ctx.font = '700 14px monospace';
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 6; c++) {
          const gx = -94 + c * 32;
          const gy = -26 + r * 23;
          ctx.strokeRect(gx, gy, 28, 20);
          ctx.fillText(String((r * 17 + c * 23 + 11) % 99).padStart(2, '0'), gx + 14, gy + 15);
        }
      }
      break;
    }
    case 'earbuds': {
      // 缠成死结的有线耳机
      ctx.strokeStyle = ink; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-70, -60);
      ctx.bezierCurveTo(95, -90, -110, 40, 80, 10);
      ctx.bezierCurveTo(110, -55, -80, -30, -50, 75);
      ctx.bezierCurveTo(25, 115, 90, 50, -15, 20);
      ctx.bezierCurveTo(-90, 10, 40, -105, 72, -52);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 5; ctx.stroke();
      // 左右耳塞
      [[-70, -60], [72, -52]].forEach(([ex, ey]) => {
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = ink; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(ex, ey, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
      // 3.5mm 插头
      ctx.fillStyle = '#94A3B8'; ctx.fillRect(-10, 82, 20, 34); ctx.strokeRect(-10, 82, 20, 34);
      break;
    }
    case 'shanzhai': {
      // 跑马灯四喇叭山寨机
      ctx.fillStyle = '#18181B'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.fillRect(-58, -104, 116, 208); ctx.strokeRect(-58, -104, 116, 208);
      // 天线
      ctx.beginPath(); ctx.moveTo(42, -104); ctx.lineTo(54, -152); ctx.stroke();
      // 四角巨型喇叭 + 跑马灯
      [[-32, -62, '#FF00F0'], [32, -62, '#00FFA2'], [-32, 62, '#FFFA00'], [32, 62, '#38BDF8']].forEach(([sx, sy, col]) => {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(sx, sy, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#161616'; ctx.beginPath(); ctx.arc(sx, sy, 12, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#FFFA00'; ctx.font = '900 18px monospace'; ctx.textAlign = 'center'; ctx.fillText('HI-FI 99dB', 0, 6);
      break;
    }
    case 'powerbank': {
      // 鼓包两万毫安砖头充电宝
      ctx.fillStyle = '#E5E7EB'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-64, -96); ctx.quadraticCurveTo(0, -108, 64, -96);
      ctx.quadraticCurveTo(82, 0, 64, 96);
      ctx.quadraticCurveTo(0, 108, -64, 96);
      ctx.quadraticCurveTo(-82, 0, -64, -96);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = ink; ctx.fillRect(-36, -68, 72, 34);
      ctx.fillStyle = acid; ctx.font = '900 22px monospace'; ctx.textAlign = 'center'; ctx.fillText('188%', 0, -44);
      ctx.fillStyle = '#EF4444'; ctx.font = '900 16px sans-serif'; ctx.fillText('CAUTION: SWELL', 0, 32);
      break;
    }
    case 'heater': {
      // 宿舍小太阳
      ctx.fillStyle = '#CBD5E1'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, -16, 86, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const rg = ctx.createRadialGradient(0, -16, 8, 0, -16, 72);
      rg.addColorStop(0, '#FEF08A'); rg.addColorStop(0.5, '#F97316'); rg.addColorStop(1, '#991B1B');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, -16, 68, 0, Math.PI * 2); ctx.fill();
      // 网罩
      ctx.strokeStyle = '#161616'; ctx.lineWidth = 2.5;
      for (let r = 20; r <= 70; r += 16) { ctx.beginPath(); ctx.arc(0, -16, r, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = '#475569'; ctx.fillRect(-44, 72, 88, 28); ctx.strokeRect(-44, 72, 88, 28);
      break;
    }
    case 'gpu1060':
    case 'gpu4090': {
      // 矿卡 1060 / RGB 4090
      const is4090 = key === 'gpu4090';
      ctx.fillStyle = is4090 ? '#18181B' : '#27272A'; ctx.strokeStyle = is4090 ? acid : ink; ctx.lineWidth = 5;
      ctx.fillRect(-118, -56, 236, 112); ctx.strokeRect(-118, -56, 236, 112);
      const fans = is4090 ? [-74, 0, 74] : [-48, 48];
      fans.forEach((fx, idx) => {
        ctx.fillStyle = '#09090B'; ctx.beginPath(); ctx.arc(fx, 0, is4090 ? 32 : 42, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = is4090 ? ['#FF00F0', '#FFFA00', '#00FFA2'][idx] : '#EAB308';
        ctx.lineWidth = 4; ctx.stroke();
        ctx.fillStyle = '#52525B'; ctx.beginPath(); ctx.arc(fx, 0, 10, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = is4090 ? '#00FFA2' : '#F97316'; ctx.font = '900 18px monospace'; ctx.textAlign = 'center';
      ctx.fillText(is4090 ? 'RTX 4090 // 600W' : 'GTX 1060 // 7YR', 0, -68);
      break;
    }
    case 'tablet': {
      ctx.fillStyle = '#1E293B'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.fillRect(-98, -74, 196, 148); ctx.strokeRect(-98, -74, 196, 148);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(-84, -60, 168, 120);
      // 蛛网裂纹
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
      [[-84, -60], [84, -40], [-40, 60], [60, 60], [10, -60], [-84, 30]].forEach(([tx, ty]) => {
        ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(tx, ty); ctx.stroke();
      });
      ctx.beginPath(); ctx.arc(-12, -8, 28, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'keyboard': {
      ctx.fillStyle = '#18181B'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.fillRect(-118, -54, 236, 108); ctx.strokeRect(-118, -54, 236, 108);
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 9; c++) {
          ctx.fillStyle = (r === 0 && c === 0) ? '#EF4444' : (r === 2 && c === 4) ? acid : '#E5E7EB';
          ctx.fillRect(-106 + c * 24, -42 + r * 22, 18, 16);
        }
      }
      ctx.fillStyle = '#161616'; ctx.font = '900 18px monospace'; ctx.textAlign = 'center';
      ctx.fillText('CLICK! CLICK! 85dB', 0, 82);
      break;
    }
    case 'hdd': {
      ctx.fillStyle = '#D4D4D8'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.fillRect(-76, -98, 152, 196); ctx.strokeRect(-76, -98, 152, 196);
      ctx.fillStyle = '#161616'; ctx.fillRect(-58, -78, 116, 86);
      ctx.fillStyle = acid; ctx.font = '700 15px monospace'; ctx.textAlign = 'center';
      ctx.fillText('FINAL_v12.psd', 0, -44);
      ctx.fillStyle = '#FFFFFF'; ctx.fillText('REAL_FINAL.psd', 0, -16);
      ctx.fillStyle = '#71717A'; ctx.beginPath(); ctx.arc(0, 48, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    }
    case 'badge': {
      ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(-26, -135); ctx.lineTo(0, -82); ctx.lineTo(26, -135); ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.fillRect(-66, -78, 132, 174); ctx.strokeRect(-66, -78, 132, 174);
      ctx.fillStyle = '#161616'; ctx.fillRect(-66, -78, 132, 34);
      ctx.fillStyle = acid; ctx.font = '900 16px monospace'; ctx.textAlign = 'center'; ctx.fillText('STAFF // SLACK', 0, -56);
      ctx.fillStyle = '#CBD5E1'; ctx.fillRect(-34, -26, 68, 68); ctx.strokeRect(-34, -26, 68, 68);
      ctx.fillStyle = ink; ctx.font = '900 22px sans-serif'; ctx.fillText('在坑位', 0, 74);
      break;
    }
    case 'phone4': {
      ctx.fillStyle = '#09090B'; ctx.strokeStyle = '#E4E4E7'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.roundRect(-58, -110, 116, 220, 18); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1E293B'; ctx.fillRect(-48, -80, 96, 152);
      ctx.fillStyle = '#FFFFFF'; ctx.font = '700 14px monospace'; ctx.textAlign = 'center';
      ctx.fillText('NO SERVICE', 0, -48);
      ctx.strokeStyle = '#71717A'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 90, 13, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'btc_usb': {
      // 皇冠纯金 10000 BTC U盘
      ctx.fillStyle = '#E5E7EB'; ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 5;
      ctx.fillRect(-32, -118, 64, 54); ctx.strokeRect(-32, -118, 64, 54);
      ctx.fillStyle = '#161616'; ctx.fillRect(-20, -104, 14, 18); ctx.fillRect(6, -104, 14, 18);
      const ug = ctx.createLinearGradient(-56, -64, 56, 108);
      ug.addColorStop(0, '#FEF08A'); ug.addColorStop(0.5, '#EAB308'); ug.addColorStop(1, '#A16207');
      ctx.fillStyle = ug; ctx.fillRect(-56, -64, 112, 170); ctx.strokeRect(-56, -64, 112, 170);
      ctx.fillStyle = '#161616'; ctx.font = '900 58px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('₿', 0, 26);
      ctx.font = '900 18px monospace'; ctx.fillText('10,000 BTC', 0, 74);
      break;
    }
    case 'prompt_stone': {
      ctx.fillStyle = '#52525B'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-78, 104); ctx.lineTo(-68, -94); ctx.lineTo(0, -114); ctx.lineTo(68, -94); ctx.lineTo(78, 104); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = acid; ctx.font = '900 20px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('再大气一点', 0, -34);
      ctx.fillText('不能有AI味', 0, 12);
      ctx.fillText('五彩斑斓的黑', 0, 58);
      break;
    }
    case 'dino': {
      // 404 离线像素恐龙
      ctx.fillStyle = '#161616';
      const px = 12;
      const blocks = [
        [1, -6, 5, 3], [0, -3, 3, 4], [-3, 1, 6, 4], [-5, 0, 2, 3], [-2, 5, 2, 3], [2, 5, 2, 3], [3, -1, 2, 1]
      ];
      blocks.forEach(([bx, by, bw, bh]) => ctx.fillRect(bx * px, by * px, bw * px, bh * px));
      ctx.fillStyle = acid; ctx.fillRect(2 * px, -5 * px, px, px);
      ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-110, 96); ctx.lineTo(110, 96); ctx.stroke();
      break;
    }
    case 'coffee': {
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = ink; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-58, -68); ctx.lineTo(58, -68); ctx.lineTo(44, 96); ctx.lineTo(-44, 96); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#451A03'; ctx.beginPath(); ctx.moveTo(-51, -18); ctx.lineTo(51, -18); ctx.lineTo(42, 92); ctx.lineTo(-42, 92); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#161616'; ctx.fillRect(-66, -86, 132, 20); ctx.strokeRect(-66, -86, 132, 20);
      ctx.fillStyle = acid; ctx.fillRect(-6, -130, 12, 46); ctx.strokeRect(-6, -130, 12, 46);
      break;
    }
    case 'power_strip': {
      ctx.fillStyle = '#F8FAFC'; ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 6;
      ctx.fillRect(-114, -38, 228, 76); ctx.strokeRect(-114, -38, 228, 76);
      for (let i = -80; i <= 40; i += 40) {
        ctx.fillStyle = '#161616'; ctx.fillRect(i, -16, 22, 32);
      }
      ctx.fillStyle = '#EF4444'; ctx.fillRect(76, -18, 24, 36);
      ctx.fillStyle = acid; ctx.font = '900 22px monospace'; ctx.textAlign = 'center'; ctx.fillText('78°C OVERLOAD', 0, -58);
      break;
    }
    case 'exit_pass': {
      ctx.fillStyle = acid; ctx.strokeStyle = ink; ctx.lineWidth = 6;
      ctx.fillRect(-104, -68, 208, 136); ctx.strokeRect(-104, -68, 208, 136);
      ctx.fillStyle = ink; ctx.font = '900 32px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('18:00 准点下班', 0, -4);
      ctx.font = '700 18px monospace'; ctx.fillText('MYTHICAL PERMIT // AD 2026', 0, 38);
      break;
    }
    case 'agi_core': {
      // 2026 黄金 AGI 黑盒核心
      ctx.fillStyle = '#161616'; ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 7;
      ctx.fillRect(-86, -86, 172, 172); ctx.strokeRect(-86, -86, 172, 172);
      ctx.strokeStyle = acid; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = acid; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
      ctx.font = '900 20px monospace'; ctx.textAlign = 'center'; ctx.fillText('AGI-2026 // LIVE', 0, 118);
      break;
    }
    default: {
      ctx.fillStyle = gold ? acid : ink;
      ctx.fillRect(-50, -50, 100, 100);
    }
  }
}
