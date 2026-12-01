export interface SpyWordPair {
  civilian: string;
  spy: string;
  hintsCivilian: string[];
  hintsSpy: string[];
}

export const SPY_WORD_PAIRS: readonly SpyWordPair[] = [
  { civilian: 'Cà phê', spy: 'Trà sữa', hintsCivilian: ['đắng nhẹ', 'buổi sáng', 'tỉnh táo'], hintsSpy: ['ngọt béo', 'có trân châu', 'uống lạnh'] },
  { civilian: 'Xe máy', spy: 'Xe đạp', hintsCivilian: ['đổ xăng', 'có gương', 'chạy nhanh'], hintsSpy: ['đạp chân', 'không khói', 'tập thể dục'] },
  { civilian: 'Mèo', spy: 'Hổ', hintsCivilian: ['nuôi trong nhà', 'kêu meo', 'thích cá'], hintsSpy: ['chúa sơn lâm', 'có vằn lớn', 'trong rừng'] },
  { civilian: 'Phở', spy: 'Bún bò', hintsCivilian: ['bánh dẹt', 'hành lá', 'nước trong'], hintsSpy: ['sợi tròn', 'sa tế cay', 'mùi sả'] },
  { civilian: 'Biển', spy: 'Hồ', hintsCivilian: ['nước mặn', 'có sóng lớn', 'bãi cát'], hintsSpy: ['nước ngọt', 'lặng sóng', 'giữa đất liền'] },
  { civilian: 'Máy tính', spy: 'Điện thoại', hintsCivilian: ['bàn phím rời', 'màn hình lớn', 'để trên bàn'], hintsSpy: ['bỏ túi', 'nghe gọi', 'cảm ứng nhỏ'] },
  { civilian: 'Mùa hè', spy: 'Mùa thu', hintsCivilian: ['nắng gắt', 'nghỉ mát', 'tiếng ve'], hintsSpy: ['lá vàng', 'gió mát', 'trung thu'] },
  { civilian: 'Bóng đá', spy: 'Bóng rổ', hintsCivilian: ['dùng chân', 'khung thành', '11 người'], hintsSpy: ['ném rổ', 'dùng tay', 'sân gỗ'] },
  { civilian: 'Bánh mì', spy: 'Xôi', hintsCivilian: ['vỏ giòn', 'kẹp thịt', 'lò nướng'], hintsSpy: ['gạo nếp', 'lá chuối', 'ăn sáng'] },
  { civilian: 'Đàn guitar', spy: 'Đàn piano', hintsCivilian: ['6 dây', 'ôm trước ngực', 'gảy phím'], hintsSpy: ['phím trắng đen', 'ngồi chơi', 'nhiều quãng'] },
  { civilian: 'Bệnh viện', spy: 'Hiệu thuốc', hintsCivilian: ['bác sĩ khám', 'nằm viện', 'xe cấp cứu'], hintsSpy: ['mua đơn thuốc', 'dược sĩ', 'quầy nhỏ'] },
  { civilian: 'Sân bay', spy: 'Nhà ga', hintsCivilian: ['máy bay', 'hộ chiếu', 'đường băng'], hintsSpy: ['tàu hỏa', 'đường ray', 'toa tàu'] },
  { civilian: 'Mặt trời', spy: 'Mặt trăng', hintsCivilian: ['ban ngày', 'tỏa nhiệt', 'chói chang'], hintsSpy: ['ban đêm', 'thủy triều', 'hình lưỡi liềm'] },
  { civilian: 'Sách', spy: 'Báo', hintsCivilian: ['nhiều chương', 'bìa cứng', 'đọc lâu'], hintsSpy: ['tin tức ngày', 'giấy mỏng', 'cập nhật nhanh'] },
  { civilian: 'Bơi lội', spy: 'Lặn biển', hintsCivilian: ['hồ bơi', 'sải tay', 'kính bơi'], hintsSpy: ['bình dưỡng khí', 'san hô', 'dưới sâu'] },
  { civilian: 'Kem', spy: 'Sữa chua', hintsCivilian: ['đông lạnh', 'ốc quế', 'tan chảy'], hintsSpy: ['lên men', 'vị chua nhẹ', 'tốt tiêu hóa'] },
  { civilian: 'Thư viện', spy: 'Hiệu sách', hintsCivilian: ['mượn về', 'yên tĩnh', 'thẻ đọc'], hintsSpy: ['mua trả tiền', 'sách mới', 'quầy thu ngân'] },
  { civilian: 'Kính râm', spy: 'Kính cận', hintsCivilian: ['chống nắng', 'tròng tối', 'đi biển'], hintsSpy: ['nhìn rõ chữ', 'đo độ', 'đeo hằng ngày'] },
  { civilian: 'Áo mưa', spy: 'Ô (Dù)', hintsCivilian: ['mặc lên người', 'chống ướt', 'đi xe máy'], hintsSpy: ['cầm tay', 'gấp gọn', 'che nắng mưa'] },
  { civilian: 'Chó', spy: 'Sói', hintsCivilian: ['giữ nhà', 'vẫy đuôi', 'trung thành'], hintsSpy: ['hú đêm', 'sống bầy đàn', 'hoang dã'] },
  { civilian: 'Núi', spy: 'Đồi', hintsCivilian: ['rất cao', 'đỉnh tuyết', 'leo núi'], hintsSpy: ['thoai thoải', 'trồng chè', 'thấp hơn'] },
  { civilian: 'Đồng hồ', spy: 'La bàn', hintsCivilian: ['xem giờ', 'kim giây', 'đeo tay'], hintsSpy: ['chỉ hướng Bắc', 'đi rừng', 'từ trường'] },
  { civilian: 'Tủ lạnh', spy: 'Máy lạnh', hintsCivilian: ['bảo quản thức ăn', 'ngăn đá', 'trong bếp'], hintsSpy: ['làm mát phòng', 'treo tường', 'điều khiển'] },
  { civilian: 'Rạp phim', spy: 'Sân khấu kịch', hintsCivilian: ['màn chiếu lớn', 'bỏng ngô', 'phim điện ảnh'], hintsSpy: ['diễn trực tiếp', 'màn nhung', 'khán đài'] },
  { civilian: 'Bút bi', spy: 'Bút chì', hintsCivilian: ['mực xanh', 'bấm ngòi', 'không tẩy'], hintsSpy: ['lõi than', 'tẩy được', 'gọt ngòi'] },
  { civilian: 'Giày thể thao', spy: 'Dép lê', hintsCivilian: ['buộc dây', 'chạy bộ', 'đi tất'], hintsSpy: ['xỏ nhanh', 'thoáng chân', 'đi trong nhà'] },
  { civilian: 'Cầu lông', spy: 'Quần vợt', hintsCivilian: ['quả cầu lông', 'vợt nhẹ', 'trong nhà'], hintsSpy: ['bóng nỉ vàng', 'sân lớn', 'vợt nặng'] },
  { civilian: 'Chùa', spy: 'Nhà thờ', hintsCivilian: ['thắp hương', 'tượng Phật', 'mái cong'], hintsSpy: ['tháp chuông', 'thánh giá', 'cầu nguyện'] },
  { civilian: 'Lẩu', spy: 'Nướng', hintsCivilian: ['nồi nước dùng', 'nhúng rau', 'sôi sùng sục'], hintsSpy: ['vỉ than hồng', 'khói thơm', 'xèo xèo'] },
  { civilian: 'Bão', spy: 'Mưa rào', hintsCivilian: ['gió giật mạnh', 'cảnh báo', 'cây đổ'], hintsSpy: ['tạnh nhanh', 'mát mẻ', 'cầu vồng'] },
  { civilian: 'Bàn phím', spy: 'Chuột máy tính', hintsCivilian: ['gõ chữ', 'nhiều nút', 'phím cách'], hintsSpy: ['di chuyển trỏ', 'cuộn trang', 'nhấp đúp'] },
];

export interface DrawPrompt {
  word: string;
  difficulty: 'easy' | 'medium' | 'hard';
  points: number;
  /** Simple normalized stroke template (0..100 coordinates) so offline Bot can draw! */
  botStrokes: { x: number; y: number }[][];
}

export const DRAW_PROMPTS: readonly DrawPrompt[] = [
  {
    word: 'ngôi nhà',
    difficulty: 'easy',
    points: 60,
    botStrokes: [
      [{ x: 20, y: 45 }, { x: 50, y: 15 }, { x: 80, y: 45 }],
      [{ x: 25, y: 45 }, { x: 25, y: 85 }, { x: 75, y: 85 }, { x: 75, y: 45 }],
      [{ x: 43, y: 85 }, { x: 43, y: 62 }, { x: 57, y: 62 }, { x: 57, y: 85 }],
    ],
  },
  {
    word: 'mặt trời',
    difficulty: 'easy',
    points: 60,
    botStrokes: [
      [{ x: 50, y: 30 }, { x: 65, y: 35 }, { x: 70, y: 50 }, { x: 65, y: 65 }, { x: 50, y: 70 }, { x: 35, y: 65 }, { x: 30, y: 50 }, { x: 35, y: 35 }, { x: 50, y: 30 }],
      [{ x: 50, y: 12 }, { x: 50, y: 24 }],
      [{ x: 50, y: 76 }, { x: 50, y: 88 }],
      [{ x: 12, y: 50 }, { x: 24, y: 50 }],
      [{ x: 76, y: 50 }, { x: 88, y: 50 }],
    ],
  },
  {
    word: 'cây thông',
    difficulty: 'medium',
    points: 80,
    botStrokes: [
      [{ x: 50, y: 15 }, { x: 30, y: 45 }, { x: 70, y: 45 }, { x: 50, y: 15 }],
      [{ x: 50, y: 35 }, { x: 22, y: 72 }, { x: 78, y: 72 }, { x: 50, y: 35 }],
      [{ x: 45, y: 72 }, { x: 45, y: 90 }, { x: 55, y: 90 }, { x: 55, y: 72 }],
    ],
  },
  {
    word: 'con cá',
    difficulty: 'medium',
    points: 80,
    botStrokes: [
      [{ x: 20, y: 50 }, { x: 45, y: 32 }, { x: 72, y: 50 }, { x: 45, y: 68 }, { x: 20, y: 50 }],
      [{ x: 72, y: 50 }, { x: 88, y: 35 }, { x: 88, y: 65 }, { x: 72, y: 50 }],
      [{ x: 32, y: 46 }, { x: 34, y: 46 }],
    ],
  },
  {
    word: 'đồng hồ',
    difficulty: 'hard',
    points: 100,
    botStrokes: [
      [{ x: 50, y: 20 }, { x: 75, y: 30 }, { x: 80, y: 50 }, { x: 70, y: 75 }, { x: 50, y: 80 }, { x: 30, y: 75 }, { x: 20, y: 50 }, { x: 30, y: 30 }, { x: 50, y: 20 }],
      [{ x: 50, y: 50 }, { x: 50, y: 32 }],
      [{ x: 50, y: 50 }, { x: 66, y: 50 }],
    ],
  },
  {
    word: 'chiếc thuyền',
    difficulty: 'medium',
    points: 80,
    botStrokes: [
      [{ x: 18, y: 62 }, { x: 82, y: 62 }, { x: 68, y: 80 }, { x: 32, y: 80 }, { x: 18, y: 62 }],
      [{ x: 50, y: 62 }, { x: 50, y: 22 }, { x: 74, y: 52 }, { x: 50, y: 52 }],
    ],
  },
  {
    word: 'quả táo',
    difficulty: 'easy',
    points: 60,
    botStrokes: [
      [{ x: 50, y: 30 }, { x: 72, y: 35 }, { x: 74, y: 65 }, { x: 50, y: 82 }, { x: 26, y: 65 }, { x: 28, y: 35 }, { x: 50, y: 30 }],
      [{ x: 50, y: 30 }, { x: 54, y: 16 }],
    ],
  },
  {
    word: 'bông hoa',
    difficulty: 'easy',
    points: 60,
    botStrokes: [
      [{ x: 50, y: 40 }, { x: 60, y: 25 }, { x: 70, y: 40 }, { x: 50, y: 55 }, { x: 30, y: 40 }, { x: 40, y: 25 }, { x: 50, y: 40 }],
      [{ x: 50, y: 55 }, { x: 50, y: 88 }],
    ],
  },
  {
    word: 'chiếc cốc',
    difficulty: 'easy',
    points: 60,
    botStrokes: [
      [{ x: 30, y: 28 }, { x: 34, y: 82 }, { x: 66, y: 82 }, { x: 70, y: 28 }, { x: 30, y: 28 }],
      [{ x: 70, y: 40 }, { x: 82, y: 45 }, { x: 82, y: 62 }, { x: 68, y: 66 }],
    ],
  },
  {
    word: 'đám mây',
    difficulty: 'easy',
    points: 60,
    botStrokes: [
      [{ x: 25, y: 62 }, { x: 75, y: 62 }, { x: 78, y: 45 }, { x: 60, y: 32 }, { x: 38, y: 36 }, { x: 22, y: 48 }, { x: 25, y: 62 }],
    ],
  },
  {
    word: 'ngôi sao',
    difficulty: 'easy',
    points: 60,
    botStrokes: [
      [{ x: 50, y: 14 }, { x: 62, y: 78 }, { x: 20, y: 38 }, { x: 80, y: 38 }, { x: 38, y: 78 }, { x: 50, y: 14 }],
    ],
  },
  {
    word: 'trái tim',
    difficulty: 'easy',
    points: 60,
    botStrokes: [
      [{ x: 50, y: 82 }, { x: 20, y: 46 }, { x: 32, y: 24 }, { x: 50, y: 36 }, { x: 68, y: 24 }, { x: 80, y: 46 }, { x: 50, y: 82 }],
    ],
  },
  {
    word: 'cái ô',
    difficulty: 'medium',
    points: 80,
    botStrokes: [
      [{ x: 18, y: 48 }, { x: 50, y: 20 }, { x: 82, y: 48 }, { x: 18, y: 48 }],
      [{ x: 50, y: 48 }, { x: 50, y: 82 }, { x: 60, y: 84 }],
    ],
  },
  {
    word: 'quyển sách',
    difficulty: 'medium',
    points: 80,
    botStrokes: [
      [{ x: 20, y: 28 }, { x: 50, y: 34 }, { x: 80, y: 28 }, { x: 80, y: 76 }, { x: 50, y: 82 }, { x: 20, y: 76 }, { x: 20, y: 28 }],
      [{ x: 50, y: 34 }, { x: 50, y: 82 }],
    ],
  },
  {
    word: 'xe đạp',
    difficulty: 'hard',
    points: 100,
    botStrokes: [
      [{ x: 25, y: 65 }, { x: 35, y: 65 }, { x: 25, y: 75 }, { x: 15, y: 65 }, { x: 25, y: 55 }],
      [{ x: 75, y: 65 }, { x: 85, y: 65 }, { x: 75, y: 75 }, { x: 65, y: 65 }, { x: 75, y: 55 }],
      [{ x: 25, y: 65 }, { x: 48, y: 42 }, { x: 75, y: 65 }, { x: 45, y: 65 }, { x: 25, y: 65 }],
    ],
  },
  {
    word: 'con mèo',
    difficulty: 'medium',
    points: 80,
    botStrokes: [
      [{ x: 30, y: 40 }, { x: 34, y: 20 }, { x: 45, y: 34 }, { x: 55, y: 34 }, { x: 66, y: 20 }, { x: 70, y: 40 }, { x: 66, y: 68 }, { x: 34, y: 68 }, { x: 30, y: 40 }],
    ],
  },
  {
    word: 'cây kem',
    difficulty: 'easy',
    points: 60,
    botStrokes: [
      [{ x: 36, y: 46 }, { x: 50, y: 86 }, { x: 64, y: 46 }, { x: 36, y: 46 }],
      [{ x: 36, y: 46 }, { x: 50, y: 22 }, { x: 64, y: 46 }],
    ],
  },
  {
    word: 'kính mắt',
    difficulty: 'medium',
    points: 80,
    botStrokes: [
      [{ x: 20, y: 44 }, { x: 44, y: 44 }, { x: 44, y: 62 }, { x: 20, y: 62 }, { x: 20, y: 44 }],
      [{ x: 56, y: 44 }, { x: 80, y: 44 }, { x: 80, y: 62 }, { x: 56, y: 62 }, { x: 56, y: 44 }],
      [{ x: 44, y: 50 }, { x: 56, y: 50 }],
    ],
  },
  {
    word: 'tên lửa',
    difficulty: 'hard',
    points: 100,
    botStrokes: [
      [{ x: 50, y: 14 }, { x: 66, y: 45 }, { x: 66, y: 74 }, { x: 34, y: 74 }, { x: 34, y: 45 }, { x: 50, y: 14 }],
      [{ x: 34, y: 65 }, { x: 20, y: 82 }, { x: 34, y: 74 }],
      [{ x: 66, y: 65 }, { x: 80, y: 82 }, { x: 66, y: 74 }],
    ],
  },
  {
    word: 'cái kéo',
    difficulty: 'hard',
    points: 100,
    botStrokes: [
      [{ x: 25, y: 25 }, { x: 75, y: 75 }],
      [{ x: 75, y: 25 }, { x: 25, y: 75 }],
    ],
  },
];

export const CLUE_SUSPECTS = ['Bác sĩ Lam', 'Bà Hồng', 'Đại tá Vàng', 'Cô Tím', 'Ông Xanh', 'Tiểu thư Trắng'] as const;
export const CLUE_ROOMS = ['Phòng Khách', 'Thư Viện', 'Nhà Bếp', 'Phòng Đọc', 'Sảnh Chính', 'Vườn Kính'] as const;
export const CLUE_WEAPONS = ['Chân Nến', 'Dao Găm', 'Ống Tuýp', 'Dây Thừng', 'Cờ Lê', 'Bình Cổ'] as const;
