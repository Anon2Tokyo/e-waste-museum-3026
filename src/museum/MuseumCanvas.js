import { RARITY, getConditionGrade } from '../data/relics.js';
import { getSpecimenTextures } from '../graphics/cardTexture.js';
import { gameState } from '../core/gameState.js';
import { soundEngine } from '../core/soundEngine.js';

/**
 * 2.5D 终末地工业风实时考古展馆（Digseum 核心经营大厅）
 * - 陈列你的电子垃圾展柜
 * - Q 版未来游客排队入场围观、头顶蹦出爆笑弹幕、叮叮当当爆出信用点
 * - 点击地板发出工业招客声呐波，加速附近游客并触发暴击小费
 */
export class MuseumCanvas {
  constructor(canvas, onRelicInspect) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onRelicInspect = onRelicInspect;

    this.active = false;
    this.visitors = [];
    this.popups = [];
    this.danmakus = [];
    this.pulses = [];
    this.slots = [];
    this.thumbImages = new Map();

    this.spawnTimer = 0;
    this.lastTs = performance.now();

    this._bindEvents();
    this.resize();
    requestAnimationFrame((ts) => this._loop(ts));
  }

  setActive(val) {
    this.active = val;
    if (val) {
      this.resize();
      this.syncExhibits();
      this.lastTs = performance.now();
    }
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.round(rect.width);
    this.h = Math.round(rect.height);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.syncExhibits();
  }

  syncExhibits() {
    const displayed = gameState.getDisplayedRelics();
    const maxSlots = gameState.getMaxDisplaySlots();

    const cols = this.w < 460 ? 3 : this.w < 760 ? 4 : 6;
    const rows = Math.ceil(maxSlots / cols);
    const padX = this.w < 460 ? 16 : 32;
    const topY = 76;
    const botY = this.h - 110;
    const usableW = this.w - padX * 2;
    const usableH = Math.max(180, botY - topY);

    const cellW = usableW / cols;
    const cellH = Math.min(148, usableH / Math.max(2, rows));

    this.slots = [];
    for (let i = 0; i < maxSlots; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = padX + col * cellW + cellW / 2;
      const cy = topY + row * cellH + cellH / 2;
      const item = displayed[i] || null;

      if (item && !this.thumbImages.has(`${item.relic.id}_${item.count}`)) {
        const tex = getSpecimenTextures(item.relic, item.count);
        const img = new Image();
        img.src = tex.dataUrl;
        this.thumbImages.set(`${item.relic.id}_${item.count}`, img);
      }

      this.slots.push({
        index: i,
        x: cx,
        y: cy,
        w: Math.min(cellW - 14, 96),
        h: Math.min(cellH - 18, 108),
        item
      });
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.resize());

    const handleTap = (clientX, clientY) => {
      if (!this.active) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      // 1. 若点中已有展品的玻璃展柜 -> 打开 360° 标本鉴赏！
      for (const s of this.slots) {
        if (s.item && Math.abs(x - s.x) < s.w * 0.5 && Math.abs(y - s.y) < s.h * 0.5) {
          soundEngine.playClick();
          this.onRelicInspect?.(s.item.relic, s.item.count);
          return;
        }
      }

      // 2. 点击展厅地板 -> 发出工业招客声呐波 + 立即派来一名游客并给周围游客打鸡血！
      soundEngine.playClick();
      this.pulses.push({ x, y, r: 8, maxR: 92, life: 0.45 });
      if (this.slots.some(s => s.item)) {
        if (this.visitors.length < 22) this._spawnVisitor(true);
        // 催促附近正在参观的游客提前打赏！
        for (const v of this.visitors) {
          if (Math.hypot(v.x - x, v.y - y) < 120 && v.state === 'VIEW') {
            v.viewTimer = Math.min(v.viewTimer, 0.08);
          }
        }
      }
    };

    this.canvas.addEventListener('click', (e) => handleTap(e.clientX, e.clientY));
  }

  _spawnVisitor(boosted = false) {
    const activeSlots = this.slots.filter(s => s.item);
    if (activeSlots.length === 0) return;

    const target = activeSlots[Math.floor(Math.random() * activeSlots.length)];
    const vipUnlocked = gameState.getTechLevel('vip_tour') > 0;
    const isVip = vipUnlocked && Math.random() < 0.22;

    const entryX = this.w * (0.2 + Math.random() * 0.6);
    this.visitors.push({
      x: entryX,
      y: this.h + 24,
      tx: target.x + (Math.random() - 0.5) * 32,
      ty: target.y + target.h * 0.52 + 12,
      slot: target,
      speed: (isVip ? 78 : 66 + Math.random() * 24) * (boosted ? 1.35 : 1),
      state: 'ENTER', // ENTER -> VIEW -> LEAVE
      viewTimer: 1.1 + Math.random() * 0.9,
      isVip,
      bobPhase: Math.random() * Math.PI * 2,
      bodyColor: isVip ? '#FFFA00' : ['#161616', '#2D3138', '#3F444E', '#1E3A5F'][Math.floor(Math.random() * 4)]
    });
  }

  _loop(ts) {
    requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min((ts - this.lastTs) / 1000, 0.08);
    this.lastTs = ts;

    // 即使玩家正在拆包/看科技树，后台也按实时速率稳步结算信用点！
    if (!this.active) {
      this._bgTick = (this._bgTick || 0) + dt;
      if (this._bgTick >= 1.0) {
        const inc = gameState.getEstimatedIncomePerSec();
        if (inc > 0) gameState.addCredits(inc);
        this._bgTick -= 1.0;
      }
      return;
    }

    this._update(dt);
    this._draw();
  }

  _update(dt) {
    const hasExhibits = this.slots.some(s => s.item);
    if (hasExhibits) {
      const rateMult = gameState.getVisitorRateMult();
      const maxVisitors = Math.min(20, Math.round(4 + this.slots.filter(s => s.item).length * 0.9 * rateMult));
      this.spawnTimer -= dt * rateMult;
      if (this.spawnTimer <= 0 && this.visitors.length < maxVisitors) {
        this._spawnVisitor(false);
        this.spawnTimer = 1.25;
      }
    }

    for (let i = this.visitors.length - 1; i >= 0; i--) {
      const v = this.visitors[i];
      v.bobPhase += dt * 9;

      if (v.state === 'ENTER' || v.state === 'LEAVE') {
        const dx = v.tx - v.x;
        const dy = v.ty - v.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 6) {
          if (v.state === 'ENTER') {
            v.state = 'VIEW';
          } else {
            this.visitors.splice(i, 1);
            continue;
          }
        } else {
          v.x += (dx / dist) * v.speed * dt;
          v.y += (dy / dist) * v.speed * dt;
        }
      } else if (v.state === 'VIEW') {
        v.viewTimer -= dt;
        if (v.viewTimer <= 0) {
          // 参观完毕：爆出信用点 + 头顶吐槽弹幕！
          const item = v.slot.item;
          if (item) {
            const mult = v.isVip ? 4 : 1;
            const gain = Math.max(1, Math.round(gameState.getRelicValue(item.relic.id) * mult));
            gameState.addCredits(gain);
            soundEngine.playCoin(v.isVip);

            this.popups.push({
              x: v.x,
              y: v.y - 26,
              text: `+${gain} CR`,
              isVip: v.isVip,
              life: 1.05
            });

            if (this.danmakus.length < 5 && Math.random() < 0.72) {
              const lines = item.relic.danmaku;
              const txt = lines[Math.floor(Math.random() * lines.length)];
              this.danmakus.push({
                x: Math.max(70, Math.min(this.w - 70, v.x)),
                y: v.y - 44,
                text: txt,
                isVip: v.isVip,
                life: 2.1
              });
            }
          }
          v.state = 'LEAVE';
          v.tx = this.w * (0.2 + Math.random() * 0.6);
          v.ty = this.h + 36;
        }
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].y -= dt * 36;
      this.popups[i].life -= dt;
      if (this.popups[i].life <= 0) this.popups.splice(i, 1);
    }

    for (let i = this.danmakus.length - 1; i >= 0; i--) {
      this.danmakus[i].y -= dt * 16;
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
    const w = this.w;
    const h = this.h;

    // 1. 终末地纸灰展厅地面 + 精密坐标网格
    ctx.fillStyle = '#F4F4F2';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#E2E2DE';
    ctx.lineWidth = 1;
    const gStep = 36;
    for (let x = 0; x < w; x += gStep) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += gStep) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // 底部游客入场通道标线
    const gateY = h - 46;
    ctx.strokeStyle = '#161616';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(24, gateY); ctx.lineTo(w - 24, gateY); ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#5C5C5C';
    ctx.font = '700 10px "Saira", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('// VISITOR ENTRY SECTOR · CLICK FLOOR TO PING VISITORS', w / 2, gateY + 18);

    // 2. 工业招客声呐波
    for (const p of this.pulses) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.strokeStyle = '#161616';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#FFFA00';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // 3. 展柜阵列
    for (const s of this.slots) {
      const x = s.x - s.w / 2;
      const y = s.y - s.h / 2;

      if (!s.item) {
        // 空展位：极简虚线工业坑位
        ctx.fillStyle = '#ECECE8';
        ctx.fillRect(x, y, s.w, s.h);
        ctx.strokeStyle = '#C9C9C4';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(x, y, s.w, s.h);
        ctx.setLineDash([]);
        ctx.fillStyle = '#999993';
        ctx.font = '700 10px "Saira", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`SLOT ${String(s.index + 1).padStart(2, '0')}`, s.x, s.y + 4);
        continue;
      }

      const { relic, count, value } = s.item;
      const rInfo = RARITY[relic.rarity];
      const cond = getConditionGrade(count);

      // 硬阴影（无模糊！终末地工业斜角感）
      ctx.fillStyle = relic.crown ? '#FFFA00' : '#161616';
      ctx.fillRect(x + 4, y + 4, s.w, s.h);

      // 展柜本体
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, y, s.w, s.h);
      ctx.strokeStyle = '#161616';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, s.w, s.h);

      // 缩略卡图
      const img = this.thumbImages.get(`${relic.id}_${count}`);
      if (img && img.complete) {
        const pad = 4;
        const iw = s.w - pad * 2;
        const ih = s.h - 24;
        ctx.drawImage(img, x + pad, y + pad, iw, ih);
      }

      // 底部工业收益铭牌条
      ctx.fillStyle = '#161616';
      ctx.fillRect(x, y + s.h - 20, s.w, 20);
      ctx.fillStyle = rInfo.tier >= 4 ? '#FFFA00' : '#FFFFFF';
      ctx.font = '700 10px "Saira", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${cond.code}`, x + 5, y + s.h - 7);
      ctx.textAlign = 'right';
      ctx.fillText(`+${value}`, x + s.w - 5, y + s.h - 7);
    }

    // 4. Q 版未来游客小人（按 y 排序实现前后遮挡）
    const sortedV = [...this.visitors].sort((a, b) => a.y - b.y);
    for (const v of sortedV) {
      const bob = v.state === 'VIEW' ? 0 : Math.abs(Math.sin(v.bobPhase)) * 3.5;
      const vx = v.x;
      const vy = v.y - bob;

      // 脚底硬阴影
      ctx.fillStyle = 'rgba(22,22,22,0.22)';
      ctx.beginPath(); ctx.ellipse(vx, v.y + 4, 9, 4, 0, 0, Math.PI * 2); ctx.fill();

      // 身体（方形工业未来斗篷/西装）
      ctx.fillStyle = v.bodyColor;
      ctx.strokeStyle = '#161616';
      ctx.lineWidth = 1.5;
      ctx.fillRect(vx - 7, vy - 12, 14, 15);
      ctx.strokeRect(vx - 7, vy - 12, 14, 15);

      // 头部 + 未来护目镜
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(vx, vy - 18, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = v.isVip ? '#FF00F0' : '#00FFA2';
      ctx.fillRect(vx - 5, vy - 20, 10, 3.5);
    }

    // 5. 飘字：吐槽弹幕气泡（直角黑边工业标签）
    for (const d of this.danmakus) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, d.life * 1.4);
      ctx.font = '600 11px "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw = ctx.measureText(d.text).width + 16;
      const bx = Math.max(8, Math.min(w - tw - 8, d.x - tw / 2));
      const by = d.y - 16;

      ctx.fillStyle = d.isVip ? '#FFFA00' : '#161616';
      ctx.fillRect(bx, by, tw, 22);
      ctx.fillStyle = d.isVip ? '#161616' : '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(d.text, bx + tw / 2, by + 15);
      ctx.restore();
    }

    // 6. 信用点爆出跳字
    for (const p of this.popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 1.5);
      ctx.font = `800 ${p.isVip ? 15 : 13}px "Saira", monospace`;
      ctx.textAlign = 'center';
      const tw = ctx.measureText(p.text).width + 10;
      ctx.fillStyle = '#FFFA00';
      ctx.fillRect(p.x - tw / 2, p.y - 13, tw, 18);
      ctx.fillStyle = '#161616';
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
  }
}
