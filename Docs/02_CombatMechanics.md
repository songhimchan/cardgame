---
Document ID: DOC-SYS-02
Title: Combat Mechanics & Status Effect Architecture (TDD)
Version: 1.0.0
Status: Draft
Target Platform: Web (React / TypeScript)
---

# 1. System Overview (시스템 개요)
본 문서는 전투 엔진 위에서 동작하는 '초식 연계(Combo)' 시스템과 '무협 상태이상(Status Effects)' 시스템의 기술적 구현을 정의합니다. 여러 효과가 동시에 발동할 때 발생하는 충돌(Race Condition)을 제어하기 위한 우선순위(Priority) 큐 시스템이 도입됩니다.

# 2. Combo System Architecture (초식 연계 시스템)
무협의 콤보는 '단순한 스택'이 아닌 '행동의 흐름'을 추적해야 합니다.

### 2.1. Combo State Machine
```mermaid
stateDiagram-v2
    [*] --> Neutral: 턴 시작
    
    Neutral --> ReadyStance: [기수식] 태그 카드 사용
    ReadyStance --> ComboExecution: 조건 충족 공격 카드 사용
    ComboExecution --> Neutral: 콤보 효과 발동 및 초기화
    
    Neutral --> ChainAttack: 연속 같은 타입 사용 (1스택)
    ChainAttack --> ChainAttack: 연속 사용 (2스택...)
    ChainAttack --> Neutral: 다른 타입 카드 사용 (스택 붕괴)
```

### 2.2. Combo Evaluation Logic
```typescript
interface ICard {
  id: string;
  tags: ('공격' | '보법' | '심법' | '기수식' | '절기')[];
  comboCondition?: (history: ICard[]) => boolean;
  comboEffect?: (target: IEntity) => void;
}

// 매 카드 사용 시 Action History를 스택(Stack)에 기록하여 조건 검사
const actionHistory: ICard[] = [];
```

# 3. Status Effect Subsystem (상태이상 서브시스템)

### 3.1. Status Effect Interface
모든 상태이상은 아래의 공통 인터페이스를 준수하는 모듈로 구현됩니다.
```typescript
interface IStatusEffect {
  id: string;
  name: string;
  stacks: number;
  duration: number; // -1: 영구, 0: 턴 종료 시 소멸
  isDebuff: boolean;
  
  // Lifecycle Hooks (이벤트 리스너)
  onApply?: (target: IEntity) => void;
  onTurnStart?: (target: IEntity) => void;
  onTurnEnd?: (target: IEntity) => void;
  onBeforeDamageTake?: (damage: number) => number; // 데미지 변조 함수
}
```

### 3.2. Wuxia Specific Status (무협 고유 상태이상 명세)

| 상태이상 (ID) | 타입 | 트리거 훅 (Hook) | 효과 (Effect Logic) | 결산 규칙 (Resolution) |
|---|---|---|---|---|
| **파세 (BREAK)** | 디버프 | `onBeforeDamageTake` | 조건: 공격 카드가 `[절기]` 태그 포함.<br/> `damage = damage * 2` | 피격 시 `stacks - 1` |
| **내상 (INTERNAL_INJURY)** | 디버프 | `onCardPlayed` | 카드를 낼 때마다 타겟에게 `stacks`만큼 방어 무시 피해(True Damage) 산출. | `onTurnEnd` 시 `stacks - 1` |
| **점혈 (ACUPOINT_LOCK)** | 디버프 | `onTurnStart` | 타겟의 최대 진기(Qi)를 `stacks`만큼 임시 차감. | `onTurnEnd` 시 스택 0으로 완전 초기화 |
| **주화입마 (QI_DEVIATION)** | 디버프 | `onTurnEnd` | `if (stacks >= 10)` -> 진기 0으로 세팅. Max HP 20% 고정 피해. | 발동 후 `stacks = 0` |

# 4. Resolution Order & Priority Queue (결산 우선순위)
턴 종료(`PlayerTurnEnd`) 시 여러 상태이상이 겹칠 경우, 효과가 순서대로 터져야 사망 판정 등의 버그를 막을 수 있습니다. 우선순위(Priority)를 부여하여 큐에서 순차 실행(Sync 처리)합니다.

1. **지속 피해 (DoT) 처리** (예: 독, 출혈 등) -> 사망 판정 체크
2. **진기/자원 조작** (예: 점혈 복구, 주화입마 폭발)
3. **방어도(호신강기) 소멸** (유지 심법이 없을 경우)
4. **턴 종료 버프 스택 차감** (내상 스택 감소 등)

### 4.1. Edge Case: 상태이상 무한루프 방지
내상(행동 시 데미지)과 특정 '데미지를 입으면 카드를 자동 사용'하는 신물이 결합될 경우 무한 루프가 발생할 수 있습니다.
-> **해결책**: `triggerDepth` 제한을 둡니다. 하나의 Action 파이프라인에서 트리거 연쇄 발동은 최대 5회로 제한(`MAX_TRIGGER_DEPTH = 5`).
