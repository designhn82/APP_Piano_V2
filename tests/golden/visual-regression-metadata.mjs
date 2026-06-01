import fs from "node:fs";
import path from "node:path";
import {
  createGoldenState,
  addNote,
  addRest,
  applyTool,
  assert,
  summarizeLayout,
  writeSnapshot
} from "./golden-notation-harness.mjs";

let state = createGoldenState({ measures: 4, title: "Visual Regression Metadata" });

const passage = [
  [60, "quarter"], [62, "eighth"], [64, "eighth"], [65, "sixteenth"], [67, "sixteenth"],
  [69, "eighth"], [71, "eighth"], [72, "quarter"]
];

for (const [pitch, durationId] of passage) {
  state = addNote(state, { measureIndex: 0, staff: 1, pitch, durationId });
}
state = addRest(state, { measureIndex: 0, staff: 1, durationId: "quarter" });

state = addNote(state, { measureIndex: 1, staff: 1, pitch: 66, durationId: "quarter" });
state = addNote(state, { measureIndex: 1, staff: 1, pitch: 65, durationId: "quarter" });
state = addNote(state, { measureIndex: 1, staff: 1, pitch: 68, durationId: "quarter" });
state = addNote(state, { measureIndex: 1, staff: 1, pitch: 67, durationId: "quarter" });

state = addNote(state, { measureIndex: 2, staff: 2, pitch: 48, durationId: "half", notation: { pedalStart: true } });
state = addRest(state, { measureIndex: 2, staff: 2, durationId: "quarter" });
state = addNote(state, { measureIndex: 2, staff: 2, pitch: 52, durationId: "quarter", notation: { pedalStop: true } });

state = applyTool(state, "dynamics.f", { measureIndex: 0, staff: 1, eventIndex: 0, pitch: 60 });
state = applyTool(state, "articulations.accent", { measureIndex: 0, staff: 1, eventIndex: 1, pitch: 62 });
state = applyTool(state, "pedal-pro.pedalLine", { measureIndex: 2, staff: 2, eventIndex: null, beatRatio: 0.25, pitch: 48 });
state = applyTool(state, "tempo-pro.tempo-90", { measureIndex: 0, staff: 1, eventIndex: null, beatRatio: 0, pitch: 60 });

const { layout, summary } = summarizeLayout(state);
assert(summary.bboxOk, "visual metadata bbox invalid", summary);
assert(summary.monotonicOk, "visual metadata x monotonic invalid", summary);

const metadata = {
  summary,
  systems: layout.systems.map((system) => ({
    index: system.index,
    measures: system.measures.map((measure) => ({
      measureIndex: measure.measureIndex,
      staff1: (measure.layout[1] || []).map((item) => ({
        x: Math.round(item.x),
        y: Math.round(item.y),
        bbox: item.bbox ? {
          x1: Math.round(item.bbox.x1),
          y1: Math.round(item.bbox.y1),
          x2: Math.round(item.bbox.x2),
          y2: Math.round(item.bbox.y2)
        } : null,
        heads: (item.heads || []).map((h) => ({ midi: h.midi, x: Math.round(h.noteX), y: Math.round(h.y), accidental: h.accidental || "" })),
        dots: (item.dots || []).length,
        rest: Boolean(item.ev?.rest),
        duration: item.ev?.durationId
      })),
      staff2: (measure.layout[2] || []).map((item) => ({
        x: Math.round(item.x),
        y: Math.round(item.y),
        rest: Boolean(item.ev?.rest),
        duration: item.ev?.durationId
      })),
      beams1: (measure.beams?.[1] || []).length,
      ties1: (measure.tieSlurs?.[1] || []).length,
      directions: measure.measure?.structure?.paletteDirections?.length || 0
    }))
  }))
};

assert(metadata.systems[0].measures[0].staff1.length >= 4, "visual metadata missing note rows", metadata);
assert(metadata.systems[0].measures.some((m) => m.directions > 0), "visual metadata missing palette direction", metadata);

const snapshotPath = writeSnapshot("visual-regression-metadata", metadata);
const snapshot = JSON.parse(fs.readFileSync(path.resolve(snapshotPath), "utf8"));
assert(snapshot.summary.notes === metadata.summary.notes, "snapshot write/read mismatch", snapshot.summary);

console.log("visual-regression-metadata: OK", {
  notes: metadata.summary.notes,
  rests: metadata.summary.rests,
  snapshot: path.relative(process.cwd(), snapshotPath)
});
