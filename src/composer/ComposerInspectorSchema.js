// src/composer/ComposerInspectorSchema.js
// v125 — Professional Inspector Schema

import { ARTICULATION_OPTIONS, DURATION_OPTIONS, DYNAMIC_OPTIONS } from "./ComposerEngine.js";

export const COMPOSER_INSPECTOR_SCHEMA_VERSION = 125;

export const INSPECTOR_FIELDS = [
  { key: "pitch", label: "Pitch", type: "midi-list", target: "event", appliesTo: ["note", "chord"] },
  { key: "durationId", label: "Duration", type: "select", options: DURATION_OPTIONS.map((d) => ({ value: d.id, label: d.label })), target: "event" },
  { key: "voice", label: "Voice", type: "number", min: 1, max: 4, target: "event" },
  { key: "staff", label: "Staff", type: "select", options: [{ value: 1, label: "Right hand" }, { value: 2, label: "Left hand" }], target: "event" },
  { key: "notation.accidental", label: "Accidental", type: "select", options: ["auto","sharp","flat","natural","double-sharp","double-flat"].map((x) => ({ value: x, label: x })), target: "notation" },
  { key: "notation.notehead", label: "Notehead", type: "select", options: ["normal","cross","diamond","triangle","slash"].map((x) => ({ value: x, label: x })), target: "notation" },
  { key: "notation.stemDirection", label: "Stem direction", type: "select", options: ["auto","up","down","none"].map((x) => ({ value: x, label: x })), target: "notation" },
  { key: "notation.articulation", label: "Articulation", type: "select", options: ARTICULATION_OPTIONS.map((a) => ({ value: a.id, label: a.label })), target: "notation" },
  { key: "notation.dynamic", label: "Dynamic", type: "select", options: DYNAMIC_OPTIONS.map((d) => ({ value: d, label: d || "none" })), target: "notation" },
  { key: "velocity", label: "Velocity", type: "number", min: 1, max: 127, target: "playback" },
  { key: "playbackDurationFactor", label: "Playback duration", type: "number", min: 0.1, max: 2.5, step: 0.05, target: "playback" },
  { key: "notation.fingering", label: "Fingering", type: "text", target: "notation" },
  { key: "notation.lyric", label: "Lyric", type: "text", target: "notation" },
  { key: "notation.visible", label: "Visible", type: "boolean", target: "print" },
  { key: "notation.offsetX", label: "X offset", type: "number", min: -50, max: 50, target: "engraving" },
  { key: "notation.offsetY", label: "Y offset", type: "number", min: -50, max: 50, target: "engraving" },
  { key: "notation.color", label: "Color", type: "color", target: "style" },
  { key: "notation.printObject", label: "Print/export", type: "boolean", target: "print" }
];

export function fieldsForSelectedEvent(event = null) {
  if (!event) return [];
  const kind = event.rest ? "rest" : (event.pitches?.length > 1 ? "chord" : "note");
  return INSPECTOR_FIELDS.filter((f) => !f.appliesTo || f.appliesTo.includes(kind));
}

export function inspectorSummary(event = null) {
  if (!event) return { label: "Chưa chọn", kind: "none", fields: 0 };
  const kind = event.rest ? "rest" : (event.pitches?.length > 1 ? "chord" : "note");
  return { label: kind, kind, fields: fieldsForSelectedEvent(event).length, voice: event.voice || 1, staff: event.staff || 1 };
}
