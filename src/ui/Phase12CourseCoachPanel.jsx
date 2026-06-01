// src/ui/Phase12CourseCoachPanel.jsx
// v43: Course Coach Pro = huấn luyện viên cá nhân chuyên nghiệp.
// Không còn là danh sách bài thứ hai; tập trung vào kế hoạch tập, can thiệp lỗi, tempo ladder và bản nhạc tự chọn.

import React, { useMemo, useState } from "react";
import { getCourseProgressSummary, resetCourseProgress } from "../practice/CourseProgressStore.js";
import { startCourseLesson, finishCourseLesson, createCourseRuntimeState, summarizeCourseRuntime } from "../practice/CoursePracticeOrchestrator.js";
import { buildCourseCoachProPlan, COURSE_COACH_PRO_VERSION } from "../practice/CourseCoachProEngine.js";

function lessonTitle(lesson) { return lesson?.title || lesson?.name || lesson?.id || "Untitled"; }
function lessonMeta(lesson) {
  const minutes = lesson?.professional?.estimatedMinutes || lesson?.estimatedMinutes || 5;
  const difficulty = lesson?.professional?.difficultyLabel || `Level ${lesson?.professional?.difficulty || lesson?.difficulty || 1}`;
  return `${lesson?.level || "Course"} · ${difficulty} · ${minutes}’`;
}
function skillSummary(slot) {
  const skills = slot?.skills || slot?.lesson?.professional?.skillLabels || slot?.lesson?.skills || [];
  return skills.slice(0, 3).join(" · ") || "Luyện piano";
}
function readPracticeReports() {
  try {
    const raw = localStorage.getItem("piano.practice.reports.v20");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

export default function Phase12CourseCoachPanel({
  course = [],
  activeLessonId = null,
  lastReport = null,
  onSelectLesson = () => {},
  onStartLesson = () => {},
  onLoadLessonScore = () => {},
  onPreviewLesson = () => {},
  onImportCustomScore = null,
  customScoreTitle = "",
  customScoreReady = false,
  customScorePlaying = false,
  onPlayCustomScore = null,
  onStopCustomScore = null,
  onStartCustomPractice = null,
  previewingLessonId = null,
  previewPlaying = false,
  onLog = () => {}
}) {
  const [runtime, setRuntime] = useState(() => createCourseRuntimeState());
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeTab, setActiveTab] = useState("today");
  const [selectedSlotId, setSelectedSlotId] = useState(null);

  const progressSummary = useMemo(() => getCourseProgressSummary(course), [course, refreshKey]);
  const progress = progressSummary.progress || {};
  const stats = progressSummary.stats || {};
  const reports = useMemo(() => readPracticeReports(), [refreshKey, lastReport]);
  const coach = useMemo(() => buildCourseCoachProPlan(course, progress, {
    minutes: 30,
    stats,
    reports,
    customScore: { ready: customScoreReady, title: customScoreTitle }
  }), [course, progress, stats, reports, customScoreReady, customScoreTitle]);

  const selectedSlot = coach.dailyBlocks.find((x) => x.id === selectedSlotId) || coach.dailyBlocks[0] || null;
  const selectedLesson = selectedSlot?.lesson || null;
  const selectedPreviewing = selectedLesson && previewingLessonId === selectedLesson.id && previewPlaying;

  function startLesson(lesson) {
    if (!lesson) return;
    const next = startCourseLesson(course, lesson.id, progress);
    setRuntime(next);
    onSelectLesson?.(lesson);
    onStartLesson?.(lesson);
    onLog?.(`COURSE COACH PRO START: ${lessonTitle(lesson)}`);
  }

  function saveReportForActive() {
    if (!lastReport) return;
    const lessonId = activeLessonId || runtime.activeLessonId || selectedLesson?.id;
    if (!lessonId) return;
    const next = finishCourseLesson(course, lessonId, lastReport);
    setRuntime(next);
    setRefreshKey((x) => x + 1);
    onLog?.(`COURSE COACH PRO FINISH: ${lessonId} · ${lastReport.accuracy || lastReport.score || 0}%`);
  }

  function resetProgress() {
    resetCourseProgress(course);
    setRuntime(createCourseRuntimeState());
    setRefreshKey((x) => x + 1);
    onLog?.("COURSE COACH PRO RESET PROGRESS");
  }

  return (
    <section className="coachPro43" aria-label="Course Coach Pro v43">
      <header className="coachPro43-hero">
        <div>
          <b>Course Coach Pro</b>
          <small>{coach.label} · {coach.level.label}</small>
          <em>{coach.level.detail}</em>
        </div>
        <span>{coach.kpis.progressPercent}%</span>
      </header>

      <div className="coachPro43-kpis">
        <div><b>{coach.kpis.masteryPercent}%</b><span>Mastery</span></div>
        <div><b>{coach.kpis.mastered}/{coach.kpis.total}</b><span>Mastered</span></div>
        <div><b>{coach.kpis.weakest}</b><span>Kỹ năng yếu</span></div>
      </div>

      <div className="coachPro43-custom">
        <div className="coachPro43-custom-head">
          <div>
            <b>Luyện bản nhạc yêu thích</b>
            <small>Coach nhận XML/MIDI bất kỳ, nghe mẫu, bật Wait Mode và lưu report.</small>
          </div>
          <button type="button" onClick={() => onImportCustomScore?.()} disabled={!onImportCustomScore}>Nạp bản nhạc</button>
        </div>
        {customScoreReady ? (
          <div className="coachPro43-custom-card">
            <span>Đang coach</span>
            <b>{customScoreTitle}</b>
            <small>{coach.customScoreCoach.suggestion}</small>
            <div className="coachPro43-actions two">
              <button type="button" className={customScorePlaying ? "active-btn" : ""} onClick={() => customScorePlaying ? onStopCustomScore?.() : onPlayCustomScore?.()}>{customScorePlaying ? "■ Dừng" : "▶ Phát"}</button>
              <button type="button" className="primary" onClick={() => onStartCustomPractice?.()}>Luyện với Coach</button>
            </div>
          </div>
        ) : (
          <p>Chưa nạp bản tự chọn. Nên nạp MusicXML để hiển thị đẹp; MIDI sẽ tự chuyển XML sạch.</p>
        )}
      </div>

      <nav className="coachPro43-tabs" aria-label="Coach sections">
        {[
          ["today", "Hôm nay"],
          ["intervention", "Sửa lỗi"],
          ["tempo", "Tempo"],
          ["gate", "Mastery"],
          ["after", "Sau buổi tập"]
        ].map(([id, label]) => <button key={id} className={activeTab === id ? "active" : ""} onClick={() => setActiveTab(id)}>{label}</button>)}
      </nav>

      {activeTab === "today" && (
        <div className="coachPro43-section">
          <div className="coachPro43-section-title">Kế hoạch tập 30 phút</div>
          <div className="coachPro43-plan">
            {coach.dailyBlocks.map((slot) => {
              const previewing = previewingLessonId === slot.lessonId && previewPlaying;
              return (
                <article key={slot.id} className={`coachPro43-slot ${selectedSlot?.id === slot.id ? "selected" : ""}`}>
                  <button className="coachPro43-slot-main" onClick={() => setSelectedSlotId(slot.id)}>
                    <span>{slot.kind} · {slot.minutes}’</span>
                    <b>{slot.title}</b>
                    <small>{slot.reason}</small>
                  </button>
                  <div className="coachPro43-actions three">
                    <button className={previewing ? "active-btn" : ""} onClick={() => onPreviewLesson?.(slot.lesson)}>{previewing ? "■ Dừng" : "🔊 Nghe"}</button>
                    <button onClick={() => { onSelectLesson?.(slot.lesson); onLoadLessonScore?.(slot.lesson); }}>Nạp</button>
                    <button className="primary" onClick={() => startLesson(slot.lesson)}>Luyện</button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === "intervention" && (
        <div className="coachPro43-section">
          <div className="coachPro43-section-title">Can thiệp lỗi thông minh</div>
          {coach.interventions.map((item) => (
            <div key={item.id} className="coachPro43-advice">
              <b>{item.title}</b>
              <span>{item.detail}</span>
              <small>{item.action}</small>
            </div>
          ))}
        </div>
      )}

      {activeTab === "tempo" && selectedSlot && (
        <div className="coachPro43-section">
          <div className="coachPro43-section-title">Tempo Ladder cho bài đang chọn</div>
          <div className="coachPro43-selected">
            <span>{selectedSlot.kind}</span>
            <b>{selectedSlot.title}</b>
            <small>{lessonMeta(selectedLesson)} · {skillSummary(selectedSlot)}</small>
          </div>
          <div className="coachPro43-tempo">
            {selectedSlot.tempo.ladder.map((bpm) => <span key={bpm}>{bpm} BPM</span>)}
          </div>
          <p>{selectedSlot.tempo.rule}</p>
        </div>
      )}

      {activeTab === "gate" && selectedSlot && (
        <div className="coachPro43-section">
          <div className="coachPro43-section-title">Mastery Gate</div>
          <div className="coachPro43-selected">
            <span>Bài đang kiểm tra</span>
            <b>{selectedSlot.title}</b>
            <small>{coach.qualityGate?.exitRule}</small>
          </div>
          <div className="coachPro43-checks">
            {(selectedSlot.gate?.checks || []).map((check) => <div key={check.id} className={check.ok ? "ok" : "todo"}><b>{check.ok ? "✓" : "○"}</b><span>{check.label}</span><em>{check.value}</em></div>)}
          </div>
          <p>{selectedSlot.gate?.nextGate}</p>
        </div>
      )}

      {activeTab === "after" && (
        <div className="coachPro43-section">
          <div className="coachPro43-section-title">Quy trình sau buổi tập</div>
          {coach.afterSession.map((item) => <div key={item.id} className="coachPro43-advice"><b>{item.title}</b><span>{item.detail}</span></div>)}
          <div className="coachPro43-actions two">
            <button onClick={saveReportForActive} disabled={!lastReport || !(activeLessonId || runtime.activeLessonId || selectedLesson?.id)}>Lưu report & mở khóa</button>
            <button onClick={resetProgress}>Reset tiến độ</button>
          </div>
          <small>Runtime: {summarizeCourseRuntime(runtime)} · Engine v{COURSE_COACH_PRO_VERSION}</small>
        </div>
      )}
    </section>
  );
}
