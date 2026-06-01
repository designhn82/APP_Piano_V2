import React, { useMemo, useState } from 'react';
import {
  COMPOSER_ROUNDTRIP_VERSION,
  buildRoundTripQualityScore,
  diffMusicXmlRoundTrip,
  downloadRoundTripReport,
  validateMusicXmlText
} from './ComposerRoundTrip.js';

function CheckRow({ check }) {
  const cls = check.ok ? 'ok' : check.severity === 'error' ? 'lost' : 'gain';
  const missing = check.missing?.length ? ` · thiếu: ${check.missing.slice(0, 4).join(', ')}` : '';
  const added = check.added?.length ? ` · thêm: ${check.added.slice(0, 4).join(', ')}` : '';
  return (
    <span className={cls}>
      <b>{check.label}</b>: {Array.isArray(check.original) ? check.original.length : check.original} → {Array.isArray(check.exported) ? check.exported.length : check.exported}
      {!check.ok ? ` · Δ ${check.delta || 0}` : ''}
      {missing}{added}
    </span>
  );
}

export default function ComposerRoundTripPanel({ state, xml, importReport, onStatus }) {
  const [report, setReport] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const validation = useMemo(() => validateMusicXmlText(xml), [xml]);
  const originalXml = state?.importMeta?.originalXml || importReport?.originalXml || '';
  const quality = report ? buildRoundTripQualityScore(report) : null;

  function runDiff() {
    if (!originalXml) {
      onStatus?.('Chưa có XML gốc. Hãy import XML trước rồi chạy round-trip diff.');
      return;
    }
    const next = diffMusicXmlRoundTrip(originalXml, xml);
    setReport(next);
    onStatus?.(`Round-trip v${COMPOSER_ROUNDTRIP_VERSION}: ${next.summary}`);
  }

  return (
    <div className="composer-pro-card roundtrip-panel roundtrip-panel-v121">
      <div className="composer-pro-head">
        <b>🔁 MusicXML Round-trip Pro v{COMPOSER_ROUNDTRIP_VERSION}</b>
        <span>Validate XML gốc/xuất, diff measure/note/voice/staff/repeat/dynamic/slur/tie/beam để phát hiện mất cấu trúc.</span>
      </div>

      <div className="composer-pro-status-grid roundtrip-status-grid-v121">
        <span>Export XML</span><b>{validation.ok ? 'Hợp lệ' : 'Lỗi'}</b>
        <span>Cảnh báo export</span><b>{validation.warnings.length}</b>
        <span>XML gốc</span><b>{originalXml ? 'Đã lưu' : 'Chưa có'}</b>
        <span>Quality</span><b>{quality == null ? '—' : `${quality}/100`}</b>
      </div>

      {validation.errors.length ? <div className="composer-status warn">{validation.errors.join(' · ')}</div> : null}

      <div className="composer-pro-actions">
        <button className="premium-important-btn" onClick={runDiff}>Validate + Diff round-trip</button>
        <button disabled={!report} onClick={() => downloadRoundTripReport(report)}>Tải diff report JSON</button>
        <button disabled={!report} onClick={() => setShowAll((v) => !v)}>{showAll ? 'Ẩn bớt' : 'Xem đầy đủ'}</button>
      </div>

      {report ? (
        <>
          <div className={report.ok ? 'composer-status ok' : 'composer-status warn'}>
            {report.summary}
          </div>

          <div className="roundtrip-summary-v121">
            <span>Gốc: {report.before.measures} ô · {report.before.notes} note · {report.before.uniqueVoiceCount} voice · {report.before.dynamicTotal} dynamic</span>
            <span>Xuất: {report.after.measures} ô · {report.after.notes} note · {report.after.uniqueVoiceCount} voice · {report.after.dynamicTotal} dynamic</span>
            <span>Critical: {report.critical.length} · Failed: {report.failed.length}</span>
          </div>

          <div className="roundtrip-checks">
            {(showAll ? report.checks : report.checks.slice(0, 16)).map((c) => <CheckRow key={c.label} check={c} />)}
          </div>
        </>
      ) : null}
    </div>
  );
}
