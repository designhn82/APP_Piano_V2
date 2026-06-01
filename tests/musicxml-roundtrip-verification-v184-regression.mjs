import assert from 'node:assert/strict';
import { createBlankStaffComposerState } from '../src/composer/ComposerEngine.js';
import { applyHybridComposerCommand, verifyHybridMusicXmlRoundTrip, HYBRID_MUSICXML_ROUNDTRIP_VERSION } from '../src/composer/hybrid/index.js';

let state = createBlankStaffComposerState({ title: 'V184 RoundTrip', tempo: 96, measureCount: 2 });
let r = applyHybridComposerCommand(state, { type: 'note.insert', measureIndex: 0, staff: 1, pitch: 60, durationId: 'quarter', source: 'v184-test-c4' });
assert.equal(r.ok, true); state = r.state;
r = applyHybridComposerCommand(state, { type: 'note.insert', measureIndex: 0, staff: 1, pitch: 64, durationId: 'quarter', notation: { dynamic: 'mf', articulation: 'staccato', lyric: 'la' }, source: 'v184-test-e4' });
assert.equal(r.ok, true); state = r.state;
r = applyHybridComposerCommand(state, { type: 'rest.insert', measureIndex: 0, staff: 2, durationId: 'half', source: 'v184-test-rest' });
assert.equal(r.ok, true); state = r.state;
r = applyHybridComposerCommand(state, { type: 'note.insert', measureIndex: 1, staff: 2, pitch: 48, durationId: 'whole', source: 'v184-test-c3' });
assert.equal(r.ok, true); state = r.state;

const report = verifyHybridMusicXmlRoundTrip(state);
assert.equal(report.version, HYBRID_MUSICXML_ROUNDTRIP_VERSION);
assert.equal(report.ok, true, JSON.stringify(report.issues, null, 2));
assert.equal(report.source.measureCount, report.parsed.measureCount);
assert.equal(report.source.noteCount, report.parsed.noteCount);
assert.equal(report.source.restCount, report.parsed.restCount);
assert.equal(report.parsed.events.some((e) => e.pitches?.includes(60)), true);
assert.equal(report.parsed.events.some((e) => e.rest), true);
assert.match(report.summary, /Round-trip v184 OK/);
console.log('musicxml-roundtrip-verification-v184-regression: OK');
