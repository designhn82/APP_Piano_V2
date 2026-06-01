// src/practice/PracticeAccuracyEngine.js
// Phase 5: Note Accuracy / Error Pattern Engine.
// Pure JS, không phụ thuộc React để dễ test và rollback.

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function midiToName(midi) {
  const n = Number(midi);
  if (!Number.isFinite(n)) return "?";
  const pc = ((n % 12) + 12) % 12;
  return `${NOTE_NAMES[pc]}${Math.floor(n / 12) - 1}`;
}

export function normalizeNotes(notes = []) {
  return [...new Set((notes || [])
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0))]
    .sort((a, b) => a - b);
}

export function buildAttemptRecord({
  stepIndex = 0,
  measureNumber = null,
  expected = [],
  hit = [],
  correct = false,
  mode = "guided",
  tempo = null,
  at = Date.now()
} = {}) {
  const expectedNotes = normalizeNotes(expected);
  const hitNotes = normalizeNotes(hit);
  const hitSet = new Set(hitNotes);
  const expectedSet = new Set(expectedNotes);
  const missing = expectedNotes.filter((n) => !hitSet.has(n));
  const extra = hitNotes.filter((n) => !expectedSet.has(n));
  return {
    stepIndex,
    measureNumber: measureNumber ?? Math.floor(stepIndex / 4) + 1,
    expected: expectedNotes,
    hit: hitNotes,
    correct: Boolean(correct),
    missing,
    extra,
    mode,
    tempo,
    at
  };
}

export function summarizeAccuracy(records = []) {
  const total = records.length;
  const correct = records.filter((r) => r.correct).length;
  const wrong = Math.max(0, total - correct);
  const accuracy = total ? Math.round((correct / total) * 100) : 0;

  const noteMissMap = new Map();
  const noteExtraMap = new Map();
  const measureMap = new Map();

  for (const r of records) {
    const m = String(r.measureNumber ?? Math.floor((r.stepIndex || 0) / 4) + 1);
    const old = measureMap.get(m) || { measureNumber: m, total: 0, wrong: 0, missing: 0, extra: 0 };
    old.total += 1;
    if (!r.correct) old.wrong += 1;
    old.missing += r.missing?.length || 0;
    old.extra += r.extra?.length || 0;
    measureMap.set(m, old);

    for (const n of r.missing || []) noteMissMap.set(n, (noteMissMap.get(n) || 0) + 1);
    for (const n of r.extra || []) noteExtraMap.set(n, (noteExtraMap.get(n) || 0) + 1);
  }

  const topMissing = [...noteMissMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([midi, count]) => ({ midi, name: midiToName(midi), count }));

  const topExtra = [...noteExtraMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([midi, count]) => ({ midi, name: midiToName(midi), count }));

  const weakMeasures = [...measureMap.values()]
    .map((m) => ({ ...m, accuracy: m.total ? Math.round(((m.total - m.wrong) / m.total) * 100) : 100 }))
    .sort((a, b) => b.wrong - a.wrong || a.accuracy - b.accuracy)
    .slice(0, 5);

  return { total, correct, wrong, accuracy, topMissing, topExtra, weakMeasures };
}

export function buildCoachAdvice(summary = {}, { passScore = 85, tempo = null } = {}) {
  const advice = [];
  if (!summary.total) {
    return ["Bấm Bắt đầu luyện để app ghi nhận lỗi và gợi ý bài tập phù hợp."];
  }

  if (summary.accuracy >= passScore) {
    advice.push(`Đạt ${summary.accuracy}%. Có thể tăng tốc độ hoặc chuyển bài tiếp theo.`);
  } else {
    advice.push(`Độ chính xác ${summary.accuracy}%, cần ${passScore}%. Hãy luyện lại chậm hơn trước khi tăng tốc.`);
  }

  if (summary.topMissing?.length) {
    advice.push(`Hay thiếu nốt: ${summary.topMissing.map((x) => `${x.name}(${x.count})`).join(", ")}. Nên luyện riêng các nốt này 2 phút.`);
  }

  if (summary.topExtra?.length) {
    advice.push(`Hay bấm thừa: ${summary.topExtra.map((x) => `${x.name}(${x.count})`).join(", ")}. Cần thả lỏng tay và bấm từng nốt rõ hơn.`);
  }

  const weak = summary.weakMeasures?.filter((m) => m.wrong > 0).slice(0, 3) || [];
  if (weak.length) {
    advice.push(`Ô nhịp/đoạn nên lặp lại: ${weak.map((m) => `#${m.measureNumber} (${m.accuracy}%)`).join(", ")}.`);
  }

  if (tempo) {
    advice.push(`Tempo hiện tại: ${tempo} BPM. Quy tắc: chỉ tăng tốc khi đạt tối thiểu ${passScore}%.`);
  }

  return advice.slice(0, 4);
}

export function buildPracticeIntelligence(records = [], options = {}) {
  const summary = summarizeAccuracy(records);
  return {
    summary,
    advice: buildCoachAdvice(summary, options)
  };
}
