# Đặc Tả 20 Trò Chơi Dành Cho Google AI Studio (7 Lô)

Mỗi game bên dưới đã được thiết kế khớp với 1 trong 5 Primitive trong `packages/game-core/src/primitives/` và có 1 game mẫu tương ứng để AI Studio tham khảo cấu trúc.

## Lô 1 · Cờ cổ điển & lưới (Tham khảo mẫu: `caro`)
1. **Bắn Tàu (`ban-tau`)** · `grid-board` · 2 người · `hasHiddenInfo: true`
   - Bàn 10×10 cho mỗi người, giai đoạn `place` (đặt 5 tàu kích thước 5,4,3,3,2) → `battle` (bắn tọa độ).
   - `sanitizeStateForPlayer`: ẩn vị trí tàu chưa bị bắn của đối thủ.
2. **Ô Ăn Quan (`o-an-quan`)** · `grid-board` · 2 người · `hasHiddenInfo: false`
   - 12 ô (10 ô dân mỗi ô 5 sỏi, 2 ô quan mỗi ô 10 điểm). Nước đi `{ pitIndex, direction: 'left' | 'right' }`.
   - Hỗ trợ rải quân, ăn cách ô, rải lại 5 sỏi khi hết dân trên phần sân mình.
3. **Domino (`domino`)** · `grid-board` · 2–4 người · `hasHiddenInfo: true`
   - Bộ 28 quân (0–0 đến 6–6), mỗi người 7 quân, đánh khớp 2 đầu bàn hoặc rút/bỏ lượt.

## Lô 2 · Cờ chiến thuật sâu (Tham khảo mẫu: `caro`)
4. **Cờ Vua (`co-vua`)** · `grid-board` · 2 người · `hasHiddenInfo: false`
   - Bàn 8×8, đủ luật đi quân, nhập thành, bắt tốt qua đường, phong cấp, chiếu & chiếu bí. Bot đánh giá vật chất + vị trí.
5. **Cờ Tướng (`co-tuong`)** · `grid-board` · 2 người · `hasHiddenInfo: false`
   - Bàn 9×10, đủ Tướng, Sĩ, Tượng, Xe, Pháo (nhảy ngòi), Mã (cản chân), Tốt (qua sông), luật cấm lộ mặt tướng.

## Lô 3 · Bài phổ thông (Tham khảo mẫu: `uno`)
6. **Tiến Lên (`tien-len`)** · `card-deck` · 2–4 người · `hasHiddenInfo: true`
   - Bộ 52 lá (3♠ nhỏ nhất → 2♥ lớn nhất), đánh lẻ/đôi/sám/sảnh/tứ quý/đôi thông chặt heo.
7. **Poker (`poker`)** · `card-deck` · 2–6 người · `hasHiddenInfo: true`
   - Texas Hold'em: 2 lá tẩy + 5 lá chung (Flop, Turn, River), hành động `fold | check | call | raise`.
8. **Bài Bịp (`bai-bip`)** · `card-deck` · 2–4 người · `hasHiddenInfo: true`
   - Đánh úp bài và khai báo hạng bài; người khác có thể bấm `Bắt bịp` để lật kiểm tra.

## Lô 4 · Bài chiến thuật & đặc biệt (Tham khảo mẫu: `uno`)
9. **Scoundrel (`scoundrel`)** · `card-deck` · 1–4 người · `hasHiddenInfo: false`
   - Dungeon crawler bằng bộ bài 52 lá (Bích/Chuồn = quái vật, Cơ = hồi máu, Rô = vũ khí), mỗi phòng 4 lá.
10. **Đảo Chính / Coup (`dao-chinh`)** · `card-deck` · 2–6 người · `hasHiddenInfo: true`
    - Mỗi người 2 lá nhân vật ẩn + 2 xu; thực hiện hành động, thách đấu nói dối, chặn hành động.
11. **Mèo Nổ (`meo-no`)** · `card-deck` · 2–5 người · `hasHiddenInfo: true`
    - Rút bài né bom, lá Gỡ Bom (Defuse), Xem trước 3 lá, Bỏ lượt, Tấn công, Xào bài.

## Lô 5 · Bài vai trò phức tạp (Tham khảo mẫu: `uno` + `partyDeduction`)
12. **Loạn Triều / Bang (`loan-trieu`)** · `card-deck` · 4–7 người · `hasHiddenInfo: true`
    - Vai trò: Cảnh sát (công khai), Phó, Phản tặc, Kẻ phản bội; tầm bắn, Bang, Né, Bia.

## Lô 6 · Board game kinh tế & bản đồ (Tham khảo mẫu: `co-ca-ngua`)
13. **Cờ Tỷ Phú (`co-ty-phu`)** · `dice-board` · 2–6 người · `hasHiddenInfo: false`
    - Bàn 24–32 ô rút gọn thân thiện mobile, tung 2 xúc xắc, mua đất, xây nhà, trả tiền thuê, ô Cơ hội/Khí vận.
14. **Khai Hoang / Catan (`khai-hoang`)** · `dice-board` · 3–4 người · `hasHiddenInfo: false`
    - Bản đồ lục giác 19 ô tài nguyên, tung 2 xúc xắc nhận tài nguyên, xây đường/làng/thành phố, đổi 4:1 hoặc với người chơi.
15. **Lãnh Địa / Carcassonne (`lanh-dia`)** · `grid-board` · 2–5 người · `hasHiddenInfo: false`
    - Rút & xoay mảnh bản đồ đặt khớp cạnh (đường/thành/đồng), đặt quân Meeple tính điểm.

## Lô 7 · Party, Vẽ & Vật lý 2D (Tham khảo mẫu: `noi-tu` & `bowling`)
16. **Gián Điệp (`gian-diep`)** · `party-deduction` · 3–12 người · `hasHiddenInfo: true`
    - Đa số nhận từ khóa A, 1–2 gián điệp nhận từ khóa B tương tự; mô tả theo lượt & bỏ phiếu loại.
17. **Hồ Sơ Mật (`ho-so-mat`)** · `party-deduction` · 3–6 người · `hasHiddenInfo: true`
    - Cơ chế phá án kiểu Cluedo: máy giấu 1 nghi phạm, 1 địa điểm, 1 hung khí; người chơi hỏi 1 người + 1 nơi + 1 món, người đầu tiên có lá khớp bí mật cho xem 1 lá, sổ tay tự ghi loại trừ để buộc tội đúng.
18. **Ma Sói (`ma-soi`)** · `party-deduction` · 5–14 người · `hasHiddenInfo: true`
    - Chu kỳ Đêm (Sói cắn, Tiên tri soi, Bảo vệ che) → Ngày (thảo luận & treo cổ).
19. **Họa Thánh (`ve-doan`)** · `party-deduction` · 2–12 người · `hasHiddenInfo: true`
    - 1 người vẽ trên Canvas 2D (đồng bộ danh sách nét `Stroke[]` qua `TMove`), người khác nhập từ đoán.
20. **Bi-a lỗ (`bi-a`)** · `physics-2d` · 2 người · `hasHiddenInfo: false`
    - Bàn 8-ball thu gọn, dùng `stepPhysics2D` mô phỏng va chạm bi cái, bi mục tiêu và 6 lỗ.
