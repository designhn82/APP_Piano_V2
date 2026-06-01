import {
  assert,
  createGoldenState,
  addNote,
  addRest,
  applyTool,
  assertHealthyLayout,
  assertXmlRoundTripStable,
  summarizeLayout,
  writeSnapshot
} from "./golden-notation-harness.mjs";

let state = createGoldenState({ measures: 4, title: "Golden Basic Notation" });

// 1. single notes / 2. chord-like close notes / 3. rest mixed into passage.
state = addNote(state, { measureIndex: 0, staff: 1, pitch: 60, durationId: "quarter" });
state = addNote(state, { measureIndex: 0, staff: 1, pitch: 62, durationId: "eighth" });
state = addNote(state, { measureIndex: 0, staff: 1, pitch: 64, durationId: "eighth" });
state = addRest(state, { measureIndex: 0, staff: 1, durationId: "quarter" });
state = addNote(state, { measureIndex: 0, staff: 1, pitch: 65, durationId: "quarter" });

// LH staff.
state = addNote(state, { measureIndex: 0, staff: 2, pitch: 48, durationId: "half" });
state = addRest(state, { measureIndex: 0, staff: 2, durationId: "half" });

// 11. dynamic, 12. articulation, 13. fingering
state = applyTool(state, "dynamics.mf", { measureIndex: 0, staff: 1, eventIndex: 0, insertIndex: 1, pitch: 60 });
state = applyTool(state, "articulations.staccato", { measureIndex: 0, staff: 1, eventIndex: 1, insertIndex: 2, pitch: 62 });
state = applyTool(state, "text.fingering", { measureIndex: 0, staff: 1, eventIndex: 2, insertIndex: 3, pitch: 64 });

// 17-19. clef/key/time changes.
state = applyTool(state, "clefs.F4", { measureIndex: 1, staff: 2, pitch: 48 });
state = applyTool(state, "key.fifths-1", { measureIndex: 1, staff: 1, pitch: 67 });
state = applyTool(state, "time.3/4", { measureIndex: 2, staff: 1, pitch: 67 });

// 15. repeat, 16. ending, layout break.
state = applyTool(state, "repeats.repeatStart", { measureIndex: 0, staff: 1 });
state = applyTool(state, "repeats.repeatEnd", { measureIndex: 1, staff: 1 });
state = applyTool(state, "repeats.ending", { measureIndex: 1, staff: 1 });
state = applyTool(state, "layout-breaks.systemBreak", { measureIndex: 2, staff: 1 });

const summary = assertHealthyLayout(state, "golden-basic-notation");
assert(summary.notes >= 5, "expected notes in summary", summary);
assert(summary.rests >= 2, "expected rests in summary", summary);
assert(summary.dynamics >= 1, "expected dynamic in summary", summary);
assert(summary.articulations >= 1, "expected articulation in summary", summary);
assertXmlRoundTripStable(state, "golden-basic-notation XML");

writeSnapshot("golden-basic-notation", {
  summary,
  structure0: state.measures[0].structure,
  structure1: state.measures[1].structure,
  layoutSummary: summarizeLayout(state).summary
});

console.log("golden-basic-notation: OK", summary);
