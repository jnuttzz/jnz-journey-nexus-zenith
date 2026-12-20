# JNZ: Journey Nexus Zenith — Project Snapshot

**Saved:** 2026-12-15  
**Workspace:** `d:\For My Game\Project Greedbound`  
**Build Status:** Verified (`tsc -b && vite build` — 0 errors)  
**Dev Server:** `npm run dev` (`http://localhost:5173/`)

## Completed Systems & Content
- **Brand & Theme:** Official **JNZ: Journey Nexus Zenith** identity (`#0F172A` Abyssal Obsidian, `#1E293B` Slate Steel, `#00F0FF` Nexus Cyan, `#F59E0B` Zenith Gold, `#10B981` Arcane Emerald), animated `JnzLogo` + Card Back.
- **Portal Hub & Beginner Guide (`PortalHub.tsx`, `TitleScreen.tsx`):**
  - Full-screen animated Hero Landing (inspired by `Destiny_Pixel_v2`) with floating runes & fireflies.
  - Beginner Guide (`📖 วิธีเล่น`): 4-step turn loop, 3-way combat triangle, 5 pixel-art status effects, 8 playable heroes showcase, starter archetypes.
  - Interactive **85-Card Codex (`🃏 คลังการ์ด`)** with search, Tier/Archetype filters, and detail lightbox.
  - **World & 8 Zones Showcase (`🗺️ โลก 8 เขต`)** with real painted map previews and Server Events.
- **Account & 8 JNZ Playable Heroes (`characters.ts`, `userStore.ts`, `public/assets/heroes/*.png`):**
  - User ID / Password auth (`localStorage`) + per-user Save/Continue.
  - **8 Illustrated Transparent PNG Heroes** (`Kael`, `Aurelia`, `Sylphie`, `Varek`, `Lyra`, `Zed`, `Nyx`, `Orin`) in a 2×4 selector with real Board & Battle **Passive Skills** and auto-filled **8-card signature starter deck presets**.
  - Glowing character-colored transparent hero tokens on both Zone & World Maps and Inspector dialogs.
- **85 Illustrated Cards (`cards.ts`, `public/assets/cards/*.jpg`):**
  - All 85/85 cards (`C01–C24`, `R01–R24`, `E01–E06`, `S01–S13`, `D01–D07`, `U01–U06`, `L01–L05`) have bespoke Dark-Fantasy Anime RPG artwork.
  - **Roll Dice Rule:** Field Magic + Dice Cards share a strict **1 card/turn** limit.
  - **Epic Drop Rate:** 5–10% (Night Market 12%).
  - **Legend Limits:** Island copy limit **2** per Legend card + **Max 2 Legend cards** equipped in Battle Deck.
- **2-Layer Multi-Zone World (`world.ts`, `BoardMap.tsx`, `public/assets/maps/`):**
  - Continent World Map (`jnz_continent_map.jpg`) + **8 Standalone Zone Maps** (`z_dawn.jpg`–`z_coral.jpg`, 200+ calibrated nodes aligned to roads, bridges, entrances, and landmarks).
  - Transparent RPG map node icons (`public/assets/map_nodes/*.png`) with no dark circle backdrops.
  - **Auto-Cross Border Gates:** Stepping onto a border gate automatically crosses into the destination Zone map.
- **Battle Arena, VFX & Audio (`BattleModal.tsx`, `BattleVfxCanvas.tsx`, `sfx.ts`):**
  - Step-by-step AI battle turns with JNZ Card Back selection motion and `CARD GET!` victory preview.
  - Frame-by-frame CC0 battle VFX (`public/assets/vfx_anim/` — 63 frames across 6 archetypes) + pixel-art RPG status icons (`public/assets/icons/status/`).
  - Tactile **Spin Wheel** dice sound + 34 CC0 elemental/weapon audio samples (`playSlash`, `playDoubleSlash`, `playIce`, `playLightning`, `playFire`, `playPoison`, `playHeal`, `playShield`, `playTrap`, `playDagger`, `playDragon`, `playChronos`, `playBookCast`).
- **Hardcore Legend Trials & 3-Tier Zenith Victory (`boardEngine.ts`, `gameState.ts`):**
  - World Boss (`360 HP`, min `120 DMG`), Meteor Titan (`165 HP`), Grand Auction (`450 G` start), Eclipse (`≥ 3 wins`).
  - **Quick Mode (35 rounds):** `★5` Unique/Legend + `≥ 1 Legend` + `≥ 1,200` Vault Score at Aetherion.
  - **Full Island Mode (55 rounds):** `★7` Unique/Legend + `≥ 2 Legend` + `≥ 1,800` Vault Score at Aetherion.
  - Fair Fog of War on AI Inspector + strict 1 active City Quest at a time.
