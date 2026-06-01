// src/practice/CourseProgressStore.js
// Phase 11: persistent progress storage cho khóa học.
// Dùng localStorage gọn nhẹ, không lưu MusicXML lớn.

import {
  buildInitialProgress,
  updateProgressAfterReport,
  courseStats,
  recommendNextLesson
} from "./AdaptiveProgressionEngine.js";

const DEFAULT_KEY = "piano.course.progress.v11";

export function loadCourseProgress(course = [], key = DEFAULT_KEY) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return buildInitialProgress(course);

    const parsed = JSON.parse(raw);
    const initial = buildInitialProgress(course);

    return {
      ...initial,
      ...parsed
    };
  } catch {
    return buildInitialProgress(course);
  }
}

export function saveCourseProgress(progress = {}, key = DEFAULT_KEY) {
  try {
    localStorage.setItem(key, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function resetCourseProgress(course = [], key = DEFAULT_KEY) {
  const initial = buildInitialProgress(course);
  saveCourseProgress(initial, key);
  return initial;
}

export function recordLessonReport(course = [], lessonId, report = {}, key = DEFAULT_KEY, rule) {
  const current = loadCourseProgress(course, key);
  const updated = updateProgressAfterReport(current, course, lessonId, report, rule);
  saveCourseProgress(updated.progress, key);
  return updated;
}

export function getCourseProgressSummary(course = [], key = DEFAULT_KEY) {
  const progress = loadCourseProgress(course, key);
  return {
    progress,
    stats: courseStats(progress),
    nextLesson: recommendNextLesson(progress, course)
  };
}
