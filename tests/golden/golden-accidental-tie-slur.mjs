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

let state = createGoldenState({ measures: 3, title: "Golden Accidental Tie Slur" });

// 5/6/7 accidental context + different voices.
state = addNote(state, { measureIndex: 0, staff: 1, pitch: 66, durationId: "quarter", voice: 1 }); // F#
state = addNote(state, { measureIndex: 0, staff: 1, pitch: 65, durationId: "quarter", voice: 1 }); // F natural
state = addNote(state, { measureIndex: 0, staff: 1, pitch: 66, durationId: "quarter", voice: 2 }); // F# voice 2
state = addRest(state, { measureIndex: 0, staff: 1, durationId: "quarter", voice: 2 });

// 8. tie in measure / 9. cross-measure tie / 10. slur.
state = addNote(state, { measureIndex: 1, staff: 1, pitch: 67, durationId: "half", notation: { tieStart: true, slurStart: true } });
state = addNote(state, { measureIndex: 1, staff: 1, pitch: 67, durationId: "half" });
state = addNote(state, { measureIndex: 2, staff: 1, pitch: 67, durationId: "quarter", notation: { slurStop: true } });

// Force event command path too.
state = applyTool(state, "lines.tie", { measureIndex: 1, staff: 1, eventIndex: 0, insertIndex: 1, pitch: 67 });
state = applyTool(state, "lines.slur", { measureIndex: 1, staff: 1, eventIndex: 0, insertIndex: 1, pitch: 67 });
state = applyTool(state, "accidentals.natural", { measureIndex: 0, staff: 1, eventIndex: 1, insertIndex: 2, pitch: 65 });

const { layout, summary } = summarizeLayout(state);
assertHealthyLayout(state, "golden-accidental-tie-slur");
assert(summary.accidentals >= 2, "expected accidentals", summary);
assert(summary.tieSlurs >= 1, "expected tie/slur paths", summary);

const tieSlurCount = layout.systems.flatMap((s) => s.measures).reduce((sum, m) => sum + (m.tieSlurs?.[1]?.length || 0) + (m.tieSlurs?.[2]?.length || 0), 0);
assert(tieSlurCount >= 1, "expected rendered tie/slur count", { tieSlurCount, summary });
assertXmlRoundTripStable(state, "golden-accidental-tie-slur XML");

writeSnapshot("golden-accidental-tie-slur", {
  summary,
  tieSlurCount,
  firstMeasureEvents: state.measures[0].events[1].map((e) => ({ pitches: e.pitches, voice: e.voice, notation: e.notation }))
});

console.log("golden-accidental-tie-slur: OK", { summary, tieSlurCount });
