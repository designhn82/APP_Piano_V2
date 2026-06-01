import React, { useMemo } from 'react';
import { AI_PRACTICE_COACH_VERSION, buildAiPracticePlan } from '../practice/AiPracticeCoachEngine.js';

const FALLBACK_PLAN = Object.freeze({
  title: 'AI Practice Coach',
  focus: 'Khởi động',
  totalMinutes: 12,
  accuracy: 0,
  nextAction: 'Luyện một bài với Wait Mode để Coach phân tích.',
  exercises: [],
  loopTargets: []
});

function safePlan(report, timeline, currentLesson) {
  try {
    return buildAiPracticePlan({ report, timeline, currentLesson }) || FALLBACK_PLAN;
  } catch (error) {
    console.warn('[AI Practice Coach] recovered from invalid practice data:', error);
    return FALLBACK_PLAN;
  }
}

export default function AiPracticeCoachPanel({ report = null, timeline = null, currentLesson = null, onStartPractice, onEnableLoop, onLog }) {
  const lessonId = currentLesson && typeof currentLesson === 'object' ? currentLesson.id : null;
  const plan = useMemo(() => safePlan(report, timeline, currentLesson), [report, timeline, lessonId]);
  const exercises = Array.isArray(plan.exercises) ? plan.exercises : [];
  const loopTargets = Array.isArray(plan.loopTargets) ? plan.loopTargets : [];

  return (
    <div className="side-section ai-coach-section practice-ai-section">
      <div className="ai-coach-head">
        <b>AI Practice Coach v{AI_PRACTICE_COACH_VERSION}</b>
        <span>{plan.title || 'AI Practice Coach'}</span>
      </div>
      <div className="ai-coach-summary">
        <div><small>Trọng tâm</small><b>{plan.focus || 'Khởi động'}</b></div>
        <div><small>Thời lượng</small><b>{plan.totalMinutes || 12} phút</b></div>
        <div><small>Accuracy</small><b>{plan.accuracy || 0}%</b></div>
      </div>
      <div className="ai-coach-next">{plan.nextAction || FALLBACK_PLAN.nextAction}</div>
      <div className="ai-coach-list">
        {exercises.map((ex, index) => (
          <details key={ex.id || `ai-ex-${index}`} className="ai-coach-exercise">
            <summary>{ex.title || 'Bài luyện'} · {ex.expectedMinutes || 4} phút</summary>
            <ol>{(Array.isArray(ex.steps) ? ex.steps : []).map((s, i) => <li key={`${s}-${i}`}>{s}</li>)}</ol>
          </details>
        ))}
      </div>
      {loopTargets.length ? (
        <div className="ai-loop-targets">
          <b>Loop đề xuất</b>
          {loopTargets.map((loop, index) => (
            <button key={`${loop.startMeasure}-${loop.endMeasure}-${index}`} onClick={() => { onEnableLoop?.(loop); onLog?.(`AI COACH LOOP: ${loop.startMeasure}-${loop.endMeasure}`); }}>
              Ô {loop.startMeasure}–{loop.endMeasure}: {loop.reason}
            </button>
          ))}
        </div>
      ) : null}
      <div className="composer-pro-actions">
        <button className="premium-important-btn" onClick={() => onStartPractice?.()}>Bắt đầu luyện theo Coach</button>
      </div>
    </div>
  );
}
