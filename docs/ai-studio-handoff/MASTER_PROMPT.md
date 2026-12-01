# MASTER PROMPT CHO GOOGLE AI STUDIO · TÙY BIẾN ART STYLE & SKIN (`boardgames · Nor`)

> Toàn bộ **25/25 trò chơi** (logic, AI Bot, đồng bộ Colyseus Online, Offline PWA và bố cục Desktop/Mobile `100dvh`) đã được Antigravity hoàn thiện và kiểm thử 100%.
> **Nhiệm vụ duy nhất của Google AI Studio**: Nâng cấp **Art Style, minh họa SVG, lá bài, quân cờ, xúc xắc và chất liệu giao diện** bên trong thư mục `apps/web/src/skins/` theo đúng tinh thần **Nor Design System (`design.md` + `design.local.md`)**.

---

## Prompt chuẩn (Copy nguyên văn đưa vào Google AI Studio)

```text
Làm đúng theo design.md (Nor Design System v1.0, Mức C · Làm việc) và design.local.md.
Chỉ được sửa hoặc tạo mới các file bên trong thư mục:
  apps/web/src/skins/

TUYỆT ĐỐI KHÔNG sửa:
- packages/game-core/** (logic game đã khóa và đạt 100/100 contract tests)
- apps/server/**
- apps/web/src/games/**/Screen.tsx (bố cục khung 100dvh và sự kiện onMove đã khóa)
- apps/web/src/styles/nor.css

Quy tắc bắt buộc khi thiết kế Skin cho từng trò chơi:
1. Mỗi trò chơi cần làm đẹp tạo cặp file:
   - apps/web/src/skins/<game-id>.art.tsx (export `<CamelId>Skin: GameSkin` gồm `Cover`, `Card`, `Dice`)
   - apps/web/src/skins/<game-id>.skin.css (chỉ dùng token màu từ nor.css và --team-1..--team-4 theo design.local.md)
2. Đăng ký skin mới vào `apps/web/src/skins/registry.tsx` (`SKIN_OVERRIDES['<game-id>'] = ...`).
3. Mọi thành phần dùng màu phe bắt buộc phải đi kèm ký hiệu chữ, số hoặc hình học (không phụ thuộc duy nhất vào màu sắc).
4. Tôn trọng `prefers-reduced-motion` cho mọi hiệu ứng CSS.
5. Kích thước nút chạm tối thiểu 44px, không tràn ngang ở màn hình 360px.
```
