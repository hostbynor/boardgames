import { normalizeVietnamesePhrase, splitSyllables } from '../primitives/partyDeduction.js';

/**
 * Curated offline Vietnamese 2-syllable word bank for Nối Từ.
 * Structured to form rich chains so both human players and bots can play 100% offline.
 */
export const VI_COMPOUND_WORDS: readonly string[] = [
  'an toàn', 'toàn diện', 'diện tích', 'tích cực', 'cực kỳ', 'kỳ diệu', 'diệu kỳ', 'kỳ vọng', 'vọng cổ', 'cổ điển',
  'điển hình', 'hình ảnh', 'ảnh hưởng', 'hưởng ứng', 'ứng dụng', 'dụng cụ', 'cụ thể', 'thể thao', 'thao tác', 'tác phẩm',
  'phẩm chất', 'chất lượng', 'lượng giác', 'giác quan', 'quan tâm', 'tâm lý', 'lý tưởng', 'tưởng tượng', 'tượng đài', 'đài phun',
  'bình minh', 'minh bạch', 'bạch tuộc', 'tuộc biển', 'biển cả', 'cả nước', 'nước ngọt', 'ngọt ngào', 'ngào ngạt',
  'bầu trời', 'trời đất', 'đất nước', 'nước mắt', 'mắt kính', 'kính trọng', 'trọng tâm', 'tâm huyết', 'huyết áp',
  'bàn thắng', 'thắng lợi', 'lợi ích', 'ích kỷ', 'kỷ niệm', 'niệm phật', 'bàn tay', 'tay nghề', 'nghề nghiệp', 'nghiệp vụ',
  'cà phê', 'phê bình', 'bình yên', 'yên tĩnh', 'tĩnh tâm', 'tâm sự', 'sự kiện', 'kiện toàn', 'toàn bộ', 'bộ nhớ',
  'cảm xúc', 'xúc động', 'động lực', 'lực lượng', 'lượng tử', 'tử tế', 'tế bào', 'bào chữa', 'chữa lành', 'lành mạnh',
  'câu chuyện', 'chuyện trò', 'trò chơi', 'chơi đùa', 'đùa giỡn', 'cây xanh', 'xanh biếc', 'xanh tươi', 'tươi đẹp', 'đẹp đẽ',
  'chiến thắng', 'chiến thuật', 'thuật toán', 'toán học', 'học tập', 'tập trung', 'trung thực', 'thực tế', 'tế nhị',
  'chủ đề', 'đề tài', 'tài năng', 'năng lượng', 'lượng mưa', 'mưa rào', 'rào cản', 'cản trở', 'trở ngại', 'ngại ngùng',
  'công nghệ', 'nghệ thuật', 'nghệ sĩ', 'sĩ quan', 'quan sát', 'sát cánh', 'cánh đồng', 'đồng hồ', 'hồ sơ', 'sơ đồ',
  'đồng đội', 'đội hình', 'hình học', 'học sinh', 'sinh viên', 'viên mãn', 'mãn nhãn', 'nhãn hiệu', 'hiệu quả', 'quả cảm',
  'độc lập', 'lập trình', 'trình độ', 'độ lượng', 'đối thủ', 'thủ công', 'công bằng', 'bằng hữu', 'hữu ích',
  'giải pháp', 'pháp luật', 'luật lệ', 'lệ phí', 'phí tổn', 'tổn thương', 'thương yêu', 'yêu quý', 'quý giá', 'giá trị',
  'gia đình', 'đình công', 'công việc', 'việc làm', 'làm quen', 'quen thuộc', 'thuộc tính', 'tính cách', 'cách mạng', 'mạng lưới',
  'hạnh phúc', 'phúc hậu', 'hậu quả', 'quả bóng', 'bóng đá', 'đá quý', 'quý mến', 'mến khách', 'khách sạn', 'sạn đạo',
  'hòa bình', 'bình tĩnh', 'tĩnh lặng', 'lặng lẽ', 'hành trình', 'trình bày', 'bày tỏ', 'tỏ tình', 'tình bạn', 'bạn bè',
  'hy vọng', 'vọng âm', 'âm nhạc', 'nhạc cụ', 'cụm từ', 'từ điển', 'điển tích', 'tích lũy', 'lũy thừa', 'thừa nhận',
  'kết quả', 'quả nhiên', 'nhiên liệu', 'liệu pháp', 'pháp sư', 'sư phạm', 'phạm vi', 'vi mô', 'mô hình', 'hình thức',
  'khám phá', 'phá cách', 'cách thức', 'thức ăn', 'ăn uống', 'uống nước', 'nước hoa', 'hoa hồng', 'hồng hào', 'hào hứng',
  'khoa học', 'học hỏi', 'hỏi thăm', 'thăm quan', 'quan hệ', 'hệ thống', 'thống nhất', 'nhất quán', 'quán quân', 'quân tử',
  'kinh nghiệm', 'nghiệm thu', 'thu hoạch', 'hoạch định', 'định hướng', 'hướng dẫn', 'dẫn đầu', 'đầu tư', 'tư duy', 'duy trì',
  'kỹ năng', 'năng động', 'động viên', 'viên chức', 'chức năng', 'năng suất', 'suất ăn', 'ăn ý', 'ý nghĩa', 'nghĩa vụ',
  'lịch sử', 'sử dụng', 'dụng ý', 'ý tưởng', 'tưởng nhớ', 'nhớ nhung', 'lời nói', 'nói chuyện', 'chuyện phiếm',
  'mặt trời', 'trời xanh', 'mây trắng', 'trắng tinh', 'tinh tế', 'tế công', 'công phu', 'phu nhân', 'nhân loại', 'loại hình',
  'mùa xuân', 'xuân sắc', 'sắc màu', 'màu sắc', 'sắc bén', 'bén duyên', 'duyên dáng', 'dáng vẻ', 'vẻ đẹp',
  'năng khiếu', 'khiếu nại', 'nại hà', 'hà nội', 'nội dung', 'dung dị', 'dị nhân', 'nhân vật', 'vật lý', 'lý do',
  'ngôn ngữ', 'ngữ pháp', 'pháp lý', 'lý trí', 'trí tuệ', 'tuệ nhãn', 'trí nhớ', 'nhớ nhà', 'nhà cửa', 'cửa sổ',
  'nhân dân', 'dân gian', 'gian nan', 'nan giải', 'giải trí', 'trí thức', 'thức dậy', 'dậy thì', 'thì thầm', 'thầm kín',
  'phong cảnh', 'cảnh đẹp', 'cảnh sát', 'sát thủ', 'thủ đô', 'đô thị', 'thị trấn', 'trấn tĩnh',
  'phương án', 'án ngữ', 'ngữ điệu', 'điệu nhảy', 'nhảy múa', 'múa lân', 'lân cận', 'cận cảnh',
  'quê hương', 'hương vị', 'vị trí', 'trí lực', 'lực sĩ', 'sĩ diện', 'diện mạo', 'mạo hiểm', 'hiểm trở',
  'sáng tạo', 'tạo hình', 'tạo hóa', 'hóa học', 'học bổng', 'sức khỏe', 'khỏe mạnh', 'mạnh mẽ', 'mẽo',
  'tài nguyên', 'nguyên tắc', 'tắc kè', 'nguyên nhân', 'nhân quả', 'quả quyết', 'quyết tâm', 'tâm điểm', 'điểm nhấn', 'nhấn mạnh',
  'thành công', 'công nhận', 'nhận thức', 'thức tỉnh', 'tỉnh táo', 'táo bạo', 'bạo lực', 'thời gian', 'gian hàng', 'hàng hóa',
  'thiên nhiên', 'nhiên hậu', 'thông minh', 'minh họa', 'họa sĩ', 'thư viện', 'viện bảo', 'thực hiện', 'hiện đại', 'đại dương',
  'tiếng việt', 'việt nam', 'nam châm', 'châm ngôn', 'ngôn từ', 'từ khóa', 'khóa học', 'học viện', 'viện trợ',
  'tinh thần', 'thần thoại', 'thoại kịch', 'kịch bản', 'bản lĩnh', 'lĩnh hội', 'hội tụ', 'tụ họp', 'họp mặt', 'mặt trăng',
  'tốc độ', 'độ cao', 'cao nguyên', 'nguyên bản', 'bản đồ', 'đồ họa', 'họa tiết', 'tiết kiệm', 'kiệm lời',
  'tương lai', 'lai lịch', 'lịch lãm', 'tự tin', 'tin cậy', 'cậy nhờ', 'nhờ vả', 'tự nhiên', 'tự do', 'do dự',
  'ước mơ', 'mơ mộng', 'mộng mơ', 'văn hóa', 'hóa thân', 'thân thiện', 'thiện cảm', 'cảm ơn', 'ơn nghĩa',
  'vũ trụ', 'trụ cột', 'cột mốc', 'mốc meo', 'vui vẻ', 'vẻ vang', 'vang dội', 'xã hội', 'hội nghị', 'nghị lực',
  'yêu thương', 'thương hiệu', 'hiệu ứng', 'ứng xử', 'xử lý', 'lý thuyết', 'thuyết trình', 'trình tự', 'tự hào', 'hào quang',
];

const WORD_SET = new Set(VI_COMPOUND_WORDS.map(normalizeVietnamesePhrase));

export function isKnownVietnameseWord(phrase: string): boolean {
  const norm = normalizeVietnamesePhrase(phrase);
  if (WORD_SET.has(norm)) return true;
  // Also allow valid 2-syllable Vietnamese phrases starting with a known syllable in dictionary mode relaxed
  return false;
}

export function findChainCandidates(lastSyllable: string, usedWords: ReadonlySet<string>): string[] {
  const target = normalizeVietnamesePhrase(lastSyllable);
  return VI_COMPOUND_WORDS.filter((word) => {
    const norm = normalizeVietnamesePhrase(word);
    if (usedWords.has(norm)) return false;
    const parts = splitSyllables(norm);
    return parts.length === 2 && parts[0] === target;
  });
}

export function getStartingWords(): string[] {
  return VI_COMPOUND_WORDS.filter((w) => {
    const parts = splitSyllables(w);
    return parts.length === 2 && findChainCandidates(parts[1], new Set([w])).length >= 2;
  });
}
