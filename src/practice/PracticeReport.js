/**
 * PracticeReport.js
 */
export function createEmptyPracticeStats() {
  return {
    correct: 0,
    wrong: 0,
    streak: 0,
    bestStreak: 0,
    attempts: 0,
    early: 0,
    late: 0,
    onTime: 0,
    missingChord: 0,
    wrongNotes: {},
    wrongMeasures: {},
    startedAt: new Date().toISOString(),
    endedAt: null
  };
}

export function accuracy(stats) {
  const total = (stats.correct || 0) + (stats.wrong || 0);
  if (!total) return 100;
  return Math.round(((stats.correct || 0) / total) * 100);
}

export function recordWrongNote(stats, midi, measureNumber = "?") {
  const next = { ...stats };
  next.wrongNotes = { ...(stats.wrongNotes || {}) };
  next.wrongMeasures = { ...(stats.wrongMeasures || {}) };
  next.wrongNotes[midi] = (next.wrongNotes[midi] || 0) + 1;
  next.wrongMeasures[measureNumber] = (next.wrongMeasures[measureNumber] || 0) + 1;
  return next;
}

export function topEntries(obj = {}, limit = 8) {
  return Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([key, count]) => ({ key, count }));
}

export function buildPracticeReport({ scoreTitle, stats, events = [] }) {
  const endedAt = new Date().toISOString();
  const started = stats.startedAt ? new Date(stats.startedAt).getTime() : Date.now();
  const ended = new Date(endedAt).getTime();
  return {
    version: 3,
    scoreTitle: scoreTitle || "Untitled",
    generatedAt: endedAt,
    durationSeconds: Math.max(0, Math.round((ended - started) / 1000)),
    score: {
      correct: stats.correct || 0,
      wrong: stats.wrong || 0,
      accuracy: accuracy(stats),
      bestStreak: stats.bestStreak || 0,
      early: stats.early || 0,
      late: stats.late || 0,
      onTime: stats.onTime || 0,
      missingChord: stats.missingChord || 0
    },
    topWrongNotes: topEntries(stats.wrongNotes || {}),
    topWrongMeasures: topEntries(stats.wrongMeasures || {}),
    events
  };
}
