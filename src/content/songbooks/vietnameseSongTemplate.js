// src/content/songbooks/vietnameseSongTemplate.js
// Copy this example into vietnameseSongCatalog.js when adding a new built-in Vietnamese song.
// Do NOT ship copyrighted modern songs unless you have permission/public-domain proof.

import { NOTE as N, note, rest, chord, repeat, createVietnameseSongLesson } from './vietnameseSongAuthoring.js';

export const EXAMPLE_VIETNAMESE_SONG_LESSON = createVietnameseSongLesson({
  id: 'vn_custom_001',
  title: 'Tên bài Việt Nam mới',
  category: 'schoolHomeland',
  level: 2,
  tempo: 76,
  meter: '4/4',
  key: 'C',
  focus: 'melody',
  rightsStatus: 'traditional_folk_arrangement',
  rightsNote: 'Bài dân gian/truyền thống hoặc bản đã có quyền sử dụng hợp lệ.',
  sourceCredit: 'Ghi nguồn/tác giả/giấy phép tại đây nếu có.',
  sequence: repeat([
    note(N.C4), note(N.D4), note(N.E4), note(N.G4),
    note(N.E4), note(N.D4), note(N.C4, 2), rest(1),
    chord([N.C3, N.E4]), note(N.G4), note(N.A4), note(N.G4),
    note(N.E4), note(N.D4), note(N.C4, 3)
  ], 3),
  objectives: [
    'Đọc đúng giai điệu chính.',
    'Giữ nhịp đều và kết câu rõ ràng.',
    'Chơi trọn bài bằng Wait Mode.'
  ]
});
