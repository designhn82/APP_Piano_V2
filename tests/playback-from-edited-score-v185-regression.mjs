import assert from 'node:assert/strict';
import { createBlankStaffComposerState } from '../src/composer/ComposerEngine.js';
import { applyHybridComposerCommand, buildHybridPlaybackTimelineFromEditedScore, verifyHybridPlaybackMatchesEditedScore, HYBRID_PLAYBACK_FROM_EDITED_SCORE_VERSION } from '../src/composer/hybrid/index.js';

let state = createBlankStaffComposerState({ title: 'V185 Playback', tempo: 120, measureCount: 1 });
for (const cmd of [
  { type: 'note.insert', measureIndex: 0, staff: 1, pitch: 60, durationId: 'quarter' },
  { type: 'note.insert', measureIndex: 0, staff: 1, pitch: 67, durationId: 'quarter', notation: { dynamic: 'f' } },
  { type: 'rest.insert', measureIndex: 0, staff: 1, durationId: 'quarter' },
  { type: 'note.insert', measureIndex: 0, staff: 2, pitch: 48, durationId: 'half' }
]) {
  const result = applyHybridComposerCommand(state, { ...cmd, source: 'v185-test' });
  assert.equal(result.ok, true, result.error);
  state = result.state;
}
const timeline = buildHybridPlaybackTimelineFromEditedScore(state);
assert.equal(timeline.version, HYBRID_PLAYBACK_FROM_EDITED_SCORE_VERSION);
assert.equal(timeline.noteOnCount, 3);
assert.equal(timeline.noteOffCount, 3);
assert.deepEqual(timeline.audioEvents.filter((e) => e.type === 'noteOn').map((e) => e.midi).sort((a, b) => a - b), [48, 60, 67]);
assert.equal(timeline.audioEvents.find((e) => e.midi === 67 && e.type === 'noteOn').velocity, 92);
const verify = verifyHybridPlaybackMatchesEditedScore(state);
assert.equal(verify.ok, true, JSON.stringify(verify.issues, null, 2));
assert.match(verify.summary, /Playback v185/);
console.log('playback-from-edited-score-v185-regression: OK');
