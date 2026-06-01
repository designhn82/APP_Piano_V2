/**
 * ReportExporter.js
 * ------------------------------------------------------------
 * Export practice reports as JSON / CSV / HTML.
 */

function download(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function exportReportJson(report) {
  download(`practice_report_${Date.now()}.json`, JSON.stringify(report, null, 2), "application/json");
}

export function exportReportCsv(report) {
  const rows = [
    ["field", "value"],
    ["scoreTitle", report.scoreTitle || ""],
    ["generatedAt", report.generatedAt || ""],
    ["durationSeconds", report.durationSeconds || 0],
    ["accuracy", report.score?.accuracy ?? 0],
    ["correct", report.score?.correct ?? 0],
    ["wrong", report.score?.wrong ?? 0],
    ["bestStreak", report.score?.bestStreak ?? 0],
    ["early", report.score?.early ?? 0],
    ["late", report.score?.late ?? 0],
    ["onTime", report.score?.onTime ?? 0],
    ["missingChord", report.score?.missingChord ?? 0]
  ];

  const csv = rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n");
  download(`practice_report_${Date.now()}.csv`, csv, "text/csv");
}

export function exportReportHtml(report) {
  const wrongNotes = (report.topWrongNotes || []).map((x) => `<li>${x.key}: ${x.count}</li>`).join("");
  const wrongMeasures = (report.topWrongMeasures || []).map((x) => `<li>Measure ${x.key}: ${x.count}</li>`).join("");

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Practice Report</title>
<style>
body{font-family:Arial,sans-serif;padding:24px;line-height:1.5}
.card{border:1px solid #ddd;border-radius:12px;padding:16px;margin:12px 0}
.score{font-size:42px;font-weight:700}
</style>
</head>
<body>
<h1>Practice Report</h1>
<div class="card">
<div><b>Score:</b> ${report.scoreTitle || "Untitled"}</div>
<div><b>Generated:</b> ${report.generatedAt || ""}</div>
<div><b>Duration:</b> ${report.durationSeconds || 0}s</div>
<div class="score">${report.score?.accuracy ?? 0}%</div>
</div>
<div class="card">
<h2>Summary</h2>
<ul>
<li>Correct: ${report.score?.correct ?? 0}</li>
<li>Wrong: ${report.score?.wrong ?? 0}</li>
<li>Best streak: ${report.score?.bestStreak ?? 0}</li>
<li>Early: ${report.score?.early ?? 0}</li>
<li>Late: ${report.score?.late ?? 0}</li>
<li>Missing chord: ${report.score?.missingChord ?? 0}</li>
</ul>
</div>
<div class="card">
<h2>Top wrong notes</h2>
<ul>${wrongNotes}</ul>
</div>
<div class="card">
<h2>Top wrong measures</h2>
<ul>${wrongMeasures}</ul>
</div>
</body>
</html>`;

  download(`practice_report_${Date.now()}.html`, html, "text/html");
}
