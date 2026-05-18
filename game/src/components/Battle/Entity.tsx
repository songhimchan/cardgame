import React from 'react';
import { Entity as EntityType } from '../../types/game';
import './Entity.css';

interface EntityProps {
  entity: EntityType;
  isPlayer?: boolean;
}

export const Entity: React.FC<EntityProps> = ({ entity, isPlayer }) => {
  const hpPercent = (entity.hp.current / entity.hp.max) * 100;
  
  return (
    <div className={`entity-container ${isPlayer ? 'player' : 'enemy'}`}>
      <div className="entity-name">{entity.name}</div>
      
      {/* 아바타 (임시) */}
      <div className="entity-avatar">
        {isPlayer ? '🥷' : '👹'}
      </div>

      {/* 상태이상 아이콘 */}
      <div className="status-effects">
        {entity.statusEffects.map((status, idx) => (
          <div key={idx} className={`status-icon ${status.isDebuff ? 'debuff' : 'buff'}`} title={status.name}>
            {status.stacks}
          </div>
        ))}
      </div>

      {/* 호신강기 */}
      {entity.block > 0 && (
        <div className="block-indicator">
          🛡️ {entity.block}
        </div>
      )}

      {/* HP 바 */}
      <div className="hp-bar-container">
        <div className="hp-text">{entity.hp.current} / {entity.hp.max}</div>
        <div className="hp-bar-fill" style={{ width: `${hpPercent}%` }} />
      </div>

      {/* 진기 표시 (주로 플레이어) */}
      {isPlayer && (
        <div className="qi-container">
          <span className="qi-label">진기({entity.qi.purity}):</span>
          <div className="qi-orbs">
            {Array.from({ length: entity.qi.max }).map((_, i) => (
              <div 
                key={i} 
                className={`qi-orb ${i < entity.qi.current ? 'active' : 'inactive'} purity-${entity.qi.purity}`} 
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
