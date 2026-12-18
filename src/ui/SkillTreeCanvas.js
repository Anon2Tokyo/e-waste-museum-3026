import { TECH_NODES, getTechCost } from '../data/techTree.js';
import { getRelicImage, getUiSprite } from '../graphics/relicArt.js';
import { gameState } from '../core/gameState.js';
import { soundEngine } from '../core/soundEngine.js';

/**
 * 1:1 复刻《Digseum》官方 Steam 截图 shot_3.jpg 的「Dream Tree 梦境升级树」
 * - 深幽墨绿星空底色 (#182625) + 柔和青绿浮尘微光点
 * - 2px 纯白直线连线
 * - 绝对正方形 0 圆角双层像素边框节点（黑底 + 金黄/冰青/暗灰框）
 * - 每个节点内渲染真正的 Gemini 16-bit 像素精灵图标！
 */

const NODE_LAYOUT = {
  core:          { x: 0,    y: 0,    parent: null,          isCore: true, uiIcon: 'icon_shard', short: '银河升格' },
  // 左侧：手撕盲袋强化线
  uv_scanner:    { x: -115, y: 12,   parent: 'core',        uiIcon: 'icon_uv', short: '鉴宝灯' },
  luck_detector: { x: -225, y: -56,  parent: 'uv_scanner',  relicIcon: 'R-006', short: '探测仪' },
  bag_expand:    { x: -225, y: 74,   parent: 'uv_scanner',  uiIcon: 'icon_pack', short: '扩容袋' },
  triple_slash:  { x: -335, y: 74,   parent: 'bag_expand',  relicIcon: 'R-022', short: '一刀斩' },
  // 右侧：博物馆经营线
  hall_slots:    { x: 115,  y: -52,  parent: 'core',        uiIcon: 'pedestal_marble', short: '扩展柜' },
  star_promo:    { x: 115,  y: 62,   parent: 'core',        uiIcon: 'icon_promo', short: '短视频' },
  ticket_price:  { x: 225,  y: 62,   parent: 'star_promo',  relicIcon: 'R-016', short: '周边店' },
  vip_tour:      { x: 335,  y: 62,   parent: 'ticket_price',uiIcon: 'pedestal_gold', short: 'VIP团' },
  // 上方：新遗址地层解锁线
  unlock_s02:    { x: 0,    y: -110, parent: 'core',        relicIcon: 'R-011', short: '2010s' },
  unlock_s03:    { x: 0,    y: -215, parent: 'unlock_s02',  relicIcon: 'R-018', short: '2020s' },
  unlock_s04:    { x: 0,    y: -320, parent: 'unlock_s03',  relicIcon: 'R-024', short: '2026' }
};

export class SkillTreeCanvas {
  constructor(canvas, onSelectNode) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSelectNode = onSelectNode;

    this.active = false;
    this.panX = 0;
    this.panY = 46;
    this.selectedId = 'uv_scanner';
    this.sparks = [];
    this.dusts = [];
    this.dragging = false;
    this.dragMoved = false;
    this.lastX = 0;
    this.lastY = 0;
    this.t = 0;

    // 复刻 shot_3.jpg 墨绿背景中柔和的青灰星尘圆点
    for (let i = 0; i < 80; i++) {
      this.dusts.push({
        x: Math.random(),
        y: Math.random(),
        r: 2 + Math.random() * 3.5,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.9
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
      this.panY = 46;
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
    this.ctx.imageSmoothingEnabled = false;
  }

  emitNodeUpgradeBurst(nodeId) {
    const pos = NODE_LAYOUT[nodeId];
    if (!pos) return;
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 55 + Math.random() * 115;
      this.sparks.push({ x: pos.x, y: pos.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 });
    }
  }

  _screenToWorld(sx, sy) {
    const scale = this.w < 500 ? 0.78 : 1.0;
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
      this.panY = Math.max(-240, Math.min(360, this.panY + dy));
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
          if (Math.abs(wPos.x - layout.x) < 34 && Math.abs(wPos.y - layout.y) < 34) {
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

  _getNodeSprite(layout) {
    if (layout.uiIcon) return getUiSprite(layout.uiIcon);
    if (layout.relicIcon) return getRelicImage(layout.relicIcon);
    return null;
  }

  _drawDoublePixelBox(ctx, cx, cy, half, borderColor, isSelected) {
    const x = Math.round(cx - half);
    const y = Math.round(cy - half);
    const size = half * 2;

    // 外黑底框
    ctx.fillStyle = '#0D1413';
    ctx.fillRect(x - 2, y - 2, size + 4, size + 4);

    // 外彩色像素框
    ctx.strokeStyle = isSelected ? '#FFFFFF' : borderColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, size, size);

    // 内双线像素框（1:1 复刻 Digseum shot_3.jpg 的黄金双框节点！）
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 4, y + 4, size - 8, size - 8);

    // 内部纯黑底
    ctx.fillStyle = '#181C1C';
    ctx.fillRect(x + 5, y + 5, size - 10, size - 10);
  }

  _draw() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    const scale = this.w < 500 ? 0.78 : 1.0;

    // 1. Digseum 原味深墨绿星空底色 (#182625)
    ctx.fillStyle = '#182625';
    ctx.fillRect(0, 0, this.w, this.h);

    // 缓缓明灭的青绿微尘圆点（复刻 shot_3.jpg）
    for (const d of this.dusts) {
      const a = 0.08 + 0.16 * (0.5 + 0.5 * Math.sin(this.t * d.speed + d.phase));
      ctx.fillStyle = `rgba(110, 195, 185, ${a})`;
      ctx.fillRect(Math.round(d.x * this.w), Math.round(d.y * this.h), Math.round(d.r), Math.round(d.r));
    }

    ctx.save();
    ctx.translate(Math.round(this.w / 2 + this.panX), Math.round(this.h / 2 + this.panY));
    ctx.scale(scale, scale);

    // 2. 纯白锐利连接线（复刻 shot_3.jpg）
    for (const [id, layout] of Object.entries(NODE_LAYOUT)) {
      if (!layout.parent) continue;
      const p = NODE_LAYOUT[layout.parent];
      const node = TECH_NODES.find(n => n.id === id);
      const unlocked = node ? gameState.isTechUnlocked(node) : true;
      const bought = node ? gameState.getTechLevel(id) > 0 : false;

      ctx.strokeStyle = bought ? '#FFFFFF' : unlocked ? 'rgba(255,255,255,0.65)' : 'rgba(130, 165, 160, 0.22)';
      ctx.lineWidth = bought ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(layout.x, layout.y);
      ctx.stroke();
    }

    // 3. 正方形 0 圆角双层像素边框节点 + Gemini 真实像素图标！
    for (const [id, layout] of Object.entries(NODE_LAYOUT)) {
      const isSelected = this.selectedId === id;
      const sprite = this._getNodeSprite(layout);

      if (layout.isCore) {
        const reward = gameState.getPrestigeRewardShards();
        const half = 28;
        const borderCol = reward > 0 ? '#F8D848' : '#5CE1D6';
        this._drawDoublePixelBox(ctx, layout.x, layout.y, half, borderCol, isSelected);
        if (sprite) {
          ctx.drawImage(sprite, layout.x - 20, layout.y - 20, 40, 40);
        }
        ctx.fillStyle = '#5CE1D6';
        ctx.font = '700 10px "Silkscreen", "PingFang SC", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('银河升格', layout.x, layout.y + half + 14);
        continue;
      }

      const node = TECH_NODES.find(n => n.id === id);
      if (!node) continue;
      const lv = gameState.getTechLevel(id);
      const unlocked = gameState.isTechUnlocked(node);
      const maxed = lv >= node.maxLevel;
      const cost = getTechCost(node, lv);
      const canBuy = unlocked && !maxed && gameState.data.credits >= cost;

      const half = 24;
      let borderCol = '#445C59';
      if (maxed || lv > 0) borderCol = '#F8D848';
      else if (canBuy) borderCol = '#5CE1D6';
      else if (unlocked) borderCol = '#8CA8A5';

      // 可买时像素呼吸外框
      if (canBuy && Math.floor(this.t * 3) % 2 === 0) {
        ctx.strokeStyle = 'rgba(92, 225, 214, 0.65)';
        ctx.lineWidth = 2;
        ctx.strokeRect(layout.x - half - 5, layout.y - half - 5, (half + 5) * 2, (half + 5) * 2);
      }

      this._drawDoublePixelBox(ctx, layout.x, layout.y, half, borderCol, isSelected);

      if (sprite) {
        ctx.save();
        if (!unlocked) ctx.globalAlpha = 0.25;
        ctx.drawImage(sprite, layout.x - 16, layout.y - 16, 32, 32);
        ctx.restore();
      }

      // 节点下方精简像素标题 + 上方等级
      ctx.fillStyle = unlocked ? '#FFFFFF' : '#5E7875';
      ctx.font = '700 10px "PingFang SC", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(unlocked ? (layout.short || node.name.slice(0, 4)) : '???', layout.x, layout.y + half + 13);

      if (unlocked) {
        ctx.fillStyle = maxed ? '#F8D848' : '#5CE1D6';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText(`${lv}/${node.maxLevel}`, layout.x, layout.y - half - 6);
      }
    }

    // 4. 升级像素方块火花
    for (const sp of this.sparks) {
      ctx.fillStyle = '#F8D848';
      ctx.fillRect(Math.round(sp.x) - 3, Math.round(sp.y) - 3, 6, 6);
    }

    ctx.restore();
  }
}
