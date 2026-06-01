// src/composer/ComposerRealWorldPaletteBugFixPack.js
// v176.7 — Real-world Palette Bug Fix Pack
// A small normalization/audit layer for bugs observed while using the palette in real scores.

import { canonicalPaletteTool } from "./ComposerPaletteRecognitionEngine.js";
import { decoratePaletteToolForPlacement, isPaletteNoteLike, isPaletteRestLike } from "./ComposerPalettePlacementEngine.js";
import { shouldKeepMuseScoreToolActive } from "./ComposerMuseScoreInteractionEngine.js";

export const REAL_WORLD_PALETTE_BUG_FIX_PACK_VERSION = "v176.7-real-world-palette-bug-fix-pack-pro";

export function normalizeRealWorldPaletteTool(tool = {}) {
  const canonical = canonicalPaletteTool(tool) || tool;
  const decorated = decoratePaletteToolForPlacement(canonical) || canonical;
  const type = String(decorated.type || "");
  const fixes = [];
  let next = { ...decorated };
  if (type === "dottedRest") {
    next.type = "rest";
    next.dots = Math.max(1, Number(next.dots || 1));
    fixes.push("dottedRest->rest+dots");
  }
  if (type === "trillLine") {
    next.type = "line";
    next.value = next.value || "trill-line";
    fixes.push("trillLine->line");
  }
  if (type === "glissando-line") {
    next.type = "line";
    next.value = "glissando-line";
    fixes.push("glissando-line->line");
  }
  if (type === "hairpin-crescendo" || type === "hairpin-diminuendo") {
    next.target = "line";
    fixes.push("hairpin target=line");
  }
  next.keepActiveAfterApply = shouldKeepMuseScoreToolActive(next, { keepActiveAfterApply: isPaletteNoteLike(next) || isPaletteRestLike(next) });
  next.realWorldBugFixVersion = REAL_WORLD_PALETTE_BUG_FIX_PACK_VERSION;
  return { tool: next, fixes, version: REAL_WORLD_PALETTE_BUG_FIX_PACK_VERSION };
}

export function normalizeRealWorldDropPayload(state = {}, tool = {}, drop = {}) {
  const normalized = normalizeRealWorldPaletteTool(tool || drop.tool || {});
  return {
    ...drop,
    tool: normalized.tool,
    keepActiveAfterApply: normalized.tool.keepActiveAfterApply,
    realWorldPaletteFixes: normalized.fixes,
    realWorldBugFixVersion: REAL_WORLD_PALETTE_BUG_FIX_PACK_VERSION
  };
}

export function auditRealWorldPaletteBugFixPack(groups = []) {
  const items = groups.flatMap((g) => g.items || []);
  const ids = new Set();
  const duplicateIds = [];
  let persistent = 0;
  let oneShot = 0;
  let fixedCandidates = 0;
  for (const item of items) {
    if (ids.has(item.id)) duplicateIds.push(item.id);
    ids.add(item.id);
    const normalized = normalizeRealWorldPaletteTool(item);
    if (normalized.fixes.length) fixedCandidates += 1;
    if (normalized.tool.keepActiveAfterApply) persistent += 1; else oneShot += 1;
  }
  return { ok: duplicateIds.length === 0 && items.length > 0, version: REAL_WORLD_PALETTE_BUG_FIX_PACK_VERSION, items: items.length, duplicateIds, persistent, oneShot, fixedCandidates };
}
