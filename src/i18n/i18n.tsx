import React, { createContext, useContext, useEffect, useState } from 'react';
import { sfx } from '../audio/sfx';

export type LangCode = 'th' | 'en';

export const LANGUAGES: { code: LangCode; label: string; flag: string }[] = [
  { code: 'th', label: 'ไทย', flag: '🇹🇭' },
  { code: 'en', label: 'English', flag: '🇺🇸' },
];

const LANG_STORAGE_KEY = 'jnz_lang_v1';

const DICT: Record<LangCode, Record<string, string>> = {
  th: {
    heroBadge: '✦ BOARD × CARD STRATEGY RPG ✦',
    heroSubtitle: 'ออกเดินทางสู่ 8 ดินแดนลึกลับแห่งเกาะ Zenith — ทอยเต๋าฝ่าชะตากรรม ดวลการ์ดชิงไหวพริบ สืบหาเบาะแสแห่งผนึกต้องห้าม จะร่วมมือหรือหักหลัง... มีเพียงผู้เดียวที่จะก้าวขึ้นสู่จุดสูงสุด!',
    btnStartGame: 'START GAME · เริ่มเกม',
    btnPlayAs: 'เข้าเล่นเกม (@{user})',
    btnStory: 'STORY · เรื่องราว',
    btnHowToPlay: 'HOW TO PLAY · คู่มือมือใหม่',
    btnCardCodex: 'CARD CODEX · คลังการ์ด',
    btnExploreWorld: 'EXPLORE 8 ZONES · แผนที่โลก',
    statCards: 'การ์ดพร้อมภาพเต็มใบ',
    statZones: 'แผนที่โซน · {nodes} ช่องถนนจริง',
    statNpcs: 'NPC พร้อมบทสนทนา & เควสลับ',
    statHeroes: 'ฮีโร่พร้อม Passive & เด็ค 12 ใบ',
    updDemonTitle: '👑 ไขปริศนา 4 ผนึกแห่งราชบัลลังก์',
    updDemonDesc: 'เงื่อนไขลับสุ่มใหม่ทุกเกม! ออกตามหาเบาะแส พิชิตภารกิจรายบุคคล และค้นหาความจริงหลังบัลลังก์หลวง',
    updNpcTitle: '💬 โลกมีชีวิต · NPC, โบสถ์ & เควสลับ',
    updNpcDesc: 'สร้างชื่อเสียง (Fame) ปลดล็อกเรื่องเล่าลับ พบพ่อค้าเร่ บาทหลวง และอีเวนต์สุดป่วนที่พลิกเกมได้ทุกเทิร์น!',
    updBattleTitle: '⚡ ศึกการ์ดโต้กลับ 0 AP & ทัวร์นาเมนต์',
    updBattleDesc: 'ชิงไหวพริบกลางศึกด้วยการ์ดสวนกลับ 0 AP, แทรกแซงวงตะลุมบอน และดวลแพ้คัดออกชิงแชมป์ Grand Arena!',
    updMapTitle: '🗺️ 8 อาณาจักร · เพลงเฉพาะเมือง & 4 ผู้เล่น',
    updMapDesc: 'ทอยเต๋า 3D ตะลุยกว่า 250 ช่องถนนจริง พร้อมดนตรีธีมเฉพาะทั้ง 8 เมือง — ลุยกับ AI หรือดวลเพื่อนสูงสุด 4 คน!',
    storyTitle: '📜 ปฐมบทแห่งเกาะ ZENITH (STORY)',
    storySubtitle: 'ตำนานแห่ง 8 ดินแดน ราชโองการปริศนา และจุดเริ่มต้นของเหล่านักผจญภัย',
    guideTitle: '📖 คู่มือผู้เล่นใหม่ (HOW TO PLAY)',
    guideSubtitle: 'เข้าใจระบบทั้งหมดของ JNZ: Journey Nexus Zenith ภายใน 2 นาที พร้อมลุยได้ทันที!',
    guideGoalTitle: 'เป้าหมายแห่งชัยชนะ — เปิดโปงพระราชาและโค่นล้ม 👹 ราชาปีศาจ!',
    guideTurnTitle: '🎲 ลำดับการเล่นในแต่ละเทิร์น (Turn Loop)',
    guideBattleTitle: '⚔️ ระบบต่อสู้ & การชนะทาง 3 สาย (Battle Triangle)',
    guideNewTitle: '🌟 ระบบพิเศษใหม่ล่าสุด (JNZ Mechanics)',
    guideStatusTitle: '🧪 สถานะผิดปกติทั้ง 5 ชนิด (Status Effects)',
    guideHeroesTitle: '🎭 ตัวละครทั้ง 8 ฮีโร่แห่ง JNZ & สกิลติดตัว (คลิกที่ตัวละครเพื่อดู Starter Preset 12 ใบ)',
    guideClickPreset: '🃏 คลิกดู Starter Preset ({count} ใบ) →',
    guideGoPlay: '⚔️ ไปจัดเด็คและเริ่มเกมเลย!',
    guideGoCodex: '🃏 เปิดดูคลังการ์ด (Card Codex)',
    codexTitle: '🃏 คลังข้อมูลการ์ด (CARD CODEX)',
    codexSubtitle: 'ค้นหาและตรวจสอบความสามารถ, ค่าร่าย AP, ระดับ Tier และแหล่งดรอปของการ์ดทุกใบในเกม (คลิกที่การ์ดเพื่อขยายดูรายละเอียด)',
    codexSearch: '🔍 ค้นหาชื่อการ์ด, รหัส (เช่น L02, U01) หรือเอฟเฟกต์...',
    worldTitle: '🗺️ แผนที่ทวีปและทั้ง 8 เขตมหัศจรรย์ (WORLD & ZONES)',
    worldSubtitle: 'สำรวจเกาะใหญ่ 2 เลเยอร์ — แผนที่ทวีปรวม และแผนที่เจาะลึกของแต่ละเขตกว่า {nodes} ช่องถนนจริง',
    worldGoPlay: '🚀 ออกเดินทางสู่เกาะ Zenith เลย!',
    navHome: '🏠 หน้าหลัก',
    navLogout: 'ออกจากระบบ',
    hudRules: 'กติกา',
    hudHome: 'หน้าหลัก',
    hudBinder: '📘 BINDER',
    hudQuest: '📜 QUEST',
    hudMagic: '✨ MAGIC',
    hudDiceCard: '🎴 DICE CARD',
    hudRollDice: 'ROLL DICE',
    hudRollSub: 'กดทอยลูกเต๋า',
    hudRollUsed: 'ทอยลูกเต๋าเดิน!',
    hudEndTurn: 'จบเทิร์น',
    hudEnterCity: '🏙️ เข้าเมือง',
    hudStopCity: '🏙️ หยุดแวะเมืองนี้',
    hudOpenCity: '🏙️ เปิดหน้าต่างเมือง',
    hudStepsLeft: 'เหลืออีก {steps} ก้าว',
    hudRanking: '🏆 ISLAND RANKING',
    hudLog: '📜 ACTIVITY LOG',
    hudClose: 'ปิด',
    playLogin: '🔐 เข้าสู่ระบบ',
    playRegister: '✨ สมัครสมาชิกใหม่',
    playContinue: '▶️ เล่นต่อจากเซฟล่าสุด',
    playStartNew: '⚔️ เริ่มเกมใหม่ทันที!',
  },
  en: {
    heroBadge: '✦ BOARD × CARD STRATEGY RPG ✦',
    heroSubtitle: 'Embark across 8 mysterious realms of Zenith Island — roll the dice of fate, outplay rivals in tactical card duels, uncover the forbidden seals, and choose whether to unite or betray on your rise to the summit!',
    btnStartGame: 'START GAME',
    btnPlayAs: 'PLAY AS @{user}',
    btnStory: 'STORY · LORE',
    btnHowToPlay: 'HOW TO PLAY · GUIDE',
    btnCardCodex: 'CARD CODEX',
    btnExploreWorld: 'EXPLORE 8 ZONES',
    statCards: 'Illustrated Cards',
    statZones: 'Zones · {nodes} Calibrated Road Tiles',
    statNpcs: 'NPCs with Fame Dialogues & Secret Quests',
    statHeroes: 'Heroes with Passives & 12-Card Presets',
    updDemonTitle: '👑 Unlock the 4 Royal Seals',
    updDemonDesc: '4 hidden trials randomized every match! Gather clues, clear your own path, and uncover the secret behind the throne.',
    updNpcTitle: '💬 Living World · NPCs, Churches & Secrets',
    updNpcDesc: 'Build Fame to unlock hidden rumors, meet wandering merchants & priests, and trigger game-changing events!',
    updBattleTitle: '⚡ 0-AP Counter Duels & Arena Knockout',
    updBattleDesc: 'Outplay rivals mid-turn with 0-AP reactions, crash active brawls, and battle in Grand Arena tournaments!',
    updMapTitle: '🗺️ 8 Realms · City BGM & 4-Player',
    updMapDesc: 'Roll 3D dice across 250+ road tiles with custom music for all 8 realms — solo vs AI or 4-player Hotseat!',
    storyTitle: '📜 CHRONICLES OF ZENITH (STORY)',
    storySubtitle: 'The legend of the 8 realms, the enigmatic Royal Decree, and the dawn of the challengers',
    guideTitle: '📖 BEGINNER GUIDE (HOW TO PLAY)',
    guideSubtitle: 'Master every system in JNZ: Journey Nexus Zenith in under 2 minutes!',
    guideGoalTitle: 'Victory Goal — Unmask the King & Defeat 👹 Demon King Malakor!',
    guideTurnTitle: '🎲 Turn Loop (4 Phases)',
    guideBattleTitle: '⚔️ Combat Triangle (PHY · MAG · CMB)',
    guideNewTitle: '🌟 Latest JNZ Systems & Mechanics',
    guideStatusTitle: '🧪 5 Status Effects',
    guideHeroesTitle: '🎭 All 8 JNZ Playable Heroes & Passives (Click a Hero to inspect 12-Card Preset)',
    guideClickPreset: '🃏 Click to view Starter Preset ({count} cards) →',
    guideGoPlay: '⚔️ Build Your Deck & Play Now!',
    guideGoCodex: '🃏 Browse Card Codex',
    codexTitle: '🃏 CARD CODEX',
    codexSubtitle: 'Inspect stats, AP cost, rarity tiers, and drop sources for every card in JNZ (click any card for details)',
    codexSearch: '🔍 Search card name, ID (e.g. L02, U01), or effect...',
    worldTitle: '🗺️ CONTINENT & 8 STANDALONE ZONES',
    worldSubtitle: 'Explore 2-layer illustrated maps with {nodes} calibrated road tiles and 14 border gates',
    worldGoPlay: '🚀 Embark on Your Zenith Journey!',
    navHome: '🏠 Home',
    navLogout: 'Log Out',
    hudRules: 'Rules',
    hudHome: 'Home',
    hudBinder: '📘 BINDER',
    hudQuest: '📜 QUEST',
    hudMagic: '✨ MAGIC',
    hudDiceCard: '🎴 DICE CARD',
    hudRollDice: 'ROLL DICE',
    hudRollSub: 'Tap to Roll',
    hudRollUsed: 'Roll & Move!',
    hudEndTurn: 'END TURN',
    hudEnterCity: '🏙️ Enter City',
    hudStopCity: '🏙️ Stop at City',
    hudOpenCity: '🏙️ Open City',
    hudStepsLeft: '{steps} Steps Left',
    hudRanking: '🏆 ISLAND RANKING',
    hudLog: '📜 ACTIVITY LOG',
    hudClose: 'Close',
    playLogin: '🔐 Sign In',
    playRegister: '✨ Register',
    playContinue: '▶️ Continue Saved Game',
    playStartNew: '⚔️ Start New Match!',
  },
};

interface I18nContextValue {
  lang: LangCode;
  setLang: (code: LangCode) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  bi: (th: string, en: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'th',
  setLang: () => {},
  t: (k) => k,
  bi: (th) => th,
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LangCode>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'th' || saved === 'en') return saved;
    } catch {
      // ignore
    }
    return 'th';
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const setLang = (code: LangCode) => {
    sfx.playClick();
    setLangState(code);
  };

  const t = (key: string, vars?: Record<string, string | number>): string => {
    let str = DICT[lang]?.[key] ?? DICT.th[key] ?? key;
    if (vars) {
      Object.entries(vars).forEach(([k, v]) => {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      });
    }
    return str;
  };

  const bi = (th: string, en: string): string => (lang === 'en' ? en : th);

  return <I18nContext.Provider value={{ lang, setLang, t, bi }}>{children}</I18nContext.Provider>;
};

export function useI18n() {
  return useContext(I18nContext);
}

export const LanguageSwitcher: React.FC = () => {
  const { lang, setLang } = useI18n();
  return (
    <div className="lang-switcher" role="group" aria-label="Language switcher">
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          className={`lang-pill-btn ${lang === l.code ? 'active' : ''}`}
          onClick={() => setLang(l.code)}
          title={l.code === 'th' ? 'เปลี่ยนเป็นภาษาไทย' : 'Switch to English'}
        >
          {l.flag} {l.code.toUpperCase()}
        </button>
      ))}
    </div>
  );
};
