@echo off
echo Cleaning Vite/build cache...
rmdir /s /q node_modules\.vite 2>nul
rmdir /s /q dist 2>nul
rmdir /s /q .vite 2>nul
echo Done. Now run: npm install && npm run dev
