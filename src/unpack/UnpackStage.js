import * as THREE from 'three';
import { STRATA, RARITY } from '../data/relics.js';
import { PackMesh } from './PackMesh.js';
import { CardMesh } from './CardMesh.js';
import { ParticleSystem } from './ParticleSystem.js';
import { soundEngine } from '../core/soundEngine.js';

export class UnpackStage {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.active = true;
    this.state = 'SELECT'; // SELECT | TEAR | OPENING | REVEAL | SUMMARY | INSPECT
    this.selectedIdx = 0;

    this.pointer = new THREE.Vector2();
    this.smoothPointer = new THREE.Vector2();
    this.isDragging = false;
    this.dragMode = null;
    this.dragStart = new THREE.Vector2();
    this.lastX = 0;
    this.tearProgress = 0;
    this.autoTearing = false;

    this.currentDraw = null;
    this.cardMeshes = [];
    this.activeCardIdx = 0;
    this.swipeOffset = new THREE.Vector2();

    this.inspectCard = null;
    this.inspectRot = new THREE.Euler();
    this.inspectZoom = 1;
    this.shake = 0;

    this._initThree();
    this._initPacks();
    this._bindEvents();

    this.clock = new THREE.Clock();
    this._loop();
  }

  _initThree() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    // 工业冷白棚拍照明
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xc8c8c2, 1.35));
    const key = new THREE.DirectionalLight(0xffffff, 1.45);
    key.position.set(3.5, 5.5, 6.5);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0xe4e4e0, 0.85);
    rim.position.set(-4, 2, -3);
    this.scene.add(rim);

    this.accentLight = new THREE.PointLight(0xfffa00, 1.8, 14);
    this.accentLight.position.set(0, 1.2, 4);
    this.scene.add(this.accentLight);

    this.particles = new ParticleSystem(this.scene, 600);
    this.packGroup = new THREE.Group();
    this.cardGroup = new THREE.Group();
    this.scene.add(this.packGroup, this.cardGroup);

    this.resize();
  }

  _initPacks() {
    this.packs = STRATA.map(s => {
      const pm = new PackMesh(s, 1);
      this.packGroup.add(pm.group);
      return pm;
    });
  }

  setActive(val) {
    this.active = val;
    if (val) {
      this.resize();
      this.clock.getDelta();
    }
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.isPortrait = h > w;
  }

  syncBagCount(count) {
    this.packs.forEach(p => p.setBagCount(count));
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.resize());

    const getXY = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const src = e.touches && e.touches.length ? e.touches[0] : (e.changedTouches && e.changedTouches.length ? e.changedTouches[0] : e);
      return {
        x: src.clientX - rect.left,
        y: src.clientY - rect.top,
        w: Math.max(1, rect.width),
        h: Math.max(1, rect.height)
      };
    };

    const onDown = (e) => {
      if (!this.active || e.target !== this.canvas) return;
      const { x, y, w, h } = getXY(e);
      this.isDragging = true;
      this.dragStart.set(x, y);
      this.lastX = x;
      this.swipeOffset.set(0, 0);

      const nx = (x / w) * 2 - 1;
      const ny = -(y / h) * 2 + 1;
      this.pointer.set(nx, ny);

      if (this.state === 'SELECT') this.dragMode = 'carousel';
      else if (this.state === 'TEAR') {
        if (ny > -0.15) {
          this.dragMode = 'tear';
          soundEngine.startTear();
        } else {
          this.dragMode = 'rotateBag';
        }
      } else if (this.state === 'REVEAL') this.dragMode = 'swipe';
      else if (this.state === 'INSPECT') this.dragMode = 'inspect';
    };

    const onMove = (e) => {
      if (!this.active) return;
      const { x, y, w, h } = getXY(e);
      const nx = (x / w) * 2 - 1;
      const ny = -(y / h) * 2 + 1;
      this.pointer.set(nx, ny);

      if (this.state === 'SELECT' && !this.isDragging) {
        this.canvas.style.cursor = Math.abs(nx) < 0.34 ? 'pointer' : 'grab';
      }
      if (!this.isDragging) return;

      const dx = x - this.dragStart.x;
      const dy = y - this.dragStart.y;
      const stepDx = x - this.lastX;
      this.lastX = x;

      if (this.dragMode === 'tear' && this.state === 'TEAR' && !this.autoTearing) {
        const bag = this.packs[this.selectedIdx];
        const tearSpan = Math.min(w * 0.56, 300);
        const dp = Math.max(0, stepDx) / tearSpan;
        if (dp > 0) {
          this.tearProgress = Math.min(1, this.tearProgress + dp);
          const hex = this._getGlowHex();
          bag.setTearProgress(this.tearProgress, hex);
          soundEngine.updateTear(this.tearProgress, Math.abs(stepDx) / 12);
          this.particles.emitTearSparks(bag.getTearTipWorldPos(), hex, this.currentDraw.bagCount > 1 ? 10 : 5);
          if (this.tearProgress >= 0.85) this._completeTear();
        } else {
          soundEngine.updateTear(this.tearProgress, 0);
        }
      } else if (this.dragMode === 'swipe' && this.state === 'REVEAL') {
        this.swipeOffset.set(dx / w, -dy / h);
      } else if (this.dragMode === 'inspect' && this.state === 'INSPECT') {
        this.inspectRot.y += stepDx * 0.013;
        this.inspectRot.x = THREE.MathUtils.clamp(this.inspectRot.x + dy * 0.00035, -0.85, 0.85);
      }
    };

    const onUp = (e) => {
      if (!this.isDragging) return;
      const { x, y, w } = getXY(e);
      const dx = x - this.dragStart.x;
      const dy = y - this.dragStart.y;

      if (this.dragMode === 'carousel' && this.state === 'SELECT') {
        if (Math.abs(dx) > 40) {
          this.switchStratum(dx < 0 ? 1 : -1);
        } else if (Math.abs(dx) < 14 && Math.abs(dy) < 14) {
          const nx = (x / w) * 2 - 1;
          if (nx < -0.34) this.switchStratum(-1);
          else if (nx > 0.34) this.switchStratum(1);
          else this.callbacks.onBagClick?.(this.selectedIdx);
        }
      } else if (this.dragMode === 'tear' && this.state === 'TEAR' && !this.autoTearing) {
        soundEngine.stopTear();
        if (this.tearProgress >= 0.6) this.triggerQuickTear();
      } else if (this.dragMode === 'swipe' && this.state === 'REVEAL') {
        if (Math.hypot(dx, dy) < 16 || dy < -40 || Math.abs(dx) > 55) {
          this.nextCard();
        }
        this.swipeOffset.set(0, 0);
      }

      this.isDragging = false;
      this.dragMode = null;
    };

    this.canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    this.canvas.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);
    this.canvas.addEventListener('wheel', (e) => {
      if (this.state === 'INSPECT') {
        e.preventDefault();
        this.inspectZoom = THREE.MathUtils.clamp(this.inspectZoom - e.deltaY * 0.001, 0.72, 1.5);
      }
    }, { passive: false });
  }

  _getGlowHex() {
    if (!this.currentDraw) return 0xfffa00;
    if (this.currentDraw.isRarePack || this.currentDraw.maxTier >= 5) return 0xfacc15;
    if (this.currentDraw.maxTier >= 4) return 0xfffa00;
    if (this.currentDraw.maxTier >= 3) return 0xc084fc;
    return 0x38bdf8;
  }

  switchStratum(dir) {
    if (this.state !== 'SELECT') return;
    this.selectedIdx = (this.selectedIdx + dir + STRATA.length) % STRATA.length;
    soundEngine.playClick();
    this.callbacks.onStratumChange?.(this.selectedIdx);
  }

  selectStratum(idx) {
    if (this.state !== 'SELECT') return;
    this.selectedIdx = idx;
    soundEngine.playClick();
    this.callbacks.onStratumChange?.(this.selectedIdx);
  }

  enterTear(drawResult, ownedMap, uvEnabled = false) {
    this.currentDraw = drawResult;
    this.state = 'TEAR';
    this.tearProgress = 0;
    this.autoTearing = false;

    this.packs.forEach((p, idx) => {
      p.reset();
      p.setBagCount(drawResult.bagCount);
      p.group.visible = idx === this.selectedIdx;
      if (idx === this.selectedIdx) {
        p.setUvHint(uvEnabled, this._getGlowHex());
      }
    });

    while (this.cardGroup.children.length) this.cardGroup.remove(this.cardGroup.children[0]);
    this.cardMeshes = drawResult.cards.map(relic => {
      const cm = new CardMesh(relic, (ownedMap[relic.id] || 0) + 1);
      this.cardGroup.add(cm.group);
      return cm;
    });
    this.cardGroup.visible = false;
    this.activeCardIdx = 0;

    soundEngine.playClick();
    this.callbacks.onStateChange?.('TEAR');
  }

  triggerQuickTear() {
    if (this.state !== 'TEAR' || this.autoTearing) return;
    this.autoTearing = true;
    soundEngine.startTear();
  }

  _completeTear() {
    this.autoTearing = false;
    this.tearProgress = 1;
    this.state = 'OPENING';

    const bag = this.packs[this.selectedIdx];
    const glow = this._getGlowHex();
    bag.setTearProgress(1, glow);
    bag.detachTop();

    soundEngine.playVacuumBurst(this.currentDraw.maxTier, this.currentDraw.isRarePack);

    const isTriple = this.currentDraw.bagCount > 1;
    const cols = this.currentDraw.isRarePack || this.currentDraw.maxTier >= 5
      ? [0xfffa00, 0xf59e0b, 0x161616, 0x00ffa2, 0xff00f0]
      : [0xfffa00, 0x161616, 0x38bdf8];
    this.particles.emitBurst(new THREE.Vector3(0, 1.4, 0.3), cols, isTriple ? 220 : 115, isTriple ? 5.6 : 4.6);
    this.shake = this.currentDraw.isRarePack || this.currentDraw.maxTier >= 5 || isTriple ? 0.25 : 0.11;

    this.callbacks.onStateChange?.('OPENING');

    this.openingTime = 0;
    this.cardGroup.visible = true;
    this.cardMeshes.forEach((cm, i) => {
      cm.group.position.set(0, -1.7, -i * 0.08);
      cm.group.rotation.set(0, Math.PI, 0);
      cm.group.scale.setScalar(0.7);
    });
  }

  _enterReveal() {
    this.state = 'REVEAL';
    this.packs[this.selectedIdx].group.visible = false;
    this.activeCardIdx = 0;
    this._focusCard(0);
    this.callbacks.onStateChange?.('REVEAL');
  }

  _focusCard(idx) {
    const cm = this.cardMeshes[idx];
    if (!cm) return;
    const tier = cm.rarityInfo.tier;
    cm.triggerRevealFlash();
    soundEngine.playRelicReveal(tier);

    if (tier >= 3) {
      const cols = tier >= 5 ? [0xfffa00, 0xf59e0b, 0x161616] : [cm.rarityInfo.glowColor, 0xfffa00, 0x161616];
      this.particles.emitBurst(new THREE.Vector3(0, 0, 0.25), cols, tier >= 5 ? 120 : 60, tier >= 5 ? 4.8 : 3.4);
      if (tier >= 5) this.shake = 0.22;
    }
    this.callbacks.onActiveCardChange?.(idx, cm.relic, this.cardMeshes.length);
  }

  nextCard() {
    if (this.state !== 'REVEAL') return;
    const cur = this.cardMeshes[this.activeCardIdx];
    if (cur) {
      cur.swiped = true;
      soundEngine.playCardSwipe();
    }
    this.activeCardIdx++;
    if (this.activeCardIdx >= this.cardMeshes.length) {
      this.state = 'SUMMARY';
      setTimeout(() => { if (this.state === 'SUMMARY') this.cardGroup.visible = false; }, 320);
      this.callbacks.onStateChange?.('SUMMARY');
    } else {
      this._focusCard(this.activeCardIdx);
    }
  }

  // 一键快速跳过剩余（仅在多连叠袋 15 张时给玩家贴心选择）
  skipToSummary() {
    if (this.state !== 'REVEAL') return;
    this.state = 'SUMMARY';
    this.cardGroup.visible = false;
    this.callbacks.onStateChange?.('SUMMARY');
  }

  inspectRelic(relic, ownedCount, returnState = 'SELECT') {
    this.returnState = returnState;
    this.state = 'INSPECT';
    this.packGroup.visible = false;
    this.cardGroup.visible = false;
    if (this.inspectCard) this.scene.remove(this.inspectCard.group);

    this.inspectCard = new CardMesh(relic, ownedCount);
    this.inspectCard.group.scale.setScalar(0.65);
    this.inspectCard.targetScale = 1.06;
    this.inspectRot.set(0, 0, 0);
    this.inspectZoom = 1;
    this.scene.add(this.inspectCard.group);
    this.inspectCard.triggerRevealFlash();
    soundEngine.playRelicReveal(this.inspectCard.rarityInfo.tier);
    this.callbacks.onStateChange?.('INSPECT');
  }

  exitInspect() {
    if (this.state !== 'INSPECT') return;
    if (this.inspectCard) {
      this.scene.remove(this.inspectCard.group);
      this.inspectCard = null;
    }
    if (this.returnState === 'SUMMARY') {
      this.state = 'SUMMARY';
      this.callbacks.onStateChange?.('SUMMARY');
    } else {
      this.returnToSelect();
    }
  }

  returnToSelect() {
    if (this.inspectCard) {
      this.scene.remove(this.inspectCard.group);
      this.inspectCard = null;
    }
    this.state = 'SELECT';
    this.packGroup.visible = true;
    this.cardGroup.visible = false;
    this.packs.forEach(p => { p.reset(); p.group.visible = true; });
    this.callbacks.onStateChange?.('SELECT');
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    if (!this.active) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.getElapsedTime();
    this.smoothPointer.lerp(this.pointer, Math.min(1, dt * 8));

    // 根据竖屏/横屏自动调整基准相机距离
    const baseZ = this.isPortrait ? 9.6 : 8.2;

    if (this.shake > 0.001) {
      this.camera.position.x = (Math.random() - 0.5) * this.shake;
      this.camera.position.y = (Math.random() - 0.5) * this.shake;
      this.shake *= Math.pow(0.03, dt);
    } else {
      this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, 0, dt * 8);
      this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, 0.12, dt * 8);
    }

    if (this.state === 'SELECT') {
      this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, baseZ + 0.6, dt * 6);
      this.packs.forEach((pm, i) => {
        let diff = i - this.selectedIdx;
        if (diff > 2) diff -= STRATA.length;
        if (diff < -2) diff += STRATA.length;
        const isCenter = diff === 0;
        const tx = diff * (this.isPortrait ? 2.85 : 3.25);
        const tz = isCenter ? 0.7 : -1.6;
        const ty = isCenter ? Math.sin(t * 2) * 0.06 + 0.25 : 0.05;
        const ts = isCenter ? 1.02 : 0.76;

        pm.group.position.x = THREE.MathUtils.lerp(pm.group.position.x, tx, dt * 8);
        pm.group.position.y = THREE.MathUtils.lerp(pm.group.position.y, ty, dt * 8);
        pm.group.position.z = THREE.MathUtils.lerp(pm.group.position.z, tz, dt * 8);
        pm.group.scale.setScalar(THREE.MathUtils.lerp(pm.group.scale.x, ts, dt * 8));
        pm.group.rotation.y = THREE.MathUtils.lerp(pm.group.rotation.y, isCenter ? this.smoothPointer.x * 0.28 : -diff * 0.32, dt * 7);
        pm.group.rotation.x = THREE.MathUtils.lerp(pm.group.rotation.x, isCenter ? -this.smoothPointer.y * 0.15 : 0.04, dt * 7);
      });
    } else if (this.state === 'TEAR') {
      this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, baseZ - 0.8, dt * 7);
      const pm = this.packs[this.selectedIdx];
      pm.group.position.x = THREE.MathUtils.lerp(pm.group.position.x, 0, dt * 9);
      pm.group.position.y = THREE.MathUtils.lerp(pm.group.position.y, 0.12 + Math.sin(t * 2.2) * 0.04, dt * 9);
      pm.group.position.z = THREE.MathUtils.lerp(pm.group.position.z, 0.4, dt * 9);
      pm.group.scale.setScalar(THREE.MathUtils.lerp(pm.group.scale.x, 1.05, dt * 9));
      const ry = this.dragMode === 'rotateBag' ? this.smoothPointer.x * 1.05 : this.smoothPointer.x * 0.14;
      pm.group.rotation.y = THREE.MathUtils.lerp(pm.group.rotation.y, ry, dt * 8);
      pm.group.rotation.x = THREE.MathUtils.lerp(pm.group.rotation.x, -this.smoothPointer.y * 0.08, dt * 8);

      if (this.autoTearing) {
        this.tearProgress = Math.min(1, this.tearProgress + dt * 2.1);
        const hex = this._getGlowHex();
        pm.setTearProgress(this.tearProgress, hex);
        soundEngine.updateTear(this.tearProgress, 0.9);
        this.particles.emitTearSparks(pm.getTearTipWorldPos(), hex, 6);
        if (this.tearProgress >= 1) this._completeTear();
      }
    } else if (this.state === 'OPENING') {
      this.openingTime += dt;
      this.packs[this.selectedIdx].updateDetach(dt);
      const rT = THREE.MathUtils.clamp((this.openingTime - 0.16) / 0.68, 0, 1);
      const ease = 1 - Math.pow(1 - rT, 3);
      this.cardMeshes.forEach((cm, i) => {
        cm.targetPos.set(Math.min(i, 4) * 0.03, THREE.MathUtils.lerp(-1.8, 0.18, ease), -Math.min(i, 4) * 0.1);
        cm.targetRot.set(0, THREE.MathUtils.lerp(Math.PI, 0, ease), 0);
        cm.targetScale = THREE.MathUtils.lerp(0.72, 1.04, ease);
        cm.update(dt, t, this.smoothPointer.x, this.smoothPointer.y);
      });
      if (this.openingTime >= 0.88) this._enterReveal();
    } else if (this.state === 'REVEAL' || this.state === 'SUMMARY') {
      this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, baseZ - 1.2, dt * 6);
      this.cardMeshes.forEach((cm, i) => {
        if (cm.swiped) {
          cm.targetPos.set(-6.5, 2.8, 2.0);
          cm.targetRot.set(-0.35, -0.8, 0.4);
          cm.targetScale = 0.82;
          cm.update(dt, t, 0, 0);
          return;
        }
        const rank = i - this.activeCardIdx;
        if (rank === 0) {
          const dx = this.swipeOffset.x * 4.2;
          const dy = this.swipeOffset.y * 4.2;
          cm.targetPos.set(dx, 0.2 + dy + Math.sin(t * 2.2) * 0.035, 0.35);
          cm.targetRot.set(-this.smoothPointer.y * 0.3 - dy * 0.14, this.smoothPointer.x * 0.38 + dx * 0.14, -dx * 0.07);
          cm.targetScale = 1.06;
        } else if (rank <= 4) {
          // 露出后排发光侧边！
          cm.targetPos.set(rank * 0.085, 0.18 - rank * 0.04, -rank * 0.14);
          cm.targetRot.set(0, this.smoothPointer.x * 0.12, -rank * 0.015);
          cm.targetScale = 1.02 - rank * 0.02;
        } else {
          cm.targetPos.set(0.34, 0, -0.7);
          cm.targetScale = 0.9;
        }
        cm.update(dt, t, this.smoothPointer.x, this.smoothPointer.y);
      });
    } else if (this.state === 'INSPECT' && this.inspectCard) {
      this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, (baseZ - 1.5) / this.inspectZoom, dt * 6);
      this.inspectCard.targetPos.set(0, 0.15 + Math.sin(t * 1.9) * 0.04, 0);
      if (!this.isDragging) {
        this.inspectCard.targetRot.set(this.inspectRot.x - this.smoothPointer.y * 0.18, this.inspectRot.y + this.smoothPointer.x * 0.24, 0);
      } else {
        this.inspectCard.targetRot.set(this.inspectRot.x, this.inspectRot.y, 0);
      }
      this.inspectCard.update(dt, t, this.smoothPointer.x, this.smoothPointer.y);
    }

    this.particles.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
