# Phase v181 — Hybrid Visible Command Path

Mục tiêu: sửa lỗi v180 chỉ thêm hybrid engine nhưng chưa nối vào thao tác thật của Score Studio.

Thay đổi chính:

- Giữ nguyên UI v177/v178.
- Không thêm panel/debug mới.
- Note/rest từ toolbar, click trực tiếp trên khuông và palette drop giờ đi qua `applyHybridComposerCommand`.
- Nốt/nghỉ mới sinh ra có metadata `hybrid.version/source` để phân biệt với đường legacy.
- Chặn nhập thừa phách bằng `validateHybridComposerState` / measure capacity.
- MusicXML export đọc cùng state vừa được nhập bằng hybrid command.

Phạm vi cố ý chưa làm trong v181:

- Chưa chuyển toàn bộ palette nâng cao sang hybrid.
- Chưa thay renderer chính bằng Verovio SVG trong UI.
- Chưa thay inspector nâng cao.

Tiêu chuẩn nghiệm thu v181:

1. Chọn note/rest palette hoặc toolbar.
2. Click khuông.
3. State có event mới đi qua hybrid command.
4. Score render lại vì vẫn dùng state chung.
5. Export MusicXML chứa note/rest mới.
