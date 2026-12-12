// CloverPit tactile mechanical slot + 666 horror alarm + phone ring synthesizer
const COMBO_SCALE = [
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0,
];

class CloverSoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    freqEnd?: number,
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, volume: number, delay = 0, freq = 1200) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;

    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public vibrate(pattern: number | number[]) {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore
      }
    }
  }

  /** 녹슨 철제 레버 철컹! */
  public playLeverPull() {
    this.noise(0.07, 0.18, 0, 900);
    this.tone(130, 0.09, 'square', 0.1, 0, 72);
    this.tone(260, 0.13, 'sawtooth', 0.07, 0.05, 510);
    this.vibrate([20, 20, 12]);
  }

  public playReelTick() {
    this.tone(860, 0.02, 'triangle', 0.032, 0, 440);
  }

  public playReelStop(col: number) {
    const base = 105 + col * 16;
    this.tone(base, 0.11, 'triangle', 0.24, 0, 42);
    this.noise(0.04, 0.14, 0, 1400);
    this.tone(680 + col * 65, 0.035, 'sine', 0.06, 0.01);
    this.vibrate(14);
  }

  /** 패턴 적중! (콤보마다 음계 상승 + 묵직한 베이스 + 코인 짤랑) */
  public playPatternHit(pitchIdx: number, isMega = false) {
    const freq = COMBO_SCALE[Math.min(pitchIdx, COMBO_SCALE.length - 1)];
    this.tone(freq, isMega ? 0.28 : 0.18, 'triangle', isMega ? 0.18 : 0.13);
    this.tone(freq * 1.5, 0.16, 'sine', 0.09, 0.025);
    // Coin clink
    this.tone(2637, 0.07, 'sine', 0.07, 0.04);
    this.tone(3136, 0.08, 'sine', 0.07, 0.08);
    if (isMega) {
      this.tone(88, 0.28, 'sawtooth', 0.15, 0, 44);
      this.vibrate([25, 18, 42]);
    } else {
      this.vibrate(12);
    }
  }

  /** 소름 돋는 666 저주 경보!! */
  public play666Alarm() {
    this.tone(110, 0.95, 'sawtooth', 0.18, 0, 52);
    this.tone(116.5, 0.95, 'sawtooth', 0.16, 0, 55); // 불협화음 트리톤
    this.noise(0.45, 0.18, 0.05, 650);
    this.tone(620, 0.18, 'square', 0.1, 0.05, 580);
    this.tone(620, 0.18, 'square', 0.1, 0.28, 580);
    this.tone(620, 0.26, 'square', 0.11, 0.52, 420);
    this.vibrate([90, 40, 90, 40, 150]);
  }

  /** 성경책 666 정화! */
  public playBibleSave() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.4, 'sine', 0.14, i * 0.06);
    });
    this.vibrate([30, 20, 50]);
  }

  /** 빨간 버튼 액티브 발동! */
  public playRedButton() {
    this.noise(0.05, 0.16, 0, 1800);
    this.tone(220, 0.18, 'sawtooth', 0.14, 0, 880);
    this.tone(880, 0.25, 'triangle', 0.13, 0.12);
    this.vibrate([30, 15, 45]);
  }

  /** ATM 입금 찰칵 + 지폐 카운트 */
  public playAtmDeposit() {
    this.noise(0.04, 0.12, 0, 2200);
    [659.25, 880, 1174.66].forEach((f, i) => {
      this.tone(f, 0.14, 'triangle', 0.12, i * 0.055);
    });
    this.vibrate(20);
  }

  /** 빨간 전화기 벨소리 (따르르릉!) */
  public playPhoneRing() {
    for (let i = 0; i < 6; i++) {
      this.tone(i % 2 === 0 ? 1100 : 1380, 0.065, 'square', 0.08, i * 0.075);
    }
    this.vibrate([40, 30, 40, 30, 60]);
  }

  public playShopBuy() {
    this.tone(587.33, 0.1, 'triangle', 0.13, 0, 880);
    this.tone(1174.66, 0.16, 'sine', 0.12, 0.07);
    this.vibrate(18);
  }

  public playTrapdoorDrop() {
    this.noise(0.35, 0.2, 0, 420);
    this.tone(220, 0.8, 'sawtooth', 0.16, 0.05, 45);
    this.vibrate([120, 60, 200]);
  }
}

export const soundEngine = new CloverSoundEngine();
