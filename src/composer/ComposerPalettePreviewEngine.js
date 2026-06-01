// src/composer/ComposerPalettePreviewEngine.js
// v151 — Palette Preview + Drop Target UX
// Computes a visible ghost preview/snap target for palette tools before drop.
// It uses the same v150 PaletteStaffInteraction resolver, so preview and final apply agree.

import {
  COMPOSER_PALETTE_STAFF_INTERACTION_VERSION,
  PALETTE_STAFF_ACTIONS,
  buildPaletteStaffInteraction
} from "./ComposerPaletteStaffInteraction.js";

export const COMPOSER_PALETTE_PREVIEW_ENGINE_VERSION = "v151-palette-preview-drop-target-ux";

export function previewKindForAction(action = "") {
  if (action === PALETTE_STAFF_ACTIONS.INSERT_NOTE) return "ghost-note";
  if (action === PALETTE_STAFF_ACTIONS.INSERT_REST) return "ghost-rest";
  if (action === PALETTE_STAFF_ACTIONS.ATTACH_TO_EVENT) return "attach-symbol";
  if (action === PALETTE_STAFF_ACTIONS.APPLY_TO_MEASURE) return "measure-target";
  if (action === PALETTE_STAFF_ACTIONS.APPLY_LINE) return "line-target";
  if (action === PALETTE_STAFF_ACTIONS.APPLY_TEXT_DIRECTION) return "direction-target";
  return "palette-target";
}

export function previewLabelForInteraction(interaction = {}, tool = {}) {
  const label = tool.label || tool.symbol || tool.value || tool.type || "Palette";
  const kind = previewKindForAction(interaction.action);
  const prefix = {
    "ghost-note": "Chèn nốt",
    "ghost-rest": "Chèn nghỉ",
    "attach-symbol": "Gắn vào nốt",
    "measure-target": "Áp dụng ô nhịp",
    "line-target": "Kéo line",
    "direction-target": "Thêm direction",
    "palette-target": "Áp dụng"
  }[kind] || "Áp dụng";
  return `${prefix}: ${label}`;
}

export function buildPalettePreview(state = {}, tool = {}, drop = {}) {
  if (!tool) return null;
  const interaction = buildPaletteStaffInteraction(state, tool, drop);
  const kind = previewKindForAction(interaction.action);
  const x = Number(drop.measureX || 0) + Math.max(0, Math.min(1, Number(drop.beatRatio || 0))) * Math.max(1, Number(drop.measureWidth || 1));
  const y = Number(drop.localY || 0);
  const eventTarget = interaction.eventIndex != null;
  const valid = Boolean(tool?.id || tool?.type);
  return {
    version: COMPOSER_PALETTE_PREVIEW_ENGINE_VERSION,
    interactionVersion: COMPOSER_PALETTE_STAFF_INTERACTION_VERSION,
    valid,
    kind,
    action: interaction.action,
    label: previewLabelForInteraction(interaction, tool),
    tool,
    toolId: tool.id || "",
    toolType: tool.type || "",
    measureIndex: interaction.measureIndex,
    staff: interaction.staff,
    tick: interaction.tick,
    eventIndex: interaction.eventIndex,
    insertIndex: interaction.insertIndex,
    pitch: interaction.pitch,
    x,
    y,
    beatRatio: drop.beatRatio || 0,
    measureX: drop.measureX || 0,
    measureWidth: drop.measureWidth || 1,
    eventTarget,
    interaction
  };
}

export function previewCssClass(preview = {}) {
  const flags = ["palette-preview-v151", preview.kind || "palette-target"];
  if (!preview.valid) flags.push("invalid");
  if (preview.eventTarget) flags.push("event-target");
  return flags.join(" ");
}

export function previewSummary(preview = {}) {
  if (!preview) return "Không có preview";
  return `${preview.label} · ô ${(preview.measureIndex || 0) + 1} · tick ${Math.round(preview.tick || 0)}`;
}
