import assert from "node:assert/strict";
import { createBlankStaffComposerState } from "../src/composer/ComposerEngine.js";
import { PROFESSIONAL_PALETTE_GROUPS } from "../src/composer/ComposerPaletteCatalog.js";
import {
  SCORE_INTERACTION_PRO_VERSION,
  auditScoreInteractionPro,
  buildScoreInteractionOperation,
  classifyScoreInteractionTool,
  normalizeScoreInteractionDropPayload,
  shouldKeepScoreInteractionToolActive
} from "../src/composer/ComposerScoreInteractionProEngine.js";
import { resolveMuseScorePaletteInteraction, COMPOSER_MUSESCORE_INTERACTION_VERSION } from "../src/composer/ComposerMuseScoreInteractionEngine.js";
import { SCORE_STUDIO_VERSION } from "../src/composer/ComposerProjectVersion.js";

const state = createBlankStaffComposerState({ measureCount: 8, title: "v177 interaction test" });
const items = PROFESSIONAL_PALETTE_GROUPS.flatMap((g) => g.items || []);

const noteTool = { type: "note", value: "quarter", durationId: "quarter", label: "Nốt đen" };
const note = buildScoreInteractionOperation(state, noteTool, { measureIndex: 0, staff: 1, beatRatio: 0.26, pitch: 64, measureX: 100, measureWidth: 400 });
assert.equal(note.version, SCORE_INTERACTION_PRO_VERSION);
assert.equal(note.action, "InsertNoteAtCaret");
assert.equal(note.dropPayload.tick, 960, "quarter interaction should snap to quarter tick");
assert.equal(note.dropPayload.keepActiveAfterApply, true, "note tool must stay active for MuseScore-like repeated input");
assert.equal(note.dropPayload.inputCursor.durationId, "quarter");

const rest = buildScoreInteractionOperation(state, { type: "rest", value: "eighth", durationId: "eighth" }, { measureIndex: 0, staff: 2, beatRatio: 0.38, pitch: 48, measureX: 100, measureWidth: 400 });
assert.equal(rest.action, "InsertRestAtCaret");
assert.equal(rest.dropPayload.staff, 2);
assert.equal(rest.dropPayload.keepActiveAfterApply, true);
assert.equal(rest.dropPayload.tick % 480, 0);

const clef = buildScoreInteractionOperation(state, { type: "clef", value: "F4", label: "Khóa Fa" }, { measureIndex: 1, staff: 2, beatRatio: 0.1, pitch: 48 });
assert.equal(clef.action, "ApplyMeasureStructure");
assert.equal(clef.dropPayload.keepActiveAfterApply, false, "clef must be one-shot");

const dynamic = buildScoreInteractionOperation(state, { type: "dynamic", value: "mf", label: "mf" }, { measureIndex: 1, staff: 1, beatRatio: 0.5, pitch: 60 });
assert.equal(dynamic.action, "ApplyStaffDirection");
assert.equal(dynamic.dropPayload.keepActiveAfterApply, false, "dynamic must be one-shot");
assert.equal(dynamic.anchor.role, "staff-direction");

const accidental = buildScoreInteractionOperation(state, { type: "accidental", value: "sharp", label: "Thăng" }, { measureIndex: 2, staff: 1, beatRatio: 0.5, pitch: 61 });
assert.equal(accidental.role, "event-attachment");
assert.equal(accidental.anchor.role, "event-attachment");

const normalized = normalizeScoreInteractionDropPayload(state, noteTool, { measureIndex: 0, staff: 1, beatRatio: 0.5, pitch: 67 });
assert.equal(normalized.scoreInteractionVersion, SCORE_INTERACTION_PRO_VERSION);
assert.equal(normalized.scoreInteractionOperation, "InsertNoteAtCaret");
assert.ok(normalized.inputIntent.replace, "drop payload should preserve replace-rest semantics");

assert.equal(shouldKeepScoreInteractionToolActive(noteTool), true);
assert.equal(shouldKeepScoreInteractionToolActive({ type: "barline", value: "final" }), false);
assert.equal(classifyScoreInteractionTool({ type: "hairpin-crescendo" }), "range-line");

const legacyBridge = resolveMuseScorePaletteInteraction(state, noteTool, { measureIndex: 0, staff: 1, beatRatio: 0.25, pitch: 64 });
assert.ok(COMPOSER_MUSESCORE_INTERACTION_VERSION.includes("v177"));
assert.equal(legacyBridge.dropPayload.scoreInteractionVersion, SCORE_INTERACTION_PRO_VERSION);
assert.equal(legacyBridge.dropPayload.scoreInteractionOperation, "InsertNoteAtCaret");

const audit = auditScoreInteractionPro(state, items);
assert.equal(audit.ok, true, audit.issues.join("; "));
assert.ok(audit.roleCounts["note-entry"] > 0, "palette should include note-entry tools");
assert.ok(audit.roleCounts["measure-structure"] > 0, "palette should include measure-structure tools");
assert.ok(/^v1(7[7-9]|8[0-9]|9[0-9])$/.test(SCORE_STUDIO_VERSION), `compatible Score Studio version expected, got ${SCORE_STUDIO_VERSION}`);

console.log("musescore-like-score-interaction-v177-regression: OK", {
  version: SCORE_INTERACTION_PRO_VERSION,
  roles: audit.roleCounts,
  paletteItems: items.length,
  noteTick: note.dropPayload.tick
});
