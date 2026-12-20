# 🃏 Journey Nexus Zenith

Digital Board Game & Turn-based Card Battle RPG ที่ได้รับแรงบันดาลใจจาก *Hunter x Hunter: Greed Island* ผสานการเดินบอร์ดทีละก้าวแบบ *Dokapon*

- **Journey:** การเดินหมากบนกระดาน (Board Progression) การผจญภัยบนเกาะ และการไต่ระดับความเก่งในแต่ละรอบ
- **Nexus:** จุดศูนย์กลางที่ผู้เล่น 4–8 คนมาปะทะกัน จุดเชื่อมโยงคอมโบของเด็คการ์ด และระบบ Server Event ที่ส่งผลต่อผู้เล่นทุกคนพร้อมกัน
- **Zenith:** จุดสูงสุดหรือชัยชนะเหนือคู่แข่งทั้งหมดบนเกาะ (เป้าหมายของการแข่งขันในทุกแมตช์)

## 🚀 วิธีรันเกม
```bash
cd "d:\For My Game\Project Greedbound"
npm install
npm run dev
```
แล้วเปิดเบราว์เซอร์ไปที่ `http://localhost:5173`

## ✨ ฟีเจอร์หลักใน v1.0
- **Title Screen & 4 Starter Classes:** เลือกชื่อตัวละคร, โหมด Quick (★4) / Full Island (★6), และ 4 สายเริ่มต้น (`Island Hunter`, `Iron Vanguard`, `Arcane Scholar`, `Shadow Trickster`)
- **Save / Load อัตโนมัติ:** บันทึกสถานะเกมลง `localStorage` กดเล่นต่อ (Continue) ได้จากหน้าหลัก
- **Grand Continent 70 ช่องสไตล์ Dokapon:** เดินทีละก้าว, โนดทางเดินว่าง, 6 เมืองหลัก, 2 ประตูวาร์ปข้ามทวีป, พร้อมกล้องลากเลื่อน (Drag-to-Pan) และซูม (Mouse Wheel / ปุ่มกล้อง)
- **85 การ์ดครบทุกหมวด:** Common 24 / Rare 24 / Epic 6 / Field Magic (Buff, Debuff, Warp, Reactive Defense) 13 / Dice Cards (1–6 ช่อง + Double 2d6) 7 / Unique 6 / Legend (Limit 1/1) 5
- **Card Battle Arena:** ระบบแพ้ทาง Physical vs Magic vs Combo, เกราะ Shield vs Ward, กับดักหมอบ Counter, คีย์เวิร์ด `Chain / Mark / Silence / Break / Burn / Poison / Chill`, ป๊อปอัปดาเมจลอย และเสียง SFX สังเคราะห์ด้วย Web Audio API
- **Online-Ready Engine (`src/engine/`):** แยก Game State และ Logic ออกจาก UI ชัดเจน พร้อมต่อยอดเป็น Node.js + Socket.IO Multiplayer

## 📂 โครงสร้างโปรเจกต์
- `src/types/game.ts` — TypeScript Types ทั้งหมด
- `src/data/` — ฐานข้อมูลการ์ด (`cards.ts`) และแผนที่ 70 ช่อง / มอนสเตอร์ / Server Events (`world.ts`)
- `src/engine/` — Game State (`gameState.ts`), Battle Engine (`battleEngine.ts`), Board Engine (`boardEngine.ts`), AI (`aiController.ts`)
- `src/audio/sfx.ts` — ระบบเสียงประกอบ Web Audio API
- `src/components/` — `TitleScreen`, `BoardMap`, `CityModal`, `BinderModal`, `BattleModal`
