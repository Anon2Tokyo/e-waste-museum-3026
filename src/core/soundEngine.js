// 3026 工业考古终端 Web Audio 合成音效引擎（零外部音频依赖）

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.tearSource = null;
    this.tearGain = null;
    this.tearFilter = null;
  }

  _ctx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  setMuted(m) {
    this.muted = m;
    if (m) this.stopTear();
  }

  // 短硬机械按键音（终末地切角键专属）
  playClick() {
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.032);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  // 科技升级机械锁定音
  playUpgrade() {
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 660, 880].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      const t = now + i * 0.045;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.16);
    });
  }

  // 游客爆金币清脆叮当声
  playCoin(isVip = false) {
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = isVip ? 1174.66 : 987.77;
    [base, base * 1.25].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      const t = now + i * 0.04;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(isVip ? 0.08 : 0.042, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.18);
    });
  }

  // 铝箔真空袋撕裂声
  startTear() {
    const ctx = this._ctx();
    if (!ctx) return;
    this.stopTear();

    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() > 0.9 ? (Math.random() * 2 - 1) * 1.45 : (Math.random() * 2 - 1) * 0.42;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3200;
    filter.Q.value = 1.5;

    const gain = ctx.createGain();
    gain.gain.value = 0.001;

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();

    this.tearSource = src;
    this.tearFilter = filter;
    this.tearGain = gain;
  }

  updateTear(progress, speed) {
    if (!this.ctx || !this.tearGain || !this.tearFilter || this.muted) return;
    const now = this.ctx.currentTime;
    const s = Math.min(Math.max(speed, 0), 1.5);
    this.tearGain.gain.setTargetAtTime(s > 0.01 ? 0.09 + s * 0.16 : 0.002, now, 0.02);
    this.tearFilter.frequency.setTargetAtTime(2400 + progress * 3000 + s * 1000, now, 0.02);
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

  // 撕开瞬间：真空泄气「噗嗤」+ 工业高频扫描爆发
  playVacuumBurst(maxTier, isRarePack = false) {
    this.stopTear();
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. 真空泄气白噪喷射
    const nLen = Math.floor(ctx.sampleRate * 0.35);
    const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const ch = nBuf.getChannelData(0);
    for (let i = 0; i < nLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / nLen, 1.4);
    }
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = nBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'highpass';
    lp.frequency.setValueAtTime(1800, now);
    lp.frequency.exponentialRampToValueAtTime(5200, now + 0.3);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    nSrc.connect(lp).connect(nGain).connect(ctx.destination);
    nSrc.start(now);

    // 2. 工业合成器琶音
    const notes = isRarePack || maxTier >= 5
      ? [392, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
      : maxTier >= 3
        ? [392, 523.25, 659.25, 1046.5]
        : [330, 440, 523.25];

    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = maxTier >= 4 ? 'triangle' : 'sine';
      const t = now + 0.06 + i * 0.05;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.6);
    });
  }

  playCardSwipe() {
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.11);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1600, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(hp).connect(g).connect(ctx.destination);
    src.start(now);
  }

  playRelicReveal(tier) {
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (tier <= 1) {
      this.playClick();
      return;
    }
    const chords = {
      2: [523.25, 783.99],
      3: [523.25, 659.25, 987.77, 1318.5],
      4: [440, 554.37, 659.25, 880, 1318.5],
      5: [261.63, 392, 523.25, 659.25, 783.99, 1046.5, 1567.98, 2093]
    };
    (chords[tier] || chords[3]).forEach((f, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = tier >= 4 ? 'triangle' : 'sine';
      const t = now + idx * 0.04;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(tier >= 5 ? 0.13 : 0.09, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + (tier >= 4 ? 0.95 : 0.45));
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 1.0);
    });
  }
}

export const soundEngine = new SoundEngine();
