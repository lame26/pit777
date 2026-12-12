import { describe, expect, it } from 'vitest';
import { CLOVER_CHARMS, CLOVER_CHARM_MAP, PHONE_OFFERS } from '../data/cloverData';
import {
  getCharmCost,
  getDepositRate,
  getEarlyTicketMult,
  getMaxCharmSlots,
} from './charmRegistry';
import {
  createInitialModifiers,
  evaluateBoard,
  getEffectiveStats,
  rollShopCharms,
  runCloverSpin,
} from './cloverEngine';
import { Run } from './Run';
import type { SymbolId, SymbolMark } from '../types/clover';

describe('Phase 1 Expansion — 50 Charms, 22+ Contracts & Symbol Marks', () => {
  it('has 50 unique charms and at least 22 unique phone offers', () => {
    expect(CLOVER_CHARMS.length).toBe(50);
    expect(new Set(CLOVER_CHARMS.map((c) => c.id)).size).toBe(50);
    expect(PHONE_OFFERS.length).toBeGreaterThanOrEqual(22);
    expect(new Set(PHONE_OFFERS.map((o) => o.id)).size).toBe(PHONE_OFFERS.length);
  });

  it('gates shop pool by deadline (DL1 vs DL3 vs DL4)', () => {
    for (let i = 0; i < 30; i++) {
      const dl1 = rollShopCharms([], Math.random, 1);
      expect(dl1.every((c) => (c.minDeadline ?? 1) <= 1)).toBe(true);
    }
    const dl3All = CLOVER_CHARMS.filter((c) => (c.minDeadline ?? 1) <= 3);
    const dl1All = CLOVER_CHARMS.filter((c) => (c.minDeadline ?? 1) <= 1);
    expect(dl3All.length).toBeGreaterThan(dl1All.length + 15);
    expect(CLOVER_CHARMS.some((c) => (c.minDeadline ?? 1) === 4)).toBe(true);
  });

  it('expands charm slots via cardboard_house, property_deed, and phone contracts up to 10', () => {
    const mods = createInitialModifiers();
    expect(getMaxCharmSlots([], mods)).toBe(6);
    expect(getMaxCharmSlots(['cardboard_house'], mods)).toBe(7);
    expect(getMaxCharmSlots(['cardboard_house', 'property_deed'], mods)).toBe(9);
    mods.maxSlotsBonus = 2;
    expect(getMaxCharmSlots(['cardboard_house', 'property_deed'], mods)).toBe(10);
  });

  it('applies symbol marks: gold x2, ticket +1T, battery +1, echo retrigger, ward +0.5 symMult', () => {
    const mods = createInitialModifiers();
    const stats = getEffectiveStats(mods, [], 0);
    // Horizontal 3-in-a-row on top row (indices 0,1,2)
    const grid: SymbolId[] = [
      'cherry', 'cherry', 'cherry', 'lemon', 'bell',
      'diamond', 'clover', 'bell', 'seven', 'lemon',
      'treasure', 'diamond', 'clover', 'lemon', 'treasure',
    ];
    const baseHits = evaluateBoard(grid, stats, []);
    expect(baseHits.length).toBe(1);

    const marks: (SymbolMark | null)[] = Array(15).fill(null);
    marks[0] = 'gold';
    marks[1] = 'ticket';
    marks[2] = 'echo';
    const markedHits = evaluateBoard(grid, stats, [], marks);
    expect(markedHits.length).toBe(2); // original + echo retrigger
    expect(markedHits[0].payout).toBe(baseHits[0].payout * 2);
    expect(markedHits[0].ticketDrop).toBe(1);
    expect(markedHits[1].isEcho).toBe(true);
    expect(markedHits[1].payout).toBe(markedHits[0].payout);

    const wardMarks: (SymbolMark | null)[] = Array(15).fill(null);
    wardMarks[0] = 'ward';
    wardMarks[1] = 'battery';
    const wardHits = evaluateBoard(grid, stats, [], wardMarks);
    expect(wardHits[0].symbolMult).toBeCloseTo(stats.symbolMult + 0.5, 5);
    expect(wardHits[0].batteryCharge).toBe(1);
  });

  it('triggers archetype hooks: black_card, briefcase, fruit_basket, last_spring, echo_bell, baphomet_bust', () => {
    expect(getCharmCost('red_pepper', ['black_card'])).toBe(1);
    expect(getCharmCost('property_deed', ['black_card'])).toBe(5);
    expect(getDepositRate(['atm_chip', 'briefcase'])).toBeCloseTo(1.3, 5);
    expect(getEarlyTicketMult(['briefcase'])).toBe(2);

    const mods = createInitialModifiers();
    const stats = getEffectiveStats(mods, ['baphomet_bust', 'red_pepper'], 0);
    expect(stats.values.cherry).toBe(CLOVER_CHARM_MAP ? 2 + 2 : 4);

    // Fruit basket: lemon row0 + cherry row2
    const fruitGrid: SymbolId[] = [
      'lemon', 'lemon', 'lemon', 'bell', 'diamond',
      'diamond', 'clover', 'bell', 'seven', 'treasure',
      'cherry', 'cherry', 'cherry', 'diamond', 'clover',
    ];
    const noBasket = evaluateBoard(fruitGrid, getEffectiveStats(mods, [], 0), []);
    const withBasket = evaluateBoard(
      fruitGrid,
      getEffectiveStats(mods, ['fruit_basket'], 0),
      ['fruit_basket'],
    );
    expect(withBasket[0].payout).toBe(noBasket[0].payout * 2);

    // Last spring: x2.5 on last spin
    const lastSpinHits = evaluateBoard(
      fruitGrid,
      getEffectiveStats(mods, ['last_spring'], 0),
      ['last_spring'],
      [],
      { isLastSpin: true },
    );
    expect(lastSpinHits[0].payout).toBe(Math.round(noBasket[0].payout * 2.5));

    // Echo bell: bell pattern automatically retriggers
    const bellGrid: SymbolId[] = [
      'bell', 'bell', 'bell', 'lemon', 'diamond',
      'diamond', 'clover', 'cherry', 'seven', 'treasure',
      'cherry', 'lemon', 'clover', 'diamond', 'treasure',
    ];
    const bellHits = evaluateBoard(
      bellGrid,
      getEffectiveStats(mods, ['echo_bell'], 0),
      ['echo_bell'],
    );
    expect(bellHits.length).toBe(2);
    expect(bellHits[1].isEcho).toBe(true);
  });

  it('integrates Run hooks: cat_food, cigarette_pack, vorago_idol, megaphone_pro, blood_pump, freeze_watch', () => {
    const g = new Run(() => 0.99);
    g.charms = ['cat_food', 'cigarette_pack', 'vorago_idol', 'megaphone_pro', 'blood_pump', 'freeze_watch'];
    g.start(7);
    expect(g.spins).toBe(9); // 7 + 2 from cat_food

    // Charge red button charms and fire arm()
    g.pot = 100;
    g.charge.blood_pump = 4;
    g.charge.freeze_watch = 3;
    g.arm();
    expect(g.pot).toBe(150); // blood_pump x1.5
    expect(g.boostFreeSpin).toBe(true);
    expect(g.boostLuck).toBe(4);

    // Spin with freeze_watch should NOT decrement spins
    g.spin();
    expect(g.spins).toBe(9);

    // Sell with vorago_idol increases permanent patternMult by +0.6
    const g2 = new Run(() => 0.99);
    g2.charms = ['vorago_idol', 'red_pepper'];
    g2.station = 'shop';
    const beforePat = g2.mods.patternMult;
    g2.sell('red_pepper');
    expect(g2.mods.patternMult).toBeCloseTo(beforePat + 0.6, 5);

    // megaphone_pro doubles phone contract effect
    g2.charms = ['megaphone_pro'];
    g2.phase = 'contract';
    g2.offers = [PHONE_OFFERS.find((o) => o.id === 'phone_pattern')!];
    const patBefore = g2.mods.patternMult;
    g2.sign('phone_pattern');
    expect(g2.mods.patternMult).toBeCloseTo(patBefore + 2, 5);
  });

  it('activates baseline DL3+ symbol marks in runCloverSpin', () => {
    const mods = createInitialModifiers();
    let sawMark = false;
    let seed = 1337;
    const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 12; i++) {
      const o = runCloverSpin(mods, [], 0, 0, 1, rng, { deadline: 3 });
      if (o.marks?.some((m) => m !== null)) {
        sawMark = true;
        break;
      }
    }
    expect(sawMark).toBe(true);
  });
});
