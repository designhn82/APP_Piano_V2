@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo =======================================
echo Piano Engine / Score Studio v191 Clean
echo MusicXML Import/Export Professional Verification
echo =======================================
where node >nul 2>nul
if errorlevel 1 (
  echo [LOI] Chua cai Node.js. Hay cai Node.js LTS truoc.
  pause
  exit /b 1
)
if not exist node_modules (
  echo [1/4] Dang cai npm packages...
  call npm install
  if errorlevel 1 pause & exit /b 1
)
echo [2/4] Test v191 composer suite...
call npm run test:v191-clean-suite
if errorlevel 1 pause & exit /b 1
echo [3/4] Build...
call npm run build
if errorlevel 1 pause & exit /b 1
echo [4/4] Mo trinh duyet...
start http://localhost:5173/
echo Dang chay dev server. Dung Ctrl+C de thoat.
call npm run dev
pause
