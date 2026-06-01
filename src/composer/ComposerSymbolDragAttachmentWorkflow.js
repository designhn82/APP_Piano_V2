// src/composer/ComposerSymbolDragAttachmentWorkflow.js
// v176.5 — Symbol Drag Attachment Workflow
// Resolves palette symbol drops into stable note/chord/staff/measure/range anchors.

import { classifyPaletteStaffAction, PALETTE_STAFF_ACTIONS, nearestEventIndexForTick } from "./ComposerPaletteStaffInteraction.js";
import { describePalettePlacementTarget } from "./ComposerPalettePlacementEngine.js";

export const SYMBOL_DRAG_ATTACHMENT_WORKFLOW_VERSION = "v176.5-symbol-drag-attachment-workflow-pro";

const EVENT_SYMBOL_TYPES = new Set(["accidental", "articulation", "ornament", "notehead", "fingering", "tremolo", "arpeggio", "tie"]);
const DIRECTION_SYMBOL_TYPES = new Set(["dynamic", "expression", "lyric", "text", "tempo", "tempoText", "pedal"]);
const STRUCTURE_TYPES = new Set(["clef", "key", "time", "barline", "repeat", "ending", "layoutBreak", "rehearsal", "multiMeasureRest"]);

function safeStaff(staff = 1) { return Number(staff) === 2 ? 2 : 1; }
function safeMeasureIndex(state = {}, mi = 0) { return Math.max(0, Math.min(Math.max(0, (state.measures?.length || 1) - 1), Math.round(Number(mi) || 0))); }

export function classifySymbolDragTool(tool = {}) {
  const type = String(tool.type || "");
  if (STRUCTURE_TYPES.has(type)) return "measure-structure";
  if (EVENT_SYMBOL_TYPES.has(type) || tool.target === "event") return "event-attachment";
  if (DIRECTION_SYMBOL_TYPES.has(type) || tool.target === "staff" || tool.target === "direction") return "staff-direction";
  if (classifyPaletteStaffAction(tool) === PALETTE_STAFF_ACTIONS.APPLY_LINE || tool.target === "line") return "range-line";
  return "event-attachment";
}

export function resolveSymbolDragAttachment(state = {}, tool = {}, dropPayload = {}) {
  const measureIndex = safeMeasureIndex(state, dropPayload.measureIndex);
  const staff = safeStaff(dropPayload.staff);
  const events = state.measures?.[measureIndex]?.events?.[staff] || [];
  const tick = Number.isFinite(dropPayload.tick) ? Number(dropPayload.tick) : 0;
  const role = classifySymbolDragTool(tool);
  const nearestEvent = Number.isInteger(dropPayload.eventIndex)
    ? Math.max(0, Math.min(events.length - 1, dropPayload.eventIndex))
    : nearestEventIndexForTick(events, tick, role === "event-attachment" ? 960 : 520);
  const anchor = {
    version: SYMBOL_DRAG_ATTACHMENT_WORKFLOW_VERSION,
    role,
    measureIndex,
    staff,
    voice: dropPayload.voice || (staff === 2 ? 2 : 1),
    tick,
    eventIndex: role === "event-attachment" ? nearestEvent : dropPayload.eventIndex ?? nearestEvent,
    insertIndex: Number.isInteger(dropPayload.insertIndex) ? dropPayload.insertIndex : (nearestEvent ?? 0),
    pitch: Number.isFinite(dropPayload.pitch) ? dropPayload.pitch : (staff === 2 ? 48 : 60),
    beatRatio: Number.isFinite(dropPayload.beatRatio) ? dropPayload.beatRatio : 0,
    range: role === "range-line" ? {
      startMeasureIndex: measureIndex,
      endMeasureIndex: Math.min((state.measures?.length || 1) - 1, measureIndex + Math.max(0, Number(tool.defaultMeasureSpan || 1)))
    } : null,
    requiresExistingEvent: role === "event-attachment",
    canCreateAnchorNote: role === "event-attachment" && nearestEvent == null,
    shouldClearToolAfterApply: role !== "range-line"
  };
  return {
    ok: true,
    version: SYMBOL_DRAG_ATTACHMENT_WORKFLOW_VERSION,
    tool,
    anchor,
    summary: `${tool.label || tool.symbol || tool.value || tool.type || "symbol"} → ${role} · ${describePalettePlacementTarget({ ...dropPayload, tool, measureIndex, staff, tick })}`
  };
}

export function normalizeSymbolDropPayload(state = {}, tool = {}, dropPayload = {}) {
  const resolved = resolveSymbolDragAttachment(state, tool, dropPayload);
  return {
    ...dropPayload,
    symbolAttachmentVersion: SYMBOL_DRAG_ATTACHMENT_WORKFLOW_VERSION,
    symbolAnchor: resolved.anchor,
    eventIndex: resolved.anchor.eventIndex,
    insertIndex: resolved.anchor.insertIndex,
    measureIndex: resolved.anchor.measureIndex,
    staff: resolved.anchor.staff,
    tick: resolved.anchor.tick,
    keepActiveAfterApply: false
  };
}

export function auditSymbolDragAttachmentWorkflow(state = {}, tool = {}, dropPayload = {}) {
  const resolved = resolveSymbolDragAttachment(state, tool, dropPayload);
  const issues = [];
  if (resolved.anchor.role === "event-attachment" && resolved.anchor.eventIndex == null && !resolved.anchor.canCreateAnchorNote) issues.push("missing event anchor");
  if (!Number.isInteger(resolved.anchor.measureIndex)) issues.push("bad measure");
  if (![1, 2].includes(resolved.anchor.staff)) issues.push("bad staff");
  return { ok: issues.length === 0, version: SYMBOL_DRAG_ATTACHMENT_WORKFLOW_VERSION, issues, resolved };
}
