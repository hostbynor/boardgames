# Đặc Tả Kiến Trúc Clean-Room Từ Khảo Sát `rea`

- **Đối tượng khảo sát**: `https://dautri.com`
- **Phương pháp**: Quan sát thụ động qua `rea` (`capture_browser_scenario` trên Desktop `1280×720` và Mobile `390×844`)
- **Nguyên tắc**: Chỉ trích xuất kiến trúc, luồng màn hình, mô hình phòng và danh mục trò chơi; toàn bộ mã nguồn `boardgames` được viết mới 100% clean-room theo chuẩn `design.md` (Nor Design System v1.0).

## Các đặc tả hành vi đã xác nhận
1. **Guest-first Identity**: Người chơi vào sảnh chơi ngay không bị chặn bởi màn hình đăng nhập; tên và avatar sinh ngẫu nhiên và lưu cục bộ.
2. **Presence & Lobby**: Hiển thị số người đang online/rảnh/đang chơi, danh sách phòng công khai lọc theo game, ô nhập mã phòng 6 ký tự.
3. **Create Room Dialog**: Cho phép chọn chế độ công khai/riêng tư, cấu hình luật riêng theo từng game (kích thước bàn, số quân thắng, chặn 2 đầu...).
4. **Dual-Transport**: Cùng một danh mục 25 game hoạt động được cả Online (Colyseus WebSocket) và Offline (LocalEngineTransport + PWA Service Worker).
5. **Responsive Mobile-first**: Tự động thích ứng giữa Desktop sidebar và Mobile drawer, nút bấm ≥ 44px, không cuộn ngang ở 360px.
