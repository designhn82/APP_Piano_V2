// src/practice/AdaptiveProgressionEngine.js
// Phase 11: Adaptive learning path / mở khóa bài học dựa theo kết quả.
// Không phụ thuộc React. Dùng localStorage qua CourseProgressStore.

export const PROGRESSION_STATUS = Object.freeze({
  LOCKED: "locked",
  AVAILABLE: "available",
  PASSED: "passed",
  MASTERED: "mastered"
});

export function defaultLessonRule() {
  return {
    passAccuracy: 85,
    masterAccuracy: 94,
    minAttempts: 1,
    minBestStreak: 3
  };
}

export function evaluateLessonResult(report = {}, rule = defaultLessonRule()) {
  const accuracy = Number(report.accuracy ?? report.score ?? 0);
  const attempts = Number(report.attempts ?? 0);
  const bestStreak = Number(report.bestStreak ?? 0);

  const passed =
    accuracy >= rule.passAccuracy &&
    attempts >= rule.minAttempts &&
    bestStreak >= Math.min(rule.minBestStreak, Math.max(1, attempts));

  const mastered =
    accuracy >= rule.masterAccuracy &&
    passed;

  return {
    passed,
    mastered,
    accuracy,
    attempts,
    bestStreak,
    nextStatus: mastered
      ? PROGRESSION_STATUS.MASTERED
      : passed
      ? PROGRESSION_STATUS.PASSED
      : PROGRESSION_STATUS.AVAILABLE
  };
}

export function flattenLessons(course = []) {
  return (course || []).flatMap((group) =>
    (group.lessons || []).map((lesson) => ({
      ...lesson,
      level: group.level || lesson.level || "Course"
    }))
  );
}

export function buildInitialProgress(course = []) {
  const lessons = flattenLessons(course);
  const progress = {};

  lessons.forEach((lesson, index) => {
    progress[lesson.id] = {
      id: lesson.id,
      status: index === 0 ? PROGRESSION_STATUS.AVAILABLE : PROGRESSION_STATUS.LOCKED,
      bestAccuracy: 0,
      attempts: 0,
      lastReport: null,
      updatedAt: null
    };
  });

  return progress;
}

export function updateProgressAfterReport(progress = {}, course = [], lessonId, report = {}, rule = defaultLessonRule()) {
  const lessons = flattenLessons(course);
  const currentIndex = lessons.findIndex((x) => x.id === lessonId);
  const current = progress[lessonId] || { id: lessonId, status: PROGRESSION_STATUS.AVAILABLE, attempts: 0, bestAccuracy: 0 };
  const result = evaluateLessonResult(report, rule);

  const next = {
    ...progress,
    [lessonId]: {
      ...current,
      status: result.nextStatus,
      attempts: (current.attempts || 0) + 1,
      bestAccuracy: Math.max(Number(current.bestAccuracy || 0), result.accuracy),
      bestStreak: Math.max(Number(current.bestStreak || 0), result.bestStreak),
      lastReport: report,
      updatedAt: new Date().toISOString()
    }
  };

  if (result.passed && currentIndex >= 0 && currentIndex < lessons.length - 1) {
    const nextLesson = lessons[currentIndex + 1];
    const old = next[nextLesson.id] || { id: nextLesson.id, status: PROGRESSION_STATUS.LOCKED };
    if (old.status === PROGRESSION_STATUS.LOCKED) {
      next[nextLesson.id] = {
        ...old,
        status: PROGRESSION_STATUS.AVAILABLE,
        unlockedAt: new Date().toISOString()
      };
    }
  }

  return {
    progress: next,
    result,
    unlockedLesson: result.passed && currentIndex >= 0 ? lessons[currentIndex + 1] || null : null
  };
}

export function lessonIsUnlocked(progress = {}, lessonId) {
  const s = progress[lessonId]?.status;
  return s === PROGRESSION_STATUS.AVAILABLE || s === PROGRESSION_STATUS.PASSED || s === PROGRESSION_STATUS.MASTERED;
}

export function courseStats(progress = {}) {
  const values = Object.values(progress || {});
  const total = values.length;
  const available = values.filter((x) => x.status === PROGRESSION_STATUS.AVAILABLE).length;
  const passed = values.filter((x) => x.status === PROGRESSION_STATUS.PASSED || x.status === PROGRESSION_STATUS.MASTERED).length;
  const mastered = values.filter((x) => x.status === PROGRESSION_STATUS.MASTERED).length;

  return {
    total,
    available,
    passed,
    mastered,
    percent: total ? Math.round((passed / total) * 100) : 0
  };
}

export function recommendNextLesson(progress = {}, course = []) {
  const lessons = flattenLessons(course);

  const available = lessons.find((lesson) => {
    const status = progress[lesson.id]?.status;
    return status === PROGRESSION_STATUS.AVAILABLE;
  });

  if (available) return available;

  return lessons.find((lesson) => !progress[lesson.id] || progress[lesson.id].status === PROGRESSION_STATUS.LOCKED) || lessons[0] || null;
}
