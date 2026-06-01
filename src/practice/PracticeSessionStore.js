// src/practice/PracticeSessionStore.js
// Small storage layer for practice reports. Compact and quota-safe.

export const PRACTICE_REPORTS_KEY = "piano.practice.reports.v1";

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
}

function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export function loadPracticeReports() {
  return readJson(PRACTICE_REPORTS_KEY, []);
}

export function savePracticeReport(report, { maxReports = 120 } = {}) {
  const list = loadPracticeReports();
  const compact = {
    id: report.id || `${Date.now()}_${Math.random().toString(16).slice(2)}`,
    at: report.at || new Date().toISOString(),
    lessonId: report.lessonId || "",
    title: report.title || "Practice",
    type: report.type || "practice",
    score: Number(report.score || 0),
    correct: Number(report.correct || 0),
    wrong: Number(report.wrong || 0),
    passed: Boolean(report.passed),
    seconds: Number(report.seconds || 0),
    tempo: report.tempo ?? null,
    mode: report.mode || "guided"
  };
  const next = [compact, ...list].slice(0, Math.max(20, maxReports));
  writeJson(PRACTICE_REPORTS_KEY, next);
  return compact;
}

export function summarizePracticeReports(reports = loadPracticeReports()) {
  const list = Array.isArray(reports) ? reports : [];
  const total = list.length;
  const passed = list.filter((r) => r.passed).length;
  const avgScore = total ? Math.round(list.reduce((s, r) => s + Number(r.score || 0), 0) / total) : 0;
  const totalMinutes = Math.round(list.reduce((s, r) => s + Number(r.seconds || 0), 0) / 60);
  const byLesson = {};
  for (const r of list) {
    const key = r.lessonId || r.title || "unknown";
    if (!byLesson[key]) byLesson[key] = { lessonId: r.lessonId, title: r.title, attempts: 0, best: 0, last: null };
    byLesson[key].attempts += 1;
    byLesson[key].best = Math.max(byLesson[key].best, Number(r.score || 0));
    if (!byLesson[key].last || String(r.at) > String(byLesson[key].last.at)) byLesson[key].last = r;
  }
  return { total, passed, avgScore, totalMinutes, lessons: Object.values(byLesson) };
}
