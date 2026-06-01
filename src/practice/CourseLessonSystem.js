// src/practice/CourseLessonSystem.js
// v22: Professional lesson/course intelligence layer.
// Pure JS only: no React, no browser APIs required.

import { flattenLessons, PROGRESSION_STATUS } from "./AdaptiveProgressionEngine.js";
import { expandLessonExerciseSequence, normalizeLessonStep, midiToName } from "./PianoPracticeBank.js";

export const COURSE_ENGINE_VERSION = 26;

export const COURSE_SKILLS = Object.freeze({
  noteReading: { id: "noteReading", label: "Đọc nốt", weight: 1.0 },
  rhythm: { id: "rhythm", label: "Nhịp / tiết tấu", weight: 1.0 },
  handCoordination: { id: "handCoordination", label: "Phối hợp hai tay", weight: 1.15 },
  chords: { id: "chords", label: "Hợp âm", weight: 1.1 },
  technique: { id: "technique", label: "Kỹ thuật ngón", weight: 1.0 },
  sightReading: { id: "sightReading", label: "Sight-reading", weight: 1.0 },
  earTraining: { id: "earTraining", label: "Nghe mẫu / phản xạ", weight: 0.85 },
  performance: { id: "performance", label: "Biểu diễn", weight: 1.0 }
});

function clamp(n, min, max) { return Math.max(min, Math.min(max, Number(n) || 0)); }
function uniq(xs = []) { return Array.from(new Set(xs.filter(Boolean))); }
function mean(xs = []) { return xs.length ? xs.reduce((a, b) => a + Number(b || 0), 0) / xs.length : 0; }


export const PROFESSIONAL_COMPETENCY_DOMAINS = Object.freeze({
  foundation: { id: "foundation", label: "Nền tảng", skills: ["noteReading", "rhythm", "technique"], goal: "Đọc đúng, giữ nhịp, đặt tay ổn định." },
  coordination: { id: "coordination", label: "Phối hợp", skills: ["handCoordination", "chords"], goal: "Ghép hai tay, kiểm soát hợp âm và chuyển vị trí." },
  musicianship: { id: "musicianship", label: "Nhạc cảm", skills: ["earTraining", "performance", "sightReading"], goal: "Nghe, đọc nhanh, biểu diễn mạch lạc." }
});

export function buildLessonLearningObjectives(lesson = {}) {
  const stats = lessonSequenceStats(lesson);
  const skills = inferLessonSkills(lesson);
  const objectives = [];
  if (skills.includes("noteReading")) objectives.push(`Nhận diện và bấm chính xác ${Math.max(1, stats.uniquePitchCount)} cao độ chính.`);
  if (skills.includes("rhythm")) objectives.push("Giữ đều nhịp, không vội ở nốt ngắn và không rơi tempo ở nốt dài.");
  if (skills.includes("handCoordination")) objectives.push("Đồng bộ hai tay tại đúng thời điểm, không đánh lệch hợp âm/hai bè.");
  if (skills.includes("chords")) objectives.push(`Bấm hợp âm tối đa ${Math.max(2, stats.maxChordSize)} nốt gọn, đủ nốt, không thừa phím.`);
  if (skills.includes("technique")) objectives.push("Giữ cổ tay mềm, ngón bấm rõ, chuyển vị trí không căng tay.");
  if (skills.includes("sightReading")) objectives.push("Đọc trước 1–2 bước để không phụ thuộc nhìn phím.");
  if (skills.includes("performance")) objectives.push("Chơi liền mạch từ đầu đến cuối với âm lượng ổn định.");
  if (!objectives.length) objectives.push("Hoàn thành bài ở tốc độ chậm, chính xác và đều nhịp.");
  return objectives.slice(0, 5);
}

export function buildLessonSuccessCriteria(lesson = {}) {
  const targets = getLessonMasteryTargets(lesson);
  const stats = lessonSequenceStats(lesson);
  return [
    `Pass: accuracy ≥ ${targets.passAccuracy}% và completion ≥ 80%.`,
    `Master: accuracy ≥ ${targets.masterAccuracy}% và streak ≥ ${targets.minCorrectStreak}.`,
    `Không bỏ sót nốt chính trong ${Math.max(1, Math.ceil(stats.playableSteps / 4))} cụm luyện quan trọng.`,
    "Đánh được ở tempo mục tiêu mà không cần nghe mẫu trước mỗi lượt."
  ];
}

export function buildLessonPracticeProtocol(lesson = {}) {
  const stats = lessonSequenceStats(lesson);
  const targets = getLessonMasteryTargets(lesson);
  const baseTempo = Math.max(40, Math.round(Number(targets.recommendedTempo || 72) * 0.72));
  return {
    version: COURSE_ENGINE_VERSION,
    startTempo: baseTempo,
    targetTempo: targets.recommendedTempo,
    tempoRamp: stats.playableSteps >= 12 ? "+5 BPM sau 3 lượt đúng liên tiếp" : "+5 BPM sau 2 lượt đúng liên tiếp",
    loopPolicy: "Loop riêng ô nhịp/cụm bị sai trước khi chạy toàn bài.",
    handPolicy: stats.hasBothHandsStep ? "Tập tay phải → tay trái → hai tay." : "Tập chậm từng cụm, sau đó nối toàn bài.",
    exitPolicy: targets.unlockRule
  };
}

export function buildLessonTeacherNotes(lesson = {}) {
  const stats = lessonSequenceStats(lesson);
  const notes = [];
  if (stats.hasBothHandsStep) notes.push("Ưu tiên nghe điểm rơi hai tay; nếu lệch, luyện riêng mỗi tay rồi ghép lại ở 70% tempo.");
  if (stats.maxChordSize >= 2) notes.push("Kiểm tra đủ nốt trong hợp âm trước khi tăng tempo; lỗi thừa nốt thường quan trọng hơn lỗi chậm nhẹ.");
  if (stats.minDuration < stats.maxDuration) notes.push("Đếm miệng hoặc bật metronome để ổn định giá trị trường độ.");
  if (stats.uniquePitchCount >= 8) notes.push("Dùng chiến lược đọc theo cụm thay vì đọc từng nốt rời.");
  if (!notes.length) notes.push("Đánh chậm, đều, đúng ngón; không tăng tốc khi accuracy dưới pass target.");
  return notes;
}


export function lessonSequenceStats(lesson = {}) {
  const sequence = expandLessonExerciseSequence(lesson.exercise || {}).map(normalizeLessonStep);
  const playable = sequence.filter((x) => !x.rest && x.notes?.length);
  const chordSizes = playable.map((x) => x.notes?.length || 0);
  const uniquePitches = new Set(playable.flatMap((x) => x.notes || []));
  const leftCount = playable.reduce((acc, x) => acc + (x.notes || []).filter((n) => Number(n) < 60).length, 0);
  const rightCount = playable.reduce((acc, x) => acc + (x.notes || []).filter((n) => Number(n) >= 60).length, 0);
  const hasBothHandsStep = playable.some((x) => (x.notes || []).some((n) => n < 60) && (x.notes || []).some((n) => n >= 60));
  const durations = sequence.map((x) => Number(x.duration || 1));
  return {
    totalSteps: sequence.length,
    playableSteps: playable.length,
    restSteps: sequence.length - playable.length,
    uniquePitchCount: uniquePitches.size,
    maxChordSize: Math.max(0, ...chordSizes),
    averageChordSize: Number(mean(chordSizes).toFixed(2)),
    leftCount,
    rightCount,
    hasBothHandsStep,
    minDuration: Math.min(...durations, 1),
    maxDuration: Math.max(...durations, 1)
  };
}

export function inferLessonSkills(lesson = {}) {
  const exercise = lesson.exercise || {};
  const type = String(exercise.type || "").toLowerCase();
  const hands = String(exercise.hands || "").toLowerCase();
  const stats = lessonSequenceStats(lesson);
  const skills = [];
  if (type.includes("note") || type.includes("reading")) skills.push("noteReading", "sightReading");
  if (type.includes("rhythm") || stats.minDuration !== stats.maxDuration || exercise.meter) skills.push("rhythm");
  if (type.includes("chord") || stats.maxChordSize >= 2) skills.push("chords");
  if (hands.includes("both") || hands.includes("lh") && hands.includes("rh") || stats.hasBothHandsStep) skills.push("handCoordination");
  if (type.includes("scale") || type.includes("finger") || type.includes("hanon") || stats.playableSteps >= 16) skills.push("technique");
  if (type.includes("ear") || type.includes("listen")) skills.push("earTraining");
  if (type.includes("song") || type.includes("piece") || type.includes("performance")) skills.push("performance");
  if (!skills.length) skills.push("noteReading", "technique");
  return uniq(skills);
}

export function lessonDifficultyScore(lesson = {}) {
  const exercise = lesson.exercise || {};
  const stats = lessonSequenceStats(lesson);
  const tempo = Number(exercise.tempo || 72);
  let score = 1;
  score += Math.min(3.5, stats.playableSteps / 10);
  score += Math.min(2.5, Math.max(0, stats.maxChordSize - 1) * 0.85);
  score += Math.min(2, stats.uniquePitchCount / 8);
  score += stats.hasBothHandsStep ? 1.25 : 0;
  score += tempo > 90 ? 0.7 : tempo > 76 ? 0.35 : 0;
  score += stats.minDuration < 1 ? 0.55 : 0;
  return Number(clamp(score, 1, 10).toFixed(1));
}

export function difficultyLabel(score) {
  const s = Number(score || 0);
  if (s >= 8) return "Advanced";
  if (s >= 6) return "Intermediate+";
  if (s >= 4) return "Intermediate";
  if (s >= 2.5) return "Beginner+";
  return "Beginner";
}

export function getLessonMasteryTargets(lesson = {}) {
  const exercise = lesson.exercise || {};
  const difficulty = lessonDifficultyScore(lesson);
  const passAccuracy = Number(exercise.passScore || (difficulty >= 6 ? 88 : 85));
  return {
    passAccuracy,
    masterAccuracy: Math.min(98, Math.max(92, passAccuracy + 6)),
    minCorrectStreak: Math.max(3, Math.min(10, Math.ceil(lessonSequenceStats(lesson).playableSteps / 4))),
    recommendedTempo: Number(exercise.tempo || 72),
    unlockRule: `Đạt ${passAccuracy}% để qua bài, ${Math.min(98, Math.max(92, passAccuracy + 6))}% để Mastered.`
  };
}

export function enhanceLesson(lesson = {}, index = 0) {
  const stats = lessonSequenceStats(lesson);
  const skills = inferLessonSkills(lesson);
  const difficulty = lessonDifficultyScore(lesson);
  const targets = getLessonMasteryTargets(lesson);
  const estimatedMinutes = Math.max(3, Math.min(18, Math.ceil(stats.playableSteps / 4 + difficulty)));
  return {
    ...lesson,
    professional: {
      engineVersion: COURSE_ENGINE_VERSION,
      lessonIndex: index,
      skills,
      skillLabels: skills.map((id) => COURSE_SKILLS[id]?.label || id),
      difficulty,
      difficultyLabel: difficultyLabel(difficulty),
      estimatedMinutes,
      sequenceStats: stats,
      masteryTargets: targets,
      checkpoints: buildLessonCheckpoints(lesson),
      learningObjectives: buildLessonLearningObjectives(lesson),
      successCriteria: buildLessonSuccessCriteria(lesson),
      practiceProtocol: buildLessonPracticeProtocol(lesson),
      teacherNotes: buildLessonTeacherNotes(lesson),
      lessonType: classifyLessonType(lesson),
      prerequisiteIds: Array.isArray(lesson.prerequisiteIds) ? lesson.prerequisiteIds : index > 0 ? ["previous"] : []
    }
  };
}

export function classifyLessonType(lesson = {}) {
  const skills = inferLessonSkills(lesson);
  if (skills.includes("handCoordination")) return "Two-hand coordination";
  if (skills.includes("chords")) return "Chord training";
  if (skills.includes("rhythm")) return "Rhythm training";
  if (skills.includes("sightReading")) return "Sight-reading";
  return "Technique / note training";
}

export function buildLessonCheckpoints(lesson = {}) {
  const stats = lessonSequenceStats(lesson);
  const targets = getLessonMasteryTargets(lesson);
  const exercise = lesson.exercise || {};
  return [
    `Đọc đúng ${stats.uniquePitchCount || 1} cao độ chính trong bài.`,
    `Hoàn thành ít nhất ${targets.passAccuracy}% trước khi mở bài tiếp theo.`,
    `Giữ streak tối thiểu ${targets.minCorrectStreak} bước đúng liên tiếp.`,
    `Tập ở ${exercise.tempo || 72} BPM trước, sau đó tăng dần khi ổn định.`
  ];
}

export function buildProfessionalLessonPlan(lesson = {}, options = {}) {
  const enhanced = enhanceLesson(lesson, options.index || 0);
  const p = enhanced.professional;
  const title = lesson.title || lesson.id || "Lesson";
  const prompt = lesson.exercise?.prompt || lesson.goal || title;
  return {
    version: COURSE_ENGINE_VERSION,
    lessonId: lesson.id,
    title,
    prompt,
    difficulty: p.difficulty,
    difficultyLabel: p.difficultyLabel,
    estimatedMinutes: p.estimatedMinutes,
    skills: p.skills,
    masteryTargets: p.masteryTargets,
    blocks: [
      { id: "diagnose", title: "Chẩn đoán nhanh", minutes: 2, instruction: "Chạy 1 lượt chậm để xác định nốt/nhịp/ô nhịp yếu nhất." },
      { id: "warmup", title: "Khởi động kỹ thuật", minutes: 2, instruction: "Đặt tay đúng vị trí, nghe mẫu 1 lần, chơi chậm từng cụm." },
      { id: "guided", title: "Luyện có hướng dẫn", minutes: Math.max(3, Math.round(p.estimatedMinutes * 0.38)), instruction: prompt },
      { id: "loop", title: "Loop đoạn khó", minutes: Math.max(3, Math.round(p.estimatedMinutes * 0.28)), instruction: p.practiceProtocol.loopPolicy },
      { id: "mastery", title: "Mastery gate", minutes: Math.max(2, Math.round(p.estimatedMinutes * 0.18)), instruction: "Chạy toàn bài không dừng, đạt đủ pass/master criteria mới mở bài tiếp theo." },
      { id: "exit", title: "Điều kiện hoàn thành", minutes: 1, instruction: p.masteryTargets.unlockRule }
    ],
    objectives: p.learningObjectives,
    successCriteria: p.successCriteria,
    practiceProtocol: p.practiceProtocol,
    teacherNotes: p.teacherNotes,
    checkpoints: p.checkpoints,
    coachTips: lesson.coachTips || [],
    commonMistakes: lesson.commonMistakes || []
  };
}

export function createLessonSessionSummary(lesson = {}, report = {}) {
  const targets = getLessonMasteryTargets(lesson);
  const accuracy = Number(report.accuracy ?? report.score ?? 0);
  const attempts = Number((report.attempts ?? (Number(report.correct || 0) + Number(report.wrong || 0))) || 0);
  const bestStreak = Number(report.bestStreak || 0);
  const completion = Number(report.completion ?? 100);
  const passed = accuracy >= targets.passAccuracy && completion >= 80;
  const mastered = accuracy >= targets.masterAccuracy && bestStreak >= targets.minCorrectStreak;
  return {
    version: COURSE_ENGINE_VERSION,
    lessonId: lesson.id,
    accuracy,
    attempts,
    bestStreak,
    completion,
    passed,
    mastered,
    status: mastered ? PROGRESSION_STATUS.MASTERED : passed ? PROGRESSION_STATUS.PASSED : PROGRESSION_STATUS.AVAILABLE,
    nextAction: mastered ? "Sang bài mới hoặc tăng tempo." : passed ? "Đã qua bài; nên luyện thêm để Mastered." : "Ôn lỗi / loop đoạn sai trước khi sang bài."
  };
}

export function buildCourseDashboard(course = [], progress = {}) {
  const lessons = flattenLessons(course).map((lesson, index) => enhanceLesson(lesson, index));
  const skillMap = Object.fromEntries(Object.keys(COURSE_SKILLS).map((id) => [id, { ...COURSE_SKILLS[id], total: 0, passed: 0, mastered: 0, percent: 0 }]));
  let passed = 0;
  let mastered = 0;
  lessons.forEach((lesson) => {
    const s = progress[lesson.id]?.status;
    const isPassed = s === PROGRESSION_STATUS.PASSED || s === PROGRESSION_STATUS.MASTERED;
    const isMastered = s === PROGRESSION_STATUS.MASTERED;
    if (isPassed) passed += 1;
    if (isMastered) mastered += 1;
    lesson.professional.skills.forEach((skill) => {
      const slot = skillMap[skill] || (skillMap[skill] = { id: skill, label: skill, total: 0, passed: 0, mastered: 0, percent: 0 });
      slot.total += 1;
      if (isPassed) slot.passed += 1;
      if (isMastered) slot.mastered += 1;
    });
  });
  Object.values(skillMap).forEach((slot) => {
    slot.percent = slot.total ? Math.round((slot.passed / slot.total) * 100) : 0;
  });
  const nextLesson = recommendProfessionalNextLesson(course, progress);
  return {
    version: COURSE_ENGINE_VERSION,
    totalLessons: lessons.length,
    passed,
    mastered,
    percent: lessons.length ? Math.round((passed / lessons.length) * 100) : 0,
    lessons,
    skills: Object.values(skillMap).filter((x) => x.total > 0),
    nextLesson,
    estimatedCourseMinutes: lessons.reduce((acc, x) => acc + x.professional.estimatedMinutes, 0)
  };
}

export function recommendProfessionalNextLesson(course = [], progress = {}) {
  const lessons = flattenLessons(course).map((lesson, index) => enhanceLesson(lesson, index));
  return lessons.find((lesson) => progress[lesson.id]?.status === PROGRESSION_STATUS.AVAILABLE) ||
    lessons.find((lesson) => !progress[lesson.id] || progress[lesson.id]?.status === PROGRESSION_STATUS.LOCKED) ||
    lessons.find((lesson) => progress[lesson.id]?.status !== PROGRESSION_STATUS.MASTERED) ||
    lessons[0] || null;
}

export function buildDailyPracticePlan(course = [], progress = {}, options = {}) {
  const minutes = clamp(options.minutes || 20, 8, 90);
  const next = recommendProfessionalNextLesson(course, progress);
  const lessons = flattenLessons(course);
  const review = lessons.find((lesson) => {
    const p = progress[lesson.id];
    return p && p.status === PROGRESSION_STATUS.PASSED && Number(p.bestAccuracy || 0) < 94;
  });
  const plan = [];
  plan.push({ type: "warmup", minutes: Math.max(2, Math.round(minutes * 0.12)), title: "Khởi động phím và tai" });
  if (next) plan.push({ type: "core", minutes: Math.max(6, Math.round(minutes * 0.48)), lessonId: next.id, title: next.title });
  if (review) plan.push({ type: "review", minutes: Math.max(4, Math.round(minutes * 0.25)), lessonId: review.id, title: `Ôn để Mastered: ${review.title}` });
  plan.push({ type: "challenge", minutes: Math.max(3, minutes - plan.reduce((a, b) => a + b.minutes, 0)), title: "Challenge run không nghe mẫu" });
  return { version: COURSE_ENGINE_VERSION, minutes, recommendedLesson: next, reviewLesson: review || null, plan };
}

export function validateCourseDefinition(course = []) {
  const lessons = flattenLessons(course);
  const ids = new Set();
  const warnings = [];
  lessons.forEach((lesson, index) => {
    if (!lesson.id) warnings.push(`Lesson #${index + 1} thiếu id.`);
    if (ids.has(lesson.id)) warnings.push(`Trùng id bài học: ${lesson.id}`);
    ids.add(lesson.id);
    const stats = lessonSequenceStats(lesson);
    if (!stats.playableSteps) warnings.push(`${lesson.id} không có step có nốt.`);
    if (!lesson.exercise?.tempo) warnings.push(`${lesson.id} thiếu tempo.`);
    if (!lesson.goal) warnings.push(`${lesson.id} thiếu goal.`);
  });
  return {
    version: COURSE_ENGINE_VERSION,
    lessonCount: lessons.length,
    valid: warnings.length === 0,
    warnings
  };
}

export function formatPitches(notes = []) {
  return (notes || []).map(midiToName).join(" + ");
}
