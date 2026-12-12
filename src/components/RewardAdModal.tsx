import { useEffect, useState } from 'react';
import { REWARD_AD_CATALOG, type RewardAdSlot } from '../services/adService';

interface RewardAdModalProps {
  slot: RewardAdSlot | null;
  onComplete: (slot: RewardAdSlot) => void;
  onCancel: () => void;
}

export function RewardAdModal({ slot, onComplete, onCancel }: RewardAdModalProps) {
  const [remaining, setRemaining] = useState(2);

  useEffect(() => {
    if (!slot) return;
    setRemaining(2);
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [slot]);

  if (!slot) return null;
  const meta = REWARD_AD_CATALOG[slot];

  return (
    <div className="cp-backdrop" role="dialog" aria-label="리워드 광고">
      <div className="cp-modal ad-modal-cp">
        <span className="cp-kicker">REWARD AD · TOSS MINIAPP</span>
        <h3 className="phone-title">{meta.title}</h3>
        <p className="ad-reward-green">{meta.rewardText}</p>
        <p className="phone-sub">테스트 모드: 카운트다운 종료 후 즉시 보상 지급</p>

        <div className="cp-btn-col">
          <button
            type="button"
            className="cp-primary-btn"
            disabled={remaining > 0}
            onClick={() => onComplete(slot)}
          >
            {remaining > 0 ? `광고 시청 중 (${remaining}s)...` : '보상 받기'}
          </button>
          <button type="button" className="cp-ghost-btn" onClick={onCancel}>
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
