// src/ui/Phase13CourseLessonListPro.jsx
// v42: Course Map Pro = compact roadmap. No dense cards, no nested blank rows.

import React, { useEffect, useMemo, useState } from "react";
import { flattenLessons, PROGRESSION_STATUS } from "../practice/AdaptiveProgressionEngine.js";
import { getCourseProgressSummary } from "../practice/CourseProgressStore.js";
import { courseLessonBadge } from "../practice/CoursePracticeOrchestrator.js";
import { enhanceLesson } from "../practice/CourseLessonSystem.js";
import { buildAcademyDashboard } from "../practice/CourseAcademyEngine.js";

function titleOf(lesson) { return lesson?.title || lesson?.name || lesson?.id || "Untitled"; }
function statusText(status) {
  if (status === PROGRESSION_STATUS.MASTERED) return "Mastered";
  if (status === PROGRESSION_STATUS.PASSED) return "Đã đạt";
  if (status === PROGRESSION_STATUS.AVAILABLE) return "Đang mở";
  return "Khóa";
}
function statusClass(status) {
  if (status === PROGRESSION_STATUS.MASTERED) return "is-mastered";
  if (status === PROGRESSION_STATUS.PASSED) return "is-passed";
  if (status === PROGRESSION_STATUS.AVAILABLE) return "is-open";
  return "is-locked";
}
function isPlayable(status) {
  return status === PROGRESSION_STATUS.AVAILABLE || status === PROGRESSION_STATUS.PASSED || status === PROGRESSION_STATUS.MASTERED;
}
function skillSummary(lesson) {
  const labels = lesson?.professional?.skillLabels || [];
  if (labels.length) return labels.slice(0, 2).join(" · ");
  return lesson?.skills?.slice?.(0, 2)?.join(" · ") || "Luyện piano";
}
function lessonMeta(lesson) {
  const minutes = lesson?.professional?.estimatedMinutes || lesson?.estimatedMinutes || 5;
  const difficulty = lesson?.professional?.difficultyLabel || "Beginner";
  return `${difficulty} · ${minutes} phút`;
}
function levelSortValue(level = "") {
  const m = String(level).match(/(\d+)/);
  return m ? Number(m[1]) : 9999;
}
function groupByLevel(lessons, progress) {
  const map = new Map();
  for (const lesson of lessons) {
    const key = lesson.level || "Songbook / Khác";
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(lesson);
  }
  return [...map.entries()].map(([level, items]) => {
    const stats = { total: items.length, unlocked: 0, passed: 0, mastered: 0 };
    for (const l of items) {
      const s = progress[l.id]?.status || PROGRESSION_STATUS.LOCKED;
      if (s !== PROGRESSION_STATUS.LOCKED) stats.unlocked += 1;
      if (s === PROGRESSION_STATUS.PASSED || s === PROGRESSION_STATUS.MASTERED) stats.passed += 1;
      if (s === PROGRESSION_STATUS.MASTERED) stats.mastered += 1;
    }
    return { level, items, stats, percent: stats.total ? Math.round((stats.passed / stats.total) * 100) : 0 };
  }).sort((a, b) => levelSortValue(a.level) - levelSortValue(b.level) || a.level.localeCompare(b.level));
}

export default function Phase13CourseLessonListPro({
  course = [],
  activeLessonId = null,
  onSelectLesson = () => {},
  onStartLesson = () => {},
  onPreviewLesson = () => {},
  previewingLessonId = null,
  previewPlaying = false,
  compact = false
}) {
  const [query, setQuery] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("");
  const [selectedId, setSelectedId] = useState(activeLessonId || null);
  const [refreshKey, setRefreshKey] = useState(0);

  const summary = useMemo(() => getCourseProgressSummary(course), [course, refreshKey]);
  const progress = summary.progress || {};
  const academy = useMemo(() => buildAcademyDashboard(course, progress, { minutes: 25 }), [course, progress]);
  const lessons = useMemo(() => flattenLessons(course).map((lesson, index) => enhanceLesson(lesson, index)), [course]);
  const groups = useMemo(() => groupByLevel(lessons, progress), [lessons, progress]);

  useEffect(() => { if (activeLessonId) setSelectedId(activeLessonId); }, [activeLessonId]);
  useEffect(() => {
    if (!groups.length) return;
    if (selectedLevel && groups.some((g) => g.level === selectedLevel)) return;
    const active = groups.find((g) => g.items.some((l) => l.id === activeLessonId));
    const next = groups.find((g) => g.stats.unlocked > 0 && g.stats.passed < g.stats.total);
    setSelectedLevel((active || next || groups[0])?.level || "");
  }, [groups, selectedLevel, activeLessonId]);

  const selected = lessons.find((x) => x.id === selectedId)
    || lessons.find((x) => isPlayable(progress[x.id]?.status || PROGRESSION_STATUS.LOCKED))
    || lessons[0];
  const selectedProgress = selected ? progress[selected.id] || { status: PROGRESSION_STATUS.LOCKED } : null;
  const selectedLocked = selectedProgress?.status === PROGRESSION_STATUS.LOCKED;
  const selectedPreviewing = selected && previewingLessonId === selected.id && previewPlaying;

  const q = query.trim().toLowerCase();
  const currentGroup = groups.find((g) => g.level === selectedLevel) || groups[0];
  const visibleLessons = (q
    ? lessons.filter((lesson) => `${titleOf(lesson)} ${lesson.level || ""} ${skillSummary(lesson)}`.toLowerCase().includes(q))
    : currentGroup?.items || []
  ).slice(0, q ? 80 : 40);

  return (
    <section className="course-map42" aria-label="Course Map Pro">
      <div className="cm42-head">
        <div>
          <b>Course Map Pro</b>
          <small>Bản đồ lộ trình: chọn level, xem bài, theo dõi mở khóa</small>
        </div>
        <span>{summary.stats.percent}%</span>
      </div>

      <div className="cm42-meter"><i style={{ width: `${Math.max(0, Math.min(100, summary.stats.percent || 0))}%` }} /></div>

      <div className="cm42-kpis">
        <span><b>{summary.stats.passed}</b><small>passed</small></span>
        <span><b>{summary.stats.mastered || 0}</b><small>master</small></span>
        <span><b>{groups.length}</b><small>level</small></span>
      </div>

      <div className="cm42-next"><b>Gợi ý:</b> {academy.recommendation?.recommendedLesson?.title || summary.nextLesson?.title || "Đã hoàn tất"}</div>

      <div className="cm42-filters">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm bài / kỹ năng..." />
        <select value={selectedLevel} onChange={(e) => setSelectedLevel(e.target.value)}>
          {groups.map((g) => <option key={g.level} value={g.level}>{g.level} · {g.stats.passed}/{g.stats.total}</option>)}
        </select>
      </div>

      {selected && (
        <div className={`cm42-selected ${statusClass(selectedProgress?.status)}`}>
          <div className="cm42-selected-top"><span>Bài đang chọn</span><em>{statusText(selectedProgress?.status)}</em></div>
          <b>{titleOf(selected)}</b>
          <small>{selected.level || "Course"} · {lessonMeta(selected)} · {skillSummary(selected)}</small>
          {selectedLocked ? (
            <p>🔒 Hoàn thành bài trước để mở.</p>
          ) : (
            <div className="cm42-actions">
              <button className={selectedPreviewing ? "active-btn" : ""} onClick={() => onPreviewLesson(selected)}>{selectedPreviewing ? "■ Dừng" : "🔊 Nghe"}</button>
              <button onClick={() => onSelectLesson(selected)}>Chọn</button>
              <button className="primary" onClick={() => onStartLesson(selected)}>Luyện</button>
            </div>
          )}
        </div>
      )}

      <div className="cm42-level-strip" aria-label="Course levels">
        {groups.slice(0, 60).map((g) => (
          <button
            key={g.level}
            type="button"
            className={g.level === selectedLevel ? "on" : ""}
            onClick={() => { setSelectedLevel(g.level); setQuery(""); }}
            title={`${g.level}: ${g.stats.passed}/${g.stats.total}`}
          >
            <b>{String(g.level).replace(/^Level\s*/i, "L")}</b><small>{g.percent}%</small>
          </button>
        ))}
      </div>

      <div className="cm42-list" style={{ maxHeight: compact ? 330 : 520 }}>
        {visibleLessons.map((lesson) => {
          const item = progress[lesson.id] || { status: PROGRESSION_STATUS.LOCKED };
          const status = item.status || PROGRESSION_STATUS.LOCKED;
          return (
            <button
              key={lesson.id}
              type="button"
              className={`cm42-row ${statusClass(status)} ${selected?.id === lesson.id ? "is-selected" : ""}`}
              onClick={() => setSelectedId(lesson.id)}
            >
              <span className="cm42-badge">{courseLessonBadge(progress, lesson.id)}</span>
              <span className="cm42-name">{titleOf(lesson)}</span>
              <span className="cm42-state">{item.bestAccuracy ? `${item.bestAccuracy}%` : statusText(status)}</span>
            </button>
          );
        })}
      </div>

      <button className="cm42-refresh" onClick={() => setRefreshKey((x) => x + 1)}>Làm mới tiến độ</button>
    </section>
  );
}
