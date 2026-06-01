// src/practice/PracticeFeatureFlags.js
// Phase 14: Feature flags + safe rollout.
// Mục tiêu: bật/tắt Practice Pro, Course Coach, Auto Progress mà không phải xóa code.
// Khi có lỗi, chỉ cần tắt flag trong localStorage.

export const PRACTICE_FLAGS_KEY = "piano.practice.featureFlags.v14";

export const DEFAULT_PRACTICE_FLAGS = Object.freeze({
  practicePro: true,
  practiceProInputBridge: true,
  courseCoach: true,
  courseMap: true,
  autoProgress: true,
  legacyPracticeControls: true,
  diagnosticsPanel: true,
  strictMode: false
});

export function loadPracticeFlags() {
  try {
    const raw = localStorage.getItem(PRACTICE_FLAGS_KEY);
    if (!raw) return { ...DEFAULT_PRACTICE_FLAGS };
    return {
      ...DEFAULT_PRACTICE_FLAGS,
      ...JSON.parse(raw)
    };
  } catch {
    return { ...DEFAULT_PRACTICE_FLAGS };
  }
}

export function savePracticeFlags(flags = {}) {
  const next = {
    ...DEFAULT_PRACTICE_FLAGS,
    ...flags
  };
  try {
    localStorage.setItem(PRACTICE_FLAGS_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function setPracticeFlag(name, value) {
  const flags = loadPracticeFlags();
  return savePracticeFlags({
    ...flags,
    [name]: Boolean(value)
  });
}

export function resetPracticeFlags() {
  try {
    localStorage.removeItem(PRACTICE_FLAGS_KEY);
  } catch {}
  return { ...DEFAULT_PRACTICE_FLAGS };
}

export function featureEnabled(name) {
  return Boolean(loadPracticeFlags()[name]);
}

export function emergencySafeMode() {
  return savePracticeFlags({
    practicePro: false,
    practiceProInputBridge: false,
    courseCoach: false,
    courseMap: false,
    autoProgress: false,
    legacyPracticeControls: true,
    diagnosticsPanel: true,
    strictMode: false
  });
}
