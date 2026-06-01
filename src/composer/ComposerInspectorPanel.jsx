import React, { useMemo } from "react";
import { ARTICULATION_OPTIONS, DURATION_OPTIONS, DYNAMIC_OPTIONS, TIME_SIGNATURES, midiToLabel } from "./ComposerEngine.js";
import {
  HYBRID_SELECTION_INSPECTOR_VERSION,
  applyHybridSelectionDelete,
  applyHybridSelectionEdit,
  getHybridSelectedObject,
  summarizeHybridSelection
} from "./hybrid/index.js";

const STAFF_NAMES = { 1: "Tay phải / khóa Sol", 2: "Tay trái / khóa Fa" };
const CLEF_OPTIONS = ["G2", "F4", "C3", "C4"];
const BARLINE_OPTIONS = ["regular", "light-heavy", "heavy-light", "double", "dashed", "none"];

function safeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clampMidi(value, fallback = 60) {
  return Math.max(21, Math.min(108, safeNumber(value, fallback)));
}

function clampKey(value) {
  return Math.max(-7, Math.min(7, safeNumber(value, 0)));
}

export default function ComposerInspectorPanel({ state, selection, onCommit, onSelectionChange, onStatus }) {
  const selected = useMemo(() => getHybridSelectedObject(state, selection), [state, selection]);
  const selectedEvent = selected.event;
  const selectedMeasure = selected.measure;
  const normalizedSelection = selected.selection;
  const structure = selected.structure || {};
  const staff = Number(normalizedSelection?.staff || 1) === 2 ? 2 : 1;
  const selectionSummary = useMemo(() => summarizeHybridSelection(state, selection), [state, selection]);

  function commitResult(result, label) {
    if (!result?.ok) {
      onStatus?.(`Inspector v183: ${result?.error || "không áp dụng được"}`);
      return;
    }
    onCommit?.(result.state, label || `Inspector ${HYBRID_SELECTION_INSPECTOR_VERSION}`);
    const nextSelection = result.command?.eventIndex != null
      ? { type: "event", measureIndex: result.command.measureIndex, staff: result.command.staff, eventIndex: result.command.eventIndex, id: result.event?.id }
      : { type: "measure", measureIndex: normalizedSelection.measureIndex, staff: normalizedSelection.staff, eventIndex: null };
    onSelectionChange?.(nextSelection);
    onStatus?.(label || selectionSummary.summary);
  }

  function patchSelected(patch, label = "Inspector v183: đã cập nhật event") {
    if (!selectedEvent) return;
    const result = applyHybridSelectionEdit(state, normalizedSelection, patch, { source: "inspector-v183-event" });
    commitResult(result, label);
  }

  function patchNotation(patch, label = "Inspector v183: đã cập nhật ký hiệu") {
    if (!selectedEvent) return;
    patchSelected({ notation: patch }, label);
  }

  function patchPitch(index, value) {
    if (!selectedEvent || selectedEvent.rest) return;
    const pitches = [...(selectedEvent.pitches || [])];
    pitches[index] = clampMidi(value, pitches[index] || 60);
    patchSelected({ pitches: Array.from(new Set(pitches)).sort((a, b) => a - b) }, "Inspector v183: đã đổi pitch");
  }

  function patchMeasureStructure(patch, label = "Inspector v183: đã cập nhật cấu trúc ô nhịp") {
    const result = applyHybridSelectionEdit(state, { ...normalizedSelection, eventIndex: null }, { structure: patch }, { source: "inspector-v183-measure" });
    commitResult(result, label);
  }

  function deleteSelected() {
    const result = applyHybridSelectionDelete(state, normalizedSelection, { source: "inspector-v183-delete" });
    if (!result?.ok) {
      onStatus?.(`Inspector v183: ${result?.error || "không xóa được"}`);
      return;
    }
    const nextIndex = Math.max(0, Number(normalizedSelection.eventIndex || 0) - 1);
    onCommit?.(result.state, "Inspector v183: đã xóa note/rest đang chọn");
    onSelectionChange?.({ type: "measure", measureIndex: normalizedSelection.measureIndex, staff: normalizedSelection.staff, eventIndex: null, previousEventIndex: nextIndex });
    onStatus?.("Inspector v183: đã xóa note/rest đang chọn");
  }

  const selectedLabel = selectedEvent
    ? selectedEvent.rest
      ? `Dấu nghỉ · ${selectedEvent.durationId || "quarter"}`
      : (selectedEvent.pitches || []).map(midiToLabel).join(" + ")
    : `Ô nhịp ${normalizedSelection.measureIndex + 1}`;

  return (
    <section className="composer-inspector-panel phase72-inspector-panel" data-inspector-version={HYBRID_SELECTION_INSPECTOR_VERSION}>
      <div className="phase72-inspector-head">
        <div>
          <b>🔎 Inspector v183</b>
          <span>Chọn đúng note/rest/measure trên khuông, sửa trực tiếp vào Hybrid Score Model và MusicXML.</span>
        </div>
        <em>{selectedLabel}</em>
      </div>

      <div className="phase72-inspector-context">
        <span>Ô nhịp <b>{normalizedSelection.measureIndex + 1}</b></span>
        <span>Staff <b>{STAFF_NAMES[staff]}</b></span>
        <span>Event <b>{normalizedSelection.eventIndex != null ? normalizedSelection.eventIndex + 1 : "—"}</b></span>
        <span>Kind <b>{selected.kind}</b></span>
      </div>

      {!selectedEvent ? (
        <>
          <div className="mini-status">Đang chọn ô nhịp/cấu trúc. Click trực tiếp vào nốt/nghỉ trên score để sửa pitch, duration, dynamic, articulation, fingering, lyric.</div>
          <div className="phase72-inspector-grid">
            <label>Time signature
              <select value={structure.timeSignature || state?.timeSignature || "4/4"} onChange={(e) => patchMeasureStructure({ timeSignature: e.target.value }, "Inspector v183: đã đổi nhịp ô nhịp")}>{TIME_SIGNATURES.map((t) => <option key={t.id} value={t.id}>{t.id}</option>)}</select>
            </label>
            <label>Key fifths
              <input type="number" min="-7" max="7" value={structure.keyFifths ?? state?.keyFifths ?? 0} onChange={(e) => patchMeasureStructure({ keyFifths: clampKey(e.target.value) }, "Inspector v183: đã đổi hóa biểu")} />
            </label>
            <label>Clef staff 1
              <select value={structure.clef1 || "G2"} onChange={(e) => patchMeasureStructure({ clef1: e.target.value }, "Inspector v183: đã đổi khóa staff 1")}>{CLEF_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            </label>
            <label>Clef staff 2
              <select value={structure.clef2 || "F4"} onChange={(e) => patchMeasureStructure({ clef2: e.target.value }, "Inspector v183: đã đổi khóa staff 2")}>{CLEF_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            </label>
            <label>Barline
              <select value={structure.barStyle || "regular"} onChange={(e) => patchMeasureStructure({ barStyle: e.target.value }, "Inspector v183: đã đổi barline")}>{BARLINE_OPTIONS.map((b) => <option key={b} value={b}>{b}</option>)}</select>
            </label>
            <label>Repeat times
              <input type="number" min="2" max="12" value={structure.repeatTimes || 2} onChange={(e) => patchMeasureStructure({ repeatEnd: true, repeatTimes: Math.max(2, Math.min(12, safeNumber(e.target.value, 2))) }, "Inspector v183: đã đổi repeat times")} />
            </label>
          </div>
          <div className="phase72-toggle-row">
            {["repeatStart", "repeatEnd", "endingStart", "endingStop", "segno", "coda", "fine", "dacapo", "dalsegno", "systemBreak", "pageBreak"].map((key) => (
              <label key={key}><input type="checkbox" checked={Boolean(structure?.[key])} onChange={(e) => patchMeasureStructure({ [key]: e.target.checked }, `Inspector v183: đã đổi ${key}`)} /> {key}</label>
            ))}
          </div>
          <label className="phase72-wide-label">Rehearsal / Section
            <input value={structure.rehearsalMark || structure.sectionLabel || ""} onChange={(e) => patchMeasureStructure({ rehearsalMark: e.target.value }, "Inspector v183: đã đổi rehearsal mark")} />
          </label>
        </>
      ) : (
        <>
          <div className="phase72-inspector-grid">
            <label>Loại
              <select value={selectedEvent.rest ? "rest" : "note"} onChange={(e) => patchSelected({ rest: e.target.value === "rest" }, "Inspector v183: đã đổi note/rest") }>
                <option value="note">Note/Chord</option>
                <option value="rest">Rest</option>
              </select>
            </label>
            <label>Voice
              <input type="number" min="1" max="4" value={selectedEvent.voice || 1} onChange={(e) => patchSelected({ voice: Math.max(1, Math.min(4, safeNumber(e.target.value, 1))) }, "Inspector v183: đã đổi voice")} />
            </label>
            <label>Duration
              <select value={selectedEvent.durationId || "quarter"} onChange={(e) => patchSelected({ durationId: e.target.value }, "Inspector v183: đã đổi trường độ") }>
                {DURATION_OPTIONS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
              </select>
            </label>
            <label>Velocity
              <input type="number" min="1" max="127" value={selectedEvent.velocity || 88} onChange={(e) => patchSelected({ velocity: Math.max(1, Math.min(127, safeNumber(e.target.value, 88))) }, "Inspector v183: đã đổi velocity")} />
            </label>
          </div>

          {!selectedEvent.rest ? (
            <div className="phase72-pitch-list">
              {(selectedEvent.pitches || [60]).map((p, i) => (
                <label key={`${p}-${i}`}>Pitch {i + 1}
                  <input type="number" min="21" max="108" value={p} onChange={(e) => patchPitch(i, e.target.value)} />
                  <span>{midiToLabel(p)}</span>
                </label>
              ))}
              <button type="button" onClick={() => patchSelected({ pitches: [...(selectedEvent.pitches || [60]), 64] }, "Inspector v183: đã thêm pitch vào chord")}>+ Pitch chord</button>
              {(selectedEvent.pitches || []).length > 1 ? <button type="button" onClick={() => patchSelected({ pitches: (selectedEvent.pitches || []).slice(0, -1) }, "Inspector v183: đã bỏ pitch khỏi chord")}>- Pitch chord</button> : null}
            </div>
          ) : null}

          <div className="phase72-inspector-grid">
            <label>Accidental
              <select value={selectedEvent.notation?.accidental || ""} onChange={(e) => patchNotation({ accidental: e.target.value }, "Inspector v183: đã đổi accidental") }>
                {["", "sharp", "flat", "natural", "double-sharp", "double-flat"].map((x) => <option key={x || "none"} value={x}>{x || "Không"}</option>)}
              </select>
            </label>
            <label>Dynamic
              <select value={selectedEvent.notation?.dynamic || ""} onChange={(e) => patchNotation({ dynamic: e.target.value }, "Inspector v183: đã đổi dynamic") }>
                {DYNAMIC_OPTIONS.map((d) => <option key={d || "none"} value={d}>{d || "Không"}</option>)}
              </select>
            </label>
            <label>Articulation
              <select value={selectedEvent.notation?.articulation || ""} onChange={(e) => patchNotation({ articulation: e.target.value }, "Inspector v183: đã đổi articulation") }>
                {ARTICULATION_OPTIONS.map((a) => <option key={a.id || "none"} value={a.id}>{a.label}</option>)}
              </select>
            </label>
            <label>Notehead
              <select value={selectedEvent.notation?.notehead || "normal"} onChange={(e) => patchNotation({ notehead: e.target.value }, "Inspector v183: đã đổi notehead") }>
                {["normal", "cross", "diamond", "slash", "triangle"].map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
            <label>Fingering
              <input value={selectedEvent.notation?.fingering || ""} onChange={(e) => patchNotation({ fingering: e.target.value }, "Inspector v183: đã đổi fingering")} />
            </label>
            <label>Lyric
              <input value={selectedEvent.notation?.lyric || ""} onChange={(e) => patchNotation({ lyric: e.target.value }, "Inspector v183: đã đổi lyric")} />
            </label>
            <label>Chord symbol
              <input value={selectedEvent.notation?.chordSymbol || ""} onChange={(e) => patchNotation({ chordSymbol: e.target.value }, "Inspector v183: đã đổi chord symbol")} />
            </label>
            <label>Expression
              <input value={selectedEvent.notation?.expressionText || ""} onChange={(e) => patchNotation({ expressionText: e.target.value }, "Inspector v183: đã đổi expression text")} />
            </label>
          </div>

          <div className="phase72-toggle-row">
            {["tieStart", "tieStop", "slurStart", "slurStop", "pedalLineStart", "pedalLineStop", "grace", "cue", "ghost"].map((key) => (
              <label key={key}><input type="checkbox" checked={Boolean(selectedEvent.notation?.[key])} onChange={(e) => patchNotation({ [key]: e.target.checked }, `Inspector v183: đã đổi ${key}`)} /> {key}</label>
            ))}
          </div>

          <div className="phase72-inspector-actions">
            <button type="button" className="danger-icon" onClick={deleteSelected}>Xóa nốt/nghỉ đang chọn</button>
            <button type="button" onClick={() => patchNotation({ accidental: "", dynamic: "", articulation: "", fingering: "", lyric: "", chordSymbol: "", expressionText: "", notehead: "normal" }, "Inspector v183: đã làm sạch ký hiệu của nốt")}>Làm sạch ký hiệu</button>
          </div>
        </>
      )}

      <small>{selectionSummary.summary}</small>
      {selectedMeasure?.structure ? <small>Measure structure: {JSON.stringify(selectedMeasure.structure)}</small> : null}
    </section>
  );
}
