// src/content/songbooks/vietnameseSongAuthoring.js
// v35: Vietnamese Songbook Authoring Toolkit.
// Purpose: make it safe and easy to add/edit Vietnamese songbook lessons without touching course engines.

import {
  SONG_RIGHTS_TYPES,
  VIETNAMESE_SONGBOOK_CATEGORIES,
  VIETNAMESE_SONG_CATALOG
} from './vietnameseSongCatalog.js';

export const VIETNAMESE_SONGBOOK_AUTHORING_VERSION = 35;

export const NOTE = Object.freeze({
  C2: 36, Db2: 37, D2: 38, Eb2: 39, E2: 40, F2: 41, Gb2: 42, G2: 43, Ab2: 44, A2: 45, Bb2: 46, B2: 47,
  C3: 48, Db3: 49, D3: 50, Eb3: 51, E3: 52, F3: 53, Gb3: 54, G3: 55, Ab3: 56, A3: 57, Bb3: 58, B3: 59,
  C4: 60, Db4: 61, D4: 62, Eb4: 63, E4: 64, F4: 65, Gb4: 66, G4: 67, Ab4: 68, A4: 69, Bb4: 70, B4: 71,
  C5: 72, Db5: 73, D5: 74, Eb5: 75, E5: 76, F5: 77, Gb5: 78, G5: 79, Ab5: 80, A5: 81, Bb5: 82, B5: 83,
  C6: 84, Db6: 85, D6: 86, Eb6: 87, E6: 88, F6: 89, Gb6: 90, G6: 91, Ab6: 92, A6: 93, Bb6: 94, B6: 95
});

export function note(notes, duration = 1, label = '') {
  return { notes: Array.isArray(notes) ? notes : [notes], duration, label };
}

export function rest(duration = 1) {
  return { rest: true, notes: [], duration };
}

export function chord(notes, duration = 1, label = '') {
  return note(notes, duration, label || 'chord');
}

export function repeat(sequence, count = 2) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    out.push(...sequence.map((step) => ({ ...step, notes: step.notes ? [...step.notes] : [] })));
  }
  return out;
}

export function transpose(sequence, semitones = 0) {
  return sequence.map((step) => step.rest
    ? { ...step }
    : { ...step, notes: (step.notes || []).map((pitch) => Number(pitch) + semitones) });
}

export function createVietnameseSongLesson({
  id,
  title,
  category = 'schoolHomeland',
  level = 1,
  tempo = 76,
  meter = '4/4',
  key = 'C',
  sequence = [],
  focus = 'melody',
  style = 'vietnamese-school-song',
  rightsStatus = SONG_RIGHTS_TYPES.TRADITIONAL_FOLK_ARRANGEMENT,
  rightsNote = 'Chỉ thêm vào app khi bài là dân gian/truyền thống, public domain đã xác minh, tự soạn, hoặc đã có giấy phép.',
  sourceCredit = '',
  arranger = 'Piano Academy built-in educational arrangement',
  objectives = [],
  teacherNotes = [],
  practice = []
} = {}) {
  if (!id || !title) throw new Error('createVietnameseSongLesson requires id and title');
  const categoryInfo = VIETNAMESE_SONGBOOK_CATEGORIES[category] || VIETNAMESE_SONGBOOK_CATEGORIES.schoolHomeland;
  const safeLevel = Math.max(1, Math.min(10, Number(level) || 1));
  const passScore = safeLevel <= 2 ? 88 : safeLevel <= 4 ? 90 : 92;
  const masterScore = Math.min(98, passScore + 4);
  return {
    id,
    title,
    goal: `Chơi trọn vẹn bản ${title} trong nhóm ${categoryInfo.label}.`,
    theory: [
      `Nhóm: ${categoryInfo.label}.`,
      rightsNote
    ],
    practice: practice.length ? practice : [
      'Nghe mẫu một lần trước khi luyện.',
      'Luyện tay phải bằng Wait Mode, sau đó ghép tay trái.',
      'Dùng Loop Measure cho câu khó trước khi chơi cả bài.'
    ],
    mission: `Hoàn thành toàn bài ở ${tempo} BPM với accuracy tối thiểu ${passScore}%.`,
    coachTips: teacherNotes.length ? teacherNotes : [
      'Giữ nhịp đều, ưu tiên câu nhạc rõ ràng.',
      'Tay trái đệm nhẹ, không lấn giai điệu.'
    ],
    notes: sequence,
    tempo,
    meter,
    key,
    skills: ['reading', focus, safeLevel >= 3 ? 'bothHands' : 'rightHand'].filter(Boolean),
    difficulty: safeLevel,
    estimatedMinutes: 8 + safeLevel * 2,
    objectives: objectives.length ? objectives : [
      'Đọc đúng cao độ và tiết tấu chính.',
      'Chơi trọn vẹn bài không dừng giữa câu.',
      'Giữ sắc thái mộc mạc, rõ nhịp.'
    ],
    masteryTarget: {
      accuracy: masterScore,
      passAccuracy: passScore,
      completion: 90,
      streak: Math.max(6, safeLevel + 5)
    },
    curriculum: {
      family: 'vietnamese-songbook',
      track: 'songbook',
      editable: true,
      editableFile: 'src/content/songbooks/vietnameseSongCatalog.js',
      authoringFile: 'src/content/songbooks/vietnameseSongAuthoring.js'
    },
    songbook: {
      category,
      categoryLabel: categoryInfo.label,
      level: safeLevel,
      focus,
      style,
      isFullPiece: true,
      compositionOrigin: rightsStatus,
      rightsStatus,
      rightsNote,
      sourceCredit,
      arranger,
      canShipBuiltIn: rightsStatus !== SONG_RIGHTS_TYPES.REQUIRES_LICENSE
    }
  };
}

export function validateVietnameseSongLesson(lesson) {
  const errors = [];
  const warnings = [];
  if (!lesson || typeof lesson !== 'object') return { ok: false, errors: ['Lesson must be an object'], warnings };
  if (!lesson.id) errors.push('Missing id');
  if (!lesson.title) errors.push('Missing title');
  if (!Array.isArray(lesson.notes) || lesson.notes.length < 16) warnings.push('Song should contain at least 16 note/rest steps; full pieces should usually contain 40+ steps.');
  if (!lesson.songbook?.category) errors.push('Missing songbook.category');
  if (!VIETNAMESE_SONGBOOK_CATEGORIES[lesson.songbook?.category]) errors.push(`Unknown songbook category: ${lesson.songbook?.category}`);
  if (lesson.songbook?.rightsStatus === SONG_RIGHTS_TYPES.REQUIRES_LICENSE && lesson.songbook?.canShipBuiltIn !== false) {
    errors.push('Licensed/copyrighted songs must not be shipped built-in unless canShipBuiltIn is false or proof is added.');
  }
  if (!lesson.songbook?.rightsNote) warnings.push('Missing rights note');
  if (!lesson.masteryTarget?.accuracy) warnings.push('Missing mastery target accuracy');
  return { ok: errors.length === 0, errors, warnings };
}

export function validateVietnameseSongCatalog(catalog = VIETNAMESE_SONG_CATALOG) {
  const errors = [];
  const warnings = [];
  const ids = new Set();
  for (const lesson of catalog) {
    if (ids.has(lesson.id)) errors.push(`Duplicate song id: ${lesson.id}`);
    ids.add(lesson.id);
    const result = validateVietnameseSongLesson(lesson);
    errors.push(...result.errors.map((msg) => `${lesson.id || 'unknown'}: ${msg}`));
    warnings.push(...result.warnings.map((msg) => `${lesson.id || 'unknown'}: ${msg}`));
  }
  return {
    version: VIETNAMESE_SONGBOOK_AUTHORING_VERSION,
    ok: errors.length === 0,
    total: catalog.length,
    errors,
    warnings
  };
}
