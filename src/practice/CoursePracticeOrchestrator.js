// src/practice/CoursePracticeOrchestrator.js
// Phase 12: nối khóa học + Practice Pro + AI Coach + Progression.
// File pure JS, không phụ thuộc React.
// Mục tiêu:
// - Khi bắt đầu bài học: nạp lesson score + set mode course.
// - Khi kết thúc: lưu report, mở khóa bài tiếp, tạo coach plan.
// - Không lưu MusicXML lớn vào localStorage.

import { buildPracticePlan, coachSummary } from "./PracticeCoachEngine.js";
import {
  recordLessonReport,
  getCourseProgressSummary,
  loadCourseProgress,
  saveCourseProgress
} from "./CourseProgressStore.js";

import {
  flattenLessons,
  lessonIsUnlocked,
  PROGRESSION_STATUS
} from "./AdaptiveProgressionEngine.js";

export const COURSE_RUN_STATUS = Object.freeze({
  IDLE: "idle",
  READY: "ready",
  RUNNING: "running",
  FINISHED: "finished"
});

export function createCourseRuntimeState(overrides = {}) {
  return {
    status: COURSE_RUN_STATUS.IDLE,
    activeLessonId: null,
    activeLessonTitle: "",
    activeLevel: "",
    lastReport: null,
    lastCoachPlan: null,
    unlockedLesson: null,
    message: "Sẵn sàng học",
    ...overrides
  };
}

export function findLessonById(course = [], lessonId) {
  return flattenLessons(course).find((x) => x.id === lessonId) || null;
}

export function getFirstAvailableLesson(course = [], progress = {}) {
  const lessons = flattenLessons(course);
  return (
    lessons.find((lesson) => lessonIsUnlocked(progress, lesson.id)) ||
    lessons[0] ||
    null
  );
}

export function prepareCourseLesson(course = [], lessonId, options = {}) {
  const progress = loadCourseProgress(course);
  const lesson = lessonId
    ? findLessonById(course, lessonId)
    : getFirstAvailableLesson(course, progress);

  if (!lesson) {
    return {
      ok: false,
      state: createCourseRuntimeState({
        status: COURSE_RUN_STATUS.IDLE,
        message: "Không tìm thấy bài học"
      }),
      lesson: null,
      progress
    };
  }

  const unlocked = lessonIsUnlocked(progress, lesson.id);
  if (!unlocked && !options.allowLocked) {
    return {
      ok: false,
      state: createCourseRuntimeState({
        status: COURSE_RUN_STATUS.IDLE,
        activeLessonId: lesson.id,
        activeLessonTitle: lesson.title || lesson.name || lesson.id,
        activeLevel: lesson.level || "",
        message: "Bài này đang khóa. Hãy hoàn thành bài trước."
      }),
      lesson,
      progress
    };
  }

  return {
    ok: true,
    lesson,
    progress,
    state: createCourseRuntimeState({
      status: COURSE_RUN_STATUS.READY,
      activeLessonId: lesson.id,
      activeLessonTitle: lesson.title || lesson.name || lesson.id,
      activeLevel: lesson.level || "",
      message: `Sẵn sàng luyện: ${lesson.title || lesson.id}`
    })
  };
}

export function startCourseLesson(course = [], lessonId, options = {}) {
  const prepared = prepareCourseLesson(course, lessonId, options);
  if (!prepared.ok) return prepared;

  return {
    ...prepared,
    state: {
      ...prepared.state,
      status: COURSE_RUN_STATUS.RUNNING,
      message: `Đang luyện: ${prepared.state.activeLessonTitle}`
    }
  };
}

export function finishCourseLesson(course = [], lessonId, report = {}, options = {}) {
  const lesson = findLessonById(course, lessonId);
  if (!lesson) {
    return {
      ok: false,
      state: createCourseRuntimeState({
        status: COURSE_RUN_STATUS.FINISHED,
        lastReport: report,
        message: "Không tìm thấy bài học để lưu kết quả"
      })
    };
  }

  const saved = recordLessonReport(course, lessonId, report, options.progressKey, options.rule);
  const coachPlan = buildPracticePlan(report);
  const summary = coachSummary(report);
  const progressSummary = getCourseProgressSummary(course, options.progressKey);

  return {
    ok: true,
    lesson,
    report,
    saved,
    coachPlan,
    progressSummary,
    state: createCourseRuntimeState({
      status: COURSE_RUN_STATUS.FINISHED,
      activeLessonId: lesson.id,
      activeLessonTitle: lesson.title || lesson.name || lesson.id,
      activeLevel: lesson.level || "",
      lastReport: report,
      lastCoachPlan: coachPlan,
      unlockedLesson: saved.unlockedLesson,
      message: saved.result?.passed
        ? `Đạt bài học. ${saved.unlockedLesson ? `Đã mở khóa: ${saved.unlockedLesson.title || saved.unlockedLesson.id}` : "Bạn đã hoàn thành phần hiện tại."}`
        : `${summary.title}: ${summary.action}`
    })
  };
}

export function courseLessonBadge(progress = {}, lessonId) {
  const item = progress[lessonId];
  if (!item) return "🔒";
  if (item.status === PROGRESSION_STATUS.MASTERED) return "🏆";
  if (item.status === PROGRESSION_STATUS.PASSED) return "✅";
  if (item.status === PROGRESSION_STATUS.AVAILABLE) return "🎹";
  return "🔒";
}

export function courseLessonClass(progress = {}, lessonId) {
  const status = progress[lessonId]?.status || PROGRESSION_STATUS.LOCKED;
  return `course-lesson-${status}`;
}

export function summarizeCourseRuntime(state = {}) {
  if (!state) return "Chưa có trạng thái khóa học.";
  if (state.status === COURSE_RUN_STATUS.RUNNING) {
    return `Đang luyện: ${state.activeLessonTitle}`;
  }
  if (state.status === COURSE_RUN_STATUS.FINISHED) {
    return state.message || "Đã hoàn thành bài luyện.";
  }
  return state.message || "Sẵn sàng học.";
}
