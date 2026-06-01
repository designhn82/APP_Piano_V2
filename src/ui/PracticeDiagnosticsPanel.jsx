// src/ui/PracticeDiagnosticsPanel.jsx
// Phase 14: Diagnostics Panel.
// Dùng để chạy regression tests và bật/tắt feature flags ngay trong app.

import React, { useMemo, useState } from "react";
import {
  DEFAULT_PRACTICE_FLAGS,
  loadPracticeFlags,
  savePracticeFlags,
  resetPracticeFlags,
  emergencySafeMode
} from "../practice/PracticeFeatureFlags.js";
import {
  runPracticeRegressionTests
} from "../practice/PracticeRegressionTests.js";

export default function PracticeDiagnosticsPanel({
  compact = false,
  onLog = () => {}
}) {
  const [flags, setFlags] = useState(() => loadPracticeFlags());
  const [testResult, setTestResult] = useState(null);

  const flagEntries = useMemo(() => Object.keys(DEFAULT_PRACTICE_FLAGS), []);

  function updateFlag(name, value) {
    const next = savePracticeFlags({ ...flags, [name]: value });
    setFlags(next);
    onLog?.(`FLAG ${name}: ${value ? "ON" : "OFF"}`);
  }

  function runTests() {
    const result = runPracticeRegressionTests();
    setTestResult(result);
    onLog?.(`REGRESSION TESTS: ${result.passed}/${result.total}`);
  }

  function resetFlags() {
    const next = resetPracticeFlags();
    setFlags(next);
    onLog?.("FLAGS RESET");
  }

  function safeMode() {
    const next = emergencySafeMode();
    setFlags(next);
    onLog?.("EMERGENCY SAFE MODE ON");
  }

  return (
    <div className="practice-diagnostics-panel" style={{ display: "grid", gap: 8 }}>
      <div className="mini-status">
        <b>Practice Diagnostics</b> — kiểm tra nhanh trước khi build tiếp.
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <button onClick={runTests}>Chạy regression tests</button>
        <button onClick={safeMode}>Safe Mode</button>
      </div>

      <button onClick={resetFlags}>Reset flags mặc định</button>

      {testResult && (
        <div className="mini-status">
          <b>{testResult.ok ? "✅ PASS" : "❌ FAIL"}</b> · {testResult.passed}/{testResult.total}
          <div style={{ display: "grid", gap: 4, marginTop: 6 }}>
            {testResult.results.map((r) => (
              <div key={r.name}>
                {r.ok ? "✅" : "❌"} {r.name}{r.error ? ` — ${r.error}` : ""}
              </div>
            ))}
          </div>
        </div>
      )}

      {!compact && (
        <div style={{ display: "grid", gap: 6 }}>
          <b style={{ fontSize: 12 }}>Feature Flags</b>
          {flagEntries.map((name) => (
            <label
              key={name}
              className="mini-status"
              style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}
            >
              <span>{name}</span>
              <input
                type="checkbox"
                checked={Boolean(flags[name])}
                onChange={(e) => updateFlag(name, e.target.checked)}
              />
            </label>
          ))}
        </div>
      )}

      <div className="mini-status">
        Khi lỗi nặng: bấm <b>Safe Mode</b> để tắt Practice Pro/Course Coach, giữ lại Practice Engine cũ.
      </div>
    </div>
  );
}
