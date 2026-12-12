import type { PhoneOffer } from '../types/clover';
import { CloverArt } from './CloverArt';

interface RedPhoneModalProps {
  deadlineCleared: number;
  nextQuota: number;
  earlyBonusTickets: number;
  offers: PhoneOffer[];
  onAccept: (offer: PhoneOffer) => void;
}

export function RedPhoneModal({
  deadlineCleared,
  nextQuota,
  earlyBonusTickets,
  offers,
  onAccept,
}: RedPhoneModalProps) {
  return (
    <div className="cp-backdrop" role="dialog" aria-label="빨간 전화기 계약">
      <div className="cp-modal phone-modal">
        <div className="phone-ring-wrap">
          <CloverArt id="phone" size={62} className="phone-shaking" />
        </div>
        <span className="cp-kicker phone-kicker">
          DEADLINE #{deadlineCleared} SURVIVED · 전화가 울립니다
        </span>
        <h2 className="phone-title">빨간 전화기의 제안</h2>
        <p className="phone-sub">
          다음 데드라인 목표: <strong>{nextQuota.toLocaleString()} 코인</strong>
          {earlyBonusTickets > 0 && (
            <span className="early-bonus"> · 조기 상환 보너스 티켓 +{earlyBonusTickets}!</span>
          )}
        </p>

        <div className="phone-offer-list">
          {offers.map((offer) => (
            <button
              key={offer.id}
              type="button"
              className={`phone-offer-btn ${offer.isDevil ? 'devil' : ''}`}
              onClick={() => onAccept(offer)}
            >
              <strong>{offer.title}</strong>
              <p>{offer.desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
