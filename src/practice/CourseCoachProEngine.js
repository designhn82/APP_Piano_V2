// src/practice/CourseCoachProEngine.js
// v43: World-class Course Coach Pro engine.
// Pure JS: builds a compact, actionable coaching plan instead of another course list.

import { flattenLessons, PROGRESSION_STATUS } from "./AdaptiveProgressionEngine.js";
import {
  buildWorldClassAcademyDashboard,
  buildAdvancedMasteryGate,
  buildWeaknessPrescription
} from "./CourseAcademyEngine.js";

export const COURSE_COACH_PRO_VERSION = 43;

function clamp(n, min, max) { return Math.max(min, Math.min(max, Number(n) || 0)); }
function pct(n) { return Math.round(clamp(n, 0, 100)); }
function statusOf(progress = {}, id) { return progress[id]?.status || PROGRESSION_STATUS.LOCKED; }
function playable(status) { return [PROGRESSION_STATUS.AVAILABLE, PROGRESSION_STATUS.PASSED, PROGRESSION_STATUS.MASTERED].includes(status); }
function titleOf(lesson) { return lesson?.title || lesson?.name || lesson?.id || "Untitled"; }
function skillsOf(lesson = {}) { return lesson.professional?.skills || lesson.skills || []; }
function difficultyOf(lesson = {}) { return Number(lesson.professional?.difficulty || lesson.difficulty || 1); }
function minutesOf(lesson = {}) { return Number(lesson.professional?.estimatedMinutes || lesson.estimatedMinutes || 5); }
function uniqByLessonId(items = []) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const id = item?.lesson?.id || item?.lessonId;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(item);
  }
  return out;
}

function findPlayable(lessons, progress, predicate = () => true, fallbackIndex = 0) {
  const filtered = lessons.filter((lesson) => playable(statusOf(progress, lesson.id)) && predicate(lesson));
  return filtered[fallbackIndex % Math.max(1, filtered.length)] || lessons.find((lesson) => playable(statusOf(progress, lesson.id))) || lessons[0] || null;
}

function findByWeakSkill(lessons, progress, weakness, fallbackIndex = 0) {
  const weakIds = new Set((weakness?.items || []).slice(0, 3).map((x) => x.skill).filter(Boolean));
  return findPlayable(lessons, progress, (lesson) => {
    const skills = skillsOf(lesson);
    return !weakIds.size || skills.some((skill) => weakIds.has(skill));
  }, fallbackIndex);
}

function findReviewLesson(lessons, progress) {
  return lessons.find((lesson) => {
    const p = progress[lesson.id] || {};
    const status = p.status;
    const acc = Number(p.bestAccuracy || p.accuracy || 0);
    return (status === PROGRESSION_STATUS.PASSED || status === PROGRESSION_STATUS.MASTERED) && acc > 0 && acc < 95;
  }) || null;
}

function findTechniqueLesson(lessons, progress) {
  const techniqueSkills = new Set(["technique", "handCoordination", "rhythm", "chords"]);
  return findPlayable(lessons, progress, (lesson) => skillsOf(lesson).some((skill) => techniqueSkills.has(skill)), 1);
}

function findChallengeLesson(lessons, progress, baseDifficulty = 4) {
  return findPlayable(lessons, progress, (lesson) => difficultyOf(lesson) >= Math.min(9, baseDifficulty + 1), 0)
    || findPlayable(lessons, progress, () => true, 3);
}

function coachLevel(stats = {}, dashboard = {}) {
  const percent = Number(stats.percent || dashboard.progressPercent || 0);
  const mastery = Number(dashboard.masteryPercent || 0);
  if (mastery >= 70) return { id: "artist", label: "Performance Coach", detail: "Tập trung biểu diễn, sắc thái và mastery run." };
  if (percent >= 45) return { id: "advanced", label: "Advanced Coach", detail: "Tập trung kỹ thuật, tốc độ, sight-reading và tác phẩm dài." };
  if (percent >= 15) return { id: "builder", label: "Skill Builder", detail: "Tập trung sửa điểm yếu và ổn định hai tay." };
  return { id: "foundation", label: "Foundation Coach", detail: "Tập trung đọc nốt, nhịp và phản xạ phím." };
}

function buildTempoPrescription(lesson = {}, progressItem = {}) {
  const difficulty = difficultyOf(lesson);
  const best = Number(progressItem.bestAccuracy || progressItem.accuracy || 0);
  const targetTempo = Number(lesson.professional?.practiceProtocol?.targetTempo || lesson.tempo || 84);
  const startFactor = best >= 92 ? 0.85 : best >= 80 ? 0.75 : best > 0 ? 0.65 : 0.6;
  const startTempo = Math.max(40, Math.round(targetTempo * Math.max(0.45, startFactor - difficulty * 0.015)));
  const step = difficulty >= 7 ? 4 : difficulty >= 4 ? 5 : 6;
  return {
    startTempo,
    targetTempo,
    step,
    rule: `Bắt đầu ${startTempo} BPM. Đúng 2 lượt liên tiếp tăng ${step} BPM. Sai nhiều hơn 2 lỗi thì giảm ${step} BPM.`,
    ladder: [startTempo, Math.min(targetTempo, startTempo + step), Math.min(targetTempo, startTempo + step * 2), targetTempo].filter((v, i, arr) => i === 0 || v > arr[i - 1])
  };
}

function buildSlot(kind, lesson, minutes, reason, focus, progress = {}) {
  if (!lesson) return null;
  return {
    id: `${kind}-${lesson.id}`,
    kind,
    lesson,
    lessonId: lesson.id,
    title: titleOf(lesson),
    minutes,
    reason,
    focus,
    skills: skillsOf(lesson).slice(0, 3),
    difficulty: difficultyOf(lesson),
    tempo: buildTempoPrescription(lesson, progress[lesson.id] || {}),
    gate: buildAdvancedMasteryGate(lesson, progress)
  };
}

export function buildCourseCoachProPlan(course = [], progress = {}, options = {}) {
  const lessons = flattenLessons(course);
  const stats = options.stats || {};
  const dashboard = buildWorldClassAcademyDashboard(course, progress, { minutes: options.minutes || 30, reports: options.reports || [] });
  const level = coachLevel(stats, dashboard);
  const recommendation = dashboard.recommendation?.recommendedLesson || findPlayable(lessons, progress);
  const weakness = dashboard.weakness;
  const prescription = buildWeaknessPrescription(course, progress, { weakness, recommendation: dashboard.recommendation });
  const review = findReviewLesson(lessons, progress) || findPlayable(lessons, progress, () => true, 2);
  const technique = findTechniqueLesson(lessons, progress);
  const challenge = findChallengeLesson(lessons, progress, difficultyOf(recommendation || {}));
  const weakLesson = findByWeakSkill(lessons, progress, weakness, 0);

  // Keep distinct coaching slots even when the same early lesson is the only unlocked material.
  // That makes the coach workflow useful from day one: listen, isolate, technique, review, challenge.
  const dailyBlocks = [
    buildSlot("Bài chính", recommendation, 10, "Lộ trình quan trọng nhất hôm nay", "core", progress),
    buildSlot("Sửa lỗi", weakLesson, 7, weakness?.primaryWeakness?.label ? `Điểm yếu: ${weakness.primaryWeakness.label}` : "Tạo dữ liệu chẩn đoán điểm yếu", "weakness", progress),
    buildSlot("Kỹ thuật", technique, 6, "Ổn định ngón, nhịp, phối hợp hai tay", "technique", progress),
    buildSlot("Ôn mastery", review, 5, "Nâng bài đã qua lên mức master", "review", progress),
    buildSlot("Thử thách", challenge, 7, "Đẩy giới hạn nếu phần chính đã ổn", "challenge", progress)
  ].filter(Boolean);

  const interventions = buildCoachInterventions(dashboard, prescription, dailyBlocks);
  const customScoreCoach = buildCustomScoreCoach(options.customScore || null, dashboard);

  return {
    version: COURSE_COACH_PRO_VERSION,
    label: "World-class Course Coach Pro v43",
    level,
    kpis: {
      progressPercent: pct(stats.percent || dashboard.progressPercent),
      masteryPercent: pct(dashboard.masteryPercent),
      mastered: Number(stats.mastered || dashboard.mastered || 0),
      total: Number(stats.total || dashboard.totalLessons || lessons.length),
      weakest: dashboard.weakness?.primaryWeakness?.label || "chưa đủ dữ liệu",
      next: titleOf(recommendation)
    },
    dailyBlocks,
    interventions,
    customScoreCoach,
    dashboard,
    prescription,
    qualityGate: buildSessionQualityGate(dailyBlocks[0]?.lesson, progress),
    afterSession: buildAfterSessionProtocol()
  };
}

function buildCoachInterventions(dashboard, prescription, dailyBlocks) {
  const primary = dashboard.weakness?.primaryWeakness;
  const items = [];
  if (primary) {
    items.push({ id: "weakness", title: `Sửa lỗi: ${primary.label}`, detail: primary.reasons?.[0] || "Luyện chậm, cô lập lỗi trước khi ghép bài.", action: "Bật Loop Measure cho đoạn yếu, tempo 60–70%." });
  } else {
    items.push({ id: "baseline", title: "Tạo dữ liệu chấm điểm", detail: "Chưa đủ lịch sử để chẩn đoán sâu.", action: "Luyện 1 bài với Wait Mode rồi lưu report." });
  }
  const tempo = dailyBlocks[0]?.tempo;
  if (tempo) items.push({ id: "tempo", title: "Tempo Ladder", detail: tempo.rule, action: `Mốc: ${tempo.ladder.join(" → ")} BPM.` });
  const gate = dailyBlocks[0]?.gate;
  if (gate) items.push({ id: "gate", title: "Mastery Gate", detail: gate.nextGate, action: gate.checks.filter((x) => !x.ok).slice(0, 2).map((x) => x.label).join(" · ") || "Đã đạt chuẩn." });
  (prescription.blocks || []).slice(0, 2).forEach((block) => items.push({ id: `rx-${block.id}`, title: block.title, detail: block.instruction, action: `${block.minutes || 5} phút` }));
  return items.slice(0, 5);
}

function buildSessionQualityGate(lesson, progress = {}) {
  if (!lesson) return null;
  const gate = buildAdvancedMasteryGate(lesson, progress);
  return {
    lessonId: lesson.id,
    title: titleOf(lesson),
    checks: gate.checks,
    exitRule: "Không chuyển bài khi chưa đạt pass gate. Chỉ tăng tempo khi đúng 2 lượt liên tiếp.",
    masteryRule: gate.nextGate
  };
}

function buildAfterSessionProtocol() {
  return [
    { id: "save", title: "Lưu report", detail: "Sau khi luyện xong, bấm lưu report để Coach cập nhật điểm yếu." },
    { id: "review", title: "Xem lỗi", detail: "Nếu accuracy < 90%, quay lại block Sửa lỗi thay vì học bài mới." },
    { id: "advance", title: "Mở khóa thông minh", detail: "Chỉ học bài kế tiếp khi pass gate đạt chuẩn; master gate dùng cho ôn tập." }
  ];
}

function buildCustomScoreCoach(customScore, dashboard) {
  if (!customScore?.ready) {
    return {
      ready: false,
      title: "Chưa nạp bản nhạc",
      workflow: ["Nạp XML/MIDI", "Nghe mẫu", "Luyện với Coach", "Lưu report"]
    };
  }
  return {
    ready: true,
    title: customScore.title || "Bản nhạc tự chọn",
    mode: "Custom Score Coaching",
    workflow: [
      "Nghe toàn bài để nắm giai điệu",
      "Luyện Wait Mode bằng XML sạch",
      "Loop 2–4 ô nhịp khó nhất",
      "Chạy mastery run không dừng",
      "Lưu report để Coach cập nhật"
    ],
    suggestion: dashboard.weakness?.primaryWeakness ? `Ưu tiên sửa: ${dashboard.weakness.primaryWeakness.label}` : "Hãy tạo report đầu tiên để Coach cá nhân hóa."
  };
}
