import { baiBipPlugin } from './games/bai-bip/engine.js';
import { banTauPlugin } from './games/ban-tau/engine.js';
import { biAPlugin } from './games/bi-a/engine.js';
import { bowlingPlugin } from './games/bowling/engine.js';
import { caroPlugin } from './games/caro/engine.js';
import { coCaNguaPlugin } from './games/co-ca-ngua/engine.js';
import { coTuongPlugin } from './games/co-tuong/engine.js';
import { coTyPhuPlugin } from './games/co-ty-phu/engine.js';
import { coVuaPlugin } from './games/co-vua/engine.js';
import { daoChinhPlugin } from './games/dao-chinh/engine.js';
import { dominoPlugin } from './games/domino/engine.js';
import { gianDiepPlugin } from './games/gian-diep/engine.js';
import { hoSoMatPlugin } from './games/ho-so-mat/engine.js';
import { khaiHoangPlugin } from './games/khai-hoang/engine.js';
import { lanhDiaPlugin } from './games/lanh-dia/engine.js';
import { loanTrieuPlugin } from './games/loan-trieu/engine.js';
import { maSoiPlugin } from './games/ma-soi/engine.js';
import { meoNoPlugin } from './games/meo-no/engine.js';
import { noiTuPlugin } from './games/noi-tu/engine.js';
import { oAnQuanPlugin } from './games/o-an-quan/engine.js';
import { pokerPlugin } from './games/poker/engine.js';
import { scoundrelPlugin } from './games/scoundrel/engine.js';
import { tienLenPlugin } from './games/tien-len/engine.js';
import { unoPlugin } from './games/uno/engine.js';
import { veDoanPlugin } from './games/ve-doan/engine.js';
import type { GameCatalogEntry, GamePlugin } from './types.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const IMPLEMENTED_PLUGINS: readonly GamePlugin<any, any, any>[] = [
  caroPlugin,
  unoPlugin,
  coCaNguaPlugin,
  noiTuPlugin,
  bowlingPlugin,
  banTauPlugin,
  oAnQuanPlugin,
  dominoPlugin,
  coVuaPlugin,
  coTuongPlugin,
  lanhDiaPlugin,
  tienLenPlugin,
  pokerPlugin,
  baiBipPlugin,
  scoundrelPlugin,
  daoChinhPlugin,
  meoNoPlugin,
  loanTrieuPlugin,
  coTyPhuPlugin,
  khaiHoangPlugin,
  gianDiepPlugin,
  hoSoMatPlugin,
  maSoiPlugin,
  veDoanPlugin,
  biAPlugin,
];

const PLUGIN_MAP = new Map(IMPLEMENTED_PLUGINS.map((p) => [p.id, p]));

export function getGamePlugin(id: string) {
  return PLUGIN_MAP.get(id) ?? null;
}

export const FULL_GAME_CATALOG: readonly GameCatalogEntry[] = [
  // Nhóm Board game (10)
  { id: 'caro', slug: 'caro', name: 'Cờ Caro', shortDescription: 'Xếp 5 quân liên tiếp trên bàn 15×15.', category: 'board', primitiveGroup: 'grid-board', minPlayers: 2, maxPlayers: 2, badge: 'HOT', implemented: true },
  { id: 'co-vua', slug: 'co-vua', name: 'Cờ Vua', shortDescription: 'Đấu trí 64 ô theo luật FIDE chuẩn.', category: 'board', primitiveGroup: 'grid-board', minPlayers: 2, maxPlayers: 2, implemented: true },
  { id: 'co-tuong', slug: 'co-tuong', name: 'Cờ Tướng', shortDescription: 'Cờ tướng truyền thống với sông, cung và chiếu bí.', category: 'board', primitiveGroup: 'grid-board', minPlayers: 2, maxPlayers: 2, implemented: true },
  { id: 'co-ty-phu', slug: 'co-ty-phu', name: 'Cờ Tỷ Phú', shortDescription: 'Mua đất, xây nhà và thu tiền thuê bàn cờ.', category: 'board', primitiveGroup: 'dice-board', minPlayers: 2, maxPlayers: 6, badge: 'HOT', implemented: true },
  { id: 'co-ca-ngua', slug: 'co-ca-ngua', name: 'Cờ Cá Ngựa', shortDescription: 'Tung xúc xắc đưa 4 ngựa về chuồng.', category: 'board', primitiveGroup: 'dice-board', minPlayers: 2, maxPlayers: 4, implemented: true },
  { id: 'khai-hoang', slug: 'khai-hoang', name: 'Khai Hoang (Catan)', shortDescription: 'Thu thập tài nguyên, trao đổi và xây đường mở đất.', category: 'board', primitiveGroup: 'dice-board', minPlayers: 3, maxPlayers: 4, implemented: true },
  { id: 'lanh-dia', slug: 'lanh-dia', name: 'Lãnh Địa (Carcassonne)', shortDescription: 'Đặt mảnh bản đồ tạo thành phố, đường và tu viện.', category: 'board', primitiveGroup: 'grid-board', minPlayers: 2, maxPlayers: 5, implemented: true },
  { id: 'domino', slug: 'domino', name: 'Domino', shortDescription: 'Ghép quân bài chấm tương ứng, hết quân trước thắng.', category: 'board', primitiveGroup: 'grid-board', minPlayers: 2, maxPlayers: 4, implemented: true },
  { id: 'ma-soi', slug: 'ma-soi', name: 'Ma Sói', shortDescription: 'Suy luận ban ngày, hành động ban đêm theo vai trò ẩn.', category: 'board', primitiveGroup: 'party-deduction', minPlayers: 5, maxPlayers: 14, badge: 'HOT', implemented: true },
  { id: 'ban-tau', slug: 'ban-tau', name: 'Bắn Tàu', shortDescription: 'Đoán tọa độ đánh chìm hạm đội đối phương.', category: 'board', primitiveGroup: 'grid-board', minPlayers: 2, maxPlayers: 2, implemented: true },

  // Nhóm Bài (8)
  { id: 'poker', slug: 'poker', name: 'Poker', shortDescription: 'Texas Hold’em tố bài và đọc tâm lý đối thủ.', category: 'card', primitiveGroup: 'card-deck', minPlayers: 2, maxPlayers: 6, implemented: true },
  { id: 'tien-len', slug: 'tien-len', name: 'Tiến Lên', shortDescription: 'Chặt heo, đánh sảnh, hết bài trước để thắng.', category: 'card', primitiveGroup: 'card-deck', minPlayers: 2, maxPlayers: 4, implemented: true },
  { id: 'uno', slug: 'uno', name: 'Elementia (Uno)', shortDescription: 'Đánh bài cùng màu hoặc số, dùng +2/+4 lật kèo.', category: 'card', primitiveGroup: 'card-deck', minPlayers: 2, maxPlayers: 6, implemented: true },
  { id: 'bai-bip', slug: 'bai-bip', name: 'Bài Bịp', shortDescription: 'Đánh úp bài và bắt bài đối thủ nói dối.', category: 'card', primitiveGroup: 'card-deck', minPlayers: 2, maxPlayers: 4, implemented: true },
  { id: 'meo-no', slug: 'meo-no', name: 'Mèo Nổ', shortDescription: 'Rút bài né bom và dùng lá gỡ bom đúng lúc.', category: 'card', primitiveGroup: 'card-deck', minPlayers: 2, maxPlayers: 5, implemented: true },
  { id: 'loan-trieu', slug: 'loan-trieu', name: 'Loạn Triều (Bang)', shortDescription: 'Đấu súng vai trò ẩn: Cảnh sát, Phó, Phản tặc, Kẻ phản bội.', category: 'card', primitiveGroup: 'card-deck', minPlayers: 4, maxPlayers: 7, badge: 'NEW', implemented: true },
  { id: 'dao-chinh', slug: 'dao-chinh', name: 'Đảo Chính (Coup)', shortDescription: 'Lừa đối thủ bằng quyền năng nhân vật để sống sót.', category: 'card', primitiveGroup: 'card-deck', minPlayers: 2, maxPlayers: 6, implemented: true },
  { id: 'scoundrel', slug: 'scoundrel', name: 'Scoundrel', shortDescription: 'Chinh phục hầm ngục bằng bộ bài tây 52 lá.', category: 'card', primitiveGroup: 'card-deck', minPlayers: 1, maxPlayers: 4, implemented: true },

  // Nhóm Khác (7)
  { id: 'o-an-quan', slug: 'o-an-quan', name: 'Ô Ăn Quan', shortDescription: 'Trò chơi dân gian rải sỏi ăn quan tính toán từng nước.', category: 'other', primitiveGroup: 'grid-board', minPlayers: 2, maxPlayers: 2, implemented: true },
  { id: 'bi-a', slug: 'bi-a', name: 'Bi-a lỗ', shortDescription: 'Căn lực đánh bi 8 lỗ bằng vật lý 2D.', category: 'other', primitiveGroup: 'physics-2d', minPlayers: 2, maxPlayers: 2, implemented: true },
  { id: 'bowling', slug: 'bowling', name: 'Bowling', shortDescription: 'Ném bóng hạ 10 chai gỗ với vật lý 2D.', category: 'other', primitiveGroup: 'physics-2d', minPlayers: 1, maxPlayers: 4, implemented: true },
  { id: 'noi-tu', slug: 'noi-tu', name: 'Nối Từ', shortDescription: 'Nối từ ghép tiếng Việt nhanh trí, chạy 100% offline.', category: 'other', primitiveGroup: 'party-deduction', minPlayers: 1, maxPlayers: 6, badge: 'HOT', implemented: true },
  { id: 'gian-diep', slug: 'gian-diep', name: 'Gián Điệp', shortDescription: 'Mô tả từ khóa để tìm ra gián điệp ẩn mình.', category: 'other', primitiveGroup: 'party-deduction', minPlayers: 3, maxPlayers: 12, badge: 'HOT', implemented: true },
  { id: 'ho-so-mat', slug: 'ho-so-mat', name: 'Hồ Sơ Mật', shortDescription: 'Suy luận phá án 3–6 người: hỏi khéo, loại trừ dần để tìm ra nghi phạm, địa điểm và hung khí.', category: 'other', primitiveGroup: 'party-deduction', minPlayers: 3, maxPlayers: 6, badge: 'NEW', implemented: true },
  { id: 've-doan', slug: 've-doan', name: 'Họa Thánh', shortDescription: 'Vẽ nhanh và đoán từ khóa theo lượt cùng bạn bè.', category: 'other', primitiveGroup: 'party-deduction', minPlayers: 2, maxPlayers: 12, badge: 'NEW', implemented: true },
];
