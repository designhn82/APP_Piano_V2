// src/composer/ComposerRealQaStabilizationEngine.js
// v175 — Real QA Stabilization / Editor Usability Pro.
// Small, dependency-free guards used by tests and UI-facing code to make sure the
// editor does not silently regress to old palette/rendering behavior.

import { PROFESSIONAL_PALETTE_GROUPS, PROFESSIONAL_PALETTE_ITEMS } from "./ComposerPaletteCatalog.js";
import { COMPOSER_SMUFL_PALETTE_GLYPH_VERSION, smuflGlyphForPaletteTool } from "./ComposerSmuflPaletteGlyphCore.js";
import { SCORE_STUDIO_VERSION, SCORE_STUDIO_CAPABILITIES } from "./ComposerProjectVersion.js";

export const COMPOSER_REAL_QA_STABILIZATION_VERSION = "v175-real-qa-stabilization-editor-usability-pro";

export const ONE_SHOT_APPLY_MODES = new Set([
  "attach",
  "attach-symbol",
  "structure",
  "measure",
  "line",
  "direction",
  "text",
  "layout",
  "export"
]);

export const CONTINUOUS_APPLY_MODES = new Set(["insert", "insert-note", "insert-rest", "paint"]);

export function isContinuousPaletteTool(tool) {
  const mode = String(tool?.applyMode || tool?.type || "").toLowerCase();
  const type = String(tool?.type || "").toLowerCase();
  const target = String(tool?.target || "").toLowerCase();
  if (type === "note" || type === "rest") return true;
  if (target === "note-input" || target === "staff-slot") return true;
  return CONTINUOUS_APPLY_MODES.has(mode);
}

export function shouldAutoClearPaletteTool(tool) {
  if (!tool) return true;
  if (isContinuousPaletteTool(tool)) return false;
  const mode = String(tool.applyMode || tool.type || "").toLowerCase();
  return ONE_SHOT_APPLY_MODES.has(mode) || true;
}

export function buildPaletteCoverageAudit(items = PROFESSIONAL_PALETTE_ITEMS) {
  const list = Array.isArray(items) ? items : [];
  const ids = new Set();
  const duplicates = [];
  const missingGlyph = [];
  const missingApply = [];
  const textFallbackRisk = [];
  const applyModes = new Map();
  const targets = new Map();

  for (const tool of list) {
    if (!tool?.id) missingApply.push({ id: "<missing-id>", reason: "missing id" });
    if (ids.has(tool.id)) duplicates.push(tool.id);
    ids.add(tool.id);

    const glyph = tool?.smuflGlyph || smuflGlyphForPaletteTool(tool || {});
    if (!glyph?.kind || !glyph?.renderer) missingGlyph.push(tool.id);
    if (!tool?.applyMode || !tool?.target) missingApply.push({ id: tool.id, reason: "missing applyMode/target" });
    if (glyph?.kind === "text" && !["text", "layout", "advanced-text-v171"].includes(tool?.groupId)) {
      textFallbackRisk.push(tool.id);
    }
    applyModes.set(tool.applyMode || "unknown", (applyModes.get(tool.applyMode || "unknown") || 0) + 1);
    targets.set(tool.target || "unknown", (targets.get(tool.target || "unknown") || 0) + 1);
  }

  return {
    version: COMPOSER_REAL_QA_STABILIZATION_VERSION,
    scoreStudioVersion: SCORE_STUDIO_VERSION,
    glyphVersion: COMPOSER_SMUFL_PALETTE_GLYPH_VERSION,
    groups: PROFESSIONAL_PALETTE_GROUPS.length,
    items: list.length,
    duplicates,
    missingGlyph,
    missingApply,
    textFallbackRisk,
    applyModes: Object.fromEntries(applyModes),
    targets: Object.fromEntries(targets),
    ok: duplicates.length === 0 && missingGlyph.length === 0 && missingApply.length === 0 && textFallbackRisk.length <= 32
  };
}

export function buildEditorUsabilityChecklist() {
  const paletteAudit = buildPaletteCoverageAudit();
  return {
    version: COMPOSER_REAL_QA_STABILIZATION_VERSION,
    scoreStudioVersion: SCORE_STUDIO_VERSION,
    capabilities: SCORE_STUDIO_CAPABILITIES.length,
    checks: {
      centralVersion: /^v1(7[5-9]|8[0-9]|9[0-9])(\.\d+)?$/.test(SCORE_STUDIO_VERSION),
      advancedPaletteLoaded: paletteAudit.items >= 350 && paletteAudit.groups >= 20,
      paletteCoverageOk: paletteAudit.ok,
      noDuplicatePaletteIds: paletteAudit.duplicates.length === 0,
      commandCoverage: Object.keys(paletteAudit.applyModes).length >= 5
    },
    paletteAudit
  };
}

export function assertEditorUsabilityReady() {
  const report = buildEditorUsabilityChecklist();
  const failed = Object.entries(report.checks).filter(([, ok]) => !ok).map(([key]) => key);
  if (failed.length) {
    const error = new Error(`Editor usability audit failed: ${failed.join(", ")}`);
    error.report = report;
    throw error;
  }
  return report;
}
