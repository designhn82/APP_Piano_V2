// src/practice/PracticeHeatmap.js
// Phase 6: Measure Heatmap + Weak Passage Suggestion
// Nhận dữ liệu session/accuracy và tìm ô nhịp yếu nhất để gợi ý loop.

function asMeasureKey(value) {
  if (value === undefined || value === null || value === "") return "?";
  return String(value);
}

export function createEmptyHeatmap() {
  return {
    measures: {},
    total: {
      attempts: 0,
      correct: 0,
      wrong: 0,
      missing: 0,
      extra: 0,
      early: 0,
      late: 0,
      onTime: 0
    }
  };
}

export function addHeatmapEvent(heatmap, event = {}) {
  const next = heatmap || createEmptyHeatmap();
  const key = asMeasureKey(event.measureNumber ?? event.measure ?? event.measureIndex);
  const old = next.measures[key] || {
    measure: key,
    attempts: 0,
    correct: 0,
    wrong: 0,
    missing: 0,
    extra: 0,
    early: 0,
    late: 0,
    onTime: 0,
    score: 100
  };

  const correct = event.type === "correct" || event.correct === true;
  const missingCount = Array.isArray(event.missing) ? event.missing.length : Number(event.missing || 0);
  const extraCount = Array.isArray(event.extra) ? event.extra.length : Number(event.extra || 0);
  const timing = event.timing || "onTime";

  const updated = {
    ...old,
    attempts: old.attempts + 1,
    correct: old.correct + (correct ? 1 : 0),
    wrong: old.wrong + (correct ? 0 : 1),
    missing: old.missing + Math.max(0, missingCount || 0),
    extra: old.extra + Math.max(0, extraCount || 0),
    early: old.early + (timing === "early" ? 1 : 0),
    late: old.late + (timing === "late" ? 1 : 0),
    onTime: old.onTime + (timing === "onTime" ? 1 : 0)
  };

  updated.score = updated.attempts
    ? Math.max(0, Math.round((updated.correct / updated.attempts) * 100 - updated.missing * 4 - updated.extra * 3))
    : 100;

  return {
    ...next,
    measures: {
      ...next.measures,
      [key]: updated
    },
    total: {
      attempts: next.total.attempts + 1,
      correct: next.total.correct + (correct ? 1 : 0),
      wrong: next.total.wrong + (correct ? 0 : 1),
      missing: next.total.missing + Math.max(0, missingCount || 0),
      extra: next.total.extra + Math.max(0, extraCount || 0),
      early: next.total.early + (timing === "early" ? 1 : 0),
      late: next.total.late + (timing === "late" ? 1 : 0),
      onTime: next.total.onTime + (timing === "onTime" ? 1 : 0)
    }
  };
}

export function buildHeatmapFromEvents(events = []) {
  return (events || []).reduce((hm, ev) => addHeatmapEvent(hm, ev), createEmptyHeatmap());
}

export function heatmapRows(heatmap) {
  return Object.values(heatmap?.measures || {})
    .sort((a, b) => {
      const na = Number(a.measure);
      const nb = Number(b.measure);
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
      return String(a.measure).localeCompare(String(b.measure));
    });
}

export function weakestMeasures(heatmap, limit = 3) {
  return heatmapRows(heatmap)
    .filter((m) => m.attempts > 0)
    .sort((a, b) => a.score - b.score || b.wrong - a.wrong || b.missing - a.missing)
    .slice(0, limit);
}

export function buildWeakPassageSuggestion(heatmap) {
  const weak = weakestMeasures(heatmap, 1)[0];
  if (!weak) {
    return {
      hasSuggestion: false,
      message: "Chưa đủ dữ liệu để gợi ý đoạn luyện lại."
    };
  }

  let reason = "độ chính xác thấp";
  if (weak.missing > weak.extra && weak.missing > 0) reason = "hay thiếu nốt trong hợp âm";
  if (weak.extra > weak.missing && weak.extra > 0) reason = "hay bấm thừa nốt";
  if (weak.late > weak.early && weak.late > 0) reason = "thường bị muộn nhịp";
  if (weak.early > weak.late && weak.early > 0) reason = "thường bị sớm nhịp";

  return {
    hasSuggestion: true,
    measure: weak.measure,
    score: weak.score,
    reason,
    message: `Nên loop ô nhịp ${weak.measure}: ${reason}, score ${weak.score}%.`
  };
}

export function heatmapSummaryText(heatmap) {
  const total = heatmap?.total || {};
  const attempts = total.attempts || 0;
  if (!attempts) return "Chưa có dữ liệu luyện tập.";

  const acc = Math.round(((total.correct || 0) / attempts) * 100);
  const weak = weakestMeasures(heatmap, 3).map((m) => `ô ${m.measure} (${m.score}%)`).join(", ");

  return `Accuracy ${acc}% | Sai ${total.wrong || 0} | Thiếu ${total.missing || 0} | Thừa ${total.extra || 0}${weak ? ` | Đoạn yếu: ${weak}` : ""}`;
}
