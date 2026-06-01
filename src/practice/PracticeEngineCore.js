// src/practice/PracticeEngineCore.js
// Pure, UI-independent practice logic. Keep this file stable and unit-testable.

export function normalizePracticeNotes(notes = []) {
  return [...new Set((notes || []).map(Number).filter(Number.isFinite))].sort((a, b) => a - b);
}

export function practiceSignature(notes = []) {
  return normalizePracticeNotes(notes).join(",");
}

export function samePracticeChord(a = [], b = []) {
  const aa = normalizePracticeNotes(a);
  const bb = normalizePracticeNotes(b);
  return aa.length === bb.length && aa.every((x, i) => x === bb[i]);
}

export function missingPracticeNotes(hit = [], expected = []) {
  const hitSet = new Set(normalizePracticeNotes(hit));
  return normalizePracticeNotes(expected).filter((n) => !hitSet.has(n));
}

export function extraPracticeNotes(hit = [], expected = []) {
  const expectedSet = new Set(normalizePracticeNotes(expected));
  return normalizePracticeNotes(hit).filter((n) => !expectedSet.has(n));
}

export function createPracticeSession({ lessonId = "", totalSteps = 1, passScore = 85, mode = "guided" } = {}) {
  return {
    lessonId,
    mode,
    running: true,
    stepIndex: 0,
    totalSteps: Math.max(1, Number(totalSteps) || 1),
    passScore: Math.max(0, Math.min(100, Number(passScore) || 85)),
    correct: 0,
    wrong: 0,
    streak: 0,
    bestStreak: 0,
    startedAt: typeof performance !== "undefined" ? performance.now() : Date.now(),
    lastInputKey: "",
    lastInputSignature: "",
    lastInputAt: 0
  };
}

export function shouldIgnoreDuplicateInput(session, notes, { cooldownMs = 120 } = {}) {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  const signature = practiceSignature(notes);
  const key = `${session?.stepIndex ?? 0}:${signature}`;
  if (!signature) return { ignore: true, signature, key, now };
  if (session?.lastInputKey === key && now - (session?.lastInputAt || 0) < cooldownMs) {
    return { ignore: true, signature, key, now };
  }
  return { ignore: false, signature, key, now };
}

export function evaluatePracticeStep({ session, expected = [], hit = [], rest = false } = {}) {
  const normalizedHit = normalizePracticeNotes(hit);
  const normalizedExpected = normalizePracticeNotes(expected);

  if (rest && !normalizedExpected.length) {
    return { ok: true, type: "rest", hit: normalizedHit, expected: normalizedExpected, missing: [], extra: [] };
  }

  const ok = samePracticeChord(normalizedHit, normalizedExpected);
  return {
    ok,
    type: ok ? "correct" : "wrong",
    hit: normalizedHit,
    expected: normalizedExpected,
    missing: missingPracticeNotes(normalizedHit, normalizedExpected),
    extra: extraPracticeNotes(normalizedHit, normalizedExpected)
  };
}

export function nextPracticeSession(session, result) {
  const s = { ...session };
  s.lastInputAt = typeof performance !== "undefined" ? performance.now() : Date.now();
  s.lastInputSignature = practiceSignature(result?.hit || []);
  s.lastInputKey = `${s.stepIndex}:${s.lastInputSignature}`;

  if (result?.ok) {
    s.correct += 1;
    s.streak += 1;
    s.bestStreak = Math.max(s.bestStreak || 0, s.streak);
    if (s.stepIndex >= s.totalSteps - 1) {
      s.running = false;
      s.finished = true;
    } else {
      s.stepIndex += 1;
    }
  } else {
    s.wrong += 1;
    s.streak = 0;
  }
  return s;
}

export function practiceScore(correct = 0, wrong = 0) {
  const total = Math.max(1, Number(correct || 0) + Number(wrong || 0));
  return Math.round((Number(correct || 0) / total) * 100);
}

export function createPracticeReport({ lesson, session, mode = "guided" } = {}) {
  const correct = Number(session?.correct || 0);
  const wrong = Number(session?.wrong || 0);
  const score = practiceScore(correct, wrong);
  const startedAt = Number(session?.startedAt || 0);
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  return {
    lessonId: lesson?.id || session?.lessonId || "",
    title: lesson?.title || "Practice lesson",
    type: lesson?.exercise?.type || "practice",
    correct,
    wrong,
    score,
    passScore: Number(session?.passScore || lesson?.exercise?.passScore || 85),
    passed: score >= Number(session?.passScore || lesson?.exercise?.passScore || 85),
    bestStreak: Number(session?.bestStreak || 0),
    seconds: startedAt ? Math.round((now - startedAt) / 1000) : 0,
    mode,
    at: new Date().toISOString()
  };
}
