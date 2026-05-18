---
Document ID: DOC-SYS-05
Title: Relics & AI Intent Architecture (TDD)
Version: 1.0.0
Status: Draft
Target Platform: Web (React / TypeScript)
---

# 1. System Overview (시스템 개요)
전투의 다양성과 난이도를 조절하는 핵심인 **신물(Relic) 이벤트 후킹(Hooking) 시스템**과 **적 인공지능(Enemy AI)의 행동 트리(Behavior Tree) 및 의도(Intent) 시스템**을 설계합니다.

# 2. Relic Event Hooking System (신물 시스템)
신물은 전역 상태 머신에 부착되는 플러그인(Plugin)처럼 작동해야 합니다. React/Redux 생태계에서는 Middleware 형태로 구현됩니다.

### 2.1. Relic Lifecycle Hooks
```typescript
interface IRelic {
  id: string;
  name: string;
  rarity: 'STARTER' | 'COMMON' | 'UNCOMMON' | 'RARE' | 'BOSS';
  counter?: number; // 발동 횟수 누적 카운터 (예: 3번째 공격마다)
  
  // Middleware Interceptors
  onBattleStart?: (state: IBattleState, dispatch: Dispatch) => void;
  onTurnStart?: (state: IBattleState, dispatch: Dispatch) => void;
  onCardPlayed?: (card: ICard, state: IBattleState, dispatch: Dispatch) => void;
}
```

### 2.2. Counter/Stateful Relic Example (카운터형 신물 예외처리)
'매 3번째 카드 사용 시 방어도 5 획득' 같은 신물은 상태(`counter`)가 보존되어야 합니다.
- **해결책**: 신물을 획득할 때, 전역 `PlayerState.relicInstances` 딕셔너리에 객체(인스턴스) 형태로 복사하여 카운터 상태를 안전하게 격리합니다.

# 3. Enemy AI & Intent Architecture (AI 의도 시스템)
적의 행동은 난수 생성 기반이지만, 설계된 확률 분포 및 체력 조건에 의해 제어됩니다.

### 3.1. Intent Schema
UI 렌더러와 로직 분리를 위해 AI가 결정한 의도를 객체화합니다.
```typescript
interface IIntent {
  type: 'ATTACK' | 'DEFEND' | 'BUFF' | 'DEBUFF' | 'SPECIAL';
  baseDamage?: number; // 공격일 경우의 기본 수치
  multiHitCount?: number; // 다단 히트 수 (예: 3x4 데미지)
  statusEffectId?: string; // 부여할 디버프 종류
  iconString: string; // UI 렌더링용 자산 식별자
}
```

### 3.2. AI Decision Engine (행동 결정 알고리즘)
적 턴 종료/시작 시점에 호출되는 핵심 결정 로직(Decision Tree)입니다.

1. **상태 기반 오버라이드 (State-based Override)**:
   - 조건 검사: `if (enemy.hp / enemy.maxHp < 0.2)` (체력이 20% 미만인가?)
   - 참일 경우: 일반 패턴을 무시하고 강제 치유 또는 '자폭' Intent 세팅.
2. **이전 행동 제약 (Consecutive Constraint)**:
   - 똑같은 스킬을 3번 연속 쓰는 불합리함을 막기 위해 `actionHistory` 검토.
   - `if (lastTwoActions === 'HEAVY_ATTACK') { // 가중치 0으로 설정 }`
3. **가중치 기반 난수 선택 (Weighted Random Roll)**:
   - 조건에 부합하는 패턴들의 Weight를 합산(Total Weight).
   - 난수(0 ~ Total Weight)를 생성하여 패턴 확정.

### 3.3. AI Pattern JSON Definition (데이터 주도 AI 명세)
```json
{
  "enemyId": "boss_cheonma",
  "name": "천마 (최종 보스)",
  "hp": 500,
  "phases": [
    {
      "threshold": 1.0, // 체력 100%~50% 페이즈
      "moves": [
        { "id": "dark_strike", "type": "ATTACK", "value": 15, "weight": 50 },
        { "id": "gather_qi", "type": "BUFF", "effect": "STRENGTH_UP", "weight": 30 },
        { "id": "demonic_pressure", "type": "DEBUFF", "effect": "APPLY_BREAK", "weight": 20 }
      ]
    },
    {
      "threshold": 0.5, // 체력 50% 미만 (광폭화)
      "moves": [
        { "id": "world_end", "type": "ATTACK", "value": 30, "weight": 100 }
      ]
    }
  ]
}
```
- 보스와 같은 복잡한 개체는 **페이즈(Phase)** 속성을 추가하여 체력 컷에 따라 행동 풀(Pool) 자체를 갈아끼우는 방식을 사용합니다.
