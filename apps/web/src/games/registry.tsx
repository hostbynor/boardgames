import { lazy, type ComponentType } from 'react';
import type { GameScreenProps } from './caro/Screen';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SCREEN_MAP: Record<string, ComponentType<GameScreenProps<any, any>>> = {
  caro: lazy(() => import('./caro/Screen').then((m) => ({ default: m.CaroScreen }))),
  uno: lazy(() => import('./uno/Screen').then((m) => ({ default: m.UnoScreen }))),
  'co-ca-ngua': lazy(() => import('./co-ca-ngua/Screen').then((m) => ({ default: m.CoCaNguaScreen }))),
  'noi-tu': lazy(() => import('./noi-tu/Screen').then((m) => ({ default: m.NoiTuScreen }))),
  bowling: lazy(() => import('./bowling/Screen').then((m) => ({ default: m.BowlingScreen }))),
  'ban-tau': lazy(() => import('./ban-tau/Screen').then((m) => ({ default: m.BanTauScreen }))),
  'o-an-quan': lazy(() => import('./o-an-quan/Screen').then((m) => ({ default: m.OAnQuanScreen }))),
  domino: lazy(() => import('./domino/Screen').then((m) => ({ default: m.DominoScreen }))),
  'co-vua': lazy(() => import('./co-vua/Screen').then((m) => ({ default: m.CoVuaScreen }))),
  'co-tuong': lazy(() => import('./co-tuong/Screen').then((m) => ({ default: m.CoTuongScreen }))),
  'lanh-dia': lazy(() => import('./lanh-dia/Screen').then((m) => ({ default: m.LanhDiaScreen }))),
  'tien-len': lazy(() => import('./tien-len/Screen').then((m) => ({ default: m.TienLenScreen }))),
  poker: lazy(() => import('./poker/Screen').then((m) => ({ default: m.PokerScreen }))),
  'bai-bip': lazy(() => import('./bai-bip/Screen').then((m) => ({ default: m.BaiBipScreen }))),
  scoundrel: lazy(() => import('./scoundrel/Screen').then((m) => ({ default: m.ScoundrelScreen }))),
  'dao-chinh': lazy(() => import('./dao-chinh/Screen').then((m) => ({ default: m.DaoChinhScreen }))),
  'meo-no': lazy(() => import('./meo-no/Screen').then((m) => ({ default: m.MeoNoScreen }))),
  'loan-trieu': lazy(() => import('./loan-trieu/Screen').then((m) => ({ default: m.LoanTrieuScreen }))),
  'co-ty-phu': lazy(() => import('./co-ty-phu/Screen').then((m) => ({ default: m.CoTyPhuScreen }))),
  'khai-hoang': lazy(() => import('./khai-hoang/Screen').then((m) => ({ default: m.KhaiHoangScreen }))),
  'gian-diep': lazy(() => import('./gian-diep/Screen').then((m) => ({ default: m.GianDiepScreen }))),
  'ho-so-mat': lazy(() => import('./ho-so-mat/Screen').then((m) => ({ default: m.HoSoMatScreen }))),
  'ma-soi': lazy(() => import('./ma-soi/Screen').then((m) => ({ default: m.MaSoiScreen }))),
  've-doan': lazy(() => import('./ve-doan/Screen').then((m) => ({ default: m.VeDoanScreen }))),
  'bi-a': lazy(() => import('./bi-a/Screen').then((m) => ({ default: m.BiAScreen }))),
};

export function getGameScreen(gameId: string) {
  return SCREEN_MAP[gameId] ?? null;
}
