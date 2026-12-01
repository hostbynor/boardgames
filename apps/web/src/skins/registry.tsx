import './common.skin.css';
import { DefaultCardArt, DefaultDiceArt, DefaultGameCover } from './common.art';
import { GAME_COVERS } from './covers.art';
import type { GameSkin } from './types';

/**
 * Nor Skin Registry cho đủ 25 trò chơi.
 * Mọi trò chơi đều có Cover SVG riêng biệt, cùng bộ Card và Dice chuẩn Nor.
 */
const SKIN_OVERRIDES: Record<string, GameSkin> = Object.fromEntries(
  Object.entries(GAME_COVERS).map(([id, Cover]) => [
    id,
    {
      id,
      Cover,
      Card: DefaultCardArt,
      Dice: DefaultDiceArt,
    },
  ]),
);

export function getGameSkin(gameId: string): Required<GameSkin> {
  const override = SKIN_OVERRIDES[gameId];
  return {
    id: gameId,
    Cover: override?.Cover ?? DefaultGameCover,
    Card: override?.Card ?? DefaultCardArt,
    Dice: override?.Dice ?? DefaultDiceArt,
  };
}
