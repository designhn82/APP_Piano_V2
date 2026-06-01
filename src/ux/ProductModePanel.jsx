import React, { useMemo, useState } from 'react';
import { PRODUCT_MODES, applyProductModePreference, buildModeSummary } from './ProductModeEngine.js';

export default function ProductModePanel({ activeMode = 'learn', context = {}, onApplyMode = () => {}, onLog = () => {} }) {
  const [modeId, setModeId] = useState(() => activeMode || localStorage.getItem('piano:productMode') || 'learn');
  const summary = useMemo(() => buildModeSummary(modeId, context), [modeId, context?.xml, context?.activeLessonId, context?.practiceStepMode]);

  function apply(id = modeId) {
    const mode = applyProductModePreference(id);
    setModeId(mode.id);
    onApplyMode(mode);
    onLog(`PRODUCT MODE v62: ${mode.label}`);
  }

  return (
    <div className="side-section product-mode-section">
      <div className="product-mode-head">
        <b>UX Preset Layouts v62</b>
        <span>Chọn chế độ làm việc để sidebar gọn và đúng ngữ cảnh.</span>
      </div>
      <div className="product-mode-grid">
        {Object.values(PRODUCT_MODES).map((mode) => (
          <button
            key={mode.id}
            type="button"
            className={modeId === mode.id ? 'product-mode-card active' : 'product-mode-card'}
            onClick={() => apply(mode.id)}
          >
            <b>{mode.label}</b>
            <span>{mode.summary}</span>
          </button>
        ))}
      </div>
      <div className="product-mode-summary">
        <b>{summary.label}</b>
        <span>{summary.nextAction}</span>
        <small>Tab đích: {summary.tab} · Waterfall: {PRODUCT_MODES[modeId]?.waterfall}</small>
      </div>
    </div>
  );
}
