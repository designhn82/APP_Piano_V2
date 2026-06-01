// src/content/songbooks/vietnameseSongCourseAdapter.js
// Adapts Vietnamese songbook items into normal course levels so Course/Academy engines can consume them unchanged.

import {
  VIETNAMESE_SONGBOOK_VERSION,
  VIETNAMESE_SONG_CATALOG,
  VIETNAMESE_SONGBOOK_CATEGORIES,
  getVietnameseSongbookStats
} from './vietnameseSongCatalog.js';

export { VIETNAMESE_SONGBOOK_VERSION, VIETNAMESE_SONG_CATALOG, VIETNAMESE_SONGBOOK_CATEGORIES, getVietnameseSongbookStats };

function byLevel(catalog = VIETNAMESE_SONG_CATALOG) {
  const map = new Map();
  for (const item of catalog) {
    const level = Number(item.songbook?.level || 1);
    if (!map.has(level)) map.set(level, []);
    map.get(level).push(item);
  }
  return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
}

export function buildVietnameseSongbookCourse(catalog = VIETNAMESE_SONG_CATALOG) {
  return byLevel(catalog).map(([level, lessons]) => ({
    level: `VN Songbook ${level} - Dân ca/đồng dao Việt Nam`,
    description: `Bộ bài piano học sinh level ${level} dựa trên dân ca, đồng dao và chất liệu truyền thống Việt Nam; ca khúc hiện đại có tác giả cần import file có giấy phép.` ,
    curriculum: {
      version: VIETNAMESE_SONGBOOK_VERSION,
      family: 'vietnamese-songbook',
      track: 'songbook',
      editableModule: 'src/content/songbooks/vietnameseSongCatalog.js'
    },
    lessons: lessons.map((lesson, index) => ({
      ...lesson,
      prerequisiteIds: Array.isArray(lesson.prerequisiteIds) ? lesson.prerequisiteIds : index > 0 ? [lessons[index - 1].id] : []
    }))
  }));
}

export const VIETNAMESE_SONGBOOK_COURSE = buildVietnameseSongbookCourse();
