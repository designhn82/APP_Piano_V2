// src/practice/PracticeScoringEngine.js
// Phase 20: deterministic practice scoring and coaching report.
// This module is pure JS so it can be regression-tested without React/browser audio.

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function midiLabel(midi) {
  const n = Number(midi);
  if (!Number.isFinite(n)) return String(midi ?? "?");
  return `${NOTE_NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
}

export function uniquePitches(notes = []) {
  const out = [];
  const seen = new Set();
  for (const n of notes || []) {
    const pitch = Number(n?.pitch ?? n?.midi ?? n);
    if (!Number.isFinite(pitch) || seen.has(pitch)) continue;
    seen.add(pitch);
    out.push(pitch);
  }
  return out.sort((a, b) => a - b);
}

export function buildPracticeStepMap(timeline = {}) {
  const map = new Map();
  const onsetEvents = Array.isArray(timeline.onsetEvents) ? timeline.onsetEvents : [];
  for (let i = 0; i < onsetEvents.length; i += 1) {
    const ev = onsetEvents[i] || {};
    const expected = uniquePitches(ev.notes);
    if (!expected.length) continue;
    const measure = ev.measureNumber ?? ev.measure ?? ev.bar ?? estimateMeasureFromTick(ev.tick, timeline);
    map.set(Number(ev.tick || 0), {
      index: i,
      tick: Number(ev.tick || 0),
      measure,
      expected,
      chordSize: expected.length
    });
  }
  return map;
}

export function estimateMeasureFromTick(tick = 0, timeline = {}) {
  const ppq = Number(timeline.ppq || 960);
  const beatsPerMeasure = Number(timeline.beatsPerMeasure || 4);
  const ticksPerMeasure = Math.max(1, ppq * beatsPerMeasure);
  return Math.floor(Number(tick || 0) / ticksPerMeasure) + 1;
}

export function nearestPracticeStep(tick, timeline = {}) {
  const onsetEvents = Array.isArray(timeline.onsetEvents) ? timeline.onsetEvents : [];
  let best = null;
  for (let i = 0; i < onsetEvents.length; i += 1) {
    const ev = onsetEvents[i] || {};
    const expected = uniquePitches(ev.notes);
    if (!expected.length) continue;
    const d = Math.abs(Number(ev.tick || 0) - Number(tick || 0));
    if (!best || d < best.distance) {
      best = { index: i, event: ev, distance: d, expected };
    }
  }
  return best;
}

export function normalizePracticeEvent(event = {}, timeline = {}) {
  const tick = Number(event.tick ?? 0);
  const nearest = nearestPracticeStep(tick, timeline);
  const expected = uniquePitches(event.expected || nearest?.expected || []);
  const played = uniquePitches(event.played || (Number.isFinite(Number(event.midi)) ? [Number(event.midi)] : expected));
  const missing = expected.filter((p) => !played.includes(p));
  const extra = played.filter((p) => !expected.includes(p));
  const measure = event.measureNumber ?? nearest?.event?.measureNumber ?? estimateMeasureFromTick(tick, timeline);
  const type = event.type === "correct" && !missing.length && !extra.length ? "correct" : event.type || (extra.length ? "wrong" : "attempt");
  return {
    ...event,
    type,
    tick,
    measureNumber: measure,
    stepIndex: nearest?.index ?? null,
    expected,
    played,
    missing,
    extra,
    chordSize: expected.length,
    deltaMs: Number(event.deltaMs ?? 0),
    timing: event.timing || "onTime",
    noteLabels: played.map(midiLabel),
    expectedLabels: expected.map(midiLabel)
  };
}

export function scorePracticeEvents(events = [], timeline = {}, options = {}) {
  const normalized = (Array.isArray(events) ? events : []).map((e) => normalizePracticeEvent(e, timeline));
  const steps = buildPracticeStepMap(timeline);
  const attemptedSteps = new Set();
  const correctSteps = new Set();
  const wrongByMeasure = {};
  const wrongByNote = {};
  const missedByNote = {};
  const timing = { early: 0, onTime: 0, late: 0 };
  let correctAttempts = 0;
  let wrongAttempts = 0;
  let partialChordAttempts = 0;
  let bestStreak = 0;
  let streak = 0;

  for (const ev of normalized) {
    if (ev.stepIndex !== null) attemptedSteps.add(ev.stepIndex);
    if (ev.timing && timing[ev.timing] !== undefined) timing[ev.timing] += 1;

    if (ev.type === "correct" && !ev.missing.length && !ev.extra.length) {
      correctAttempts += 1;
      if (ev.stepIndex !== null) correctSteps.add(ev.stepIndex);
      streak += 1;
      bestStreak = Math.max(bestStreak, streak);
      continue;
    }

    wrongAttempts += 1;
    streak = 0;
    const measureKey = String(ev.measureNumber ?? "?");
    wrongByMeasure[measureKey] = (wrongByMeasure[measureKey] || 0) + 1;
    for (const p of ev.extra.length ? ev.extra : ev.played) {
      wrongByNote[p] = (wrongByNote[p] || 0) + 1;
    }
    for (const p of ev.missing || []) {
      missedByNote[p] = (missedByNote[p] || 0) + 1;
    }
    if (ev.expected.length > 1 && ev.missing.length && ev.missing.length < ev.expected.length) partialChordAttempts += 1;
  }

  const stepCount = steps.size;
  const missedSteps = Math.max(0, stepCount - correctSteps.size);
  const attempts = correctAttempts + wrongAttempts;
  const accuracy = attempts ? Math.round((correctAttempts / attempts) * 100) : 100;
  const completion = stepCount ? Math.round((correctSteps.size / stepCount) * 100) : 0;
  const score = Math.max(0, Math.min(100, Math.round(accuracy * 0.72 + completion * 0.28 - Math.min(18, wrongAttempts * 1.5))));
  const weakMeasures = topEntries(wrongByMeasure, 8).map((x) => ({ measure: x.key, count: x.count }));
  const weakNotes = topEntries(wrongByNote, 10).map((x) => ({ midi: Number(x.key), note: midiLabel(Number(x.key)), count: x.count }));
  const missedNotes = topEntries(missedByNote, 10).map((x) => ({ midi: Number(x.key), note: midiLabel(Number(x.key)), count: x.count }));

  return {
    version: 20,
    generatedAt: new Date().toISOString(),
    attempts,
    correctAttempts,
    wrongAttempts,
    stepCount,
    attemptedStepCount: attemptedSteps.size,
    correctStepCount: correctSteps.size,
    missedSteps,
    accuracy,
    completion,
    score,
    bestStreak,
    timing,
    partialChordAttempts,
    weakMeasures,
    weakNotes,
    missedNotes,
    events: normalized,
    suggestions: buildPracticeSuggestions({ accuracy, completion, wrongAttempts, weakMeasures, weakNotes, missedNotes, partialChordAttempts, missedSteps }, options)
  };
}

export function buildPracticeSuggestions(summary = {}, options = {}) {
  const out = [];
  if ((summary.accuracy ?? 100) < 75) out.push("Giảm tốc độ xuống 60–70% và luyện từng ô nhịp ngắn trước khi ghép cả bài.");
  if ((summary.completion ?? 0) < 85) out.push("Có nhiều bước chưa hoàn thành; bật Wait Mode và luyện chậm để cursor chỉ đi tiếp khi đánh đủ nốt.");
  if ((summary.partialChordAttempts || 0) > 0) out.push("Hợp âm còn thiếu nốt; luyện bấm từng hợp âm riêng, giữ tay ở vị trí chuẩn trước khi đánh.");
  if (summary.weakMeasures?.length) out.push(`Ưu tiên loop ô nhịp ${summary.weakMeasures.slice(0, 3).map((m) => m.measure).join(", ")} vì đây là đoạn sai nhiều nhất.`);
  if (summary.weakNotes?.length) out.push(`Kiểm tra lại các nốt hay bấm sai: ${summary.weakNotes.slice(0, 4).map((n) => n.note).join(", ")}.`);
  if (summary.missedNotes?.length) out.push(`Các nốt hay bị bỏ sót: ${summary.missedNotes.slice(0, 4).map((n) => n.note).join(", ")}.`);
  if (!out.length) out.push("Bài luyện ổn. Có thể tăng tốc độ 5–10% hoặc chuyển sang luyện đoạn khó hơn.");
  return out;
}

export function topEntries(obj = {}, limit = 8) {
  return Object.entries(obj || {})
    .sort((a, b) => Number(b[1] || 0) - Number(a[1] || 0))
    .slice(0, limit)
    .map(([key, count]) => ({ key, count: Number(count || 0) }));
}

export function createEnhancedPracticeReport({ title = "Practice", stats = {}, events = [], timeline = {}, mode = "library" } = {}) {
  const summary = scorePracticeEvents(events, timeline, { mode });
  const startedAt = stats.startedAt || events[0]?.at || new Date().toISOString();
  const endedAt = new Date().toISOString();
  const durationSeconds = Math.max(0, Math.round((new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 1000));
  return {
    id: `practice_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    version: 20,
    title,
    mode,
    startedAt,
    endedAt,
    durationSeconds,
    score: summary.score,
    accuracy: summary.accuracy,
    completion: summary.completion,
    correct: summary.correctAttempts,
    wrong: summary.wrongAttempts,
    bestStreak: summary.bestStreak,
    summary,
    rawStats: stats
  };
}
