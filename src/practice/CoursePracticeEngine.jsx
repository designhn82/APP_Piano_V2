// src/practice/CoursePracticeEngine.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  PIANO_COURSE,
  flattenCourse,
  lessonBestScoreKey,
  lessonAttemptsKey,
  lessonLastReportKey,
  courseWrongBankKey,
  expandLessonExerciseSequence,
  midiToName
} from "./PianoCourse.js";
import { recordLessonReport, getCourseProgressSummary } from "./CourseProgressStore.js";
import AcademyDashboardPanel from "../ui/AcademyDashboardPanel.jsx";
import {
  buildProfessionalLessonPlan,
  buildCourseDashboard,
  buildDailyPracticePlan,
  createLessonSessionSummary,
  getLessonMasteryTargets,
  lessonSequenceStats
} from "./CourseLessonSystem.js";

function normalizeChord(notes = []) {
  return [...new Set((notes || []).map(Number).filter(Number.isFinite))].sort((a, b) => a - b);
}

function samePitchSet(a = [], b = []) {
  const aa = normalizeChord(a);
  const bb = normalizeChord(b);
  return aa.length === bb.length && aa.every((x, i) => x === bb[i]);
}

function missingNotes(hit = [], expected = []) {
  const hitSet = new Set(normalizeChord(hit));
  return normalizeChord(expected).filter((n) => !hitSet.has(n));
}

function extraNotes(hit = [], expected = []) {
  const expectedSet = new Set(normalizeChord(expected));
  return normalizeChord(hit).filter((n) => !expectedSet.has(n));
}

function getBest(id) { return Number(localStorage.getItem(lessonBestScoreKey(id)) || 0); }
function readJson(key, fallback) { try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; } }
function writeJson(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

function expandSequence(exercise) {
  return expandLessonExerciseSequence(exercise).map((item) => ({ ...item, notes: normalizeChord(item.notes) }));
}

function ProgressBar({ value = 0, height = 8 }) {
  const safe = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div style={{ height, borderRadius: 999, overflow: "hidden", background: "rgba(148,163,184,.22)", border: "1px solid rgba(148,163,184,.12)" }}>
      <div style={{ height: "100%", width: `${safe}%`, background: "linear-gradient(90deg,#22c55e,#06b6d4)", transition: "width .18s ease" }} />
    </div>
  );
}

function Pill({ children, good = false }) {
  return <span style={{ fontSize: 11, padding: "3px 7px", borderRadius: 999, background: good ? "rgba(34,197,94,.16)" : "rgba(148,163,184,.18)", border: `1px solid ${good ? "rgba(34,197,94,.35)" : "rgba(148,163,184,.18)"}` }}>{children}</span>;
}

function bigCardStyle(active) {
  return {
    border: active ? "1px solid rgba(34,197,94,.85)" : "1px solid rgba(148,163,184,.16)",
    background: active ? "rgba(34,197,94,.16)" : "rgba(51,65,85,.88)",
    borderRadius: 10,
    padding: "8px 10px",
    color: "white",
    width: "100%",
    textAlign: "left",
    fontWeight: 700,
    cursor: "pointer"
  };
}

export default function CoursePracticeEngine({
  activeLessonId = "basic_01",
  setActiveLessonId = () => {},
  lessonDoneMap = {},
  toggleLessonDone = () => {},
  inputPitches = [],
  onPlayNote = () => {},
  onPreviewLesson = null,
  previewingLessonId = null,
  previewPlaying = false,
  onLoadLessonScore = () => {},
  currentScoreTitle = "",
  onStartWaitMode = () => {},
  onStopWaitMode = () => {},
  onFinishCourseVisual = () => {},
  onRunningChange = () => {},
  compact = true,
  autoWaitMode = true
}) {
  const allLessons = useMemo(() => flattenCourse(PIANO_COURSE), []);
  const activeLesson = useMemo(() => allLessons.find((lesson) => lesson.id === activeLessonId) || allLessons[0], [allLessons, activeLessonId]);
  const activeIndex = Math.max(0, allLessons.findIndex((lesson) => lesson.id === activeLesson.id));
  const nextLesson = allLessons[Math.min(activeIndex + 1, allLessons.length - 1)] || activeLesson;
  const courseSummary = useMemo(() => getCourseProgressSummary(PIANO_COURSE), [activeLessonId, lessonDoneMap]);
  const professionalDashboard = useMemo(() => buildCourseDashboard(PIANO_COURSE, courseSummary.progress || {}), [courseSummary]);
  const dailyPlan = useMemo(() => buildDailyPracticePlan(PIANO_COURSE, courseSummary.progress || {}, { minutes: 20 }), [courseSummary]);
  const lessonPlan = useMemo(() => buildProfessionalLessonPlan(activeLesson, { index: activeIndex }), [activeLesson, activeIndex]);
  const masteryTargets = useMemo(() => getLessonMasteryTargets(activeLesson), [activeLesson]);
  const sequenceStats = useMemo(() => lessonSequenceStats(activeLesson), [activeLesson]);

  const normalSequence = useMemo(() => expandSequence(activeLesson.exercise), [activeLesson]);
  const [reviewPool, setReviewPool] = useState([]);
  const [running, setRunning] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [hits, setHits] = useState([]);
  const [feedback, setFeedback] = useState("Bấm 'Bắt đầu luyện' để app tự mở Wait Mode và chấm điểm.");
  const [mode, setMode] = useState("guided");
  const [showTheory, setShowTheory] = useState(false);
  const [query, setQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [lastReport, setLastReport] = useState(null);
  const [showCoach, setShowCoach] = useState(true);
  const startedAtRef = useRef(0);
  const lastInputKeyRef = useRef("");
  const lastInputSignatureRef = useRef("");
  const inputCooldownRef = useRef(0);

  const sequence = mode === "review" && reviewPool.length ? reviewPool : normalSequence;
  const totalSteps = Math.max(1, sequence.length);
  const passScore = Number(activeLesson.exercise?.passScore || 85);
  const bestScore = getBest(activeLesson.id);
  const attemptsCount = Number(localStorage.getItem(lessonAttemptsKey(activeLesson.id)) || 0);
  const expectedStep = sequence[Math.min(stepIndex, totalSteps - 1)] || { notes: [] };
  const expected = expectedStep.notes || [];
  const attempts = correct + wrong;
  const score = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
  const progress = Math.round((Math.min(stepIndex, totalSteps) / totalSteps) * 100);
  const allDoneCount = allLessons.filter((lesson) => lessonDoneMap?.[lesson.id]).length;
  const courseProgress = Math.round((allDoneCount / Math.max(1, allLessons.length)) * 100);

  const filteredLevels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PIANO_COURSE.map((level) => ({
      ...level,
      lessons: level.lessons.filter((lesson) => {
        const byLevel = levelFilter === "all" || level.level === levelFilter;
        const byQuery = !q || `${lesson.title} ${lesson.goal} ${lesson.exercise?.type}`.toLowerCase().includes(q);
        return byLevel && byQuery;
      })
    })).filter((level) => level.lessons.length);
  }, [query, levelFilter]);

  useEffect(() => {
    setRunning(false);
    setStepIndex(0);
    setCorrect(0);
    setWrong(0);
    setStreak(0);
    setBestStreak(0);
    setHits([]);
    setFeedback("Bấm 'Bắt đầu luyện' để app tự mở Wait Mode và chấm điểm.");
    setLastReport(readJson(lessonLastReportKey(activeLesson.id), null));
    setReviewPool([]);
    lastInputKeyRef.current = "";
    lastInputSignatureRef.current = "";
    inputCooldownRef.current = 0;
    onLoadLessonScore(activeLesson);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLesson.id]);

  useEffect(() => {
    if (!running) return;

    // Chỉ chấm khi có SỰ KIỆN BẤM MỚI.
    // Không phụ thuộc stepIndex để tránh lỗi: giữ C4 -> sang bước mới -> bị tính thêm 1 lần.
    const normalized = normalizeChord(inputPitches);
    const signature = normalized.join(",");

    if (signature === lastInputSignatureRef.current) return;
    lastInputSignatureRef.current = signature;

    if (!normalized.length) return;

    const now = performance.now();
    if (now - inputCooldownRef.current < 18) return;
    inputCooldownRef.current = now;

    evaluateHit(normalized, "input");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputPitches, running]);

  function saveWrong(expectedNotes, hitNotes) {
    const bank = readJson(courseWrongBankKey(), []);
    const item = {
      lessonId: activeLesson.id,
      title: activeLesson.title,
      expected: normalizeChord(expectedNotes),
      hit: normalizeChord(hitNotes),
      at: new Date().toISOString()
    };
    writeJson(courseWrongBankKey(), [item, ...bank].slice(0, 80));
  }

  function makeReviewPool() {
    const bank = readJson(courseWrongBankKey(), []).filter((x) => x.lessonId === activeLesson.id && x.expected?.length);
    const wrongSteps = bank.slice(0, 12).map((x) => ({ notes: normalizeChord(x.expected), label: `Ôn lỗi: ${normalizeChord(x.expected).map(midiToName).join(" + ")}`, duration: 1 }));
    return wrongSteps.length ? wrongSteps : normalSequence.slice(0, Math.min(12, normalSequence.length));
  }

  function saveReport(finalCorrect, finalWrong, finalScore) {
    const sessionSummary = createLessonSessionSummary(activeLesson, {
      accuracy: finalScore,
      score: finalScore,
      attempts: finalCorrect + finalWrong,
      bestStreak,
      completion: Math.round((Math.min(stepIndex + 1, totalSteps) / Math.max(1, totalSteps)) * 100)
    });
    const report = {
      version: 22,
      lessonId: activeLesson.id,
      title: activeLesson.title,
      type: activeLesson.exercise?.type,
      correct: finalCorrect,
      wrong: finalWrong,
      attempts: finalCorrect + finalWrong,
      accuracy: finalScore,
      score: finalScore,
      completion: sessionSummary.completion,
      passScore: masteryTargets.passAccuracy || passScore,
      masteryTarget: masteryTargets.masterAccuracy,
      mastered: sessionSummary.mastered,
      passed: sessionSummary.passed,
      nextAction: sessionSummary.nextAction,
      bestStreak,
      seconds: startedAtRef.current ? Math.round((performance.now() - startedAtRef.current) / 1000) : 0,
      mode,
      at: new Date().toISOString()
    };
    localStorage.setItem(lessonLastReportKey(activeLesson.id), JSON.stringify(report));
    try { recordLessonReport(PIANO_COURSE, activeLesson.id, report); } catch {}
    setLastReport(report);
    return report;
  }

  function startExercise(nextMode = mode) {
    const chosen = nextMode || "guided";
    setMode(chosen);
    if (chosen === "review") setReviewPool(makeReviewPool());
    setRunning(true);
    onRunningChange(true);  // Thông báo PlaybackLab: CourseEngine đang chấm điểm
    setStepIndex(0);
    setCorrect(0);
    setWrong(0);
    setStreak(0);
    setBestStreak(0);
    setHits([]);
    setFeedback(`🎯 Bắt đầu: ${activeLesson.exercise?.prompt || activeLesson.title}`);
    startedAtRef.current = performance.now();
    lastInputKeyRef.current = "";
    lastInputSignatureRef.current = "";
    inputCooldownRef.current = 0;
    onLoadLessonScore(activeLesson, { autoWait: autoWaitMode });
  }

  function finishLesson(finalCorrect = correct, finalWrong = wrong) {
    const total = Math.max(1, finalCorrect + finalWrong);
    const finalScore = Math.round((finalCorrect / total) * 100);
    const previousBest = getBest(activeLesson.id);
    localStorage.setItem(lessonBestScoreKey(activeLesson.id), String(Math.max(previousBest, finalScore)));
    localStorage.setItem(lessonAttemptsKey(activeLesson.id), String(attemptsCount + 1));
    saveReport(finalCorrect, finalWrong, finalScore);
    setRunning(false);
    onRunningChange(false);  // Thông báo PlaybackLab: CourseEngine đã dừng
    lastInputSignatureRef.current = "";
    inputCooldownRef.current = performance.now();
    onStopWaitMode?.();
    onFinishCourseVisual?.();
    setFeedback(finalScore >= passScore
      ? `🏁 Hoàn thành tự động: ${finalScore}%`
      : `🏁 Tự chấm: ${finalScore}% - cần ${masteryTargets.passAccuracy || passScore}%`
    );
    if (finalScore >= (masteryTargets.passAccuracy || passScore) && !lessonDoneMap?.[activeLesson.id]) toggleLessonDone(activeLesson.id);
  }

  function advanceAfterCorrect(nextCorrect) {
    if (stepIndex >= totalSteps - 1) {
      finishLesson(nextCorrect, wrong);
      return;
    }
    setStepIndex((i) => Math.min(i + 1, totalSteps - 1));
    setHits([]);
    lastInputKeyRef.current = "";
  }

  function evaluateHit(notes, source = "manual") {
    const normalized = normalizeChord(notes);

    // Chặn double-count từ cùng một lần bấm: virtual button -> onPlayNote -> inputPitches.
    const signature = normalized.join(",");
    const keyed = `${stepIndex}:${signature}`;
    const now = performance.now();
    if (source !== "demo" && keyed === lastInputKeyRef.current && now - inputCooldownRef.current < 28) return;
    lastInputKeyRef.current = keyed;
    lastInputSignatureRef.current = signature;
    inputCooldownRef.current = now;

    if (!running && source !== "demo") {
      // Lần đầu bấm: chỉ khởi động exercise, không chấm điểm nốt này
      // (Wait Mode sẽ bật async, nốt thực sự được chấm từ lần bấm tiếp theo)
      startExercise(mode);
      return;
    }
    setHits(normalized);

    if (!expected.length && expectedStep.rest) {
      const nextCorrect = correct + 1;
      setCorrect(nextCorrect);
      setFeedback("✅ Nghỉ đúng / qua dấu nghỉ");
      requestAnimationFrame(() => advanceAfterCorrect(nextCorrect));
      return;
    }

    if (samePitchSet(normalized, expected)) {
      const nextCorrect = correct + 1;
      const nextStreak = streak + 1;
      setCorrect(nextCorrect);
      setStreak(nextStreak);
      setBestStreak((old) => Math.max(old, nextStreak));
      setFeedback(`✅ Đúng: ${expected.map(midiToName).join(" + ")}`);
      requestAnimationFrame(() => advanceAfterCorrect(nextCorrect));
      return;
    }

    const miss = missingNotes(normalized, expected).map(midiToName).join(" + ") || "không";
    const extra = extraNotes(normalized, expected).map(midiToName).join(" + ") || "không";
    setWrong((v) => v + 1);
    setStreak(0);
    saveWrong(expected, normalized);
    setFeedback(`❌ Chưa đúng. Cần: ${expected.map(midiToName).join(" + ") || "dấu nghỉ"} | Thiếu: ${miss} | Thừa: ${extra}`);
  }

  function pressVirtualNote(midi) {
    const note = Number(midi);
    if (!Number.isFinite(note)) return;
    // Đánh dấu trước để useEffect từ inputPitches không chấm lại lần 2.
    lastInputSignatureRef.current = String(note);
    onPlayNote(note);
    evaluateHit([note], "manual");
  }

  function playExpectedChord() {
    if (!expected.length) return;
    for (const midi of expected) onPlayNote(midi);
    setFeedback(`🔊 Mẫu: ${expected.map(midiToName).join(" + ")}`);
  }

  function previewLesson(lesson = activeLesson) {
    if (typeof onPreviewLesson === "function") {
      onPreviewLesson(lesson);
      setFeedback(`🔊 Đang nghe thử: ${lesson.title || lesson.id}`);
      return;
    }
    const demo = expandSequence(lesson.exercise).filter((step) => step.notes?.length).slice(0, 24);
    demo.forEach((step, index) => {
      setTimeout(() => step.notes.slice(0, 8).forEach((midi) => onPlayNote(midi)), index * 520);
    });
    setFeedback(`🔊 Đang nghe thử: ${lesson.title || lesson.id}`);
  }

  function answerExpectedChord() {
    if (!expected.length && expectedStep.rest) return evaluateHit([], "manual");
    if (!expected.length) return;
    lastInputSignatureRef.current = normalizeChord(expected).join(",");
    for (const midi of expected) onPlayNote(midi);
    evaluateHit(expected, "manual");
  }

  const activeLevel = activeLesson.level;
  const expectedText = expected.length ? expected.map(midiToName).join(" + ") : "Nghỉ";

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <b style={{ fontSize: 16 }}>🎓 Khóa học piano thực hành</b>
        <Pill good>{courseProgress}%</Pill>
      </div>
      <ProgressBar value={courseProgress} />

      <div className="course-live-score-card">
        <div className="course-live-score-head">
          <b>Chấm điểm bài đang luyện</b>
          <span>{running ? "ĐANG LUYỆN" : "SẴN SÀNG"}</span>
        </div>
        <div className="course-live-score-grid">
          <span>Bài</span><b>{activeLesson.title}</b>
          <span>Score</span><b>{score}%</b>
          <span>Đúng / Sai</span><b>✅ {correct} / ❌ {wrong}</b>
          <span>Streak</span><b>{streak} · best {bestStreak}</b>
          <span>Report gần nhất</span><b>{lastReport ? `${lastReport.accuracy ?? lastReport.score}% · ${lastReport.mastered ? "Mastered" : lastReport.passed ? "Passed" : "Cần ôn"}` : "chưa có"}</b>
        </div>
        <div className="course-live-score-actions">
          <button className={previewingLessonId === activeLesson.id && previewPlaying ? "active-btn" : ""} onClick={() => previewLesson(activeLesson)}>{previewingLessonId === activeLesson.id && previewPlaying ? "■ Dừng bài" : "🔊 Nghe bài"}</button>
          <button className="play premium-important-btn" onClick={() => startExercise("guided")}>{running ? "Luyện lại" : "Bắt đầu luyện"}</button>
          <button onClick={() => finishLesson(correct, wrong)} disabled={!running && correct + wrong === 0}>Chấm ngay</button>
        </div>
      </div>

      <div className="mini-status" style={{ display: "grid", gap: 6, border: "1px solid rgba(56,189,248,.22)", background: "rgba(14,165,233,.08)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <b>World-class Academy System v26</b>
          <span>{professionalDashboard.mastered} mastered / {professionalDashboard.totalLessons} bài</span>
        </div>
        <div><b>Bài nên tập tiếp:</b> {dailyPlan.recommendedLesson?.title || "Hoàn thành course"}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
          {professionalDashboard.skills.slice(0, 5).map((skill) => (
            <Pill key={skill.id} good={skill.percent >= 70}>{skill.label}: {skill.percent}%</Pill>
          ))}
        </div>
      </div>

      <AcademyDashboardPanel
        course={PIANO_COURSE}
        compact={true}
        onSelectLesson={(lesson) => setActiveLessonId(lesson.id)}
        onStartLesson={(lesson) => { setActiveLessonId(lesson.id); setTimeout(() => startExercise("guided"), 0); }}
      />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm bài..." style={{ minWidth: 0 }} />
        <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)} style={{ minWidth: 0 }}>
          <option value="all">Tất cả level</option>
          {PIANO_COURSE.map((level) => <option key={level.level} value={level.level}>{level.level.replace("Level ", "L")}</option>)}
        </select>
      </div>

      <div style={{ maxHeight: compact ? 300 : 520, overflow: "auto", paddingRight: 4, display: "grid", gap: 8 }}>
        {filteredLevels.map((level) => (
          <div key={level.level} style={{ display: "grid", gap: 6 }}>
            <b style={{ color: "#e2e8f0" }}>{level.level}</b>
            {level.lessons.map((lesson) => {
              const active = lesson.id === activeLesson.id;
              const best = getBest(lesson.id);
              return (
                <div key={lesson.id} className="course-practice-lesson-row" style={bigCardStyle(active)}>
                  <button className="course-practice-lesson-main" onClick={() => setActiveLessonId(lesson.id)}>
                    <span>{lessonDoneMap?.[lesson.id] ? "✅" : "◻️"} {lesson.title}</span>
                    {best > 0 && <span>{best}%</span>}
                  </button>
                  <div className="course-practice-lesson-actions">
                    <button className={previewingLessonId === lesson.id && previewPlaying ? "active-btn" : ""} onClick={() => previewLesson(lesson)}>{previewingLessonId === lesson.id && previewPlaying ? "■ Dừng" : "🔊 Nghe"}</button>
                    <button className="course-start-btn" onClick={() => { setActiveLessonId(lesson.id); setTimeout(() => startExercise("guided"), 0); }}>Luyện</button>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div style={{ border: "1px solid rgba(148,163,184,.18)", borderRadius: 14, padding: 10, background: "rgba(15,23,42,.86)", display: "grid", gap: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <b>{activeLesson.title}</b>
          <Pill>Best {bestScore}%</Pill>
        </div>
        <div className="mini-status"><b>Mục tiêu:</b> {activeLesson.goal}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
          <Pill>{activeLesson.exercise?.type}</Pill><Pill>{activeLesson.exercise?.hands}</Pill><Pill>{activeLesson.exercise?.tempo} BPM</Pill><Pill>Cần {masteryTargets.passAccuracy}%</Pill><Pill good>Master {masteryTargets.masterAccuracy}%</Pill>
        </div>
        <div className="mini-status" style={{ display: "grid", gap: 5 }}>
          <div><b>Lesson Plan Pro:</b> {lessonPlan.difficultyLabel} · khoảng {lessonPlan.estimatedMinutes} phút · {lessonPlan.skills.join(", ")}</div>
          <div><b>Thông số bài:</b> {sequenceStats.playableSteps} step · chord lớn nhất {sequenceStats.maxChordSize} · {sequenceStats.uniquePitchCount} nốt khác nhau</div>
          <div><b>Objectives:</b> {(lessonPlan.objectives || []).slice(0, 2).join(" · ")}</div>
          <div><b>Success criteria:</b> {(lessonPlan.successCriteria || []).slice(0, 2).join(" · ")}</div>
          <div><b>Protocol:</b> {lessonPlan.practiceProtocol?.handPolicy} · {lessonPlan.practiceProtocol?.tempoRamp}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {lessonPlan.blocks.map((block) => <Pill key={block.id}>{block.title} {block.minutes}’</Pill>)}
          </div>
        </div>
        <div className="mini-status"><b>Bản nhạc:</b> {currentScoreTitle?.startsWith("🎓") ? "đã nạp bài học" : "bấm bài học để nạp score riêng"}</div>
        <div className="mini-status"><b>Chế độ chuyên nghiệp:</b> Bấm <b>Bắt đầu luyện</b> là app tự nạp bài, tự mở Wait Mode, đánh đúng thì bản nhạc/waterfall tự đi tiếp và hết bài tự chấm điểm.</div>

        <button onClick={() => setShowTheory(!showTheory)}>{showTheory ? "Ẩn hướng dẫn" : "Xem hướng dẫn bài học"}</button>
        {showTheory && (
          <div className="mini-status" style={{ display: "grid", gap: 6 }}>
            <div><b>Lý thuyết ngắn:</b> {(activeLesson.theory || []).join(" ") || "Tập trung vào bài thực hành."}</div>
            <div><b>Cách tập:</b> {(activeLesson.practice || []).join(" ") || activeLesson.exercise?.hint}</div>
            <div><b>Lỗi hay gặp:</b> {(activeLesson.commonMistakes || []).join(" | ")}</div>
          </div>
        )}

        {lastReport && (
          <div className="mini-status" style={{ display: "grid", gap: 4 }}>
            <div><b>Report gần nhất:</b> {lastReport.accuracy ?? lastReport.score}% · {lastReport.mastered ? "Mastered" : lastReport.passed ? "Passed" : "Cần ôn"}</div>
            <div>{lastReport.nextAction || "Luyện chậm, sau đó tăng tempo."}</div>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
          <button className="play premium-important-btn" onClick={() => startExercise("guided")}>{running && mode === "guided" ? "Đang luyện + Wait Mode" : (score > 0 ? "Làm lại bài" : "Bắt đầu luyện")}</button>
          <button onClick={() => startExercise("challenge")}>{running && mode === "challenge" ? "Đang thử thách" : "Thử thách"}</button>
          <button onClick={() => startExercise("review")}>{running && mode === "review" ? "Đang ôn lỗi" : "Ôn lỗi"}</button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
          <button onClick={playExpectedChord}>🔊 Nghe mẫu</button>
          <button onClick={answerExpectedChord}>🎯 Bấm mẫu đúng</button>
          <button onClick={() => evaluateHit([], "manual")}>Qua nghỉ</button>
          <button onClick={() => finishLesson(correct, wrong)}>Kết thúc sớm & chấm</button>
        </div>

        <div style={{ display: "grid", gap: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span>Bước {Math.min(stepIndex + 1, totalSteps)}/{totalSteps}</span><span>Score {score}%</span></div>
          <ProgressBar value={progress} />
          <div style={{ borderRadius: 12, padding: 12, background: "rgba(20,184,166,.12)", border: "1px solid rgba(20,184,166,.25)", textAlign: "center" }}>
            <div style={{ fontSize: 12 }}>Cần bấm</div>
            <div style={{ fontSize: 22, fontWeight: 900 }}>{expectedText}</div>
            {expectedStep.label && <div style={{ fontSize: 11, opacity: .82 }}>{expectedStep.label}</div>}
          </div>
          <div className="mini-status">🎯 {running ? "Đang luyện" : "Đã dừng"} • {feedback}</div>
          <div className="mini-status">✅ {correct} | ❌ {wrong} | Streak {streak} | Best streak {bestStreak}</div>
          <div className="mini-status">Đang bấm: {hits.length ? hits.map(midiToName).join(" + ") : "—"}</div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 4 }}>
          {expected.length ? expected.map((midi) => <button key={midi} onClick={() => pressVirtualNote(midi)}>{midiToName(midi)}</button>) : <button onClick={() => evaluateHit([], "manual")}>Nghỉ</button>}
        </div>

        <button onClick={() => setActiveLessonId(nextLesson.id)}>Bài tiếp theo → {nextLesson.title}</button>
        {lastReport && <div className="mini-status">Lần trước: {lastReport.score}% | {lastReport.passed ? "Đạt" : "Chưa đạt"} | {lastReport.seconds}s</div>}
      </div>

      {showCoach && (
        <div style={{ border: "1px solid rgba(59,130,246,.25)", borderRadius: 12, padding: 10, background: "rgba(30,64,175,.14)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>Coach</b><button onClick={() => setShowCoach(false)}>×</button></div>
          <div className="mini-status">{(activeLesson.coachTips || [])[0] || "Tập chậm, nghe kỹ, đúng trước nhanh sau."}</div>
          <div className="mini-status">Lộ trình: {activeLevel} • Đã hoàn thành {allDoneCount}/{allLessons.length} bài.</div>
        </div>
      )}
    </div>
  );
}
