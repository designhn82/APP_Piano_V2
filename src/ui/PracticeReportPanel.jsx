import React from "react";
import { summarizePracticeReportHistory } from "../practice/PracticeSessionRecorder.js";

export default function PracticeReportPanel({ report, history = [], onExport, onClearHistory }) {
  const hist = summarizePracticeReportHistory(history);
  const summary = report?.summary || null;
  return (
    <div className="practice-report-panel">
      <b>Practice Report / Chấm điểm</b>
      {!report ? (
        <div className="mini-status">Chưa có report. Bật Wait Mode, luyện một đoạn rồi bấm Dừng hoặc Xuất Practice Report.</div>
      ) : (
        <>
          <div className="practice-report-grid">
            <div><span>Điểm</span><strong>{report.score ?? summary?.score ?? 0}</strong></div>
            <div><span>Đúng</span><strong>{report.correct ?? summary?.correctAttempts ?? 0}</strong></div>
            <div><span>Sai</span><strong>{report.wrong ?? summary?.wrongAttempts ?? 0}</strong></div>
            <div><span>Accuracy</span><strong>{report.accuracy ?? summary?.accuracy ?? 0}%</strong></div>
            <div><span>Hoàn thành</span><strong>{report.completion ?? summary?.completion ?? 0}%</strong></div>
            <div><span>Best streak</span><strong>{report.bestStreak ?? summary?.bestStreak ?? 0}</strong></div>
          </div>
          {summary?.weakMeasures?.length ? (
            <div className="mini-status">Ô nhịp yếu: {summary.weakMeasures.slice(0, 5).map((m) => `#${m.measure}(${m.count})`).join(", ")}</div>
          ) : null}
          {summary?.weakNotes?.length ? (
            <div className="mini-status">Nốt hay sai: {summary.weakNotes.slice(0, 5).map((n) => `${n.note}(${n.count})`).join(", ")}</div>
          ) : null}
          {summary?.missedNotes?.length ? (
            <div className="mini-status">Nốt hay bỏ sót: {summary.missedNotes.slice(0, 5).map((n) => `${n.note}(${n.count})`).join(", ")}</div>
          ) : null}
          {summary?.suggestions?.length ? (
            <div className="practice-suggestions">
              {summary.suggestions.slice(0, 4).map((s, i) => <div key={i}>• {s}</div>)}
            </div>
          ) : null}
        </>
      )}
      <div className="practice-report-actions">
        <button onClick={onExport} disabled={!report}>Tải report JSON</button>
        <button onClick={onClearHistory} disabled={!history.length}>Xóa lịch sử</button>
      </div>
      <div className="mini-status">Lịch sử: {hist.total} buổi | Best {hist.bestScore} | TB {hist.avgScore} | {hist.minutes} phút</div>
    </div>
  );
}
