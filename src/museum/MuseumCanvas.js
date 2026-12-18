import { RARITY, getConditionGrade } from '../data/relics.js';
import { getRelicImage, getUiSprite } from '../graphics/relicArt.js';
import { gameState } from '../core/gameState.js';
import { soundEngine } from '../core/soundEngine.js';

/**
 * 1:1 原汁原味《Digseum》像素博物馆主场景 (参照官方 Steam 截图 shot_2.jpg)
 * - 纯正深炭黑背景 (#1F1F1F)
 * - 上半区：一排高低错落的洁白大理石古典展柱（支持单指/鼠标横向拖动浏览整条长廊 + 底部像素滚动条）
 * - 展柱顶面直接陈列 Gemini 生成的 16-bit 锐利像素遗物
 * - 下半区：成群结队、密密麻麻高饱和彩虹色的 8-bit 像素小人潮涌动看展、举手欢呼、爆像素金币！
 */

const VISITOR_COLORS = [
  '#22E5FF', '#47F56B', '#FF3B6B', '#F8D848',
  '#B46BFF', '#FF7A38', '#529BFF', '#FF66DF', '#9EF01A'
];

// 精准 5x7 像素小人点阵帧（走路左、走路右、举手欢呼）
const PIXEL_MAN_WALK_A = [
  '01100',
  '01100',
  '11110',
  '01101',
  '01100',
  '01010',
  '10001'
];
const PIXEL_MAN_WALK_B = [
  '00110',
  '00110',
  '01111',
  '10110',
  '00110',
  '01010',
  '01010'
];
const PIXEL_MAN_CHEER = [
  '10110',
  '10111',
  '01110',
  '00100',
  '01110',
  '01010',
  '01010'
];

export class MuseumCanvas {
  constructor(canvas, onRelicInspect) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onRelicInspect = onRelicInspect;

    this.pausedVisual = false;
    this.visitors = [];
    this.popups = [];
    this.danmakus = [];
    this.pulses = [];
    this.pedestals = [];

    this.scrollX = 0;
    this.maxScrollX = 0;
    this.isDragging = false;
    this.dragMoved = false;
    this.lastDragX = 0;

    this.spawnTimer = 0.2;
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
    this.ctx.imageSmoothingEnabled = false;
    this.syncExhibits();
  }

  syncExhibits() {
    const displayed = gameState.getDisplayedRelics();
    const maxSlots = gameState.getMaxDisplaySlots();
    const isMobile = this.w < 600;

    // 展柱基线位于屏幕中上部（复刻 Digseum shot_2.jpg 约 44% 处，下方全部留给彩色像素小人潮！）
    const bottomHudH = isMobile ? 104 : 62;
    this.crowdTopY = Math.max(195, Math.min(this.h * 0.45, this.h - bottomHudH - 180));
    this.crowdBotY = this.h - bottomHudH - 18;
    this.baseLineY = this.crowdTopY - 8;

    const slotStep = isMobile ? 96 : 114;
    const totalW = Math.max(this.w - 32, maxSlots * slotStep + 48);
    const startX = totalW <= this.w - 32 ? (this.w - maxSlots * slotStep) / 2 + slotStep / 2 : 64;

    this.pedestals = [];
    for (let i = 0; i < maxSlots; i++) {
      const item = displayed[i] || null;
      const tier = item ? RARITY[item.relic.rarity].tier : 1;
      const isCrown = Boolean(item?.relic?.crown);

      // 高低错落古典石柱比例（完全复刻 shot_2.jpg 的韵律感！）
      const heightVariant = [0, 14, -10, 6, -16, 10][i % 6];
      const pedW = isCrown ? 92 : tier >= 4 ? 78 : (isMobile ? 62 : 68);
      const pedH = Math.max(66, (isCrown ? 94 : 88) + heightVariant);
      const relicSize = isCrown ? 78 : tier >= 3 ? 68 : 60;

      this.pedestals.push({
        index: i,
        worldX: startX + i * slotStep,
        pedW,
        pedH,
        relicSize,
        isCrown,
        tier,
        item
      });
    }

    const lastX = this.pedestals.length ? this.pedestals[this.pedestals.length - 1].worldX + 76 : this.w;
    this.maxScrollX = Math.max(0, lastX - this.w);
    this.scrollX = Math.max(0, Math.min(this.maxScrollX, this.scrollX));
  }

  triggerSonarPulse(x = this.w / 2, y = (this.crowdTopY + this.crowdBotY) / 2) {
    soundEngine.playClick();
    this.pulses.push({ x, y, r: 8, maxR: 88, life: 0.42 });
    if (this.pedestals.some(p => p.item)) {
      const burst = this.visitors.length < 180 ? 5 : 2;
      for (let i = 0; i < burst; i++) this._spawnVisitor(true);
      for (const v of this.visitors) {
        if (Math.hypot(v.x - this.scrollX - x, v.y - y) < 150 && v.state === 'VIEW') {
          v.viewTimer = Math.min(v.viewTimer, 0.04);
        }
      }
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.resize());

    const getXY = (e) => {
      const s = e.touches && e.touches.length ? e.touches[0] : (e.changedTouches && e.changedTouches.length ? e.changedTouches[0] : e);
      return { x: s.clientX, y: s.clientY };
    };

    const onDown = (e) => {
      if (this.pausedVisual) return;
      const { x } = getXY(e);
      this.isDragging = true;
      this.dragMoved = false;
      this.lastDragX = x;
    };

    const onMove = (e) => {
      if (!this.isDragging || this.pausedVisual) return;
      const { x } = getXY(e);
      const dx = x - this.lastDragX;
      if (Math.abs(dx) > 3) this.dragMoved = true;
      if (this.maxScrollX > 0) {
        this.scrollX = Math.max(0, Math.min(this.maxScrollX, this.scrollX - dx));
      }
      this.lastDragX = x;
    };

    const onUp = (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      if (!this.dragMoved && !this.pausedVisual) {
        const { x, y } = getXY(e);
        const wx = x + this.scrollX;
        // 检测是否点击了某个大理石展柱或上方遗物
        for (const p of this.pedestals) {
          if (!p.item) continue;
          const topY = this.baseLineY - p.pedH - p.relicSize;
          if (Math.abs(wx - p.worldX) <= p.pedW * 0.58 && y >= topY - 12 && y <= this.baseLineY + 6) {
            soundEngine.playClick();
            this.onRelicInspect?.(p.item.relic, p.item.count);
            return;
          }
        }
        // 点击展厅地面 → 拍手招客脉冲
        if (y >= this.crowdTopY - 20 && y <= this.crowdBotY + 20) {
          this.triggerSonarPulse(x, y);
        }
      }
    };

    this.canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    this.canvas.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);

    this.canvas.addEventListener('wheel', (e) => {
      if (this.pausedVisual || this.maxScrollX <= 0) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      this.scrollX = Math.max(0, Math.min(this.maxScrollX, this.scrollX + delta * 0.8));
    }, { passive: true });
  }

  _spawnVisitor(boosted = false) {
    const active = this.pedestals.filter(p => p.item);
    if (active.length === 0) return;

    const target = active[Math.floor(Math.random() * active.length)];
    const isVip = gameState.getTechLevel('vip_tour') > 0 && Math.random() < 0.16;
    const fromLeft = Math.random() < 0.5;
    const worldMaxW = Math.max(this.w, this.w + this.maxScrollX);
    const startX = fromLeft ? -16 : worldMaxW + 16;
    const laneY = this.crowdTopY + 12 + Math.random() * Math.max(40, this.crowdBotY - this.crowdTopY - 24);

    this.visitors.push({
      x: startX,
      y: laneY,
      tx: target.worldX + (Math.random() - 0.5) * 56,
      ty: this.crowdTopY + 10 + Math.random() * Math.max(36, (this.crowdBotY - this.crowdTopY) * 0.78),
      pedestal: target,
      speed: (isVip ? 95 : 58 + Math.random() * 48) * (boosted ? 1.35 : 1),
      state: 'ENTER',
      viewTimer: 0.7 + Math.random() * 1.1,
      isVip,
      animPhase: Math.random() * 10,
      color: isVip ? '#F8D848' : VISITOR_COLORS[Math.floor(Math.random() * VISITOR_COLORS.length)],
      exitLeft: Math.random() < 0.5
    });
  }

  _loop(ts) {
    requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min((ts - this.lastTs) / 1000, 0.08);
    this.lastTs = ts;
    this.elapsed += dt;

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
      // Digseum 核心视觉解压爽感：随着展品与宣传升级，小人潮从几十只狂涨到 220+ 只密密麻麻满场跑！
      const cap = Math.min(240, Math.round(18 + activeCount * 10 * rate));
      this.spawnTimer -= dt * rate * (1 + activeCount * 0.35);
      while (this.spawnTimer <= 0 && this.visitors.length < cap) {
        this._spawnVisitor(false);
        this.spawnTimer += 0.24;
      }
      if (this.spawnTimer < 0) this.spawnTimer = 0;
    }

    const worldMaxW = Math.max(this.w, this.w + this.maxScrollX);

    for (let i = this.visitors.length - 1; i >= 0; i--) {
      const v = this.visitors[i];
      v.animPhase += dt * (v.state === 'VIEW' ? 7 : 10);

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
      } else {
        v.viewTimer -= dt;
        if (v.viewTimer <= 0) {
          const item = v.pedestal.item;
          if (item) {
            // 单客打赏，按人口密度做平滑防通胀缩放但保持实时跳钱爽感
            const gain = Math.max(1, Math.round(gameState.getRelicValue(item.relic.id) * (v.isVip ? 4 : 1) * 0.35));
            gameState.addCredits(gain);

            // 控制音频和飘字节流，人山人海时不炸耳不糊屏
            if (Math.random() < (this.visitors.length > 50 ? 0.22 : 0.65)) {
              soundEngine.playCoin(v.isVip);
              if (this.popups.length < 18) {
                this.popups.push({
                  x: v.x,
                  y: v.y - 18,
                  text: `+${gain}G`,
                  isVip: v.isVip,
                  life: 0.8
                });
              }
            }

            if (this.danmakus.length < 3 && Math.random() < 0.08) {
              const lines = item.relic.danmaku;
              this.danmakus.push({
                x: v.x,
                y: v.y - 28,
                text: lines[Math.floor(Math.random() * lines.length)],
                isVip: v.isVip,
                life: 2.3
              });
            }
          }
          v.state = 'LEAVE';
          v.tx = v.exitLeft ? -24 : worldMaxW + 24;
          v.ty = this.crowdTopY + 14 + Math.random() * Math.max(36, this.crowdBotY - this.crowdTopY - 26);
        }
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].y -= dt * 32;
      this.popups[i].life -= dt;
      if (this.popups[i].life <= 0) this.popups.splice(i, 1);
    }

    for (let i = this.danmakus.length - 1; i >= 0; i--) {
      this.danmakus[i].y -= dt * 12;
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

  _drawPixelMan(ctx, sx, sy, color, frame, scale, isVip) {
    const ox = Math.round(sx - (5 * scale) / 2);
    const oy = Math.round(sy - 7 * scale);

    ctx.fillStyle = color;
    for (let r = 0; r < 7; r++) {
      const row = frame[r];
      for (let c = 0; c < 5; c++) {
        if (row[c] === '1') {
          ctx.fillRect(ox + c * scale, oy + r * scale, scale, scale);
        }
      }
    }

    if (isVip) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(ox + scale, oy - scale * 2, scale * 3, scale);
      ctx.fillStyle = '#F8D848';
      ctx.fillRect(ox + scale, oy - scale * 3, scale, scale);
      ctx.fillRect(ox + scale * 3, oy - scale * 3, scale, scale);
    }
  }

  _draw() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    // 1. Digseum 标志性纯正深炭黑画布 (#1F1F1F)
    ctx.fillStyle = '#1F1F1F';
    ctx.fillRect(0, 0, this.w, this.h);

    const marbleSprite = getUiSprite('pedestal_marble');
    const goldSprite = getUiSprite('pedestal_gold');
    const hasAny = this.pedestals.some(p => p.item);

    // 2. 上半区：洁白大理石古典展柱 + Gemini 16-bit 像素遗物
    for (const p of this.pedestals) {
      const sx = Math.round(p.worldX - this.scrollX);
      if (sx < -120 || sx > this.w + 120) continue;

      const pedLeft = Math.round(sx - p.pedW / 2);
      const pedTop = Math.round(this.baseLineY - p.pedH);

      if (!p.item) {
        // 空展柱：Digseum 风格冷灰像素剪影
        ctx.fillStyle = '#2A2A2A';
        ctx.fillRect(pedLeft + 4, pedTop + 14, p.pedW - 8, p.pedH - 14);
        ctx.strokeStyle = '#3F3F3F';
        ctx.lineWidth = 2;
        ctx.strokeRect(pedLeft + 5, pedTop + 15, p.pedW - 10, p.pedH - 16);

        if (!hasAny && p.index === Math.min(1, this.pedestals.length - 1)) {
          const blink = Math.floor(this.elapsed * 2.5) % 2 === 0;
          ctx.fillStyle = blink ? '#F8D848' : '#EC7958';
          ctx.font = '700 13px "Silkscreen", "PingFang SC", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('▼ 点击右下角[拆盲袋]出土第一件遗物', this.w / 2, pedTop - 16);
        }
        continue;
      }

      // 优先使用 Gemini 生成的大理石/黄金古典像素展柱！
      const pedImg = p.isCrown ? goldSprite : marbleSprite;
      if (pedImg) {
        ctx.drawImage(pedImg, pedLeft, pedTop, p.pedW, p.pedH);
      } else {
        // 像素回退大理石柱
        ctx.fillStyle = '#DCDCDC';
        ctx.fillRect(pedLeft, pedTop, p.pedW, p.pedH);
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.strokeRect(pedLeft, pedTop, p.pedW, p.pedH);
      }

      // 镇馆金品/特藏像素闪烁光点
      if (p.tier >= 4) {
        const spark = Math.floor(this.elapsed * 4 + p.index) % 2 === 0;
        ctx.fillStyle = p.isCrown ? '#F8D848' : '#5CE1D6';
        const sy = pedTop - p.relicSize + 6;
        if (spark) {
          ctx.fillRect(sx - p.relicSize * 0.48, sy + 8, 4, 4);
          ctx.fillRect(sx + p.relicSize * 0.44, sy + 22, 4, 4);
        } else {
          ctx.fillRect(sx + p.relicSize * 0.42, sy + 6, 4, 4);
          ctx.fillRect(sx - p.relicSize * 0.44, sy + 28, 4, 4);
        }
      }

      // 在大理石柱顶稳稳摆放 Gemini 透明像素遗物！
      const relicImg = getRelicImage(p.item.relic.id);
      const bob = Math.round(Math.sin(this.elapsed * 2.8 + p.index) * 2);
      const rSize = p.relicSize;
      const rx = Math.round(sx - rSize / 2);
      const ry = Math.round(pedTop - rSize + 8 + bob);

      if (relicImg) {
        ctx.drawImage(relicImg, rx, ry, rSize, rSize);
      }

      // 展柱底座下方极简像素品相等级标签（如 Lv.3 / G-2）
      const cond = getConditionGrade(p.item.count);
      ctx.fillStyle = p.isCrown ? '#F8D848' : '#AAAAAA';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(cond.code, sx, this.baseLineY + 11);
    }

    // 3. 拍手招客脉冲波（像素方环）
    for (const p of this.pulses) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life * 2.2);
      ctx.strokeStyle = '#F8D848';
      ctx.lineWidth = 2;
      const r = Math.round(p.r);
      ctx.strokeRect(Math.round(p.x - r), Math.round(p.y - r * 0.55), r * 2, Math.round(r * 1.1));
      ctx.restore();
    }

    // 4. 下半区：Digseum 招牌五彩霓虹 8-bit 像素小人潮（按 Y 深度排序）
    const sorted = [...this.visitors].sort((a, b) => a.y - b.y);
    for (const v of sorted) {
      const sx = v.x - this.scrollX;
      if (sx < -20 || sx > this.w + 20) continue;

      const scale = v.isVip ? 3 : 2;
      let frame;
      let hopY = 0;
      if (v.state === 'VIEW') {
        frame = Math.floor(v.animPhase) % 2 === 0 ? PIXEL_MAN_CHEER : PIXEL_MAN_WALK_B;
        hopY = Math.floor(v.animPhase) % 2 === 0 ? 2 : 0;
      } else {
        frame = Math.floor(v.animPhase) % 2 === 0 ? PIXEL_MAN_WALK_A : PIXEL_MAN_WALK_B;
      }
      this._drawPixelMan(ctx, sx, v.y - hopY, v.color, frame, scale, v.isVip);
    }

    // 5. 像素跳钱数字
    for (const p of this.popups) {
      const sx = Math.round(p.x - this.scrollX);
      if (sx < -30 || sx > this.w + 30) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 1.6);
      ctx.font = `700 ${p.isVip ? 14 : 11}px "Silkscreen", monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.fillText(p.text, sx + 1, Math.round(p.y) + 1);
      ctx.fillStyle = p.isVip ? '#FF66DF' : '#F8D848';
      ctx.fillText(p.text, sx, Math.round(p.y));
      ctx.restore();
    }

    // 6. 复古像素黑底白框吐槽弹幕（点缀不过度遮挡）
    for (const d of this.danmakus) {
      const sx = Math.round(d.x - this.scrollX);
      ctx.save();
      ctx.globalAlpha = Math.min(1, d.life * 1.4);
      ctx.font = '700 11px "PingFang SC", "Microsoft YaHei", monospace';
      const tw = Math.ceil(ctx.measureText(d.text).width) + 14;
      const bx = Math.max(8, Math.min(this.w - tw - 8, Math.round(sx - tw / 2)));
      const by = Math.round(d.y - 20);

      ctx.fillStyle = '#141414';
      ctx.fillRect(bx, by, tw, 22);
      ctx.strokeStyle = d.isVip ? '#F8D848' : '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, tw, 22);

      ctx.fillStyle = d.isVip ? '#F8D848' : '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(d.text, bx + tw / 2, by + 15);
      ctx.restore();
    }

    // 7. 复刻 shot_2.jpg 底部的细灰色横向展厅滚动条（当展位超出屏宽时显示）
    if (this.maxScrollX > 4) {
      const isMobile = this.w < 600;
      const barY = this.h - (isMobile ? 96 : 56);
      const trackW = Math.min(this.w - 32, 340);
      const trackX = Math.round((this.w - trackW) / 2);
      const ratio = this.w / (this.w + this.maxScrollX);
      const thumbW = Math.max(36, Math.round(trackW * ratio));
      const thumbX = trackX + Math.round((trackW - thumbW) * (this.scrollX / this.maxScrollX));

      ctx.fillStyle = '#333333';
      ctx.fillRect(trackX, barY, trackW, 5);
      ctx.fillStyle = '#999999';
      ctx.fillRect(thumbX, barY, thumbW, 5);
    }
  }
}
