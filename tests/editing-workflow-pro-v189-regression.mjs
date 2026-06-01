import assert from 'node:assert/strict';
import {
  createBlankStaffComposerState,
  exportComposerToMusicXml
} from '../src/composer/ComposerEngine.js';
import {
  HYBRID_EDITING_WORKFLOW_VERSION,
  applyHybridComposerCommand,
  applyHybridEditingCommand,
  buildHybridBoxSelection,
  copyHybridSelectionToClipboard,
  pasteHybridClipboard,
  summarizeHybridEditingWorkflow
} from '../src/composer/hybrid/index.js';

function addNote(state, pitch, tick = null, staff = 1, measureIndex = 0, durationId = 'quarter') {
  const result = applyHybridComposerCommand(state, {
    type: 'note.insert', measureIndex, staff, pitch, durationId, tick, source: 'v189-test-note'
  });
  assert.equal(result.ok, true, result.error);
  return result.state;
}

let state = createBlankStaffComposerState({ title: 'v189 editing workflow', measureCount: 2 });
state = addNote(state, 60, 0);
state = addNote(state, 64, 960);
state = addNote(state, 55, 0, 2, 1);

assert.equal(HYBRID_EDITING_WORKFLOW_VERSION, 'v189-editing-workflow-pro');

const copied = copyHybridSelectionToClipboard(state, { measureIndex: 0, staff: 1, eventIndex: 0 });
assert.equal(copied.ok, true);
assert.equal(copied.clipboard.count, 1);

const pasted = pasteHybridClipboard(state, copied.clipboard, { measureIndex: 1, staff: 1, tick: 0 });
assert.equal(pasted.ok, true);
assert.equal(pasted.state.measures[1].events[1].length, 1);
assert.notEqual(pasted.state.measures[1].events[1][0].id, state.measures[0].events[1][0].id);
assert.equal(pasted.state.measures[1].events[1][0].pitches[0], 60);

const transposed = applyHybridEditingCommand(pasted.state, {
  type: 'selection.transpose.up', semitones: 2,
  selection: { measureIndex: 1, staff: 1, eventIndex: 0 }
});
assert.equal(transposed.ok, true);
assert.equal(transposed.state.measures[1].events[1][0].pitches[0], 62);
assert.match(exportComposerToMusicXml(transposed.state), /<step>D<\/step>/);

const durationChanged = applyHybridEditingCommand(transposed.state, {
  type: 'selection.duration', durationId: 'half',
  selection: { measureIndex: 1, staff: 1, eventIndex: 0 }
});
assert.equal(durationChanged.ok, true);
assert.equal(durationChanged.state.measures[1].events[1][0].durationId, 'half');

const box = buildHybridBoxSelection(durationChanged.state, { startMeasure: 0, endMeasure: 1, staff: 'both', minPitch: 50, maxPitch: 70 });
assert.equal(box.items.length, 4);

const deleted = applyHybridEditingCommand(durationChanged.state, {
  type: 'selection.delete', selection: { items: box.items.filter((x) => x.measureIndex === 0 && x.staff === 1) }
});
assert.equal(deleted.ok, true);
assert.equal(deleted.deletedCount, 2);
assert.equal(deleted.state.measures[0].events[1].length, 0);

const duplicated = applyHybridEditingCommand(durationChanged.state, { type: 'measure.duplicate', measureIndex: 1 });
assert.equal(duplicated.ok, true);
assert.equal(duplicated.state.measures.length, 3);
assert.equal(duplicated.state.measures[2].events[1].length, duplicated.state.measures[1].events[1].length);
assert.notEqual(duplicated.state.measures[2].events[1][0].id, duplicated.state.measures[1].events[1][0].id);

const cleared = applyHybridEditingCommand(duplicated.state, { type: 'measure.clear', measureIndex: 2, staff: 'both' });
assert.equal(cleared.ok, true);
assert.equal(cleared.state.measures[2].events[1].length, 0);
assert.equal(cleared.state.measures[2].events[2].length, 0);

const inserted = applyHybridEditingCommand(cleared.state, { type: 'measure.insert.after', measureIndex: 0 });
assert.equal(inserted.ok, true);
assert.equal(inserted.state.measures.length, 4);
assert.deepEqual(inserted.state.measures.map((m) => m.number), [1,2,3,4]);

const removed = applyHybridEditingCommand(inserted.state, { type: 'measure.delete', measureIndex: 1 });
assert.equal(removed.ok, true);
assert.equal(removed.state.measures.length, 3);
assert.deepEqual(removed.state.measures.map((m) => m.number), [1,2,3]);

const summary = summarizeHybridEditingWorkflow(removed.state, { measureIndex: 1, staff: 1, eventIndex: 0 }, copied.clipboard);
assert.equal(summary.hasClipboard, true);
assert.equal(summary.clipboardEvents, 1);

console.log('editing-workflow-pro-v189-regression: OK');
