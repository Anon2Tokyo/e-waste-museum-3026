import { TECH_NODES, getTechCost } from '../data/techTree.js';
import { gameState } from '../core/gameState.js';
import { soundEngine } from '../core/soundEngine.js';

/**
 * 原汁原味《Digseum》招牌「午夜星空梦境升级树（Dream Tree）」
 * - 温柔深靛蓝夜空 + 闪烁小星点 + 暖金色星轨连线 + 圆润厚描边徽章节点
 */
const NODE_LAYOUT = {
  core:          { x: 0,    y: 0,    parent: null,          isCore: true, icon: '★' },
  // 左：手撕盲袋强化
  uv_scanner:    { x: -120, y: 0,    parent: 'core',        icon: '光' },
  luck_detector: { x: -240, y: -62,  parent: 'uv_scanner',  icon: '运' },
  bag_expand:    { x: -240, y: 62,   parent: 'uv_scanner',  icon: '+2' },
  triple_slash:  { x: -360, y: 62,   parent: 'bag_expand',  icon: '×3' },
  // 右：博物馆经营
  hall_slots:    { x: 120,  y: -58,  parent: 'core',        icon: '柜' },
  star_promo:    { x: 120,  y: 58,   parent: 'core',        icon: '客' },
  ticket_price:  { x: 240,  y: 58,   parent: 'star_promo',  icon: '$' },
  vip_tour:      { x: 360,  y: 58,   parent: 'ticket_price',icon: '王' },
  // 上：新年代遗址
  unlock_s02:    { x: 0,    y: -120, parent: 'core',        icon: '10s' },
  unlock_s03:    { x: 0,    y: -230, parent: 'unlock_s02',  icon: '20s' },
  unlock_s04:    { x: 0,    y: -340, parent: 'unlock_s03',  icon: '26' }
};

export class SkillTreeCanvas {
  constructor(canvas, onSelectNode) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSelectNode = onSelectNode;

    this.active = false;
    this.panX = 0;
    this.panY = 48;
    this.selectedId = 'uv_scanner';
    this.sparks = [];
    this.stars = [];
    this.dragging = false;
    this.dragMoved = false;
    this.lastX = 0;
    this.lastY = 0;
    this.t = 0;

    for (let i = 0; i < 65; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        r: 1 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2
      });
    }

    this._bindEvents();
    this.resize();
    requestAnimationFrame(() => this._loop());
  }

  setActive(val) {
    this.active = val;
    if (val) {
      this.resize();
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
      const sp = 50 + Math.random() * 130;
      this.sparks.push({ x: pos.x, y: pos.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6 });
    }
  }

  _screenToWorld(sx, sy) {
    const scale = this.w < 460 ? 0.8 : 1.0;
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
      this.panY = Math.max(-260, Math.min(360, this.panY + dy));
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
    const scale = this.w < 460 ? 0.8 : 1.0;

    // 1. 温柔午夜靛蓝星空背景（Digseum Dream Tree 灵魂氛围！）
    const bg = ctx.createRadialGradient(this.w / 2, this.h / 2, 40, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.8);
    bg.addColorStop(0, '#273157');
    bg.addColorStop(1, '#161B33');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.w, this.h);

    // 缓缓闪烁的小星星
    for (const st of this.stars) {
      const a = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(this.t * 2.2 + st.phase));
      ctx.fillStyle = `rgba(255, 245, 214, ${a})`;
      ctx.beginPath();
      ctx.arc(st.x * this.w, st.y * this.h, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(this.w / 2 + this.panX, this.h / 2 + this.panY);
    ctx.scale(scale, scale);

    // 分区柔和标签
    ctx.fillStyle = 'rgba(255, 249, 236, 0.35)';
    ctx.font = '800 13px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('新遗址解锁', 0, -390);
    ctx.fillText('手撕强化', -240, -112);
    ctx.fillText('展馆扩建', 240, -112);

    // 2. 星轨连线
    for (const [id, layout] of Object.entries(NODE_LAYOUT)) {
      if (!layout.parent) continue;
      const p = NODE_LAYOUT[layout.parent];
      const node = TECH_NODES.find(n => n.id === id);
      const unlocked = node ? gameState.isTechUnlocked(node) : true;
      const bought = node ? gameState.getTechLevel(id) > 0 : false;

      ctx.strokeStyle = bought ? '#FFD46E' : unlocked ? 'rgba(255,249,236,0.45)' : 'rgba(255,255,255,0.12)';
      ctx.lineWidth = bought ? 4.5 : 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(layout.x, layout.y);
      ctx.stroke();
    }

    // 3. 圆润可爱的徽章节点
    for (const [id, layout] of Object.entries(NODE_LAYOUT)) {
      const isSelected = this.selectedId === id;

      if (layout.isCore) {
        const reward = gameState.getPrestigeRewardShards();
        const r = 34;
        ctx.fillStyle = reward > 0 ? '#F5B841' : '#33406E';
        ctx.strokeStyle = isSelected ? '#FFF9EC' : '#FFD46E';
        ctx.lineWidth = isSelected ? 4.5 : 3;
        ctx.beginPath(); ctx.arc(layout.x, layout.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        ctx.fillStyle = reward > 0 ? '#3E2A20' : '#FFD46E';
        ctx.font = '900 17px "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', layout.x, layout.y - 2);
        ctx.font = '800 11px "PingFang SC", sans-serif';
        ctx.fillText('升格', layout.x, layout.y + 16);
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

      // 可买时柔和金色脉冲光环
      if (canBuy) {
        const pulse = 4 + Math.sin(this.t * 5) * 3;
        ctx.strokeStyle = 'rgba(255, 212, 110, 0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(layout.x - s - pulse, layout.y - s - pulse, (s + pulse) * 2, (s + pulse) * 2, 16);
        ctx.stroke();
      }

      // 节点圆角方卡
      ctx.fillStyle = maxed ? '#F5B841' : lv > 0 ? '#6BB37B' : unlocked ? '#FFF9EC' : '#242C4A';
      ctx.strokeStyle = isSelected ? '#FF92B2' : (maxed || canBuy) ? '#FFD46E' : unlocked ? '#3E2A20' : '#3C4773';
      ctx.lineWidth = isSelected ? 4 : 3;
      ctx.beginPath();
      ctx.roundRect(layout.x - s, layout.y - s, s * 2, s * 2, 13);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = maxed ? '#3E2A20' : lv > 0 ? '#FFF9EC' : unlocked ? '#3E2A20' : '#64709E';
      ctx.font = '900 16px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(unlocked ? layout.icon : '?', layout.x, layout.y + 6);

      ctx.fillStyle = unlocked ? '#FFF9EC' : '#64709E';
      ctx.font = '800 11px "PingFang SC", sans-serif';
      ctx.fillText(unlocked ? node.name.replace(/^.*：/, '') : '???', layout.x, layout.y + s + 16);

      if (unlocked) {
        ctx.fillStyle = maxed ? '#FFD46E' : '#B5C2EB';
        ctx.font = '800 10px "PingFang SC", sans-serif';
        ctx.fillText(`${lv}/${node.maxLevel}`, layout.x, layout.y - s - 7);
      }
    }

    // 4. 升级星尘粒子
    for (const sp of this.sparks) {
      ctx.fillStyle = '#FFD46E';
      ctx.beginPath(); ctx.arc(sp.x, sp.y, 4, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  }
}
