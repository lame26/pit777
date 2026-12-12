import {
  CLOVER_CHARMS,
  CLOVER_PATTERNS,
  CLOVER_SYMBOLS,
  CLOVER_SYMBOL_MAP,
  CORPSE_CHARMS,
  PHONE_OFFERS,
} from '../data/cloverData';
import type {
  CellSymbol,
  CharmDef,
  PatternHit,
  PhoneOffer,
  RunModifiers,
  SpinOutcome,
  SymbolId,
  SymbolMark,
} from '../types/clover';
import { CHARM_HOOKS } from './charmRegistry';

export const GRID_COLS = 5;
export const GRID_ROWS = 3;
export const GRID_SIZE = 15;

const ALL_SYMBOLS: readonly SymbolId[] = [
  'lemon',
  'cherry',
  'clover',
  'bell',
  'diamond',
  'treasure',
  'seven',
];

const ALL_MARKS: readonly SymbolMark[] = ['gold', 'ticket', 'battery', 'echo', 'ward'];

export interface SpinContextOptions {
  wallet?: number;
  deadline?: number;
  isGambleRound?: boolean;
  isLastSpin?: boolean;
  forceHighestSymbol?: boolean;
  overclockEcho?: boolean;
  shadowBookRemaining?: number;
}

export function createInitialModifiers(): RunModifiers {
  return {
    symbolValueBonus: {
      lemon: 0,
      cherry: 0,
      clover: 0,
      bell: 0,
      diamond: 0,
      treasure: 0,
      seven: 0,
    },
    symbolWeightBonus: {
      lemon: 0,
      cherry: 0,
      clover: 0,
      bell: 0,
      diamond: 0,
      treasure: 0,
      seven: 0,
    },
    symbolMarkRates: {
      lemon: {},
      cherry: {},
      clover: {},
      bell: {},
      diamond: {},
      treasure: {},
      seven: {},
    },
    symbolMult: 1,
    patternMult: 1,
    baseLuck: 4, // 초반부터 3~4연속 패턴이 시원하게 붙는 기본 행운
    sixChance: 0.02, // 2% 기본 666 확률
    ticketBonusPerRound: 0,
    gambleTicketBonus: 0,
    deadlineLuck: 0,
    maxSlotsBonus: 0,
    quotaDiscount: 0,
    nineReversalBonus: 0,
  };
}

export function getEffectiveStats(
  mods: RunModifiers,
  charmIds: string[],
  tickets: number,
  activeLuckBoost = 0,
  activePatternMult = 1,
  wallet = 0,
  isGambleRound = false,
) {
  const weights = {} as Record<SymbolId, number>;
  const values = {} as Record<SymbolId, number>;
  const markRates = {} as Record<SymbolId, Partial<Record<SymbolMark, number>>>;

  for (const id of ALL_SYMBOLS) {
    weights[id] = CLOVER_SYMBOL_MAP[id].baseWeight + (mods.symbolWeightBonus[id] || 0);
    values[id] = CLOVER_SYMBOL_MAP[id].baseValue + (mods.symbolValueBonus[id] || 0);
    markRates[id] = { ...(mods.symbolMarkRates?.[id] ?? {}) };
  }

  const ctx = {
    weights,
    values,
    markRates,
    luck: mods.baseLuck + mods.deadlineLuck + activeLuckBoost,
    symbolMult: mods.symbolMult,
    patternMult: mods.patternMult,
    sixChance: mods.sixChance,
    tickets,
    wallet,
    charmCount: charmIds.length,
    isGambleRound,
  };

  for (const id of charmIds) {
    CHARM_HOOKS[id]?.modifyStats?.(ctx);
  }

  return {
    weights: ctx.weights,
    values: ctx.values,
    markRates: ctx.markRates,
    luck: ctx.luck,
    symbolMult: ctx.symbolMult,
    patternMult: ctx.patternMult * activePatternMult,
    sixChance: Math.min(1, Math.max(0, ctx.sixChance)),
  };
}

function pickWeightedSymbol(weights: Record<SymbolId, number>, rng: () => number): SymbolId {
  const total = CLOVER_SYMBOLS.reduce((sum, s) => sum + Math.max(1, weights[s.id]), 0);
  let r = rng() * total;
  for (const s of CLOVER_SYMBOLS) {
    r -= Math.max(1, weights[s.id]);
    if (r <= 0) return s.id;
  }
  return 'lemon';
}

function rollCellMark(
  sym: SymbolId,
  markRates: Record<SymbolId, Partial<Record<SymbolMark, number>>>,
  deadline: number,
  rng: () => number,
): SymbolMark | null {
  const rates = markRates[sym] ?? {};
  // Roll explicit mark rates first
  for (const m of ALL_MARKS) {
    const p = rates[m] ?? 0;
    if (p > 0 && rng() < p) return m;
  }
  // Baseline DL3+ mark discovery chance (4% per cell across the 5 marks)
  if (deadline >= 3 && rng() < 0.04) {
    return ALL_MARKS[Math.floor(rng() * ALL_MARKS.length)];
  }
  return null;
}

/**
 * CloverPit 핵심 스핀 엔진:
 * 1) 보드 생성 + 심볼 마크 각인 (성소 마크가 666 확률 억제)
 * 2) 666 확률 체크 (심연의 눈 / 999 역전 / 성경책 정화)
 * 3) Luck 스탯만큼 강제로 동일 심볼(포커스 심볼)을 패턴 트랙에 매칭
 * 4) 11대 패턴 탐지 + 50종 부적 훅 + 마크 효과(황금/티켓/배터리/메아리/성소) 정산
 */
export function runCloverSpin(
  mods: RunModifiers,
  charmIds: string[],
  tickets: number,
  activeLuckBoost = 0,
  activePatternMult = 1,
  rng: () => number = Math.random,
  options: SpinContextOptions = {},
): SpinOutcome {
  const has = (id: string) => charmIds.includes(id);
  const wallet = options.wallet ?? 0;
  const deadline = options.deadline ?? 1;
  const isGambleRound = options.isGambleRound ?? false;
  const stats = getEffectiveStats(
    mods,
    charmIds,
    tickets,
    activeLuckBoost,
    activePatternMult,
    wallet,
    isGambleRound,
  );

  // Pre-roll base grid & marks so ward marks can suppress 666 chance
  const grid: SymbolId[] = Array.from({ length: GRID_SIZE }, () =>
    pickWeightedSymbol(stats.weights, rng),
  );
  const marks: (SymbolMark | null)[] = grid.map((sym) =>
    rollCellMark(sym, stats.markRates, deadline, rng),
  );

  const wardCount = marks.filter((m) => m === 'ward').length;
  const effectiveSixChance = stats.sixChance * Math.pow(0.8, wardCount);

  // 1) 666 저주 판정
  const rolled666 = rng() < effectiveSixChance;
  const abyssEyeForced = rolled666 && has('abyss_eye') && rng() < 0.3;
  const nineChance = Math.min(0.85, (has('nine_seal') ? 0.5 : 0) + (mods.nineReversalBonus || 0));
  const reversed = rolled666 && !abyssEyeForced && nineChance > 0 && rng() < nineChance;

  if (rolled666 && !abyssEyeForced && (reversed || !has('holy_bible'))) {
    const cursedGrid: CellSymbol[] = [...grid];
    cursedGrid[6] = cursedGrid[7] = cursedGrid[8] = reversed ? 'nine' : 'six';
    const cursedMarks = [...marks];
    cursedMarks[6] = cursedMarks[7] = cursedMarks[8] = null;
    return {
      grid: cursedGrid,
      marks: cursedMarks,
      is666: !reversed,
      is999: reversed,
      blocked666ByBible: false,
      hits: [],
      totalPayout: 0,
      devilTriggerBonus: has('devil_horns') ? 2 : 0,
      bonusTickets: reversed && has('sulfur_censer') ? 2 : 0,
      bonusPatternMult: reversed && has('sulfur_censer') ? 1.5 : 0,
    };
  }

  // 2) Luck 강제 매칭 또는 심연의 눈 강제 EYE 패턴
  if (abyssEyeForced) {
    const eyeSym = pickWeightedSymbol(stats.weights, rng);
    for (const idx of [1, 2, 3, 5, 9, 11, 12, 13]) {
      grid[idx] = eyeSym;
    }
  } else {
    const clampedLuck = Math.max(0, Math.min(15, Math.floor(stats.luck)));
    if (clampedLuck >= 2) {
      let luckySym = pickWeightedSymbol(stats.weights, rng);
      if (options.forceHighestSymbol) {
        luckySym = ALL_SYMBOLS.reduce((best, s) =>
          stats.values[s] > stats.values[best] ? s : best,
        );
      }
      if (clampedLuck >= 15) {
        for (let i = 0; i < GRID_SIZE; i++) grid[i] = luckySym;
      } else {
        const patternTracks = [
          [5, 6, 7, 8, 9, 2, 12, 0, 4, 10, 14, 1, 3, 11, 13],
          [0, 1, 2, 3, 4, 6, 7, 8, 12, 5, 9, 10, 14, 11, 13],
          [10, 11, 12, 13, 14, 6, 7, 8, 2, 5, 9, 0, 4, 1, 3],
          [0, 6, 12, 8, 4, 7, 2, 5, 9, 1, 3, 10, 14, 11, 13],
          [10, 6, 2, 8, 14, 7, 12, 5, 9, 0, 4, 1, 3, 11, 13],
        ];
        const track = patternTracks[Math.floor(rng() * patternTracks.length)];
        const forceCount = Math.min(GRID_SIZE, clampedLuck);
        const pool = [...track];
        if (forceCount <= 4 && rng() < 0.28) {
          [pool[2], pool[9]] = [pool[9], pool[2]];
        }
        for (let i = 0; i < forceCount; i++) {
          grid[pool[i]] = luckySym;
        }
      }
    }
  }

  // Re-roll marks for cells whose symbol changed under Luck/EYE
  const finalMarks: (SymbolMark | null)[] = grid.map((sym, i) =>
    marks[i] ?? rollCellMark(sym, stats.markRates, deadline, rng),
  );

  const evalResult = evaluateBoardDetailed(grid, stats, charmIds, finalMarks, options, rng);
  return {
    grid,
    marks: finalMarks,
    hits: evalResult.hits,
    is666: false,
    blocked666ByBible: rolled666 && !abyssEyeForced,
    totalPayout: evalResult.hits.reduce((sum, h) => sum + h.payout, 0),
    bonusTickets: evalResult.bonusTickets,
    bonusSpins: evalResult.bonusSpins,
    bonusBatteryCharge: evalResult.bonusBatteryCharge,
    bonusSymbolMult: evalResult.bonusSymbolMult,
  };
}

export function evaluateBoard(
  grid: SymbolId[],
  stats: ReturnType<typeof getEffectiveStats>,
  charmIds: string[],
  marks: (SymbolMark | null)[] = [],
  options: SpinContextOptions = {},
  rng: () => number = Math.random,
): PatternHit[] {
  return evaluateBoardDetailed(grid, stats, charmIds, marks, options, rng).hits;
}

function evaluateBoardDetailed(
  grid: SymbolId[],
  stats: ReturnType<typeof getEffectiveStats>,
  charmIds: string[],
  marks: (SymbolMark | null)[],
  options: SpinContextOptions,
  rng: () => number,
) {
  const matches = CLOVER_PATTERNS.filter((p) => p.indices.every((i) => grid[i] === grid[p.indices[0]]));
  // A larger pattern owns its subsets. Intersecting independent lines still chain.
  const distinct = matches.filter(
    (p) =>
      !matches.some(
        (q) => q.indices.length > p.indices.length && p.indices.every((i) => q.indices.includes(i)),
      ),
  );

  const allHitSymbols = new Set<SymbolId>(distinct.map((p) => grid[p.indices[0]]));
  const finalHits: PatternHit[] = [];
  let bonusTickets = 0;
  let bonusSpins = 0;
  let bonusBatteryCharge = 0;
  let bonusSymbolMult = 0;
  let shadowLeft = options.shadowBookRemaining ?? 2;

  distinct.forEach((pattern, idx) => {
    const symbolId = grid[pattern.indices[0]];
    const hitMarks = pattern.indices
      .map((i) => marks[i])
      .filter((m): m is SymbolMark => m !== null && m !== undefined);

    const goldCount = hitMarks.filter((m) => m === 'gold').length;
    const ticketCount = hitMarks.filter((m) => m === 'ticket').length;
    const batteryCount = hitMarks.filter((m) => m === 'battery').length;
    const wardHitCount = hitMarks.filter((m) => m === 'ward').length;
    const hasEchoMark = hitMarks.includes('echo');

    let patternMult = stats.patternMult;
    let symbolMult = stats.symbolMult + wardHitCount * 0.5;
    let multFactor = goldCount > 0 ? Math.pow(2, goldCount) : 1;
    let forceEcho = hasEchoMark || Boolean(options.overclockEcho);
    let hitTicketDrop = ticketCount;

    const baseHit: PatternHit = {
      pattern,
      symbolId,
      symbolValue: stats.values[symbolId],
      symbolMult,
      patternValue: pattern.baseValue,
      patternMult,
      payout: 0,
      marks: hitMarks.length ? Array.from(new Set(hitMarks)) : undefined,
    };

    for (const charmId of charmIds) {
      const res = CHARM_HOOKS[charmId]?.modifyHit?.({
        hit: baseHit,
        hitIndex: idx,
        totalHits: distinct.length,
        allHitSymbols,
        isLastSpin: Boolean(options.isLastSpin),
        charmIds,
        rng,
      });
      if (!res) continue;
      if (res.addPatternMult) patternMult += res.addPatternMult;
      if (res.multFactor) multFactor *= res.multFactor;
      if (res.forceEcho) forceEcho = true;
      if (res.ticketDrop) hitTicketDrop += res.ticketDrop;
      if (res.permanentSymbolMult) bonusSymbolMult += res.permanentSymbolMult;
    }

    if (
      charmIds.includes('shadow_book') &&
      pattern.baseValue >= 2 &&
      shadowLeft > 0
    ) {
      bonusSpins++;
      shadowLeft--;
    }

    const finalPatternMult = patternMult * multFactor;
    const payout = Math.round(
      stats.values[symbolId] * symbolMult * pattern.baseValue * finalPatternMult,
    );

    const resolvedHit: PatternHit = {
      ...baseHit,
      symbolMult,
      patternMult: finalPatternMult,
      payout,
      ticketDrop: hitTicketDrop > 0 ? hitTicketDrop : undefined,
      batteryCharge: batteryCount > 0 ? batteryCount : undefined,
    };

    finalHits.push(resolvedHit);
    bonusTickets += hitTicketDrop;
    bonusBatteryCharge += batteryCount;

    if (forceEcho) {
      finalHits.push({
        ...resolvedHit,
        isEcho: true,
        ticketDrop: undefined,
        batteryCharge: undefined,
      });
    }
  });

  return {
    hits: finalHits,
    bonusTickets,
    bonusSpins,
    bonusBatteryCharge,
    bonusSymbolMult,
  };
}

export function rollShopCharms(
  ownedCharmIds: string[],
  rng: () => number = Math.random,
  deadline = 1,
): CharmDef[] {
  const skull = CORPSE_CHARMS.find((c) => c.id === 'corpse_skull');
  const source =
    deadline >= 3 && skull && !ownedCharmIds.includes(skull.id)
      ? [...CLOVER_CHARMS, skull]
      : CLOVER_CHARMS;
  const pool = source.filter(
    (c) => !ownedCharmIds.includes(c.id) && (c.minDeadline ?? 1) <= deadline,
  );
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 4);
}

export function rollPhoneOffers(rng: () => number = Math.random): PhoneOffer[] {
  const pool = [...PHONE_OFFERS];
  // Draw three without replacement. Reserve the last draw for a standard contract
  // if both previous draws were devil deals.
  const offers: PhoneOffer[] = [];
  while (offers.length < 3) {
    const eligible =
      offers.length === 2 && offers.every((o) => o.isDevil) ? pool.filter((o) => !o.isDevil) : pool;
    const offer = eligible[Math.floor(rng() * eligible.length)];
    offers.push(offer);
    pool.splice(pool.indexOf(offer), 1);
  }
  return offers;
}
