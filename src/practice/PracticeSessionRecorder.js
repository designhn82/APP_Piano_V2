// src/practice/PracticeSessionRecorder.js
// Compact persistence for Phase 20 practice reports.

export const PRACTICE_REPORTS_V20_KEY = "piano.practice.reports.v20";

function safeJsonParse(text, fallback) {
  try { return JSON.parse(text || "null") ?? fallback; } catch { return fallback; }
}

export function loadPracticeReportHistory() {
  if (typeof localStorage === "undefined") return [];
  const list = safeJsonParse(localStorage.getItem(PRACTICE_REPORTS_V20_KEY), []);
  return Array.isArray(list) ? list : [];
}

export function savePracticeReportToHistory(report, { maxReports = 200 } = {}) {
  if (!report) return null;
  const compact = compactPracticeReport(report);
  if (typeof localStorage === "undefined") return compact;
  const old = loadPracticeReportHistory();
  const next = [compact, ...old.filter((x) => x.id !== compact.id)].slice(0, Math.max(20, maxReports));
  localStorage.setItem(PRACTICE_REPORTS_V20_KEY, JSON.stringify(next));
  return compact;
}

export function compactPracticeReport(report = {}) {
  return {
    id: report.id || `practice_${Date.now()}`,
    at: report.endedAt || report.generatedAt || new Date().toISOString(),
    title: report.title || report.scoreTitle || "Practice",
    mode: report.mode || "library",
    seconds: Number(report.durationSeconds || report.seconds || 0),
    score: Number(report.score ?? report.summary?.score ?? report.accuracy ?? 0),
    accuracy: Number(report.accuracy ?? report.summary?.accuracy ?? report.score?.accuracy ?? 0),
    completion: Number(report.completion ?? report.summary?.completion ?? 0),
    correct: Number(report.correct ?? report.summary?.correctAttempts ?? report.score?.correct ?? 0),
    wrong: Number(report.wrong ?? report.summary?.wrongAttempts ?? report.score?.wrong ?? 0),
    bestStreak: Number(report.bestStreak ?? report.summary?.bestStreak ?? report.score?.bestStreak ?? 0),
    suggestions: Array.isArray(report.summary?.suggestions) ? report.summary.suggestions.slice(0, 4) : []
  };
}

export function summarizePracticeReportHistory(reports = loadPracticeReportHistory()) {
  const list = Array.isArray(reports) ? reports : [];
  const total = list.length;
  const avgScore = total ? Math.round(list.reduce((s, r) => s + Number(r.score || 0), 0) / total) : 0;
  const avgAccuracy = total ? Math.round(list.reduce((s, r) => s + Number(r.accuracy || 0), 0) / total) : 0;
  const bestScore = total ? Math.max(...list.map((r) => Number(r.score || 0))) : 0;
  const minutes = Math.round(list.reduce((s, r) => s + Number(r.seconds || 0), 0) / 60);
  return { total, avgScore, avgAccuracy, bestScore, minutes, last: list[0] || null };
}

export function clearPracticeReportHistory() {
  if (typeof localStorage !== "undefined") localStorage.removeItem(PRACTICE_REPORTS_V20_KEY);
  return [];
}
