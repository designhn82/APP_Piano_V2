# v184–v186 Composer Milestone

## v184 — MusicXML Round-trip Verification
- Composer state is exported to MusicXML.
- The exported XML is parsed into a lightweight verification snapshot.
- Measure count, event count, note/rest count, pitch and duration are compared against the edited score.

## v185 — Playback From Edited Score
- Playback timeline is generated from the current edited Composer state, not from demo/static data.
- noteOn/noteOff, cursor events and waterfall events share the same edited-score timeline.

## v186 — Professional Composer UI Polish
- Keeps the v177/v178 layout.
- Adds a compact health bar only: MusicXML status, playback note count, selection state, palette readiness.
- No debug panels or layout-breaking side effects.
