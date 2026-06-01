// src/composer/ComposerMuseScoreInteractionEngine.js
// v176.3 — MuseScore-like Palette Interaction / Note Entry Workflow Pro
// Single interaction resolver for click, drag/drop, preview and direct score entry.
// The goal is that preview target === apply target, notes/rests stay armed for
// step-entry, and one-shot symbols clear after applying.

import { normalizeDurationId, durationTicksFor } from "./ComposerDurationRenderingEngine.js";
import { buildPalettePointerTarget, decoratePaletteToolForPlacement, isPaletteNoteLike, isPaletteRestLike } from "./ComposerPalettePlacementEngine.js";
import { PALETTE_STAFF_ACTIONS, classifyPaletteStaffAction } from "./ComposerPaletteStaffInteraction.js";
import { measureTicksForState } from "./ComposerNoteInputWorkflow.js";
import { buildScoreInteractionOperation, shouldKeepScoreInteractionToolActive } from "./ComposerScoreInteractionProEngine.js";

export const COMPOSER_MUSESCORE_INTERACTION_VERSION = "v176.3-v177-musescore-like-score-interaction-pro";

function clamp(n, min, max, fallback = min) {
  const v = Number(n);
  return Math.max(min, Math.min(max, Number.isFinite(v) ? v : fallback));
}

function safeMeasureIndex(state = {}, value = 0) {
  const max = Math.max(0, (state?.measures?.length || 1) - 1);
  return Math.round(clamp(value, 0, max, 0));
}

export function isPersistentMuseScoreTool(tool = {}) {
  return shouldKeepScoreInteractionToolActive(tool);
}

export function isOneShotMuseScoreTool(tool = {}) {
  return !isPersistentMuseScoreTool(tool);
}

export function museScoreToolMode(tool = {}) {
  if (!tool) return "none";
  if (isPaletteNoteLike(tool)) return "note-entry";
  if (isPaletteRestLike(tool)) return "rest-entry";
  const action = classifyPaletteStaffAction(tool);
  if (action === PALETTE_STAFF_ACTIONS.APPLY_TO_MEASURE) return "measure-structure";
  if (action === PALETTE_STAFF_ACTIONS.ATTACH_TO_EVENT) return "attach-symbol";
  if (action === PALETTE_STAFF_ACTIONS.APPLY_LINE) return "range-line";
  if (action === PALETTE_STAFF_ACTIONS.APPLY_TEXT_DIRECTION) return "direction";
  return "one-shot";
}

export function normalizeMuseScorePointer(state = {}, pointer = {}, tool = {}) {
  const measureIndex = safeMeasureIndex(state, pointer.measureIndex ?? 0);
  const staff = Number(pointer.staff) === 2 ? 2 : 1;
  const measureTicks = measureTicksForState(state, measureIndex);
  const durationId = normalizeDurationId(pointer.durationId || tool.durationId || tool.value || "quarter");
  const beatRatio = clamp(pointer.beatRatio, 0, 1, 0);
  const tickStep = Math.max(1, durationTicksFor(durationId));
  // MuseScore-like step-entry: snap to selected duration slot, not arbitrary pixels.
  const rawTick = beatRatio * measureTicks;
  const snappedTick = clamp(Math.round(rawTick / tickStep) * tickStep, 0, Math.max(0, measureTicks - tickStep), 0);
  const snappedBeatRatio = measureTicks > 0 ? snappedTick / measureTicks : 0;
  const measureX = Number.isFinite(Number(pointer.measureX)) ? Number(pointer.measureX) : 0;
  const measureWidth = Math.max(1, Number(pointer.measureWidth || 1));
  const localX = measureX + snappedBeatRatio * measureWidth;
  const pitch = Math.round(clamp(pointer.pitch, staff === 2 ? 21 : 36, staff === 2 ? 72 : 108, staff === 2 ? 48 : 60));
  return {
    version: COMPOSER_MUSESCORE_INTERACTION_VERSION,
    measureIndex,
    staff,
    voice: Number(pointer.voice || 1),
    durationId,
    measureTicks,
    tick: snappedTick,
    beatRatio: snappedBeatRatio,
    pitch,
    pitchInfo: pointer.pitchInfo || { midi: pitch },
    measureX,
    measureWidth,
    localX,
    localY: Number.isFinite(Number(pointer.localY)) ? Number(pointer.localY) : 0,
    source: pointer.source || "musescore-interaction"
  };
}

export function resolveMuseScorePaletteInteraction(state = {}, tool = {}, pointer = {}) {
  const canonicalTool = decoratePaletteToolForPlacement(tool) || tool;
  const mode = museScoreToolMode(canonicalTool);
  const normalized = normalizeMuseScorePointer(state, pointer, canonicalTool);
  const target = buildPalettePointerTarget(state, canonicalTool, {
    ...pointer,
    ...normalized,
    beatRatio: normalized.beatRatio,
    pitch: normalized.pitch,
    pitchInfo: normalized.pitchInfo,
    durationId: normalized.durationId,
    source: normalized.source
  });
  const operation = buildScoreInteractionOperation(state, canonicalTool, { ...pointer, ...normalized });
  const dropPayload = {
    ...target.dropPayload,
    ...operation.dropPayload,
    ...normalized,
    tool: canonicalTool,
    eventIndex: target.eventIndex,
    insertIndex: target.insertIndex,
    inputCursor: {
      ...(target.dropPayload?.inputCursor || {}),
      measureIndex: normalized.measureIndex,
      staff: normalized.staff,
      voice: normalized.voice,
      tick: normalized.tick,
      durationId: normalized.durationId,
      pitch: normalized.pitch,
      insertMode: "musescore-step"
    },
    inputIntent: {
      ...(target.dropPayload?.inputIntent || {}),
      measureIndex: normalized.measureIndex,
      staff: normalized.staff,
      voice: normalized.voice,
      tick: normalized.tick,
      durationId: normalized.durationId,
      pitch: normalized.pitch,
      rest: isPaletteRestLike(canonicalTool),
      replace: true,
      source: normalized.source
    },
    scoreInteractionVersion: operation.version,
    scoreInteractionOperation: operation.action,
    scoreInteractionRole: operation.role,
    scoreInteractionStatus: operation.status,
    museScoreInteractionVersion: COMPOSER_MUSESCORE_INTERACTION_VERSION,
    toolMode: mode,
    keepActiveAfterApply: isPersistentMuseScoreTool(canonicalTool)
  };
  return {
    version: COMPOSER_MUSESCORE_INTERACTION_VERSION,
    valid: Boolean(canonicalTool?.type || canonicalTool?.id),
    mode,
    persistent: isPersistentMuseScoreTool(canonicalTool),
    oneShot: isOneShotMuseScoreTool(canonicalTool),
    tool: canonicalTool,
    pointer: normalized,
    target: { ...target, dropPayload },
    dropPayload,
    status: describeMuseScoreInteraction({ tool: canonicalTool, mode, pointer: normalized, target })
  };
}

export function resolveMuseScoreDirectEntry(state = {}, pointer = {}, options = {}) {
  const tool = { type: options.rest ? "rest" : "note", value: options.durationId || pointer.durationId || "quarter", durationId: options.durationId || pointer.durationId || "quarter", label: options.rest ? "Rest" : "Note" };
  return resolveMuseScorePaletteInteraction(state, tool, { ...pointer, source: pointer.source || "musescore-direct-entry" });
}

export function shouldKeepMuseScoreToolActive(tool = {}, payload = {}) {
  if (payload && typeof payload.keepActiveAfterApply === "boolean") return payload.keepActiveAfterApply;
  return isPersistentMuseScoreTool(tool);
}

export function describeMuseScoreInteraction({ tool = {}, mode = "", pointer = {} } = {}) {
  const label = tool.label || tool.symbol || tool.value || tool.type || "tool";
  const staffLabel = Number(pointer.staff) === 2 ? "tay trái" : "tay phải";
  return `MuseScore-like ${mode || museScoreToolMode(tool)}: ${label} → ô ${Number(pointer.measureIndex || 0) + 1}, ${staffLabel}, tick ${Math.round(pointer.tick || 0)}`;
}
