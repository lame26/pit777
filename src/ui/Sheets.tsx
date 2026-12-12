import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ALL_CHARMS, CLOVER_PATTERNS, CLOVER_SYMBOLS } from '../data/cloverData';
import { Run } from '../engine/Run';
import { getEffectiveStats } from '../engine/cloverEngine';
import { glyph } from '../scene/textures';
import { Icon } from './Icon';

export function Sheet({
  title,
  code,
  close,
  children,
}: {
  title: string;
  code: string;
  close?: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className="sheet"
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close?.();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) {
          const r = dialog.current!.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            close?.();
        }
      }}
    >
      <div className="sheet-head">
        <div>
          <small>{code}</small>
          <h2>{title}</h2>
        </div>
        {close && (
          <button className="tool" aria-label="닫기" onClick={close}>
            <Icon name="cross" />
          </button>
        )}
      </div>
      {children}
    </dialog>
  );
}
export function Manual({ game: g, close }: { game: Run; close: () => void }) {
  const [tab, setTab] = useState(0);
  const stats = getEffectiveStats(g.mods, g.charms, g.tickets, g.boostLuck, g.boostMult);
  const total = Object.values(stats.weights).reduce((a, b) => a + b, 0);
  const defs = [
    'h3_1a',
    'v3_2',
    'd3_0',
    'h4_1l',
    'h5_1',
    'v_down',
    'v_up',
    'zig',
    'zag',
    'eye',
    'jackpot_all',
  ];
  const names = [
    '가로 3',
    '세로 3',
    '대각선 3',
    '가로 4',
    '가로 5',
    'V자',
    'Λ자',
    '지그재그',
    '역지그재그',
    '눈동자',
    '잭팟',
  ];
  return (
    <Sheet title="운영 매뉴얼" code="OPERATOR MANUAL" close={close}>
      <div className="tabs">
        {['게임 방법', '심볼 확률', '패턴 족보', '부적 도감', '탈출 진행'].map((t, i) => (
          <button className={tab === i ? 'selected' : ''} key={t} onClick={() => setTab(i)}>
            {t}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <div className="rules">
          <h3>세 라운드 안에 빚을 갚으세요.</h3>
          <p>
            라운드마다 7스핀과 3스핀 중 하나를 선택합니다. 레버를 아래로 당기거나 스핀 버튼을 눌러 기계를
            돌리세요. 당첨 정산 중 화면이나 스핀 버튼을 누르면 다음 패턴으로 넘어갑니다.
          </p>
          <p>
            당첨 코인은 라운드 팟에 쌓이고 마지막 스핀 후 지갑으로 들어옵니다. ATM에서 입금해야 빚이
            줄어듭니다. 완납에 필요한 금액을 넘으면 잔액은 지갑에 남습니다. 666은 현재 팟을 전부
            몰수합니다.
          </p>
          <p>
            진열장의 부적을 꾹 눌러 살펴보고 티켓으로 구매하세요. 진열품은 데드라인마다 교체되며 코인으로
            다시 뽑을 수 있습니다. 액티브 부적은 충전 후 기계 왼쪽의 빨간 버튼으로 장전합니다.
          </p>
          <p>
            조기 상환 시 남은 라운드당 티켓 한 장을 받습니다. 빨간 전화기를 받아 다음 데드라인에 쓸 영구
            계약을 선택하세요.
          </p>
        </div>
      ) : tab === 1 ? (
        <>
          <p className="muted">행운 강제 배치 전 한 칸의 추첨 확률 · 현재 Luck {stats.luck}</p>
          <div className="symbol-list">
            {CLOVER_SYMBOLS.map((s) => (
              <div key={s.id}>
                <img src={glyph(s.id).toDataURL()} alt="" />
                <b>{s.name}</b>
                <span>{stats.values[s.id]} C</span>
                <strong>{((stats.weights[s.id] / total) * 100).toFixed(1)}%</strong>
              </div>
            ))}
          </div>
          <p>666 판정 {(stats.sixChance * 100).toFixed(1)}% · 행운보다 우선 적용</p>
        </>
      ) : tab === 2 ? (
        <>
          <p className="muted">심볼 가치 × 심볼 배수 × 패턴 가치 × 패턴 배수</p>
          <div className="pattern-list">
            {defs.map((id, i) => {
              const p = CLOVER_PATTERNS.find((p) => p.id === id)!;
              return (
                <div key={id}>
                  <svg viewBox="0 0 50 30" width="50" height="30" aria-hidden="true">
                    {Array.from({ length: 15 }, (_, j) => (
                      <rect
                        key={j}
                        x={(j % 5) * 10}
                        y={Math.floor(j / 5) * 10}
                        width="8"
                        height="8"
                        fill={p.indices.includes(j) ? '#dbae6b' : '#45463c'}
                      />
                    ))}
                  </svg>
                  <b>{names[i]}</b>
                  <strong>×{p.baseValue}</strong>
                </div>
              );
            })}
          </div>
        </>
      ) : tab === 3 ? (
        <>
          <p className="muted">
            발견한 부적 {g.meta.discoveredCharms.length} / {ALL_CHARMS.length}종
          </p>
          <div className="codex-grid">
            {ALL_CHARMS.map((c) => {
              const seen = g.meta.discoveredCharms.includes(c.id);
              return (
                <div key={c.id} className={`codex-item ${seen ? 'seen' : 'locked'}`}>
                  <div className="codex-top">
                    <b>{seen ? c.name : '???'}</b>
                    <span>{c.isCorpsePiece ? '열쇠' : `DL ${c.minDeadline ?? 1}+`}</span>
                  </div>
                  <small>
                    {seen
                      ? c.shortDesc
                      : c.isCorpsePiece
                        ? 'DL 3+ 상점 또는 서랍/666에서 발견'
                        : `데드라인 ${c.minDeadline ?? 1} 이상 상점 출현`}
                  </small>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="escape-tracker">
          <div className="escape-kpis">
            <div>
              <span>서랍 해금</span>
              <strong>{g.unlockedDrawers} / 4</strong>
            </div>
            <div>
              <span>열쇠 조각</span>
              <strong>{g.corpseCount} / 5</strong>
            </div>
            <div>
              <span>최고 기한</span>
              <strong>DL {g.meta.bestDeadline}</strong>
            </div>
            <div>
              <span>탈출 횟수</span>
              <strong>{g.meta.escapeCount}회</strong>
            </div>
          </div>
          <div className="rules">
            <h3>탈출 & 엔드리스 조건</h3>
            <p>
              1) <strong>서랍 4칸 영구 해금</strong>: DL 4·5·6·7에 도달하면 벽면 열쇠 금고가 열려 런당
              1칸씩 영구 해금됩니다.
            </p>
            <p>
              2) <strong>열쇠 조각 5개 수집</strong>: DL 3+ 상점의 <strong>마스터 코어</strong> 1개 +
              이전 판 종료 시 서랍에 남겨둔 부적이 변형(또는 DL 3+ 666 출현)된 <strong>봉인 열쇠 A~D</strong>를
              모으세요. (장착 시 조각당 목표 채무 +5%)
            </p>
            <p>
              3) <strong>마스터키 탈출</strong>: 열쇠 조각 5개를 모두 보유한 채 DL 7을 완납하면 마스터키가
              완성되어 탈출하거나 <strong>엔드리스 모드(DL 8+)</strong>로 이어갈 수 있습니다.
            </p>
          </div>
        </div>
      )}
    </Sheet>
  );
}
