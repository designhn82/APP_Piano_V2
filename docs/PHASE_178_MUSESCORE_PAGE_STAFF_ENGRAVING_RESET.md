# Phase 178 — MuseScore Page Staff Engraving Reset

## Mục tiêu

Đưa Composer score canvas về cảm giác trang trắng giống MuseScore hơn, giảm chất debug/compact của các bản trước.

## Thay đổi chính

- Thêm `src/composer/ComposerMuseScorePageStaffLayout.js` làm engine layout thuần cho trang trắng, grand staff opening, brace/bracket, nhãn `Pno.` và vùng notation thật.
- Nâng `ComposerEngravingEngine` lên v178, tăng vùng mở đầu dòng, staff rộng hơn, page system cao hơn.
- Mỗi measure có thêm `notationX0`, `notationX1`, `notationWidth`, `notationInset` để nốt trong ô nhịp đầu không chen vào khóa/nhịp/hóa biểu.
- `ComposerStaffInteractionGeometry` dùng vùng notation thật khi tính `beatRatio`, `measureX`, `measureWidth`, giúp preview/drop/apply không lệch ở ô nhịp đầu.
- `ComposerScoreStructureRenderer` thêm `StructureGrandStaffOpening` để vẽ brace, bracket, opening barline, nhãn piano và khóa đầu dòng lớn.
- CSS v178 tạo nền trang trắng, khuông chuyên nghiệp hơn và khóa đầu dòng to hơn.

## Test

- `npm run test:v178-page-staff`
- `npm run test:v177-score-interaction`
- `npm run test:v176-interaction-complete`
- `npm run test:professional-final`
- `npm run build`
