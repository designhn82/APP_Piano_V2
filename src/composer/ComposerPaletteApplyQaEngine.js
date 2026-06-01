// src/composer/ComposerPaletteApplyQaEngine.js
// v156 — Palette Apply QA + Self-Healing Guard Pro
// Verifies every palette apply against the score state and engraving layout so palette actions
// do not silently fail or leave the notation runtime in a broken state.

import { buildScoreLayout } from "./ComposerEngravingEngine.js";
import { applyPaletteToolThroughAnchor, paletteToolToCommandType, PALETTE_COMMAND_TYPES } from "./ComposerPaletteCommandEngine.js";
import { canonicalPaletteTool } from "./ComposerPaletteRecognitionEngine.js";

export const COMPOSER_PALETTE_APPLY_QA_VERSION = "v156-palette-apply-audit-self-healing-pro";

const NOTE_LIKE = new Set(["note", "graceNote", "cueNote", "slashNote", "ghostNote"]);
const REST_LIKE = new Set(["rest", "hiddenRest", "dottedRest"]);
const STRUCTURE_LIKE = new Set(["clef", "key", "time", "barline", "repeat", "ending", "layoutBreak", "rehearsal", "multiMeasureRest"]);
const DIRECTION_LIKE = new Set(["dynamic", "tempo", "tempoText", "expression", "hairpin-crescendo", "hairpin-diminuendo", "pedal", "pedal-line", "ottava-8va", "ottava-8vb", "trill-line", "glissando-line", "volta-1"]);

function safeStaff(staff = 1) {
  return Number(staff) === 2 ? 2 : 1;
}

function eventList(state = {}, measureIndex = 0, staff = 1) {
  return state?.measures?.[Number(measureIndex) || 0]?.events?.[safeStaff(staff)] || [];
}

function structureOf(state = {}, measureIndex = 0) {
  return state?.measures?.[Number(measureIndex) || 0]?.structure || {};
}

function countNotationKeys(events = []) {
  return events.reduce((sum, ev) => sum + Object.keys(ev?.notation || {}).length, 0);
}

function countMeasureDirections(measure = {}) {
  const s = measure?.structure || {};
  return (s.paletteDirections || []).length + (s.lineObjects || []).length;
}

export function summarizePaletteApplyState(state = {}) {
  const measures = state?.measures || [];
  let events = 0;
  let rests = 0;
  let notes = 0;
  let notationKeys = 0;
  let structureKeys = 0;
  let directionObjects = 0;
  for (const measure of measures) {
    const staff1 = measure?.events?.[1] || [];
    const staff2 = measure?.events?.[2] || [];
    const all = [...staff1, ...staff2];
    events += all.length;
    rests += all.filter((ev) => ev?.rest).length;
    notes += all.filter((ev) => !ev?.rest).length;
    notationKeys += countNotationKeys(all);
    structureKeys += Object.keys(measure?.structure || {}).length;
    directionObjects += countMeasureDirections(measure);
  }
  return { measures: measures.length, events, notes, rests, notationKeys, structureKeys, directionObjects };
}

export function classifyPaletteApplyExpectation(tool = {}) {
  const canonical = canonicalPaletteTool(tool) || tool;
  const type = String(canonical?.type || "");
  const commandType = paletteToolToCommandType(canonical);
  if (NOTE_LIKE.has(type) || commandType === PALETTE_COMMAND_TYPES.INSERT_NOTE) return "insert-note";
  if (REST_LIKE.has(type) || commandType === PALETTE_COMMAND_TYPES.INSERT_REST) return "insert-rest";
  if (STRUCTURE_LIKE.has(type)) return "structure";
  if (DIRECTION_LIKE.has(type)) return "direction-or-line";
  if (commandType === PALETTE_COMMAND_TYPES.UNKNOWN) return "unknown";
  return "attach-notation";
}

function layoutHealth(state = {}) {
  try {
    const layout = buildScoreLayout(state);
    return {
      ok: Boolean(layout?.systems?.length || layout?.measures?.length || (state?.measures?.length || 0) === 0),
      systems: layout?.systems?.length || 0,
      measures: layout?.measures?.length || state?.measures?.length || 0
    };
  } catch (err) {
    return { ok: false, error: err?.message || String(err) };
  }
}

function targetChanged(before = {}, after = {}, anchor = {}, expectation = "") {
  const measureIndex = Number(anchor?.measureIndex || 0);
  const staff = safeStaff(anchor?.staff || 1);
  const beforeEvents = eventList(before, measureIndex, staff);
  const afterEvents = eventList(after, measureIndex, staff);
  const beforeSummary = summarizePaletteApplyState(before);
  const afterSummary = summarizePaletteApplyState(after);
  const beforeStructure = JSON.stringify(structureOf(before, measureIndex));
  const afterStructure = JSON.stringify(structureOf(after, measureIndex));

  if (expectation === "insert-note") return afterSummary.notes > beforeSummary.notes || afterEvents.length > beforeEvents.length;
  if (expectation === "insert-rest") return afterSummary.rests > beforeSummary.rests || afterEvents.length > beforeEvents.length;
  if (expectation === "structure") return beforeStructure !== afterStructure || afterSummary.structureKeys !== beforeSummary.structureKeys;
  if (expectation === "direction-or-line") return afterSummary.directionObjects > beforeSummary.directionObjects || afterSummary.notationKeys > beforeSummary.notationKeys || beforeStructure !== afterStructure;
  if (expectation === "attach-notation") return afterSummary.notationKeys > beforeSummary.notationKeys || afterSummary.events > beforeSummary.events;
  return JSON.stringify(beforeSummary) !== JSON.stringify(afterSummary) || beforeStructure !== afterStructure;
}

export function auditPaletteApply(beforeState = {}, result = {}, tool = {}, drop = {}) {
  const afterState = result?.state || beforeState;
  const canonical = canonicalPaletteTool(tool) || tool;
  const anchor = result?.anchor || drop || {};
  const expectation = classifyPaletteApplyExpectation(canonical);
  const beforeSummary = summarizePaletteApplyState(beforeState);
  const afterSummary = summarizePaletteApplyState(afterState);
  const changed = targetChanged(beforeState, afterState, anchor, expectation);
  const layout = layoutHealth(afterState);
  const commandApplied = result?.applied !== false && !result?.commandRejected;
  const ok = Boolean(commandApplied && layout.ok && (changed || expectation === "unknown"));
  const issues = [];
  if (!commandApplied) issues.push("command-not-applied");
  if (!layout.ok) issues.push("layout-invalid");
  if (!changed && expectation !== "unknown") issues.push("state-not-changed-as-expected");
  return {
    version: COMPOSER_PALETTE_APPLY_QA_VERSION,
    ok,
    expectation,
    issues,
    toolType: canonical?.type || "unknown",
    commandType: result?.command?.type || paletteToolToCommandType(canonical),
    anchor: {
      measureIndex: anchor?.measureIndex ?? 0,
      staff: safeStaff(anchor?.staff || 1),
      eventIndex: Number.isInteger(anchor?.eventIndex) ? anchor.eventIndex : null,
      insertIndex: Number.isInteger(anchor?.insertIndex) ? anchor.insertIndex : null,
      tick: Number.isFinite(anchor?.tick) ? anchor.tick : null,
      pitch: Number.isFinite(anchor?.pitch) ? anchor.pitch : null
    },
    before: beforeSummary,
    after: afterSummary,
    layout,
    status: ok ? "Palette apply QA OK" : `Palette apply QA cảnh báo: ${issues.join(", ")}`
  };
}

export function applyPaletteToolWithAudit(state = {}, tool = {}, drop = {}) {
  const result = applyPaletteToolThroughAnchor(state, tool, drop);
  const audit = auditPaletteApply(state, result, tool, drop);
  if (!audit.layout.ok) {
    return {
      ...result,
      state,
      applied: false,
      commandRejected: true,
      audit,
      status: `Không áp dụng palette vì layout lỗi: ${audit.layout.error || "unknown"}`
    };
  }
  return {
    ...result,
    audit,
    status: audit.ok ? `${result.status || "Đã áp dụng palette"} · QA OK` : `${result.status || "Đã áp dụng palette"} · ${audit.status}`
  };
}

export function paletteApplyQaStatus(audit = {}) {
  if (!audit) return "QA chưa chạy";
  const a = audit.anchor || {};
  const target = `ô ${Number(a.measureIndex || 0) + 1}, staff ${a.staff || 1}`;
  return `${audit.ok ? "OK" : "WARN"} · ${audit.expectation || "unknown"} · ${target} · ${audit.issues?.join("/") || "clean"}`;
}
