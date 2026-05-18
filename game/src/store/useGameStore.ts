import { create } from 'zustand';
import { BattleState, Card, Entity } from '../types/game';

interface GameStore extends BattleState {
  // Actions
  drawCards: (amount: number) => void;
  playCard: (cardId: string, targetId?: string) => void;
  endTurn: () => void;
  startBattle: (player: Entity, enemies: Entity[], deck: Card[]) => void;
  // TODO: 추가 액션들 (적 턴 진행 등)
}

const initialPlayer: Entity = {
  id: 'player',
  name: '천무지체 고아',
  hp: { current: 50, max: 50 },
  qi: { current: 3, max: 3, purity: '맑음', property: '무소속' },
  block: 0,
  bodyConditioning: 0,
  statusEffects: [],
};

export const useGameStore = create<GameStore>((set, get) => ({
  turnCount: 0,
  currentPhase: 'INIT',
  player: initialPlayer,
  enemies: [],
  deck: [],
  inventory: [],
  drawPile: [],
  hand: [],
  discardPile: [],
  exhaustPile: [],

  startBattle: (player, enemies, deck) => {
    // 덱을 셔플하여 드로우 파일로 이동
    const shuffled = [...deck].sort(() => Math.random() - 0.5);
    set({
      player,
      enemies,
      deck,
      drawPile: shuffled,
      hand: [],
      discardPile: [],
      exhaustPile: [],
      turnCount: 1,
      currentPhase: 'PLAYER_START',
    });
    // 첫 턴 드로우
    get().drawCards(5);
  },

  drawCards: (amount) => {
    set((state) => {
      const newHand = [...state.hand];
      let newDrawPile = [...state.drawPile];
      let newDiscardPile = [...state.discardPile];

      for (let i = 0; i < amount; i++) {
        if (newHand.length >= 10) break; // 최대 패 제한

        if (newDrawPile.length === 0) {
          if (newDiscardPile.length === 0) break;
          // 버림 패를 섞어서 드로우 덱으로
          newDrawPile = [...newDiscardPile].sort(() => Math.random() - 0.5);
          newDiscardPile = [];
        }

        const card = newDrawPile.pop();
        if (card) newHand.push(card);
      }

      return {
        hand: newHand,
        drawPile: newDrawPile,
        discardPile: newDiscardPile,
      };
    });
    
    // 플레이어 메인 페이즈로 전환
    set({ currentPhase: 'PLAYER_MAIN' });
  },

  playCard: (cardId, targetId) => {
    const state = get();
    if (state.currentPhase !== 'PLAYER_MAIN') return;

    const cardIndex = state.hand.findIndex((c) => c.id === cardId);
    if (cardIndex === -1) return;

    const card = state.hand[cardIndex];

    // 코스트(진기) 체크
    if (state.player.qi.current < card.cost) {
      console.log('진기가 부족합니다!');
      return;
    }

    // 진기 차감 로직 (정순함 보너스 등은 나중에 추가)
    const newPlayer = {
      ...state.player,
      qi: { ...state.player.qi, current: state.player.qi.current - card.cost },
    };

    // 타겟 및 카드 타입에 따른 효과 처리 (아주 단순한 버전)
    const newEnemies = [...state.enemies];
    if (card.type === '공격' && targetId) {
      const targetIndex = newEnemies.findIndex((e) => e.id === targetId);
      if (targetIndex !== -1) {
        const target = newEnemies[targetIndex];
        const rawDamage = card.baseDamage || 0;
        
        // 외공, 호신강기 등 연산
        let actualDamage = Math.max(0, rawDamage - target.bodyConditioning);
        const remainingBlock = Math.max(0, target.block - actualDamage);
        actualDamage = Math.max(0, actualDamage - target.block);

        newEnemies[targetIndex] = {
          ...target,
          block: remainingBlock,
          hp: { ...target.hp, current: Math.max(0, target.hp.current - actualDamage) }
        };
      }
    } else if (card.type === '방어') {
      newPlayer.block += card.baseBlock || 0;
    }

    // 손패에서 제거 후 버림 패로 이동
    const newHand = [...state.hand];
    newHand.splice(cardIndex, 1);
    
    set({
      player: newPlayer,
      enemies: newEnemies,
      hand: newHand,
      discardPile: [...state.discardPile, card],
    });
  },

  endTurn: () => {
    set((state) => {
      // 남은 손패를 버림 패로
      const newDiscardPile = [...state.discardPile, ...state.hand];
      
      return {
        hand: [],
        discardPile: newDiscardPile,
        currentPhase: 'ENEMY_START'
      };
    });

    // TODO: 적 턴 시작 로직 트리거
    console.log('적 턴 시작');
    // 임시로 적 턴 넘기고 바로 플레이어 턴으로
    setTimeout(() => {
      set((state) => ({
        turnCount: state.turnCount + 1,
        player: {
          ...state.player,
          qi: { ...state.player.qi, current: state.player.qi.max }, // 진기 회복
          block: 0, // 호신강기 초기화 (심법 없으면)
        },
        currentPhase: 'PLAYER_START'
      }));
      get().drawCards(5);
    }, 1000);
  }
}));
