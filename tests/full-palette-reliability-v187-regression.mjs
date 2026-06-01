import assert from 'node:assert/strict';
import { PROFESSIONAL_PALETTE_GROUPS } from '../src/composer/ComposerPaletteCatalog.js';
import { createBlankStaffComposerState } from '../src/composer/ComposerEngine.js';
import {
  HYBRID_PALETTE_RELIABILITY_VERSION,
  applyHybridComposerCommand,
  getHybridPaletteReliability,
  hybridCommandFromPaletteTool,
  summarizeHybridPaletteReliability
} from '../src/composer/hybrid/index.js';

const allTools = PROFESSIONAL_PALETTE_GROUPS.flatMap((group) => (group.items || []).map((tool) => ({ group, tool })));
const summary = summarizeHybridPaletteReliability(PROFESSIONAL_PALETTE_GROUPS);
assert.equal(summary.version, HYBRID_PALETTE_RELIABILITY_VERSION);
assert.equal(summary.ok, true, `Unmapped palette tools: ${summary.unmapped.map((x) => x.tool.id).join(', ')}`);
assert.equal(summary.total, allTools.length);
assert.ok(summary.ready > 40, `Expected many ready tools, got ${summary.ready}`);
assert.ok(summary.disabled >= 1, 'Layout tools should be explicitly disabled instead of fake-applied');

for (const { tool } of allTools) {
  const r = getHybridPaletteReliability(tool);
  assert.ok(['ready','partial','disabled'].includes(r.status), `Bad status for ${tool.id}`);
  assert.equal(typeof r.reason, 'string');
  assert.ok(r.reason.length > 0, `Missing reason for ${tool.id}`);
}

let state = createBlankStaffComposerState({ title: 'v187 palette reliability test', tempo: 90, measureCount: 2 });

function apply(toolId, context = {}) {
  const item = allTools.find((x) => x.tool.id === toolId || x.tool.rawId === toolId || x.tool.value === toolId);
  assert.ok(item, `Missing palette item ${toolId}`);
  const command = hybridCommandFromPaletteTool(item.tool, {
    measureIndex: 0,
    staff: 1,
    pitch: 60,
    durationId: 'quarter',
    ...context,
    source: `test-v187-${item.tool.id}`
  });
  const result = applyHybridComposerCommand(state, command);
  assert.equal(result.ok, true, `${toolId} failed: ${result.error || ''}`);
  state = result.state;
  return result;
}

apply('notes.note-quarter', { pitch: 60 });
assert.equal(state.measures[0].events[1].length, 1);
apply('accidentals.sharp', { eventIndex: 0 });
assert.equal(state.measures[0].events[1][0].notation.accidental, 'sharp');
apply('dynamics.mf', { eventIndex: 0 });
assert.equal(state.measures[0].events[1][0].notation.dynamic, 'mf');
apply('articulations.staccato', { eventIndex: 0 });
assert.equal(state.measures[0].events[1][0].notation.articulation, 'staccato');
apply('noteheads.diamond', { eventIndex: 0 });
assert.equal(state.measures[0].events[1][0].notation.notehead, 'diamond');
apply('text.fingering-1', { eventIndex: 0 });
assert.equal(state.measures[0].events[1][0].notation.fingering, 'fingering-1');
apply('clefs.F4', { staff: 2 });
assert.equal(state.measures[0].structure.clef2, 'F4');
apply('key.fifths-2');
assert.equal(state.measures[0].structure.keyFifths, 2);
apply('time.3/4');
assert.equal(state.measures[0].structure.timeSignature, '3/4');
apply('barlines.light-heavy');
assert.equal(state.measures[0].structure.barStyle, 'light-heavy');
apply('repeats.repeatEnd');
assert.equal(state.measures[0].structure.repeatEnd, true);
apply('text.tempo-90');
assert.ok((state.measures[0].structure.paletteDirections || []).some((d) => d.type === 'tempo'));
apply('lines.hairpin-crescendo');
assert.ok((state.measures[0].structure.lineObjects || []).some((d) => d.type === 'hairpin-crescendo'));

const layoutTool = allTools.find((x) => x.tool.type === 'layoutBreak').tool;
const disabled = getHybridPaletteReliability(layoutTool);
assert.equal(disabled.status, 'disabled');
const blocked = applyHybridComposerCommand(state, hybridCommandFromPaletteTool(layoutTool, { measureIndex: 0, staff: 1 }));
assert.equal(blocked.ok, false);
assert.ok(/disabled|Layout|chưa hỗ trợ|an toàn/i.test(blocked.error || blocked.preflight?.message || ''));

console.log('full-palette-reliability-v187-regression: OK');
console.log(summary.summary);
