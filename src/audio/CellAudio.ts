// Bunker mechanical slot + horror audio engine powered by studio-recorded MP3 SFX
import atmDepositUrl from '../assets/sfx/atm_deposit.mp3';
import bibleSaveUrl from '../assets/sfx/bible_save.mp3';
import bunkerAmbienceUrl from '../assets/sfx/bunker_ambience.mp3';
import coin1Url from '../assets/sfx/coin_1.mp3';
import coin2Url from '../assets/sfx/coin_2.mp3';
import coin3Url from '../assets/sfx/coin_3.mp3';
import curse666Url from '../assets/sfx/curse_666.mp3';
import defaultSirenUrl from '../assets/sfx/default_siren.mp3';
import heartbeatUrl from '../assets/sfx/heartbeat.mp3';
import hitLineUrl from '../assets/sfx/hit_line.mp3';
import hitMegaUrl from '../assets/sfx/hit_mega.mp3';
import leverPullUrl from '../assets/sfx/lever_pull.mp3';
import openGrateUrl from '../assets/sfx/open_grate.mp3';
import phoneRingUrl from '../assets/sfx/phone_ring.mp3';
import redButtonUrl from '../assets/sfx/red_button.mp3';
import reelStopUrl from '../assets/sfx/reel_stop.mp3';
import reelTickUrl from '../assets/sfx/reel_tick.mp3';
import shopBuyUrl from '../assets/sfx/shop_buy.mp3';
import trapdoorDropUrl from '../assets/sfx/trapdoor_drop.mp3';
import unlockGrateUrl from '../assets/sfx/unlock_grate.mp3';

const SFX_URLS = {
  bunker_ambience: bunkerAmbienceUrl,
  lever_pull: leverPullUrl,
  reel_tick: reelTickUrl,
  reel_stop: reelStopUrl,
  hit_line: hitLineUrl,
  hit_mega: hitMegaUrl,
  coin_1: coin1Url,
  coin_2: coin2Url,
  coin_3: coin3Url,
  red_button: redButtonUrl,
  atm_deposit: atmDepositUrl,
  shop_buy: shopBuyUrl,
  phone_ring: phoneRingUrl,
  curse_666: curse666Url,
  bible_save: bibleSaveUrl,
  default_siren: defaultSirenUrl,
  unlock_grate: unlockGrateUrl,
  open_grate: openGrateUrl,
  trapdoor_drop: trapdoorDropUrl,
  heartbeat: heartbeatUrl,
} as const;

type SfxKey = keyof typeof SFX_URLS;

const AUDIO_STORAGE_KEY = 'debt_pit_audio_v1';
const COIN_KEYS: readonly SfxKey[] = ['coin_1', 'coin_2', 'coin_3'];
const COMBO_SEMITONES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const AMBIENCE_GAIN_SCALE = 0.28;

export interface AudioSettings {
  enabled: boolean;
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  ambienceVolume: number; // 0..1
}

interface PlayOpts {
  volume?: number;
  rate?: number;
  delay?: number;
  duration?: number;
  fadeOut?: number;
  skipIfUnloaded?: boolean;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

function loadAudioSettings(): AudioSettings {
  const defaults: AudioSettings = {
    enabled: true,
    masterVolume: 0.85,
    sfxVolume: 0.9,
    ambienceVolume: 0.45,
  };
  try {
    if (typeof window === 'undefined' || !window.localStorage) return defaults;
    const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : defaults.enabled,
      masterVolume:
        typeof parsed.masterVolume === 'number' ? clamp01(parsed.masterVolume) : defaults.masterVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number' ? clamp01(parsed.sfxVolume) : defaults.sfxVolume,
      ambienceVolume:
        typeof parsed.ambienceVolume === 'number'
          ? clamp01(parsed.ambienceVolume)
          : defaults.ambienceVolume,
    };
  } catch {
    return defaults;
  }
}

function saveAudioSettings(settings: AudioSettings) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export class CellAudio {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private masterVolume = 0.85;
  private sfxVolume = 0.9;
  private ambienceVolume = 0.45;

  private master: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceSrc: AudioBufferSourceNode | null = null;
  private buffers = new Map<SfxKey, AudioBuffer>();
  private loading = new Map<SfxKey, Promise<AudioBuffer | null>>();

  constructor() {
    const saved = loadAudioSettings();
    this.enabled = saved.enabled;
    this.masterVolume = saved.masterVolume;
    this.sfxVolume = saved.sfxVolume;
    this.ambienceVolume = saved.ambienceVolume;
  }

  getSettings(): AudioSettings {
    return {
      enabled: this.enabled,
      masterVolume: this.masterVolume,
      sfxVolume: this.sfxVolume,
      ambienceVolume: this.ambienceVolume,
    };
  }

  private persistSettings() {
    saveAudioSettings(this.getSettings());
  }

  private effectiveMaster() {
    return this.enabled ? this.masterVolume : 0;
  }

  private effectiveAmbience() {
    return this.ambienceVolume * AMBIENCE_GAIN_SCALE;
  }

  unlock() {
    this.ensureCtx();
  }

  toggle(enabled: boolean) {
    this.enabled = enabled;
    this.persistSettings();
    if (enabled) this.ensureCtx();
    if (this.ctx && this.master) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(this.effectiveMaster(), this.ctx.currentTime, 0.018);
    }
  }

  setMasterVolume(volume: number) {
    this.masterVolume = clamp01(volume);
    if (this.masterVolume > 0 && !this.enabled) {
      this.enabled = true;
    }
    this.persistSettings();
    this.ensureCtx();
    if (this.ctx && this.master) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(this.effectiveMaster(), this.ctx.currentTime, 0.018);
    }
  }

  setSfxVolume(volume: number) {
    this.sfxVolume = clamp01(volume);
    this.persistSettings();
    this.ensureCtx();
    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.018);
    }
  }

  setAmbienceVolume(volume: number) {
    this.ambienceVolume = clamp01(volume);
    this.persistSettings();
    this.ensureCtx();
    if (this.ctx && this.ambienceGain) {
      this.ambienceGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.ambienceGain.gain.setTargetAtTime(this.effectiveAmbience(), this.ctx.currentTime, 0.025);
    }
  }

  previewSfx() {
    this.playSample('coin_1', { volume: 0.65, duration: 0.55, fadeOut: 0.15 });
  }

  dispose() {
    if (this.ambienceSrc) {
      try {
        this.ambienceSrc.stop();
      } catch {
        // ignore
      }
      this.ambienceSrc = null;
    }
    if (this.ctx) void this.ctx.close().catch(() => {});
    this.ctx = null;
    this.master = null;
    this.sfxGain = null;
    this.ambienceGain = null;
    this.buffers.clear();
    this.loading.clear();
  }

  private ensureCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.effectiveMaster();
      master.connect(ctx.destination);
      this.master = master;

      const sfxGain = ctx.createGain();
      sfxGain.gain.value = this.sfxVolume;
      sfxGain.connect(master);
      this.sfxGain = sfxGain;

      const ambGain = ctx.createGain();
      ambGain.gain.value = this.effectiveAmbience();
      ambGain.connect(master);
      this.ambienceGain = ambGain;

      this.preloadAll(ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private preloadAll(ctx: AudioContext) {
    (Object.keys(SFX_URLS) as SfxKey[]).forEach((key) => {
      void this.loadBuffer(ctx, key).then((buf) => {
        if (key === 'bunker_ambience' && buf) {
          this.startAmbience(ctx, buf);
        }
      });
    });
  }

  private loadBuffer(ctx: AudioContext, key: SfxKey): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(key);
    if (cached) return Promise.resolve(cached);
    const pending = this.loading.get(key);
    if (pending) return pending;

    const promise = (async () => {
      try {
        if (typeof fetch !== 'function') return null;
        const res = await fetch(SFX_URLS[key]);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        if (this.ctx !== ctx) return null;
        const decoded = await ctx.decodeAudioData(arr);
        if (this.ctx !== ctx) return null;
        this.buffers.set(key, decoded);
        return decoded;
      } catch {
        return null;
      }
    })();

    this.loading.set(key, promise);
    return promise;
  }

  private startAmbience(ctx: AudioContext, buf: AudioBuffer) {
    if (this.ctx !== ctx || !this.ambienceGain || this.ambienceSrc) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    // Skip silent head/tail so the steady underground hum loops seamlessly without any seam
    if (buf.duration > 8) {
      src.loopStart = 2.5;
      src.loopEnd = buf.duration - 2.5;
    }
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    src.connect(lp).connect(this.ambienceGain);
    src.start(ctx.currentTime, buf.duration > 8 ? 2.5 : 0);
    this.ambienceSrc = src;
  }

  private playBuffer(ctx: AudioContext, buf: AudioBuffer, opts: PlayOpts) {
    if (this.ctx !== ctx || !this.sfxGain || !this.enabled || this.sfxVolume <= 0) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const rate = opts.rate ?? 1;
    if (rate !== 1) {
      src.playbackRate.value = rate;
    }

    const vol = opts.volume ?? 0.8;
    const gain = ctx.createGain();
    const when = ctx.currentTime + (opts.delay ?? 0);
    gain.gain.setValueAtTime(vol, when);

    const playLen =
      opts.duration !== undefined ? Math.min(opts.duration, buf.duration / rate) : buf.duration / rate;
    if (opts.fadeOut && opts.fadeOut > 0 && playLen > opts.fadeOut) {
      gain.gain.setValueAtTime(vol, when + playLen - opts.fadeOut);
      gain.gain.linearRampToValueAtTime(0.0001, when + playLen);
    }

    src.connect(gain);
    gain.connect(this.sfxGain);

    if (opts.duration !== undefined) {
      src.start(when, 0, opts.duration * rate);
    } else {
      src.start(when);
    }
  }

  private playSample(key: SfxKey, opts: PlayOpts = {}) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const buf = this.buffers.get(key);
    if (buf) {
      this.playBuffer(ctx, buf, opts);
      return;
    }
    if (opts.skipIfUnloaded) return;
    void this.loadBuffer(ctx, key).then((decoded) => {
      if (decoded) this.playBuffer(ctx, decoded, opts);
    });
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

  public heartbeat() {
    this.playSample('heartbeat', { volume: 0.85, duration: 0.9, fadeOut: 0.15 });
  }

  public coin() {
    const key = COIN_KEYS[Math.floor(Math.random() * COIN_KEYS.length)];
    this.playSample(key, {
      volume: 0.36,
      rate: 0.94 + Math.random() * 0.14,
      duration: 0.55,
      fadeOut: 0.15,
      skipIfUnloaded: true,
    });
  }

  /** 녹슨 철제 레버 철컹! */
  public playLeverPull() {
    this.playSample('lever_pull', { volume: 0.88, duration: 0.65, fadeOut: 0.12 });
    this.vibrate([20, 20, 12]);
  }

  public playReelTick() {
    this.playSample('reel_tick', {
      volume: 0.22,
      rate: 1.15 + Math.random() * 0.18,
      duration: 0.14,
      fadeOut: 0.04,
      skipIfUnloaded: true,
    });
  }

  public playReelStop(col: number) {
    this.playSample('reel_stop', {
      volume: 0.78,
      rate: 0.92 + Math.min(Math.max(col, 0), 4) * 0.045,
      duration: 0.45,
      fadeOut: 0.1,
    });
    this.vibrate(14);
  }

  /** 패턴 적중! (콤보마다 음계 상승 + 카지노 슬롯 당첨음 + 코인 짤랑) */
  public playPatternHit(pitchIdx: number, isMega = false) {
    const semi = COMBO_SEMITONES[Math.min(Math.max(pitchIdx, 0), COMBO_SEMITONES.length - 1)];
    const rawRate = Math.pow(2, semi / 12);
    const rate = isMega ? Math.min(rawRate, 1.35) : Math.min(rawRate, 1.68);
    this.playSample(isMega ? 'hit_mega' : 'hit_line', {
      volume: isMega ? 0.85 : 0.72,
      rate,
      duration: isMega ? 2.1 : 0.95,
      fadeOut: isMega ? 0.35 : 0.22,
    });
    const coinKey = COIN_KEYS[Math.floor(Math.random() * COIN_KEYS.length)];
    this.playSample(coinKey, {
      volume: 0.3,
      rate: 0.96 + Math.random() * 0.12,
      delay: 0.06,
      duration: 0.5,
      fadeOut: 0.15,
      skipIfUnloaded: true,
    });
    if (isMega) {
      this.vibrate([25, 18, 42]);
    } else {
      this.vibrate(12);
    }
  }

  /** 소름 돋는 666 저주 경보!! */
  public play666Alarm() {
    const ctx = this.ensureCtx();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.effectiveMaster(), now);

    if (this.ambienceGain) {
      this.ambienceGain.gain.cancelScheduledValues(now);
      this.ambienceGain.gain.setValueAtTime(0, now);
      this.ambienceGain.gain.setValueAtTime(0, now + 2.4);
      this.ambienceGain.gain.linearRampToValueAtTime(this.effectiveAmbience(), now + 3.4);
    }

    this.playSample('curse_666', { volume: 0.92, duration: 3.2, fadeOut: 0.5 });
    this.vibrate([90, 40, 90, 40, 150]);
  }

  /** 성경책 666 정화! */
  public playBibleSave() {
    this.playSample('bible_save', { volume: 0.84, duration: 2.5, fadeOut: 0.5 });
    this.vibrate([30, 20, 50]);
  }

  /** 빨간 버튼 액티브 발동! */
  public playRedButton() {
    this.playSample('red_button', { volume: 0.86, duration: 0.85, fadeOut: 0.15 });
    this.vibrate([30, 15, 45]);
  }

  /** ATM 입금 찰칵 + 지폐 카운트 */
  public playAtmDeposit() {
    this.playSample('atm_deposit', { volume: 0.8, duration: 1.2, fadeOut: 0.25 });
    this.vibrate(20);
  }

  /** 빨간 전화기 벨소리 (따르르릉!) */
  public playPhoneRing() {
    this.playSample('phone_ring', { volume: 0.72, duration: 1.9, fadeOut: 0.3 });
    this.vibrate([40, 30, 40, 30, 60]);
  }

  public playShopBuy() {
    this.playSample('shop_buy', { volume: 0.78, duration: 1.1, fadeOut: 0.2 });
    this.vibrate(18);
  }

  public playDefaultSiren() {
    this.playSample('default_siren', { volume: 0.82, duration: 2.6, fadeOut: 0.35 });
    this.vibrate([80, 60, 80]);
  }

  public unlockGrate() {
    this.playSample('unlock_grate', { volume: 0.86, duration: 0.75, fadeOut: 0.12, delay: 0 });
    this.playSample('unlock_grate', {
      volume: 0.86,
      rate: 0.92,
      duration: 0.75,
      fadeOut: 0.12,
      delay: 0.48,
    });
    this.heartbeat();
  }

  public openGrate() {
    this.playSample('open_grate', { volume: 0.88, duration: 1.8, fadeOut: 0.3 });
  }

  public hush() {
    if (this.ctx && this.master && this.enabled) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(0, now);
    }
  }

  public playTrapdoorDrop() {
    if (this.ctx && this.master && this.enabled) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.effectiveMaster(), now);
      if (this.ambienceGain) {
        this.ambienceGain.gain.cancelScheduledValues(now);
        this.ambienceGain.gain.setValueAtTime(0, now);
      }
    }
    this.playSample('trapdoor_drop', { volume: 0.94, duration: 2.6, fadeOut: 0.4 });
    this.vibrate([120, 60, 200]);
  }
}
