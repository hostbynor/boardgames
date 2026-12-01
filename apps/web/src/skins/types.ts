import type { ComponentType } from 'react';

export interface GameCoverProps {
  gameId: string;
  title: string;
}

export interface CardArtProps {
  rank: string;
  suit?: 'spades' | 'hearts' | 'diamonds' | 'clubs' | 'red' | 'blue' | 'yellow' | 'green' | 'wild' | 'special';
  faceDown?: boolean;
  selected?: boolean;
  disabled?: boolean;
  label?: string;
  onClick?: () => void;
}

export interface DiceArtProps {
  value: number;
  size?: number;
  rolling?: boolean;
}

export interface GameSkin {
  id: string;
  Cover?: ComponentType<GameCoverProps>;
  Card?: ComponentType<CardArtProps>;
  Dice?: ComponentType<DiceArtProps>;
}
