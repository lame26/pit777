export type SymbolId = 'lemon' | 'cherry' | 'clover' | 'bell' | 'diamond' | 'treasure' | 'seven';

export type CellSymbol = SymbolId | 'six' | 'nine';

export type SymbolMark = 'gold' | 'ticket' | 'battery' | 'echo' | 'ward';

export interface SymbolConfig {
  id: SymbolId;
  name: string;
  baseValue: number;
  baseWeight: number;
  color: string;
}

export interface PatternDef {
  id: string;
  name: string;
  indices: number[]; // indices in 5x3 grid (0..14)
  baseValue: number; // pattern multiplier base (e.g. 1, 2, 3, 4, 8, 10)
  color: string;
  tier: 'line' | 'mega' | 'jackpot';
}

export interface PatternHit {
  pattern: PatternDef;
  symbolId: SymbolId;
  symbolValue: number;
  symbolMult: number;
  patternValue: number;
  patternMult: number;
  payout: number;
  marks?: SymbolMark[];
  isEcho?: boolean;
  ticketDrop?: number;
  batteryCharge?: number;
}

export interface SpinOutcome {
  grid: CellSymbol[]; // length 15
  marks?: (SymbolMark | null)[]; // length 15
  is666: boolean;
  is999?: boolean;
  blocked666ByBible: boolean;
  hits: PatternHit[];
  totalPayout: number;
  devilTriggerBonus?: number;
  bonusTickets?: number;
  bonusSpins?: number;
  bonusBatteryCharge?: number;
  bonusSymbolMult?: number;
  bonusPatternMult?: number;
}

export type CharmTrigger = 'passive' | 'red_button';

export type CharmTier = 'common' | 'rare' | 'mythic';

export interface CharmDef {
  id: string;
  name: string;
  cost: number; // in Tickets
  trigger: CharmTrigger;
  chargeNeeded?: number; // for red_button active charms
  shortDesc: string;
  detailDesc: string;
  color: string;
  tag: 'luck' | 'symbol' | 'pattern' | 'economy' | 'devil' | 'active';
  tier?: CharmTier;
  minDeadline?: number;
  slotBonus?: number;
  isCorpsePiece?: boolean;
}

export type PhoneApplyTag =
  | 'cherry'
  | 'clover'
  | 'harvest'
  | 'diamond_seven'
  | 'pattern_mult'
  | 'symbol_mult'
  | 'luck'
  | 'tickets'
  | 'gamble'
  | 'devil_deal'
  | 'curse_reversal'
  | 'sanctuary'
  | 'lemon_focus'
  | 'bell_focus'
  | 'treasure_focus'
  | 'seven_focus'
  | 'mark_gold'
  | 'mark_ticket'
  | 'mark_battery'
  | 'mark_echo'
  | 'mark_ward'
  | 'slot_expand'
  | 'abyss_loan'
  | 'soul_collateral'
  | 'whisper_999';

export interface PhoneOffer {
  id: string;
  title: string;
  desc: string;
  isDevil?: boolean;
  applyTag: PhoneApplyTag;
}

export interface RunModifiers {
  symbolValueBonus: Record<SymbolId, number>;
  symbolWeightBonus: Record<SymbolId, number>;
  symbolMarkRates: Record<SymbolId, Partial<Record<SymbolMark, number>>>;
  symbolMult: number;
  patternMult: number;
  baseLuck: number;
  sixChance: number; // e.g., 0.025 = 2.5%
  ticketBonusPerRound: number;
  gambleTicketBonus: number;
  deadlineLuck: number;
  maxSlotsBonus: number;
  quotaDiscount: number; // e.g., 0.15 = 15% discount for next deadline
  nineReversalBonus: number; // e.g., 0.35 from whisper_999
}

export type CloverPhase =
  | 'choose_round' // 7스핀(+1티켓) vs 3스핀(+2티켓) 선택 + 부적 상점/ATM 이용 가능
  | 'ready_spin' // 라운드 진행 중 스핀 대기
  | 'spinning' // 릴 회전 중
  | 'resolving' // 패턴 연쇄 정산 또는 666 연출
  | 'phone_call' // 데드라인 돌파 후 빨간 전화기 계약 선택
  | 'gameover'; // 데드라인 빚 미납 -> 바닥 추락
