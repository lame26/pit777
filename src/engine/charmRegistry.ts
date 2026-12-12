import { CLOVER_CHARM_MAP } from '../data/cloverData';
import type { PatternHit, RunModifiers, SymbolId, SymbolMark } from '../types/clover';

export interface StatModifierContext {
  weights: Record<SymbolId, number>;
  values: Record<SymbolId, number>;
  markRates: Record<SymbolId, Partial<Record<SymbolMark, number>>>;
  luck: number;
  symbolMult: number;
  patternMult: number;
  sixChance: number;
  tickets: number;
  wallet: number;
  charmCount: number;
  isGambleRound: boolean;
}

export interface HitModifierContext {
  hit: PatternHit;
  hitIndex: number;
  totalHits: number;
  allHitSymbols: Set<SymbolId>;
  isLastSpin: boolean;
  charmIds: string[];
  rng: () => number;
}

export interface CharmHook {
  modifyStats?: (ctx: StatModifierContext) => void;
  modifyHit?: (ctx: HitModifierContext) => {
    multFactor?: number;
    addPatternMult?: number;
    forceEcho?: boolean;
    ticketDrop?: number;
    permanentSymbolMult?: number;
  };
}

const addMark = (
  rates: Record<SymbolId, Partial<Record<SymbolMark, number>>>,
  sym: SymbolId,
  mark: SymbolMark,
  delta: number,
) => {
  rates[sym][mark] = Math.min(0.85, (rates[sym][mark] ?? 0) + delta);
};

/**
 * Hook-based Charm Registry (50 charms supported cleanly without giant if-chains).
 * Only charms with stat/hit hooks need entries here; round/active/economy hooks
 * use the exported helper functions below.
 */
export const CHARM_HOOKS: Record<string, CharmHook> = {
  // Original 18 charms
  red_pepper: {
    modifyStats: (ctx) => {
      ctx.luck += 3;
    },
  },
  cherry_photo: {
    modifyStats: (ctx) => {
      ctx.weights.cherry += 26;
      ctx.values.cherry += 2;
    },
  },
  clover_photo: {
    modifyStats: (ctx) => {
      ctx.weights.clover += 24;
      ctx.values.clover += 2;
    },
  },
  lemon_stamp: {
    modifyStats: (ctx) => {
      ctx.weights.lemon += 22;
      ctx.values.lemon += 2;
    },
  },
  bell_key: {
    modifyStats: (ctx) => {
      ctx.weights.bell += 20;
      ctx.values.bell += 3;
    },
  },
  diamond_loupe: {
    modifyStats: (ctx) => {
      ctx.weights.diamond += 18;
      ctx.values.diamond += 4;
    },
  },
  lucky_seven_ring: {
    modifyStats: (ctx) => {
      ctx.weights.seven += 14;
      ctx.values.seven += 6;
    },
  },
  cloverpet: {
    modifyStats: (ctx) => {
      ctx.patternMult += ctx.tickets * 0.5;
    },
  },
  golden_horseshoe: {
    modifyStats: (ctx) => {
      ctx.symbolMult += 1;
    },
  },
  devil_horns: {
    modifyStats: (ctx) => {
      ctx.sixChance += 0.03;
    },
  },
  prism_lens: {
    modifyHit: ({ hit }) => (hit.pattern.baseValue >= 2 ? { multFactor: 2 } : {}),
  },
  megaphone: {
    modifyHit: ({ totalHits }) => (totalHits >= 3 ? { multFactor: 2 } : {}),
  },

  // Phase 1 Expansion (+32 new charms)
  golden_cherry: {
    modifyStats: (ctx) => {
      ctx.values.cherry += 3;
      addMark(ctx.markRates, 'cherry', 'gold', 0.35);
    },
  },
  clover_crown: {
    modifyHit: ({ hit }) => (hit.symbolId === 'clover' ? { addPatternMult: 1 } : {}),
  },
  fruit_basket: {
    modifyHit: ({ allHitSymbols }) =>
      allHitSymbols.has('lemon') && allHitSymbols.has('cherry') ? { multFactor: 2 } : {},
  },
  treasure_map: {
    modifyStats: (ctx) => {
      ctx.weights.treasure += 18;
    },
    modifyHit: ({ hit, rng }) =>
      hit.symbolId === 'treasure' && rng() < 0.5 ? { ticketDrop: 1 } : {},
  },
  diamond_mine: {
    modifyStats: (ctx) => {
      ctx.values.diamond += 5;
      addMark(ctx.markRates, 'diamond', 'echo', 0.3);
    },
  },
  seven_altar: {
    modifyHit: ({ hit }) => (hit.symbolId === 'seven' ? { permanentSymbolMult: 0.5 } : {}),
  },
  last_spring: {
    modifyHit: ({ isLastSpin }) => (isLastSpin ? { multFactor: 2.5 } : {}),
  },
  chain_pendulum: {
    modifyHit: ({ hitIndex }) => (hitIndex >= 1 ? { addPatternMult: hitIndex * 0.5 } : {}),
  },
  echo_bell: {
    modifyHit: ({ hit }) => (hit.symbolId === 'bell' ? { forceEcho: true } : {}),
  },
  ticket_puncher: {
    modifyHit: ({ hit }) => (hit.pattern.tier === 'mega' ? { ticketDrop: 1 } : {}),
  },
  lost_dollar: {
    modifyStats: (ctx) => {
      ctx.symbolMult += Math.min(6, Math.floor(ctx.wallet / 50) * 0.15);
    },
  },
  baphomet_bust: {
    modifyStats: (ctx) => {
      for (const sym of Object.keys(ctx.values) as SymbolId[]) {
        ctx.values[sym] += ctx.charmCount;
      }
    },
  },
  rusty_scale: {
    modifyStats: (ctx) => {
      if (ctx.isGambleRound) ctx.luck += 3;
    },
  },
  blood_cross: {
    modifyStats: (ctx) => {
      ctx.sixChance += 0.04;
      ctx.symbolMult += 1.5;
    },
  },
  abyss_eye: {
    modifyHit: ({ hit }) => (hit.pattern.id === 'eye' ? { multFactor: 2.5 } : {}),
  },
};

export function getMaxCharmSlots(charmIds: string[], mods: RunModifiers): number {
  let slots = 6 + (mods.maxSlotsBonus || 0);
  for (const id of charmIds) {
    slots += CLOVER_CHARM_MAP[id]?.slotBonus ?? 0;
  }
  return Math.min(10, slots);
}

export function getCharmCost(id: string, ownedCharmIds: string[]): number {
  const base = CLOVER_CHARM_MAP[id]?.cost ?? 2;
  const discount = ownedCharmIds.includes('black_card') ? 1 : 0;
  return Math.max(1, base - discount);
}

export function getDepositRate(charmIds: string[]): number {
  let rate = 1;
  if (charmIds.includes('atm_chip')) rate += 0.2;
  if (charmIds.includes('briefcase')) rate += 0.1;
  return rate;
}

export function getEarlyTicketMult(charmIds: string[]): number {
  return charmIds.includes('briefcase') ? 2 : 1;
}

export function getRoundSpinBonus(charmIds: string[]): number {
  return charmIds.includes('cat_food') ? 2 : 0;
}

export function getPhoneContractRepeats(charmIds: string[]): number {
  return charmIds.includes('megaphone_pro') ? 2 : 1;
}
