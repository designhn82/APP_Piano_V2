// src/composer/ComposerPaletteStaffInteraction.js
// v150 — Palette Staff Interaction Pro
// MuseScore-like palette drop/click resolver. The UI should not send raw x/y directly to
// commands; it should send a stable staff interaction intent with: insert vs attach vs measure,
// tick, nearest event, and replacement behavior.

import {
  cursorFromStaffPointer,
  resolveNoteInputIntent
} from "./ComposerNoteInputWorkflow.js";
import { normalizeDurationId } from "./ComposerDurationRenderingEngine.js";

export const COMPOSER_PALETTE_STAFF_INTERACTION_VERSION = "v150-palette-staff-interaction-pro";

export const PALETTE_STAFF_ACTIONS = Object.freeze({
  INSERT_NOTE: "insert-note",
  INSERT_REST: "insert-rest",
  ATTACH_TO_EVENT: "attach-to-event",
  APPLY_TO_MEASURE: "apply-to-measure",
  APPLY_LINE: "apply-line",
  APPLY_TEXT_DIRECTION: "apply-text-direction"
});

export function classifyPaletteStaffAction(tool = {}) {
  const type = String(tool.type || "");
  const target = String(tool.target || "");
  if (type === "note" || type === "graceNote" || type === "cueNote" || type === "slashNote" || type === "ghostNote") return PALETTE_STAFF_ACTIONS.INSERT_NOTE;
  if (type === "rest" || type === "hiddenRest" || type === "multiMeasureRest") return type === "multiMeasureRest" ? PALETTE_STAFF_ACTIONS.APPLY_TO_MEASURE : PALETTE_STAFF_ACTIONS.INSERT_REST;
  if (["clef", "key", "time", "barline", "repeat", "ending", "layoutBreak", "tempo", "tempoText", "rehearsal"].includes(type)) return PALETTE_STAFF_ACTIONS.APPLY_TO_MEASURE;
  if (["line", "slur", "tie", "hairpin", "pedal", "ottava", "trillLine", "glissando"].includes(type) || target === "line") return PALETTE_STAFF_ACTIONS.APPLY_LINE;
  if (["dynamic", "expression", "lyric", "text", "fingering"].includes(type) && target !== "event") return PALETTE_STAFF_ACTIONS.APPLY_TEXT_DIRECTION;
  return PALETTE_STAFF_ACTIONS.ATTACH_TO_EVENT;
}

export function eventDistanceAtTick(ev = {}, tick = 0) {
  const start = Number(ev.tick || 0);
  const duration = Math.max(1, Number(ev.duration || 960));
  const center = start + duration / 2;
  return Math.abs(center - Number(tick || 0));
}

export function nearestEventIndexForTick(events = [], tick = 0, maxDistanceTicks = 520) {
  if (!events.length) return null;
  let best = null;
  let bestDistance = Infinity;
  events.forEach((ev, idx) => {
    const d = eventDistanceAtTick(ev, tick);
    if (d < bestDistance) {
      best = idx;
      bestDistance = d;
    }
  });
  return bestDistance <= maxDistanceTicks ? best : null;
}

export function insertIndexForTick(events = [], tick = 0) {
  const t = Number(tick || 0);
  const idx = events.findIndex((ev) => Number(ev.tick || 0) > t);
  return idx < 0 ? events.length : idx;
}

export function buildPaletteStaffInteraction(state = {}, tool = {}, {
  measureIndex = 0,
  staff = 1,
  rawEventIndex = null,
  beatRatio = 0,
  pitch = 60,
  measureX = 0,
  measureWidth = 1,
  localX = 0,
  localY = 0,
  source = "unknown",
  durationId = null
} = {}) {
  const action = classifyPaletteStaffAction(tool);
  const duration = normalizeDurationId(durationId || tool.value || tool.durationId || "quarter");
  const cursor = cursorFromStaffPointer(state, {
    measureIndex,
    staff,
    eventIndex: rawEventIndex,
    beatRatio,
    pitch,
    durationId: duration
  });
  const events = state?.measures?.[cursor.measureIndex]?.events?.[cursor.staff] || [];
  const attachMaxDistance = action === PALETTE_STAFF_ACTIONS.ATTACH_TO_EVENT ? 900 : 520;
  const nearestEventIndex = Number.isInteger(rawEventIndex)
    ? Math.max(0, Math.min(events.length - 1, rawEventIndex))
    : nearestEventIndexForTick(events, cursor.tick, attachMaxDistance);
  const insertIndex = insertIndexForTick(events, cursor.tick);

  let intent = null;
  let eventIndex = nearestEventIndex;
  let resolvedInsertIndex = insertIndex;
  let replace = false;

  if (action === PALETTE_STAFF_ACTIONS.INSERT_NOTE || action === PALETTE_STAFF_ACTIONS.INSERT_REST) {
    intent = resolveNoteInputIntent(state, {
      cursor: { ...cursor, eventIndex: null },
      pitch,
      durationId: duration,
      rest: action === PALETTE_STAFF_ACTIONS.INSERT_REST,
      source
    });
    eventIndex = null;
    resolvedInsertIndex = intent.insertIndex ?? insertIndex;
  } else if (action === PALETTE_STAFF_ACTIONS.ATTACH_TO_EVENT) {
    // Symbol tools should attach to the nearest real note/rest; if none exists, command engine will create anchor.
    eventIndex = nearestEventIndex;
    resolvedInsertIndex = nearestEventIndex == null ? insertIndex : nearestEventIndex;
  } else if (action === PALETTE_STAFF_ACTIONS.APPLY_TO_MEASURE || action === PALETTE_STAFF_ACTIONS.APPLY_TEXT_DIRECTION || action === PALETTE_STAFF_ACTIONS.APPLY_LINE) {
    eventIndex = nearestEventIndex;
    resolvedInsertIndex = insertIndex;
  }

  const finalMeasureIndex = intent?.measureIndex ?? cursor.measureIndex;
  const finalStaff = intent?.staff ?? cursor.staff;
  const finalTick = intent?.tick ?? cursor.tick;
  const finalPitch = intent?.pitch ?? pitch;

  return {
    version: COMPOSER_PALETTE_STAFF_INTERACTION_VERSION,
    action,
    toolId: tool.id || "",
    toolType: tool.type || "",
    measureIndex: finalMeasureIndex,
    staff: finalStaff,
    voice: cursor.voice || 1,
    eventIndex,
    insertIndex: resolvedInsertIndex,
    tick: finalTick,
    beatRatio,
    pitch: finalPitch,
    durationId: intent?.durationId || duration,
    inputCursor: cursor,
    inputIntent: intent,
    nearestEventIndex,
    replace,
    localX,
    localY,
    measureX,
    measureWidth,
    source,
    status: describePaletteStaffInteraction({ action, measureIndex: finalMeasureIndex, staff: finalStaff, tick: finalTick, eventIndex, insertIndex: resolvedInsertIndex, tool })
  };
}

export function describePaletteStaffInteraction(x = {}) {
  const actionLabel = {
    [PALETTE_STAFF_ACTIONS.INSERT_NOTE]: "Chèn nốt",
    [PALETTE_STAFF_ACTIONS.INSERT_REST]: "Chèn nghỉ",
    [PALETTE_STAFF_ACTIONS.ATTACH_TO_EVENT]: "Gắn ký hiệu vào nốt",
    [PALETTE_STAFF_ACTIONS.APPLY_TO_MEASURE]: "Áp dụng cho ô nhịp",
    [PALETTE_STAFF_ACTIONS.APPLY_LINE]: "Vẽ line/ký hiệu kéo dài",
    [PALETTE_STAFF_ACTIONS.APPLY_TEXT_DIRECTION]: "Thêm text/direction"
  }[x.action] || "Áp dụng palette";
  const name = x.tool?.label || x.tool?.value || x.tool?.type || x.toolId || "tool";
  return `${actionLabel}: ${name} · ô ${(x.measureIndex || 0) + 1}, tay ${Number(x.staff) === 2 ? "trái" : "phải"}, tick ${Math.round(x.tick || 0)}`;
}
