import {
  CLOVER_CHARM_MAP,
  CLOVER_PATTERNS,
  CORPSE_ALL_IDS,
  CORPSE_LIMB_IDS,
  getDeadlineQuota,
} from '../data/cloverData';
import {
  getCharmCost,
  getDepositRate,
  getEarlyTicketMult,
  getMaxCharmSlots,
  getPhoneContractRepeats,
  getRoundSpinBonus,
} from './charmRegistry';
import { createInitialModifiers, rollPhoneOffers, rollShopCharms, runCloverSpin } from './cloverEngine';
import { loadMeta, recordDiscoveredCharms, saveMeta } from './metaStorage';
import type { DebtPitMeta } from './metaStorage';
import type { CellSymbol, PhoneOffer, SpinOutcome, SymbolId, SymbolMark } from '../types/clover';

export type Station = 'slot' | 'atm' | 'shop' | 'phone' | 'floor' | 'exit';
type Phase =
  | 'choose'
  | 'ready'
  | 'spin'
  | 'chain'
  | 'finalDeposit'
  | 'ring'
  | 'contract'
  | 'fall'
  | 'over'
  | 'escape'
  | 'escaped';
export const defaultTiming = { unlock: 1.6, open: 2.7, silence: 3.5, drop: 3.7, end: 4.6 } as const;
export const escapeTiming = { unlock: 0.9, open: 1.9, glow: 2.8, end: 3.8 } as const;
const MAX_COIN = 1e15;
const cap = (n: number) => Math.min(MAX_COIN, Math.max(0, Math.round(n)));

export const initialGrid: CellSymbol[] = [
  'cherry',
  'bell',
  'lemon',
  'diamond',
  'bell',
  'seven',
  'clover',
  'seven',
  'cherry',
  'seven',
  'lemon',
  'treasure',
  'diamond',
  'clover',
  'lemon',
];

const ALL_SYMBOLS: readonly SymbolId[] = [
  'lemon',
  'cherry',
  'clover',
  'bell',
  'diamond',
  'treasure',
  'seven',
];

export class Run {
  phase: Phase = 'choose';
  station: Station = 'slot';
  deadline = 1;
  completed = 0;
  spins = 0;
  reward = 1;
  isGambleRound = false;
  wallet = 0;
  pot = 0;
  paid = 0;
  lifetimePaid = 0;
  bestSpin = 0;
  tickets = 3;
  charms: string[] = [];
  charge: Record<string, number> = {};
  boostLuck = 0;
  boostMult = 1;
  boostFreeSpin = false;
  boostMagnet = false;
  boostOverclock = false;
  freeRerolls = 0;
  private shadowBookUsed = 0;
  mods = createInitialModifiers();
  offers: PhoneOffer[] = [];
  stock: string[];
  price = 5;
  grid = initialGrid;
  outcome: SpinOutcome | null = null;
  hitIndex = -1;
  elapsed = 0;
  serial = 0;
  roundSerial = 0;
  stops = [0, 0, 0, 0, 0];
  tense = false;
  turbo = false;
  note = '라운드를 선택하세요.';
  revision = 0;
  notice = '';
  private noticeRemaining = 0;

  // Phase 2 & 3: Meta progression, 4 Drawers, Key Lockbox, Escape & Endless
  meta: DebtPitMeta;
  drawers: (string | null)[] = [null, null, null, null];
  keyClaimedThisRun = false;
  skeletonKeyReady = false;
  endlessMode = false;
  overdriveFlash = 0;

  // Track C: Toss MiniApp Rewarded Ad state (fair, capped per run / deadline)
  adReviveUsed = false;
  private adRerollDeadline = 0;
  private adLuckDeadline = 0;

  private announce(message: string) {
    this.notice = message;
    this.noticeRemaining = 2.2;
  }
  skipHit() {
    if (this.phase === 'chain' && this.hit)
      this.elapsed = Math.max(this.elapsed, this.turbo ? 0.46 : 0.82);
  }
  private listeners = new Set<() => void>();
  constructor(
    private rng: () => number = Math.random,
    initialMeta?: DebtPitMeta,
  ) {
    this.meta = initialMeta ? { ...initialMeta, drawerSavedCharms: [...initialMeta.drawerSavedCharms], discoveredCharms: [...initialMeta.discoveredCharms] } : loadMeta();

    // Transform charms left in drawers from previous run into corpse limbs!
    const newlyDiscovered: string[] = [];
    for (let i = 0; i < 4; i++) {
      if (i < this.meta.unlockedDrawers && this.meta.drawerSavedCharms[i]) {
        const prev = this.meta.drawerSavedCharms[i]!;
        const piece = CORPSE_ALL_IDS.includes(prev as (typeof CORPSE_ALL_IDS)[number])
          ? prev
          : CORPSE_LIMB_IDS[i];
        this.drawers[i] = piece;
        newlyDiscovered.push(piece);
      }
    }

    this.stock = [
      'rabbit_foot',
      ...rollShopCharms(['rabbit_foot'], rng, 1)
        .slice(0, 3)
        .map((c) => c.id),
    ];
    this.meta = recordDiscoveredCharms(this.meta, [...this.stock, ...newlyDiscovered]);
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  snapshot = () => this.revision;
  notify() {
    this.revision++;
    this.listeners.forEach((fn) => fn());
  }
  get unlockedDrawers() {
    return this.meta.unlockedDrawers;
  }
  get nextDrawerUnlockDeadline(): number | null {
    return this.meta.unlockedDrawers < 4 ? 4 + this.meta.unlockedDrawers : null;
  }
  get drawerKeyReady() {
    return (
      !this.keyClaimedThisRun &&
      this.nextDrawerUnlockDeadline !== null &&
      this.deadline >= this.nextDrawerUnlockDeadline
    );
  }
  get corpseCount() {
    const owned = new Set<string>([
      ...this.charms,
      ...this.drawers.filter((x): x is string => x !== null),
    ]);
    return CORPSE_ALL_IDS.filter((id) => owned.has(id)).length;
  }
  get equippedCorpseCount() {
    return this.charms.filter((id) => CLOVER_CHARM_MAP[id]?.isCorpsePiece).length;
  }
  get quota() {
    const base = getDeadlineQuota(this.deadline);
    const discountMult = 1 - (this.mods.quotaDiscount || 0);
    const corpsePenaltyMult = 1 + this.equippedCorpseCount * 0.05;
    return Math.max(1, cap(base * discountMult * corpsePenaltyMult));
  }
  get maxSlots() {
    return getMaxCharmSlots(this.charms, this.mods);
  }
  charmCost(id: string) {
    return getCharmCost(id, this.charms);
  }
  get round() {
    return Math.min(3, this.completed + 1);
  }
  get free() {
    return this.phase === 'choose' || this.phase === 'ready';
  }
  get armed() {
    return (
      this.boostLuck > 0 ||
      this.boostMult > 1 ||
      this.boostFreeSpin ||
      this.boostMagnet ||
      this.boostOverclock
    );
  }
  get charged() {
    return this.charms.filter(
      (id) => (this.charge[id] || 0) >= (CLOVER_CHARM_MAP[id]?.chargeNeeded ?? Infinity),
    );
  }
  get hit() {
    return this.phase === 'chain' ? this.outcome?.hits[this.hitIndex] : undefined;
  }
  go(station: Station) {
    if (!this.free || station === 'floor' || station === 'exit') return;
    this.station = station;
    this.notify();
  }
  start(n: 3 | 7) {
    if (this.phase !== 'choose' || this.station !== 'slot') return;
    this.isGambleRound = n === 3;
    this.spins = n + getRoundSpinBonus(this.charms);
    this.reward = n === 3 ? 2 + this.mods.gambleTicketBonus : 1;
    this.shadowBookUsed = 0;
    this.phase = 'ready';
    this.note = '레버를 당기세요.';
    this.notify();
  }
  arm() {
    if (this.phase !== 'ready' || this.station !== 'slot' || this.armed || !this.charged.length) return;
    const activated = [...this.charged];
    const hasGen = this.charms.includes('backup_generator');
    let pumpBonus = 0;

    for (const id of activated) {
      const limit = CLOVER_CHARM_MAP[id]?.chargeNeeded ?? 3;
      this.charge[id] = hasGen && this.rng() < 0.45 ? Math.ceil(limit / 2) : 0;
      if (id === 'rabbit_foot') this.boostLuck += 8;
      if (id === 'car_battery') this.boostMult *= 3;
      if (id === 'loaded_dice') this.boostMult *= this.rng() < 0.5 ? 2 : 4;
      if (id === 'overclock_switch') this.boostOverclock = true;
      if (id === 'magnet_coil') this.boostMagnet = true;
      if (id === 'freeze_watch') {
        this.boostFreeSpin = true;
        this.boostLuck += 4;
      }
      if (id === 'blood_pump') {
        const gain = Math.max(30, Math.round(this.pot * 0.5));
        this.pot = cap(this.pot + gain);
        pumpBonus += gain;
      }
    }
    this.note =
      pumpBonus > 0 ? `빨간 버튼 발동! 혈압 펌프 +${pumpBonus}C` : '빨간 버튼 장전 완료';
    if (pumpBonus > 0) this.announce(this.note);
    this.notify();
  }
  spin() {
    if (this.phase !== 'ready' || this.station !== 'slot') return;
    const isLastSpin = this.spins === 1;
    const freeByFakeCoin = this.charms.includes('fake_coin') && this.rng() < 0.25;
    const isFreeSpin = this.boostFreeSpin || freeByFakeCoin;

    const o = runCloverSpin(
      this.mods,
      this.charms,
      this.tickets,
      this.boostLuck,
      this.boostMult,
      this.rng,
      {
        wallet: this.wallet,
        deadline: this.deadline,
        isGambleRound: this.isGambleRound,
        isLastSpin,
        forceHighestSymbol: this.boostMagnet,
        overclockEcho: this.boostOverclock,
        shadowBookRemaining: Math.max(0, 2 - this.shadowBookUsed),
      },
    );
    this.armedReset();
    if (!isFreeSpin) this.spins--;
    else this.announce('공짜 스핀 발동! (스핀 미차감)');

    if (o.bonusSpins && o.bonusSpins > 0) {
      this.spins += o.bonusSpins;
      this.shadowBookUsed += o.bonusSpins;
    }

    this.serial++;
    this.outcome = o;
    this.grid = o.grid;
    this.tense = CLOVER_PATTERNS.some(
      (p) =>
        p.tier !== 'line' &&
        p.indices.some((i) => i % 5 === 4) &&
        p.indices.filter((i) => i % 5 < 4).every((i) => o.grid[i] === o.grid[p.indices[0]]),
    );
    const rate = this.turbo ? 0.59 : 1;
    this.stops = Array.from(
      { length: 5 },
      (_, i) => (0.73 + 0.21 * i) * rate + (i === 4 && this.tense ? 0.45 : 0),
    );
    this.phase = 'spin';
    this.elapsed = 0;
    this.hitIndex = -1;
    this.note = '릴 회전 중';
    this.notify();
  }
  private armedReset() {
    this.boostLuck = 0;
    this.boostMult = 1;
    this.boostFreeSpin = false;
    this.boostMagnet = false;
    this.boostOverclock = false;
  }
  tick(dt: number) {
    if (this.overdriveFlash > 0) {
      this.overdriveFlash = Math.max(0, this.overdriveFlash - dt);
    }
    if (this.noticeRemaining > 0) {
      this.noticeRemaining -= dt;
      if (this.noticeRemaining <= 0) {
        this.notice = '';
        this.notify();
      }
    }
    if (!['spin', 'chain', 'fall', 'ring', 'contract', 'escape'].includes(this.phase)) return;
    this.elapsed += dt;
    if (this.phase === 'escape' && this.elapsed >= escapeTiming.end) {
      this.phase = 'escaped';
      this.notify();
      return;
    }
    if (this.phase === 'fall' && this.elapsed >= defaultTiming.unlock && this.station !== 'floor') {
      this.station = 'floor';
      this.notify();
    }
    if (this.phase === 'fall' && this.elapsed >= defaultTiming.end) {
      this.persistDrawersForNextRun();
      this.phase = 'over';
      this.notify();
      return;
    }
    if (this.phase === 'spin' && this.elapsed >= this.stops[4] + 0.25) {
      const o = this.outcome!;
      this.phase = 'chain';
      this.elapsed = 0;
      this.hitIndex = 0;
      if (o.blocked666ByBible) this.charms = this.charms.filter((c) => c !== 'holy_bible');
      if (o.is666) {
        const lostPot = this.pot;
        this.pot = 0;
        this.mods.symbolMult += o.devilTriggerBonus || 0;
        this.tickets += o.devilTriggerBonus || 0;
        // Phase 2: On DL 3+, 666 has 40% chance to spawn an unowned corpse limb into an empty unlocked drawer!
        const spawnedLimb = this.trySpawnCorpseLimbOn666();
        if (this.charms.includes('indulgence_scroll') && lostPot >= 30) {
          const refundT = Math.floor(lostPot / 30);
          this.tickets += refundT;
          this.note = `666 · 팟 몰수 (면죄부 +${refundT}T)`;
        } else if (spawnedLimb) {
          this.note = `666 · 서랍에 [${CLOVER_CHARM_MAP[spawnedLimb].name}] 출현!`;
        } else {
          this.note = '666 · 라운드 팟 몰수';
        }
      } else if (o.is999) {
        const gain = cap(Math.max(this.pot, 15, Math.round(this.quota * 0.25)));
        this.pot = cap(this.pot + gain);
        o.totalPayout = gain;
        if (o.bonusTickets) this.tickets += o.bonusTickets;
        if (o.bonusPatternMult) this.mods.patternMult += o.bonusPatternMult;
        this.note = '999 축복 · 팟 +' + gain + ' C';
      } else {
        if (o.bonusTickets) this.tickets += o.bonusTickets;
        if (o.bonusSymbolMult) this.mods.symbolMult += o.bonusSymbolMult;
        if (o.bonusBatteryCharge) {
          for (const id of this.charms) {
            const limit = CLOVER_CHARM_MAP[id]?.chargeNeeded;
            if (limit) this.charge[id] = Math.min(limit, (this.charge[id] || 0) + o.bonusBatteryCharge);
          }
        }
        if (o.totalPayout >= this.quota && o.totalPayout > 0) {
          this.overdriveFlash = 2.2;
          this.announce('OVERDRIVE!! 단일 스핀 목표 채무 초과!');
        }
        this.note = o.blocked666ByBible
          ? '성경책이 저주를 정화했습니다.'
          : o.hits.length
            ? '당첨 패턴 정산 중'
            : '일치하는 패턴 없음';
      }
      if (o.is666 || o.is999 || o.blocked666ByBible) this.announce(this.note);
      this.pot = cap(this.pot + (this.hit?.payout || 0));
      this.notify();
      return;
    }
    if (
      this.phase === 'chain' &&
      this.elapsed >= (this.outcome!.is666 ? 1.5 : this.turbo ? 0.46 : 0.82)
    ) {
      if (++this.hitIndex < this.outcome!.hits.length) {
        this.elapsed = 0;
        this.pot = cap(this.pot + this.hit!.payout);
        this.notify();
      } else this.finishSpin();
    }
  }
  private trySpawnCorpseLimbOn666(): string | null {
    if (this.deadline < 3 || this.unlockedDrawers <= 0) return null;
    if (this.rng() >= 0.4) return null;
    let emptySlot = -1;
    for (let i = 0; i < this.unlockedDrawers; i++) {
      if (this.drawers[i] === null) {
        emptySlot = i;
        break;
      }
    }
    if (emptySlot === -1) return null;
    const owned = new Set<string>([
      ...this.charms,
      ...this.drawers.filter((x): x is string => x !== null),
    ]);
    const missing = CORPSE_LIMB_IDS.find((id) => !owned.has(id));
    if (!missing) return null;
    this.drawers[emptySlot] = missing;
    this.meta = recordDiscoveredCharms(this.meta, [missing]);
    return missing;
  }
  private finishSpin() {
    this.bestSpin = cap(Math.max(this.bestSpin, this.outcome!.totalPayout));
    for (const id of this.charms) {
      const limit = CLOVER_CHARM_MAP[id]?.chargeNeeded;
      if (limit) this.charge[id] = Math.min(limit, (this.charge[id] || 0) + 1);
    }
    if (this.spins) {
      this.phase = 'ready';
      this.note = this.charged.length ? '빨간 버튼 충전 완료' : '레버를 당기세요.';
    } else {
      this.wallet = cap(this.wallet + this.pot);
      this.pot = 0;
      this.completed++;
      this.roundSerial++;
      this.isGambleRound = false;
      this.tickets += this.reward + this.mods.ticketBonusPerRound;
      if (this.charms.includes('cigarette_pack')) this.freeRerolls++;
      this.phase = 'choose';
      this.note = '정산 완료 · 지갑에서 ATM에 입금하세요.';
      if (this.paid >= this.quota) this.connectPhone();
      else if (this.completed === 3) {
        if (this.paid + this.credit >= this.quota) {
          this.phase = 'finalDeposit';
          this.station = 'atm';
        } else {
          this.phase = 'fall';
          this.station = 'slot';
          this.elapsed = 0;
          this.note = '상환 기한 초과';
        }
      }
    }
    this.notify();
  }
  get credit() {
    return cap(this.wallet * getDepositRate(this.charms));
  }
  get depositQuote() {
    const need = Math.max(0, this.quota - this.paid);
    const mult = getDepositRate(this.charms);
    const credit = Math.min(need, this.credit);
    const spent = this.credit > need ? Math.ceil(need / mult) : this.wallet;
    return { credit, spent, remaining: this.wallet - spent, clears: need > 0 && credit === need };
  }
  get earlyTickets() {
    return (
      Math.max(0, 3 - this.completed - (this.phase === 'ready' ? 1 : 0)) *
      getEarlyTicketMult(this.charms)
    );
  }
  deposit() {
    if (
      this.station !== 'atm' ||
      !['choose', 'finalDeposit', 'ready'].includes(this.phase) ||
      !this.wallet
    )
      return;
    const { credit, spent } = this.depositQuote;
    if (credit <= 0) return;
    this.paid = cap(this.paid + credit);
    this.lifetimePaid = cap(this.lifetimePaid + credit);
    this.wallet = Math.max(0, this.wallet - spent);
    this.note = 'ATM 입금 +' + credit + ' C';
    this.announce(this.note);
    if (this.paid >= this.quota) {
      if (this.phase === 'ready') {
        this.station = 'slot';
        this.note = '완납 · 이 라운드 정산 후 계약 전화가 옵니다.';
      } else this.connectPhone();
    }
    this.notify();
  }
  private connectPhone() {
    const unused = Math.max(0, 3 - this.completed) * getEarlyTicketMult(this.charms);
    this.tickets += unused;
    // Update bestDeadline & check True Escape Skeleton Key condition!
    if (this.deadline + 1 > this.meta.bestDeadline) {
      this.meta = { ...this.meta, bestDeadline: this.deadline + 1 };
      saveMeta(this.meta);
    }
    if (this.deadline >= 7 && this.corpseCount >= 5 && !this.skeletonKeyReady) {
      this.skeletonKeyReady = true;
      this.note = '마스터키 완성! 탈출할 수 있습니다!';
    } else {
      this.note = '완납 · 조기 상환 보너스 티켓 +' + unused + '장';
    }
    this.announce(this.note);
    this.phase = 'ring';
    this.station = 'phone';
    this.elapsed = 0;
    this.offers = rollPhoneOffers(this.rng);
  }
  answer() {
    if (this.phase === 'ring') {
      this.phase = 'contract';
      this.elapsed = 0;
      this.notify();
    }
  }
  private addMarkRate(symbols: readonly SymbolId[], mark: SymbolMark, delta: number) {
    for (const s of symbols) {
      this.mods.symbolMarkRates[s][mark] = Math.min(
        0.85,
        (this.mods.symbolMarkRates[s][mark] ?? 0) + delta,
      );
    }
  }
  private applyOfferOnce(offer: PhoneOffer) {
    switch (offer.applyTag) {
      case 'cherry':
        this.mods.symbolWeightBonus.cherry += 30;
        this.mods.symbolValueBonus.cherry += 3;
        break;
      case 'clover':
        this.mods.symbolWeightBonus.clover += 28;
        this.mods.baseLuck += 2;
        break;
      case 'diamond_seven':
        this.mods.symbolValueBonus.diamond += 4;
        this.mods.symbolValueBonus.seven += 4;
        this.mods.symbolWeightBonus.diamond += 14;
        this.mods.symbolWeightBonus.seven += 10;
        break;
      case 'pattern_mult':
        this.mods.patternMult++;
        break;
      case 'harvest':
        for (const symbol of ['lemon', 'bell'] as const) {
          this.mods.symbolWeightBonus[symbol] += 20;
          this.mods.symbolValueBonus[symbol] += 3;
        }
        break;
      case 'symbol_mult':
        this.mods.symbolMult++;
        break;
      case 'luck':
        this.mods.baseLuck += 3;
        break;
      case 'tickets':
        this.tickets += 3;
        this.mods.ticketBonusPerRound++;
        break;
      case 'gamble':
        this.mods.gambleTicketBonus++;
        this.mods.deadlineLuck += 2;
        break;
      case 'curse_reversal':
        this.mods.sixChance += 0.03;
        this.mods.symbolMult += 1.5;
        this.mods.patternMult++;
        break;
      case 'sanctuary':
        this.mods.sixChance = Math.max(0.005, this.mods.sixChance - 0.015);
        this.mods.baseLuck++;
        this.tickets += 2;
        break;
      case 'devil_deal':
        this.mods.sixChance += 0.035;
        this.mods.baseLuck += 4;
        this.tickets += 4;
        break;
      case 'lemon_focus':
        this.mods.symbolWeightBonus.lemon += 28;
        this.mods.symbolValueBonus.lemon += 3;
        break;
      case 'bell_focus':
        this.mods.symbolWeightBonus.bell += 26;
        this.mods.symbolValueBonus.bell += 3;
        break;
      case 'treasure_focus':
        this.mods.symbolWeightBonus.treasure += 24;
        this.mods.symbolValueBonus.treasure += 4;
        break;
      case 'seven_focus':
        this.mods.symbolWeightBonus.seven += 16;
        this.mods.symbolValueBonus.seven += 5;
        break;
      case 'mark_gold':
        this.addMarkRate(['cherry', 'clover', 'lemon'], 'gold', 0.22);
        break;
      case 'mark_ticket':
        this.addMarkRate(['bell', 'treasure'], 'ticket', 0.25);
        break;
      case 'mark_battery':
        this.addMarkRate(ALL_SYMBOLS, 'battery', 0.16);
        break;
      case 'mark_echo':
        this.addMarkRate(['diamond', 'seven', 'bell'], 'echo', 0.2);
        break;
      case 'mark_ward':
        this.addMarkRate(ALL_SYMBOLS, 'ward', 0.18);
        break;
      case 'slot_expand':
        this.mods.maxSlotsBonus += 1;
        this.tickets += 1;
        break;
      case 'abyss_loan':
        this.mods.sixChance += 0.04;
        this.wallet = cap(this.wallet + Math.max(60, this.wallet));
        this.mods.quotaDiscount = Math.min(0.4, this.mods.quotaDiscount + 0.15);
        break;
      case 'soul_collateral':
        this.mods.sixChance += 0.04;
        this.mods.maxSlotsBonus += 2;
        this.tickets += 3;
        break;
      case 'whisper_999':
        this.mods.sixChance += 0.025;
        this.mods.nineReversalBonus = Math.min(0.7, this.mods.nineReversalBonus + 0.35);
        break;
    }
  }
  sign(id: string) {
    const offer = this.offers.find((o) => o.id === id);
    if (this.phase !== 'contract' || !offer) return;
    this.mods.deadlineLuck = 0;
    this.mods.quotaDiscount = 0;
    const repeats = getPhoneContractRepeats(this.charms);
    for (let i = 0; i < repeats; i++) {
      this.applyOfferOnce(offer);
    }
    this.deadline++;
    if (this.deadline >= 8) {
      this.endlessMode = true;
      if (!this.meta.endlessUnlocked) {
        this.meta = { ...this.meta, endlessUnlocked: true };
        saveMeta(this.meta);
      }
    }
    this.completed = 0;
    this.paid = 0;
    this.elapsed = 0;
    this.offers = [];
    this.phase = 'choose';
    this.station = 'slot';
    this.refreshShop();
    this.note = offer.title + (repeats > 1 ? ' ×2 체결!' : ' 체결');
    this.announce(this.note);
    this.notify();
  }
  private refreshShop() {
    this.stock = rollShopCharms(this.charms, this.rng, this.deadline).map((c) => c.id);
    this.price = 5;
    this.meta = recordDiscoveredCharms(this.meta, this.stock);
  }
  buy(id: string) {
    const cost = this.charmCost(id);
    if (
      !this.free ||
      this.station !== 'shop' ||
      !this.stock.includes(id) ||
      this.charms.length >= this.maxSlots ||
      this.tickets < cost
    )
      return;
    this.charms = [...this.charms, id];
    this.stock = this.stock.filter((c) => c !== id);
    this.tickets -= cost;
    this.meta = recordDiscoveredCharms(this.meta, [id]);
    this.note = CLOVER_CHARM_MAP[id].name + ' 구매 · 장착 완료';
    this.announce(this.note);
    this.notify();
  }
  sell(id: string) {
    if (!this.free || this.station !== 'shop' || !this.charms.includes(id) || this.armed) return;
    const hasVorago = this.charms.includes('vorago_idol');
    this.charms = this.charms.filter((c) => c !== id);
    delete this.charge[id];
    this.tickets++;
    if (hasVorago) {
      this.mods.patternMult += 0.6;
      this.announce('탐욕의 석상 발동 · 영구 패턴배수 +0.6!');
    }
    this.notify();
  }
  reroll() {
    if (!this.free || this.station !== 'shop') return;
    if (this.freeRerolls > 0) {
      this.freeRerolls--;
      this.stock = rollShopCharms(this.charms, this.rng, this.deadline).map((c) => c.id);
      this.meta = recordDiscoveredCharms(this.meta, this.stock);
      this.announce('담배갑 무료 리롤 사용!');
      this.notify();
      return;
    }
    if (this.wallet < this.price) return;
    this.wallet -= this.price;
    this.stock = rollShopCharms(this.charms, this.rng, this.deadline).map((c) => c.id);
    this.meta = recordDiscoveredCharms(this.meta, this.stock);
    this.price += 5;
    this.notify();
  }

  // === PHASE 2: DRAWERS, KEYS & TRUE ESCAPE ===
  claimDrawerKey() {
    if (!this.free || !this.drawerKeyReady) return;
    const nextUnlocked = Math.min(4, this.meta.unlockedDrawers + 1);
    this.keyClaimedThisRun = true;
    this.meta = { ...this.meta, unlockedDrawers: nextUnlocked };
    saveMeta(this.meta);
    this.note = `열쇠 금고 개방 · 서랍 #${nextUnlocked} 영구 해금!`;
    this.announce(this.note);
    this.notify();
  }

  stashToDrawer(charmId: string, slotIdx: number) {
    if (
      !this.free ||
      this.armed ||
      slotIdx < 0 ||
      slotIdx >= this.unlockedDrawers ||
      this.drawers[slotIdx] !== null ||
      !this.charms.includes(charmId)
    )
      return;
    this.charms = this.charms.filter((id) => id !== charmId);
    delete this.charge[charmId];
    this.drawers = this.drawers.map((v, i) => (i === slotIdx ? charmId : v));
    this.announce(`${CLOVER_CHARM_MAP[charmId].name} → 서랍 #${slotIdx + 1} 보관`);
    this.notify();
  }

  takeFromDrawer(slotIdx: number) {
    if (
      !this.free ||
      slotIdx < 0 ||
      slotIdx >= this.unlockedDrawers ||
      this.drawers[slotIdx] === null ||
      this.charms.length >= this.maxSlots
    )
      return;
    const id = this.drawers[slotIdx]!;
    this.drawers = this.drawers.map((v, i) => (i === slotIdx ? null : v));
    this.charms = [...this.charms, id];
    this.meta = recordDiscoveredCharms(this.meta, [id]);
    this.announce(`${CLOVER_CHARM_MAP[id].name} 장착 완료`);
    this.notify();
  }

  persistDrawersForNextRun() {
    this.meta = {
      ...this.meta,
      drawerSavedCharms: [...this.drawers],
      bestDeadline: Math.max(this.meta.bestDeadline, this.deadline),
    };
    saveMeta(this.meta);
  }

  triggerEscape() {
    if (!this.free || !this.skeletonKeyReady) return;
    this.meta = {
      ...this.meta,
      escapeCount: this.meta.escapeCount + 1,
      endlessUnlocked: true,
      bestDeadline: Math.max(this.meta.bestDeadline, this.deadline),
    };
    saveMeta(this.meta);
    this.phase = 'escape';
    this.station = 'exit';
    this.elapsed = 0;
    this.note = '마스터키 작동 · 출구 철문이 열립니다...';
    this.announce(this.note);
    this.notify();
  }

  continueEndless() {
    if (this.phase !== 'escaped') return;
    this.endlessMode = true;
    this.skeletonKeyReady = false;
    this.phase = 'choose';
    this.station = 'slot';
    this.note = 'ENDLESS MODE · 한계에 도전합니다!';
    this.announce(this.note);
    this.notify();
  }

  // === TRACK C: TOSS REWARDED AD HOOKS ===
  get canAdRevive() {
    return this.phase === 'over' && !this.adReviveUsed;
  }
  get canAdReroll() {
    return this.free && this.station === 'shop' && this.adRerollDeadline < this.deadline;
  }
  get canAdLuck() {
    return this.phase === 'choose' && this.station === 'slot' && this.adLuckDeadline < this.deadline;
  }

  reviveWithAd() {
    if (!this.canAdRevive) return;
    this.adReviveUsed = true;
    this.completed = 2; // Grants 1 final chance round (Round 3/3)
    this.mods.deadlineLuck += 2;
    this.phase = 'choose';
    this.station = 'slot';
    this.elapsed = 0;
    this.note = '기사회생! 마지막 1라운드 연장 (+Luck 2)';
    this.announce(this.note);
    this.notify();
  }

  grantAdReroll() {
    if (!this.canAdReroll) return;
    this.adRerollDeadline = this.deadline;
    this.stock = rollShopCharms(this.charms, this.rng, this.deadline).map((c) => c.id);
    this.meta = recordDiscoveredCharms(this.meta, this.stock);
    this.note = '광고 보상 · 진열장 무료 교체 완료!';
    this.announce(this.note);
    this.notify();
  }

  grantAdLuck() {
    if (!this.canAdLuck) return;
    this.adLuckDeadline = this.deadline;
    this.mods.deadlineLuck += 3;
    this.note = '광고 보상 · 이번 데드라인 Luck +3 적용!';
    this.announce(this.note);
    this.notify();
  }
}
