// src/composer/ComposerScoreInteractionProEngine.js
// v177 — MuseScore-like Score Interaction Pro
// A higher-level interaction contract above v176.3-v176.7. It unifies score pointer
// resolving, note/rest step-entry semantics, symbol anchoring, tool lifecycle, and QA
// so palette preview, drop and direct entry share the same target model.

import { normalizeDurationId, durationTicksFor } from "./ComposerDurationRenderingEngine.js";
import { measureTicksForState } from "./ComposerNoteInputWorkflow.js";
import { buildStaffPointerGeometry } from "./ComposerStaffInteractionGeometry.js";
import { decoratePaletteToolForPlacement, isPaletteNoteLike, isPaletteRestLike } from "./ComposerPalettePlacementEngine.js";
import { classifyPaletteStaffAction, PALETTE_STAFF_ACTIONS, nearestEventIndexForTick } from "./ComposerPaletteStaffInteraction.js";
import { normalizeRealWorldPaletteTool } from "./ComposerRealWorldPaletteBugFixPack.js";
import { resolveSymbolDragAttachment } from "./ComposerSymbolDragAttachmentWorkflow.js";

export const SCORE_INTERACTION_PRO_VERSION = "v177-musescore-like-score-interaction-pro";

const EVENT_ANCHORED_TYPES = new Set(["accidental", "articulation", "ornament", "notehead", "fingering", "tremolo", "arpeggio", "tie", "slur", "graceNote", "cueNote", "slashNote", "ghostNote"]);
const STRUCTURE_TYPES = new Set(["clef", "key", "time", "barline", "repeat", "ending", "layoutBreak", "rehearsal", "multiMeasureRest"]);
const DIRECTION_TYPES = new Set(["dynamic", "expression", "lyric", "text", "tempo", "tempoText", "pedal"]);
const LINE_TYPES = new Set(["line", "hairpin-crescendo", "hairpin-diminuendo", "pedal-line", "ottava-8va", "ottava-8vb", "trill-line", "glissando-line", "volta-1"]);

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(value, min, max, fallback = min) {
  const v = num(value, fallback);
  return Math.max(min, Math.min(max, v));
}

function safeMeasureIndex(state = {}, measureIndex = 0) {
  const max = Math.max(0, (state.measures?.length || 1) - 1);
  return Math.round(clamp(measureIndex, 0, max, 0));
}

function safeStaff(staff = 1) {
  return Number(staff) === 2 ? 2 : 1;
}

function staffEvents(state = {}, measureIndex = 0, staff = 1) {
  return state.measures?.[safeMeasureIndex(state, measureIndex)]?.events?.[safeStaff(staff)] || [];
}

export function normalizeScoreInteractionTool(tool = {}) {
  const normalized = normalizeRealWorldPaletteTool(tool || {}).tool || tool || {};
  return decoratePaletteToolForPlacement(normalized) || normalized;
}

export function classifyScoreInteractionTool(tool = {}) {
  const normalized = normalizeScoreInteractionTool(tool);
  const type = String(normalized.type || "");
  if (isPaletteNoteLike(normalized)) return "note-entry";
  if (isPaletteRestLike(normalized)) return "rest-entry";
  if (STRUCTURE_TYPES.has(type)) return "measure-structure";
  if (LINE_TYPES.has(type) || normalized.target === "line") return "range-line";
  if (DIRECTION_TYPES.has(type) || normalized.target === "staff" || normalized.target === "direction") return "staff-direction";
  if (EVENT_ANCHORED_TYPES.has(type) || normalized.target === "event") return "event-attachment";
  const action = classifyPaletteStaffAction(normalized);
  if (action === PALETTE_STAFF_ACTIONS.INSERT_NOTE) return "note-entry";
  if (action === PALETTE_STAFF_ACTIONS.INSERT_REST) return "rest-entry";
  if (action === PALETTE_STAFF_ACTIONS.APPLY_TO_MEASURE) return "measure-structure";
  if (action === PALETTE_STAFF_ACTIONS.APPLY_LINE) return "range-line";
  if (action === PALETTE_STAFF_ACTIONS.APPLY_TEXT_DIRECTION) return "staff-direction";
  return "event-attachment";
}

export function shouldKeepScoreInteractionToolActive(tool = {}) {
  const role = classifyScoreInteractionTool(tool);
  return role === "note-entry" || role === "rest-entry";
}

export function resolveScorePointerTarget(state = {}, pointer = {}, tool = {}, options = {}) {
  const normalizedTool = normalizeScoreInteractionTool(tool);
  let geom = null;
  if (Array.isArray(options.system) && pointer.point) {
    geom = buildStaffPointerGeometry(options.system, pointer.point, options.geometry || {});
  }
  const source = pointer.source || options.source || "score-interaction-v177";
  const measureIndex = safeMeasureIndex(state, pointer.measureIndex ?? geom?.measureIndex ?? 0);
  const staff = safeStaff(pointer.staff ?? geom?.staff ?? 1);
  const durationId = normalizeDurationId(pointer.durationId || normalizedTool.durationId || normalizedTool.value || options.durationId || "quarter");
  const measureTicks = measureTicksForState(state, measureIndex);
  const durationTicks = Math.max(1, durationTicksFor(durationId));
  const beatRatio = clamp(pointer.beatRatio ?? geom?.beatRatio ?? 0, 0, 0.999999, 0);
  const rawTick = Number.isFinite(pointer.tick) ? Number(pointer.tick) : beatRatio * measureTicks;
  const tick = clamp(Math.round(rawTick / durationTicks) * durationTicks, 0, Math.max(0, measureTicks - durationTicks), 0);
  const snappedBeatRatio = measureTicks > 0 ? tick / measureTicks : 0;
  const measureX = num(pointer.measureX ?? geom?.measureX, 0);
  const measureWidth = Math.max(1, num(pointer.measureWidth ?? geom?.measureWidth, 1));
  const pitch = Math.round(clamp(pointer.pitch, staff === 2 ? 21 : 36, staff === 2 ? 72 : 108, staff === 2 ? 48 : 60));
  const events = staffEvents(state, measureIndex, staff);
  const role = classifyScoreInteractionTool(normalizedTool);
  const nearestEventIndex = nearestEventIndexForTick(events, tick, role === "event-attachment" ? Math.max(durationTicks, 360) : Math.max(durationTicks / 2, 180));
  const eventIndex = Number.isInteger(pointer.eventIndex)
    ? Math.max(0, Math.min(events.length - 1, pointer.eventIndex))
    : Number.isInteger(pointer.rawEventIndex)
      ? Math.max(0, Math.min(events.length - 1, pointer.rawEventIndex))
      : nearestEventIndex;
  const insertIndex = Number.isInteger(pointer.insertIndex)
    ? Math.max(0, Math.min(events.length, pointer.insertIndex))
    : Number.isInteger(eventIndex)
      ? eventIndex
      : events.findIndex((ev) => num(ev.tick, 0) >= tick);
  const safeInsertIndex = insertIndex < 0 ? events.length : insertIndex;

  return {
    version: SCORE_INTERACTION_PRO_VERSION,
    source,
    role,
    tool: normalizedTool,
    measureIndex,
    staff,
    voice: Number(pointer.voice || options.voice || (staff === 2 ? 2 : 1)),
    durationId,
    measureTicks,
    durationTicks,
    tick,
    beatRatio: snappedBeatRatio,
    pitch,
    pitchInfo: pointer.pitchInfo || { midi: pitch },
    eventIndex,
    insertIndex: safeInsertIndex,
    measureX,
    measureWidth,
    localX: measureX + snappedBeatRatio * measureWidth,
    localY: num(pointer.localY ?? geom?.localY, 0),
    point: pointer.point || null,
    eventsAtStaff: events.length,
    keepActiveAfterApply: shouldKeepScoreInteractionToolActive(normalizedTool)
  };
}

export function buildScoreInteractionOperation(state = {}, tool = {}, pointer = {}, options = {}) {
  const target = resolveScorePointerTarget(state, pointer, tool, options);
  let action = "AttachSymbol";
  if (target.role === "note-entry") action = "InsertNoteAtCaret";
  else if (target.role === "rest-entry") action = "InsertRestAtCaret";
  else if (target.role === "measure-structure") action = "ApplyMeasureStructure";
  else if (target.role === "staff-direction") action = "ApplyStaffDirection";
  else if (target.role === "range-line") action = "ApplyRangeLine";

  const anchor = resolveSymbolDragAttachment(state, target.tool, target).anchor;
  const dropPayload = {
    ...target,
    tool: target.tool,
    staffAction: classifyPaletteStaffAction(target.tool),
    toolMode: target.role,
    interactionAction: action,
    scoreInteractionVersion: SCORE_INTERACTION_PRO_VERSION,
    keepActiveAfterApply: target.keepActiveAfterApply,
    inputCursor: {
      measureIndex: target.measureIndex,
      staff: target.staff,
      voice: target.voice,
      tick: target.tick,
      durationId: target.durationId,
      pitch: target.pitch,
      insertMode: "musescore-v177"
    },
    inputIntent: {
      measureIndex: target.measureIndex,
      staff: target.staff,
      voice: target.voice,
      tick: target.tick,
      durationId: target.durationId,
      pitch: target.pitch,
      rest: target.role === "rest-entry",
      replace: true,
      source: target.source
    },
    symbolAnchor: anchor
  };
  return {
    ok: true,
    version: SCORE_INTERACTION_PRO_VERSION,
    action,
    role: target.role,
    target,
    anchor,
    dropPayload,
    keepActiveAfterApply: target.keepActiveAfterApply,
    status: `v177 ${action}: ô ${target.measureIndex + 1}, ${target.staff === 2 ? "tay trái" : "tay phải"}, tick ${Math.round(target.tick)}`
  };
}

export function normalizeScoreInteractionDropPayload(state = {}, tool = {}, drop = {}, options = {}) {
  const operation = buildScoreInteractionOperation(state, tool || drop.tool || {}, drop, options);
  return {
    ...drop,
    ...operation.dropPayload,
    scoreInteractionOperation: operation.action,
    scoreInteractionRole: operation.role,
    scoreInteractionStatus: operation.status
  };
}

export function auditScoreInteractionPro(state = {}, tools = [], options = {}) {
  const items = Array.isArray(tools) ? tools : [];
  const roles = new Map();
  for (const tool of items) {
    const role = classifyScoreInteractionTool(tool);
    roles.set(role, (roles.get(role) || 0) + 1);
  }
  const sample = buildScoreInteractionOperation(state, { type: "note", value: "quarter", durationId: "quarter" }, { measureIndex: 0, staff: 1, beatRatio: 0.25, pitch: 64 });
  const issues = [];
  if (!sample.dropPayload || sample.dropPayload.tick !== 960) issues.push("quarter snap failed");
  if (!sample.keepActiveAfterApply) issues.push("note tool lifecycle failed");
  const oneShot = buildScoreInteractionOperation(state, { type: "dynamic", value: "mf", label: "mf" }, { measureIndex: 0, staff: 1, beatRatio: 0.5, pitch: 60 });
  if (oneShot.keepActiveAfterApply) issues.push("one-shot lifecycle failed");
  return {
    ok: issues.length === 0,
    version: SCORE_INTERACTION_PRO_VERSION,
    issues,
    roleCounts: Object.fromEntries(roles.entries()),
    sample: sample.dropPayload,
    options
  };
}
