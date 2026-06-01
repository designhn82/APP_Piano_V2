# v189 — Editing Workflow Pro

Mục tiêu: làm các thao tác chỉnh sửa cơ bản của Score Studio trở thành workflow thật, không còn phụ thuộc vào các command cũ rời rạc.

## Đã thêm

- `src/composer/hybrid/HybridEditingWorkflow.js`
- `tests/editing-workflow-pro-v189-regression.mjs`
- Script `npm run test:v189-editing-workflow`
- Script `npm run test:v189-composer-suite`

## Chức năng chính

- Copy selection thật.
- Paste vào ô/staff đang chọn, tạo ID mới để không trùng object.
- Delete selection thật.
- Transpose selection lên/xuống bằng phím mũi tên.
- Nudge tick trái/phải bằng phím mũi tên.
- Change duration theo batch command.
- Box selection theo measure/staff/pitch/tick.
- Duplicate measure.
- Clear measure theo staff hoặc cả hai staff.
- Insert measure before/after.
- Delete measure và tự đánh lại số ô nhịp.
- Undo/redo vẫn đi qua history hiện tại của ComposerPanel.

## Nguyên tắc

- Không đổi layout v177/v178.
- Không thêm panel debug lớn.
- Không tạo symbol giả.
- Mọi object paste/duplicate đều sinh ID mới.
- Editing workflow làm việc trên Composer State / Hybrid Model hiện tại để MusicXML export và playback tiếp tục đọc cùng dữ liệu.

## Phím tắt đã nối lại

- Ctrl/Cmd+C: copy selection.
- Ctrl/Cmd+V: paste selection.
- Delete/Backspace: xóa selection.
- Arrow Up/Down: transpose selection.
- Shift + Arrow Up/Down: transpose octave.
- Arrow Left/Right: nudge tick.

## Giới hạn còn lại

- Multi-select UI bằng box drag thực tế chưa mở đầy đủ trên canvas; core box-selection đã có cho mốc sau.
- Copy/paste hiện tập trung vào event note/rest; direction/line object sẽ làm ở mốc nâng cao hơn.
