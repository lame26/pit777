// Apps in Toss Rewarded Ad adapter with local web preview fallback
export type AdPlacement = 'revive_round' | 'free_reroll' | 'luck_boost';

export interface AdPlacementMeta {
  title: string;
  rewardLabel: string;
  durationSec: number;
}

export const AD_PLACEMENTS: Record<AdPlacement, AdPlacementMeta> = {
  revive_round: {
    title: '기사회생 · 마지막 1라운드 연장',
    rewardLabel: '바닥 추락 무효 + 마지막 라운드(Luck +2) 기회',
    durationSec: 2,
  },
  free_reroll: {
    title: '진열장 무료 교체',
    rewardLabel: '코인 소모 없이 진열장 부적 4종 즉시 교체',
    durationSec: 2,
  },
  luck_boost: {
    title: '행운의 주사위 부스트',
    rewardLabel: '이번 데드라인 동안 영구 Luck +3 적용',
    durationSec: 2,
  },
};

interface TossBridge {
  showRewardedAd?: (opts: { placement: string }) => Promise<{ rewarded?: boolean }>;
}

/**
 * Attempts to call Apps in Toss native rewarded ad bridge if present.
 * Returns 'native_rewarded' | 'native_dismissed' | 'use_preview'.
 */
export async function tryNativeTossAd(
  placement: AdPlacement,
): Promise<'native_rewarded' | 'native_dismissed' | 'use_preview'> {
  if (typeof window === 'undefined') return 'use_preview';
  const bridge = (window as unknown as { __TOSS_MINIAPP__?: TossBridge }).__TOSS_MINIAPP__;
  if (typeof bridge?.showRewardedAd === 'function') {
    try {
      const res = await bridge.showRewardedAd({ placement });
      return res?.rewarded ? 'native_rewarded' : 'native_dismissed';
    } catch {
      return 'native_dismissed';
    }
  }
  return 'use_preview';
}
