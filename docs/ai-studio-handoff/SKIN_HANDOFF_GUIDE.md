# Hướng Dẫn Bàn Giao Lớp `skins/` Cho Google AI Studio

## Cấu trúc lớp Skin (`apps/web/src/skins/`)
- `types.ts`: Hợp đồng TypeScript gồm `GameCoverProps`, `CardArtProps`, `DiceArtProps`, `GameSkin`.
- `common.art.tsx`: Bộ minh họa mặc định cho ảnh bìa 25 game (`DefaultGameCover`), lá bài (`DefaultCardArt`), và xúc xắc (`DefaultDiceArt`).
- `common.skin.css`: CSS mặc định cho `.skin-card`, `.skin-dice`.
- `registry.tsx`: Bảng ánh xạ `SKIN_OVERRIDES` theo `gameId`.

## Cách AI Studio thay skin cho 1 game bất kỳ (ví dụ `co-vua` hoặc `tien-len`)
1. Tạo `apps/web/src/skins/<game-id>.art.tsx` dựa trên `GameSkin` trong `types.ts`.
2. Tạo `apps/web/src/skins/<game-id>.skin.css` (nếu cần CSS riêng cho quân cờ/lá bài/ảnh bìa).
3. Import CSS và gán vào `SKIN_OVERRIDES['<game-id>']` trong `apps/web/src/skins/registry.tsx`.
4. Nếu muốn đổi giao diện bìa sảnh hàng loạt cho cả 25 game, AI Studio có thể nâng cấp trực tiếp `DefaultGameCover` trong `common.art.tsx`.
