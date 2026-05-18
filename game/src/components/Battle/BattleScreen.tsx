import React, { useEffect } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { Card as CardType, Entity as EntityType } from '../../types/game';
import { Card } from './Card';
import { Entity } from './Entity';
import './BattleScreen.css';

// 임시 모의 데이터
const mockCards: CardType[] = [
  { id: 'c1', templateId: 't1', name: '삼재검법', type: '공격', cost: 1, tier: '삼류', description: '기본적인 찌르기.', baseDamage: 6 },
  { id: 'c2', templateId: 't1', name: '삼재검법', type: '공격', cost: 1, tier: '삼류', description: '기본적인 찌르기.', baseDamage: 6 },
  { id: 'c3', templateId: 't2', name: '철포삼', type: '방어', cost: 1, tier: '삼류', description: '몸을 단단하게 한다.', baseBlock: 5 },
  { id: 'c4', templateId: 't3', name: '매화검법', type: '공격', cost: 2, tier: '이류', description: '화산의 기본 검법.', baseDamage: 12 },
  { id: 'c5', templateId: 't4', name: '경공술', type: '보법', cost: 0, tier: '삼류', description: '진기를 소모하지 않는 보법.', baseBlock: 2 },
];

const mockEnemy: EntityType = {
  id: 'e1',
  name: '흑풍채 산적',
  hp: { current: 40, max: 40 },
  qi: { current: 0, max: 0, purity: '탁함', property: '무소속' },
  block: 0,
  bodyConditioning: 0,
  statusEffects: []
};

export const BattleScreen: React.FC = () => {
  const { 
    player, 
    enemies, 
    hand, 
    drawPile, 
    discardPile, 
    currentPhase, 
    startBattle, 
    playCard, 
    endTurn 
  } = useGameStore();

  useEffect(() => {
    // 마운트 시 전투 초기화 (임시)
    startBattle(player, [mockEnemy], mockCards);
  }, []);

  const handleCardClick = (card: CardType) => {
    // 가장 첫 번째 적을 타겟으로 자동 지정 (단일 타겟팅 임시 처리)
    const targetId = enemies.length > 0 ? enemies[0].id : undefined;
    playCard(card.id, targetId);
  };

  if (currentPhase === 'INIT') return <div className="battle-loading">전투 준비 중...</div>;

  return (
    <div className="battle-screen">
      {/* 배경 장식 */}
      <div className="battle-background" />

      {/* 상단: 상태창 */}
      <div className="battle-header">
        <div className="phase-indicator">현재 상태: {currentPhase}</div>
      </div>

      {/* 중앙: 전투 엔티티 */}
      <div className="battle-arena">
        <div className="player-side">
          <Entity entity={player} isPlayer={true} />
        </div>
        <div className="enemy-side">
          {enemies.map((enemy) => (
            <Entity key={enemy.id} entity={enemy} isPlayer={false} />
          ))}
        </div>
      </div>

      {/* 하단: 손패 및 덱 정보 */}
      <div className="battle-ui-bottom">
        <div className="deck-info">
          <div>드로우 덱: {drawPile.length}</div>
          <div>버림 패: {discardPile.length}</div>
        </div>

        <div className="hand-container">
          {hand.map((card) => (
            <div key={card.id} className="hand-card-wrapper">
              <Card 
                card={card} 
                onClick={() => handleCardClick(card)} 
                disabled={player.qi.current < card.cost || currentPhase !== 'PLAYER_MAIN'}
              />
            </div>
          ))}
        </div>

        <button 
          className="end-turn-button" 
          onClick={endTurn}
          disabled={currentPhase !== 'PLAYER_MAIN'}
        >
          턴 종료
        </button>
      </div>
    </div>
  );
};
