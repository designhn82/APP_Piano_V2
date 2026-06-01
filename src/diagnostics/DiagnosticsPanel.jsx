import React, { useMemo, useState } from 'react';
import { runAppHealthCheck } from './AppHealthCheck.js';
import { createDebugPackage, downloadDebugPackage } from './DebugPackageExporter.js';

function statusLabel(status) {
  if (status === 'pass') return 'OK';
  if (status === 'fail') return 'LỖI';
  return 'CẦN KIỂM TRA';
}

export default function DiagnosticsPanel({ context = {}, onLog = () => {} }) {
  const initial = useMemo(() => runAppHealthCheck(context), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [health, setHealth] = useState(initial);
  const rerun = () => {
    const next = runAppHealthCheck(context);
    setHealth(next);
    onLog?.(`QA CENTER v61: ${next.status.toUpperCase()} (${next.totals.pass} ok / ${next.totals.warn} warn / ${next.totals.fail} fail)`);
  };
  const exportPackage = () => {
    const pack = downloadDebugPackage({ ...context, health });
    onLog?.(`DEBUG PACKAGE EXPORTED: ${pack.generatedAt}`);
  };
  const copySummary = async () => {
    const pack = createDebugPackage({ ...context, health });
    const text = JSON.stringify({ status: pack.health.status, totals: pack.health.totals, fileName: pack.fileName, timelineSummary: pack.timelineSummary }, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      onLog?.('QA SUMMARY COPIED');
    } catch {
      onLog?.('Không copy được QA summary; hãy dùng Xuất debug package.');
    }
  };
  return (
    <div className="qa-center-v61">
      <div className="qa-head">
        <div>
          <b>Diagnostics / QA Center v61</b>
          <span>Health check, MusicXML, timeline, practice, thư viện và debug package.</span>
        </div>
        <strong className={`qa-status ${health.status}`}>{statusLabel(health.status)}</strong>
      </div>

      <div className="qa-actions">
        <button className="premium-important-btn" onClick={rerun}>Kiểm tra toàn hệ thống</button>
        <button onClick={exportPackage}>Xuất debug package</button>
        <button onClick={copySummary}>Copy tóm tắt</button>
      </div>

      <div className="qa-score-row">
        <span>OK <b>{health.totals.pass || 0}</b></span>
        <span>Cảnh báo <b>{health.totals.warn || 0}</b></span>
        <span>Lỗi <b>{health.totals.fail || 0}</b></span>
      </div>

      <div className="qa-check-list">
        {health.checks.map((check) => (
          <details key={check.id} className={`qa-check ${check.status}`}>
            <summary>
              <span>{check.label}</span>
              <b>{statusLabel(check.status)}</b>
            </summary>
            <p>{check.message}</p>
            {check.details?.issues?.length ? <div className="qa-issues"><b>Lỗi:</b> {check.details.issues.join(' · ')}</div> : null}
            {check.details?.warnings?.length ? <div className="qa-warnings"><b>Cảnh báo:</b> {check.details.warnings.join(' · ')}</div> : null}
            {check.details?.stats ? <pre>{JSON.stringify(check.details.stats, null, 2)}</pre> : null}
          </details>
        ))}
      </div>
    </div>
  );
}
