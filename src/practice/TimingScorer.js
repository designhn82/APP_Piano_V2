/**
 * TimingScorer.js
 * ------------------------------------------------------------
 * Scoring engine for practice mode.
 * Converts hit timing to early / onTime / late and computes score.
 */

export const DEFAULT_TIMING_WINDOWS = {
  perfectMs: 45,
  goodMs: 90,
  lateMs: 140,
  earlyMs: 140
};

export function classifyTimingDelta(deltaMs, windows = DEFAULT_TIMING_WINDOWS) {
  const d = Number(deltaMs) || 0;
  const abs = Math.abs(d);

  if (abs <= windows.perfectMs) {
    return { label: "perfect", score: 100, deltaMs: d };
  }

  if (abs <= windows.goodMs) {
    return { label: "good", score: 82, deltaMs: d };
  }

  if (d < 0 && abs <= windows.earlyMs) {
    return { label: "early", score: 55, deltaMs: d };
  }

  if (d > 0 && abs <= windows.lateMs) {
    return { label: "late", score: 55, deltaMs: d };
  }

  return {
    label: d < 0 ? "tooEarly" : "tooLate",
    score: 0,
    deltaMs: d
  };
}

export function scoreChordHit({ expected = [], pressed = [], deltaMs = 0, windows = DEFAULT_TIMING_WINDOWS }) {
  const expectedSet = new Set(expected);
  const pressedSet = new Set(pressed);

  const missing = expected.filter((p) => !pressedSet.has(p));
  const extra = pressed.filter((p) => !expectedSet.has(p));
  const correct = expected.filter((p) => pressedSet.has(p));

  const completeness = expected.length ? correct.length / expected.length : 1;
  const timing = classifyTimingDelta(deltaMs, windows);

  const penaltyExtra = Math.min(25, extra.length * 8);
  const raw = timing.score * completeness - penaltyExtra;
  const score = Math.max(0, Math.round(raw));

  return {
    score,
    timing,
    completeness: Math.round(completeness * 100),
    correct,
    missing,
    extra,
    passed: missing.length === 0 && extra.length === 0 && timing.score > 0
  };
}

export function summarizePracticeEvents(events = []) {
  const summary = {
    total: events.length,
    correct: 0,
    wrong: 0,
    perfect: 0,
    good: 0,
    early: 0,
    late: 0,
    tooEarly: 0,
    tooLate: 0,
    missingChord: 0,
    averageScore: 100
  };

  let scoreSum = 0;

  for (const ev of events) {
    if (ev.type === "correct") summary.correct += 1;
    if (ev.type === "wrong") summary.wrong += 1;
    if (ev.timing) summary[ev.timing] = (summary[ev.timing] || 0) + 1;
    if (ev.missing?.length) summary.missingChord += 1;
    scoreSum += Number(ev.score || 0);
  }

  if (events.length) summary.averageScore = Math.round(scoreSum / events.length);
  return summary;
}
