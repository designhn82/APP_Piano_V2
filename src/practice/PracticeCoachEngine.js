// src/practice/PracticeCoachEngine.js
// Phase 11: AI-like Practice Coach, chạy local, không cần API.
// Phân tích report/heatmap/session để đưa ra lời khuyên luyện tập giống app học đàn chuyên nghiệp.

export const COACH_SEVERITY = Object.freeze({
  GOOD: "good",
  WARN: "warn",
  BAD: "bad"
});

function pct(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return 0;
  return Math.max(0, Math.min(100, Math.round(x)));
}

function safeRatio(a, b) {
  if (!b) return 0;
  return a / b;
}

export function normalizePracticeReport(input = {}) {
  const attempts = Number(input.attempts ?? input.total ?? 0);
  const correct = Number(input.correct ?? 0);
  const wrong = Number(input.wrong ?? 0);
  const accuracy = pct(input.accuracy ?? input.score ?? (attempts ? (correct / attempts) * 100 : 0));

  return {
    score: pct(input.score ?? accuracy),
    accuracy,
    correct,
    wrong,
    attempts,
    bestStreak: Number(input.bestStreak ?? input.streak ?? 0),
    handMode: input.handMode || "both",
    weakMeasures: Array.isArray(input.weakMeasures) ? input.weakMeasures : [],
    suggestion: input.suggestion || null,
    heatmapText: input.heatmapText || "",
    startedAt: input.startedAt || null,
    finishedAt: input.finishedAt || null,
    durationSeconds: Number(input.durationSeconds ?? 0)
  };
}

export function diagnosePractice(reportLike = {}) {
  const r = normalizePracticeReport(reportLike);
  const issues = [];

  if (r.attempts <= 0) {
    issues.push({
      id: "no_data",
      severity: COACH_SEVERITY.WARN,
      title: "Chưa đủ dữ liệu luyện tập",
      message: "Hãy luyện ít nhất một lượt đầy đủ để hệ thống phân tích chính xác hơn.",
      action: "Bấm Bắt đầu Practice Pro và chơi hết bài."
    });
    return { report: r, issues, level: "unknown" };
  }

  if (r.accuracy >= 92 && r.bestStreak >= Math.max(3, Math.floor(r.attempts * 0.35))) {
    issues.push({
      id: "ready_next",
      severity: COACH_SEVERITY.GOOD,
      title: "Đủ điều kiện qua bài",
      message: `Accuracy ${r.accuracy}% và streak tốt. Có thể tăng tốc độ hoặc mở bài tiếp theo.`,
      action: "Tăng tempo hoặc chuyển sang bài khó hơn."
    });
  }

  if (r.accuracy < 70) {
    issues.push({
      id: "low_accuracy",
      severity: COACH_SEVERITY.BAD,
      title: "Độ chính xác thấp",
      message: `Accuracy hiện tại ${r.accuracy}%. Nên giảm tốc và luyện từng tay.`,
      action: "Chọn Tay phải hoặc Tay trái, luyện ở 60–70% tempo."
    });
  } else if (r.accuracy < 88) {
    issues.push({
      id: "medium_accuracy",
      severity: COACH_SEVERITY.WARN,
      title: "Cần luyện lại trước khi qua bài",
      message: `Accuracy ${r.accuracy}%. Bài đã gần đạt nhưng chưa ổn định.`,
      action: "Loop các ô nhịp yếu, sau đó luyện lại hai tay."
    });
  }

  const wrongRate = safeRatio(r.wrong, r.attempts);
  if (wrongRate > 0.25) {
    issues.push({
      id: "too_many_wrong_notes",
      severity: COACH_SEVERITY.BAD,
      title: "Sai nốt nhiều",
      message: "Tần suất sai nốt cao, thường do đọc nốt chưa chắc hoặc tốc độ quá nhanh.",
      action: "Dùng chế độ Tay phải/Tay trái và đọc tên nốt trước khi bấm."
    });
  }

  const weak = r.weakMeasures || [];
  if (weak.length) {
    const first = weak[0];
    issues.push({
      id: "weak_measure",
      severity: first.score < 70 ? COACH_SEVERITY.BAD : COACH_SEVERITY.WARN,
      title: `Ô nhịp yếu: ${first.measure}`,
      message: `Ô nhịp ${first.measure} có score khoảng ${pct(first.score)}%.`,
      action: `Bật Loop ô nhịp ${first.measure} và luyện 5 lượt chậm.`
    });
  }

  if (r.bestStreak < 3 && r.attempts >= 8) {
    issues.push({
      id: "low_streak",
      severity: COACH_SEVERITY.WARN,
      title: "Chưa giữ được chuỗi đúng",
      message: "Bạn đang đúng rời rạc nhưng chưa duy trì ổn định.",
      action: "Giảm tempo và đặt mục tiêu 5 nốt/hợp âm liên tiếp không sai."
    });
  }

  const level =
    r.accuracy >= 92 ? "pass" :
    r.accuracy >= 80 ? "almost" :
    r.accuracy >= 60 ? "practice_more" :
    "slow_down";

  if (!issues.length) {
    issues.push({
      id: "steady",
      severity: COACH_SEVERITY.GOOD,
      title: "Tiến độ ổn",
      message: "Không phát hiện lỗi lớn. Tiếp tục luyện để tăng độ ổn định.",
      action: "Luyện thêm một lượt rồi tăng tempo nhẹ."
    });
  }

  return { report: r, issues, level };
}

export function buildPracticePlan(reportLike = {}) {
  const { report, issues, level } = diagnosePractice(reportLike);
  const plan = [];

  if (level === "pass") {
    plan.push({
      id: "next_lesson",
      title: "Qua bài tiếp theo",
      minutes: 1,
      mode: "next",
      description: "Bạn đã đủ chính xác để chuyển bài hoặc tăng tempo."
    });
    plan.push({
      id: "tempo_up",
      title: "Tăng tốc độ",
      minutes: 3,
      mode: "tempo",
      description: "Tăng thêm 5 BPM hoặc 5% tempo và chơi lại một lượt."
    });
  } else if (level === "almost") {
    plan.push({
      id: "loop_weak",
      title: "Loop đoạn yếu",
      minutes: 5,
      mode: "loop",
      description: "Lặp ô nhịp có score thấp nhất cho đến khi đạt 90%."
    });
    plan.push({
      id: "both_hands_slow",
      title: "Ghép hai tay chậm",
      minutes: 5,
      mode: "both",
      description: "Chơi hai tay ở 70–80% tempo trước khi về tốc độ thật."
    });
  } else if (level === "practice_more") {
    plan.push({
      id: "right_hand",
      title: "Luyện tay phải",
      minutes: 5,
      mode: "right",
      description: "Tách tay phải để sửa nốt/giai điệu."
    });
    plan.push({
      id: "left_hand",
      title: "Luyện tay trái",
      minutes: 5,
      mode: "left",
      description: "Tách tay trái để giữ nền và nhịp chắc hơn."
    });
    plan.push({
      id: "loop_weak",
      title: "Loop ô nhịp yếu",
      minutes: 5,
      mode: "loop",
      description: "Lặp đoạn sai nhiều nhất trước khi ghép lại."
    });
  } else {
    plan.push({
      id: "slow_reading",
      title: "Đọc nốt chậm",
      minutes: 5,
      mode: "reading",
      description: "Không cần tốc độ, đọc tên nốt rồi mới bấm."
    });
    plan.push({
      id: "single_hand",
      title: "Từng tay riêng",
      minutes: 10,
      mode: "hands_separate",
      description: "Chỉ luyện một tay, không ghép hai tay ngay."
    });
  }

  return {
    report,
    issues,
    level,
    plan,
    totalMinutes: plan.reduce((sum, x) => sum + (x.minutes || 0), 0)
  };
}

export function coachSummary(reportLike = {}) {
  const plan = buildPracticePlan(reportLike);
  const main = plan.issues[0];
  return {
    title: main?.title || "Practice Coach",
    message: main?.message || "Sẵn sàng phân tích.",
    action: main?.action || "Hãy luyện một lượt để nhận phân tích.",
    level: plan.level,
    totalMinutes: plan.totalMinutes
  };
}
