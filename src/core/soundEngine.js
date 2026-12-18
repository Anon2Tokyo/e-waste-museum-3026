// 电子垃圾博物馆 3026 — 独立游戏级 Web Audio BGM + 16-bit 采样 SFX 混音引擎
// - 3 首无缝立体声 16-bit 原声 BGM（主展厅 / 梦境树 / 拆盲袋），支持场景切换平滑 Crossfade
// - 14 个预渲染 16-bit 复古游戏 WAV 音效，支持多复音并发、防爆音节流与自然微音高起伏
// - 实时动态手撕铝箔袋物理摩擦音

const BASE = import.meta.env.BASE_URL;

const BGM_URLS = {
  museum: `${BASE}assets/audio/bgm_museum.wav`,
  tree: `${BASE}assets/audio/bgm_dreamtree.wav`,
  unpack: `${BASE}assets/audio/bgm_unpack.wav`
};

const SFX_URLS = {
  click: `${BASE}assets/audio/sfx_click.wav`,
  coin: `${BASE}assets/audio/sfx_coin.wav`,
  coin_vip: `${BASE}assets/audio/sfx_coin_vip.wav`,
  upgrade: `${BASE}assets/audio/sfx_upgrade.wav`,
  prestige: `${BASE}assets/audio/sfx_prestige.wav`,
  bell: `${BASE}assets/audio/sfx_bell.wav`,
  swipe: `${BASE}assets/audio/sfx_swipe.wav`,
  burst_normal: `${BASE}assets/audio/sfx_burst_normal.wav`,
  burst_rare: `${BASE}assets/audio/sfx_burst_rare.wav`,
  burst_crown: `${BASE}assets/audio/sfx_burst_crown.wav`,
  reveal_r: `${BASE}assets/audio/sfx_reveal_r.wav`,
  reveal_sr: `${BASE}assets/audio/sfx_reveal_sr.wav`,
  reveal_ssr: `${BASE}assets/audio/sfx_reveal_ssr.wav`,
  reveal_crown: `${BASE}assets/audio/sfx_reveal_crown.wav`
};

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;

    this.muted = false;
    this.unlocked = false;
    this.currentScene = 'museum';
    this.activeBgmKey = null;
    this.activeBgmNode = null;
    this.activeBgmFade = null;

    this.buffers = new Map();
    this.loadingPromises = new Map();
    this.lastPlayTs = new Map();

    this.tearSource = null;
    this.tearGain = null;
    this.tearFilter = null;

    this._installUnlockHook();
  }

  _installUnlockHook() {
    const unlock = () => {
      this.unlockAndStart();
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('touchstart', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('touchstart', unlock, true);
    window.addEventListener('keydown', unlock, true);
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.92;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.36;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlockAndStart() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this.unlocked = true;
    // 预加载全部 SFX 与当前 BGM
    this._preloadAllSfx();
    this._playBgm(this.currentScene);
  }

  async _loadBuffer(key, url) {
    if (this.buffers.has(key)) return this.buffers.get(key);
    if (this.loadingPromises.has(key)) return this.loadingPromises.get(key);

    const ctx = this._ensureCtx();
    if (!ctx) return null;

    const p = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.buffers.set(key, decoded);
        return decoded;
      })
      .catch(() => null);

    this.loadingPromises.set(key, p);
    return p;
  }

  _preloadAllSfx() {
    for (const [k, url] of Object.entries(SFX_URLS)) {
      this._loadBuffer(`sfx_${k}`, url);
    }
    for (const [k, url] of Object.entries(BGM_URLS)) {
      this._loadBuffer(`bgm_${k}`, url);
    }
  }

  setScene(scene) {
    const target = BGM_URLS[scene] ? scene : 'museum';
    this.currentScene = target;
    if (this.unlocked && !this.muted) {
      this._playBgm(target);
    }
  }

  async _playBgm(scene) {
    if (this.muted) return;
    if (this.activeBgmKey === scene && this.activeBgmNode) return;

    const ctx = this._ensureCtx();
    if (!ctx) return;

    const buf = await this._loadBuffer(`bgm_${scene}`, BGM_URLS[scene]);
    // 异步加载完后检查玩家是否已切去别的场景或静音
    if (!buf || this.muted || this.currentScene !== scene) return;
    if (this.activeBgmKey === scene && this.activeBgmNode) return;

    const now = ctx.currentTime;

    // 淡出旧曲目
    if (this.activeBgmNode && this.activeBgmFade) {
      const oldNode = this.activeBgmNode;
      const oldFade = this.activeBgmFade;
      try {
        oldFade.gain.cancelScheduledValues(now);
        oldFade.gain.setValueAtTime(oldFade.gain.value, now);
        oldFade.gain.linearRampToValueAtTime(0.0001, now + 0.45);
        oldNode.stop(now + 0.48);
      } catch (_) {}
    }

    // 淡入新曲目（无缝循环）
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const fade = ctx.createGain();
    fade.gain.setValueAtTime(0.0001, now);
    fade.gain.linearRampToValueAtTime(1.0, now + 0.55);

    src.connect(fade).connect(this.bgmGain);
    src.start(now);

    this.activeBgmKey = scene;
    this.activeBgmNode = src;
    this.activeBgmFade = fade;
  }

  setMuted(m) {
    this.muted = m;
    if (m) {
      this.stopTear();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.04);
      }
    } else {
      const ctx = this._ensureCtx();
      this.unlocked = true;
      if (this.masterGain && ctx) {
        this.masterGain.gain.setTargetAtTime(0.92, ctx.currentTime, 0.04);
      }
      this._preloadAllSfx();
      this._playBgm(this.currentScene);
    }
  }

  _playSfxSample(key, { volume = 1.0, minGapMs = 0, pitchJitter = 0 } = {}) {
    if (this.muted) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this.unlocked = true;

    const nowMs = performance.now();
    if (minGapMs > 0) {
      const last = this.lastPlayTs.get(key) || 0;
      if (nowMs - last < minGapMs) return;
      this.lastPlayTs.set(key, nowMs);
    }

    const bufKey = `sfx_${key}`;
    const playBuf = (buf) => {
      if (!buf || this.muted) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      if (pitchJitter > 0) {
        src.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitchJitter;
      }
      const g = ctx.createGain();
      g.gain.value = volume;
      src.connect(g).connect(this.sfxGain);
      src.start(ctx.currentTime);
    };

    const cached = this.buffers.get(bufKey);
    if (cached) {
      playBuf(cached);
    } else {
      this._loadBuffer(bufKey, SFX_URLS[key]).then(playBuf);
    }
  }

  playClick() {
    this._playSfxSample('click', { volume: 0.72, minGapMs: 28, pitchJitter: 0.04 });
  }

  playUpgrade() {
    this._playSfxSample('upgrade', { volume: 0.88, minGapMs: 60 });
  }

  playPrestige() {
    this._playSfxSample('prestige', { volume: 0.95, minGapMs: 300 });
  }

  playBell() {
    this._playSfxSample('bell', { volume: 0.78, minGapMs: 90, pitchJitter: 0.05 });
  }

  playCoin(isVip = false) {
    if (isVip) {
      this._playSfxSample('coin_vip', { volume: 0.62, minGapMs: 95, pitchJitter: 0.04 });
    } else {
      this._playSfxSample('coin', { volume: 0.42, minGapMs: 85, pitchJitter: 0.07 });
    }
  }

  // 铝箔真空袋实时交互手撕摩擦声
  startTear() {
    if (this.muted) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this.stopTear();

    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() > 0.88 ? (Math.random() * 2 - 1) * 1.65 : (Math.random() * 2 - 1) * 0.48;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3400;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.value = 0.001;

    src.connect(filter).connect(gain).connect(this.sfxGain);
    src.start();

    this.tearSource = src;
    this.tearFilter = filter;
    this.tearGain = gain;
  }

  updateTear(progress, speed) {
    if (!this.ctx || !this.tearGain || !this.tearFilter || this.muted) return;
    const now = this.ctx.currentTime;
    const s = Math.min(Math.max(speed, 0), 1.6);
    this.tearGain.gain.setTargetAtTime(s > 0.01 ? 0.22 + s * 0.32 : 0.004, now, 0.02);
    this.tearFilter.frequency.setTargetAtTime(2600 + progress * 3400 + s * 1100, now, 0.02);
  }

  stopTear() {
    if (this.tearSource) {
      try { this.tearSource.stop(); } catch (_) {}
      this.tearSource.disconnect();
      this.tearSource = null;
    }
    this.tearFilter = null;
    this.tearGain = null;
  }

  playVacuumBurst(maxTier, isRarePack = false) {
    this.stopTear();
    if (isRarePack || maxTier >= 5) {
      this._playSfxSample('burst_crown', { volume: 1.0 });
    } else if (maxTier >= 3) {
      this._playSfxSample('burst_rare', { volume: 0.92 });
    } else {
      this._playSfxSample('burst_normal', { volume: 0.85 });
    }
  }

  playCardSwipe() {
    this._playSfxSample('swipe', { volume: 0.78, minGapMs: 40, pitchJitter: 0.05 });
  }

  playRelicReveal(tier) {
    if (tier <= 1) {
      this.playClick();
    } else if (tier === 2) {
      this._playSfxSample('reveal_r', { volume: 0.78 });
    } else if (tier === 3) {
      this._playSfxSample('reveal_sr', { volume: 0.88 });
    } else if (tier === 4) {
      this._playSfxSample('reveal_ssr', { volume: 0.95 });
    } else {
      this._playSfxSample('reveal_crown', { volume: 1.0 });
    }
  }
}

export const soundEngine = new SoundEngine();
