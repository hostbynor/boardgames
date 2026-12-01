import './common.skin.css';
import { DefaultCardArt, DefaultDiceArt, DefaultGameCover } from './common.art';
import type { GameSkin } from './types';

/**
 * Google AI Studio Skin Registry:
 * Khi AI Studio thiết kế skin mới cho từng trò chơi, chỉ cần tạo:
 *   apps/web/src/skins/<game-id>.art.tsx
 *   apps/web/src/skins/<game-id>.skin.css
 * rồi đăng ký vào SKIN_OVERRIDES bên dưới mà không cần sửa logic hay Screen.tsx.
 */
const SKIN_OVERRIDES: Record<string, GameSkin> = {};

export function getGameSkin(gameId: string): Required<GameSkin> {
  const override = SKIN_OVERRIDES[gameId];
  return {
    id: gameId,
    Cover: override?.Cover ?? DefaultGameCover,
    Card: override?.Card ?? DefaultCardArt,
    Dice: override?.Dice ?? DefaultDiceArt,
  };
}
