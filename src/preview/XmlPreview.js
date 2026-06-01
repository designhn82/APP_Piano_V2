/**
 * XmlPreview.js
 * ------------------------------------------------------------
 * Lightweight MusicXML preview metadata.
 */

export function buildXmlPreview(xmlText = "", filename = "") {
  const safe = {
    title: filename || "Untitled",
    composer: "",
    subtitle: "",
    parts: [],
    measures: 0,
    timeSignatures: [],
    keySignatures: [],
    tempos: []
  };

  try {
    const doc = new DOMParser().parseFromString(xmlText, "application/xml");
    if (doc.querySelector("parsererror")) return safe;

    const text = (sel) => doc.querySelector(sel)?.textContent?.trim() || "";
    safe.title = text("movement-title") || text("work > work-title") || filename || "Untitled";

    safe.composer = Array.from(doc.querySelectorAll("creator"))
      .find((x) => (x.getAttribute("type") || "").toLowerCase() === "composer")
      ?.textContent?.trim() || "";

    safe.parts = Array.from(doc.querySelectorAll("score-part")).map((p) => ({
      id: p.getAttribute("id") || "",
      name: p.querySelector("part-name")?.textContent?.trim() || ""
    }));

    safe.measures = doc.querySelectorAll("measure").length;

    safe.timeSignatures = Array.from(doc.querySelectorAll("attributes time")).map((t) => ({
      beats: t.querySelector("beats")?.textContent?.trim() || "",
      beatType: t.querySelector("beat-type")?.textContent?.trim() || ""
    })).filter((x, i, arr) => i === 0 || JSON.stringify(x) !== JSON.stringify(arr[i - 1]));

    safe.keySignatures = Array.from(doc.querySelectorAll("attributes key fifths")).map((k) => k.textContent?.trim()).filter(Boolean);

    safe.tempos = Array.from(doc.querySelectorAll("sound[tempo]")).map((s) => Number(s.getAttribute("tempo"))).filter(Number.isFinite);
  } catch {}

  return safe;
}
