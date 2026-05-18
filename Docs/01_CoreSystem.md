---
Document ID: DOC-SYS-01
Title: Core Battle System Architecture (TDD)
Version: 1.0.0
Status: Draft
Target Platform: Web (React / TypeScript)
---

# 1. System Overview (시스템 개요)
본 문서는 무림기행 프로젝트의 핵심 전투 엔진(Core Battle Engine)에 대한 기술 설계서(Technical Design Document)입니다. 턴 기반 상태 머신(Turn-based State Machine)과 단방향 데이터 흐름(Unidirectional Data Flow)을 기반으로, 예외 상황(Edge Cases)을 포함한 완벽한 룰셋을 정의합니다.

# 2. State Machine: Battle Lifecycle (전투 상태 머신)
전투 시스템은 명확한 Phase 전환을 갖는 상태 머신으로 관리됩니다.

```mermaid
stateDiagram-v2
    [*] --> BattleInit: 전투 진입
    BattleInit --> PlayerTurnStart: 초기화 완료
    
    state PlayerTurn {
        PlayerTurnStart --> PlayerMainPhase: 진기 회복 & 카드 드로우
        PlayerMainPhase --> CardResolvePhase: 카드 사용
        CardResolvePhase --> PlayerMainPhase: 효과 처리 완료
        PlayerMainPhase --> PlayerTurnEnd: 턴 종료 선언
    }
    
    PlayerTurnEnd --> EnemyTurnStart: 디버프 결산
    
    state EnemyTurn {
        EnemyTurnStart --> EnemyActionPhase: 의도(Intent) 확인
        EnemyActionPhase --> EnemyTurnEnd: 행동 실행 (공격/버프)
    }
    
    EnemyTurnEnd --> PlayerTurnStart: 디버프 결산
    
    PlayerMainPhase --> BattleEnd: 적 HP 0
    EnemyActionPhase --> BattleEnd: 플레이어 HP 0
    BattleEnd --> [*]: 보상 화면 또는 게임오버
```

# 3. Core Data Structures (핵심 데이터 스키마)
React 환경에서 상태 관리 도구(Zustand 또는 Redux)에 저장될 Global State의 TypeScript 인터페이스입니다.

```typescript
// 3.1. 전역 전투 상태 (Global Battle State)
interface IBattleState {
  turnCount: number;
  currentPhase: 'INIT' | 'PLAYER_START' | 'PLAYER_MAIN' | 'PLAYER_END' | 'ENEMY_START' | 'ENEMY_ACTION' | 'ENEMY_END' | 'BATTLE_OVER';
  player: IEntity;
  enemies: IEnemy[];
  deckManager: IDeckManager;
}

// 3.2. 엔티티 기본 구조 (Entity Base)
interface IEntity {
  id: string;
  name: string;
  hp: { current: number; max: number };
  qi: { current: number; max: number }; // 진기(마나)
  block: number; // 호신강기
  bodyConditioning: number; // 외공(영구 피해 감소)
  statusEffects: IStatusEffect[]; // 상태 이상 목록
}

// 3.3. 덱 관리자 (Deck Manager)
interface IDeckManager {
  drawPile: ICard[];
  hand: ICard[];
  discardPile: ICard[];
  exhaustPile: ICard[]; // 소멸된 카드
}
```

# 4. Core Logic & Resolution Order (핵심 연산 및 처리 순서)

### 4.1. Damage Calculation Formula (데미지 연산식)
데미지는 즉시 차감되는 것이 아니라, 일련의 파이프라인을 거쳐 최종 데미지가 확정됩니다.

$$ FinalDamage = \max(0, \lfloor (BaseDamage \times BuffMultiplier) - EnemyBodyConditioning \rfloor) $$
$$ ActualHPLoss = \max(0, FinalDamage - EnemyBlock) $$

**처리 파이프라인 (Middleware Order):**
1. **기본 피해량 산출**: 카드의 기본 데미지.
2. **시전자 버프/디버프 연산**: 시전자의 공격력 버프(+), 내상/위약(-) 적용.
3. **타겟 버프/디버프 연산**: 타겟의 파세(破勢) 상태(데미지 2배 등) 적용.
4. **외공(피해 감소) 연산**: 타겟의 외공 스택만큼 데미지 차감.
5. **호신강기(방어도) 연산**: 호신강기에서 우선 차감.
6. **HP 차감**: 남은 데미지 적용.

### 4.2. Card Draw Logic & Edge Cases (카드 드로우 알고리즘 및 예외 처리)
```typescript
function drawCards(amount: number) {
  let drawn = 0;
  while (drawn < amount) {
    if (hand.length >= 10) break; // [Edge Case 1] 손패 한도 초과(Overdraw) 방지
    
    if (drawPile.length === 0) {
      if (discardPile.length === 0) break; // [Edge Case 2] 덱과 무덤이 모두 빈 경우 (무한루프 방지)
      reshuffleDiscardIntoDraw();
    }
    
    const card = drawPile.pop();
    hand.push(card);
    drawn++;
  }
}
```

### 4.3. Event Dispatch System (이벤트 버스 시스템)
게임 내 모든 동작은 Action Payload를 담아 Dispatch되며, 신물(유물)이나 상태이상이 이를 Intercept(가로채기)할 수 있습니다.
- `ON_BATTLE_START`
- `ON_TURN_START` (Payload: `{ entityId }`)
- `ON_CARD_PLAYED` (Payload: `{ cardId, targetId, cost }`)
- `BEFORE_DAMAGE_DEALT` (Payload: `{ sourceId, targetId, rawDamage }` - 이 단계에서 데미지 변조 가능)
- `AFTER_DAMAGE_DEALT` (Payload: `{ finalDamage }`)

# 5. Exception Handling & Constraints (제약 사항 및 예외 처리)
1. **Animation Block (애니메이션 동기화)**: 카드를 연속해서 빠르게 낼 경우(Spamming), 상태 불일치를 막기 위해 `isAnimating` Lock을 걸어 카드 사용 요청을 큐(Queue)에 적재하여 순차 처리합니다.
2. **Targeting Validation**: '적 지정' 카드인데 타겟 없이 드롭될 경우, 카드는 손패로 롤백(Rollback)되며 진기를 소모하지 않습니다.
3. **Floating Point Precision**: 모든 수치 연산(데미지, 방어도)은 부동소수점 오차를 막기 위해 정수(Integer) 기반으로 `Math.floor()` 처리합니다.
