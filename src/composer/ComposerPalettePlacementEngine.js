// src/composer/ComposerPalettePlacementEngine.js
// v155 — Palette Note Placement + Staff Drop Precision Pro
// Centralizes palette button semantics and pointer-to-staff placement so palette preview,
// click-to-paint, drag/drop, and final command application all resolve the same target.

import { normalizeDurationId } from "./ComposerDurationRenderingEngine.js";
import {
  PALETTE_STAFF_ACTIONS,
  buildPaletteStaffInteraction,
  classifyPaletteStaffAction
} from "./ComposerPaletteStaffInteraction.js";

export const COMPOSER_PALETTE_PLACEMENT_ENGINE_VERSION = "v155-palette-note-placement-staff-drop-precision-pro";

const STAFF_KIND = Object.freeze({ TREBLE: "treble", BASS: "bass" });

function clamp(n, min, max, fallback = min) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function safeMeasureIndex(state = {}, value = 0) {
  const max = Math.max(0, (state?.measures?.length || 1) - 1);
  return Math.round(clamp(value, 0, max, 0));
}

export function isPaletteNoteLike(tool = {}) {
  return ["note", "graceNote", "cueNote", "slashNote", "ghostNote"].includes(String(tool?.type || ""));
}

export function isPaletteRestLike(tool = {}) {
  return ["rest", "hiddenRest", "dottedRest"].includes(String(tool?.type || ""));
}

export function paletteToolVisualKind(tool = {}) {
  const action = classifyPaletteStaffAction(tool);
  if (isPaletteNoteLike(tool)) return "note";
  if (isPaletteRestLike(tool)) return "rest";
  if (action === PALETTE_STAFF_ACTIONS.APPLY_TO_MEASURE) return "measure";
  if (action === PALETTE_STAFF_ACTIONS.APPLY_LINE) return "line";
  if (action === PALETTE_STAFF_ACTIONS.APPLY_TEXT_DIRECTION) return "direction";
  return "attach";
}

export function decoratePaletteToolForPlacement(tool = {}) {
  if (!tool) return null;
  const action = classifyPaletteStaffAction(tool);
  const visualKind = paletteToolVisualKind(tool);
  const durationId = normalizeDurationId(tool.durationId || tool.value || "quarter");
  const keepsActiveAfterApply = [
    PALETTE_STAFF_ACTIONS.INSERT_NOTE,
    PALETTE_STAFF_ACTIONS.INSERT_REST,
    PALETTE_STAFF_ACTIONS.APPLY_LINE
  ].includes(action);
  return {
    ...tool,
    placementVersion: COMPOSER_PALETTE_PLACEMENT_ENGINE_VERSION,
    visualKind,
    action,
    durationId,
    keepsActiveAfterApply,
    className: `palette-kind-${visualKind} palette-action-${String(action).replace(/[^a-z0-9_-]/gi, "-")}`
  };
}

export function staffKind(staff = 1) {
  return Number(staff) === 2 ? STAFF_KIND.BASS : STAFF_KIND.TREBLE;
}

export function buildPalettePointerTarget(state = {}, tool = {}, pointer = {}) {
  const decorated = decoratePaletteToolForPlacement(tool) || tool;
  const measureIndex = safeMeasureIndex(state, pointer.measureIndex ?? 0);
  const staff = Number(pointer.staff) === 2 ? 2 : 1;
  const beatRatio = clamp(pointer.beatRatio, 0, 1, 0);
  const pitch = Math.round(clamp(pointer.pitch, staff === 2 ? 21 : 36, staff === 2 ? 72 : 108, staff === 2 ? 48 : 60));
  const measureX = Number.isFinite(Number(pointer.measureX)) ? Number(pointer.measureX) : 0;
  const measureWidth = Math.max(1, Number(pointer.measureWidth || 1));
  const localX = Number.isFinite(Number(pointer.localX)) ? Number(pointer.localX) : measureX + beatRatio * measureWidth;
  const localY = Number.isFinite(Number(pointer.localY)) ? Number(pointer.localY) : 0;
  const durationId = normalizeDurationId(pointer.durationId || decorated.durationId || decorated.value || "quarter");
  const interaction = buildPaletteStaffInteraction(state, decorated, {
    ...pointer,
    measureIndex,
    staff,
    beatRatio,
    pitch,
    measureX,
    measureWidth,
    localX,
    localY,
    durationId,
    source: pointer.source || "palette-placement-v155"
  });
  const dropPayload = {
    tool: decorated,
    measureIndex: interaction.measureIndex,
    staff: interaction.staff,
    eventIndex: interaction.eventIndex,
    insertIndex: interaction.insertIndex,
    tick: interaction.tick,
    pitch: interaction.pitch,
    pitchInfo: pointer.pitchInfo || { midi: interaction.pitch },
    localX,
    localY,
    measureX,
    measureWidth,
    beatRatio,
    inputCursor: interaction.inputCursor,
    inputIntent: interaction.inputIntent,
    staffAction: interaction.action,
    interactionVersion: interaction.version,
    placementVersion: COMPOSER_PALETTE_PLACEMENT_ENGINE_VERSION,
    source: pointer.source || "palette-placement-v155"
  };
  return {
    version: COMPOSER_PALETTE_PLACEMENT_ENGINE_VERSION,
    valid: Boolean(decorated?.id || decorated?.type),
    tool: decorated,
    action: interaction.action,
    visualKind: decorated.visualKind || paletteToolVisualKind(decorated),
    staffKind: staffKind(interaction.staff),
    measureIndex: interaction.measureIndex,
    staff: interaction.staff,
    eventIndex: interaction.eventIndex,
    insertIndex: interaction.insertIndex,
    tick: interaction.tick,
    pitch: interaction.pitch,
    beatRatio,
    localX,
    localY,
    measureX,
    measureWidth,
    interaction,
    dropPayload,
    selectionAfter: { measureIndex: interaction.measureIndex, staff: interaction.staff, eventIndex: interaction.eventIndex },
    status: `v155 ${interaction.status}`
  };
}

export function describePalettePlacementTarget(target = {}) {
  if (!target) return "Không có mục tiêu palette";
  const tool = target.tool || {};
  const label = tool.label || tool.symbol || tool.value || tool.type || "palette";
  const staffLabel = Number(target.staff) === 2 ? "tay trái" : "tay phải";
  const tick = Math.round(Number(target.tick || 0));
  return `${label} → ô ${Number(target.measureIndex || 0) + 1}, ${staffLabel}, tick ${tick}`;
}
