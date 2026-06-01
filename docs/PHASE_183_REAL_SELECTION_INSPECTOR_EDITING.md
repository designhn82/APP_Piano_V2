# v183 — Real Selection + Inspector Editing

Mục tiêu của v183 là nối selection/inspector vào dữ liệu thật của Hybrid Composer, không chỉ sửa UI.

## Đã thêm

- `HYBRID_SELECTION_INSPECTOR_VERSION`
- `normalizeHybridSelection`
- `getHybridSelectedObject`
- `summarizeHybridSelection`
- `applyHybridSelectionEdit`
- `applyHybridSelectionDelete`

## Hành vi chính

- Click note/rest trên score chọn đúng event theo measure/staff/eventIndex/id.
- Inspector sửa trực tiếp pitch, duration, velocity, note/rest, accidental, dynamic, articulation, notehead, fingering, lyric, chord symbol, tie/slur/pedal flag.
- Inspector sửa structure của measure: clef, key signature, time signature, barline, repeats, ending, segno/coda/fine, system/page break.
- Delete trong inspector xóa đúng note/rest đang chọn bằng hybrid command.
- Export MusicXML đọc từ cùng state đã sửa.

## Không làm trong v183

- Không đổi layout tổng thể v177/v178.
- Không thêm panel debug mới.
- Không bật palette chưa an toàn thành fake command.
