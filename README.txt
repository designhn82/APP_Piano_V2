Piano v191.1 Clean Hotfix
=========================

Cach chay:
1. Giai nen zip.
2. Mo terminal trong thu muc piano_v177_pro.
3. Chay:

   npm install
   npm run test:v191-clean-suite
   npm run dev

Build release:

   npm run build

Ban nay da lam sach package.json va cac test/doc cu khong con duoc dung.
Loi test v177 interaction doi version = v177 da duoc sua de chap nhan nen v178 hien tai.

Neu Verovio chua san sang, app se dung fallback SVG renderer de khong lam chet Vite dev server.
