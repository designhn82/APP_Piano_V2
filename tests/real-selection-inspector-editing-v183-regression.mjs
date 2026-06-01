import assert from 'node:assert/strict';
import { createBlankStaffComposerState, exportComposerToMusicXml } from '../src/composer/ComposerEngine.js';
import {
  HYBRID_SELECTION_INSPECTOR_VERSION,
  applyHybridComposerCommand,
  applyHybridSelectionDelete,
  applyHybridSelectionEdit,
  getHybridSelectedObject,
  summarizeHybridSelection
} from '../src/composer/hybrid/index.js';

let state = createBlankStaffComposerState({ title: 'v183 selection test', measureCount: 2, timeSignature: '4/4' });
let result = applyHybridComposerCommand(state, {
  type: 'note.insert',
  measureIndex: 0,
  staff: 1,
  pitch: 60,
  durationId: 'quarter',
  id: 'v183_note_c4',
  source: 'v183-test'
});
assert.equal(result.ok, true);
state = result.state;

let selection = { type: 'event', measureIndex: 0, staff: 1, eventIndex: 0, id: 'v183_note_c4' };
let selected = getHybridSelectedObject(state, selection);
assert.equal(selected.version, HYBRID_SELECTION_INSPECTOR_VERSION);
assert.equal(selected.kind, 'note');
assert.equal(selected.event.id, 'v183_note_c4');
assert.equal(selected.event.pitches[0], 60);
assert.match(summarizeHybridSelection(state, selection).summary, /Selection v183/);

result = applyHybridSelectionEdit(state, selection, {
  durationId: 'half',
  pitches: [62],
  velocity: 99,
  notation: { dynamic: 'mf', articulation: 'staccato', fingering: '2', lyric: 'la', accidental: 'natural' }
});
assert.equal(result.ok, true);
state = result.state;
selected = getHybridSelectedObject(state, selection);
assert.equal(selected.event.durationId, 'half');
assert.equal(selected.event.duration, 1920);
assert.deepEqual(selected.event.pitches, [62]);
assert.equal(selected.event.notation.dynamic, 'mf');
assert.equal(selected.event.notation.articulation, 'staccato');
assert.equal(selected.event.notation.fingering, '2');
assert.equal(selected.event.notation.lyric, 'la');
assert.equal(selected.event.notation.accidental, 'natural');
assert.equal(selected.event.velocity, 99);
assert.match(exportComposerToMusicXml(state), /<step>D<\/step>/);
assert.match(exportComposerToMusicXml(state), /<type>half<\/type>/);

result = applyHybridSelectionEdit(state, { type: 'measure', measureIndex: 0, staff: 1, eventIndex: null }, {
  structure: { timeSignature: '3/4', keyFifths: -1, clef1: 'G2', clef2: 'F4', repeatStart: true, barStyle: 'double' }
});
assert.equal(result.ok, true);
state = result.state;
selected = getHybridSelectedObject(state, { type: 'measure', measureIndex: 0, staff: 1 });
assert.equal(selected.kind, 'measure');
assert.equal(selected.structure.timeSignature, '3/4');
assert.equal(selected.structure.keyFifths, -1);
assert.equal(selected.structure.repeatStart, true);
assert.equal(selected.structure.barStyle, 'double');

result = applyHybridSelectionDelete(state, selection);
assert.equal(result.ok, true);
state = result.state;
assert.equal(state.measures[0].events[1].length, 0);
assert.equal(getHybridSelectedObject(state, selection).kind, 'measure');

console.log('real-selection-inspector-editing-v183-regression: OK');
