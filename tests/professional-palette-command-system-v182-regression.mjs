import assert from 'node:assert/strict';
import {
  createBlankStaffComposerState,
  exportComposerToMusicXml
} from '../src/composer/ComposerEngine.js';
import {
  HYBRID_PALETTE_COMMAND_VERSION,
  applyHybridComposerCommand,
  hybridCommandFromPaletteTool,
  hybridPaletteToolStatus,
  summarizeHybridComposer,
  validateHybridComposerState
} from '../src/composer/hybrid/index.js';

let state = createBlankStaffComposerState({ title: 'v182 professional palette command system', tempo: 90, measureCount: 2 });
assert.ok(['v182-professional-palette-command-system','v187-full-palette-reliability-pack','v188-true-staff-hit-test-note-placement'].includes(HYBRID_PALETTE_COMMAND_VERSION));

function apply(tool, context = {}) {
  const command = hybridCommandFromPaletteTool(tool, { measureIndex: 0, staff: 1, pitch: 64, eventIndex: 0, ...context });
  assert.notEqual(command.type, 'palette.unsupported', `tool should map to command: ${tool.type}`);
  const result = applyHybridComposerCommand(state, command);
  assert.equal(result.ok, true, result.error || `${tool.type} failed`);
  state = result.state;
  return result;
}

assert.equal(hybridPaletteToolStatus({ type: 'note' }), 'ready');
assert.equal(hybridPaletteToolStatus({ type: 'layoutBreak' }), 'disabled');

let result = apply({ type: 'note', value: 'quarter', label: 'Nốt đen' }, { pitch: 64, eventIndex: null });
assert.equal(result.action, 'note.insert');
assert.equal(state.measures[0].events[1][0].label, 'E4');

result = apply({ type: 'accidental', value: 'sharp', label: 'Thăng' });
assert.equal(result.action, 'event.attach');
assert.equal(state.measures[0].events[1][0].notation.accidental, 'sharp');

result = apply({ type: 'dynamic', value: 'mf', label: 'Mezzo forte' });
assert.equal(state.measures[0].events[1][0].notation.dynamic, 'mf');

result = apply({ type: 'articulation', value: 'staccato', label: 'Staccato' });
assert.equal(state.measures[0].events[1][0].notation.articulation, 'staccato');

result = apply({ type: 'fingering', value: '3', label: 'Finger 3' });
assert.equal(state.measures[0].events[1][0].notation.fingering, '3');

result = apply({ type: 'clef', value: 'F4', label: 'Khóa Fa' }, { staff: 2 });
assert.equal(result.action, 'measure.patch');
assert.equal(state.measures[0].structure.clef2, 'F4');

result = apply({ type: 'key', value: -3, label: '3 giáng' });
assert.equal(state.measures[0].structure.keyFifths, -3);

result = apply({ type: 'time', value: '3/4', label: '3/4' });
assert.equal(state.measures[0].structure.timeSignature, '3/4');

result = apply({ type: 'repeat', value: 'repeatEnd', label: 'Repeat end' });
assert.equal(state.measures[0].structure.repeatEnd, true);
assert.equal(state.measures[0].structure.repeatTimes, 2);

result = apply({ type: 'tempoText', value: '𝅘𝅥 = 120', symbol: '𝅘𝅥 = 120', label: 'Allegro 120' });
assert.equal(result.action, 'direction.append');
assert.equal(state.measures[0].structure.paletteDirections.at(-1).tempoBpm, 120);

result = apply({ type: 'pedal-line', value: 'Ped.', label: 'Pedal line' });
assert.equal(result.action, 'direction.append');
assert.equal(state.measures[0].structure.paletteDirections.at(-1).type, 'pedal');

result = apply({ type: 'slur', value: 'slur', label: 'Slur' });
assert.equal(result.action, 'event.attach');
assert.equal(state.measures[0].events[1][0].notation.slurStart, true);

result = apply({ type: 'rest', value: 'eighth', label: 'Nghỉ móc đơn' }, { eventIndex: null });
assert.equal(result.action, 'rest.insert');
assert.equal(state.measures[0].events[1].at(-1).rest, true);

const validation = validateHybridComposerState(state);
assert.equal(validation.ok, true);
const summary = summarizeHybridComposer(state);
assert.equal(summary.notes, 1);
assert.equal(summary.rests, 1);
const xml = exportComposerToMusicXml(state);
assert.match(xml, /<accidental>sharp<\/accidental>/);
assert.match(xml, /<mf\/>/);
assert.match(xml, /<staccato\/>/);
assert.match(xml, /<fingering>3<\/fingering>/);
assert.match(xml, /<repeat direction="backward"/);
assert.match(xml, /<per-minute>120<\/per-minute>/);
console.log('professional-palette-command-system-v182-regression: OK');
