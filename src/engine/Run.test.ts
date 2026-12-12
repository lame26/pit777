import { describe, expect, it } from 'vitest';
import { CLOVER_CHARMS, CLOVER_PATTERNS, PHONE_OFFERS } from '../data/cloverData';
import type { SymbolId } from '../types/clover';
import {
  createInitialModifiers,
  evaluateBoard,
  getEffectiveStats,
  runCloverSpin,
  rollPhoneOffers,
} from './cloverEngine';
import { Run } from './Run';

const stats = getEffectiveStats(createInitialModifiers(), [], 0);
const ordinary: SymbolId[] = ['lemon', 'bell', 'diamond', 'clover', 'treasure', 'cherry'];
const ids = [
  'h3_0a',
  'v3_0',
  'd3_0',
  'h4_0l',
  'h5_0',
  'v_down',
  'v_up',
  'zig',
  'zag',
  'eye',
  'jackpot_all',
];
describe('pattern ownership and payouts', () => {
  it.each(ids)('%s pays exactly once and owns every smaller subset', (id) => {
    const shape = CLOVER_PATTERNS.find((p) => p.id === id)!;
    const grid = Array.from(
      { length: 15 },
      (_, i): SymbolId => (shape.indices.includes(i) ? 'seven' : ordinary[i % 6]),
    );
    const hits = evaluateBoard(grid, stats, []).filter((h) => h.symbolId === 'seven');
    expect(hits.map((h) => h.pattern.id)).toEqual([id]);
    expect(hits[0].payout).toBe(7 * shape.baseValue);
  });
  it('includes prism and megaphone in each payable four-factor formula', () => {
    const grid = Array.from(
      { length: 15 },
      (_, i): SymbolId => (i < 5 ? 'lemon' : i < 10 ? 'cherry' : 'seven'),
    );
    const charms = ['cloverpet', 'golden_horseshoe', 'prism_lens', 'megaphone'];
    const hits = evaluateBoard(
      grid,
      getEffectiveStats(createInitialModifiers(), charms, 3, 0, 3),
      charms,
    );
    expect(hits).toHaveLength(3);
    for (const h of hits) {
      expect(h.patternMult).toBe(30);
      expect(h.payout).toBe(Math.round(h.symbolValue * h.symbolMult * h.patternValue * h.patternMult));
    }
  });
  it('forces at least seven equal cells over varied random boards', () => {
    let seed = 45;
    const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const mods = { ...createInitialModifiers(), baseLuck: 7, sixChance: 0 };
    for (let i = 0; i < 100; i++) {
      const board = runCloverSpin(mods, [], 0, 0, 1, rng).grid;
      expect(Math.max(...board.map((s) => board.filter((v) => v === s).length))).toBeGreaterThanOrEqual(
        7,
      );
    }
    expect(new Set(CLOVER_CHARMS.map((c) => c.id)).size).toBeGreaterThanOrEqual(18);
  });
});
function settle(g: Run) {
  g.tick(5);
  while (g.phase === 'chain') g.tick(2);
}
describe('guarded run transitions', () => {
  it('preserves the wallet on 666, confiscates the pot and awards horns once', () => {
    const g = new Run(() => 0);
    g.mods.baseLuck = 15;
    g.wallet = 9;
    g.charms = ['devil_horns'];
    g.start(7);
    g.pot = 22;
    g.spin();
    g.spin();
    settle(g);
    expect([g.spins, g.pot, g.wallet, g.mods.symbolMult, g.tickets]).toEqual([6, 0, 9, 3, 5]);
  });
  it('consumes a bible once and reverses eligible curses into 999', () => {
    const g = new Run(() => 0);
    g.charms = ['holy_bible'];
    g.start(7);
    g.pot = 8;
    g.spin();
    settle(g);
    expect(g.charms).not.toContain('holy_bible');
    expect(g.pot).toBeGreaterThan(8);
    const old = g.pot;
    g.charms = ['nine_seal'];
    g.spin();
    settle(g);
    expect(g.pot).toBe(old * 2);
    expect(g.grid.slice(6, 9)).toEqual(['nine', 'nine', 'nine']);
  });
  it('charges each active independently, arms once and consumes it once', () => {
    const g = new Run(() => 0.4);
    g.charms = ['rabbit_foot', 'car_battery', 'loaded_dice'];
    g.start(7);
    for (let i = 0; i < 3; i++) {
      g.spin();
      settle(g);
    }
    expect(g.charged).toEqual(['rabbit_foot', 'loaded_dice']);
    g.arm();
    g.arm();
    expect([g.boostLuck, g.boostMult]).toEqual([8, 2]);
    g.spin();
    expect(g.armed).toBe(false);
    settle(g);
    expect(g.charged).toEqual(['car_battery']);
    g.arm();
    expect(g.boostMult).toBe(3);
  });
  it('settles after the last spin, credits the exact early bonus, and signs once', () => {
    const g = new Run(() => 0.4);
    g.start(3);
    g.wallet = 100;
    for (let i = 0; i < 3; i++) {
      g.spin();
      settle(g);
    }
    expect(g.completed).toBe(1);
    expect(g.tickets).toBe(5);
    expect(g.pot).toBe(0);
    expect(g.wallet).toBeGreaterThan(100);
    g.go('atm');
    g.deposit();
    g.deposit();
    expect(g.phase).toBe('ring');
    expect(g.tickets).toBe(7);
    g.answer();
    const id = g.offers[1].id;
    g.sign(id);
    const signed = JSON.stringify(g.mods);
    g.sign(id);
    expect(JSON.stringify(g.mods)).toBe(signed);
    expect([g.deadline, g.quota, g.round, g.phase]).toEqual([2, 220, 1, 'choose']);
  });
  it('keeps unbanked pot at risk when prior wallet credit clears the debt mid-round', () => {
    const g = new Run(() => 0);
    g.start(3);
    g.wallet = 75;
    g.pot = 7;
    g.go('atm');
    g.deposit();
    expect([g.phase, g.spins, g.pot, g.wallet]).toEqual(['ready', 3, 7, 0]);
    for (let i = 0; i < 3; i++) {
      g.spin();
      settle(g);
    }
    expect([g.phase, g.completed, g.wallet, g.tickets]).toEqual(['ring', 1, 0, 7]);
  });
  it('requires final ATM deposit when credit including chip interest covers the target', () => {
    const g = new Run(() => 0);
    g.completed = 2;
    g.charms = ['atm_chip'];
    g.wallet = 63;
    g.start(3);
    for (let i = 0; i < 3; i++) {
      g.spin();
      settle(g);
    }
    expect(g.phase).toBe('finalDeposit');
    expect(g.station).toBe('atm');
    expect(g.paid).toBe(0);
    g.deposit();
    expect(g.paid).toBe(75);
    expect(g.phase).toBe('ring');
  });
  it('opens the floor on the third missed round and rejects further input', () => {
    const g = new Run(() => 0);
    for (let r = 0; r < 3; r++) {
      g.start(3);
      for (let i = 0; i < 3; i++) {
        g.spin();
        settle(g);
      }
    }
    expect(g.phase).toBe('fall');
    g.go('shop');
    g.start(3);
    expect(g.station).toBe('slot');
    g.tick(1.59);
    expect(g.station).toBe('slot');
    g.tick(0.02);
    expect(g.station).toBe('floor');
    g.tick(2.98);
    expect(g.phase).toBe('fall');
    g.tick(0.011);
    expect(g.phase).toBe('over');
    expect(g.station).toBe('floor');
  });
  it('rejects duplicate purchases, full loadouts, repeated sales and unaffordable rerolls', () => {
    const g = new Run(() => 0.4);
    g.go('shop');
    g.buy('rabbit_foot');
    g.buy('rabbit_foot');
    expect(g.charms).toEqual(['rabbit_foot']);
    expect(g.tickets).toBe(0);
    const stock = g.stock;
    g.reroll();
    expect(g.stock).toBe(stock);
    g.sell('rabbit_foot');
    g.sell('rabbit_foot');
    expect(g.tickets).toBe(1);
    g.charms = CLOVER_CHARMS.slice(0, 6).map((c) => c.id);
    g.tickets = 12;
    g.buy(g.stock[0]);
    expect(g.charms.length).toBe(6);
    expect(g.tickets).toBe(12);
  });
});

function seeded(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
describe('deadline economy', () => {
  it.each([
    [false, 15, 95, 35],
    [true, 15, 95, 45],
    [true, 0, 90, 27],
    [true, 6, 80, 22],
  ] as const)('preserves surplus with chip=%s, paid=%i, wallet=%i', (chip, paid, wallet, left) => {
    const g = new Run();
    g.paid = paid;
    g.lifetimePaid = paid;
    g.wallet = wallet;
    g.charms = chip ? ['atm_chip'] : [];
    g.go('atm');
    expect(g.depositQuote.remaining).toBe(left);
    g.deposit();
    expect([g.wallet, g.paid, g.lifetimePaid]).toEqual([left, 75, 75]);
    g.answer();
    g.sign(g.offers.find((o) => !o.isDevil)!.id);
    expect(g.wallet).toBe(left);
  });
  it('keeps stock and reroll cost across rounds, refreshes once upon signing', () => {
    const g = new Run(seeded(12));
    g.wallet = 100;
    g.go('shop');
    g.reroll();
    const stock = g.stock;
    expect(g.price).toBe(10);
    g.go('slot');
    for (let r = 0; r < 2; r++) {
      g.start(3);
      for (let i = 0; i < 3; i++) {
        g.spin();
        settle(g);
      }
      expect(g.stock).toBe(stock);
      expect(g.price).toBe(10);
    }
    g.go('atm');
    g.deposit();
    g.answer();
    expect(g.stock).toBe(stock);
    g.sign(g.offers[0].id);
    expect(g.stock).not.toBe(stock);
    expect(g.price).toBe(5);
  });
  it.each([1, 3])('pays the 999 floor even on an empty pot (deadline %i)', (deadline) => {
    const g = new Run(() => 0);
    g.deadline = deadline;
    g.charms = ['nine_seal'];
    g.start(7);
    g.spin();
    settle(g);
    expect(g.pot).toBe(Math.max(15, Math.round(g.quota * 0.25)));
  });
  it('counts a skipped hit exactly once and expires notices during idle play', () => {
    const g = new Run(() => 0.4);
    g.start(7);
    g.spin();
    g.tick(5);
    const amount = g.pot;
    g.skipHit();
    g.skipHit();
    g.tick(0.01);
    expect([g.phase, g.pot, g.spins]).toEqual(['ready', amount, 6]);
    g.go('shop');
    g.buy('rabbit_foot');
    g.tick(2.19);
    expect(g.notice).toContain('구매');
    g.tick(0.02);
    expect(g.notice).toBe('');
  });
  it('clears 75C without charms in at least 90% of 2000 seeded 7×3 runs', () => {
    const rng = seeded(421);
    let cleared = 0;
    for (let i = 0; i < 2000; i++) {
      const g = new Run(rng);
      expect(g.mods.baseLuck).toBe(4);
      for (let r = 0; r < 3; r++) {
        g.start(7);
        for (let k = 0; k < 7; k++) {
          g.spin();
          settle(g);
        }
        if (g.wallet >= 75) {
          g.go('atm');
          g.deposit();
          if (g.phase === 'ring') cleared++;
          break;
        }
      }
    }
    console.info('Deadline 1 clears:', cleared, '/ 2000');
    expect(cleared / 2000).toBeGreaterThanOrEqual(0.9);
  });
});
describe('phone contracts', () => {
  it('can deal every offer into every position, with three distinct offers and a standard contract', () => {
    const rng = seeded(17),
      seen = Array.from({ length: 3 }, () => new Set<string>());
    expect(PHONE_OFFERS.length).toBeGreaterThanOrEqual(12);
    for (let i = 0; i < 500; i++) {
      const draw = rollPhoneOffers(rng);
      expect(new Set(draw.map((o) => o.id)).size).toBe(3);
      expect(draw.some((o) => !o.isDevil)).toBe(true);
      draw.forEach((o, k) => seen[k].add(o.id));
    }
    for (const slot of seen) expect(slot.size).toBe(PHONE_OFFERS.length);
  });
  it.each(PHONE_OFFERS)('applies $title as described', (offer) => {
    const g = new Run(seeded(88));
    g.phase = 'contract';
    g.offers = [offer];
    g.sign(offer.id);
    const m = g.mods,
      w = m.symbolWeightBonus,
      v = m.symbolValueBonus;
    switch (offer.applyTag) {
      case 'cherry':
        expect([w.cherry, v.cherry]).toEqual([30, 3]);
        break;
      case 'clover':
        expect([w.clover, m.baseLuck]).toEqual([28, 6]);
        break;
      case 'harvest':
        expect([w.lemon, w.bell, v.lemon, v.bell]).toEqual([20, 20, 3, 3]);
        break;
      case 'diamond_seven':
        expect([w.diamond, w.seven, v.diamond, v.seven]).toEqual([14, 10, 4, 4]);
        break;
      case 'pattern_mult':
        expect(m.patternMult).toBe(2);
        break;
      case 'symbol_mult':
        expect(m.symbolMult).toBe(2);
        break;
      case 'luck':
        expect(m.baseLuck).toBe(7);
        break;
      case 'tickets':
        expect([m.ticketBonusPerRound, g.tickets]).toEqual([1, 6]);
        g.start(3);
        for (let i = 0; i < 3; i++) {
          g.spin();
          settle(g);
        }
        expect(g.tickets).toBe(9);
        break;
      case 'gamble':
        expect(getEffectiveStats(m, [], 0).luck).toBe(6);
        g.start(3);
        expect(g.reward).toBe(3);
        g.phase = 'contract';
        g.offers = [PHONE_OFFERS[0]];
        g.sign(g.offers[0].id);
        expect(getEffectiveStats(m, [], 0).luck).toBe(4);
        g.start(7);
        expect(g.reward).toBe(1);
        expect(m.gambleTicketBonus).toBe(1);
        break;
      case 'devil_deal':
        expect(m.sixChance).toBeCloseTo(0.055);
        expect([m.baseLuck, g.tickets]).toEqual([8, 7]);
        break;
      case 'curse_reversal':
        expect(m.sixChance).toBeCloseTo(0.05);
        expect([m.symbolMult, m.patternMult]).toEqual([2.5, 2]);
        break;
      case 'sanctuary':
        expect(m.sixChance).toBeCloseTo(0.005);
        expect([m.baseLuck, g.tickets]).toEqual([5, 5]);
        g.phase = 'contract';
        g.offers = [offer];
        g.sign(offer.id);
        expect(m.sixChance).toBe(0.005);
        break;
    }
  });
});
