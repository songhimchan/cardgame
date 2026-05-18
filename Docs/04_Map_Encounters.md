---
Document ID: DOC-SYS-04
Title: Map Generation & Node Architecture (TDD)
Version: 1.0.0
Status: Draft
Target Platform: Web (React / TypeScript)
---

# 1. System Overview (시스템 개요)
이 문서는 로그라이크 게임의 리플레이성(Replayability)을 보장하는 핵심인 **절차적 맵 생성(Procedural Map Generation)** 및 노드 횡단(Node Traversal) 시스템의 알고리즘과 데이터 구조를 다룹니다.

# 2. Directed Acyclic Graph (DAG) Generation Algorithm
맵은 단방향 비순환 그래프(DAG) 구조를 띱니다. 

### 2.1. 맵 생성 제약 조건 (Constraints)
- **Floor 수**: 한 막(Act)당 항상 15개의 층(Floor).
- **시작 노드 (Floor 1)**: 항상 일반 '조우(전투)'로 고정 (진입 장벽 완화).
- **보스 노드 (Floor 15)**: 유일한 단일 노드로 수렴.
- **연결선 제약**: 노드의 경로는 교차(Cross)하지 않는 것을 권장하며, 각 노드는 1~3개의 부모(이전 노드)와 1~3개의 자식(다음 노드)을 가집니다.
- **엘리트 제약**: 1층부터 5층 사이에는 엘리트(고수) 노드가 생성되지 않음. 연속된 엘리트 노드 배치는 방지(Max consecutive elite = 1).

### 2.2. Node Weight & Distribution (노드 생성 확률 분포)
Procedural Generation 시 아래의 확률 풀(Pool)을 기반으로 노드 타입이 결정됩니다.

| 노드 타입 (Type) | 1~5층 등장 확률 | 6~14층 등장 확률 | 비고 (Conditions) |
|---|---|---|---|
| 일반 전투 (`COMBAT`) | 60% | 40% | 필수 징검다리 |
| 이벤트 (`EVENT`) | 30% | 20% | |
| 상점 (`SHOP`) | 10% | 15% | 한 Act당 2~3개 제한 |
| 엘리트 (`ELITE`) | 0% | 15% | 최소 1회, 최대 연속 배치 금지 |
| 휴식 (`REST`) | 0% | 10% | 엘리트 노드 이전/이후 배치 가중치 상승 |

# 3. Node State Data Structure (노드 상태 관리)
클라이언트 상태 관리를 위한 노드 인터페이스입니다.

```typescript
interface IMapNode {
  id: string; // "floor_index_position" (ex: "f1_pos0")
  floor: number;
  type: 'COMBAT' | 'ELITE' | 'EVENT' | 'REST' | 'SHOP' | 'BOSS';
  status: 'LOCKED' | 'AVAILABLE' | 'COMPLETED'; // UI 렌더링 및 클릭 제어용
  children: string[]; // 다음으로 이동 가능한 노드 ID 배열 (Edge)
  payload?: any; // 이벤트 ID, 몬스터 그룹 ID 등 메타데이터
}

interface IMapState {
  actLevel: number;
  currentNodeId: string | null;
  nodes: Record<string, IMapNode>; // O(1) 조회를 위한 Dictionary 구조
}
```

# 4. Specific Node Logic (노드별 실행 논리)

### 4.1. 상점 (Shop/객잔) Inventory Generation
상점 진입 시, Seed 기반 난수 생성기(PRNG)를 통해 인벤토리가 동적으로 생성됩니다.
- **무공 비급**: 일반 30은자, 희귀 75은자, 전설 150은자 (가중치 60/30/10%)
- **신물 (Relic)**: 공용 신물 2종 + 직업 전용 신물 1종 픽업
- **제거 서비스 (망각의 차)**: 초기 비용 50은자, 사용 시 계수(Multiplier) 25은자씩 증가. 전역 상태(`GlobalGameState.cardRemoveCost`)로 관리.

### 4.2. 이벤트 (Event/기연) Decision Tree
이벤트는 단순 텍스트가 아닌 JSON 기반의 의사결정 트리(Decision Tree)로 파싱됩니다.

```json
{
  "eventId": "evt_mad_oldman",
  "title": "주화입마 노인",
  "description": "피를 토하는 노인이 있습니다...",
  "choices": [
    {
      "text": "[도움] 내공을 주입한다 (체력 15 감소, 무작위 신물 획득)",
      "condition": "Player.hp > 15", // 조건부 파싱 로직 포함
      "outcomes": [
        { "action": "LOSE_HP", "value": 15 },
        { "action": "OBTAIN_RANDOM_RELIC", "rarity": "ANY" }
      ]
    }
  ]
}
```
이러한 구조를 통해 프론트엔드는 데이터만 받아 유연하게 화면을 구성할 수 있습니다.
