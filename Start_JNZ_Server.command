#!/bin/bash
cd "$(dirname "$0")"

echo "============================================================"
echo "       JNZ: JOURNEY NEXUS ZENITH - macOS LAUNCHER"
echo "============================================================"
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] ไม่พบ Node.js ในเครื่อง Mac นี้!"
  echo "กรุณาติดตั้ง Node.js (LTS) จาก https://nodejs.org/ แล้วลองเปิดใหม่อีกครั้ง"
  read -p "กด Enter เพื่อปิด..."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "[1/3] กำลังติดตั้งไลบรารีที่จำเป็น (ครั้งแรกครั้งเดียว)..."
  npm install || { read -p "ติดตั้งไม่สำเร็จ กด Enter เพื่อปิด..."; exit 1; }
fi

if [ ! -f "dist/index.html" ]; then
  echo "[2/3] กำลังสร้างไฟล์เกม (Build)..."
  npm run build || { read -p "Build ไม่สำเร็จ กด Enter เพื่อปิด..."; exit 1; }
fi

echo "[3/3] กำลังเปิดเซิร์ฟเวอร์เกม JNZ: Journey Nexus Zenith..."
echo ""
echo "  - เปิดเล่นบนเครื่องนี้ : http://localhost:4173"
echo "  - ห้ามปิดหน้าต่าง Terminal นี้ขณะเล่นเกม (กด Ctrl+C เพื่อหยุด)"
echo "============================================================"
echo ""

(sleep 2 && open "http://localhost:4173") &
npx vite preview --host --port 4173
