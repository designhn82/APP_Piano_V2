import assert from 'node:assert/strict';
import { createBlankStaffComposerState } from '../src/composer/ComposerEngine.js';
import { applyHybridComposerCommand, buildHybridComposerUiHealth, composerUiPolishClassNames, HYBRID_COMPOSER_UI_POLISH_VERSION } from '../src/composer/hybrid/index.js';

let state = createBlankStaffComposerState({ title: 'V186 Polish', tempo: 90, measureCount: 2 });
let result = applyHybridComposerCommand(state, { type: 'note.insert', measureIndex: 0, staff: 1, pitch: 72, durationId: 'quarter', source: 'v186-test' });
assert.equal(result.ok, true);
state = result.state;
const health = buildHybridComposerUiHealth(state, { type: 'note', value: 'quarter' }, { measureIndex: 0, staff: 1, eventIndex: 0 });
assert.equal(health.version, HYBRID_COMPOSER_UI_POLISH_VERSION);
assert.equal(health.xml.ok, true);
assert.equal(health.playback.noteOnCount, 1);
assert.equal(health.selected, 'event');
assert.equal(health.badges.some((b) => /MusicXML OK/.test(b.label)), true);
assert.match(composerUiPolishClassNames({ workspaceMode: true }), /composer-ui-polish-v186/);
assert.match(composerUiPolishClassNames({ workspaceMode: true }), /workspace/);
console.log('professional-composer-ui-polish-v186-regression: OK');
