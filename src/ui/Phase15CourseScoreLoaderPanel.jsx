// src/ui/Phase15CourseScoreLoaderPanel.jsx
// Phase 15: UI kiểm soát nạp bản nhạc riêng cho bài học.

import React, { useMemo, useState } from "react";
import { loadLessonScore, unloadCourseScore, validateLessonScore } from "../practice/CourseLessonScoreLoader.js";
import { flattenLessons } from "../practice/AdaptiveProgressionEngine.js";

function titleOf(lesson) {
  return lesson?.title || lesson?.name || lesson?.id || "Untitled";
}

export default function Phase15CourseScoreLoaderPanel({
  course = [],
  activeLessonId = null,
  onSelectLesson = () => {},
  onLoadScore = () => {},
  onUnloadScore = () => {},
  onStartPractice = () => {},
  onPreviewLesson = () => {},
  previewingLessonId = null,
  previewPlaying = false,
  onLog = () => {}
}) {
  const lessons = useMemo(() => flattenLessons(course), [course]);
  const activeLesson = lessons.find((x) => x.id === activeLessonId) || lessons[0] || null;
  const [state, setState] = useState(null);

  const validation = useMemo(
    () => activeLesson ? validateLessonScore(activeLesson) : { ok: false, errors: ["Không có bài học"] },
    [activeLesson]
  );

  function loadCurrent() {
    if (!activeLesson) return;
    const result = loadLessonScore(activeLesson);
    setState(result.state);

    if (result.ok) {
      onSelectLesson?.(activeLesson);
      onLoadScore?.({ lesson: activeLesson, xml: result.xml, title: result.title, state: result.state });
      onLog?.(`COURSE SCORE LOAD: ${result.title}`);
    }
  }

  function unload() {
    const next = unloadCourseScore();
    setState(next);
    onUnloadScore?.(next);
    onLog?.("COURSE SCORE UNLOAD");
  }

  function start() {
    if (!state?.active) loadCurrent();
    setTimeout(() => onStartPractice?.(activeLesson), 80);
  }

  return (
    <div className="phase15-course-score-loader" style={{ display: "grid", gap: 8 }}>
      <div className="mini-status">
        <b>Course Score Loader</b> — mỗi bài học nạp MusicXML riêng, không dùng nhầm bài thư viện.
      </div>

      <div className="mini-status">
        Bài hiện tại: <b>{titleOf(activeLesson)}</b>
      </div>

      <div className="mini-status">
        XML check: {validation.ok ? "✅ OK" : `❌ ${validation.errors.join(", ")}`} · {validation.xmlLength || 0} ký tự
      </div>

      {state?.message && <div className="mini-status">{state.message}</div>}

      <div className="course-score-loader-note">
        Bấm <b>Luyện</b> trực tiếp trong Course Map Pro hoặc Course Coach Pro để nạp bài và mở Wait Mode.
      </div>

      <div className="course-score-loader-actions">
        <button className={previewingLessonId === activeLesson?.id && previewPlaying ? "active-btn" : ""} onClick={() => onPreviewLesson?.(activeLesson)}>{previewingLessonId === activeLesson?.id && previewPlaying ? "■ Dừng bài hiện tại" : "🔊 Nghe bài hiện tại"}</button>
        <button className="course-start-btn" onClick={start}>Luyện ngay</button>
        <button className="course-small-stop" onClick={unload}>Thoát score bài học</button>
      </div>
    </div>
  );
}
