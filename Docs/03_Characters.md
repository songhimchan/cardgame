---
Document ID: DOC-SYS-03
Title: Character & Card Entity Architecture (TDD)
Version: 1.0.0
Status: Draft
Target Platform: Web (React / TypeScript)
---

# 1. System Overview (시스템 개요)
플레이어블 캐릭터(문파)와 무공(카드)의 데이터를 구조화하고, 하드코딩을 배제한 **Data-Driven Architecture(데이터 주도 아키텍처)** 를 구축합니다. 모든 카드와 캐릭터 스킬은 JSON 형태의 Data Payload와 Action Factory 패턴을 통해 동적으로 인스턴스화됩니다.

# 2. Character Entity Schema (캐릭터 데이터 모델)
각 문파별 캐릭터는 고유의 시작 덱(Starting Deck), 시작 신물(Starting Relic), 기믹 관련 전용 상태(Exclusive State)를 가집니다.

```typescript
interface ICharacterConfig {
  classId: 'HWA_SAN' | 'DANG_MUN' | 'SO_RIM';
  baseStats: {
    maxHp: number;
    maxQi: number; // 초기 진기
  };
  startingDeck: string[]; // Card ID 배열
  startingRelics: string[]; // Relic ID 배열
  exclusiveMechanics: Record<string, any>; // 특정 문파 전용 커스텀 변수 공간
}
```

# 3. Class Deep Dive & Mechanic Implementation (문파별 기믹 상세 구현)

### 3.1. 화산파 (Hwa-San Sect)
- **Concept**: 스택 누적 후 터뜨리는 폭딜(Nuke) 매커니즘.
- **Exclusive Mechanic**: `[매화(Plum Blossom)]` 스택.
- **구현 로직 (Action Payload)**:
  - 타격 시 `Target.exclusiveState.plumBlossom += 1`.
  - `[개화(Bloom)]` 태그의 카드 사용 시 이벤트 인터셉터가 발동하여, 대상의 `plumBlossom` 개수를 검사. `if (count >= 5)` 일 경우 이펙트 트리거 및 추가 데미지(계수 * count) 산출 후 스택 0 초기화.

### 3.2. 당문 (Dang-Mun Sect)
- **Concept**: 0코스트 생성물(비수) 난사와 회피(Evasion).
- **Exclusive Mechanic**: `[은신(Stealth)]` 상태이상.
- **구현 로직 (Action Payload)**:
  - `Evasion 스택`: `onBeforeDamageTake` 훅에서 `if (evasion > 0) { damage = 0; evasion--; return damage; }` 처리.
  - `Generate Card`: 특정 카드 사용 시, 임시 무공 더미(Temp Pool)에서 `Dagger(비수)` 객체를 Deep Copy하여 `DeckManager.hand` 배열에 `push()`. 손패가 가득 찼다면(>=10) 잉여 카드는 즉시 소멸(Exhaust) 처리.

### 3.3. 소림사 (So-Rim Sect)
- **Concept**: 태세(Stance) 변환을 통한 전역 상태(Global State) 변경.
- **Exclusive Mechanic**: `[태세(Stance)]` (명경지수 / 아수라).
- **구현 로직 (Action Payload)**:
  - `PlayerState.currentStance` 변수를 운용.
  - 데미지 계산 파이프라인(DOC-SYS-01 참고)의 **버프/디버프 연산** 단계에서 `currentStance === 'ASURA'` 일 경우, `BaseDamage * 2` 및 `IncomingDamage * 2` 계수 적용.

# 4. Card Data Schema & Action Factory (카드 스키마 및 팩토리 패턴)
카드 효과는 하드코딩된 메서드가 아닌, 표준화된 Effect 배열을 순차 실행(Execute)하는 방식으로 구현됩니다.

```json
{
  "id": "card_hwasan_001",
  "name": "이십사수매화검법",
  "cost": 2,
  "type": "ATTACK",
  "tags": ["검법", "연격"],
  "targeting": "SINGLE_ENEMY",
  "effects": [
    {
      "action": "DEAL_DAMAGE",
      "value": 3,
      "times": 4,
      "modifiers": ["APPLY_PLUM_BLOSSOM_PER_HIT"]
    }
  ],
  "upgradesTo": "card_hwasan_001_up"
}
```

### 4.1 Action Execution Pipeline
1. 유저가 카드를 타겟에 드롭.
2. `ActionResolver`가 카드의 `effects` 배열을 읽음.
3. `times: 4`에 따라 `DEAL_DAMAGE` 액션을 4번 큐(Queue)에 등록.
4. 비동기 딜레이(예: 0.15초 간격)를 두고 애니메이션과 함께 데미지 결산(Middleware 통과).
