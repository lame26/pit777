import { describe, expect, it } from 'vitest';
import {
  createInitialModifiers,
  getEffectiveStats,
  rollPhoneOffers,
  rollShopCharms,
  runCloverSpin,
} from './cloverEngine';

describe('CloverPit 2D 코어 엔진', () => {
  it('Luck 15 이상일 때 666이 아니면 15칸 올클리어 JACKPOT이 확정 발동한다', () => {
    const mods = createInitialModifiers();
    mods.sixChance = 0;
    mods.baseLuck = 15;

    const outcome = runCloverSpin(mods, [], 0, 0, 1, () => 0.3);
    expect(outcome.is666).toBe(false);
    expect(outcome.hits).toHaveLength(1);
    expect(outcome.hits[0].pattern.id).toBe('jackpot_all');
    expect(outcome.totalPayout).toBeGreaterThan(0);
  });

  it('666 확률 적중 시 성경책이 없으면 666 저주가 발동하고 가운데 6-6-6이 찍힌다', () => {
    const mods = createInitialModifiers();
    mods.sixChance = 1; // 100% 666
    const outcome = runCloverSpin(mods, [], 0, 0, 1, () => 0.01);
    expect(outcome.is666).toBe(true);
    expect(outcome.grid[6]).toBe('six');
    expect(outcome.grid[7]).toBe('six');
    expect(outcome.grid[8]).toBe('six');
  });

  it('성경책 부적 보유 시 666을 막아내고 blocked666ByBible=true를 반환한다', () => {
    const mods = createInitialModifiers();
    mods.sixChance = 1;
    const outcome = runCloverSpin(mods, ['holy_bible'], 0, 0, 1, () => 0.01);
    expect(outcome.is666).toBe(false);
    expect(outcome.blocked666ByBible).toBe(true);
  });

  it('클로버펫·황금 편자·고추 부적이 스탯 공식에 정확히 합산된다', () => {
    const mods = createInitialModifiers();
    const stats = getEffectiveStats(
      mods,
      ['red_pepper', 'golden_horseshoe', 'cloverpet'],
      4, // 4 tickets -> +2.0 patternMult
      8, // red button luck boost
      3, // car battery x3 pattern
    );
    expect(stats.luck).toBe(mods.baseLuck + 3 + 8);
    expect(stats.symbolMult).toBe(2);
    expect(stats.patternMult).toBe((1 + 2) * 3);
  });

  it('상점 부적 4개와 전화기 계약 3개는 중복 없이 반환된다', () => {
    const shop = rollShopCharms([]);
    expect(shop).toHaveLength(4);
    expect(new Set(shop.map((c) => c.id)).size).toBe(4);

    const offers = rollPhoneOffers();
    expect(offers).toHaveLength(3);
    expect(new Set(offers.map((o) => o.id)).size).toBe(3);
  });
});
