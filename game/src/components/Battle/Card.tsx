import React from 'react';
import { Card as CardType } from '../../types/game';
import './Card.css'; // 나중에 바닐라 CSS로 예쁘게 꾸밈

interface CardProps {
  card: CardType;
  onClick?: () => void;
  disabled?: boolean;
}

export const Card: React.FC<CardProps> = ({ card, onClick, disabled }) => {
  return (
    <div 
      className={`card-container ${disabled ? 'disabled' : ''} type-${card.type}`}
      onClick={disabled ? undefined : onClick}
    >
      <div className="card-header">
        <span className="card-cost">{card.cost}</span>
        <span className="card-tier">{card.tier}</span>
      </div>
      <div className="card-title">{card.name}</div>
      <div className="card-image-placeholder" />
      <div className="card-type-label">{card.type}</div>
      <div className="card-description">
        {card.description}
      </div>
      {card.baseDamage !== undefined && (
        <div className="card-stat damage">피해: {card.baseDamage}</div>
      )}
      {card.baseBlock !== undefined && (
        <div className="card-stat block">방어: {card.baseBlock}</div>
      )}
    </div>
  );
};
