// 게임의 핵심 데이터 타입들을 정의합니다.

export type CardTier = '삼류' | '이류' | '일류' | '절정' | '초절정' | '화경' | '현경' | '자연경';
export type PurityLevel = '탁함' | '보통' | '맑음' | '극순';

// 내공 (진기)
export interface Qi {
  current: number;
  max: number;
  purity: PurityLevel; // 내공의 정순함
  property: string; // 내공의 속성 (예: 화산파, 당문 등)
}

// 전투 개체 (플레이어 및 적 공통)
export interface Entity {
  id: string;
  name: string;
  hp: { current: number; max: number };
  qi: Qi;
  block: number; // 호신강기
  bodyConditioning: number; // 외공 스택 (피해 감소)
  statusEffects: StatusEffect[];
}

// 상태 이상
export interface StatusEffect {
  id: string;
  name: string;
  stacks: number;
  duration: number; // -1: 영구, 0: 턴 종료시 소멸
  isDebuff: boolean;
}

// 무공 카드
export interface Card {
  id: string;         // 고유 인스턴스 ID (전투 중 식별용)
  templateId: string; // 카드 종류 ID (합성 체크용, 예: 'sword_01')
  name: string;
  cost: number;
  type: '공격' | '방어' | '보법' | '심법' | '기수식';
  tier: CardTier;
  description: string;
  baseDamage?: number;
  baseBlock?: number;
  // TODO: 효과 함수는 나중에 Action Payload 스키마로 분리
}

// 전역 전투 상태
export interface BattleState {
  turnCount: number;
  currentPhase: 'INIT' | 'PLAYER_START' | 'PLAYER_MAIN' | 'PLAYER_END' | 'ENEMY_START' | 'ENEMY_ACTION' | 'ENEMY_END' | 'BATTLE_OVER';
  player: Entity;
  enemies: Entity[];
  
  // 덱 & 무공집(인벤토리)
  deck: Card[];        // 전투 덱 (최대 15장 등 제한)
  inventory: Card[];   // 무공집 (합성 대기 카드 보관)
  
  // 현재 전투 내 덱 상태
  drawPile: Card[];
  hand: Card[];
  discardPile: Card[];
  exhaustPile: Card[]; // 소멸된 카드
}
