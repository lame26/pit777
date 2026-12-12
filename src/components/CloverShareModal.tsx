import { useEffect, useState } from 'react';
import { CLOVER_CHARM_MAP, formatCoins } from '../data/cloverData';

interface CloverShareModalProps {
  deadline: number;
  bestSpin: number;
  totalDeposited: number;
  charmIds: string[];
  onClose: () => void;
}

function buildCloverCardPng(
  deadline: number,
  bestSpin: number,
  totalDeposited: number,
  charmIds: string[],
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Dark industrial bunker background
  const bg = ctx.createLinearGradient(0, 0, 0, 1920);
  bg.addColorStop(0, '#1c1b18');
  bg.addColorStop(0.5, '#121310');
  bg.addColorStop(1, '#090a08');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1920);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < 1920; y += 8) {
    ctx.fillRect(0, y, 1080, 3);
  }

  // Rusty brass frame
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 14;
  ctx.strokeRect(52, 52, 976, 1816);

  // Top CRT terminal screen
  ctx.fillStyle = '#0c120d';
  ctx.beginPath();
  ctx.roundRect(100, 140, 880, 220, 24);
  ctx.fill();
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#4ade80';
  ctx.font = '900 68px Pretendard, monospace';
  ctx.fillText('CLOVER PIT 2D', 540, 240);

  ctx.fillStyle = '#fde047';
  ctx.font = '800 36px Pretendard, monospace';
  ctx.fillText(`DEADLINE #${deadline} SURVIVOR LOG`, 540, 316);

  // Big spin score box
  ctx.fillStyle = '#181410';
  ctx.beginPath();
  ctx.roundRect(100, 420, 880, 320, 28);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 34px Pretendard, monospace';
  ctx.fillText('MAX SINGLE SPIN PAYOUT', 540, 505);

  ctx.fillStyle = '#4ade80';
  ctx.font = '900 108px Pretendard, monospace';
  ctx.fillText(`${formatCoins(bestSpin)} C`, 540, 645);

  ctx.fillStyle = '#a8a29e';
  ctx.font = '700 32px Pretendard, monospace';
  ctx.fillText(`TOTAL ATM DEPOSITED: ${formatCoins(totalDeposited)} COINS`, 540, 825);

  // Charms section
  ctx.fillStyle = '#e7e5e4';
  ctx.font = '900 40px Pretendard, sans-serif';
  ctx.fillText(`EQUIPPED LUCKY CHARMS (${charmIds.length}/6)`, 540, 945);

  charmIds.slice(0, 6).forEach((id, i) => {
    const c = CLOVER_CHARM_MAP[id];
    if (!c) return;
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 115 + col * 435;
    const y = 1000 + row * 170;

    ctx.fillStyle = '#1e1c18';
    ctx.beginPath();
    ctx.roundRect(x, y, 415, 140, 20);
    ctx.fill();
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fafaf9';
    ctx.font = '900 32px Pretendard, sans-serif';
    ctx.fillText(c.name, x + 28, y + 60);

    ctx.fillStyle = '#a8a29e';
    ctx.font = '700 22px Pretendard, sans-serif';
    ctx.fillText(c.shortDesc.slice(0, 22), x + 28, y + 106);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ef4444';
  ctx.font = '900 38px Pretendard, monospace';
  ctx.fillText('666을 피하고 몇 데드라인까지 살아남을까?', 540, 1650);

  ctx.fillStyle = '#78716c';
  ctx.font = '700 28px Pretendard, monospace';
  ctx.fillText('CLOVER PIT 2D · ROGUELITE SLOT THRILLER', 540, 1730);

  return canvas.toDataURL('image/png');
}

export function CloverShareModal({
  deadline,
  bestSpin,
  totalDeposited,
  charmIds,
  onClose,
}: CloverShareModalProps) {
  const [url, setUrl] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setUrl(buildCloverCardPng(deadline, bestSpin, totalDeposited, charmIds));
    setMsg('');
  }, [deadline, bestSpin, totalDeposited, charmIds]);

  const handleSave = () => {
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `cloverpit-deadline${deadline}.png`;
    a.click();
    setMsg('1080×1920 생존 기록 카드가 저장되었습니다!');
  };

  return (
    <div className="cp-backdrop" onClick={onClose} role="dialog" aria-label="생존 기록 공유">
      <div className="cp-modal share-cp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cp-modal-head">
          <div>
            <span className="cp-kicker">1080×1920 SURVIVOR LOG</span>
            <h3>생존 기록 인증 카드</h3>
          </div>
          <button type="button" className="cp-close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="share-preview-cp">
          {url && <img src={url} alt="생존 기록 카드" className="share-img-cp" />}
        </div>
        {msg && <p className="ad-reward-green">{msg}</p>}

        <div className="cp-btn-col">
          <button type="button" className="cp-primary-btn" onClick={handleSave}>
            이미지 저장 (1080×1920 PNG)
          </button>
        </div>
      </div>
    </div>
  );
}
