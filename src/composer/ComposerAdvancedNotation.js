// src/composer/ComposerAdvancedNotation.js
// Score Studio Pro v51: advanced notation and score structure helpers.
// Pure data transforms only; they never touch playback/practice state directly.

import { cloneComposerState, createEmptyMeasure, getTimeSignature, midiToLabel, normalizeComposerState } from "./ComposerEngine.js";
import { replaceComposerEvent, sanitizeComposerSelection, selectedComposerEvent } from "./ComposerMeasureEditor.js";

export const COMPOSER_ADVANCED_NOTATION_VERSION = 67;

export const KEY_SIGNATURE_OPTIONS = [
  { fifths: -7, label: "Cb / Abm" }, { fifths: -6, label: "Gb / Ebm" }, { fifths: -5, label: "Db / Bbm" },
  { fifths: -4, label: "Ab / Fm" }, { fifths: -3, label: "Eb / Cm" }, { fifths: -2, label: "Bb / Gm" },
  { fifths: -1, label: "F / Dm" }, { fifths: 0, label: "C / Am" }, { fifths: 1, label: "G / Em" },
  { fifths: 2, label: "D / Bm" }, { fifths: 3, label: "A / F#m" }, { fifths: 4, label: "E / C#m" },
  { fifths: 5, label: "B / G#m" }, { fifths: 6, label: "F# / D#m" }, { fifths: 7, label: "C# / A#m" }
];

export const CLEF_OPTIONS = [
  { id: "G2", label: "Khóa Sol", sign: "G", line: 2 },
  { id: "F4", label: "Khóa Fa", sign: "F", line: 4 },
  { id: "C3", label: "Khóa Đô alto", sign: "C", line: 3 },
  { id: "C4", label: "Khóa Đô tenor", sign: "C", line: 4 }
];

export const BEAM_OPTIONS = [
  { id: "", label: "Không beam" },
  { id: "begin", label: "Beam start" },
  { id: "continue", label: "Beam continue" },
  { id: "end", label: "Beam end" }
];

export const REPEAT_OPTIONS = [
  { id: "none", label: "Không repeat" },
  { id: "start", label: "Repeat start" },
  { id: "end", label: "Repeat end" },
  { id: "both", label: "Start + End" }
];

export function clefById(id = "G2") {
  return CLEF_OPTIONS.find((c) => c.id === id) || CLEF_OPTIONS[0];
}

export function normalizeMeasureStructure(raw = {}) {
  const out = {};
  if (raw.keyFifths !== undefined && raw.keyFifths !== "") {
    const fifths = Math.max(-7, Math.min(7, Number(raw.keyFifths)));
    if (Number.isFinite(fifths)) out.keyFifths = fifths;
  }
  if (raw.timeSignature) out.timeSignature = getTimeSignature(raw.timeSignature).id;
  if (raw.clef1) out.clef1 = clefById(raw.clef1).id;
  if (raw.clef2) out.clef2 = clefById(raw.clef2).id;
  if (raw.repeatStart) out.repeatStart = true;
  if (raw.repeatEnd) out.repeatEnd = true;
  if (raw.repeatTimes) out.repeatTimes = Math.max(2, Math.min(12, Number(raw.repeatTimes) || 2));
  if (raw.endingStart) out.endingStart = true;
  if (raw.endingStop) out.endingStop = true;
  if (raw.endingDiscontinue) out.endingDiscontinue = true;
  if (raw.endingNumber) out.endingNumber = String(raw.endingNumber).slice(0, 16);
  if (raw.rehearsalMark) out.rehearsalMark = String(raw.rehearsalMark).slice(0, 16);
  if (raw.sectionLabel) out.sectionLabel = String(raw.sectionLabel).slice(0, 64);
  if (raw.coda) out.coda = true;
  if (raw.segno) out.segno = true;
  if (raw.fine) out.fine = true;
  if (raw.toCoda) out.toCoda = true;
  if (raw.dacapo) out.dacapo = true;
  if (raw.dalsegno) out.dalsegno = true;
  if (raw.barStyle) out.barStyle = String(raw.barStyle).slice(0, 32);
  return out;
}

export function applyMeasureStructurePatch(state, measureIndex = 0, patch = {}) {
  const next = cloneComposerState(state);
  const idx = Math.max(0, Math.min((next.measures?.length || 1) - 1, Number(measureIndex || 0)));
  if (!next.measures?.[idx]) next.measures[idx] = createEmptyMeasure(idx + 1, next.timeSignature);
  const current = next.measures[idx].structure || {};
  const merged = { ...current, ...patch };
  // Empty values remove optional structure markers.
  for (const key of Object.keys(merged)) {
    if (merged[key] === "" || merged[key] === false || merged[key] == null) delete merged[key];
  }
  next.measures[idx].structure = normalizeMeasureStructure(merged);
  return normalizeComposerState(next);
}

export function applyAdvancedNotationToSelection(state, selection = {}, patch = {}) {
  const sel = sanitizeComposerSelection(state, selection);
  const ev = selectedComposerEvent(state, sel);
  if (!ev) return normalizeComposerState(state);
  const notation = { ...(ev.notation || {}), ...patch };
  for (const key of Object.keys(notation)) {
    if (notation[key] === "" || notation[key] === false || notation[key] == null) delete notation[key];
  }
  return replaceComposerEvent(state, sel, { notation });
}

export function transposeComposerState(state, semitones = 0, scope = "all", selection = {}) {
  const delta = Number(semitones || 0);
  if (!delta) return normalizeComposerState(state);
  const next = cloneComposerState(state);
  const sel = sanitizeComposerSelection(next, selection);
  const shouldEdit = (measureIndex, staff, eventIndex) => {
    if (scope === "selected") return measureIndex === sel.measureIndex && staff === sel.staff && eventIndex === sel.eventIndex;
    if (scope === "measure") return measureIndex === sel.measureIndex;
    if (scope === "staff") return staff === sel.staff;
    return true;
  };
  next.measures.forEach((m, mi) => {
    [1, 2].forEach((staff) => {
      (m.events?.[staff] || []).forEach((ev, ei) => {
        if (ev.rest || !shouldEdit(mi, staff, ei)) return;
        ev.pitches = (ev.pitches || []).map((p) => Math.max(1, Math.min(127, Number(p) + delta)));
      });
    });
  });
  return normalizeComposerState(next);
}

export function activeMeasureStructure(state, measureIndex = 0) {
  let keyFifths = Number(state?.keyFifths || 0);
  let timeSignature = state?.timeSignature || "4/4";
  let clef1 = "G2";
  let clef2 = "F4";
  for (let i = 0; i <= Math.max(0, Number(measureIndex || 0)); i += 1) {
    const s = state?.measures?.[i]?.structure || {};
    if (s.keyFifths !== undefined) keyFifths = Number(s.keyFifths);
    if (s.timeSignature) timeSignature = s.timeSignature;
    if (s.clef1) clef1 = s.clef1;
    if (s.clef2) clef2 = s.clef2;
  }
  return { keyFifths, timeSignature, clef1, clef2 };
}

export function describeAdvancedSelection(state, selection = {}) {
  const sel = sanitizeComposerSelection(state, selection);
  const ev = selectedComposerEvent(state, sel);
  const structure = activeMeasureStructure(state, sel.measureIndex);
  if (!ev) return `Ô ${sel.measureIndex + 1} · ${structure.timeSignature} · key ${structure.keyFifths}`;
  return `${ev.rest ? "Nghỉ" : (ev.pitches || []).map(midiToLabel).join("+")} · ${ev.durationId || ev.duration}`;
}
