import assert from 'node:assert/strict';
import {
  createBlankStaffComposerState,
  exportComposerToMusicXml
} from '../src/composer/ComposerEngine.js';
import {
  applyHybridComposerCommand,
  summarizeHybridComposer,
  validateHybridComposerState
} from '../src/composer/hybrid/index.js';

const state = createBlankStaffComposerState({ title: 'v181 visible command path', tempo: 90, measureCount: 1 });
let result = applyHybridComposerCommand(state, {
  type: 'note.insert',
  measureIndex: 0,
  staff: 1,
  pitch: 64,
  durationId: 'quarter',
  source: 'visible-palette-test'
});
assert.equal(result.ok, true);
assert.equal(result.state.measures[0].events[1].length, 1);
assert.equal(result.state.measures[0].events[1][0].label, 'E4');
assert.equal(result.state.measures[0].events[1][0].hybrid.source, 'visible-palette-test');

result = applyHybridComposerCommand(result.state, {
  type: 'rest.insert',
  measureIndex: 0,
  staff: 1,
  durationId: 'quarter',
  source: 'visible-rest-test'
});
assert.equal(result.ok, true);
assert.equal(result.state.measures[0].events[1].length, 2);
assert.equal(result.state.measures[0].events[1][1].rest, true);

const summary = summarizeHybridComposer(result.state);
assert.equal(summary.notes, 1);
assert.equal(summary.rests, 1);
assert.equal(validateHybridComposerState(result.state).ok, true);
const xml = exportComposerToMusicXml(result.state);
assert.match(xml, /<step>E<\/step>/);
assert.match(xml, /<rest\s*\/>/);
console.log('hybrid-visible-command-path-v181-regression: OK');
