import { TECH_NODES, getTechCost } from '../data/techTree.js';
import { gameState } from '../core/gameState.js';
import { soundEngine } from '../core/soundEngine.js';

/**
 * 真正的《Digseum》放射状节点连线科技树（Interactive Node Graph Canvas）
 * - 中央核心节点 CORE（银河升格）向四周放射出 3 条机械能量线
 * - 支持单指/鼠标拖拽平移，点选节点弹出底部游戏 Tooltip，升级时迸发酸黄像素火花！
 */
const NODE_LAYOUT = {
  // 中央核心：银河升格
  core:          { x: 0,    y: 0,    parent: null,          isCore: true, icon: '★' },
  // 左侧分支：手撕强化 (UNPACK)
  uv_scanner:    { x: -125, y: 0,    parent: 'core',        icon: 'UV' },
  luck_detector: { x: -250, y: -62,  parent: 'uv_scanner',  icon: '✦' },
  bag_expand:    { x: -250, y: 62,   parent: 'uv_scanner',  icon: '+2' },
  triple_slash:  { x: -375, y: 62,   parent: 'bag_expand',  icon: '×3' },
  // 右侧分支：展馆经营 (HALL)
  hall_slots:    { x: 125,  y: -58,  parent: 'core',        icon: '田' },
  star_promo:    { x: 125,  y: 58,   parent: 'core',        icon: '▲' },
  ticket_price:  { x: 250,  y: 58,   parent: 'star_promo',  icon: 'CR' },
  vip_tour:      { x: 375,  y: 58,   parent: 'ticket_price',icon: 'VIP' },
  // 上方分支：地层钻探 (STRATA)
  unlock_s02:    { x: 0,    y: -125, parent: 'core',        icon: 'S2' },
  unlock_s03:    { x: 0,    y: -240, parent: 'unlock_s02',  icon: 'S3' },
  unlock_s04:    { x: 0,    y: -355, parent: 'unlock_s03',  icon: 'S4' }
};

export class SkillTreeCanvas {
  constructor(canvas, onSelectNode) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSelectNode = onSelectNode;

    this.active = false;
    this.panX = 0;
    this.panY = 40;
    this.selectedId = 'uv_scanner';
    this.sparks = [];
    this.dragging = false;
    this.dragMoved = false;
    this.lastX = 0;
    this.lastY = 0;
    this.t = 0;

    this._bindEvents();
    this.resize();
    requestAnimationFrame(() => this._loop());
  }

  setActive(val) {
    this.active = val;
    if (val) {
      this.resize();
      // 自动居中稍微偏下方便看到上方地层线
      this.panX = 0;
      this.panY = 48;
      this.onSelectNode?.(this.selectedId);
    }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  emitNodeUpgradeBurst(nodeId) {
    const pos = NODE_LAYOUT[nodeId];
    if (!pos) return;
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 140;
      this.sparks.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.55
      });
    }
  }

  _screenToWorld(sx, sy) {
    const scale = this.w < 460 ? 0.78 : 1.0;
    return {
      x: (sx - this.w / 2 - this.panX) / scale,
      y: (sy - this.h / 2 - this.panY) / scale
    };
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.resize());

    const getXY = (e) => {
      const s = e.touches && e.touches.length ? e.touches[0] : (e.changedTouches && e.changedTouches.length ? e.changedTouches[0] : e);
      return { x: s.clientX, y: s.clientY };
    };

    const onDown = (e) => {
      if (!this.active) return;
      const { x, y } = getXY(e);
      this.dragging = true;
      this.dragMoved = false;
      this.lastX = x;
      this.lastY = y;
    };

    const onMove = (e) => {
      if (!this.active || !this.dragging) return;
      const { x, y } = getXY(e);
      const dx = x - this.lastX;
      const dy = y - this.lastY;
      if (Math.hypot(dx, dy) > 3) this.dragMoved = true;
      this.panX = Math.max(-360, Math.min(360, this.panX + dx));
      this.panY = Math.max(-280, Math.min(360, this.panY + dy));
      this.lastX = x;
      this.lastY = y;
    };

    const onUp = (e) => {
      if (!this.active || !this.dragging) return;
      this.dragging = false;
      if (!this.dragMoved) {
        const { x, y } = getXY(e);
        const wPos = this._screenToWorld(x, y);
        for (const [id, layout] of Object.entries(NODE_LAYOUT)) {
          if (Math.hypot(wPos.x - layout.x, wPos.y - layout.y) < 38) {
            this.selectedId = id;
            soundEngine.playClick();
            this.onSelectNode?.(id);
            return;
          }
        }
      }
    };

    this.canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    this.canvas.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    if (!this.active) return;
    this.t += 0.016;

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * 0.016;
      s.y += s.vy * 0.016;
      s.life -= 0.016;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
    this._draw();
  }

  _draw() {
    const ctx = this.ctx;
    const scale = this.w < 460 ? 0.78 : 1.0;

    // 1. 深墨工业蓝图背景 + 动态网格
    ctx.fillStyle = '#14161A';
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    const step = 36;
    const ox = ((this.panX % step) + step) % step;
    const oy = ((this.panY % step) + step) % step;
    for (let x = ox; x < this.w; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.h); ctx.stroke(); }
    for (let y = oy; y < this.h; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.w, y); ctx.stroke(); }

    ctx.save();
    ctx.translate(this.w / 2 + this.panX, this.h / 2 + this.panY);
    ctx.scale(scale, scale);

    // 区域水印标签
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.font = '800 13px "Saira", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('// STRATA DRILLING · 地层钻探', 0, -405);
    ctx.fillText('// UNPACK TECH · 手撕强化', -250, -118);
    ctx.fillText('// HALL OPS · 展馆经营', 240, -118);

    // 2. 绘制机械能量连线
    for (const [id, layout] of Object.entries(NODE_LAYOUT)) {
      if (!layout.parent) continue;
      const p = NODE_LAYOUT[layout.parent];
      const node = TECH_NODES.find(n => n.id === id);
      const unlocked = node ? gameState.isTechUnlocked(node) : true;
      const bought = node ? gameState.getTechLevel(id) > 0 : false;

      ctx.strokeStyle = bought ? '#FFFA00' : unlocked ? '#7A7F8A' : '#2C2F36';
      ctx.lineWidth = bought ? 3.5 : 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(layout.x, layout.y);
      ctx.stroke();
    }

    // 3. 绘制所有放射节点方块
    for (const [id, layout] of Object.entries(NODE_LAYOUT)) {
      const isSelected = this.selectedId === id;

      if (layout.isCore) {
        const reward = gameState.getPrestigeRewardShards();
        const r = 34;
        ctx.fillStyle = reward > 0 ? '#FFFA00' : '#1E222A';
        ctx.strokeStyle = isSelected ? '#FFFFFF' : '#FFFA00';
        ctx.lineWidth = isSelected ? 4 : 2.5;
        ctx.fillRect(layout.x - r, layout.y - r, r * 2, r * 2);
        ctx.strokeRect(layout.x - r, layout.y - r, r * 2, r * 2);

        ctx.fillStyle = reward > 0 ? '#141414' : '#FFFA00';
        ctx.font = '900 16px "Saira", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('3026', layout.x, layout.y + 2);
        ctx.font = '700 10px "PingFang SC", sans-serif';
        ctx.fillText('银河升格', layout.x, layout.y + 18);
        continue;
      }

      const node = TECH_NODES.find(n => n.id === id);
      if (!node) continue;
      const lv = gameState.getTechLevel(id);
      const unlocked = gameState.isTechUnlocked(node);
      const maxed = lv >= node.maxLevel;
      const cost = getTechCost(node, lv);
      const canBuy = unlocked && !maxed && gameState.data.credits >= cost;

      const s = 27;

      // 可买节点呼吸脉冲外框
      if (canBuy) {
        const pulse = 3 + Math.sin(this.t * 6) * 2.5;
        ctx.strokeStyle = 'rgba(255, 250, 0, 0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(layout.x - s - pulse, layout.y - s - pulse, (s + pulse) * 2, (s + pulse) * 2);
      }

      // 节点方块本体（切角工业风）
      ctx.fillStyle = maxed ? '#FFFA00' : lv > 0 ? '#2E3422' : unlocked ? '#232730' : '#181A1F';
      ctx.strokeStyle = isSelected ? '#FFFFFF' : (maxed || canBuy) ? '#FFFA00' : unlocked ? '#6B7280' : '#2D3038';
      ctx.lineWidth = isSelected ? 3.5 : 2;
      ctx.fillRect(layout.x - s, layout.y - s, s * 2, s * 2);
      ctx.strokeRect(layout.x - s, layout.y - s, s * 2, s * 2);

      // 节点图标
      ctx.fillStyle = maxed ? '#141414' : unlocked ? '#FFFFFF' : '#4B505A';
      ctx.font = '900 16px "Saira", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(unlocked ? layout.icon : '?', layout.x, layout.y + 6);

      // 节点下方短名称 + 等级点
      ctx.fillStyle = unlocked ? '#E5E7EB' : '#555A65';
      ctx.font = '700 11px "PingFang SC", sans-serif';
      ctx.fillText(unlocked ? node.name.replace(/^.*：/, '') : '???', layout.x, layout.y + s + 16);

      if (unlocked) {
        ctx.fillStyle = maxed ? '#FFFA00' : '#9CA3AF';
        ctx.font = '700 10px "Saira", monospace';
        ctx.fillText(`${lv}/${node.maxLevel}`, layout.x, layout.y - s - 6);
      }
    }

    // 4. 升级粒子火花
    for (const sp of this.sparks) {
      ctx.fillStyle = '#FFFA00';
      ctx.fillRect(sp.x - 3, sp.y - 3, 6, 6);
    }

    ctx.restore();
  }
}
