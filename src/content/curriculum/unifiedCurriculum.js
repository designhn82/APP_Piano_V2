// src/content/curriculum/unifiedCurriculum.js
// v31: Central content registry. Add/remove course modules here, not in UI files.

import { PIANO_COURSE as CORE_PIANO_COURSE } from '../../practice/PianoPracticeBank.js';
import { VIETNAMESE_SONGBOOK_COURSE, getVietnameseSongbookStats } from '../songbooks/vietnameseSongCourseAdapter.js';

export const CONTENT_REGISTRY_VERSION = 31;

export const COURSE_CONTENT_MODULES = Object.freeze([
  {
    id: 'core-curriculum',
    label: 'Core Piano Academy',
    type: 'core',
    editable: false,
    levels: CORE_PIANO_COURSE,
    description: 'Lộ trình kỹ năng chính: đọc nốt, rhythm, technique, harmony, sight-reading, repertoire.'
  },
  {
    id: 'vietnamese-songbook',
    label: 'Vietnamese Folk & School Songbook',
    type: 'songbook',
    editable: true,
    levels: VIETNAMESE_SONGBOOK_COURSE,
    description: 'Bài piano học sinh dựa trên dân ca, đồng dao và chất liệu truyền thống Việt Nam; ca khúc hiện đại có tác giả được thêm qua import khi có giấy phép.',
    stats: getVietnameseSongbookStats()
  }
]);

export const PIANO_COURSE_UNIFIED = COURSE_CONTENT_MODULES.flatMap((module) =>
  module.levels.map((level) => ({
    ...level,
    contentModuleId: module.id,
    contentModuleLabel: module.label,
    curriculum: {
      ...(level.curriculum || {}),
      contentModuleId: module.id,
      contentModuleLabel: module.label,
      registryVersion: CONTENT_REGISTRY_VERSION
    }
  }))
);

export const CORE_LESSON_COUNT = CORE_PIANO_COURSE.reduce((sum, level) => sum + (level.lessons?.length || 0), 0);
export const VIETNAMESE_SONGBOOK_LESSON_COUNT = VIETNAMESE_SONGBOOK_COURSE.reduce((sum, level) => sum + (level.lessons?.length || 0), 0);
export const UNIFIED_LESSON_COUNT = PIANO_COURSE_UNIFIED.reduce((sum, level) => sum + (level.lessons?.length || 0), 0);

export function getContentRegistrySummary() {
  return {
    version: CONTENT_REGISTRY_VERSION,
    totalLessons: UNIFIED_LESSON_COUNT,
    coreLessons: CORE_LESSON_COUNT,
    vietnameseSongbookLessons: VIETNAMESE_SONGBOOK_LESSON_COUNT,
    modules: COURSE_CONTENT_MODULES.map((module) => ({
      id: module.id,
      label: module.label,
      type: module.type,
      editable: module.editable,
      levelCount: module.levels.length,
      lessonCount: module.levels.reduce((sum, level) => sum + (level.lessons?.length || 0), 0),
      description: module.description,
      stats: module.stats || null
    }))
  };
}
