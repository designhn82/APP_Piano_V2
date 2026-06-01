// src/ui/Phase11CoachDashboard.jsx
// Phase 11: dashboard huấn luyện thông minh.
// Dùng sau khi Practice Pro có report. Không cần API.

import React, { useMemo, useState } from "react";
import {
  buildPracticePlan,
  coachSummary
} from "../practice/PracticeCoachEngine.js";

import {
  getCourseProgressSummary,
  recordLessonReport,
  resetCourseProgress
} from "../practice/CourseProgressStore.js";

function severityIcon(level) {
  if (level === "pass") return "✅";
  if (level === "almost") return "🟡";
  if (level === "practice_more") return "🟠";
  return "🔴";
}

export default function Phase11CoachDashboard({
  course = [],
  activeLessonId = null,
  lastReport = null,
  onSelectLesson = () => {},
  onStartRecommended = () => {},
  onResetProgress = null
}) {
  const [version, setVersion] = useState(0);

  const progressSummary = useMemo(
    () => getCourseProgressSummary(course),
    [course, version]
  );

  const coach = useMemo(
    () => buildPracticePlan(lastReport || {}),
    [lastReport]
  );

  const summary = useMemo(
    () => coachSummary(lastReport || {}),
    [lastReport]
  );

  function saveCurrentReport() {
    if (!activeLessonId || !lastReport) return;
    recordLessonReport(course, activeLessonId, lastReport);
    setVersion((x) => x + 1);
  }

  function resetAll() {
    const ok = confirm("Reset toàn bộ tiến độ khóa học?");
    if (!ok) return;
    resetCourseProgress(course);
    setVersion((x) => x + 1);
    onResetProgress?.();
  }

  const stats = progressSummary.stats;
  const nextLesson = progressSummary.nextLesson;

  return (
    <div className="phase11-coach-dashboard" style={{ display: "grid", gap: 10 }}>
      <div className="mini-status">
        <b>AI Practice Coach Local</b> — phân tích lỗi, gợi ý luyện lại, mở khóa bài tiếp theo.
      </div>

      <div className="mini-status">
        Tiến độ khóa học: {stats.passed}/{stats.total} bài · Mastered {stats.mastered} · {stats.percent}%
      </div>

      <div className="mini-status">
        {severityIcon(coach.level)} <b>{summary.title}</b><br />
        {summary.message}<br />
        <b>Gợi ý:</b> {summary.action}
      </div>

      {coach.plan?.length > 0 && (
        <div style={{ display: "grid", gap: 6 }}>
          <b style={{ fontSize: 12 }}>Kế hoạch luyện đề xuất ({coach.totalMinutes} phút)</b>
          {coach.plan.map((item) => (
            <div key={item.id} className="mini-status">
              <b>{item.title}</b> · {item.minutes} phút<br />
              {item.description}
            </div>
          ))}
        </div>
      )}

      {coach.issues?.length > 0 && (
        <div style={{ display: "grid", gap: 6 }}>
          <b style={{ fontSize: 12 }}>Chẩn đoán lỗi</b>
          {coach.issues.slice(0, 4).map((issue) => (
            <div key={issue.id} className="mini-status">
              <b>{issue.title}</b><br />
              {issue.message}<br />
              <span>{issue.action}</span>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <button onClick={saveCurrentReport} disabled={!activeLessonId || !lastReport}>
          Lưu kết quả bài hiện tại
        </button>
        <button onClick={resetAll}>
          Reset tiến độ
        </button>
      </div>

      {nextLesson && (
        <div className="mini-status">
          <b>Bài nên học tiếp:</b> {nextLesson.title || nextLesson.name || nextLesson.id}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 6 }}>
            <button onClick={() => onSelectLesson(nextLesson)}>
              Chọn bài này
            </button>
            <button onClick={() => onStartRecommended(nextLesson)}>
              Bắt đầu luyện
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
