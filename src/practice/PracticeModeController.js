// src/practice/PracticeModeController.js
// Lõi nhỏ, thuần JS để quản lý chấm điểm/anti double-trigger cho cả course và library.
// Không phụ thuộc React, không đụng UI, dễ test và rollback.

export const PRACTICE_MODE = Object.freeze({
  OFF: "off",
  COURSE: "course",
  LIBRARY: "library"
});

export const PRACTICE_STATUS = Object.freeze({
  IDLE: "idle",
  RUNNING: "running",
  FINISHED: "finished"
});

export function normalizeChord(notes = []) {
  return [...new Set((notes || [])
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0))]
    .sort((a, b) => a - b);
}

export function chordSignature(notes = []) {
  return normalizeChord(notes).join(",");
}

export function samePitchSet(a = [], b = []) {
  const aa = normalizeChord(a);
  const bb = normalizeChord(b);
  return aa.length === bb.length && aa.every((x, i) => x === bb[i]);
}

export function missingNotes(hit = [], expected = []) {
  const hitSet = new Set(normalizeChord(hit));
  return normalizeChord(expected).filter((note) => !hitSet.has(note));
}

export function extraNotes(hit = [], expected = []) {
  const expectedSet = new Set(normalizeChord(expected));
  return normalizeChord(hit).filter((note) => !expectedSet.has(note));
}

export function scorePercent(correct = 0, wrong = 0) {
  const total = Math.max(0, Number(correct) || 0) + Math.max(0, Number(wrong) || 0);
  if (!total) return 0;
  return Math.round((Math.max(0, Number(correct) || 0) / total) * 100);
}

export function progressPercent(stepIndex = 0, totalSteps = 1) {
  return Math.round((Math.max(0, Math.min(stepIndex, totalSteps)) / Math.max(1, totalSteps)) * 100);
}

export function makeInputGate() {
  return {
    lastStepKey: "",
    lastSignature: "",
    lastAt: 0
  };
}

export function resetInputGate(gate) {
  const g = gate || makeInputGate();
  g.lastStepKey = "";
  g.lastSignature = "";
  g.lastAt = 0;
  return g;
}

export function shouldAcceptInput({ gate, notes, stepIndex = 0, source = "input", cooldownMs = 90, now = performance.now() }) {
  const normalized = normalizeChord(notes);
  const signature = chordSignature(normalized);
  const stepKey = `${stepIndex}:${signature}`;
  const g = gate || makeInputGate();

  if (!normalized.length && source !== "rest") {
    return { ok: false, normalized, signature, reason: "empty" };
  }

  // MIDI/virtual/touch có thể bắn 2 event trong một lần nhấn.
  // Chặn cùng step + cùng chord trong cửa sổ ngắn.
  if (stepKey === g.lastStepKey && now - g.lastAt < cooldownMs) {
    return { ok: false, normalized, signature, reason: "duplicate-step" };
  }

  // Giữ phím lâu sang frame mới không được tính lại.
  if (source === "input" && signature === g.lastSignature && now - g.lastAt < cooldownMs * 2) {
    return { ok: false, normalized, signature, reason: "held-note" };
  }

  g.lastStepKey = stepKey;
  g.lastSignature = signature;
  g.lastAt = now;
  return { ok: true, normalized, signature, reason: "accepted" };
}

export function evaluateStep({ expected = [], hit = [], rest = false }) {
  const expectedNotes = normalizeChord(expected);
  const hitNotes = normalizeChord(hit);

  if (rest && !expectedNotes.length && !hitNotes.length) {
    return { correct: true, partial: false, expected: expectedNotes, hit: hitNotes, missing: [], extra: [] };
  }

  const missing = missingNotes(hitNotes, expectedNotes);
  const extra = extraNotes(hitNotes, expectedNotes);
  const correct = samePitchSet(hitNotes, expectedNotes);
  const partial = !correct && missing.length > 0 && extra.length === 0 && hitNotes.length > 0;

  return { correct, partial, expected: expectedNotes, hit: hitNotes, missing, extra };
}

export function buildPracticeSessionReport({
  mode = PRACTICE_MODE.COURSE,
  lessonId = "",
  title = "",
  type = "",
  correct = 0,
  wrong = 0,
  passScore = 85,
  bestStreak = 0,
  startedAt = 0,
  extra = {}
} = {}) {
  const finalScore = scorePercent(correct, wrong);
  const seconds = startedAt ? Math.max(0, Math.round((performance.now() - startedAt) / 1000)) : 0;
  return {
    mode,
    lessonId,
    title,
    type,
    correct,
    wrong,
    score: finalScore,
    passScore,
    passed: finalScore >= passScore,
    bestStreak,
    seconds,
    at: new Date().toISOString(),
    ...extra
  };
}
