export const AI_PRACTICE_COACH_VERSION = 65;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const EMPTY_REPORT = Object.freeze({});
const EMPTY_TIMELINE = Object.freeze({});

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function safeObject(value, fallback = EMPTY_REPORT) {
  return isPlainObject(value) ? value : fallback;
}

function safeArray(value) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') return Object.values(value);
  return [];
}

function safeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function noteName(midi) {
  const n = Number(midi);
  if (!Number.isFinite(n)) return String(midi || '—');
  return `${NOTE_NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
}

function getAccuracy(report) {
  const r = safeObject(report);
  return safeNumber(r.score ?? r.accuracy ?? r.summary?.accuracy ?? r.summary?.score ?? 0, 0);
}

export function analyzePracticeWeakness(reportInput = EMPTY_REPORT, timelineInput = EMPTY_TIMELINE) {
  const report = safeObject(reportInput);
  const timeline = safeObject(timelineInput, EMPTY_TIMELINE);
  const accuracy = getAccuracy(report);
  const wrongNotes = safeArray(report.wrongNotes || report.problemNotes || report.mostMissedNotes);
  const weakMeasures = safeArray(report.weakMeasures || report.problemMeasures || report.measureStats);
  const onsetCount = safeArray(timeline.onsetEvents).length;
  const issues = [];

  if (accuracy && accuracy < 75) {
    issues.push({ id: 'accuracy', label: 'Độ chính xác thấp', severity: 3, advice: 'Giảm tempo và luyện từng ô nhịp bằng Wait Mode.' });
  }
  if (accuracy >= 75 && accuracy < 90) {
    issues.push({ id: 'consistency', label: 'Chưa ổn định', severity: 2, advice: 'Dùng loop 3 vòng đúng liên tiếp trước khi tăng tempo.' });
  }
  if (wrongNotes.length) {
    issues.push({ id: 'pitch', label: 'Hay sai cao độ', severity: 2, advice: `Tập riêng các nốt ${wrongNotes.slice(0, 5).map(noteName).join(', ')}.` });
  }
  if (weakMeasures.length) {
    issues.push({ id: 'measure', label: 'Có ô nhịp yếu', severity: 2, advice: 'Bật Loop Measure cho các ô yếu nhất.' });
  }
  if (!issues.length && onsetCount) {
    issues.push({ id: 'mastery', label: 'Sẵn sàng nâng cấp', severity: 1, advice: 'Tăng tempo hoặc chuyển sang bài thử thách.' });
  }
  if (!issues.length) {
    issues.push({ id: 'start', label: 'Chưa có dữ liệu luyện', severity: 1, advice: 'Luyện một bài với Wait Mode để Coach phân tích.' });
  }
  return { version: AI_PRACTICE_COACH_VERSION, accuracy, onsetCount, issues };
}

function measureNumber(item) {
  if (typeof item === 'number' || typeof item === 'string') return Math.max(1, safeNumber(item, 1));
  const obj = safeObject(item);
  return Math.max(1, safeNumber(obj.measure ?? obj.number ?? obj.measureNumber ?? obj.index, 1));
}

export function recommendLoopTargets(reportInput = EMPTY_REPORT, timelineInput = EMPTY_TIMELINE) {
  const report = safeObject(reportInput);
  const timeline = safeObject(timelineInput, EMPTY_TIMELINE);
  const weakMeasures = safeArray(report.weakMeasures || report.problemMeasures || report.measureStats);

  if (weakMeasures.length) {
    return weakMeasures.slice(0, 3).map((m, i) => {
      const n = measureNumber(m);
      return {
        label: `Loop mục tiêu ${i + 1}`,
        startMeasure: n,
        endMeasure: n,
        reason: 'Ô nhịp có lỗi trong report gần nhất'
      };
    });
  }

  const measures = safeArray(timeline.playbackMeasures || timeline.measures);
  if (measures.length) {
    return [{ label: 'Loop khởi động', startMeasure: 1, endMeasure: Math.min(4, measures.length), reason: 'Chưa có ô yếu, luyện đoạn đầu để đo dữ liệu.' }];
  }
  return [];
}

export function generateCorrectiveExercises(analysisInput = EMPTY_REPORT) {
  const analysis = safeObject(analysisInput);
  const issues = safeArray(analysis.issues);
  return issues.slice(0, 4).map((issueInput, idx) => {
    const issue = safeObject(issueInput);
    const id = issue.id || `issue-${idx + 1}`;
    return {
      id: `ai-ex-${id}-${idx + 1}`,
      title: id === 'pitch' ? 'Sửa sai cao độ' : id === 'measure' ? 'Luyện ô nhịp yếu' : id === 'accuracy' ? 'Chậm lại để chuẩn hóa' : 'Mastery run',
      steps: id === 'accuracy'
        ? ['Giảm tốc độ xuống 60–70%', 'Bật Wait Mode', 'Đánh đúng 2 vòng liên tiếp', 'Tăng 5% tempo']
        : id === 'measure'
          ? ['Chọn Loop Measure', 'Luyện tay phải', 'Luyện tay trái', 'Ghép hai tay']
          : id === 'pitch'
            ? ['Nghe mẫu', 'Đọc tên nốt', 'Bấm chậm từng nốt', 'Ghép vào câu nhạc']
            : ['Phát mẫu', 'Luyện không dừng', 'Ghi report mới'],
      expectedMinutes: 4 + idx * 2
    };
  });
}

export function buildAiPracticePlan(input = EMPTY_REPORT) {
  const args = safeObject(input);
  const report = safeObject(args.report);
  const timeline = safeObject(args.timeline, EMPTY_TIMELINE);
  const currentLesson = safeObject(args.currentLesson, null);
  const analysis = analyzePracticeWeakness(report, timeline);
  const loops = recommendLoopTargets(report, timeline);
  const exercises = generateCorrectiveExercises(analysis);
  const total = exercises.reduce((sum, x) => sum + safeNumber(x.expectedMinutes, 0), 0) + 5;
  return {
    version: AI_PRACTICE_COACH_VERSION,
    title: currentLesson?.title ? `AI Coach: ${currentLesson.title}` : 'AI Practice Coach',
    accuracy: analysis.accuracy,
    focus: analysis.issues[0]?.label || 'Khởi động',
    diagnosis: analysis.issues,
    loopTargets: loops,
    exercises,
    totalMinutes: Math.min(45, Math.max(12, total)),
    nextAction: analysis.issues[0]?.advice || 'Bật Wait Mode và luyện một bài để lấy dữ liệu.'
  };
}
