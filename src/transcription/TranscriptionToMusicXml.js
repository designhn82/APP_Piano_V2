function pitchToXml(midi) {
  const steps = ["C", "C", "D", "D", "E", "F", "F", "G", "G", "A", "A", "B"];
  const alters = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
  const pc = ((Number(midi) % 12) + 12) % 12;
  return { step: steps[pc], alter: alters[pc], octave: Math.floor(Number(midi) / 12) - 1 };
}

function durationType(durationTicks) {
  const d = Number(durationTicks || 480);
  if (d >= 1920) return "whole";
  if (d >= 960) return "half";
  if (d >= 480) return "quarter";
  if (d >= 240) return "eighth";
  if (d >= 120) return "16th";
  return "32nd";
}

function noteXml(ev, pitch, chord = false) {
  const p = pitchToXml(pitch);
  return `<note>${chord ? "<chord/>" : ""}<pitch><step>${p.step}</step>${p.alter ? `<alter>${p.alter}</alter>` : ""}<octave>${p.octave}</octave></pitch><duration>${Math.max(1, Math.round((ev.durationTicks || 480) / 120))}</duration><voice>${ev.voice || 1}</voice><type>${durationType(ev.durationTicks)}</type><staff>${ev.staff || 1}</staff></note>`;
}

export function transcriptionDraftToMusicXml(draft = {}) {
  const divisions = 4;
  const [beats = "4", beatType = "4"] = String(draft.timeSignature || "4/4").split("/");
  const measureTicks = Number(beats) * (1920 / Math.max(1, Number(beatType)));
  const events = [...(draft.noteEvents || [])].sort((a, b) => a.startTick - b.startTick || (a.staff || 1) - (b.staff || 1));
  const measures = new Map();
  for (const ev of events) {
    const idx = Math.floor(Number(ev.startTick || 0) / measureTicks) + 1;
    if (!measures.has(idx)) measures.set(idx, []);
    measures.get(idx).push(ev);
  }
  const totalMeasures = Math.max(1, ...measures.keys());
  const measureXml = [];
  for (let m = 1; m <= totalMeasures; m += 1) {
    const body = [];
    if (m === 1) {
      body.push(`<attributes><divisions>${divisions}</divisions><key><fifths>0</fifths></key><time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>`);
      body.push(`<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${draft.tempo || 90}</per-minute></metronome></direction-type><sound tempo="${draft.tempo || 90}"/></direction>`);
    }
    const measureEvents = measures.get(m) || [];
    for (const ev of measureEvents) {
      const pitches = Array.isArray(ev.pitches) && ev.pitches.length ? ev.pitches : [60];
      pitches.forEach((pitch, i) => body.push(noteXml(ev, pitch, i > 0)));
    }
    if (!measureEvents.length) body.push(`<note><rest/><duration>${Math.round(measureTicks / 120)}</duration><voice>1</voice><type>whole</type><staff>1</staff></note>`);
    measureXml.push(`<measure number="${m}">${body.join("")}</measure>`);
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="3.1"><work><work-title>${escapeXml(draft.title || "Audio transcription draft")}</work-title></work><part-list><score-part id="P1"><part-name>Piano</part-name><score-instrument id="P1-I1"><instrument-name>Piano</instrument-name></score-instrument><midi-instrument id="P1-I1"><midi-channel>1</midi-channel><midi-program>1</midi-program></midi-instrument></score-part></part-list><part id="P1">${measureXml.join("")}</part></score-partwise>`;
}

function escapeXml(value) {
  return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function downloadTranscriptionMusicXml(draft = {}) {
  const xml = transcriptionDraftToMusicXml(draft);
  const blob = new Blob([xml], { type: "application/vnd.recordare.musicxml+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(draft.title || "audio-transcription").replace(/[^a-z0-9_-]+/gi, "_")}.musicxml`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  return xml;
}
