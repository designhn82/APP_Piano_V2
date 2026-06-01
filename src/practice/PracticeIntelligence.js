// src/practice/PracticeIntelligence.js
// Pure analysis module: no React, no OSMD, no audio dependency.
// Purpose: turn raw practice events into useful coaching, weak-point review, and tempo recommendations.

export const PRACTICE_EVENTS_KEY = "piano.practice.intelligence.events.v1";
export const PRACTICE_SUMMARY_KEY = "piano.practice.intelligence.summary.v1";

export function normalizeMidiList(notes = []) {
  return [...new Set((notes || []).map(Number).filter(Number.isFinite))].sort((a, b) => a - b);
}

export function midiToNameSafe(midi) {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const n = Number(midi);
  if (!Number.isFinite(n)) return String(midi ?? "?");
  return `${names[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
}

export function createPracticeEvent({
  lessonId = "",
  lessonTitle = "",
  stepIndex = 0,
  measureNumber = null,
  expected = [],
  hit = [],
  ok = false,
  mode = "guided",
  tempo = null,
  elapsedMs = null,
  source = "input"
} = {}) {
  const expectedNotes = normalizeMidiList(expected);
  const hitNotes = normalizeMidiList(hit);
  const expectedSet = new Set(expectedNotes);
  const hitSet = new Set(hitNotes);
  const missing = expectedNotes.filter((n) => !hitSet.has(n));
  const extra = hitNotes.filter((n) => !expectedSet.has(n));
  return {
    id: `${Date.now()}_${Math.random().toString(16).slice(2)}`,
    at: new Date().toISOString(),
    lessonId,
    lessonTitle,
    stepIndex: Number(stepIndex) || 0,
    measureNumber: measureNumber ?? stepIndex + 1,
    expected: expectedNotes,
    hit: hitNotes,
    missing,
    extra,
    ok: Boolean(ok),
    mode,
    tempo,
    elapsedMs,
    source
  };
}

function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) ?? fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadPracticeEvents() {
  return safeReadJson(PRACTICE_EVENTS_KEY, []);
}

export function appendPracticeEvent(event, { maxEvents = 400 } = {}) {
  const old = loadPracticeEvents();
  const next = [event, ...old].slice(0, Math.max(50, maxEvents));
  safeWriteJson(PRACTICE_EVENTS_KEY, next);
  return next;
}

export function clearPracticeEvents({ lessonId = null } = {}) {
  if (!lessonId) {
    safeWriteJson(PRACTICE_EVENTS_KEY, []);
    return [];
  }
  const next = loadPracticeEvents().filter((ev) => ev.lessonId !== lessonId);
  safeWriteJson(PRACTICE_EVENTS_KEY, next);
  return next;
}

export function analyzePracticeEvents(events = []) {
  const list = Array.isArray(events) ? events : [];
  const total = list.length;
  const wrong = list.filter((ev) => !ev.ok).length;
  const correct = total - wrong;
  const accuracy = total ? Math.round((correct / total) * 100) : 0;

  const byMeasure = new Map();
  const byNote = new Map();
  const byLesson = new Map();

  for (const ev of list) {
    const measure = ev.measureNumber ?? ev.stepIndex + 1;
    const measureKey = `${ev.lessonId || "lesson"}:m${measure}`;
    if (!byMeasure.has(measureKey)) {
      byMeasure.set(measureKey, {
        lessonId: ev.lessonId,
        lessonTitle: ev.lessonTitle,
        measureNumber: measure,
        total: 0,
        wrong: 0,
        missing: {},
        extra: {}
      });
    }
    const m = byMeasure.get(measureKey);
    m.total += 1;
    if (!ev.ok) m.wrong += 1;
    for (const n of ev.missing || []) m.missing[n] = (m.missing[n] || 0) + 1;
    for (const n of ev.extra || []) m.extra[n] = (m.extra[n] || 0) + 1;

    if (!byLesson.has(ev.lessonId || "unknown")) {
      byLesson.set(ev.lessonId || "unknown", { lessonId: ev.lessonId, lessonTitle: ev.lessonTitle, total: 0, wrong: 0 });
    }
    const l = byLesson.get(ev.lessonId || "unknown");
    l.total += 1;
    if (!ev.ok) l.wrong += 1;

    for (const n of [...(ev.missing || []), ...(ev.extra || [])]) {
      const key = String(n);
      byNote.set(key, (byNote.get(key) || 0) + 1);
    }
  }

  const weakMeasures = [...byMeasure.values()]
    .map((m) => ({
      ...m,
      errorRate: m.total ? Math.round((m.wrong / m.total) * 100) : 0,
      missingText: Object.entries(m.missing).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, c]) => `${midiToNameSafe(n)}×${c}`).join(", "),
      extraText: Object.entries(m.extra).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, c]) => `${midiToNameSafe(n)}×${c}`).join(", ")
    }))
    .filter((m) => m.wrong > 0)
    .sort((a, b) => b.errorRate - a.errorRate || b.wrong - a.wrong)
    .slice(0, 12);

  const weakNotes = [...byNote.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([midi, count]) => ({ midi: Number(midi), name: midiToNameSafe(midi), count }));

  const lessonStats = [...byLesson.values()].map((x) => ({
    ...x,
    accuracy: x.total ? Math.round(((x.total - x.wrong) / x.total) * 100) : 0
  })).sort((a, b) => a.accuracy - b.accuracy);

  return { total, correct, wrong, accuracy, weakMeasures, weakNotes, lessonStats };
}

export function buildPracticeAdvice(analysis = {}) {
  const tips = [];
  const acc = Number(analysis.accuracy || 0);
  if (!analysis.total) return ["Chưa có dữ liệu luyện tập. Hãy chơi một bài để app bắt đầu phân tích."];
  if (acc >= 95) tips.push("Rất tốt. Có thể tăng tempo hoặc chuyển sang Challenge Mode.");
  else if (acc >= 85) tips.push("Đã khá ổn. Lặp lại 2–3 lần ở tempo hiện tại rồi tăng nhẹ.");
  else if (acc >= 70) tips.push("Nên luyện chậm hơn, ưu tiên đúng nốt trước khi tăng tốc.");
  else tips.push("Độ chính xác còn thấp. Chuyển về chế độ tay riêng hoặc ôn lỗi trước.");

  const top = analysis.weakMeasures?.[0];
  if (top) {
    tips.push(`Đoạn cần ưu tiên: ô nhịp/bước ${top.measureNumber}, lỗi ${top.errorRate}%. Hãy loop riêng đoạn này.`);
    if (top.missingText) tips.push(`Hay thiếu: ${top.missingText}.`);
    if (top.extraText) tips.push(`Hay bấm thừa: ${top.extraText}.`);
  }

  const notes = analysis.weakNotes?.slice(0, 3).map((x) => x.name).join(", ");
  if (notes) tips.push(`Nốt cần luyện nhận diện thêm: ${notes}.`);
  return tips;
}

export function recommendNextTempo({ currentTempo = 80, accuracy = 0, streak = 0, minTempo = 40, maxTempo = 180 } = {}) {
  const tempo = Math.max(minTempo, Math.min(maxTempo, Number(currentTempo) || 80));
  const acc = Number(accuracy) || 0;
  const s = Number(streak) || 0;
  if (acc >= 95 && s >= 8) return Math.min(maxTempo, tempo + 8);
  if (acc >= 90 && s >= 5) return Math.min(maxTempo, tempo + 5);
  if (acc >= 85) return Math.min(maxTempo, tempo + 2);
  if (acc < 65) return Math.max(minTempo, tempo - 10);
  if (acc < 78) return Math.max(minTempo, tempo - 5);
  return tempo;
}

export function createReviewStepsFromEvents(events = [], { lessonId = null, maxSteps = 16 } = {}) {
  const filtered = events
    .filter((ev) => !ev.ok && (!lessonId || ev.lessonId === lessonId))
    .filter((ev) => Array.isArray(ev.expected) && ev.expected.length);
  const seen = new Set();
  const steps = [];
  for (const ev of filtered) {
    const sig = normalizeMidiList(ev.expected).join(",");
    if (!sig || seen.has(sig)) continue;
    seen.add(sig);
    steps.push({
      notes: normalizeMidiList(ev.expected),
      label: `Ôn lỗi: ${normalizeMidiList(ev.expected).map(midiToNameSafe).join(" + ")}`,
      duration: 1,
      source: "practice_intelligence"
    });
    if (steps.length >= maxSteps) break;
  }
  return steps;
}

export function savePracticeSummary(summary) {
  safeWriteJson(PRACTICE_SUMMARY_KEY, summary);
  return summary;
}

export function loadPracticeSummary() {
  return safeReadJson(PRACTICE_SUMMARY_KEY, null);
}
