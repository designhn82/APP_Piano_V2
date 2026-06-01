// src/ui/VietnameseSongbookPanel.jsx
// v29: Dedicated Vietnamese songbook dashboard. It is intentionally separated from core course UI.

import React, { useMemo, useState } from 'react';
import {
  VIETNAMESE_SONG_CATALOG,
  VIETNAMESE_SONGBOOK_CATEGORIES,
  getVietnameseSongbookStats
} from '../content/songbooks/vietnameseSongCourseAdapter.js';

function categoryLabel(id) {
  return VIETNAMESE_SONGBOOK_CATEGORIES[id]?.label || id || 'Khác';
}

export default function VietnameseSongbookPanel({
  compact = false,
  onSelectLesson = () => {},
  onPreviewLesson = () => {},
  onStartLesson = () => {},
  previewingLessonId = null,
  previewPlaying = false
}) {
  const [open, setOpen] = useState(!compact);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [level, setLevel] = useState('all');
  const stats = useMemo(() => getVietnameseSongbookStats(), []);
  const categories = useMemo(() => ['all', ...stats.categories.map((x) => x.id)], [stats]);
  const levels = useMemo(() => ['all', ...Array.from(new Set(VIETNAMESE_SONG_CATALOG.map((x) => x.songbook?.level || 1))).sort((a, b) => a - b)], []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return VIETNAMESE_SONG_CATALOG.filter((lesson) => {
      const text = `${lesson.title} ${lesson.goal} ${lesson.songbook?.tags?.join(' ') || ''}`.toLowerCase();
      const okQ = !q || text.includes(q);
      const okCat = category === 'all' || lesson.songbook?.category === category;
      const okLevel = level === 'all' || String(lesson.songbook?.level || 1) === String(level);
      return okQ && okCat && okLevel;
    });
  }, [query, category, level]);

  return (
    <section className="academy-panel-card vietnamese-songbook-panel">
      <button type="button" className="academy-collapse-head" onClick={() => setOpen((x) => !x)}>
        <b>{open ? '▾' : '▸'} 🇻🇳 Vietnamese Folk & School Songbook v31</b>
        <span>{stats.totalSongs} bài hoàn chỉnh · rights-safe</span>
      </button>

      {open && (
        <div className="academy-collapse-body">
          <div className="mini-status">
            Kho bài Việt Nam đã được tách khỏi core curriculum. Các bài built-in là <b>bài nguyên tác hoàn chỉnh</b> tạo cho app, không giả làm bản chép ca khúc bản quyền. Muốn thêm ca khúc bản quyền, hãy import MusicXML/MIDI bạn có quyền sử dụng trong tab Import/Thư viện.
          </div>

          <div className="vietnamese-songbook-stats">
            {stats.categories.map((cat) => (
              <div key={cat.id} className="vietnamese-songbook-stat">
                <b>{cat.count}</b>
                <span>{cat.label}</span>
                <small>Level {cat.levels.join(', ')}</small>
              </div>
            ))}
          </div>

          <div className="songbook-filter-grid">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm bài Việt Nam..." />
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((id) => <option key={id} value={id}>{id === 'all' ? 'Tất cả nhóm' : categoryLabel(id)}</option>)}
            </select>
            <select value={level} onChange={(e) => setLevel(e.target.value)}>
              {levels.map((x) => <option key={x} value={x}>{x === 'all' ? 'Tất cả level' : `Level ${x}`}</option>)}
            </select>
          </div>

          <div className="mini-status">Đang hiển thị {filtered.length}/{stats.totalSongs} bài · {stats.fullPieces} bài đầy đủs · {stats.clearedBuiltIns} bài được phép ship built-in. Các bài này cũng đã nằm trong Course Map/Coach/Academy chung.</div>

          <div className="vietnamese-songbook-list">
            {filtered.slice(0, compact ? 16 : 80).map((lesson) => (
              <div key={lesson.id} className="vietnamese-songbook-row">
                <button className="library-title" onClick={() => onSelectLesson(lesson)}>
                  <b>{lesson.title}</b>
                  <span>{categoryLabel(lesson.songbook?.category)} · Level {lesson.songbook?.level} · {lesson.songbook?.arrangementType} · {lesson.songbook?.isFullPiece ? 'bài đầy đủ' : 'study'} · {lesson.songbook?.rightsStatus || 'chưa rõ quyền'}</span>
                </button>
                <div className="songbook-row-actions">
                  <button className={previewingLessonId === lesson.id && previewPlaying ? "active-btn" : ""} onClick={() => onPreviewLesson(lesson)}>{previewingLessonId === lesson.id && previewPlaying ? "■ Dừng" : "🔊 Nghe"}</button>
                  <button className="course-start-btn" onClick={() => onStartLesson(lesson)}>Luyện</button>
                </div>
              </div>
            ))}
          </div>

          <div className="midi-debug-pass">
            Quy tắc bản quyền: không nhúng sẵn bản chép nguyên ca khúc còn bản quyền. Full score bản quyền chỉ nên được thêm qua import khi người dùng có quyền sử dụng hoặc dự án đã mua/có giấy phép.
          </div>
        </div>
      )}
    </section>
  );
}
