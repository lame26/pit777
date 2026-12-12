export type RewardAdSlot = 'free_tickets' | 'last_chance_round';

export interface RewardAdMeta {
  slot: RewardAdSlot;
  title: string;
  rewardText: string;
}

export const REWARD_AD_CATALOG: Record<RewardAdSlot, RewardAdMeta> = {
  free_tickets: {
    slot: 'free_tickets',
    title: '암시장 보급 티켓',
    rewardText: '부적 구매용 티켓 +2장 즉시 지급',
  },
  last_chance_round: {
    slot: 'last_chance_round',
    title: '트랩도어 긴급 정지',
    rewardText: '추락 직전 긴급 3스핀 추가 기회 부여!',
  },
};
