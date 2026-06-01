import React, { useMemo } from 'react';
import { buildPlaybackSemanticPlan, COMPOSER_PLAYBACK_SEMANTICS_VERSION } from './ComposerPlaybackSemantics.js';
import { downloadJson } from './ComposerProSuiteTools.js';

export default function ComposerPlaybackSemanticsPanel({ state, onStatus }) {
  const plan = useMemo(() => buildPlaybackSemanticPlan(state), [state]);
  return (
    <div className="composer-pro-card playback-semantics-panel">
      <div className="composer-pro-head">
        <b>▶ Playback Semantics v{COMPOSER_PLAYBACK_SEMANTICS_VERSION}</b>
        <span>Repeat/ending expansion, dynamics → velocity, staccato/tenuto → duration, pedal → sustain, tempo text/rit./accel.</span>
      </div>
      <div className="composer-pro-status-grid">
        <span>Lượt ô phát</span><b>{plan.measuresInPlayback}</b>
        <span>Sự kiện</span><b>{plan.events.length}</b>
        <span>Tempo gốc</span><b>{plan.tempoStart}</b>
      </div>
      <div className="composer-pro-actions">
        <button onClick={() => { downloadJson(plan, 'playback-semantics-plan-v69.json'); onStatus?.('Đã tải playback semantics plan v69'); }}>Tải playback plan JSON</button>
      </div>
      <div className="roundtrip-checks">{plan.events.slice(0, 10).map((ev, i) => <span key={i}>{ev.label || 'note'} · v{ev.velocity} · {ev.durationMs}ms · m{ev.measureIndex + 1}</span>)}</div>
    </div>
  );
}
