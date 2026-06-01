// src/practice/CourseAcademyEngine.js
// v23: Academy dashboard, skill tree, prerequisite gates and weakness-based recommendations.
// Pure JS only: no React/browser APIs required.

import { flattenLessons, PROGRESSION_STATUS } from "./AdaptiveProgressionEngine.js";
import {
  COURSE_SKILLS,
  enhanceLesson,
  lessonSequenceStats,
  getLessonMasteryTargets,
  buildDailyPracticePlan
} from "./CourseLessonSystem.js";
import { midiToName } from "./PianoPracticeBank.js";

export const ACADEMY_ENGINE_VERSION = 26;

function clamp(n, min, max) { return Math.max(min, Math.min(max, Number(n) || 0)); }
function pct(value) { return Math.round(clamp(value, 0, 100)); }
function uniq(xs = []) { return Array.from(new Set(xs.filter(Boolean))); }
function statusOf(progress = {}, id) { return progress[id]?.status || PROGRESSION_STATUS.LOCKED; }
function isPassedStatus(status) { return status === PROGRESSION_STATUS.PASSED || status === PROGRESSION_STATUS.MASTERED; }
function isPlayableStatus(status) { return status === PROGRESSION_STATUS.AVAILABLE || status === PROGRESSION_STATUS.PASSED || status === PROGRESSION_STATUS.MASTERED; }

export function buildAcademyLessons(course = []) {
  return flattenLessons(course).map((lesson, index) => {
    const enhanced = enhanceLesson(lesson, index);
    const previous = index > 0 ? flattenLessons(course)[index - 1]?.id : null;
    const explicit = Array.isArray(lesson.prerequisiteIds) ? lesson.prerequisiteIds : [];
    const prerequisiteIds = uniq([...explicit, ...(previous ? [previous] : [])]);
    return {
      ...enhanced,
      academy: {
        version: ACADEMY_ENGINE_VERSION,
        nodeId: lesson.id,
        order: index + 1,
        prerequisiteIds,
        unlockLabel: prerequisiteIds.length ? `Cần hoàn thành: ${prerequisiteIds.join(", ")}` : "Bài mở đầu",
        primarySkill: enhanced.professional.skills[0] || "noteReading",
        skillWeights: buildLessonSkillWeights(enhanced),
        masteryGate: buildMasteryGate(enhanced)
      }
    };
  });
}

export function buildLessonSkillWeights(lesson = {}) {
  const stats = lessonSequenceStats(lesson);
  const skills = lesson.professional?.skills || enhanceLesson(lesson).professional.skills;
  const weights = {};
  skills.forEach((skill) => { weights[skill] = Number((COURSE_SKILLS[skill]?.weight || 1).toFixed(2)); });
  if (stats.hasBothHandsStep) weights.handCoordination = Math.max(weights.handCoordination || 0, 1.35);
  if (stats.maxChordSize >= 2) weights.chords = Math.max(weights.chords || 0, 1.25);
  if (stats.minDuration < stats.maxDuration) weights.rhythm = Math.max(weights.rhythm || 0, 1.2);
  return weights;
}

export function buildMasteryGate(lesson = {}) {
  const targets = getLessonMasteryTargets(lesson);
  const stats = lessonSequenceStats(lesson);
  return {
    version: ACADEMY_ENGINE_VERSION,
    passAccuracy: targets.passAccuracy,
    masterAccuracy: targets.masterAccuracy,
    minCorrectStreak: targets.minCorrectStreak,
    minCompletion: 80,
    recommendedTempo: targets.recommendedTempo,
    gateText: `Qua bài: ${targets.passAccuracy}% + hoàn thành 80%. Master: ${targets.masterAccuracy}% + streak ${targets.minCorrectStreak}.`,
    checkpointCount: Math.max(1, Math.ceil(stats.playableSteps / 8))
  };
}

export function lessonGateState(lesson = {}, progress = {}) {
  const status = statusOf(progress, lesson.id);
  const prereqIds = lesson.academy?.prerequisiteIds || [];
  const missing = prereqIds.filter((id) => !isPassedStatus(statusOf(progress, id)));
  const unlockedByPrereq = missing.length === 0;
  return {
    lessonId: lesson.id,
    status,
    playable: unlockedByPrereq && isPlayableStatus(status),
    unlockedByPrereq,
    missingPrerequisiteIds: missing,
    shouldUnlock: unlockedByPrereq && status === PROGRESSION_STATUS.LOCKED
  };
}

export function buildSkillTree(course = [], progress = {}) {
  const lessons = buildAcademyLessons(course);
  const nodesBySkill = Object.fromEntries(Object.keys(COURSE_SKILLS).map((id) => [id, {
    ...COURSE_SKILLS[id],
    version: ACADEMY_ENGINE_VERSION,
    total: 0,
    unlocked: 0,
    passed: 0,
    mastered: 0,
    avgAccuracy: 0,
    percent: 0,
    masteryPercent: 0,
    lessons: []
  }]));

  lessons.forEach((lesson) => {
    const p = progress[lesson.id] || {};
    const status = p.status || PROGRESSION_STATUS.LOCKED;
    Object.entries(lesson.academy.skillWeights || {}).forEach(([skill, weight]) => {
      const node = nodesBySkill[skill] || (nodesBySkill[skill] = { id: skill, label: skill, total: 0, unlocked: 0, passed: 0, mastered: 0, avgAccuracy: 0, percent: 0, masteryPercent: 0, lessons: [] });
      node.total += 1;
      if (isPlayableStatus(status)) node.unlocked += 1;
      if (isPassedStatus(status)) node.passed += 1;
      if (status === PROGRESSION_STATUS.MASTERED) node.mastered += 1;
      node.lessons.push({ id: lesson.id, title: lesson.title, status, weight, bestAccuracy: Number(p.bestAccuracy || 0), difficulty: lesson.professional?.difficulty || 1 });
    });
  });

  Object.values(nodesBySkill).forEach((node) => {
    const accs = node.lessons.map((x) => Number(x.bestAccuracy || 0)).filter((x) => x > 0);
    node.avgAccuracy = accs.length ? Math.round(accs.reduce((a, b) => a + b, 0) / accs.length) : 0;
    node.percent = node.total ? pct((node.passed / node.total) * 100) : 0;
    node.masteryPercent = node.total ? pct((node.mastered / node.total) * 100) : 0;
    node.health = scoreSkillHealth(node);
    node.risk = node.health < 45 ? "high" : node.health < 70 ? "medium" : "low";
  });

  return {
    version: ACADEMY_ENGINE_VERSION,
    nodes: Object.values(nodesBySkill).filter((x) => x.total > 0),
    weakestSkills: Object.values(nodesBySkill).filter((x) => x.total > 0).sort((a, b) => a.health - b.health).slice(0, 3),
    strongestSkills: Object.values(nodesBySkill).filter((x) => x.total > 0).sort((a, b) => b.health - a.health).slice(0, 3)
  };
}

function scoreSkillHealth(node = {}) {
  const pass = Number(node.percent || 0);
  const mastery = Number(node.masteryPercent || 0);
  const acc = Number(node.avgAccuracy || 0);
  return pct(pass * 0.45 + mastery * 0.35 + acc * 0.2);
}

export function analyzeWeaknesses(course = [], progress = {}, wrongBank = [], reports = []) {
  const tree = buildSkillTree(course, progress);
  const lessons = buildAcademyLessons(course);
  const lessonById = new Map(lessons.map((x) => [x.id, x]));
  const skillWeakness = Object.fromEntries(tree.nodes.map((node) => [node.id, {
    skill: node.id,
    label: node.label,
    severity: Math.max(0, 100 - node.health),
    reasons: [],
    wrongNotes: {},
    weakMeasures: {},
    lessonIds: []
  }]));

  tree.weakestSkills.forEach((node) => {
    const slot = skillWeakness[node.id];
    if (!slot) return;
    if (node.percent < 65) slot.reasons.push(`Tiến độ ${node.label} mới ${node.percent}%.`);
    if (node.masteryPercent < 40) slot.reasons.push(`Mastery ${node.label} còn thấp (${node.masteryPercent}%).`);
    if (node.avgAccuracy && node.avgAccuracy < 88) slot.reasons.push(`Accuracy trung bình ${node.avgAccuracy}% cần củng cố.`);
    slot.lessonIds.push(...node.lessons.filter((x) => !isPassedStatus(x.status) || Number(x.bestAccuracy || 0) < 90).slice(0, 8).map((x) => x.id));
  });

  (wrongBank || []).slice(0, 120).forEach((item) => {
    const lesson = lessonById.get(item.lessonId);
    const skills = lesson?.professional?.skills || [];
    const notes = [...(item.expected || []), ...(item.hit || [])].map(Number).filter(Number.isFinite);
    skills.forEach((skill) => {
      const slot = skillWeakness[skill];
      if (!slot) return;
      slot.severity = Math.min(100, slot.severity + 2);
      slot.reasons.push(`Có lỗi gần đây trong ${lesson?.title || item.lessonId}.`);
      notes.forEach((midi) => { slot.wrongNotes[midi] = (slot.wrongNotes[midi] || 0) + 1; });
      if (item.measureNumber) slot.weakMeasures[item.measureNumber] = (slot.weakMeasures[item.measureNumber] || 0) + 1;
    });
  });

  (reports || []).slice(0, 40).forEach((report) => {
    const lesson = lessonById.get(report.lessonId);
    if (!lesson) return;
    const accuracy = Number(report.accuracy ?? report.score ?? 0);
    if (accuracy >= 90) return;
    lesson.professional.skills.forEach((skill) => {
      const slot = skillWeakness[skill];
      if (!slot) return;
      slot.severity = Math.min(100, slot.severity + Math.max(2, Math.round((90 - accuracy) / 4)));
      slot.reasons.push(`${lesson.title}: accuracy ${accuracy}% dưới chuẩn.`);
      slot.lessonIds.push(lesson.id);
    });
  });

  const items = Object.values(skillWeakness)
    .filter((x) => x.severity > 20 || x.reasons.length)
    .map((x) => ({
      ...x,
      severity: pct(x.severity),
      reasons: uniq(x.reasons).slice(0, 4),
      lessonIds: uniq(x.lessonIds).slice(0, 10),
      topWrongNotes: Object.entries(x.wrongNotes).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([midi, count]) => ({ midi: Number(midi), label: midiToName(Number(midi)), count })),
      topWeakMeasures: Object.entries(x.weakMeasures).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([measure, count]) => ({ measure, count }))
    }))
    .sort((a, b) => b.severity - a.severity);

  return { version: ACADEMY_ENGINE_VERSION, items, primaryWeakness: items[0] || null };
}

export function recommendAcademyNextLesson(course = [], progress = {}, options = {}) {
  const lessons = buildAcademyLessons(course);
  const weakness = options.weakness || analyzeWeaknesses(course, progress, options.wrongBank || [], options.reports || []);
  const weakSkillIds = new Set((weakness.items || []).slice(0, 3).map((x) => x.skill));

  const candidates = lessons.map((lesson, index) => {
    const gate = lessonGateState(lesson, progress);
    const p = progress[lesson.id] || {};
    const status = gate.shouldUnlock ? PROGRESSION_STATUS.AVAILABLE : gate.status;
    const playable = gate.unlockedByPrereq && (isPlayableStatus(status) || index === 0);
    const skills = lesson.professional.skills || [];
    const weaknessMatch = skills.filter((skill) => weakSkillIds.has(skill)).length;
    const best = Number(p.bestAccuracy || 0);
    let score = 0;
    if (!playable) score -= 1000;
    if (status === PROGRESSION_STATUS.AVAILABLE) score += 80;
    if (status === PROGRESSION_STATUS.PASSED && best < 94) score += 54;
    if (status === PROGRESSION_STATUS.MASTERED) score -= 40;
    if (weaknessMatch) score += weaknessMatch * 32;
    score += Math.max(0, 94 - best) * 0.45;
    score -= Math.max(0, Number(lesson.professional.difficulty || 1) - 7) * 3;
    if (options.preferNew !== false && status === PROGRESSION_STATUS.AVAILABLE) score += 12;
    return {
      lesson,
      score: Math.round(score),
      playable,
      gate,
      reasons: buildRecommendationReasons(lesson, status, best, weaknessMatch, gate)
    };
  }).sort((a, b) => b.score - a.score);

  const best = candidates.find((x) => x.playable && x.score > -100) || candidates.find((x) => x.playable) || candidates[0] || null;
  return {
    version: ACADEMY_ENGINE_VERSION,
    recommendedLesson: best?.lesson || null,
    score: best?.score || 0,
    reasons: best?.reasons || [],
    candidates: candidates.slice(0, 8).map((x) => ({ lessonId: x.lesson.id, title: x.lesson.title, score: x.score, playable: x.playable, reasons: x.reasons }))
  };
}

function buildRecommendationReasons(lesson, status, bestAccuracy, weaknessMatch, gate) {
  const reasons = [];
  if (gate?.missingPrerequisiteIds?.length) reasons.push(`Chưa mở khóa: cần ${gate.missingPrerequisiteIds.join(", ")}.`);
  if (status === PROGRESSION_STATUS.AVAILABLE) reasons.push("Bài mới đang mở và phù hợp lộ trình.");
  if (status === PROGRESSION_STATUS.PASSED && Number(bestAccuracy || 0) < 94) reasons.push("Đã qua nhưng chưa đạt mastery, nên ôn lại.");
  if (weaknessMatch) reasons.push(`Khớp ${weaknessMatch} nhóm kỹ năng yếu hiện tại.`);
  if ((lesson.professional?.difficulty || 0) <= 4) reasons.push("Độ khó vừa phải để củng cố nền tảng.");
  return reasons.slice(0, 4);
}

export function buildLearningPath(course = [], progress = {}) {
  const lessons = buildAcademyLessons(course);
  const levels = [];
  let currentLevel = null;
  lessons.forEach((lesson) => {
    if (!currentLevel || currentLevel.level !== lesson.level) {
      currentLevel = { level: lesson.level || "Course", total: 0, passed: 0, mastered: 0, locked: 0, nodes: [] };
      levels.push(currentLevel);
    }
    const gate = lessonGateState(lesson, progress);
    const status = gate.shouldUnlock ? PROGRESSION_STATUS.AVAILABLE : gate.status;
    currentLevel.total += 1;
    if (isPassedStatus(status)) currentLevel.passed += 1;
    if (status === PROGRESSION_STATUS.MASTERED) currentLevel.mastered += 1;
    if (!gate.unlockedByPrereq || status === PROGRESSION_STATUS.LOCKED) currentLevel.locked += 1;
    currentLevel.nodes.push({
      id: lesson.id,
      title: lesson.title,
      status,
      primarySkill: lesson.academy.primarySkill,
      difficulty: lesson.professional.difficulty,
      gate: lesson.academy.masteryGate,
      missingPrerequisiteIds: gate.missingPrerequisiteIds
    });
  });
  levels.forEach((level) => {
    level.percent = level.total ? pct((level.passed / level.total) * 100) : 0;
    level.masteryPercent = level.total ? pct((level.mastered / level.total) * 100) : 0;
  });
  return { version: ACADEMY_ENGINE_VERSION, levels, totalLevels: levels.length, totalLessons: lessons.length };
}

export function buildAcademyDashboard(course = [], progress = {}, options = {}) {
  const lessons = buildAcademyLessons(course);
  const tree = buildSkillTree(course, progress);
  const weakness = analyzeWeaknesses(course, progress, options.wrongBank || [], options.reports || []);
  const recommendation = recommendAcademyNextLesson(course, progress, { ...options, weakness });
  const learningPath = buildLearningPath(course, progress);
  const total = lessons.length;
  const passed = lessons.filter((lesson) => isPassedStatus(statusOf(progress, lesson.id))).length;
  const mastered = lessons.filter((lesson) => statusOf(progress, lesson.id) === PROGRESSION_STATUS.MASTERED).length;
  const unlocked = lessons.filter((lesson) => lessonGateState(lesson, progress).unlockedByPrereq).length;
  const dailyPlan = buildAcademyDailyPlan(course, progress, { ...options, recommendation, weakness });
  return {
    version: ACADEMY_ENGINE_VERSION,
    totalLessons: total,
    unlocked,
    passed,
    mastered,
    progressPercent: total ? pct((passed / total) * 100) : 0,
    masteryPercent: total ? pct((mastered / total) * 100) : 0,
    skillTree: tree,
    weakness,
    recommendation,
    learningPath,
    dailyPlan,
    academyLevel: academyLevelName(passed, mastered, total)
  };
}

export function buildAcademyDailyPlan(course = [], progress = {}, options = {}) {
  const minutes = clamp(options.minutes || 25, 10, 120);
  const recommendation = options.recommendation || recommendAcademyNextLesson(course, progress, options);
  const weakness = options.weakness || analyzeWeaknesses(course, progress, options.wrongBank || [], options.reports || []);
  const base = buildDailyPracticePlan(course, progress, { minutes });
  const weak = weakness.primaryWeakness;
  const blocks = [
    { id: "warmup", type: "warmup", minutes: Math.max(3, Math.round(minutes * 0.12)), title: "Khởi động kỹ thuật + đọc nốt chậm" },
    { id: "weakness", type: "weakness", minutes: Math.max(5, Math.round(minutes * 0.24)), title: weak ? `Sửa điểm yếu: ${weak.label}` : "Củng cố kỹ năng nền" },
    { id: "core", type: "core", minutes: Math.max(8, Math.round(minutes * 0.42)), lessonId: recommendation.recommendedLesson?.id, title: recommendation.recommendedLesson?.title || base.recommendedLesson?.title || "Bài chính hôm nay" },
    { id: "mastery", type: "mastery", minutes: Math.max(4, minutes - Math.max(3, Math.round(minutes * 0.12)) - Math.max(5, Math.round(minutes * 0.24)) - Math.max(8, Math.round(minutes * 0.42))), title: "Mastery gate: chạy thử không dừng" }
  ];
  return { version: ACADEMY_ENGINE_VERSION, minutes, blocks, recommendedLesson: recommendation.recommendedLesson || base.recommendedLesson || null };
}

function academyLevelName(passed, mastered, total) {
  const p = total ? passed / total : 0;
  const m = total ? mastered / total : 0;
  if (m >= 0.85) return "Academy Master";
  if (p >= 0.7) return "Advanced Student";
  if (p >= 0.4) return "Developing Pianist";
  if (p >= 0.15) return "Foundation Builder";
  return "Beginner Path";
}

export function applyAcademyUnlocks(course = [], progress = {}) {
  const lessons = buildAcademyLessons(course);
  const next = { ...progress };
  lessons.forEach((lesson, index) => {
    const gate = lessonGateState(lesson, next);
    if (index === 0 && !next[lesson.id]) next[lesson.id] = { id: lesson.id, status: PROGRESSION_STATUS.AVAILABLE, bestAccuracy: 0, attempts: 0 };
    if (gate.shouldUnlock) {
      next[lesson.id] = { ...(next[lesson.id] || { id: lesson.id }), status: PROGRESSION_STATUS.AVAILABLE, unlockedAt: new Date().toISOString() };
    }
  });
  return next;
}


// v25: world-class academy layer: competency matrix, adaptive review, objective-based mastery gates.
export const WORLD_CLASS_ACADEMY_VERSION = 26;

export const ACADEMY_COMPETENCY_DOMAINS = Object.freeze({
  reading: { id: "reading", label: "Reading Fluency", skills: ["noteReading", "sightReading"], target: 90 },
  rhythm: { id: "rhythm", label: "Rhythm Control", skills: ["rhythm"], target: 90 },
  technique: { id: "technique", label: "Touch & Technique", skills: ["technique"], target: 88 },
  coordination: { id: "coordination", label: "Two-hand Coordination", skills: ["handCoordination", "chords"], target: 90 },
  musicianship: { id: "musicianship", label: "Musicianship", skills: ["earTraining", "performance"], target: 86 }
});

function progressAccuracy(p = {}) { return Number(p.bestAccuracy ?? p.accuracy ?? p.score ?? 0); }
function masteryStatus(progress = {}, id) { return progress[id]?.status || PROGRESSION_STATUS.LOCKED; }

export function buildCompetencyMatrix(course = [], progress = {}, options = {}) {
  const tree = buildSkillTree(course, progress);
  const skillById = new Map(tree.nodes.map((node) => [node.id, node]));
  const domains = Object.values(ACADEMY_COMPETENCY_DOMAINS).map((domain) => {
    const nodes = domain.skills.map((id) => skillById.get(id)).filter(Boolean);
    const total = nodes.reduce((acc, x) => acc + Number(x.total || 0), 0);
    const passed = nodes.reduce((acc, x) => acc + Number(x.passed || 0), 0);
    const mastered = nodes.reduce((acc, x) => acc + Number(x.mastered || 0), 0);
    const health = nodes.length ? pct(nodes.reduce((acc, x) => acc + Number(x.health || 0), 0) / nodes.length) : 0;
    const avgAccuracy = nodes.length ? Math.round(nodes.reduce((acc, x) => acc + Number(x.avgAccuracy || 0), 0) / nodes.length) : 0;
    const level = health >= 88 && avgAccuracy >= domain.target ? "Mastery" : health >= 70 ? "Proficient" : health >= 45 ? "Developing" : "Foundation";
    return { ...domain, total, passed, mastered, health, avgAccuracy, level, gap: Math.max(0, domain.target - avgAccuracy) };
  });
  return {
    version: WORLD_CLASS_ACADEMY_VERSION,
    domains,
    weakestDomain: domains.slice().sort((a, b) => (a.health + a.avgAccuracy) - (b.health + b.avgAccuracy))[0] || null,
    strongestDomain: domains.slice().sort((a, b) => (b.health + b.avgAccuracy) - (a.health + a.avgAccuracy))[0] || null
  };
}

export function buildAdvancedMasteryGate(lesson = {}, progress = {}) {
  const gate = lesson.academy?.masteryGate || buildMasteryGate(lesson);
  const p = progress[lesson.id] || {};
  const accuracy = progressAccuracy(p);
  const completion = Number(p.completion || p.bestCompletion || 0);
  const streak = Number(p.bestStreak || 0);
  const attempts = Number(p.attempts || 0);
  const certified = accuracy >= Math.max(96, gate.masterAccuracy || 94) && streak >= Math.max(5, gate.minCorrectStreak || 3) && attempts >= 2;
  const checks = [
    { id: "accuracy", label: `Accuracy ≥ ${gate.passAccuracy}%`, ok: accuracy >= gate.passAccuracy, value: `${accuracy}%` },
    { id: "completion", label: `Completion ≥ ${gate.minCompletion || 80}%`, ok: completion >= (gate.minCompletion || 80) || accuracy > 0 && completion === 0, value: completion ? `${completion}%` : "auto" },
    { id: "streak", label: `Streak ≥ ${gate.minCorrectStreak}`, ok: streak >= gate.minCorrectStreak, value: String(streak) },
    { id: "master", label: `Master accuracy ≥ ${gate.masterAccuracy}%`, ok: accuracy >= gate.masterAccuracy, value: `${accuracy}%` },
    { id: "certified", label: "Certified: 2 lượt chất lượng cao", ok: certified, value: `${attempts} lượt` }
  ];
  return {
    version: WORLD_CLASS_ACADEMY_VERSION,
    lessonId: lesson.id,
    checks,
    passed: checks[0].ok && checks[1].ok,
    mastered: checks[0].ok && checks[1].ok && checks[2].ok && checks[3].ok,
    certified,
    nextGate: !checks[0].ok ? "Tăng độ chính xác" : !checks[2].ok ? "Tăng streak" : !checks[3].ok ? "Chạy mastery run" : certified ? "Sẵn sàng bài mới" : "Lặp thêm 1 lượt xác nhận"
  };
}

export function buildWeaknessPrescription(course = [], progress = {}, options = {}) {
  const weakness = options.weakness || analyzeWeaknesses(course, progress, options.wrongBank || [], options.reports || []);
  const rec = options.recommendation || recommendAcademyNextLesson(course, progress, { ...options, weakness });
  const primary = weakness.primaryWeakness;
  const blocks = [];
  if (primary) {
    blocks.push({ id: "isolate", title: `Tách lỗi: ${primary.label}`, minutes: 5, instruction: primary.reasons?.[0] || "Luyện riêng kỹ năng yếu ở tốc độ chậm." });
    if (primary.topWrongNotes?.length) blocks.push({ id: "notes", title: "Nốt hay sai", minutes: 4, instruction: `Khoanh vùng: ${primary.topWrongNotes.map((n) => n.label).join(", ")}. Bấm chậm từng nốt rồi ghép cụm.` });
    if (primary.topWeakMeasures?.length) blocks.push({ id: "measures", title: "Ô nhịp yếu", minutes: 6, instruction: `Loop ô nhịp ${primary.topWeakMeasures.map((m) => m.measure).join(", ")} ở 70% tempo.` });
  } else {
    blocks.push({ id: "baseline", title: "Baseline run", minutes: 8, instruction: "Chạy bài đề xuất để tạo dữ liệu cá nhân hóa." });
  }
  if (rec.recommendedLesson) blocks.push({ id: "apply", title: "Áp dụng vào bài chính", minutes: 10, lessonId: rec.recommendedLesson.id, instruction: `Luyện: ${rec.recommendedLesson.title}` });
  blocks.push({ id: "verify", title: "Kiểm tra mastery", minutes: 5, instruction: "Chạy lại không dừng; chỉ tăng tempo khi đạt pass gate." });
  return { version: WORLD_CLASS_ACADEMY_VERSION, primaryWeakness: primary || null, blocks, recommendation: rec.recommendedLesson || null };
}

export function buildWeeklyAcademyRoadmap(course = [], progress = {}, options = {}) {
  const minutesPerDay = clamp(options.minutesPerDay || 25, 10, 90);
  const dashboard = buildAcademyDashboard(course, progress, options);
  const prescription = buildWeaknessPrescription(course, progress, { ...options, weakness: dashboard.weakness, recommendation: dashboard.recommendation });
  const days = ["Ngày 1", "Ngày 2", "Ngày 3", "Ngày 4", "Ngày 5", "Ngày 6", "Ngày 7"].map((day, i) => {
    const focus = i % 3 === 0 ? "weakness" : i % 3 === 1 ? "core" : "mastery";
    const block = focus === "weakness" ? prescription.blocks[0] : focus === "core" ? prescription.blocks.find((x) => x.id === "apply") : prescription.blocks[prescription.blocks.length - 1];
    return { day, focus, minutes: minutesPerDay, title: block?.title || dashboard.dailyPlan.blocks[0]?.title || "Practice", lessonId: block?.lessonId || dashboard.recommendation.recommendedLesson?.id || null };
  });
  return { version: WORLD_CLASS_ACADEMY_VERSION, days, minutesPerDay };
}

export function buildWorldClassAcademyDashboard(course = [], progress = {}, options = {}) {
  const academy = buildAcademyDashboard(course, progress, options);
  const competency = buildCompetencyMatrix(course, progress, options);
  const prescription = buildWeaknessPrescription(course, progress, { ...options, weakness: academy.weakness, recommendation: academy.recommendation });
  const roadmap = buildWeeklyAcademyRoadmap(course, progress, { ...options, weakness: academy.weakness, recommendation: academy.recommendation });
  const recommended = academy.recommendation?.recommendedLesson;
  const gate = recommended ? buildAdvancedMasteryGate(recommended, progress) : null;
  return {
    ...academy,
    version: WORLD_CLASS_ACADEMY_VERSION,
    academyLabel: "World-class Academy v26",
    competency,
    prescription,
    roadmap,
    activeMasteryGate: gate,
    executiveSummary: [
      `Tiến độ: ${academy.progressPercent}% course, ${academy.masteryPercent}% mastery.`,
      competency.weakestDomain ? `Miền yếu nhất: ${competency.weakestDomain.label} (${competency.weakestDomain.health}%).` : "Chưa có miền yếu rõ ràng.",
      recommended ? `Bài tiếp theo: ${recommended.title}.` : "Course đã hoàn tất."
    ]
  };
}

