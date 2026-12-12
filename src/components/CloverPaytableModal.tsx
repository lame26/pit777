import { CLOVER_SYMBOLS } from '../data/cloverData';
import type { SymbolId } from '../types/clover';
import { CloverArt } from './CloverArt';

interface CloverPaytableModalProps {
  values: Record<SymbolId, number>;
  weights: Record<SymbolId, number>;
  symbolMult: number;
  patternMult: number;
  onClose: () => void;
}

const SAMPLE_PATTERNS = [
  { name: '가로 3연속', mult: '×1', color: '#a3e635', indices: [5, 6, 7] },
  { name: '세로 3연속', mult: '×1', color: '#fbbf24', indices: [2, 7, 12] },
  { name: '대각선 3', mult: '×1', color: '#60a5fa', indices: [0, 6, 12] },
  { name: '가로 4연속', mult: '×2', color: '#4ade80', indices: [5, 6, 7, 8] },
  { name: '가로 5연속', mult: '×3', color: '#f59e0b', indices: [5, 6, 7, 8, 9] },
  { name: 'V / Λ 자', mult: '×4', color: '#38bdf8', indices: [0, 6, 12, 8, 4] },
  { name: '지그재그', mult: '×4', color: '#f472b6', indices: [0, 6, 2, 8, 4] },
  { name: 'EYE (눈)', mult: '×8', color: '#c084fc', indices: [1, 2, 3, 5, 9, 11, 12, 13] },
  {
    name: 'JACKPOT',
    mult: '×10',
    color: '#fef08a',
    indices: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  },
];

export function CloverPaytableModal({
  values,
  weights,
  symbolMult,
  patternMult,
  onClose,
}: CloverPaytableModalProps) {
  const totalWeight = CLOVER_SYMBOLS.reduce((sum, s) => sum + Math.max(1, weights[s.id]), 0);

  return (
    <div className="cp-backdrop" onClick={onClose} role="dialog" aria-label="패턴 족보 및 심볼 확률">
      <div className="cp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cp-modal-head">
          <div>
            <span className="cp-kicker">PAYOUT FORMULA</span>
            <h3>패턴 족보 & 실시간 심볼 확률</h3>
          </div>
          <button type="button" className="cp-close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="formula-strip">
          수익 = 심볼가치 × 심볼배수(<strong>×{symbolMult.toFixed(1)}</strong>) × 패턴 × 패턴배수(
          <strong>×{patternMult.toFixed(1)}</strong>)
        </div>

        <h4 className="cp-sec-title">7종 심볼 현재 가치 & 출현율</h4>
        <div className="sym-stat-grid">
          {CLOVER_SYMBOLS.map((sym) => {
            const pct = ((Math.max(1, weights[sym.id]) / totalWeight) * 100).toFixed(1);
            return (
              <div key={sym.id} className="sym-stat-card">
                <CloverArt id={sym.id} size={30} />
                <div className="sym-stat-info">
                  <strong>{sym.name}</strong>
                  <span>
                    가치 <em>{values[sym.id]}</em> · {pct}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <h4 className="cp-sec-title">패턴 배수 족보 (동시 중첩 정산)</h4>
        <div className="pattern-mini-grid">
          {SAMPLE_PATTERNS.map((p) => (
            <div key={p.name} className="pattern-mini-card">
              <div className="mini-5x3-board">
                {Array.from({ length: 15 }, (_, idx) => (
                  <span
                    key={idx}
                    className="mini-cell"
                    style={{ background: p.indices.includes(idx) ? p.color : '#292524' }}
                  />
                ))}
              </div>
              <div className="pattern-mini-label">
                <span>{p.name}</span>
                <strong style={{ color: p.color }}>{p.mult}</strong>
              </div>
            </div>
          ))}
        </div>

        <div className="six-warning-note">
          <strong>666 저주:</strong> 등장 시 이번 라운드에 모은 코인이 전부 몰수됩니다! (성경책 부적으로
          1회 방어, 악마의 뿔로 역이용 가능)
        </div>
      </div>
    </div>
  );
}
