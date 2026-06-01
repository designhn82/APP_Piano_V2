// src/composer/ComposerAdvancedNotationPanel.jsx
// Score Studio Pro v51 advanced notation and structure UI.

import React, { useMemo, useState } from "react";
import { TIME_SIGNATURES } from "./ComposerEngine.js";
import {
  BEAM_OPTIONS,
  CLEF_OPTIONS,
  COMPOSER_ADVANCED_NOTATION_VERSION,
  KEY_SIGNATURE_OPTIONS,
  REPEAT_OPTIONS,
  activeMeasureStructure,
  applyAdvancedNotationToSelection,
  applyMeasureStructurePatch,
  describeAdvancedSelection,
  transposeComposerState
} from "./ComposerAdvancedNotation.js";
import { selectedComposerEvent } from "./ComposerMeasureEditor.js";

export default function ComposerAdvancedNotationPanel({ state, selection, onCommit, onStatus }) {
  const [transposeScope, setTransposeScope] = useState("all");
  const selectedEvent = useMemo(() => selectedComposerEvent(state, selection), [state, selection]);
  const structure = useMemo(() => activeMeasureStructure(state, selection?.measureIndex || 0), [state, selection]);
  const measureStructure = state?.measures?.[selection?.measureIndex || 0]?.structure || {};

  function commit(next, message) {
    onCommit?.(next);
    if (message) onStatus?.(message);
  }

  function patchEvent(patch, message = "Đã áp dụng ký hiệu nâng cao") {
    commit(applyAdvancedNotationToSelection(state, selection, patch), message);
  }

  function patchMeasure(patch, message = "Đã cập nhật cấu trúc ô nhịp") {
    commit(applyMeasureStructurePatch(state, selection?.measureIndex || 0, patch), message);
  }

  function setRepeat(value) {
    patchMeasure({ repeatStart: value === "start" || value === "both", repeatEnd: value === "end" || value === "both" }, "Đã cập nhật repeat barline");
  }

  const repeatValue = measureStructure.repeatStart && measureStructure.repeatEnd ? "both" : measureStructure.repeatStart ? "start" : measureStructure.repeatEnd ? "end" : "none";

  return (
    <div className="composer-v51-card">
      <div className="composer-v51-head">
        <div>
          <b>🎼 Advanced Notation & Structure v{COMPOSER_ADVANCED_NOTATION_VERSION}</b>
          <span>Repeat, ending 1/2, key/time/clef change, transpose, grace note, beam, pedal marking.</span>
        </div>
        <em>{describeAdvancedSelection(state, selection)}</em>
      </div>

      <div className="composer-v51-grid">
        <label>Key change
          <select value={measureStructure.keyFifths ?? structure.keyFifths} onChange={(e) => patchMeasure({ keyFifths: Number(e.target.value) }, "Đã đổi key signature từ ô đang chọn")}>{KEY_SIGNATURE_OPTIONS.map((k) => <option key={k.fifths} value={k.fifths}>{k.label}</option>)}</select>
        </label>
        <label>Time change
          <select value={measureStructure.timeSignature || structure.timeSignature} onChange={(e) => patchMeasure({ timeSignature: e.target.value }, "Đã đổi time signature từ ô đang chọn")}>{TIME_SIGNATURES.map((t) => <option key={t.id} value={t.id}>{t.id}</option>)}</select>
        </label>
        <label>Clef tay phải
          <select value={measureStructure.clef1 || structure.clef1} onChange={(e) => patchMeasure({ clef1: e.target.value }, "Đã đổi clef tay phải")}>{CLEF_OPTIONS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
        </label>
        <label>Clef tay trái
          <select value={measureStructure.clef2 || structure.clef2} onChange={(e) => patchMeasure({ clef2: e.target.value }, "Đã đổi clef tay trái")}>{CLEF_OPTIONS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
        </label>
      </div>

      <div className="composer-v51-grid">
        <label>Repeat barline
          <select value={repeatValue} onChange={(e) => setRepeat(e.target.value)}>{REPEAT_OPTIONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
        </label>
        <label>Ending số
          <input value={measureStructure.endingNumber || ""} placeholder="1, 2" onChange={(e) => patchMeasure({ endingNumber: e.target.value }, "Đã đặt số ending")} />
        </label>
        <label>Rehearsal mark
          <input value={measureStructure.rehearsalMark || ""} placeholder="A, B, C..." onChange={(e) => patchMeasure({ rehearsalMark: e.target.value }, "Đã đặt rehearsal mark")} />
        </label>
        <label>Section label
          <input value={measureStructure.sectionLabel || ""} placeholder="Verse, Chorus..." onChange={(e) => patchMeasure({ sectionLabel: e.target.value }, "Đã đặt section label")} />
        </label>
      </div>

      <div className="composer-v51-toggles">
        <label><input type="checkbox" checked={!!measureStructure.endingStart} onChange={(e) => patchMeasure({ endingStart: e.target.checked }, "Đã cập nhật ending start")} /> Ending start</label>
        <label><input type="checkbox" checked={!!measureStructure.endingStop} onChange={(e) => patchMeasure({ endingStop: e.target.checked }, "Đã cập nhật ending stop")} /> Ending stop</label>
        <label><input type="checkbox" checked={!!selectedEvent?.notation?.grace} disabled={!selectedEvent || selectedEvent.rest} onChange={(e) => patchEvent({ grace: e.target.checked }, "Đã cập nhật grace note")} /> Grace note</label>
        <label><input type="checkbox" checked={!!selectedEvent?.notation?.pedalStart} disabled={!selectedEvent} onChange={(e) => patchEvent({ pedalStart: e.target.checked, pedalStop: false }, "Đã đặt pedal start")} /> Pedal start</label>
        <label><input type="checkbox" checked={!!selectedEvent?.notation?.pedalStop} disabled={!selectedEvent} onChange={(e) => patchEvent({ pedalStop: e.target.checked, pedalStart: false }, "Đã đặt pedal stop")} /> Pedal stop</label>
      </div>

      <div className="composer-v51-grid compact">
        <label>Beam
          <select disabled={!selectedEvent || selectedEvent.rest} value={selectedEvent?.notation?.beam || ""} onChange={(e) => patchEvent({ beam: e.target.value }, "Đã cập nhật beam")}>{BEAM_OPTIONS.map((b) => <option key={b.id || "none"} value={b.id}>{b.label}</option>)}</select>
        </label>
        <label>Transpose scope
          <select value={transposeScope} onChange={(e) => setTransposeScope(e.target.value)}><option value="all">Toàn bài</option><option value="staff">Staff đang chọn</option><option value="measure">Ô đang chọn</option><option value="selected">Nốt đang chọn</option></select>
        </label>
        <button onClick={() => commit(transposeComposerState(state, -1, transposeScope, selection), "Đã transpose xuống nửa cung")}>Transpose -½</button>
        <button onClick={() => commit(transposeComposerState(state, 1, transposeScope, selection), "Đã transpose lên nửa cung")}>Transpose +½</button>
        <button onClick={() => commit(transposeComposerState(state, -12, transposeScope, selection), "Đã transpose xuống quãng 8")}>-8ve</button>
        <button onClick={() => commit(transposeComposerState(state, 12, transposeScope, selection), "Đã transpose lên quãng 8")}>+8ve</button>
      </div>

      <div className="composer-v51-note">Các thay đổi v51 được xuất ra MusicXML: repeat, ending, key/time/clef change, rehearsal/section text, beam, grace note và pedal marking.</div>
    </div>
  );
}
