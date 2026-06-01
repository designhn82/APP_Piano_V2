// src/practice/CourseAutoProgressBridge.js
// Phase 13: Auto-progress bridge.
// Khi Practice Pro kết thúc bài khóa học, tự lưu report và mở khóa bài tiếp theo.

import { finishCourseLesson, prepareCourseLesson } from "./CoursePracticeOrchestrator.js";
import { getCourseProgressSummary } from "./CourseProgressStore.js";
import { coachSummary, buildPracticePlan } from "./PracticeCoachEngine.js";

export function createAutoProgressState(overrides = {}) {
  return {
    enabled: true,
    lastSavedLessonId: null,
    lastSavedAt: null,
    lastMessage: "Auto Progress sẵn sàng",
    lastCoach: null,
    lastUnlockedLesson: null,
    ...overrides
  };
}

export function autoSaveCourseReport({
  course = [],
  lessonId,
  report,
  state = createAutoProgressState(),
  progressKey,
  rule
}) {
  if (!state.enabled) {
    return { ok: false, state: { ...state, lastMessage: "Auto Progress đang tắt" } };
  }

  if (!lessonId || !report) {
    return { ok: false, state: { ...state, lastMessage: "Thiếu lessonId hoặc report để lưu tiến độ" } };
  }

  const now = Date.now();
  const lastAt = state.lastSavedAt ? new Date(state.lastSavedAt).getTime() : 0;
  if (state.lastSavedLessonId === lessonId && now - lastAt < 1200) {
    return { ok: false, skipped: true, state: { ...state, lastMessage: "Bỏ qua lưu trùng report" } };
  }

  const finished = finishCourseLesson(course, lessonId, report, { progressKey, rule });
  const coach = coachSummary(report);
  const plan = buildPracticePlan(report);
  const progressSummary = getCourseProgressSummary(course, progressKey);

  return {
    ok: finished.ok,
    finished,
    coach,
    plan,
    progressSummary,
    state: {
      ...state,
      lastSavedLessonId: lessonId,
      lastSavedAt: new Date().toISOString(),
      lastCoach: coach,
      lastUnlockedLesson: finished.saved?.unlockedLesson || null,
      lastMessage: finished.state?.message || coach.action || "Đã lưu tiến độ"
    }
  };
}

export function prepareNextCourseLesson(course = [], currentLessonId, progressKey) {
  const summary = getCourseProgressSummary(course, progressKey);
  const next = summary.nextLesson;
  if (!next) return { ok: false, lesson: null, message: "Không còn bài tiếp theo" };

  const prepared = prepareCourseLesson(course, next.id, { allowLocked: false });
  return {
    ok: prepared.ok,
    lesson: prepared.lesson,
    progress: summary.progress,
    message: prepared.ok
      ? `Sẵn sàng học tiếp: ${next.title || next.id}`
      : prepared.state?.message || "Bài tiếp theo chưa mở khóa"
  };
}

export function autoProgressToast(result) {
  if (!result) return "Chưa có kết quả.";
  if (result.skipped) return "Đã bỏ qua report trùng.";
  if (!result.ok) return result.state?.lastMessage || "Chưa lưu được tiến độ.";

  const unlocked = result.finished?.saved?.unlockedLesson;
  if (unlocked) return `Đã lưu kết quả. Mở khóa: ${unlocked.title || unlocked.id}`;
  return result.state?.lastMessage || "Đã lưu kết quả luyện tập.";
}
