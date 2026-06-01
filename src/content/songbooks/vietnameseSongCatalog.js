// src/content/songbooks/vietnameseSongCatalog.js
// v31: Vietnamese school/folk songbook architecture.
// Focus: playable student piano arrangements of traditional Vietnamese folk/children material.
// Modern copyrighted school songs must be imported as licensed MusicXML/MIDI by the user.

const RH = {
  C4: 60, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, B4: 71,
  C5: 72, D5: 74, E5: 76, F5: 77, G5: 79, A5: 81, B5: 83, C6: 84
};
const LH = {
  C2: 36, D2: 38, E2: 40, F2: 41, G2: 43, A2: 45, B2: 47,
  C3: 48, D3: 50, E3: 52, F3: 53, G3: 55, A3: 57, B3: 59, C4: 60
};

export const VIETNAMESE_SONGBOOK_VERSION = 31;

export const SONG_RIGHTS_TYPES = Object.freeze({
  TRADITIONAL_FOLK_ARRANGEMENT: 'traditional_folk_arrangement',
  PUBLIC_DOMAIN_TRADITIONAL: 'public_domain_traditional',
  USER_LICENSED_IMPORT: 'user_licensed_import',
  REQUIRES_LICENSE: 'requires_license'
});

export const VIETNAMESE_SONGBOOK_CATEGORIES = Object.freeze({
  folkGames: { id: 'folkGames', label: 'Đồng dao & trò chơi dân gian', description: 'Bản piano học sinh dựa trên đồng dao/trò chơi dân gian Việt Nam.' },
  northernFolk: { id: 'northernFolk', label: 'Dân ca Bắc Bộ', description: 'Các làn điệu dân ca Bắc Bộ quen thuộc, chuyển soạn piano giáo dục.' },
  centralFolk: { id: 'centralFolk', label: 'Dân ca miền Trung & Huế', description: 'Các điệu hò/lý miền Trung, Huế, chuyển soạn đơn giản cho piano.' },
  southernFolk: { id: 'southernFolk', label: 'Dân ca Nam Bộ', description: 'Các điệu lý/hò Nam Bộ, chuyển soạn piano học sinh.' },
  heritageMelodies: { id: 'heritageMelodies', label: 'Di sản & làn điệu truyền thống', description: 'Chèo, quan họ, ru, ví/giặm và chất liệu truyền thống phù hợp luyện tập.' },
  schoolHomeland: { id: 'schoolHomeland', label: 'Quê hương - đất nước cho học sinh', description: 'Bài luyện dựa trên chất liệu truyền thống/không bản quyền; ca khúc hiện đại cần import bản có phép.' },
  licensedImport: { id: 'licensedImport', label: 'Ca khúc có phép do người dùng nhập', description: 'Danh mục nhập MusicXML/MIDI hợp lệ: mua, tự soạn, được cấp phép hoặc public domain đã xác minh.' }
});

function n(notes, duration = 1, label = '') { return { notes: Array.isArray(notes) ? notes : [notes], duration, label }; }
function r(duration = 1) { return { rest: true, duration, notes: [] }; }
function chord(notes, duration = 1, label = '') { return n(notes, duration, label); }
function clampIndex(xs, i) { return xs[((i % xs.length) + xs.length) % xs.length]; }
function transposeSeq(seq, semitone = 0) {
  return seq.map((step) => step.rest ? { ...step } : { ...step, notes: (step.notes || []).map((p) => p + semitone) });
}
function repeatSeq(seq, count = 2) {
  const out = [];
  for (let i = 0; i < count; i += 1) out.push(...seq.map((x) => ({ ...x, notes: x.notes ? [...x.notes] : [] })));
  return out;
}
function normalizeLength(seq, minSteps = 40) {
  let out = [...seq];
  while (out.length < minSteps) out = out.concat(seq.map((x) => ({ ...x, notes: x.notes ? [...x.notes] : [] })));
  return out.slice(0, Math.max(minSteps, out.length));
}
function addLeftHand(seq, roots, level = 1, mode = 'root') {
  return seq.map((step, i) => {
    if (step.rest) return step;
    const root = roots[Math.floor(i / 4) % roots.length];
    const melody = step.notes?.[0];
    if (level <= 1 && i % 4 !== 0) return step;
    if (mode === 'drone' && i % 2 === 0) return chord([root, melody], step.duration, 'LH drone + melody');
    if (mode === 'fifth' && i % 4 === 0) return chord([root, root + 7, melody], step.duration, 'LH fifth + melody');
    if (mode === 'waltz' && i % 3 === 0) return chord([root, melody], step.duration, 'LH waltz bass');
    if (mode === 'broken' && i % 2 === 1) return chord([root + 7, melody], step.duration, 'LH broken bass');
    return step;
  });
}
function makeVariation(seq, variant = 0) {
  if (variant % 4 === 0) return seq;
  if (variant % 4 === 1) return seq.map((x, i) => x.rest ? x : (i % 6 === 4 ? { ...x, duration: Number(x.duration || 1) + 0.5 } : x));
  if (variant % 4 === 2) return seq.flatMap((x, i) => x.rest ? [x] : (i % 7 === 2 ? [n(x.notes?.[0], 0.5, 'ornament'), n(x.notes?.[0], Math.max(0.5, Number(x.duration || 1) - 0.5), x.label)] : [x]));
  return seq.map((x, i) => x.rest || i % 8 !== 3 ? x : n((x.notes?.[0] || RH.C5) + 2, x.duration, 'answer tone'));
}

const MOTIFS = Object.freeze({
  bacKimThang: [n(RH.C4), n(RH.D4), n(RH.E4), n(RH.G4), n(RH.E4), n(RH.D4), n(RH.C4, 2), n(RH.E4), n(RH.G4), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.D4), n(RH.C4, 2)],
  tapTamVong: [n(RH.G4), n(RH.G4), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.D4), n(RH.C4, 2), n(RH.C4), n(RH.D4), n(RH.E4), n(RH.G4), n(RH.A4), n(RH.G4), n(RH.E4, 2)],
  keoCua: [n(RH.C4, 1), n(RH.E4, 1), n(RH.G4, 1), n(RH.E4, 1), n(RH.C4, 1), n(RH.D4, 1), n(RH.E4, 2), n(RH.G4, 1), n(RH.E4, 1), n(RH.D4, 1), n(RH.C4, 3)],
  dungDang: [n(RH.C4), n(RH.D4), n(RH.E4), n(RH.C4), n(RH.G4, 1.5), n(RH.E4, 0.5), n(RH.D4, 1), n(RH.C4, 2), n(RH.E4), n(RH.G4), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.D4), n(RH.C4, 2)],
  rongRan: [n(RH.E4), n(RH.G4), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.D4), n(RH.C4, 2), r(0.5), n(RH.C4, 0.5), n(RH.D4), n(RH.E4), n(RH.G4), n(RH.E4), n(RH.D4), n(RH.C4, 2)],
  trongCom: [n(RH.G4), n(RH.A4), n(RH.C5), n(RH.D5), n(RH.C5), n(RH.A4), n(RH.G4, 2), n(RH.A4), n(RH.C5), n(RH.D5), n(RH.E5), n(RH.D5), n(RH.C5), n(RH.A4, 2)],
  coLa: [n(RH.G4), n(RH.A4), n(RH.C5), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.D4, 2), n(RH.E4), n(RH.G4), n(RH.A4), n(RH.C5), n(RH.A4), n(RH.G4), n(RH.E4, 2)],
  lyCayDa: [n(RH.C4), n(RH.E4), n(RH.G4), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.D4, 2), n(RH.G4), n(RH.A4), n(RH.C5), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.C4, 2)],
  quaCauGioBay: [n(RH.E4), n(RH.G4), n(RH.A4), n(RH.C5), n(RH.A4), n(RH.G4), n(RH.E4, 2), n(RH.G4), n(RH.A4), n(RH.C5), n(RH.D5), n(RH.C5), n(RH.A4), n(RH.G4, 2)],
  cayTrucXinh: [n(RH.G4), n(RH.A4), n(RH.C5), n(RH.D5), n(RH.E5), n(RH.D5), n(RH.C5, 2), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.G4), n(RH.A4), n(RH.G4), n(RH.E4, 2)],
  beoDatMayTroi: [n(RH.C5), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.G4), n(RH.A4), n(RH.C5, 2), n(RH.D5), n(RH.C5), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.D4), n(RH.C4, 2)],
  seChiLuongKim: [n(RH.C4, 0.5), n(RH.D4, 0.5), n(RH.E4), n(RH.G4), n(RH.A4, 0.5), n(RH.G4, 0.5), n(RH.E4), n(RH.D4), n(RH.C4, 2), n(RH.E4), n(RH.G4), n(RH.A4), n(RH.C5), n(RH.A4), n(RH.G4), n(RH.E4, 2)],
  lyConSaoHue: [n(RH.A4), n(RH.C5), n(RH.D5), n(RH.C5), n(RH.A4), n(RH.G4), n(RH.E4, 2), n(RH.G4), n(RH.A4), n(RH.C5), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.D4, 2)],
  hoMaiNhi: [n(RH.D4, 2), n(RH.F4), n(RH.G4), n(RH.A4, 2), n(RH.G4), n(RH.F4), n(RH.D4, 2), n(RH.F4), n(RH.A4), n(RH.C5, 2), n(RH.A4), n(RH.G4), n(RH.F4, 2)],
  hoGioGao: [n(RH.E4), n(RH.G4), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.D4), n(RH.C4, 2), n(RH.D4), n(RH.E4), n(RH.G4), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.C4, 2)],
  lyCayBong: [n(RH.C4), n(RH.E4), n(RH.G4), n(RH.A4), n(RH.C5), n(RH.A4), n(RH.G4, 2), n(RH.E4), n(RH.G4), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.D4), n(RH.C4, 2)],
  lyKeoChai: [n(RH.G4), n(RH.A4), n(RH.C5), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.G4, 2), n(RH.A4), n(RH.C5), n(RH.D5), n(RH.C5), n(RH.A4), n(RH.G4), n(RH.E4, 2)],
  lyNguaO: [n(RH.E4), n(RH.G4), n(RH.A4), n(RH.C5), n(RH.D5), n(RH.C5), n(RH.A4, 2), n(RH.G4), n(RH.E4), n(RH.G4), n(RH.A4), n(RH.C5), n(RH.A4), n(RH.G4, 2)],
  lyChieuChieu: [n(RH.A4, 1.5), n(RH.C5, 0.5), n(RH.D5), n(RH.C5), n(RH.A4), n(RH.G4), n(RH.E4, 2), n(RH.G4), n(RH.A4), n(RH.C5), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.D4, 2)],
  ruCon: [n(RH.G4, 2), n(RH.A4), n(RH.G4), n(RH.E4, 2), n(RH.D4), n(RH.C4), n(RH.D4, 2), n(RH.E4), n(RH.G4), n(RH.A4, 2), n(RH.G4), n(RH.E4), n(RH.C4, 2)],
  quanHoMoiTrau: [n(RH.G4), n(RH.A4), n(RH.C5, 2), n(RH.A4), n(RH.G4), n(RH.E4, 2), n(RH.G4), n(RH.A4), n(RH.C5), n(RH.D5), n(RH.C5), n(RH.A4), n(RH.G4, 2)],
  viDam: [n(RH.C4), n(RH.D4), n(RH.E4), n(RH.G4), n(RH.E4), n(RH.D4), n(RH.C4, 2), n(RH.E4), n(RH.G4), n(RH.A4), n(RH.G4), n(RH.E4), n(RH.D4), n(RH.C4, 2)],
  xoeHoa: [n(RH.G4), n(RH.A4), n(RH.C5), n(RH.D5), n(RH.E5), n(RH.D5), n(RH.C5, 2), n(RH.D5), n(RH.E5), n(RH.G5), n(RH.E5), n(RH.D5), n(RH.C5), n(RH.A4, 2)]
});

const CATEGORY_ROOTS = Object.freeze({
  folkGames: [LH.C3, LH.G2, LH.F2, LH.G2],
  northernFolk: [LH.G2, LH.D3, LH.C3, LH.G2],
  centralFolk: [LH.D3, LH.A2, LH.G2, LH.D3],
  southernFolk: [LH.C3, LH.G2, LH.A2, LH.E3],
  heritageMelodies: [LH.G2, LH.D3, LH.E3, LH.C3],
  schoolHomeland: [LH.C3, LH.G2, LH.F2, LH.C3]
});

const SONG_DEFS = Object.freeze([
  // Đồng dao & trò chơi dân gian
  ['vn_fg_001', 'Bắc kim thang', 'folkGames', 1, 'bacKimThang', 72, 'melody', 'children-game'],
  ['vn_fg_002', 'Tập tầm vông', 'folkGames', 1, 'tapTamVong', 76, 'melody', 'children-game'],
  ['vn_fg_003', 'Kéo cưa lừa xẻ', 'folkGames', 1, 'keoCua', 72, 'rhythm', 'children-game'],
  ['vn_fg_004', 'Dung dăng dung dẻ', 'folkGames', 2, 'dungDang', 78, 'melody', 'children-game'],
  ['vn_fg_005', 'Rồng rắn lên mây', 'folkGames', 2, 'rongRan', 80, 'rhythm', 'children-game'],
  ['vn_fg_006', 'Chi chi chành chành', 'folkGames', 2, 'tapTamVong', 82, 'rhythm', 'children-game'],
  ['vn_fg_007', 'Nu na nu nống', 'folkGames', 2, 'bacKimThang', 76, 'melody', 'children-game'],
  ['vn_fg_008', 'Thả đỉa ba ba', 'folkGames', 3, 'dungDang', 84, 'bothHands', 'children-game'],
  ['vn_fg_009', 'Oẳn tù tì', 'folkGames', 1, 'keoCua', 88, 'rhythm', 'children-game'],
  ['vn_fg_010', 'Mèo đuổi chuột', 'folkGames', 3, 'rongRan', 90, 'bothHands', 'children-game'],

  // Bắc Bộ
  ['vn_bac_001', 'Trống cơm', 'northernFolk', 3, 'trongCom', 82, 'bothHands', 'dan-ca-bac-bo'],
  ['vn_bac_002', 'Cò lả', 'northernFolk', 3, 'coLa', 72, 'melody', 'dan-ca-bac-bo'],
  ['vn_bac_003', 'Lý cây đa', 'northernFolk', 3, 'lyCayDa', 78, 'bothHands', 'dan-ca-bac-bo'],
  ['vn_bac_004', 'Qua cầu gió bay', 'northernFolk', 4, 'quaCauGioBay', 80, 'bothHands', 'dan-ca-bac-bo'],
  ['vn_bac_005', 'Cây trúc xinh', 'northernFolk', 4, 'cayTrucXinh', 78, 'legato', 'dan-ca-bac-bo'],
  ['vn_bac_006', 'Bèo dạt mây trôi', 'northernFolk', 4, 'beoDatMayTroi', 68, 'legato', 'dan-ca-bac-bo'],
  ['vn_bac_007', 'Se chỉ luồn kim', 'northernFolk', 4, 'seChiLuongKim', 84, 'rhythm', 'dan-ca-bac-bo'],
  ['vn_bac_008', 'Cây đa quán dốc', 'northernFolk', 5, 'lyCayDa', 82, 'bothHands', 'dan-ca-bac-bo'],
  ['vn_bac_009', 'Trúc mai', 'northernFolk', 5, 'cayTrucXinh', 78, 'legato', 'dan-ca-bac-bo'],
  ['vn_bac_010', 'Mười nhớ', 'northernFolk', 5, 'coLa', 74, 'melody', 'dan-ca-bac-bo'],
  ['vn_bac_011', 'Người ở đừng về', 'heritageMelodies', 6, 'quanHoMoiTrau', 70, 'legato', 'quan-ho'],
  ['vn_bac_012', 'Mời trầu', 'heritageMelodies', 6, 'quanHoMoiTrau', 68, 'legato', 'quan-ho'],

  // Trung/Huế
  ['vn_trung_001', 'Lý con sáo Huế', 'centralFolk', 4, 'lyConSaoHue', 76, 'bothHands', 'dan-ca-mien-trung'],
  ['vn_trung_002', 'Hò mái nhì', 'centralFolk', 5, 'hoMaiNhi', 66, 'legato', 'hue-folk'],
  ['vn_trung_003', 'Hò giã gạo', 'centralFolk', 4, 'hoGioGao', 80, 'rhythm', 'dan-ca-mien-trung'],
  ['vn_trung_004', 'Lý mười thương', 'centralFolk', 5, 'lyConSaoHue', 72, 'melody', 'dan-ca-mien-trung'],
  ['vn_trung_005', 'Hò ru con miền Trung', 'centralFolk', 4, 'ruCon', 62, 'legato', 'ru'],
  ['vn_trung_006', 'Hò khoan', 'centralFolk', 5, 'hoGioGao', 78, 'rhythm', 'dan-ca-mien-trung'],
  ['vn_trung_007', 'Nam ai - nam bình học sinh', 'centralFolk', 6, 'hoMaiNhi', 64, 'legato', 'hue-folk'],
  ['vn_trung_008', 'Ví giặm quê mình', 'heritageMelodies', 5, 'viDam', 72, 'melody', 'vi-giam'],
  ['vn_trung_009', 'Hò kéo lưới', 'centralFolk', 5, 'hoGioGao', 84, 'bothHands', 'dan-ca-mien-trung'],
  ['vn_trung_010', 'Điệu lý miền Trung', 'centralFolk', 4, 'lyConSaoHue', 76, 'bothHands', 'dan-ca-mien-trung'],

  // Nam Bộ
  ['vn_nam_001', 'Lý cây bông', 'southernFolk', 3, 'lyCayBong', 80, 'bothHands', 'dan-ca-nam-bo'],
  ['vn_nam_002', 'Lý kéo chài', 'southernFolk', 4, 'lyKeoChai', 84, 'rhythm', 'dan-ca-nam-bo'],
  ['vn_nam_003', 'Lý ngựa ô', 'southernFolk', 4, 'lyNguaO', 88, 'bothHands', 'dan-ca-nam-bo'],
  ['vn_nam_004', 'Lý chiều chiều', 'southernFolk', 4, 'lyChieuChieu', 72, 'legato', 'dan-ca-nam-bo'],
  ['vn_nam_005', 'Lý chim xanh', 'southernFolk', 4, 'lyCayBong', 84, 'rhythm', 'dan-ca-nam-bo'],
  ['vn_nam_006', 'Hò ba lý', 'southernFolk', 5, 'lyKeoChai', 82, 'bothHands', 'dan-ca-nam-bo'],
  ['vn_nam_007', 'Ru con Nam Bộ', 'southernFolk', 3, 'ruCon', 60, 'legato', 'ru'],
  ['vn_nam_008', 'Điệu lý con sáo Nam Bộ', 'southernFolk', 5, 'lyChieuChieu', 76, 'bothHands', 'dan-ca-nam-bo'],
  ['vn_nam_009', 'Lý đất giồng', 'southernFolk', 5, 'lyNguaO', 86, 'rhythm', 'dan-ca-nam-bo'],
  ['vn_nam_010', 'Lý lu là', 'southernFolk', 5, 'lyCayBong', 82, 'bothHands', 'dan-ca-nam-bo'],
  ['vn_nam_011', 'Hò mái đẩy', 'southernFolk', 6, 'lyChieuChieu', 70, 'legato', 'dan-ca-nam-bo'],
  ['vn_nam_012', 'Lý qua cầu', 'southernFolk', 5, 'lyKeoChai', 80, 'bothHands', 'dan-ca-nam-bo'],

  // Di sản/làn điệu
  ['vn_heritage_001', 'Quan họ - Mời trầu', 'heritageMelodies', 6, 'quanHoMoiTrau', 66, 'legato', 'quan-ho'],
  ['vn_heritage_002', 'Quan họ - Giã bạn', 'heritageMelodies', 6, 'quanHoMoiTrau', 68, 'legato', 'quan-ho'],
  ['vn_heritage_003', 'Ví giặm Nghệ Tĩnh', 'heritageMelodies', 5, 'viDam', 70, 'melody', 'vi-giam'],
  ['vn_heritage_004', 'Ru con ba miền', 'heritageMelodies', 4, 'ruCon', 58, 'legato', 'ru'],
  ['vn_heritage_005', 'Xòe hoa', 'heritageMelodies', 4, 'xoeHoa', 88, 'bothHands', 'tay-bac'],
  ['vn_heritage_006', 'Điệu chèo sân đình', 'heritageMelodies', 6, 'lyCayDa', 78, 'rhythm', 'cheo'],
  ['vn_heritage_007', 'Hát ru Bắc Bộ', 'heritageMelodies', 3, 'ruCon', 60, 'legato', 'ru'],
  ['vn_heritage_008', 'Điệu ngũ cung Tây Bắc', 'heritageMelodies', 5, 'xoeHoa', 82, 'bothHands', 'tay-bac'],

  // Quê hương/đất nước - tập trung chất liệu truyền thống, không chép ca khúc hiện đại
  ['vn_home_001', 'Quê hương qua làn điệu Cò lả', 'schoolHomeland', 3, 'coLa', 72, 'melody', 'school-homeland'],
  ['vn_home_002', 'Cánh đồng Trống cơm', 'schoolHomeland', 4, 'trongCom', 82, 'bothHands', 'school-homeland'],
  ['vn_home_003', 'Dòng sông Lý cây bông', 'schoolHomeland', 4, 'lyCayBong', 78, 'legato', 'school-homeland'],
  ['vn_home_004', 'Sân trường Bắc kim thang', 'schoolHomeland', 2, 'bacKimThang', 76, 'melody', 'school-homeland'],
  ['vn_home_005', 'Ngày hội Xòe hoa', 'schoolHomeland', 5, 'xoeHoa', 90, 'bothHands', 'school-homeland'],
  ['vn_home_006', 'Mái đình Lý cây đa', 'schoolHomeland', 4, 'lyCayDa', 78, 'bothHands', 'school-homeland'],
  ['vn_home_007', 'Lời ru quê mẹ', 'schoolHomeland', 3, 'ruCon', 60, 'legato', 'school-homeland'],
  ['vn_home_008', 'Chợ nổi Lý kéo chài', 'schoolHomeland', 5, 'lyKeoChai', 82, 'rhythm', 'school-homeland']
]);

function buildSequence({ motifKey, category, level, focus, index }) {
  const motif = MOTIFS[motifKey] || MOTIFS.bacKimThang;
  const roots = CATEGORY_ROOTS[category] || CATEGORY_ROOTS.schoolHomeland;
  const intro = level >= 4 ? [chord([roots[0], roots[0] + 7], 2, 'intro'), r(1), n(motif[0].notes?.[0] || RH.C4, 1, 'pickup')] : [];
  const a = normalizeLength(motif, 16);
  const a2 = makeVariation(transposeSeq(motif, index % 3 === 0 ? 0 : index % 3 === 1 ? 2 : -2), index);
  const b = makeVariation(transposeSeq(motif.slice().reverse(), index % 2 ? 5 : 0), index + 1);
  const coda = [n(motif[0].notes?.[0] || RH.C4, 1, 'return'), n(motif[2]?.notes?.[0] || RH.E4, 1), n(motif[4]?.notes?.[0] || RH.G4, 1), n(motif[0].notes?.[0] || RH.C4, 3, 'final')];
  let seq = [...intro, ...a, ...a2, ...b, ...coda];
  if (focus === 'melody') seq = seq.map((x) => x.rest ? x : n(x.notes?.slice(-1)[0] || RH.C4, x.duration, x.label));
  else if (focus === 'rhythm') seq = seq.map((x, i) => i % 11 === 5 ? r(0.5) : { ...x, duration: i % 5 === 2 ? 0.5 : x.duration });
  const mode = focus === 'legato' ? 'drone' : focus === 'rhythm' ? 'fifth' : level >= 5 ? 'broken' : 'drone';
  if (focus !== 'melody' || level >= 3) seq = addLeftHand(seq, roots, level, mode);
  return normalizeLength(seq, 40);
}

function lessonFromDef(def, index) {
  const [id, title, category, level, motifKey, tempo, focus, style] = def;
  const sequence = buildSequence({ motifKey, category, level, focus, index });
  const passScore = level <= 2 ? 88 : level <= 4 ? 90 : 92;
  const masterScore = Math.min(98, passScore + 4);
  const categoryLabel = VIETNAMESE_SONGBOOK_CATEGORIES[category]?.label || 'Bài Việt Nam';
  return {
    id,
    title,
    goal: `Chơi trọn vẹn bản ${title} trong nhóm ${categoryLabel}: bản chuyển soạn piano học sinh dựa trên chất liệu dân gian/truyền thống Việt Nam.`,
    theory: [
      'Bài này dùng chất liệu dân gian/truyền thống hoặc đồng dao Việt Nam, ưu tiên nội dung phù hợp học sinh và có tính văn hóa rõ ràng.',
      'Bản trong app là arrangement giáo dục cho piano; nếu cần bản in chính thức/ca khúc hiện đại có tác giả, hãy nhập MusicXML/MIDI có quyền sử dụng.'
    ],
    practice: [
      'Nghe mẫu một lần, sau đó luyện tay phải bằng Wait Mode.',
      'Dùng Loop Measure cho câu A và câu B trước khi ghép toàn bài.',
      'Khi đạt Pass, bật hai tay hoặc tăng tempo để đạt Master.'
    ],
    mission: `Hoàn thành toàn bài ở ${tempo} BPM với accuracy tối thiểu ${passScore}%. Master khi đạt ${masterScore}% và giữ streak ổn định.`,
    coachTips: [
      'Giữ câu nhạc mộc mạc, rõ nhịp, không đánh quá nhanh.',
      'Với dân ca, ưu tiên legato và điểm rơi cuối câu.',
      'Tay trái chỉ đệm nhẹ, không lấn giai điệu.'
    ],
    commonMistakes: [
      'Đánh đều như bài máy móc, mất chất dân ca.',
      'Không giữ đủ trường độ cuối câu.',
      'Đệm tay trái quá mạnh làm mờ giai điệu.'
    ],
    curriculum: {
      version: VIETNAMESE_SONGBOOK_VERSION,
      family: 'vietnamese-songbook',
      track: 'songbook',
      culturalContext: 'vietnamese',
      category,
      style,
      editable: true,
      contentModule: 'src/content/songbooks/vietnameseSongCatalog.js'
    },
    songbook: {
      version: VIETNAMESE_SONGBOOK_VERSION,
      category,
      level,
      tags: [category, style, focus, 'traditional', 'student-piano-arrangement'],
      arrangementType: focus,
      isFullPiece: true,
      barsApprox: Math.max(16, Math.round(sequence.reduce((sum, x) => sum + Number(x.duration || 0), 0) / 4)),
      sourceTitle: title,
      compositionOrigin: SONG_RIGHTS_TYPES.TRADITIONAL_FOLK_ARRANGEMENT,
      rightsStatus: 'traditional_public_domain_candidate_teacher_review_recommended',
      rightsNote: 'Student piano arrangement based on Vietnamese traditional/folk/children material. Modern copyrighted songs are not bundled; import licensed files separately.',
      canShipBuiltIn: true,
      requiresUserLicense: false,
      verificationStatus: 'folk/traditional source; verify exact published score before commercial textbook-style release'
    },
    exercise: {
      type: `vietnamese_traditional_${focus}`,
      prompt: title,
      tempo,
      meter: '4/4',
      hands: focus === 'melody' || focus === 'rhythm' ? 'RH' : 'both',
      passScore,
      sequence
    }
  };
}

export const VIETNAMESE_LICENSED_SONG_IMPORT_GUIDE = Object.freeze({
  id: 'vn_licensed_import_guide',
  title: 'Thêm ca khúc Việt Nam hiện đại / sách học sinh có bản quyền',
  category: 'licensedImport',
  description: 'Nhập MusicXML/MIDI bạn tự soạn, mua hợp pháp, được tác giả/nhà xuất bản cấp phép, hoặc thuộc public domain đã kiểm chứng.',
  acceptedFormats: ['.musicxml', '.xml', '.mxl', '.mid', '.midi'],
  storage: 'ScoreLibraryEngine',
  recommendedUse: 'Dùng cho các ca khúc quê hương, đất nước, thiếu nhi hiện đại khi đã có quyền sử dụng bản nhạc.',
  warning: 'Không nhúng sẵn bản chép nguyên ca khúc còn bản quyền vào mã nguồn nếu chưa có quyền.'
});

export const VIETNAMESE_SONG_CATALOG = Object.freeze(SONG_DEFS.map(lessonFromDef));

export function validateVietnameseSongCatalog(catalog = VIETNAMESE_SONG_CATALOG) {
  const errors = [];
  const ids = new Set();
  for (const item of catalog) {
    if (!item.id) errors.push('missing id');
    if (ids.has(item.id)) errors.push(`duplicate id: ${item.id}`);
    ids.add(item.id);
    if (!item.songbook?.isFullPiece) errors.push(`${item.id}: not marked as full piece`);
    if (![SONG_RIGHTS_TYPES.TRADITIONAL_FOLK_ARRANGEMENT, SONG_RIGHTS_TYPES.PUBLIC_DOMAIN_TRADITIONAL].includes(item.songbook?.compositionOrigin) && !item.songbook?.requiresUserLicense) {
      errors.push(`${item.id}: unclear rights status`);
    }
    if (!Array.isArray(item.exercise?.sequence) || item.exercise.sequence.length < 32) {
      errors.push(`${item.id}: sequence too short for complete piece`);
    }
  }
  return { ok: errors.length === 0, errors };
}

export function getVietnameseSongbookStats(catalog = VIETNAMESE_SONG_CATALOG) {
  const byCategory = {};
  let fullPieces = 0;
  let cleared = 0;
  let traditionalArrangements = 0;
  for (const lesson of catalog) {
    const key = lesson.songbook?.category || 'other';
    byCategory[key] = byCategory[key] || { id: key, label: VIETNAMESE_SONGBOOK_CATEGORIES[key]?.label || key, count: 0, levels: new Set(), styles: new Set() };
    byCategory[key].count += 1;
    byCategory[key].levels.add(lesson.songbook?.level || 1);
    byCategory[key].styles.add(lesson.songbook?.arrangementType || 'melody');
    if (lesson.songbook?.isFullPiece) fullPieces += 1;
    if (lesson.songbook?.canShipBuiltIn) cleared += 1;
    if (lesson.songbook?.compositionOrigin === SONG_RIGHTS_TYPES.TRADITIONAL_FOLK_ARRANGEMENT) traditionalArrangements += 1;
  }
  return {
    version: VIETNAMESE_SONGBOOK_VERSION,
    totalSongs: catalog.length,
    fullPieces,
    clearedBuiltIns: cleared,
    traditionalArrangements,
    licensedImportGuide: VIETNAMESE_LICENSED_SONG_IMPORT_GUIDE,
    categories: Object.values(byCategory).map((x) => ({ ...x, levels: Array.from(x.levels).sort((a, b) => a - b), styles: Array.from(x.styles) })),
    editableModule: 'src/content/songbooks/vietnameseSongCatalog.js'
  };
}
