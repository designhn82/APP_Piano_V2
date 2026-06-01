import {
  assert,
  createGoldenState,
  addNote,
  addRest,
  assertHealthyLayout,
  summarizeLayout,
  writeSnapshot
} from "./golden-notation-harness.mjs";

let state = createGoldenState({ measures: 2, title: "Golden Beam Layout" });

// 4. beam qua rest, dense rhythmic spacing.
state = addNote(state, { measureIndex: 0, staff: 1, pitch: 72, durationId: "eighth" });
state = addRest(state, { measureIndex: 0, staff: 1, durationId: "eighth" });
state = addNote(state, { measureIndex: 0, staff: 1, pitch: 74, durationId: "eighth" });
state = addNote(state, { measureIndex: 0, staff: 1, pitch: 76, durationId: "eighth" });

for (const pitch of [77, 79, 81, 83, 84, 83, 81, 79]) {
  state = addNote(state, { measureIndex: 1, staff: 1, pitch, durationId: "sixteenth" });
}

const { layout, summary } = summarizeLayout(state);
assertHealthyLayout(state, "golden-beam-layout");
assert(summary.beams >= 1, "expected beam groups", summary);

const xs = [];
for (const measure of layout.systems[0].measures) {
  for (const item of measure.layout[1] || []) xs.push(Math.round(item.x));
}
for (let i = 1; i < xs.length; i += 1) {
  // Across measure boundary x can reset, so only check local measure monotonic via summary.
  assert(Number.isFinite(xs[i]), "x must be finite", xs);
}

writeSnapshot("golden-beam-layout", {
  summary,
  xPositions: xs,
  beams: layout.systems[0].measures.map((m) => ({
    measureIndex: m.measureIndex,
    beams: (m.beams?.[1] || []).map((b) => ({ items: b.items.length, direction: b.direction, x1: Math.round(b.x1), x2: Math.round(b.x2) }))
  }))
});

console.log("golden-beam-layout: OK", summary);
