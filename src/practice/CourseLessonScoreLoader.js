// src/practice/CourseLessonScoreLoader.js
// Phase 15: Course Lesson Score Loader hoàn chỉnh.
// Mỗi bài học có bản nhạc riêng, nạp vào score hiện tại, tránh dùng nhầm bài thư viện.

import { resolveLessonMusicXml, buildLessonMusicXml, lessonHasOwnMusicXml } from "./LessonMusicXmlFactory.js";

export const COURSE_SCORE_SOURCE = "course-lesson";

export function createCourseScoreState(overrides = {}) {
  return {
    active: false,
    source: null,
    lessonId: null,
    title: "",
    xml: "",
    loadedAt: null,
    message: "Chưa nạp bài học",
    ...overrides
  };
}

export function getLessonTitle(lesson = {}) {
  return lesson.title || lesson.name || lesson.id || "Course Lesson";
}

export function loadLessonScore(lesson = {}, options = {}) {
  if (!lesson || !lesson.id) {
    return { ok: false, state: createCourseScoreState({ message: "Không có lesson hợp lệ" }) };
  }

  const title = options.title || `🎓 ${getLessonTitle(lesson)}`;
  const xml = resolveLessonMusicXml(lesson, {
    title,
    tempo: options.tempo || lesson.tempo || lesson.bpm || 72
  });

  return {
    ok: true,
    lesson,
    xml,
    title,
    hasOwnXml: lessonHasOwnMusicXml(lesson),
    state: createCourseScoreState({
      active: true,
      source: COURSE_SCORE_SOURCE,
      lessonId: lesson.id,
      title,
      xml,
      loadedAt: new Date().toISOString(),
      message: `Đã nạp bài học: ${title}`
    })
  };
}

export function unloadCourseScore() {
  return createCourseScoreState({ active: false, source: null, lessonId: null, title: "", xml: "", message: "Đã thoát bài học" });
}

export function isCourseScoreActive(state = {}) {
  return Boolean(state.active && state.source === COURSE_SCORE_SOURCE && state.lessonId);
}

export function attachGeneratedXmlToLessons(course = []) {
  return (course || []).map((group) => ({
    ...group,
    lessons: (group.lessons || []).map((lesson) => ({
      ...lesson,
      musicXml: lesson.musicXml || lesson.xml || lesson.xmlText || buildLessonMusicXml(lesson, {
        title: `🎓 ${getLessonTitle(lesson)}`,
        tempo: lesson.tempo || lesson.bpm || 72
      })
    }))
  }));
}

export function validateLessonScore(lesson = {}) {
  const xml = resolveLessonMusicXml(lesson);
  const errors = [];

  if (!xml.includes("<score-partwise")) errors.push("Thiếu score-partwise");
  if (!xml.includes("<part id=")) errors.push("Thiếu part");
  if (!xml.includes("<measure")) errors.push("Thiếu measure");
  if (!xml.includes("<note")) errors.push("Thiếu note");

  return { ok: errors.length === 0, errors, xmlLength: xml.length };
}
