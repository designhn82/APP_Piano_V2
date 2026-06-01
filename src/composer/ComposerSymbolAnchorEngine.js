// src/composer/ComposerSymbolAnchorEngine.js
// v133 — Symbol Anchor & Drop Engine
// Centralizes palette/drop hit-testing into typed anchors before commands are applied.

import { getDuration, midiToLabel } from "./ComposerEngine.js";
import { PALETTE_APPLY_MODES, PALETTE_TARGETS } from "./ComposerPaletteCatalog.js";

export const COMPOSER_SYMBOL_ANCHOR_ENGINE_VERSION = 133;

export const ANCHOR_TYPES = Object.freeze({
  NOTE: "note-anchor",
  CHORD: "chord-anchor",
  REST: "rest-anchor",
  EVENT: "event-anchor",
  MEASURE: "measure-anchor",
  STAFF: "staff-anchor",
  SYSTEM: "system-anchor",
  PAGE: "page-anchor"
});

export function normalizeDropPoint(drop = {}) {
  return {
    measureIndex: Number.isFinite(drop.measureIndex) ? drop.measureIndex : 0,
    staff: Number.isFinite(drop.staff) ? drop.staff : 1,
    eventIndex: Number.isFinite(drop.eventIndex) ? drop.eventIndex : null,
    insertIndex: Number.isFinite(drop.insertIndex) ? drop.insertIndex : (Number.isFinite(drop.eventIndex) ? drop.eventIndex : null),
    pitch: Number.isFinite(drop.pitch) ? drop.pitch : (Number(drop.staff || 1) === 2 ? 48 : 60),
    pitchInfo: drop.pitchInfo || { midi: drop.pitch, label: Number.isFinite(drop.pitch) ? midiToLabel(drop.pitch) : "" },
    localX: Number.isFinite(drop.localX) ? drop.localX : null,
    localY: Number.isFinite(drop.localY) ? drop.localY : null,
    measureX: Number.isFinite(drop.measureX) ? drop.measureX : null,
    measureWidth: Number.isFinite(drop.measureWidth) ? drop.measureWidth : null,
    beatRatio: Number.isFinite(drop.beatRatio) ? Math.max(0, Math.min(1, drop.beatRatio)) : null,
    source: drop.source || "unknown"
  };
}

export function getEventAtAnchor(state = {}, anchor = {}) {
  const events = state?.measures?.[anchor.measureIndex]?.events?.[anchor.staff] || [];
  if (!Number.isInteger(anchor.eventIndex)) return null;
  return events[Math.max(0, Math.min(events.length - 1, anchor.eventIndex))] || null;
}

export function classifyPaletteTarget(tool = {}) {
  const mode = tool.applyMode;
  const target = tool.target;
  const type = tool.type;
  const lineTypes = [
    "tie", "slur", "hairpin-crescendo", "hairpin-diminuendo", "pedal", "pedal-line",
    "ottava-8va", "ottava-8vb", "trill-line", "glissando-line", "volta-1", "glissando"
  ];

  if (mode === PALETTE_APPLY_MODES.MEASURE || target === PALETTE_TARGETS.MEASURE) return ANCHOR_TYPES.MEASURE;
  if (mode === PALETTE_APPLY_MODES.SYSTEM || target === PALETTE_TARGETS.SYSTEM) return ANCHOR_TYPES.SYSTEM;
  if (mode === "line" || lineTypes.includes(type) || lineTypes.includes(String(tool.value || ""))) return target === PALETTE_TARGETS.EVENT ? ANCHOR_TYPES.EVENT : ANCHOR_TYPES.STAFF;
  if (target === PALETTE_TARGETS.STAFF || ["clef", "pedal", "layoutBreak", "multiMeasureRest"].includes(type)) return ANCHOR_TYPES.STAFF;
  if (target === PALETTE_TARGETS.NOTE || ["accidental", "notehead", "tie", "cueNote", "graceNote", "slashNote", "ghostNote"].includes(type)) return ANCHOR_TYPES.NOTE;
  if (["dynamic", "articulation", "ornament", "tremolo", "arpeggio", "fingering", "lyric", "expression", "tempoText", "slur", "rehearsal"].includes(type)) return ANCHOR_TYPES.EVENT;
  if (["rest", "hiddenRest", "dottedRest"].includes(type)) return ANCHOR_TYPES.STAFF;
  if (["note"].includes(type)) return ANCHOR_TYPES.STAFF;
  return ANCHOR_TYPES.EVENT;
}

export function resolveSymbolAnchor(state = {}, tool = {}, drop = {}) {
  const point = normalizeDropPoint(drop);
  const preferred = classifyPaletteTarget(tool);
  const events = state?.measures?.[point.measureIndex]?.events?.[point.staff] || [];
  const clampedIndex = Number.isInteger(point.eventIndex) && events.length
    ? Math.max(0, Math.min(events.length - 1, point.eventIndex))
    : null;
  const event = clampedIndex == null ? null : events[clampedIndex];

  let type = preferred;
  if (preferred === ANCHOR_TYPES.NOTE && event?.rest) type = ANCHOR_TYPES.REST;
  if (preferred === ANCHOR_TYPES.EVENT && event?.rest) type = ANCHOR_TYPES.REST;
  if ((preferred === ANCHOR_TYPES.NOTE || preferred === ANCHOR_TYPES.EVENT) && !event) {
    // If there is no event under cursor, attach-symbol tools should still know the beat/staff,
    // but they are not allowed to silently disappear.
    type = ANCHOR_TYPES.STAFF;
  }
  if (event && !event.rest && (event.pitches || []).length > 1 && preferred !== ANCHOR_TYPES.MEASURE) type = preferred === ANCHOR_TYPES.NOTE ? ANCHOR_TYPES.CHORD : type;

  const beat = point.beatRatio == null ? null : point.beatRatio;
  return {
    version: COMPOSER_SYMBOL_ANCHOR_ENGINE_VERSION,
    type,
    requestedType: preferred,
    toolId: tool.id,
    toolType: tool.type,
    applyMode: tool.applyMode || "",
    target: tool.target || "",
    measureIndex: point.measureIndex,
    staff: point.staff,
    eventIndex: clampedIndex,
    insertIndex: Number.isInteger(point.insertIndex) ? Math.max(0, Math.min(events.length, point.insertIndex)) : events.length,
    pitch: point.pitch,
    pitchInfo: point.pitchInfo || { midi: point.pitch, label: midiToLabel(point.pitch) },
    eventId: event?.id || null,
    isRest: Boolean(event?.rest),
    isChord: Boolean(event && !event.rest && (event.pitches || []).length > 1),
    beatRatio: beat,
    tick: Number.isFinite(point.tick) ? point.tick : (Number.isFinite(drop.tick) ? Number(drop.tick) : null),
    durationId: tool.value && tool.type === "note" ? getDuration(tool.value).id : null,
    source: point.source,
    staffAction: drop.staffAction || drop.action || null,
    interactionVersion: drop.interactionVersion || null,
    canApply: canApplyToolToAnchor(tool, { type, event })
  };
}

export function canApplyToolToAnchor(tool = {}, anchorLike = {}) {
  const type = anchorLike.type;
  const event = anchorLike.event;
  if (!tool?.type) return { ok: false, reason: "Thiếu tool.type" };
  if (["note", "rest"].includes(tool.type)) return { ok: true, reason: "Insert vào staff/measure" };
  if (["clef", "key", "time", "barline", "repeat", "ending", "layoutBreak", "tempo", "tempoText", "rehearsal"].includes(tool.type)) return { ok: true, reason: "Áp dụng cho measure/staff" };
  if (["articulation", "ornament", "fingering", "lyric", "accidental", "notehead", "slur", "tie"].includes(tool.type)) {
    if (type === ANCHOR_TYPES.NOTE || type === ANCHOR_TYPES.CHORD || type === ANCHOR_TYPES.EVENT) return { ok: true, reason: "Gắn trực tiếp vào note/chord event" };
    return { ok: false, reason: "Ký hiệu này cần thả lên nốt/chord cụ thể" };
  }
  if (["dynamic", "expression", "hairpin-crescendo", "hairpin-diminuendo", "pedal"].includes(tool.type)) {
    if (type === ANCHOR_TYPES.NOTE || type === ANCHOR_TYPES.CHORD || type === ANCHOR_TYPES.EVENT || type === ANCHOR_TYPES.REST) return { ok: true, reason: "Gắn vào event" };
    return { ok: true, reason: "Không có event gần nhất, sẽ tạo direction/staff anchor" };
  }
  return { ok: true, reason: "Tool generic" };
}

export function describeAnchor(anchor = {}) {
  if (!anchor) return "Không có anchor";
  const m = Number(anchor.measureIndex || 0) + 1;
  const staff = Number(anchor.staff || 1) === 1 ? "tay phải" : "tay trái";
  const ev = Number.isInteger(anchor.eventIndex) ? ` · event ${anchor.eventIndex + 1}` : "";
  return `${anchor.type || "anchor"} · ô ${m} · ${staff}${ev}`;
}

export function makeAnchorDebugPayload(anchor = {}) {
  return {
    type: anchor.type,
    requestedType: anchor.requestedType,
    toolType: anchor.toolType,
    measureIndex: anchor.measureIndex,
    staff: anchor.staff,
    eventIndex: anchor.eventIndex,
    insertIndex: anchor.insertIndex,
    pitch: anchor.pitch,
    canApply: anchor.canApply?.ok ?? false,
    reason: anchor.canApply?.reason || ""
  };
}
