import { RARITY, getConditionGrade } from '../data/relics.js';
import { drawRelicArtwork } from '../graphics/relicArt.js';
import { gameState } from '../core/gameState.js';
import { soundEngine } from '../core/soundEngine.js';

/**
 * 原汁原味《Digseum》风格 2.5D 暖木复古小博物馆
 * - 鼠尾草绿草坪 + 石板小路 + 胡桃木墙体 + 蜂蜜木地板 + 酒红绒毯
 * - 圆滚滚彩色小豆丁游客（VIP 戴小皇冠）摇摆逛馆、冒奶油吐槽气泡、爆金色硬币飞向左上角！
 */
export class MuseumCanvas {
  constructor(canvas, onRelicInspect) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onRelicInspect = onRelicInspect;

    this.pausedVisual = false;
    this.visitors = [];
    this.coins = [];
    this.popups = [];
    this.danmakus = [];
    this.pulses = [];
    this.pedestals = [];
    this.relicSpriteCache = new Map();
    this.grassTufts = [];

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

    // 生成固定的小草丛装饰点
    this.grassTufts = [];
    let s = 42;
    const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (let i = 0; i < 40; i++) {
      this.grassTufts.push({ x: rnd() * this.w, y: rnd() * this.h, sz: 4 + rnd() * 5 });
    }
    this.syncExhibits();
  }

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

    const roomW = Math.min(this.w - 24, 720);
    const roomH = this.h - 200;
    this.room = {
      x: (this.w - roomW) / 2,
      y: 86,
      w: roomW,
      h: Math.max(260, roomH)
    };

    const cols = roomW < 420 ? 3 : roomW < 620 ? 4 : 6;
    const rows = Math.ceil(maxSlots / cols);
    const innerPadX = 18;
    const innerTop = 48;
    const innerBot = 66;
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

  triggerSonarPulse(x = this.w / 2, y = this.h * 0.55) {
    soundEngine.playClick();
    this.pulses.push({ x, y, r: 10, maxR: 120, life: 0.5 });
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

      for (const p of this.pedestals) {
        if (p.item && Math.abs(x - p.x) < p.w * 0.55 && Math.abs(y - p.y) < p.h * 0.55) {
          soundEngine.playClick();
          this.onRelicInspect?.(p.item.relic, p.item.count);
          return;
        }
      }
      this.triggerSonarPulse(x, y);
    });
  }

  _spawnVisitor(boosted = false) {
    const active = this.pedestals.filter(p => p.item);
    if (active.length === 0) return;

    const target = active[Math.floor(Math.random() * active.length)];
    const isVip = gameState.getTechLevel('vip_tour') > 0 && Math.random() < 0.24;
    const gateX = this.room.x + this.room.w * 0.5 + (Math.random() - 0.5) * 52;
    const gateY = this.room.y + this.room.h + 26;

    // 可爱糖果马卡龙色衣服的小豆丁游客
    const palette = ['#E87A5D', '#5B9BD5', '#6BB37B', '#A37AC9', '#E8A838', '#E06D94'];
    this.visitors.push({
      x: gateX,
      y: gateY,
      tx: target.x + (Math.random() - 0.5) * 28,
      ty: target.y + target.h * 0.44 + 10,
      pedestal: target,
      speed: (isVip ? 92 : 70 + Math.random() * 24) * (boosted ? 1.38 : 1),
      state: 'ENTER',
      viewTimer: 0.95 + Math.random() * 0.85,
      isVip,
      bob: Math.random() * Math.PI * 2,
      shirt: isVip ? '#F5B841' : palette[Math.floor(Math.random() * palette.length)]
    });
  }

  _spawnCoins(x, y, totalGain, isVip) {
    const num = isVip ? 5 : 3;
    for (let i = 0; i < num; i++) {
      this.coins.push({
        x,
        y: y - 16,
        vx: (Math.random() - 0.5) * 90,
        vy: -105 - Math.random() * 65,
        groundY: y + 6 + Math.random() * 10,
        age: 0,
        phase: 'BOUNCE',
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
      const cap = Math.min(24, Math.round(5 + activeCount * 1.15 * rate));
      this.spawnTimer -= dt * rate;
      if (this.spawnTimer <= 0 && this.visitors.length < cap) {
        this._spawnVisitor(false);
        this.spawnTimer = 1.02;
      }
    }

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
              text: `+$${gain}`,
              isVip: v.isVip,
              life: 0.95
            });

            if (this.danmakus.length < 5 && Math.random() < 0.78) {
              const lines = item.relic.danmaku;
              this.danmakus.push({
                x: Math.max(82, Math.min(this.w - 82, v.x)),
                y: v.y - 46,
                text: lines[Math.floor(Math.random() * lines.length)],
                isVip: v.isVip,
                life: 2.2
              });
            }
          }
          v.state = 'LEAVE';
          v.tx = this.room.x + this.room.w * 0.5 + (Math.random() - 0.5) * 52;
          v.ty = this.room.y + this.room.h + 34;
        }
      }
    }

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.age += dt;
      if (c.phase === 'BOUNCE') {
        c.vy += 420 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (c.y >= c.groundY) {
          c.y = c.groundY;
          c.vy = -c.vy * 0.45;
          c.vx *= 0.65;
        }
        if (c.age > 0.52) c.phase = 'FLY_HUD';
      } else {
        const dx = 42 - c.x;
        const dy = 38 - c.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 18) {
          if (c.val > 0) gameState.addCredits(c.val);
          this.coins.splice(i, 1);
          continue;
        }
        c.x += (dx / dist) * 660 * dt;
        c.y += (dy / dist) * 660 * dt;
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].y -= dt * 36;
      this.popups[i].life -= dt;
      if (this.popups[i].life <= 0) this.popups.splice(i, 1);
    }

    for (let i = this.danmakus.length - 1; i >= 0; i--) {
      this.danmakus[i].y -= dt * 14;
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

    // 1. 温柔鼠尾草绿草坪背景（Digseum 治愈庭院感）
    ctx.fillStyle = '#82A871';
    ctx.fillRect(0, 0, this.w, this.h);

    // 可爱小草丛点缀
    ctx.fillStyle = '#6E945D';
    for (const g of this.grassTufts) {
      ctx.beginPath();
      ctx.roundRect(g.x, g.y, g.sz * 2.2, g.sz * 0.85, 4);
      ctx.fill();
    }

    // 门前石板迎宾小路
    const pathW = 92;
    ctx.fillStyle = '#D9CBAF';
    ctx.fillRect(rx + (rw - pathW) / 2, ry + rh, pathW, this.h - (ry + rh));
    ctx.strokeStyle = '#C2B192';
    ctx.lineWidth = 2;
    for (let py = ry + rh + 16; py < this.h; py += 24) {
      ctx.beginPath();
      ctx.moveTo(rx + (rw - pathW) / 2 + 8, py);
      ctx.lineTo(rx + (rw + pathW) / 2 - 8, py);
      ctx.stroke();
    }

    // 2. 博物馆温馨木屋建筑主体
    // 落地阴影
    ctx.fillStyle = 'rgba(62, 42, 32, 0.28)';
    ctx.beginPath();
    ctx.roundRect(rx - 4, ry - 4, rw + 14, rh + 18, 20);
    ctx.fill();

    // 蜂蜜色拼接木地板
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 18);
    ctx.clip();

    ctx.fillStyle = '#EAD0A2';
    ctx.fillRect(rx, ry, rw, rh);

    // 温暖木板纹路
    for (let py = ry + 32; py < ry + rh; py += 26) {
      ctx.fillStyle = ((py - ry) / 26) % 2 === 0 ? 'rgba(180, 132, 74, 0.12)' : 'rgba(255, 248, 232, 0.14)';
      ctx.fillRect(rx, py, rw, 26);
      ctx.strokeStyle = 'rgba(120, 82, 48, 0.15)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(rx, py); ctx.lineTo(rx + rw, py); ctx.stroke();
    }

    // 中央酒红色博物馆绒毯通道
    const carpetW = 68;
    ctx.fillStyle = '#B54444';
    ctx.fillRect(rx + (rw - carpetW) / 2, ry + 34, carpetW, rh - 34);
    ctx.strokeStyle = '#F5B841';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rx + (rw - carpetW) / 2 + 6, ry + 34);
    ctx.lineTo(rx + (rw - carpetW) / 2 + 6, ry + rh);
    ctx.moveTo(rx + (rw + carpetW) / 2 - 6, ry + 34);
    ctx.lineTo(rx + (rw + carpetW) / 2 - 6, ry + rh);
    ctx.stroke();

    // 顶部胡桃木墙体 + 暖金招牌
    ctx.fillStyle = '#6B4A37';
    ctx.fillRect(rx, ry, rw, 34);
    ctx.fillStyle = '#4F3426';
    ctx.fillRect(rx, ry + 30, rw, 5);

    ctx.fillStyle = '#FFF9EC';
    ctx.font = '900 12px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('公元 3026 · 电子垃圾考古馆', rx + rw / 2, ry + 21);

    ctx.restore();

    // 厚实深可可棕建筑描边
    ctx.strokeStyle = '#3E2A20';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 18);
    ctx.stroke();

    // 底部温馨门垫
    ctx.fillStyle = '#8F3232';
    ctx.strokeStyle = '#3E2A20';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(rx + (rw - 86) / 2, ry + rh - 10, 86, 18, 6);
    ctx.fill();
    ctx.stroke();

    // 3. 摇铃招客涟漪波
    for (const p of this.pulses) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.strokeStyle = '#FFF9EC'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#F5B841'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // 4. 复古实木展台（Pedestals）
    const hasAny = this.pedestals.some(p => p.item);
    for (const p of this.pedestals) {
      const px = p.x - p.w / 2;
      const py = p.y - p.h / 2;

      if (!p.item) {
        // 空展位：温馨木框虚线底座
        ctx.fillStyle = 'rgba(255, 249, 236, 0.55)';
        ctx.beginPath();
        ctx.roundRect(px + 6, py + p.h - 28, p.w - 12, 24, 8);
        ctx.fill();
        ctx.strokeStyle = '#B89B72';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        if (!hasAny && p.index === 1) {
          const blink = 0.5 + 0.5 * Math.sin(this.elapsed * 5);
          ctx.fillStyle = `rgba(245, 184, 65, ${0.4 + blink * 0.5})`;
          ctx.beginPath();
          ctx.roundRect(px + 6, py + p.h - 28, p.w - 12, 24, 8);
          ctx.fill();
          ctx.fillStyle = '#3E2A20';
          ctx.font = '900 11px "PingFang SC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('↓ 先拆免费袋', p.x, py + p.h - 12);
        }
        continue;
      }

      const { relic, count, value } = p.item;
      const rInfo = RARITY[relic.rarity];
      const cond = getConditionGrade(count);
      const hoverY = Math.sin(this.elapsed * 2.6 + p.index) * 3;

      // 皇冠/闪卡暖金色光晕
      if (rInfo.tier >= 3) {
        const g = ctx.createRadialGradient(p.x, p.y - 6, 4, p.x, p.y - 6, p.w * 0.72);
        g.addColorStop(0, relic.crown ? 'rgba(255, 212, 110, 0.7)' : 'rgba(255, 244, 194, 0.45)');
        g.addColorStop(1, 'rgba(255, 212, 110, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y - 6, p.w * 0.72, 0, Math.PI * 2); ctx.fill();
      }

      // 实木展台底座阴影 + 木箱体 + 红绒台面
      ctx.fillStyle = 'rgba(62, 42, 32, 0.25)';
      ctx.beginPath(); ctx.roundRect(px + 5, py + p.h - 19, p.w - 8, 22, 7); ctx.fill();

      ctx.fillStyle = relic.crown ? '#D49422' : '#7A543E';
      ctx.strokeStyle = '#3E2A20';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.roundRect(px + 3, py + p.h - 23, p.w - 6, 21, 7); ctx.fill(); ctx.stroke();

      // 红绒布台面
      ctx.fillStyle = relic.crown ? '#FFD46E' : '#B54444';
      ctx.beginPath(); ctx.roundRect(px + 3, py + p.h - 29, p.w - 6, 9, 4); ctx.fill(); ctx.stroke();

      // 悬浮遗物微缩展品框（圆润奶白框）
      const sprite = this._getRelicSprite(relic);
      const boxS = Math.min(p.w - 14, p.h - 33);
      const bx = p.x - boxS / 2;
      const by = py + p.h - 32 - boxS + hoverY;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(bx, by, boxS, boxS, 9);
      ctx.clip();
      ctx.drawImage(sprite, bx, by, boxS, boxS);
      ctx.restore();

      ctx.strokeStyle = relic.crown ? '#F5B841' : '#3E2A20';
      ctx.lineWidth = relic.crown ? 3 : 2.2;
      ctx.beginPath(); ctx.roundRect(bx, by, boxS, boxS, 9); ctx.stroke();

      // 底座小铜牌文字
      ctx.fillStyle = '#FFF9EC';
      ctx.font = '800 10px "PingFang SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(cond.code, px + 8, py + p.h - 9);
      ctx.textAlign = 'right';
      ctx.fillText(`$${value}`, px + p.w - 8, py + p.h - 9);
    }

    // 5. 圆滚滚五彩豆丁游客（原味 Digseum 可爱小人）
    const sorted = [...this.visitors].sort((a, b) => a.y - b.y);
    for (const v of sorted) {
      const hop = v.state === 'VIEW' ? 0 : Math.abs(Math.sin(v.bob)) * 4.5;
      const vx = v.x;
      const vy = v.y - hop;

      // 阴影
      ctx.fillStyle = 'rgba(62, 42, 32, 0.25)';
      ctx.beginPath(); ctx.ellipse(vx, v.y + 4, 9, 4, 0, 0, Math.PI * 2); ctx.fill();

      // 圆润身体
      ctx.fillStyle = v.shirt;
      ctx.strokeStyle = '#3E2A20';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.roundRect(vx - 8, vy - 13, 16, 16, 7); ctx.fill(); ctx.stroke();

      // 圆脑袋 + 豆豆眼
      ctx.fillStyle = '#FFE4C4';
      ctx.beginPath(); ctx.arc(vx, vy - 19, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3E2A20';
      ctx.beginPath(); ctx.arc(vx - 2.5, vy - 19.5, 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(vx + 2.5, vy - 19.5, 1.4, 0, Math.PI * 2); ctx.fill();

      // VIP 小皇冠
      if (v.isVip) {
        ctx.fillStyle = '#FFD46E';
        ctx.beginPath();
        ctx.moveTo(vx - 6, vy - 25);
        ctx.lineTo(vx - 4, vy - 31);
        ctx.lineTo(vx, vy - 27);
        ctx.lineTo(vx + 4, vy - 31);
        ctx.lineTo(vx + 6, vy - 25);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
    }

    // 6. 圆滚滚金色硬币弹跳！
    for (const c of this.coins) {
      ctx.fillStyle = c.isVip ? '#FF92B2' : '#F5B841';
      ctx.strokeStyle = '#3E2A20';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(c.x, c.y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFF9EC';
      ctx.beginPath(); ctx.arc(c.x - 1.8, c.y - 1.8, 1.8, 0, Math.PI * 2); ctx.fill();
    }

    // 7. 奶油漫画吐槽气泡
    for (const d of this.danmakus) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, d.life * 1.3);
      ctx.font = '800 11px "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw = ctx.measureText(d.text).width + 18;
      const bx = Math.max(10, Math.min(this.w - tw - 10, d.x - tw / 2));
      const by = d.y - 20;

      ctx.fillStyle = d.isVip ? '#FFD46E' : '#FFF9EC';
      ctx.strokeStyle = '#3E2A20';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.roundRect(bx, by, tw, 24, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3E2A20';
      ctx.textAlign = 'center';
      ctx.fillText(d.text, bx + tw / 2, by + 16);
      ctx.restore();
    }

    // 8. 跳动金币数字
    for (const p of this.popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 1.5);
      ctx.font = `900 ${p.isVip ? 16 : 13}px "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#3E2A20';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.isVip ? '#FF92B2' : '#FFD46E';
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
  }
}
