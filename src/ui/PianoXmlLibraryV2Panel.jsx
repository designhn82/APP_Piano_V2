// src/ui/PianoXmlLibraryV2Panel.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { loadScoreSource } from "../sources/ScoreSourceAdapter.js";
import {
  savePianoXmlScore,
  listPianoXmlScores,
  groupScores,
  getPianoXmlScore,
  deletePianoXmlScore,
  downloadPianoXmlScore,
  readXmlLikeFile,
  isMusicXmlText
} from "../library/PianoXmlLibraryV2DB.js";

function PianoXmlLibraryV2Panel({ onLoadXml = () => {}, onStop = () => {}, onLog = () => {} }) {
  const fileRef = useRef(null);
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualXml, setManualXml] = useState("");
  const [message, setMessage] = useState("Thư viện IndexedDB sẵn sàng.");
  const [openGroups, setOpenGroups] = useState(() => new Set(["A", "B", "C", "M", "R"]));

  async function refresh() { setItems(await listPianoXmlScores()); }
  useEffect(() => { refresh().catch((e) => setMessage(`Lỗi đọc thư viện: ${e.message || e}`)); }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((x) => String(x.title || "").toLowerCase().includes(q));
  }, [items, query]);

  const groups = useMemo(() => groupScores(filtered), [filtered]);

  function toggleGroup(key) {
    setOpenGroups((old) => {
      const next = new Set(old);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function importFiles(files) {
    const list = Array.from(files || []);
    if (!list.length) return;

    let saved = 0;
    let duplicates = 0;
    const errors = [];

    for (const file of list) {
      try {
        let title = file.name;
        let xml = "";
        let source = "file";

        if (/\.(mid|midi)$/i.test(file.name || "")) {
          const converted = await loadScoreSource(file, { splitPoint: 60 });
          title = converted.title || file.name.replace(/\.(mid|midi)$/i, ".musicxml");
          xml = converted.xml || "";
          source = "midi-converted";
          onLog?.(`PIANO XML LIB MIDI IMPORT: ${file.name} → ${title}`);
        } else {
          const read = await readXmlLikeFile(file);
          if (read.warning) { errors.push(read.warning); continue; }
          title = read.title;
          xml = read.xml;
        }

        if (!isMusicXmlText(xml)) throw new Error("Không tạo được MusicXML hợp lệ từ file này");
        const item = await savePianoXmlScore({ title, xml, source });
        if (item.duplicate) duplicates += 1;
        else saved += 1;
      } catch (e) {
        errors.push(`${file.name}: ${e.message || e}`);
      }
    }

    await refresh();
    setMessage(`Nhập ${list.length} file XML/MIDI: lưu mới ${saved}, trùng ${duplicates}, lỗi ${errors.length}. ${errors[0] || ""}`);
    onLog?.(`PIANO XML IMPORT: total=${list.length} saved=${saved} dup=${duplicates} errors=${errors.length}`);
  }

  async function saveManual() {
    try {
      if (!isMusicXmlText(manualXml)) return setMessage("XML dán vào chưa phải MusicXML hợp lệ.");
      const saved = await savePianoXmlScore({ title: manualTitle || `manual-${new Date().toISOString().slice(0, 10)}.xml`, xml: manualXml, source: "manual" });
      setManualTitle("");
      setManualXml("");
      await refresh();
      setMessage(saved.duplicate ? `Bản này đã có trong thư viện: ${saved.title}` : `Đã lưu: ${saved.title}`);
    } catch (e) {
      setMessage(`Lỗi lưu XML: ${e.message || e}`);
    }
  }

  async function load(id, options = {}) {
    const item = await getPianoXmlScore(id);
    if (!item) return;
    onLoadXml({ xml: item.xml, title: item.title, item, autoPlay: Boolean(options.autoPlay) });
    setMessage(options.autoPlay ? `Đã nạp và phát: ${item.title}` : `Đã nạp: ${item.title}`);
  }

  async function remove(id) {
    await deletePianoXmlScore(id);
    await refresh();
    setMessage("Đã xóa bản nhạc.");
  }

  return (
    <div className="piano-xml-v2-panel">
      <div className="piano-xml-v2-head">
        <b>🎼 Thư viện XML/MIDI Piano</b>
        <span>{items.length} bản</span>
      </div>

      <div className="piano-xml-v2-actions">
        <button className="premium-important-btn" type="button" onClick={() => fileRef.current?.click()}>Nhập XML/MIDI</button>
        <button type="button" onClick={() => { setOpenGroups(new Set(groups.map(([k]) => k))); }}>Mở tất cả</button>
        <button type="button" onClick={() => setOpenGroups(new Set())}>Thu gọn</button>
      </div>

      <input ref={fileRef} type="file" multiple accept=".xml,.musicxml,.mxl,.mid,.midi,text/xml,application/xml,audio/midi,audio/x-midi" style={{ display: "none" }} onChange={(e) => importFiles(e.target.files)} />
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm bản nhạc XML/MIDI trong thư viện..." />

      <details className="piano-xml-v2-paste">
        <summary>Dán XML thủ công</summary>
        <input value={manualTitle} onChange={(e) => setManualTitle(e.target.value)} placeholder="Tên bản nhạc..." />
        <textarea value={manualXml} onChange={(e) => setManualXml(e.target.value)} placeholder="Dán MusicXML..." rows={3} />
        <button className="premium-important-btn" type="button" onClick={saveManual}>Lưu XML dán</button>
      </details>

      <div className="mini-status">{message}</div>

      <div className="piano-xml-v2-groups">
        {groups.length === 0 && <div className="mini-status">Chưa có bản nhạc phù hợp.</div>}
        {groups.map(([key, list]) => (
          <div className="piano-xml-v2-group" key={key}>
            <button className="piano-xml-v2-group-head" type="button" onClick={() => toggleGroup(key)}>
              <span>{openGroups.has(key) ? "▾" : "▸"} {key}</span>
              <span>{list.length}</span>
            </button>

            {openGroups.has(key) && (
              <div className="piano-xml-v2-list">
                {list.map((item) => (
                  <div className="piano-xml-v2-item" key={item.id}>
                    <div className="piano-xml-v2-title">
                      <b>{item.title}</b>
                      <small>{Math.round((item.size || 0) / 1024)} KB</small>
                    </div>
                    <div className="piano-xml-v2-item-actions">
                      <button className="xml-mini-play" type="button" onClick={() => load(item.id, { autoPlay: true })}>Phát</button>
                      <button className="xml-mini-load" type="button" onClick={() => load(item.id)}>Nạp</button>
                      <button className="xml-mini-download" type="button" onClick={() => downloadPianoXmlScore(item)}>Tải</button>
                      <button className="xml-mini-stop" type="button" onClick={() => onStop?.()}>Dừng</button>
                      <button className="xml-mini-delete" type="button" onClick={() => remove(item.id)}>Xóa</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default React.memo(PianoXmlLibraryV2Panel);
