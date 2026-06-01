# v187 — Full Palette Reliability Pack

Mục tiêu: palette nào hiện trong Score Studio phải có trạng thái thật và đường command an toàn, không còn kiểu bấm vào rồi áp dụng giả/sai lung tung.

## Thay đổi chính

- Thêm `src/composer/hybrid/HybridPaletteReliability.js` làm lớp preflight cho mọi palette tool.
- Mỗi palette tool có trạng thái rõ: `ready`, `partial`, hoặc `disabled`.
- `applyHybridComposerCommand` chặn tool không an toàn trước khi ghi vào score model.
- `ComposerPanel` hiển thị lỗi rõ nếu palette chưa đủ an toàn, không apply giả.
- `ComposerProfessionalPalette` hiển thị badge trạng thái cho từng tool.
- Notes, rests, clef, key, time, barline, repeat, dynamics, articulations, ornaments, noteheads, text, fingering, pedal/lines đều được map qua command schema an toàn.
- Layout/page/frame tools bị disabled cho đến khi có page layout editor riêng.

## Nguyên tắc v187

1. Tool chưa map thì không được áp dụng.
2. Tool cần note/rest target thì phải có selection hoặc event gần nhất.
3. Line tools được lưu thành line object thật, không render giả.
4. Partial tools phải báo rõ giới hạn, không giả vờ hoàn thiện.
5. Không thay layout tổng thể v177/v178.

## Test

```bash
npm run test:v187-palette-reliability
npm run test:v187-composer-suite
```
