import { describe, expect, it } from 'vitest';
import { CORPSE_ALL_IDS, formatCoins, getDeadlineQuota } from '../data/cloverData';
import { createDefaultMeta } from './metaStorage';
import { escapeTiming, Run } from './Run';

describe('Phase 2 & 3 — Drawers, Keys, Corpse Pieces, True Escape & Endless', () => {
  it('unlocks drawer keys at DL 4..7 (one per run) and supports stash/take', () => {
    const meta = createDefaultMeta();
    const g = new Run(() => 0.5, meta);
    expect(g.unlockedDrawers).toBe(0);
    expect(g.drawerKeyReady).toBe(false);

    g.deadline = 4;
    expect(g.drawerKeyReady).toBe(true);
    g.claimDrawerKey();
    expect(g.unlockedDrawers).toBe(1);
    expect(g.drawerKeyReady).toBe(false); // max 1 key per run

    // Stash and take back
    g.charms = ['red_pepper'];
    g.stashToDrawer('red_pepper', 0);
    expect(g.charms).toEqual([]);
    expect(g.drawers[0]).toBe('red_pepper');

    g.takeFromDrawer(0);
    expect(g.charms).toEqual(['red_pepper']);
    expect(g.drawers[0]).toBeNull();
  });

  it('transforms charms left in drawers into corpse limbs on the next run', () => {
    const meta = createDefaultMeta();
    meta.unlockedDrawers = 4;
    meta.drawerSavedCharms = ['red_pepper', 'cloverpet', null, 'atm_chip'];

    const nextRun = new Run(() => 0.5, meta);
    expect(nextRun.drawers[0]).toBe('corpse_arm_l');
    expect(nextRun.drawers[1]).toBe('corpse_arm_r');
    expect(nextRun.drawers[2]).toBeNull();
    expect(nextRun.drawers[3]).toBe('corpse_leg_r');
    expect(nextRun.corpseCount).toBe(3);
  });

  it('adds +5% deadline debt per equipped corpse piece (+25% for all 5)', () => {
    const meta = createDefaultMeta();
    const g = new Run(() => 0.5, meta);
    g.deadline = 4;
    const baseQuota = getDeadlineQuota(4);
    expect(g.quota).toBe(baseQuota);

    g.charms = [...CORPSE_ALL_IDS];
    expect(g.equippedCorpseCount).toBe(5);
    expect(g.quota).toBe(Math.round(baseQuota * 1.25));
  });

  it('unlocks Skeleton Key on DL 7 payoff with 5 corpse pieces, plays Escape cutscene, and enters Endless Mode', () => {
    const meta = createDefaultMeta();
    meta.unlockedDrawers = 4;
    const g = new Run(() => 0.5, meta);
    g.deadline = 7;
    g.charms = [...CORPSE_ALL_IDS];
    g.station = 'atm';
    g.wallet = g.quota;

    g.deposit();
    expect(g.skeletonKeyReady).toBe(true);
    expect(g.phase).toBe('ring');

    // Answer & sign a contract or trigger escape once free
    g.answer();
    g.sign(g.offers[0].id);
    expect(g.endlessMode).toBe(true); // DL 8 automatically enables endless
    expect(g.free).toBe(true);
    expect(g.skeletonKeyReady).toBe(true);

    g.triggerEscape();
    expect(g.phase).toBe('escape');
    expect(g.station).toBe('exit');
    expect(g.meta.escapeCount).toBe(1);

    g.tick(escapeTiming.end + 0.1);
    expect(g.phase).toBe('escaped');

    g.continueEndless();
    expect(g.phase).toBe('choose');
    expect(g.station).toBe('slot');
    expect(g.endlessMode).toBe(true);
  });

  it('formats large Endless Mode numbers with M / B / scientific notation', () => {
    expect(formatCoins(250000)).toBe('250,000');
    expect(formatCoins(1_250_000)).toBe('1.25M');
    expect(formatCoins(4_800_000_000)).toBe('4.80B');
    expect(formatCoins(3.42e14)).toBe('3.42e+14');
    expect(formatCoins(Number.POSITIVE_INFINITY)).toBe('MAX');
  });

  it('enforces Toss rewarded ad caps: revive once per run, reroll & luck once per deadline', () => {
    const g = new Run(() => 0.5, createDefaultMeta());
    expect(g.canAdLuck).toBe(true);
    g.grantAdLuck();
    expect(g.mods.deadlineLuck).toBe(3);
    expect(g.canAdLuck).toBe(false);

    g.go('shop');
    expect(g.canAdReroll).toBe(true);
    g.grantAdReroll();
    expect(g.canAdReroll).toBe(false);

    // Trigger game over and revive once
    g.phase = 'over';
    g.completed = 3;
    expect(g.canAdRevive).toBe(true);
    g.reviveWithAd();
    expect(g.phase).toBe('choose');
    expect(g.completed).toBe(2);
    expect(g.mods.deadlineLuck).toBe(5); // +3 + 2
    expect(g.canAdRevive).toBe(false);

    // Second gameover cannot revive again
    g.phase = 'over';
    expect(g.canAdRevive).toBe(false);
  });
});
