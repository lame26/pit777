import { CLOVER_CHARM_MAP } from '../data/cloverData';
import type { CharmDef } from '../types/clover';
import { CloverArt } from './CloverArt';

interface CharmShopModalProps {
  shopCharms: CharmDef[];
  ownedCharmIds: string[];
  maxCharms: number;
  tickets: number;
  walletCoins: number;
  rerollCost: number;
  onBuy: (charm: CharmDef) => void;
  onSell: (charmId: string) => void;
  onReroll: () => void;
  onAdTickets: () => void;
  onClose: () => void;
}

export function CharmShopModal({
  shopCharms,
  ownedCharmIds,
  maxCharms,
  tickets,
  walletCoins,
  rerollCost,
  onBuy,
  onSell,
  onReroll,
  onAdTickets,
  onClose,
}: CharmShopModalProps) {
  const isFull = ownedCharmIds.length >= maxCharms;

  return (
    <div className="cp-backdrop" onClick={onClose} role="dialog" aria-label="행운의 부적 상점">
      <div className="cp-modal shop-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cp-modal-head">
          <div>
            <span className="cp-kicker">LUCKY CHARMS CASE</span>
            <h3>행운의 부적 상점</h3>
          </div>
          <button type="button" className="cp-close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="shop-wallet-bar">
          <div className="shop-currency">
            <CloverArt id="ticket" size={20} />
            <strong>티켓 {tickets}장</strong>
            <span className="shop-slot-cnt">
              (장착 {ownedCharmIds.length}/{maxCharms})
            </span>
          </div>
          <div className="shop-top-btns">
            <button type="button" className="cp-ad-mini" onClick={onAdTickets}>
              AD 티켓 +2
            </button>
            <button
              type="button"
              className="cp-reroll-mini"
              disabled={walletCoins < rerollCost}
              onClick={onReroll}
            >
              리롤 ({rerollCost}C)
            </button>
          </div>
        </div>

        <div className="shop-list">
          {shopCharms.length === 0 ? (
            <div className="shop-empty">진열장이 비었습니다. 리롤을 눌러 새 부적을 들여오세요.</div>
          ) : (
            shopCharms.map((charm) => {
              const canBuy = tickets >= charm.cost && !isFull;
              return (
                <div
                  key={charm.id}
                  className="shop-item-card"
                  style={{ borderColor: `${charm.color}66` }}
                >
                  <div className="shop-item-left">
                    <div className="shop-art-frame">
                      <CloverArt id={charm.id} size={38} />
                    </div>
                    <div>
                      <div className="shop-item-title">
                        <strong>{charm.name}</strong>
                        {charm.trigger === 'red_button' && (
                          <span className="red-btn-tag">RED BTN</span>
                        )}
                      </div>
                      <p className="shop-item-desc">{charm.detailDesc}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="shop-buy-btn"
                    disabled={!canBuy}
                    onClick={() => onBuy(charm)}
                  >
                    {isFull ? '가득 참' : `${charm.cost} TKT`}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {ownedCharmIds.length > 0 && (
          <>
            <h4 className="cp-sec-title">장착 중인 부적 (판매 시 티켓 +1 환급)</h4>
            <div className="owned-charm-list">
              {ownedCharmIds.map((id) => {
                const c = CLOVER_CHARM_MAP[id];
                if (!c) return null;
                return (
                  <div key={id} className="owned-charm-chip">
                    <CloverArt id={c.id} size={22} />
                    <span>{c.name}</span>
                    <button type="button" className="sell-x" onClick={() => onSell(id)}>
                      판매
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
