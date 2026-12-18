import { RARITY, getConditionGrade } from '../data/relics.js';
import { drawRelicArtwork } from '../graphics/relicArt.js';
import { gameState } from '../core/gameState.js';
import { soundEngine } from '../core/soundEngine.js';

/**
 * 全屏 2.5D 实时工业考古博物馆主世界（Digseum 游戏核心感！）
 * - 真正有建筑围墙、抛光地砖、入口闸机、2.5D 立体展台底座与聚光灯柱的博物馆大厅
 * - 展品微缩实物直接悬浮在展台上（而非生硬贴网页卡片）
 * - Q 版星际游客排着队进门围观、冒爆笑弹幕、抛物线爆出亮黄信用币并吸向左上角计数器！
 */
export class MuseumCanvas {
  constructor(canvas, onRelicInspect) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onRelicInspect = onRelicInspect;

    this.pausedVisual = false; // 打开覆盖层时仍低频/暂停绘制但经济照常运转
    this.visitors = [];
    this.coins = [];
    this.popups = [];
    this.danmakus = [];
    this.pulses = [];
    this.pedestals = [];
    this.relicSpriteCache = new Map();

    this.spawnTimer = 0.4;
    this.elapsed = 0;
    this.lastTs = performance.now();

    this._bindEvents();
    this.resize();
    requestAnimationFrame((ts) => this._loop(ts));
  }

  setPausedVisual(paused) {
    this.pausedVisual = paused;
    if (!paused) {
      this.syncExhibits();
      this.lastTs = performance.now();
    }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.syncExhibits();
  }

  // 把每件遗物预渲染成透明底/清晰微缩实物精灵，供展台高速 60fps 悬浮绘制
  _getRelicSprite(relic) {
    if (this.relicSpriteCache.has(relic.id)) return this.relicSpriteCache.get(relic.id);
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    const cctx = c.getContext('2d');
    drawRelicArtwork(cctx, relic, 0, 0, 160, 160);
    this.relicSpriteCache.set(relic.id, c);
    return c;
  }

  syncExhibits() {
    const displayed = gameState.getDisplayedRelics();
    const maxSlots = gameState.getMaxDisplaySlots();

    // 建筑内墙边界（手机竖屏与桌面自适应居中大厅）
    const roomW = Math.min(this.w - 20, 760);
    const roomH = this.h - 196;
    this.room = {
      x: (this.w - roomW) / 2,
      y: 84,
      w: roomW,
      h: Math.max(260, roomH)
    };

    const cols = roomW < 420 ? 3 : roomW < 620 ? 4 : 6;
    const rows = Math.ceil(maxSlots / cols);
    const innerPadX = 18;
    const innerTop = 44;
    const innerBot = 68;
    const usableW = this.room.w - innerPadX * 2;
    const usableH = Math.max(160, this.room.h - innerTop - innerBot);

    const cellW = usableW / cols;
    const cellH = Math.min(138, usableH / Math.max(2, rows));

    this.pedestals = [];
    for (let i = 0; i < maxSlots; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = this.room.x + innerPadX + col * cellW + cellW / 2;
      const cy = this.room.y + innerTop + row * cellH + cellH / 2;
      const item = displayed[i] || null;
      if (item) this._getRelicSprite(item.relic);

      this.pedestals.push({
        index: i,
        x: cx,
        y: cy,
        w: Math.min(cellW - 14, 88),
        h: Math.min(cellH - 18, 94),
        item
      });
    }
  }

  // 主动技能或点击地板触发招客声呐波
  triggerSonarPulse(x = this.w / 2, y = this.h * 0.55) {
    soundEngine.playClick();
    this.pulses.push({ x, y, r: 10, maxR: 130, life: 0.5 });
    if (this.pedestals.some(p => p.item)) {
      const addCount = this.visitors.length < 18 ? 2 : 1;
      for (let i = 0; i < addCount; i++) this._spawnVisitor(true);
      for (const v of this.visitors) {
        if (Math.hypot(v.x - x, v.y - y) < 160 && v.state === 'VIEW') {
          v.viewTimer = Math.min(v.viewTimer, 0.06);
        }
      }
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.resize());

    this.canvas.addEventListener('click', (e) => {
      if (this.pausedVisual) return;
      const x = e.clientX;
      const y = e.clientY;

      // 点到已有展品的立体展台 -> 360° 标本鉴赏
      for (const p of this.pedestals) {
        if (p.item && Math.abs(x - p.x) < p.w * 0.55 && Math.abs(y - p.y) < p.h * 0.55) {
          soundEngine.playClick();
          this.onRelicInspect?.(p.item.relic, p.item.count);
          return;
        }
      }

      // 点空地 -> 招客声呐波！
      this.triggerSonarPulse(x, y);
    });
  }

  _spawnVisitor(boosted = false) {
    const active = this.pedestals.filter(p => p.item);
    if (active.length === 0) return;

    const target = active[Math.floor(Math.random() * active.length)];
    const isVip = gameState.getTechLevel('vip_tour') > 0 && Math.random() < 0.24;
    const gateX = this.room.x + this.room.w * 0.5 + (Math.random() - 0.5) * 64;
    const gateY = this.room.y + this.room.h + 18;

    this.visitors.push({
      x: gateX,
      y: gateY,
      tx: target.x + (Math.random() - 0.5) * 28,
      ty: target.y + target.h * 0.45 + 10,
      pedestal: target,
      speed: (isVip ? 94 : 74 + Math.random() * 26) * (boosted ? 1.38 : 1),
      state: 'ENTER',
      viewTimer: 0.95 + Math.random() * 0.8,
      isVip,
      bob: Math.random() * Math.PI * 2,
      coat: isVip ? '#FFFA00' : ['#1E242B', '#2E3947', '#3B3647', '#2B4036', '#4A3228'][Math.floor(Math.random() * 5)],
      visor: isVip ? '#FF00F0' : ['#00FFA2', '#38BDF8', '#FFFA00'][Math.floor(Math.random() * 3)]
    });
  }

  _spawnCoins(x, y, totalGain, isVip) {
    const num = isVip ? 5 : 3;
    for (let i = 0; i < num; i++) {
      this.coins.push({
        x,
        y: y - 16,
        vx: (Math.random() - 0.5) * 95,
        vy: -110 - Math.random() * 65,
        groundY: y + 6 + Math.random() * 10,
        age: 0,
        phase: 'BOUNCE', // BOUNCE -> FLY_HUD
        isVip,
        val: i === 0 ? totalGain : 0
      });
    }
  }

  _loop(ts) {
    requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min((ts - this.lastTs) / 1000, 0.08);
    this.lastTs = ts;
    this.elapsed += dt;

    // 覆盖层打开时后台稳步结算经济
    if (this.pausedVisual) {
      this._bgAcc = (this._bgAcc || 0) + dt;
      if (this._bgAcc >= 1.0) {
        const inc = gameState.getEstimatedIncomePerSec();
        if (inc > 0) gameState.addCredits(inc);
        this._bgAcc -= 1.0;
      }
      return;
    }

    this._update(dt);
    this._draw();
  }

  _update(dt) {
    const activeCount = this.pedestals.filter(p => p.item).length;
    if (activeCount > 0) {
      const rate = gameState.getVisitorRateMult();
      const cap = Math.min(24, Math.round(5 + activeCount * 1.1 * rate));
      this.spawnTimer -= dt * rate;
      if (this.spawnTimer <= 0 && this.visitors.length < cap) {
        this._spawnVisitor(false);
        this.spawnTimer = 1.05;
      }
    }

    // 游客寻路与围观打赏
    for (let i = this.visitors.length - 1; i >= 0; i--) {
      const v = this.visitors[i];
      v.bob += dt * 11;

      if (v.state === 'ENTER' || v.state === 'LEAVE') {
        const dx = v.tx - v.x;
        const dy = v.ty - v.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 6) {
          if (v.state === 'ENTER') v.state = 'VIEW';
          else { this.visitors.splice(i, 1); continue; }
        } else {
          v.x += (dx / dist) * v.speed * dt;
          v.y += (dy / dist) * v.speed * dt;
        }
      } else {
        v.viewTimer -= dt;
        if (v.viewTimer <= 0) {
          const item = v.pedestal.item;
          if (item) {
            const gain = Math.max(1, Math.round(gameState.getRelicValue(item.relic.id) * (v.isVip ? 4 : 1)));
            this._spawnCoins(v.x, v.y, gain, v.isVip);
            soundEngine.playCoin(v.isVip);

            this.popups.push({
              x: v.x,
              y: v.y - 28,
              text: `+${gain}`,
              isVip: v.isVip,
              life: 0.95
            });

            if (this.danmakus.length < 5 && Math.random() < 0.78) {
              const lines = item.relic.danmaku;
              this.danmakus.push({
                x: Math.max(78, Math.min(this.w - 78, v.x)),
                y: v.y - 46,
                text: lines[Math.floor(Math.random() * lines.length)],
                isVip: v.isVip,
                life: 2.2
              });
            }
          }
          v.state = 'LEAVE';
          v.tx = this.room.x + this.room.w * 0.5 + (Math.random() - 0.5) * 60;
          v.ty = this.room.y + this.room.h + 28;
        }
      }
    }

    // 金币抛物线弹跳 -> 飞入左上角 CR 计数器！
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.age += dt;
      if (c.phase === 'BOUNCE') {
        c.vy += 420 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (c.y >= c.groundY) {
          c.y = c.groundY;
          c.vy = -c.vy * 0.42;
          c.vx *= 0.65;
        }
        if (c.age > 0.52) c.phase = 'FLY_HUD';
      } else {
        // 飞向左上角 (78, 36)
        const dx = 78 - c.x;
        const dy = 36 - c.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 18) {
          if (c.val > 0) gameState.addCredits(c.val);
          this.coins.splice(i, 1);
          continue;
        }
        c.x += (dx / dist) * 680 * dt;
        c.y += (dy / dist) * 680 * dt;
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].y -= dt * 38;
      this.popups[i].life -= dt;
      if (this.popups[i].life <= 0) this.popups.splice(i, 1);
    }

    for (let i = this.danmakus.length - 1; i >= 0; i--) {
      this.danmakus[i].y -= dt * 15;
      this.danmakus[i].life -= dt;
      if (this.danmakus[i].life <= 0) this.danmakus.splice(i, 1);
    }

    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.r += (p.maxR - p.r) * Math.min(1, dt * 8);
      p.life -= dt;
      if (p.life <= 0) this.pulses.splice(i, 1);
    }
  }

  _draw() {
    const ctx = this.ctx;
    const { x: rx, y: ry, w: rw, h: rh } = this.room;

    // 1. 博物馆建筑外部虚空地基（深墨工业底 + 细网格）
    ctx.fillStyle = '#1B1D22';
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let x = 0; x < this.w; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.h); ctx.stroke(); }
    for (let y = 0; y < this.h; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.w, y); ctx.stroke(); }

    // 2. 博物馆建筑主体（厚重立体外墙 + 内部浅暖灰展厅地板）
    // 外墙厚底阴影
    ctx.fillStyle = '#0D0E10';
    ctx.fillRect(rx - 8, ry - 10, rw + 16, rh + 24);

    // 内部展厅地板（洁净抛光工业地砖）
    ctx.fillStyle = '#EAEAE4';
    ctx.fillRect(rx, ry, rw, rh);

    // 展厅地砖接缝
    ctx.strokeStyle = '#DCDCD5';
    ctx.lineWidth = 1;
    for (let gx = rx + 32; gx < rx + rw; gx += 32) {
      ctx.beginPath(); ctx.moveTo(gx, ry); ctx.lineTo(gx, ry + rh); ctx.stroke();
    }
    for (let gy = ry + 32; gy < ry + rh; gy += 32) {
      ctx.beginPath(); ctx.moveTo(rx, gy); ctx.lineTo(rx + rw, gy); ctx.stroke();
    }

    // 展厅顶部厚墙立面（2.5D 景深感！）
    ctx.fillStyle = '#2A2D34';
    ctx.fillRect(rx, ry, rw, 26);
    ctx.fillStyle = '#141414';
    ctx.fillRect(rx, ry + 26, rw, 4);

    // 顶部墙面铭牌
    ctx.fillStyle = '#FFFA00';
    ctx.font = '800 10px "Saira", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SECTOR-01 // 21ST CENTURY E-WASTE EXHIBITION HALL', rx + rw / 2, ry + 17);

    // 底部星际访客入场自动门 + 黄黑警示带
    const gateW = 112;
    const gateX = rx + (rw - gateW) / 2;
    const gateY = ry + rh - 10;
    ctx.fillStyle = '#141414';
    ctx.fillRect(gateX - 10, gateY, gateW + 20, 16);
    // 黄黑斜条纹入场毯
    ctx.save();
    ctx.beginPath(); ctx.rect(gateX, gateY + 2, gateW, 10); ctx.clip();
    ctx.fillStyle = '#FFFA00';
    ctx.fillRect(gateX, gateY + 2, gateW, 10);
    ctx.fillStyle = '#141414';
    for (let sx = gateX - 20; sx < gateX + gateW + 20; sx += 16) {
      ctx.beginPath();
      ctx.moveTo(sx, gateY + 12); ctx.lineTo(sx + 8, gateY + 12);
      ctx.lineTo(sx + 14, gateY + 2); ctx.lineTo(sx + 6, gateY + 2);
      ctx.fill();
    }
    ctx.restore();

    // 展厅边框黑线
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 3;
    ctx.strokeRect(rx, ry, rw, rh);

    // 3. 声呐脉冲波
    for (const p of this.pulses) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.strokeStyle = '#141414'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#FFFA00'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // 4. 2.5D 立体展示台（Pedestals）
    const hasAny = this.pedestals.some(p => p.item);
    for (const p of this.pedestals) {
      const px = p.x - p.w / 2;
      const py = p.y - p.h / 2;

      if (!p.item) {
        // 空基座（工业金属锚点）
        ctx.fillStyle = '#DFDFD8';
        ctx.fillRect(px + 6, py + p.h - 26, p.w - 12, 22);
        ctx.strokeStyle = '#B8B8B0';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 6, py + p.h - 26, p.w - 12, 22);

        // 空馆时第一个基座亮起引导脉冲，零教程废话
        if (!hasAny && p.index === 1) {
          const blink = 0.5 + 0.5 * Math.sin(this.elapsed * 5);
          ctx.fillStyle = `rgba(255, 250, 0, ${0.25 + blink * 0.45})`;
          ctx.fillRect(px + 6, py + p.h - 26, p.w - 12, 22);
          ctx.fillStyle = '#141414';
          ctx.font = '800 11px "PingFang SC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('↓ 点下方拆包', p.x, py + p.h - 11);
        } else {
          ctx.fillStyle = '#9A9A92';
          ctx.font = '700 9px "Saira", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`PAD-${String(p.index + 1).padStart(2, '0')}`, p.x, py + p.h - 12);
        }
        continue;
      }

      const { relic, count, value } = p.item;
      const rInfo = RARITY[relic.rarity];
      const cond = getConditionGrade(count);
      const hoverY = Math.sin(this.elapsed * 2.6 + p.index) * 3;

      // 皇冠/特藏专属垂直顶光光束
      if (rInfo.tier >= 4) {
        const beam = ctx.createLinearGradient(p.x, py - 24, p.x, py + p.h);
        beam.addColorStop(0, relic.crown ? 'rgba(255,250,0,0)' : 'rgba(56,189,248,0)');
        beam.addColorStop(1, relic.crown ? 'rgba(255,250,0,0.34)' : 'rgba(56,189,248,0.22)');
        ctx.fillStyle = beam;
        ctx.fillRect(px + 2, py - 18, p.w - 4, p.h + 10);
      }

      // 2.5D 立体基座阴影 + 厚底座
      ctx.fillStyle = 'rgba(20,20,20,0.24)';
      ctx.fillRect(px + 7, py + p.h - 18, p.w - 8, 22);

      // 基座正面立体立面
      ctx.fillStyle = relic.crown ? '#141414' : '#2C2F36';
      ctx.fillRect(px + 4, py + p.h - 22, p.w - 8, 20);
      ctx.strokeStyle = relic.crown ? '#FFFA00' : '#141414';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 4, py + p.h - 22, p.w - 8, 20);

      // 基座顶面玻璃反光板
      ctx.fillStyle = rInfo.tier >= 3 ? '#FFFDF0' : '#F6F6F2';
      ctx.fillRect(px + 4, py + p.h - 28, p.w - 8, 8);
      ctx.strokeRect(px + 4, py + p.h - 28, p.w - 8, 8);

      // 悬浮遗物微缩实物盒（带边框高光）
      const sprite = this._getRelicSprite(relic);
      const boxS = Math.min(p.w - 14, p.h - 32);
      const bx = p.x - boxS / 2;
      const by = py + p.h - 30 - boxS + hoverY;

      ctx.fillStyle = '#141414';
      ctx.fillRect(bx + 3, by + 3, boxS, boxS);
      ctx.drawImage(sprite, bx, by, boxS, boxS);
      ctx.strokeStyle = relic.crown ? '#FFFA00' : rInfo.tier >= 3 ? rInfo.colorHex : '#141414';
      ctx.lineWidth = relic.crown ? 2.5 : 1.5;
      ctx.strokeRect(bx, by, boxS, boxS);

      // 基座铭牌文字（品相 + 价值）
      ctx.fillStyle = relic.crown ? '#FFFA00' : '#FFFFFF';
      ctx.font = '800 9px "Saira", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(cond.code, px + 8, py + p.h - 9);
      ctx.textAlign = 'right';
      ctx.fillText(`+${value}`, px + p.w - 8, py + p.h - 9);
    }

    // 5. Q 版未来游客小人（按 y 排序实现遮挡）
    const sorted = [...this.visitors].sort((a, b) => a.y - b.y);
    for (const v of sorted) {
      const step = v.state === 'VIEW' ? 0 : Math.abs(Math.sin(v.bob)) * 4;
      const vx = v.x;
      const vy = v.y - step;

      // 阴影
      ctx.fillStyle = 'rgba(20,20,20,0.28)';
      ctx.beginPath(); ctx.ellipse(vx, v.y + 4, 10, 4.5, 0, 0, Math.PI * 2); ctx.fill();

      // 斗篷/西装身躯
      ctx.fillStyle = v.coat;
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 1.8;
      ctx.fillRect(vx - 8, vy - 14, 16, 17);
      ctx.strokeRect(vx - 8, vy - 14, 16, 17);

      // 头部 + 未来发光护目镜
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(vx, vy - 20, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = v.visor;
      ctx.fillRect(vx - 5.5, vy - 22.5, 11, 4);
      ctx.strokeRect(vx - 5.5, vy - 22.5, 11, 4);
    }

    // 6. 抛物线物理弹跳信用币！
    for (const c of this.coins) {
      ctx.fillStyle = c.isVip ? '#FF00F0' : '#FFFA00';
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.rect(c.x - 5, c.y - 5, 10, 10);
      ctx.fill();
      ctx.stroke();
    }

    // 7. 游客头顶搞笑弹幕气泡
    for (const d of this.danmakus) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, d.life * 1.3);
      ctx.font = '700 11px "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw = ctx.measureText(d.text).width + 16;
      const bx = Math.max(10, Math.min(this.w - tw - 10, d.x - tw / 2));
      const by = d.y - 18;
      ctx.fillStyle = d.isVip ? '#FFFA00' : '#141414';
      ctx.fillRect(bx, by, tw, 22);
      ctx.strokeStyle = d.isVip ? '#141414' : '#FFFA00';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx, by, tw, 22);
      ctx.fillStyle = d.isVip ? '#141414' : '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(d.text, bx + tw / 2, by + 15);
      ctx.restore();
    }

    // 8. 跳动信用点数字
    for (const p of this.popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 1.5);
      ctx.font = `900 ${p.isVip ? 16 : 13}px "Saira", monospace`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#141414';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.isVip ? '#FF00F0' : '#FFFA00';
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
  }
}
