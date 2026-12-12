import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Run, type Station } from './engine/Run';
import { getEffectiveStats } from './engine/cloverEngine';
import { CellView, type SelectedCharm } from './scene/CellView';
import { CellAudio } from './audio/CellAudio';
import { CLOVER_CHARM_MAP, CLOVER_SYMBOL_MAP, SYMBOL_MARK_META, formatCoins } from './data/cloverData';
import { AD_PLACEMENTS, tryNativeTossAd, type AdPlacement } from './engine/tossAds';
import {
  initOneStoreSDK,
  isOneStoreRewardedAvailable,
  showOneStoreRewardedAd,
} from './engine/oneStoreSdk';
import { Icon, type IconName } from './ui/Icon';
import { Sheet, Manual } from './ui/Sheets';
import { CloverShareModal } from './ui/RecordCard';

const stations: { id: Exclude<Station, 'floor'>; title: string; icon: IconName }[] = [
  { id: 'slot', title: '슬롯', icon: 'slot' },
  { id: 'atm', title: 'ATM', icon: 'atm' },
  { id: 'shop', title: '부적', icon: 'shop' },
  { id: 'phone', title: '전화기', icon: 'phone' },
];

const pad = (n: number) => String(n).padStart(2, '0');

export function App() {
  const [g, setGame] = useState(() => new Run());
  const [audio] = useState(() => new CellAudio());
  useSyncExternalStore(g.subscribe, g.snapshot);

  const [entered, setEntered] = useState(false);
  const [panel, setPanel] = useState<'manual' | 'record' | null>(null);
  const [audioOpen, setAudioOpen] = useState(false);
  const [audioCfg, setAudioCfg] = useState(() => audio.getSettings());
  const [adSession, setAdSession] = useState<{ placement: AdPlacement; left: number } | null>(null);
  const [selectedCharm, setSelectedCharm] = useState<SelectedCharm | null>(null);
  const [peekingCharmId, setPeekingCharmId] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const host = useRef<HTMLDivElement>(null);
  const audioWrapRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef(g);
  gameRef.current = g;
  const panelRef = useRef(panel);
  panelRef.current = panel;
  const audioOpenRef = useRef(audioOpen);
  audioOpenRef.current = audioOpen;
  const busy = useRef(false);
  busy.current = !entered || !!panel || !!adSession || g.phase === 'contract';

  useEffect(() => {
    void initOneStoreSDK({
      onPause: () => {
        audio.toggle(false);
      },
      onResume: (ringerSilent) => {
        if (ringerSilent === true) {
          audio.toggle(false);
        } else if (ringerSilent === false) {
          audio.toggle(audio.getSettings().enabled);
        } else {
          audio.toggle(audio.getSettings().enabled);
        }
        setAudioCfg(audio.getSettings());
      },
      onExit: () => {
        // Synchronous save within 0.5s
        gameRef.current.persistDrawersForNextRun();
      },
      onBackPressed: () => {
        // Must be synchronous (200ms limit)
        if (panelRef.current) {
          setPanel(null);
          return true;
        }
        if (audioOpenRef.current) {
          setAudioOpen(false);
          return true;
        }
        return false;
      },
      onReady: (info) => {
        if (info.safeArea && typeof document !== 'undefined') {
          const root = document.documentElement.style;
          root.setProperty('--os-safe-top', `${info.safeArea.top}px`);
          root.setProperty('--os-safe-bottom', `${info.safeArea.bottom}px`);
          root.setProperty('--os-safe-left', `${info.safeArea.left}px`);
          root.setProperty('--os-safe-right', `${info.safeArea.right}px`);
        }
        if (info.ringerSilent === true) {
          audio.toggle(false);
          setAudioCfg(audio.getSettings());
        }
      },
    });
  }, [audio]);

  useEffect(() => {
    if (!host.current) return;
    let cell: CellView | undefined;
    try {
      cell = new CellView(
        host.current,
        g,
        audio,
        () => busy.current,
        (sel) => setSelectedCharm(sel),
        (id) => setPeekingCharmId(id),
      );
      setError(false);
    } catch (e) {
      console.error(e);
      setError(true);
    }
    return () => cell?.dispose();
  }, [g, audio, attempt]);

  useEffect(() => () => audio.dispose(), [audio]);

  useEffect(() => {
    if (!audioOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (audioWrapRef.current && !audioWrapRef.current.contains(e.target as Node)) {
        setAudioOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAudioOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [audioOpen]);

  useEffect(() => {
    try {
      const key = 'pit777_best_deadline';
      localStorage.setItem(key, String(Math.max(g.deadline, Number(localStorage.getItem(key)) || 1)));
    } catch {
      // ignore
    }
  }, [g.deadline]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.repeat ||
        busy.current ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target instanceof HTMLButtonElement ||
        e.target instanceof HTMLInputElement
      ) {
        return;
      }
      if (e.code === 'Space' && g.hit) {
        e.preventDefault();
        g.skipHit();
        return;
      }
      if (e.code === 'Space' && g.phase === 'ready' && g.station === 'slot') {
        e.preventDefault();
        audio.unlock();
        g.spin();
      }
      const target = stations[Number(e.key) - 1];
      if (target && g.free) g.go(target.id);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [g, audio]);

  useEffect(() => {
    if (!adSession) return;
    if (adSession.left <= 0) {
      const p = adSession.placement;
      setAdSession(null);
      if (p === 'revive_round') g.reviveWithAd();
      else if (p === 'free_reroll') g.grantAdReroll();
      else if (p === 'luck_boost') g.grantAdLuck();
      audio.playShopBuy();
      return;
    }
    const timer = window.setTimeout(() => {
      setAdSession((cur) => (cur ? { ...cur, left: cur.left - 1 } : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [adSession, g, audio]);

  const watchAd = async (placement: AdPlacement) => {
    audio.unlock();
    // 1. ONE store H5 Game SDK rewarded ad (if running in ONE store app with placementId set)
    if (isOneStoreRewardedAvailable()) {
      const adRes = await showOneStoreRewardedAd(placement);
      if (adRes.ok && adRes.status === 'rewarded') {
        if (placement === 'revive_round') g.reviveWithAd();
        else if (placement === 'free_reroll') g.grantAdReroll();
        else if (placement === 'luck_boost') g.grantAdLuck();
        audio.playShopBuy();
      }
      // Do NOT grant reward on dismissed / failed / no_fill / ad_opt_out
      return;
    }
    // 2. Toss MiniApp native rewarded ad bridge (if present)
    const res = await tryNativeTossAd(placement);
    if (res === 'native_rewarded') {
      if (placement === 'revive_round') g.reviveWithAd();
      else if (placement === 'free_reroll') g.grantAdReroll();
      else if (placement === 'luck_boost') g.grantAdLuck();
      audio.playShopBuy();
      return;
    }
    // 3. Regular browser preview fallback during development
    if (res === 'use_preview') {
      setAdSession({ placement, left: AD_PLACEMENTS[placement].durationSec });
    }
  };

  const enterCell = () => {
    audio.unlock();
    audio.playLeverPull();
    setEntered(true);
  };

  const restart = () => {
    g.persistDrawersForNextRun();
    setPanel(null);
    setSelectedCharm(null);
    setPeekingCharmId(null);
    setGame(new Run());
  };

  const action = (fn: () => void) => {
    audio.unlock();
    fn();
  };

  const syncAudio = () => setAudioCfg(audio.getSettings());

  const toggleMute = () => {
    audio.toggle(!audioCfg.enabled);
    syncAudio();
  };

  const soundActive = audioCfg.enabled && audioCfg.masterVolume > 0;

  const quote = g.depositQuote;
  const hit = g.hit;
  const pct = Math.min(100, Math.floor((g.paid / g.quota) * 100));
  const stats = getEffectiveStats(
    g.mods,
    g.charms,
    g.tickets,
    g.boostLuck,
    g.boostMult,
    g.wallet,
    g.isGambleRound,
  );
  const actives = g.charms.filter((id) => CLOVER_CHARM_MAP[id]?.chargeNeeded);
  const canAffordAnyCharm =
    g.charms.length < g.maxSlots && g.stock.some((id) => g.tickets >= g.charmCost(id));

  const activeSel: SelectedCharm | null =
    selectedCharm &&
    ((selectedCharm.source === 'stock' && g.stock.includes(selectedCharm.id)) ||
      (selectedCharm.source === 'owned' && g.charms.includes(selectedCharm.id)))
      ? selectedCharm
      : g.stock[0]
        ? { id: g.stock[0], source: 'stock' }
        : null;
  const activeCharm = activeSel ? CLOVER_CHARM_MAP[activeSel.id] : null;
  const peekCharm = peekingCharmId ? CLOVER_CHARM_MAP[peekingCharmId] : null;
  const is666Now = g.phase === 'chain' && Boolean(g.outcome?.is666);
  const isOverdriveNow = g.overdriveFlash > 0;

  // Concise first-round onboarding guide (DL 1 Round 1 only, auto-hides afterward)
  const guideHint =
    entered && g.deadline === 1 && g.completed === 0 && !g.notice
      ? g.phase === 'choose' && g.station === 'slot'
        ? '7스핀(안정) 또는 3스핀(티켓 2장)으로 라운드를 시작하세요'
        : g.phase === 'ready' && g.station === 'slot'
          ? '스핀 버튼을 누르거나 우측 3D 레버를 아래로 당기세요'
          : g.phase === 'choose' && g.wallet > 0 && g.station === 'atm'
            ? '입금 버튼으로 지갑 코인을 채무에 상환하세요'
            : ''
      : '';

  // Subtle long-term meta goal whisper
  const goalLabel = g.skeletonKeyReady
    ? '마스터키 완성 · 탈출 가능!'
    : g.drawerKeyReady
      ? `DL ${g.deadline} 서랍 열쇠 해금 가능`
      : g.corpseCount > 0
        ? `열쇠 조각 ${g.corpseCount}/5 · 서랍 ${g.unlockedDrawers}/4`
        : g.nextDrawerUnlockDeadline
          ? `다음 해금 DL ${g.nextDrawerUnlockDeadline} 서랍 열쇠`
          : `서랍 4/4 완료 · 열쇠 조각 수집`;

  return (
    <main className="game-stage" onPointerDown={() => audio.unlock()}>
      {/* 100% FULLSCREEN 3D BUNKER VIEWPORT */}
      <div className="world-full" ref={host} />

      {/* TRACK A: 666 CURSE STROBE & OVERDRIVE FLASH OVERLAYS */}
      {is666Now && (
        <div className="fx-666-overlay" aria-hidden="true">
          <span>666</span>
        </div>
      )}
      {isOverdriveNow && <div className="fx-overdrive-overlay" aria-hidden="true" />}

      {/* TRACK A: ATMOSPHERIC LIVE-3D TITLE INTRO SCREEN */}
      {!entered && (
        <div className="title-overlay" role="dialog" aria-label="777 시작 화면">
          <div className="title-card">
            <span className="title-stamp">ROGUELITE SLOT</span>
            <h1 className="title-logo">777</h1>
            <p className="title-sub">3라운드 안에 목표를 채우지 못하면, 바닥이 열립니다.</p>
            <div className="title-meta-row">
              <span>최고 기한 DL {pad(g.meta.bestDeadline)}</span>
              <span>서랍 {g.unlockedDrawers}/4</span>
              <span>도감 {g.meta.discoveredCharms.length}/55</span>
              <span>탈출 {g.meta.escapeCount}회</span>
            </div>
            <button type="button" className="act-primary title-enter-btn" onClick={enterCell}>
              <strong>게임 시작</strong>
              <small>PRESS TO START</small>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="webgl-error">
          <p>WebGL 3D 화면을 불러올 수 없습니다.</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)}>
            다시 연결
          </button>
        </div>
      )}

      {/* TOP FLOATING HUD */}
      {entered && (
      <header className="hud-top">
        {/* Left: Compact Debt & Stats */}
        <div className="hud-debt-card">
          <div className="hud-debt-row">
            <span className={`dl-pill ${g.endlessMode ? 'endless' : ''}`}>
              {g.endlessMode ? `∞ DL ${pad(g.deadline)}` : `DL ${pad(g.deadline)}`}
            </span>
            <span className="round-txt">R {g.round}/3</span>
            <strong className="debt-nums">
              {formatCoins(g.paid)} <em>/ {formatCoins(g.quota)} C</em>
            </strong>
          </div>
          <div className="hud-debt-bar">
            <i style={{ width: `${pct}%` }} />
          </div>
          <div className="hud-wallet-row">
            <span>
              <Icon name="coin" size={13} /> 지갑 <b>{formatCoins(g.wallet)}</b>
            </span>
            <span>
              <Icon name="pot" size={13} /> 팟{' '}
              <b key={`pot-${g.pot}`} className={g.pot > 0 ? 'pot-bump' : ''}>
                {formatCoins(g.pot)}
              </b>
            </span>
            <span>
              <Icon name="ticket" size={13} /> 티켓 <b>{g.tickets}</b>
            </span>
          </div>
          <div className="hud-stats-line">
            <span className={g.boostLuck > 0 ? 'lit' : ''}>LUCK {stats.luck}</span>
            <span>SYM ×{stats.symbolMult.toFixed(1)}</span>
            <span className={g.boostMult > 1 ? 'lit' : ''}>PAT ×{stats.patternMult.toFixed(1)}</span>
            <span className="six">666 {(stats.sixChance * 100).toFixed(1)}%</span>
          </div>
          <div className="hud-goal-whisper">{goalLabel}</div>
        </div>

        {/* Right: Minimal Hardware Utility Cluster + Audio Volume Mixer */}
        <div className="hud-tools-wrap" ref={audioWrapRef}>
          <div className="hud-tools">
            <button
              type="button"
              className={`hud-icon-btn ${g.turbo ? 'on' : ''}`}
              disabled={!g.free}
              onClick={() => {
                g.turbo = !g.turbo;
                g.notify();
              }}
              title="연출 속도"
            >
              {g.turbo ? '2×' : '1×'}
            </button>
            <button
              type="button"
              className="hud-icon-btn"
              onClick={() => {
                setAudioOpen(false);
                setPanel('manual');
              }}
              title="족보 및 매뉴얼"
              aria-label="족보 및 매뉴얼"
            >
              <Icon name="book" size={16} />
            </button>
            <button
              type="button"
              className="hud-icon-btn"
              onClick={() => {
                setAudioOpen(false);
                setPanel('record');
              }}
              title="생존 기록 카드"
              aria-label="생존 기록 카드"
            >
              <Icon name="file" size={16} />
            </button>
            <button
              type="button"
              className={`hud-icon-btn ${audioOpen ? 'on' : ''} ${!soundActive ? 'muted' : ''}`}
              onClick={() => {
                audio.unlock();
                setAudioOpen((v) => !v);
              }}
              title="사운드 조절"
              aria-label="사운드 조절"
              aria-expanded={audioOpen}
            >
              <Icon name={soundActive ? 'volume' : 'mute'} size={16} />
            </button>
          </div>

          {audioOpen && (
            <div className="audio-popover" role="dialog" aria-label="사운드 볼륨 조절">
              <div className="audio-pop-head">
                <strong>AUDIO MIXER</strong>
                <button
                  type="button"
                  className={`audio-mute-pill ${soundActive ? '' : 'off'}`}
                  onClick={toggleMute}
                >
                  {soundActive ? 'SOUND ON' : 'MUTED'}
                </button>
              </div>

              <label className="audio-slider-row">
                <div className="audio-slider-label">
                  <span>전체 음량 (Master)</span>
                  <em>{Math.round(audioCfg.masterVolume * 100)}%</em>
                </div>
                <input
                  type="range"
                  className="audio-range"
                  min={0}
                  max={100}
                  value={Math.round(audioCfg.masterVolume * 100)}
                  onChange={(e) => {
                    audio.setMasterVolume(Number(e.target.value) / 100);
                    syncAudio();
                  }}
                />
              </label>

              <label className="audio-slider-row">
                <div className="audio-slider-label">
                  <span>효과음 (SFX)</span>
                  <em>{Math.round(audioCfg.sfxVolume * 100)}%</em>
                </div>
                <div className="audio-slider-controls">
                  <input
                    type="range"
                    className="audio-range"
                    min={0}
                    max={100}
                    value={Math.round(audioCfg.sfxVolume * 100)}
                    onChange={(e) => {
                      audio.setSfxVolume(Number(e.target.value) / 100);
                      syncAudio();
                    }}
                  />
                  <button
                    type="button"
                    className="audio-test-btn"
                    onClick={() => audio.previewSfx()}
                  >
                    테스트
                  </button>
                </div>
              </label>

              <label className="audio-slider-row">
                <div className="audio-slider-label">
                  <span>지하실 배경음 (BGM)</span>
                  <em>{Math.round(audioCfg.ambienceVolume * 100)}%</em>
                </div>
                <input
                  type="range"
                  className="audio-range"
                  min={0}
                  max={100}
                  value={Math.round(audioCfg.ambienceVolume * 100)}
                  onChange={(e) => {
                    audio.setAmbienceVolume(Number(e.target.value) / 100);
                    syncAudio();
                  }}
                />
              </label>
            </div>
          )}
        </div>
      </header>
      )}

      {/* EQUIPPED CHARMS FLOATING PILLS */}
      {g.charms.length > 0 && g.station !== 'shop' && (
        <div className="hud-charms-strip">
          {g.charms.map((id) => {
            const c = CLOVER_CHARM_MAP[id];
            if (!c) return null;
            return (
              <button
                key={id}
                type="button"
                className={`charm-tag ${c.chargeNeeded ? 'active-charm' : ''}`}
                onPointerDown={() => setPeekingCharmId(id)}
                onPointerUp={() => setPeekingCharmId(null)}
                onPointerLeave={() => setPeekingCharmId(null)}
                onPointerCancel={() => setPeekingCharmId(null)}
              >
                <span>{c.name}</span>
                {c.chargeNeeded && (
                  <em>
                    {g.charge[id] || 0}/{c.chargeNeeded}
                  </em>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* 3D CHARM LONG-PRESS DIEGETIC CRT INSPECTOR */}
      {peekCharm && (
        <div className="crt-peek-card" role="tooltip">
          <div className="crt-peek-head">
            <span className="crt-peek-tag">
              {peekCharm.trigger === 'red_button'
                ? `RED BTN · ${peekCharm.chargeNeeded}스핀 충전`
                : 'PASSIVE RELIC'}
            </span>
            <span className="crt-peek-cost">{peekCharm.cost} T</span>
          </div>
          <strong>{peekCharm.name}</strong>
          <p className="crt-peek-short">{peekCharm.shortDesc}</p>
          <p className="crt-peek-desc">{peekCharm.detailDesc}</p>
        </div>
      )}

      {entered && hit && (
        <output
          className={`hit-readout ${hit.isEcho ? 'echo' : ''} ${hit.pattern.tier !== 'line' ? 'mega' : ''}`}
          key={g.serial + '-' + g.hitIndex}
          style={{ ['--combo' as string]: Math.min(5, g.hitIndex) }}
        >
          <span>
            {g.hitIndex >= 1 ? `${g.hitIndex + 1} COMBO · ` : ''}
            {hit.isEcho ? 'ECHO ×2 · ' : ''}
            {hit.pattern.name} [{CLOVER_SYMBOL_MAP[hit.symbolId].name}]
            {hit.marks?.length
              ? ' ' + hit.marks.map((m) => SYMBOL_MARK_META[m].badge).join(' ')
              : ''}
          </span>
          <b>+{formatCoins(hit.payout)} C</b>
          {(hit.ticketDrop || hit.batteryCharge) && (
            <em className="hit-bonus-tag">
              {hit.ticketDrop ? `+${hit.ticketDrop}T` : ''}
              {hit.batteryCharge ? ` ⚡+${hit.batteryCharge}` : ''}
            </em>
          )}
        </output>
      )}
      {/* BOTTOM FLOATING GAME DOCK */}
      {entered && (
      <section className="hud-bottom">
        {(g.notice || guideHint) && (
          <div className={`hud-toast ${guideHint && !g.notice ? 'guide' : ''}`} role="status">
            {g.notice || guideHint}
          </div>
        )}
        {g.free && g.skeletonKeyReady && (
          <button
            type="button"
            className="deposit-shortcut escape-banner"
            onClick={() => action(() => g.triggerEscape())}
          >
            마스터키 작동 · 출구 열고 탈출하기! <Icon name="arrow" size={14} />
          </button>
        )}
        {g.free && g.drawerKeyReady && (
          <button
            type="button"
            className="deposit-shortcut key-banner"
            onClick={() =>
              action(() => {
                g.claimDrawerKey();
                audio.playShopBuy();
              })
            }
          >
            벽면 열쇠 금고 개방 · 서랍 #{g.unlockedDrawers + 1} 영구 해금!
          </button>
        )}
        {g.station === 'shop' && g.free && (
          <div className="drawer-strip" aria-label="3D 철제 서랍 4칸">
            {[0, 1, 2, 3].map((idx) => {
              const unlocked = idx < g.unlockedDrawers;
              const storedId = g.drawers[idx];
              const storedCharm = storedId ? CLOVER_CHARM_MAP[storedId] : null;
              const canStash =
                unlocked &&
                !storedId &&
                activeSel?.source === 'owned' &&
                !g.armed;
              const canTake = unlocked && Boolean(storedId) && g.charms.length < g.maxSlots;
              return (
                <button
                  key={idx}
                  type="button"
                  className={`drawer-slot ${unlocked ? 'open' : 'locked'} ${storedId ? 'filled' : ''}`}
                  disabled={!canStash && !canTake}
                  onClick={() =>
                    action(() => {
                      if (canTake) {
                        g.takeFromDrawer(idx);
                        audio.playShopBuy();
                      } else if (canStash && activeSel) {
                        g.stashToDrawer(activeSel.id, idx);
                        audio.playLeverPull();
                      }
                    })
                  }
                >
                  <small>서랍 {idx + 1}</small>
                  <strong>
                    {!unlocked
                      ? `DL ${4 + idx}`
                      : storedCharm
                        ? storedCharm.name
                        : canStash
                          ? '여기에 보관'
                          : '비어 있음'}
                  </strong>
                </button>
              );
            })}
          </div>
        )}
        {g.canAdLuck && (
          <button
            type="button"
            className="ad-chip-btn"
            onClick={() => void watchAd('luck_boost')}
          >
            <span className="ad-badge">AD</span> 이번 기한 무료 Luck +3 받기
          </button>
        )}
        {g.canAdReroll && (
          <button
            type="button"
            className="ad-chip-btn"
            onClick={() => void watchAd('free_reroll')}
          >
            <span className="ad-badge">AD</span> 진열장 무료 교체 (기한당 1회)
          </button>
        )}
        {g.station === 'slot' && g.phase === 'choose' && quote.credit > 0 && (
          <button className="deposit-shortcut" onClick={() => g.go('atm')}>
            <Icon name="atm" size={16} />
            {quote.clears
              ? '완납 가능! ATM으로'
              : '입금 가능 +' + formatCoins(quote.credit) + ' C · ATM으로'}{' '}
            <Icon name="arrow" size={14} />
          </button>
        )}
        {/* Context Action Controls */}
        <div className="hud-action-bar">
          {g.phase === 'fall' || g.phase === 'escape' ? null : g.phase === 'escaped' ? (
            <div className="gameover-dock escape-dock">
              <div className="gameover-info">
                <strong>탈출 성공! (총 {g.meta.escapeCount}회 탈출)</strong>
                <span>
                  최고 스핀 {formatCoins(g.bestSpin)} C · 누적 상환 {formatCoins(g.lifetimePaid)} C
                </span>
              </div>
              <div className="gameover-btns">
                <button
                  type="button"
                  className="act-primary"
                  onClick={() => action(() => g.continueEndless())}
                >
                  엔드리스 도전
                </button>
                <button
                  type="button"
                  className="act-secondary"
                  onClick={() => setPanel('record')}
                >
                  탈출 인증 카드
                </button>
                <button type="button" className="act-risky" onClick={restart}>
                  새 게임
                </button>
              </div>
            </div>
          ) : g.phase === 'over' ? (
            <div className="gameover-dock">
              <div className="gameover-info">
                <strong>상환 기한 초과 · 추락</strong>
                <span>
                  최고 스핀 {formatCoins(g.bestSpin)} C · 누적 상환 {formatCoins(g.lifetimePaid)} C
                </span>
              </div>
              <div className="gameover-btns">
                {g.canAdRevive && (
                  <button
                    type="button"
                    className="act-primary"
                    onClick={() => void watchAd('revive_round')}
                  >
                    <span className="ad-badge dark">AD</span> 1라운드 기사회생
                  </button>
                )}
                <button
                  type="button"
                  className={g.canAdRevive ? 'act-secondary' : 'act-primary'}
                  disabled={g.phase !== 'over'}
                  onClick={restart}
                >
                  새 게임 시작
                </button>
                <button
                  type="button"
                  className="act-secondary"
                  disabled={g.phase !== 'over'}
                  onClick={() => setPanel('record')}
                >
                  기록 카드
                </button>
              </div>
            </div>
          ) : g.station === 'slot' && g.phase === 'choose' ? (
            <div className="round-pick-row">
              <button
                type="button"
                className="act-primary"
                disabled={error}
                onClick={() => action(() => g.start(7))}
              >
                <strong>7 스핀 시작</strong>
                <small>안정형 · 티켓 +{1 + g.mods.ticketBonusPerRound}</small>
              </button>
              <button
                type="button"
                className="act-risky"
                disabled={error}
                onClick={() => action(() => g.start(3))}
              >
                <strong>3 스핀 도박</strong>
                <small>고위험 · 티켓 +{2 + g.mods.gambleTicketBonus + g.mods.ticketBonusPerRound}</small>
              </button>
            </div>
          ) : g.station === 'slot' ? (
            <div className="spin-dock-row">
              <button
                type="button"
                className={`act-red-btn ${g.charged.length && !g.armed ? 'ready' : ''} ${
                  g.armed ? 'armed' : ''
                }`}
                disabled={g.armed || !g.charged.length || g.phase !== 'ready'}
                onClick={() => action(() => g.arm())}
              >
                <i />
                <span>
                  {g.armed
                    ? '장전됨'
                    : actives.length
                      ? actives
                          .map((id) => `${g.charge[id] || 0}/${CLOVER_CHARM_MAP[id].chargeNeeded}`)
                          .join(' ')
                      : 'RED'}
                </span>
              </button>
              <button
                type="button"
                key={hit ? 'skip-hit' : 'spin'}
                className="act-spin-main"
                disabled={(g.phase !== 'ready' && !hit) || error}
                onClick={() => action(() => (hit ? g.skipHit() : g.spin()))}
              >
                <strong>
                  {g.phase === 'spin'
                    ? '릴 회전 중...'
                    : g.phase === 'chain'
                      ? hit
                        ? '다음 패턴으로'
                        : '정산 중'
                      : '스핀 (레버 당기기)'}
                </strong>
                <small>남은 스핀 {pad(g.spins)}회</small>
              </button>
            </div>
          ) : g.station === 'atm' ? (
            <button
              type="button"
              className="act-primary single"
              disabled={!quote.credit}
              onClick={() =>
                action(() => {
                  g.deposit();
                  audio.playAtmDeposit();
                })
              }
            >
              <strong>
                {g.credit > quote.credit && quote.credit > 0
                  ? '필요액만 입금 (잔액 ' + formatCoins(quote.remaining) + ' C 유지)'
                  : quote.credit
                    ? '입금 +' + formatCoins(quote.credit) + ' C'
                    : g.paid >= g.quota
                      ? '채무 완납'
                      : '입금할 지갑 코인 없음'}
              </strong>
              <small>
                {quote.clears
                  ? '완납 시 조기 상환 보너스 티켓 +' + g.earlyTickets + '장'
                  : '남은 채무 ' + formatCoins(Math.max(0, g.quota - g.paid)) + ' C'}
              </small>
            </button>
          ) : g.station === 'shop' ? (
            <div className="shop-3d-dock">
              <button
                type="button"
                className="act-secondary shop-reroll-dock"
                disabled={!g.free || (g.freeRerolls <= 0 && g.wallet < g.price)}
                onClick={() =>
                  action(() => {
                    g.reroll();
                    audio.playLeverPull();
                  })
                }
              >
                <strong>교체</strong>
                <small>{g.freeRerolls > 0 ? `무료 (${g.freeRerolls})` : `${g.price} C`}</small>
              </button>
              {activeCharm && activeSel?.source === 'stock' ? (
                <button
                  type="button"
                  className="act-primary"
                  disabled={
                    !g.free ||
                    g.tickets < g.charmCost(activeCharm.id) ||
                    g.charms.length >= g.maxSlots
                  }
                  onClick={() =>
                    action(() => {
                      g.buy(activeCharm.id);
                      audio.playShopBuy();
                    })
                  }
                >
                  <strong>
                    {activeCharm.name} · {g.charmCost(activeCharm.id)}T 구매
                  </strong>
                  <small>
                    {g.charms.length >= g.maxSlots
                      ? `장착 슬롯 가득 참 (${g.charms.length}/${g.maxSlots})`
                      : activeCharm.shortDesc}
                  </small>
                </button>
              ) : activeCharm && activeSel?.source === 'owned' ? (
                <button
                  type="button"
                  className="act-risky"
                  disabled={!g.free || g.armed}
                  onClick={() =>
                    action(() => {
                      g.sell(activeCharm.id);
                      audio.playAtmDeposit();
                    })
                  }
                >
                  <strong>{activeCharm.name} 판매 (+1T)</strong>
                  <small>{activeCharm.shortDesc}</small>
                </button>
              ) : (
                <button type="button" className="act-secondary" disabled>
                  <strong>진열장 비어 있음</strong>
                  <small>교체 버튼으로 새 부적 입고</small>
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              className={`act-primary single ${g.phase === 'ring' ? 'ringing' : ''}`}
              disabled={g.phase !== 'ring'}
              onClick={() => action(() => g.answer())}
            >
              <strong>{g.phase === 'ring' ? '빨간 전화기 받기!' : '회선 대기 중'}</strong>
              <small>
                {g.phase === 'ring'
                  ? '데드라인 완납! 영구 계약을 선택하세요'
                  : '빚을 완납하면 전화가 울립니다'}
              </small>
            </button>
          )}
        </div>

        {/* Bottom 4-Station Switcher with Attention Dots */}
        <nav className="hud-stations" aria-label="시점 이동">
          {stations.map((s) => {
            const hasAlert =
              (s.id === 'atm' && g.wallet > 0) ||
              (s.id === 'shop' && canAffordAnyCharm && g.phase === 'choose') ||
              (s.id === 'phone' && g.phase === 'ring');
            return (
              <button
                key={s.id}
                type="button"
                className={`st-btn ${g.station === s.id ? 'current' : ''} ${hasAlert ? 'alert' : ''}`}
                disabled={!g.free && !(s.id === 'phone' && g.phase === 'ring')}
                onClick={() => g.go(s.id)}
              >
                <Icon name={s.icon} size={17} />
                <span>{s.title}</span>
                {hasAlert && <i className="alert-dot" />}
              </button>
            );
          })}
        </nav>
      </section>
      )}

      {/* TRACK C: TOSS REWARDED AD PREVIEW MODAL */}
      {adSession && (
        <div className="ad-modal-backdrop" role="dialog" aria-label="리워드 광고 시청 중">
          <div className="ad-modal-card">
            <span className="ad-badge">TOSS REWARDED AD</span>
            <strong>{AD_PLACEMENTS[adSession.placement].title}</strong>
            <p>{AD_PLACEMENTS[adSession.placement].rewardLabel}</p>
            <div className="ad-countdown">
              {adSession.left > 0 ? `보상 지급까지 ${adSession.left}초...` : '보상 지급 중...'}
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      {panel === 'manual' && <Manual game={g} close={() => setPanel(null)} />}

      {panel === 'record' && (
        <CloverShareModal
          deadline={g.deadline}
          bestSpin={g.bestSpin}
          totalDeposited={g.lifetimePaid}
          charmIds={g.charms}
          onClose={() => setPanel(null)}
        />
      )}

      {g.phase === 'contract' && (
        <Sheet code="DIRECT LINE  /  PERMANENT CONTRACT" title="빨간 전화기 영구 계약">
          {g.offers.map((o) => (
            <button
              key={o.id}
              className={`contract ${o.isDevil ? 'devil' : ''}`}
              onClick={() => g.sign(o.id)}
            >
              <b>{o.title}</b>
              <span>{o.desc}</span>
              <Icon name="arrow" />
            </button>
          ))}
        </Sheet>
      )}
    </main>
  );
}
export default App;
