@echo off
chcp 65001 >nul
title JNZ: Journey Nexus Zenith - Game Server
cd /d "%~dp0"

echo ============================================================
echo        JNZ: JOURNEY NEXUS ZENITH - PORTABLE LAUNCHER
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] ไม่พบ Node.js ในเครื่องนี้!
    echo กรุณาติดตั้ง Node.js (LTS) จาก https://nodejs.org/ แล้วลองเปิดใหม่อีกครั้ง
    echo.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [1/3] กำลังติดตั้งไลบรารีที่จำเป็น (ครั้งแรกครั้งเดียว)...
    call npm install
    if errorlevel 1 (
        echo [ERROR] ติดตั้งแพ็กเกจไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ต
        pause
        exit /b 1
    )
)

if not exist "dist\index.html" (
    echo [2/3] กำลังสร้างไฟล์เกม (Build)...
    call npm run build
    if errorlevel 1 (
        echo [ERROR] Build เกมไม่สำเร็จ
        pause
        exit /b 1
    )
)

echo [3/3] กำลังเปิดเซิร์ฟเวอร์เกม JNZ: Journey Nexus Zenith...
echo.
echo   - เปิดเล่นบนเครื่องนี้ : http://localhost:4173
echo   - เครื่องอื่นในวง Wi-Fi เดียวกันสามารถเข้าผ่านลิงก์ Network ด้านล่างได้
echo   - ห้ามปิดหน้าต่างนี้ขณะเล่นเกม (กด Ctrl+C หรือปิดหน้าต่างเพื่อหยุดเซิร์ฟเวอร์)
echo ============================================================
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:4173"
call npx vite preview --host --port 4173
pause
