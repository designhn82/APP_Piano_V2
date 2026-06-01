import React, { useMemo, useState } from 'react';
import {
  COMPOSER_SMART_STRUCTURE_VERSION,
  analyzeComposerIntegrity,
  autoRepairComposerState,
  downloadComposerIntegrityReport
} from './ComposerSmartStructure.js';

export default function ComposerSmartStructurePanel({ state, onCommit, onStatus }) {
  const [expanded, setExpanded] = useState(false);
  const report = useMemo(() => analyzeComposerIntegrity(state), [state]);
  const topProblems = report.problems.slice(0, 6);

  function repair() {
    const result = autoRepairComposerState(state, { splitOverflow: true, fillRests: true, removeZeroDuration: true });
    onCommit?.(result.state);
    onStatus?.(`Smart repair v${COMPOSER_SMART_STRUCTURE_VERSION}: ${result.actions.length} thao tác · ${result.report.summary.problemCount} cảnh báo còn lại`);
  }

  return (
    <div className="composer-smart-card">
      <div className="composer-smart-head">
        <div>
          <b>🧠 Smart Score Integrity v{COMPOSER_SMART_STRUCTURE_VERSION}</b>
          <span>{report.summary.measures} ô · {report.summary.notes} nốt · {report.summary.problemCount} cảnh báo · {report.ok ? 'không lỗi overflow' : 'cần sửa overflow'}</span>
        </div>
        <button onClick={() => setExpanded((v) => !v)}>{expanded ? 'Thu gọn' : 'Kiểm tra'}</button>
      </div>
      <div className="composer-smart-stats">
        <span>Overflow: <b>{report.summary.overflowMeasures}</b></span>
        <span>Thiếu nhịp/rest: <b>{report.summary.underfilledMeasures}</b></span>
        <span>Ô trống: <b>{report.summary.emptyMeasures}</b></span>
        <span>Duration lạ: <b>{report.summary.customDurationEvents}</b></span>
      </div>
      {expanded ? (
        <>
          <div className="composer-smart-actions">
            <button className="premium-important-btn" onClick={repair}>Tự sửa nhịp/rest</button>
            <button onClick={() => downloadComposerIntegrityReport(report, `${state?.title || 'score-studio'}-integrity-v52.json`)}>Tải report</button>
          </div>
          <div className="composer-smart-problems">
            {topProblems.length ? topProblems.map((p, i) => (
              <div key={`${p.type}-${i}`} className={`composer-smart-problem ${p.severity}`}>{p.message}</div>
            )) : <em>Bản soạn sạch: không phát hiện vấn đề nhịp/rest/overflow.</em>}
            {report.problems.length > topProblems.length ? <small>+ {report.problems.length - topProblems.length} cảnh báo khác trong report JSON.</small> : null}
          </div>
        </>
      ) : <div className="mini-status">Bấm “Kiểm tra” để xem lỗi nhịp/rest. Dùng “Tự sửa nhịp/rest” trước khi in, xuất XML hoặc luyện bài.</div>}
    </div>
  );
}
