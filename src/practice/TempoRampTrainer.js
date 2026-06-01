// src/practice/TempoRampTrainer.js
// Phase 5: Tempo Ramp Training.
// Giữ logic tăng/giảm tốc ở module riêng để không làm rối UI.

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, Number(n) || min));
}

export function tempoRampKey(lessonId) {
  return `piano.course.tempoRamp.${lessonId}.v1`;
}

export function makeTempoRampState({ baseTempo = 72, minRatio = 0.6, maxRatio = 1, stepBpm = 5 } = {}) {
  const base = clamp(baseTempo, 30, 220);
  const start = Math.max(30, Math.round(base * minRatio));
  return {
    baseTempo: base,
    currentTempo: start,
    minTempo: start,
    maxTempo: Math.max(start, Math.round(base * maxRatio)),
    stepBpm: clamp(stepBpm, 1, 20),
    passedRuns: 0,
    failedRuns: 0,
    lastScore: 0,
    message: `Bắt đầu chậm ở ${start} BPM để ưu tiên đúng nốt.`
  };
}

export function loadTempoRampState(lessonId, options = {}) {
  const fallback = makeTempoRampState(options);
  try {
    const raw = localStorage.getItem(tempoRampKey(lessonId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

export function saveTempoRampState(lessonId, state) {
  try { localStorage.setItem(tempoRampKey(lessonId), JSON.stringify(state)); } catch {}
  return state;
}

export function resetTempoRampState(lessonId, options = {}) {
  const state = makeTempoRampState(options);
  saveTempoRampState(lessonId, state);
  return state;
}

export function updateTempoRampAfterScore(lessonId, state, { score = 0, passScore = 85 } = {}) {
  const s = { ...state };
  const finalScore = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  s.lastScore = finalScore;

  if (finalScore >= passScore) {
    s.passedRuns = (s.passedRuns || 0) + 1;
    s.failedRuns = 0;
    const nextTempo = Math.min(s.maxTempo, Math.round((s.currentTempo || s.minTempo) + (s.stepBpm || 5)));
    if (nextTempo > s.currentTempo) {
      s.currentTempo = nextTempo;
      s.message = `Đạt ${finalScore}%. Tăng lên ${nextTempo} BPM.`;
    } else {
      s.message = `Đạt ${finalScore}%. Đã đạt tempo mục tiêu ${s.maxTempo} BPM.`;
    }
  } else {
    s.failedRuns = (s.failedRuns || 0) + 1;
    s.passedRuns = 0;
    const nextTempo = s.failedRuns >= 2
      ? Math.max(s.minTempo, Math.round((s.currentTempo || s.minTempo) - (s.stepBpm || 5)))
      : (s.currentTempo || s.minTempo);
    s.currentTempo = nextTempo;
    s.message = s.failedRuns >= 2
      ? `Chưa đạt ${finalScore}%. Giảm về ${nextTempo} BPM để luyện chắc hơn.`
      : `Chưa đạt ${finalScore}%. Giữ ${nextTempo} BPM và luyện lại.`;
  }

  saveTempoRampState(lessonId, s);
  return s;
}

export function tempoRampPercent(state = {}) {
  const min = Number(state.minTempo || 1);
  const max = Number(state.maxTempo || min + 1);
  const cur = Number(state.currentTempo || min);
  if (max <= min) return 100;
  return Math.round(((cur - min) / (max - min)) * 100);
}
