import React, { useEffect, useMemo, useState } from 'react';
import { sfx } from '../audio/sfx';
import { getHeroPoseSprite, STATUS_ICONS } from '../data/assets';
import { ARCHETYPES, CARDS, getCard, RARITIES } from '../data/cards';
import { HERO_CHARACTERS, HeroCharacter } from '../data/characters';
import { CITY_NPCS } from '../data/npcs';
import { NODES, SERVER_EVENTS, ZONES } from '../data/world';
import { CardDef, Rarity } from '../types/game';
import { CardVisual } from './CardVisual';
import { JnzLogo } from './JnzLogo';
import { useI18n } from '../i18n/i18n';

export type PortalTab = 'home' | 'play' | 'story' | 'guide' | 'codex' | 'world';

// Deterministic floating particles for Hero (inspired by Destiny Pixel leaves & fireflies, themed for JNZ)
const RUNE_PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  symbol: ['✦', '❖', '◈', '✧', '⬡', '⚡'][i % 6],
  left: `${(i * 19 + 4) % 96}%`,
  dur: `${9 + (i % 7) * 2.2}s`,
  delay: `${(i * 0.85) % 9}s`,
  size: `${0.85 + (i % 4) * 0.28}rem`,
  color: i % 3 === 0 ? '#00F0FF' : i % 3 === 1 ? '#F59E0B' : '#10B981',
}));

const FIREFLIES = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  left: `${(i * 23 + 7) % 94}%`,
  top: `${16 + ((i * 17) % 68)}%`,
  dur: `${3.2 + (i % 5) * 0.9}s`,
  delay: `${(i * 0.6) % 5}s`,
  color: i % 2 === 0 ? '#00F0FF' : '#F59E0B',
}));

const ZONE_IMG: Record<string, string> = {
  z_dawn: '/assets/maps/zones/z_dawn.jpg',
  z_iron: '/assets/maps/zones/z_iron.jpg',
  z_obsidian: '/assets/maps/zones/z_obsidian.jpg',
  z_aetherion: '/assets/maps/zones/z_aetherion.jpg',
  z_frost: '/assets/maps/zones/z_frost.jpg',
  z_lunaris: '/assets/maps/zones/z_lunaris.jpg',
  z_mirage: '/assets/maps/zones/z_mirage.jpg',
  z_coral: '/assets/maps/zones/z_coral.jpg',
};

interface HeroProps {
  loggedInUserId?: string;
  onNavigate: (tab: PortalTab) => void;
}

export const PortalHero: React.FC<HeroProps> = ({ loggedInUserId, onNavigate }) => {
  const { t, bi } = useI18n();
  const [slideIdx, setSlideIdx] = useState(0);
  const [noTransition, setNoTransition] = useState(false);
  const [carouselPaused, setCarouselPaused] = useState(false);

  const carouselSlides = useMemo(
    () => [...HERO_CHARACTERS, ...HERO_CHARACTERS.slice(0, 4)],
    []
  );

  // Auto-slide every 3s through all 8 heroes (showing 4 at a time), pausing on hover
  useEffect(() => {
    if (carouselPaused) return;
    const timer = window.setInterval(() => {
      setNoTransition(false);
      setSlideIdx((prev) => prev + 1);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [carouselPaused]);

  // Seamless infinite wrap-around when reaching the cloned start (index 8 === index 0)
  useEffect(() => {
    if (slideIdx < HERO_CHARACTERS.length) return;
    const snap = window.setTimeout(() => {
      setNoTransition(true);
      setSlideIdx(0);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setNoTransition(false));
      });
    }, 680);
    return () => window.clearTimeout(snap);
  }, [slideIdx]);

  const handleSlidePrev = () => {
    sfx.playClick();
    setNoTransition(false);
    setSlideIdx((prev) => (prev <= 0 ? HERO_CHARACTERS.length - 1 : prev - 1));
  };

  const handleSlideNext = () => {
    sfx.playClick();
    setNoTransition(false);
    setSlideIdx((prev) => (prev >= HERO_CHARACTERS.length ? 1 : prev + 1));
  };

  const go = (tab: PortalTab) => {
    sfx.playClick();
    onNavigate(tab);
  };

  return (
    <section className="jnz-hero">
      <div className="jnz-hero-bg" />
      <div className="jnz-hero-hex" />

      {/* Animated Arcane Rune Particles */}
      <div className="jnz-particles" aria-hidden="true">
        {RUNE_PARTICLES.map((p) => (
          <span
            key={p.id}
            className="jnz-rune-particle"
            style={{
              left: p.left,
              animationDuration: p.dur,
              animationDelay: p.delay,
              fontSize: p.size,
              color: p.color,
            }}
          >
            {p.symbol}
          </span>
        ))}
        {FIREFLIES.map((f) => (
          <span
            key={f.id}
            className="jnz-firefly"
            style={{
              left: f.left,
              top: f.top,
              animationDuration: f.dur,
              animationDelay: f.delay,
              background: f.color,
              boxShadow: `0 0 12px ${f.color}, 0 0 24px ${f.color}`,
            }}
          />
        ))}
      </div>

      <div className="jnz-hero-content">
        <JnzLogo variant="full" size={136} />
        <p className="jnz-hero-subtitle">
          {t('heroSubtitle')}
        </p>

        <div className="jnz-hero-buttons">
          <button className="jnz-hero-btn primary jnz-hero-start-main" onClick={() => go('play')}>
            ⚔️ {loggedInUserId ? t('btnPlayAs', { user: loggedInUserId }) : t('btnStartGame')}
          </button>
        </div>

        {/* 4-Hero Auto-Sliding Carousel looping smoothly through all 8 Heroes */}
        <div
          className="jnz-hero-carousel"
          onMouseEnter={() => setCarouselPaused(true)}
          onMouseLeave={() => setCarouselPaused(false)}
        >
          <div className="jnz-hero-carousel-row">
            <button
              type="button"
              className="jnz-carousel-arrow"
              onClick={handleSlidePrev}
              aria-label="Previous Hero"
            >
              ‹
            </button>

            <div className="jnz-hero-carousel-viewport">
              <div
                className="jnz-hero-carousel-track"
                style={{
                  transform: `translateX(-${slideIdx * 25}%)`,
                  transition: noTransition ? 'none' : 'transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {carouselSlides.map((h, i) => (
                  <div key={`${h.id}-${i}`} className="jnz-hero-carousel-slide">
                    <button
                      type="button"
                      className="jnz-mini-hero"
                      style={{
                        borderColor: `${h.color}77`,
                        background: `radial-gradient(circle at 50% 28%, ${h.color}2b 0%, rgba(15,23,42,0.9) 76%)`,
                      }}
                      title={bi(`คลิกดูข้อมูลและ Starter Preset ของ ${h.name} ในหน้าคู่มือ`, `Click to view ${h.name}'s guide & Starter Preset`)}
                      onClick={() => {
                        go('guide');
                        window.setTimeout(() => {
                          document.getElementById('guide-heroes')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }, 90);
                      }}
                    >
                      <img
                        src={h.sprite}
                        alt={h.name}
                        style={{
                          width: 96,
                          height: 96,
                          objectFit: 'contain',
                          filter: `drop-shadow(0 0 12px ${h.color}cc) drop-shadow(0 5px 10px rgba(0,0,0,0.85))`,
                        }}
                      />
                      <strong style={{ color: h.color }}>{h.name}</strong>
                      <small>{bi(h.thaiTitle, h.title)}</small>
                      <span className="jnz-mini-hero-aff">
                        <span style={{ color: '#4ade80' }}>▲ {h.favoredArch}</span>
                        <span style={{ opacity: 0.4 }}>·</span>
                        <span style={{ color: '#f87171' }}>▼ {h.weakArch}</span>
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="jnz-carousel-arrow"
              onClick={handleSlideNext}
              aria-label="Next Hero"
            >
              ›
            </button>
          </div>

          <div className="jnz-carousel-dots" role="tablist" aria-label="Heroes">
            {HERO_CHARACTERS.map((h, idx) => {
              const active = slideIdx % HERO_CHARACTERS.length === idx;
              return (
                <button
                  key={h.id}
                  type="button"
                  className={`jnz-carousel-dot ${active ? 'active' : ''}`}
                  style={active ? { background: h.color, boxShadow: `0 0 10px ${h.color}` } : undefined}
                  title={h.name}
                  onClick={() => {
                    sfx.playClick();
                    setNoTransition(false);
                    setSlideIdx(idx);
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Latest Update Showcase Cards */}
        <div className="jnz-update-grid">
          <div className="jnz-update-card" style={{ borderColor: 'rgba(251,191,36,0.55)' }} onClick={() => go('story')}>
            <img src="/assets/npcs/npc_king.jpg" alt="Royal Decree" className="jnz-update-thumb" />
            <div>
              <strong style={{ color: '#fde68a' }}>{t('updDemonTitle')}</strong>
              <p>{t('updDemonDesc')}</p>
            </div>
          </div>
          <div className="jnz-update-card" style={{ borderColor: 'rgba(0,240,255,0.5)' }} onClick={() => go('guide')}>
            <img src="/assets/npcs/npc_eline.jpg" alt="NPC Fame" className="jnz-update-thumb" />
            <div>
              <strong style={{ color: '#67e8f9' }}>{t('updNpcTitle')}</strong>
              <p>{t('updNpcDesc')}</p>
            </div>
          </div>
          <div className="jnz-update-card" style={{ borderColor: 'rgba(245,158,11,0.5)' }} onClick={() => go('codex')}>
            <img src="/assets/cards/L06.jpg" alt="Battle Reaction" className="jnz-update-thumb" />
            <div>
              <strong style={{ color: '#fef08a' }}>{t('updBattleTitle')}</strong>
              <p>{t('updBattleDesc')}</p>
            </div>
          </div>
          <div className="jnz-update-card" style={{ borderColor: 'rgba(16,185,129,0.5)' }} onClick={() => go('world')}>
            <img src="/assets/maps/zones/z_dawn.jpg" alt="8 Calibrated Zones" className="jnz-update-thumb" />
            <div>
              <strong style={{ color: '#6ee7b7' }}>{t('updMapTitle')}</strong>
              <p>{t('updMapDesc')}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

// ==================== STORY & LORE (SPOILER-FREE) ====================
export const PortalStory: React.FC<{ onGoPlay: () => void; onGoWorld: () => void }> = ({ onGoPlay, onGoWorld }) => {
  const { t, bi } = useI18n();

  const chapters = [
    {
      num: 'CHAPTER I',
      title: bi('เกาะแห่งจุดบรรจบ — ดินแดนทั้ง 8 แห่ง Zenith', 'The Island of Convergence — The 8 Realms of Zenith'),
      image: '/assets/maps/jnz_continent_map.jpg',
      caption: bi('แผนที่มหาทวีป Zenith ที่รวม 8 ภูมิประเทศสุดขั้วไว้ในเกาะเดียว', 'The continent of Zenith, uniting 8 contrasting realms on a single island'),
      accent: '#00F0FF',
      paragraphs: [
        bi(
          'กลางมหาสมุทรที่ไม่มีเข็มทิศใดชี้ไปถึง ตั้งตระหง่านไว้ด้วยเกาะลึกลับนามว่า “Zenith” — ผืนแผ่นดินที่ธรรมชาติสุดขั้วทั้ง 8 โคจรมาบรรจบกัน ตั้งแต่ท่าเรือลมทะเล Dawn Coast, ขุนเขาเหล็กกล้า Ironforge, ปล่องภูเขาไฟ Obsidian, ยอดน้ำแข็ง Frostspire, ป่าแสงจันทร์ Lunaris, ทะเลทรายมายา Mirage, อ่าวปะการัง Coral ไปจนถึงนครหลวงสีทอง Aetherion Heartland',
          'Beyond all charted seas lies “Zenith” — an island where 8 extreme biomes converge: from the breezy port of Dawn Coast and the molten forges of Ironforge to Obsidian’s volcanoes, Frostspire’s glaciers, Lunaris’s moonlit woods, Mirage’s shifting sands, Coral’s lagoons, and the golden capital of Aetherion Heartland.'
        ),
        bi(
          'ใต้ผืนแผ่นดินนี้ไหลเวียนไปด้วยพลังงานโบราณที่เรียกว่า “Nexus” ซึ่งผู้คนสามารถหลอมรวมให้กลายเป็น “การ์ด” แห่งศาสตรา เวทมนตร์ และกลยุทธ์ — ใครที่เข้าใจพลังของมัน ย่อมสามารถพลิกชะตาได้ในพริบตา',
          'Beneath its soil flows an ancient energy called the “Nexus,” condensed into Cards of steel, elemental magic, and cunning — those who master it can turn the tide of fate in a heartbeat.'
        ),
      ],
    },
    {
      num: 'CHAPTER II',
      title: bi('ราชโองการจากนครหลวง Aetherion', 'The Royal Decree of Aetherion'),
      image: '/assets/maps/zones/z_aetherion.jpg',
      caption: bi('นครหลวง Aetherion Capital — ศูนย์กลางแห่งอำนาจและจุดหมายปลายทางของทุกการเดินทาง', 'Aetherion Capital — seat of the crown and destination of every journey'),
      accent: '#F59E0B',
      portrait: '/assets/npcs/npc_king.jpg',
      portraitLabel: bi('พระราชาแห่ง Aetherion', 'The King of Aetherion'),
      paragraphs: [
        bi(
          'วันหนึ่ง ราชโองการประทับตราครั่งทองคำถูกส่งออกไปทั่วทุกหัวเมือง พระราชาแห่ง Aetherion ทรงประกาศเฟ้นหานักผจญภัยผู้คู่ควรที่สุด เพื่อปฏิบัติ “ภารกิจศักดิ์สิทธิ์แห่งยุค” — ปลดผนึกโบราณทั้ง 4 แห่งเกาะ Zenith และนำความสงบสุขกลับคืนมา',
          'One day, a gold-sealed Royal Decree reached every corner of the realm. The King of Aetherion summoned the boldest adventurers for a sacred trial: unlock the 4 Ancient Seals of Zenith and restore balance to the island.'
        ),
        bi(
          'รางวัลที่ทรงสัญญาไว้คือเกียรติยศสูงสุดเหนือผู้ใด ทว่านับตั้งแต่วันที่ราชโองการถูกประกาศ เงาความวุ่นวายกลับเริ่มก่อตัว — มอนสเตอร์ตามเส้นทางดุร้ายขึ้นอย่างประหลาด และชาวเมืองหลายแห่งต่างซุบซิบถึงเรื่องราวที่ไม่มีใครกล้าเอ่ยออกมาดังๆ',
          'Supreme honor was promised to the victor. Yet ever since the decree was proclaimed, unease has crept across the roads — monsters have grown unusually fierce, and townsfolk whisper rumors no one dares speak aloud.'
        ),
      ],
    },
    {
      num: 'CHAPTER III',
      title: bi('เงื่อนงำแห่ง 4 ผนึกและเสียงกระซิบตามเส้นทาง', 'Whispers of the Four Seals'),
      image: '/assets/maps/zones/z_lunaris.jpg',
      caption: bi('เบาะแสไม่ได้อยู่ในบันทึกของราชสำนัก แต่อยู่ในคำบอกเล่าของผู้คนทั่วทั้งเกาะ', 'The truth is not written in royal archives, but scattered among the island’s people'),
      accent: '#A855F7',
      paragraphs: [
        bi(
          'ไม่มีใครล่วงรู้ว่าเงื่อนไขของผนึกทั้ง 4 ในแต่ละยุคสมัยคืออะไรแน่ชัด บ้างเล่าว่าต้องสร้างชื่อเสียงให้เป็นที่ยอมรับของเหล่าผู้นำเมือง บ้างว่าต้องตามหาวัตถุโบราณที่สาบสูญจากพ่อค้าเร่ลึกลับ หรือพิสูจน์ฝีมือในสมรภูมิที่อันตรายที่สุด',
          'No one knows the exact trials behind the 4 Seals, for they seem to shift with every age. Some say you must earn renown among the realm’s elders; others speak of lost relics carried by wandering peddlers or trials hidden in perilous lands.'
        ),
        bi(
          'บนเกาะนี้ กำลังรบเพียงอย่างเดียวไม่อาจไขประตูสู่ความจริงได้ ผู้ที่รู้จักรับฟังผู้คนตามเมืองและเหล่านักเดินทางนอกเส้นทางเท่านั้น จึงจะมองเห็นภาพทั้งหมดที่ซ่อนอยู่เบื้องหลังม่านหมอก',
          'Strength alone will not unlock the truth. Only those who listen to the townsfolk and wandering travelers along the roads will piece together what truly lies beyond the mist.'
        ),
      ],
    },
    {
      num: 'CHAPTER IV',
      title: bi('การรวมตัวของ 8 ผู้ท้าชิงที่ท่าเรือ Dawn Pier — ร่วมมือหรือหักหลัง?', 'Eight Challengers at Dawn Pier — Unite or Betray?'),
      image: '/assets/maps/zones/z_dawn.jpg',
      caption: bi('ท่าเรือไม้ Dawn Pier — จุดขึ้นฝั่งที่กะลาสีเก่าต้อนรับนักผจญภัยทั้ง 8 สู่กระดานแห่งโชคชะตา', 'The wooden jetty of Dawn Pier — where an old sailor welcomes all 8 challengers ashore'),
      accent: '#10B981',
      showHeroes: true,
      paragraphs: [
        bi(
          'เรือลำสุดท้ายเทียบท่าที่สะพานไม้ Dawn Pier พร้อมเสียงทักทายจากกะลาสีเก่าและนักผจญภัยทั้ง 8 ผู้แบกรับอดีต ความทะเยอทะยาน และความลับของตนเอง — ตั้งแต่นักเดินมิติ นายหน้าทองคำ ผู้พิทักษ์เกราะศิลา ไปจนถึงจอมเวทดวงดาวและโจรสลัดเงามืด',
          'The final ship moors at the wooden jetty of Dawn Pier, where an old sailor greets 8 challengers bound by their own ambitions and secrets — from dimension-walkers and gilded brokers to stone-clad guardians, star-seers, and shadow rogues.'
        ),
        bi(
          'เส้นทางสู่บัลลังก์แห่ง Aetherion เปิดออกแล้ว คุณจะเลือกจับมือกันฝ่าฟันอันตราย หรือจะชิงไหวพริบขัดขวางคู่แข่งในจังหวะสำคัญ... จงทอยลูกเต๋า วางกลยุทธ์ และค้นหาความจริงที่รออยู่ที่ปลายทางด้วยตัวคุณเอง!',
          'The road to Aetherion lies open. Will you forge temporary alliances to survive the journey, or outwit and sabotage your rivals when it matters most? Roll the dice, play your hand, and uncover what awaits at the summit!'
        ),
      ],
    },
  ];

  return (
    <div className="portal-page">
      <div className="portal-header">
        <h1>{t('storyTitle')}</h1>
        <p>{t('storySubtitle')}</p>
      </div>

      {/* Atmospheric Prologue Banner */}
      <div className="story-prologue">
        <div className="story-prologue-quote">
          {bi(
            '“เมื่อราชโองการแห่งแสงสว่างปลุกทั้ง 8 ดินแดนให้ตื่นขึ้น เหล่าผู้กล้าต่างออกเดินทางเพื่อไขปริศนาผนึกโบราณ — โดยไม่รู้เลยว่าความจริงที่ปลายทางอาจเปลี่ยนทุกสิ่งที่พวกเขาเชื่อไปตลอดกาล”',
            '“When the Royal Decree awakened all 8 realms, challengers set forth to break the ancient seals — never knowing that the truth at journey’s end could shatter everything they believed.”'
          )}
        </div>
      </div>

      {/* 4 Illustrated Story Chapters */}
      <div className="story-chapters">
        {chapters.map((ch, idx) => (
          <article
            key={ch.num}
            className={`story-chapter-card ${idx % 2 === 1 ? 'reverse' : ''}`}
            style={{ borderColor: `${ch.accent}55` }}
          >
            <div className="story-chapter-media">
              <img src={ch.image} alt={ch.title} className="story-chapter-img" />
              {ch.portrait && (
                <div className="story-portrait-badge" style={{ borderColor: `${ch.accent}aa` }}>
                  <img src={ch.portrait} alt={ch.portraitLabel} />
                  <span>{ch.portraitLabel}</span>
                </div>
              )}
              <div className="story-chapter-caption">{ch.caption}</div>
            </div>

            <div className="story-chapter-body">
              <span className="story-chapter-num" style={{ color: ch.accent, borderColor: `${ch.accent}66` }}>
                {ch.num}
              </span>
              <h2 style={{ color: '#f8fafc' }}>{ch.title}</h2>
              {ch.paragraphs.map((p, pi) => (
                <p key={pi}>{p}</p>
              ))}
              {ch.showHeroes && (
                <div className="story-heroes-row">
                  {HERO_CHARACTERS.map((h) => (
                    <div key={h.id} className="story-hero-chip" style={{ borderColor: `${h.color}66` }} title={`${h.name} — ${bi(h.thaiTitle, h.title)}`}>
                      <img src={h.sprite} alt={h.name} />
                      <span style={{ color: h.color }}>{h.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 28, flexWrap: 'wrap' }}>
        <button className="jnz-hero-btn primary" onClick={() => { sfx.playClick(); onGoPlay(); }}>
          ⚔️ {bi('เริ่มออกผจญภัยเลย!', 'Begin Your Journey!')}
        </button>
        <button className="jnz-hero-btn emerald" onClick={() => { sfx.playClick(); onGoWorld(); }}>
          🗺️ {bi('สำรวจแผนที่ทั้ง 8 ดินแดน', 'Explore the 8 Realms')}
        </button>
      </div>
    </div>
  );
};

// ==================== BEGINNER GUIDE (HOW TO PLAY) ====================
export const PortalGuide: React.FC<{ onGoPlay: () => void; onGoCodex: () => void }> = ({ onGoPlay, onGoCodex }) => {
  const [presetHero, setPresetHero] = useState<HeroCharacter | null>(null);
  const { t, bi } = useI18n();

  return (
    <div className="portal-page">
      <div className="portal-header">
        <h1>{t('guideTitle')}</h1>
        <p>{t('guideSubtitle')}</p>
      </div>

      {/* 1. Victory Goal */}
      <div className="portal-banner-gold">
        <div style={{ fontSize: 28 }}>👑</div>
        <div>
          <h3>{t('guideGoalTitle')}</h3>
          <p>
            {bi(
              'พระราชาแห่งเมืองหลวง Aetherion Capital แท้จริงแล้วคือ ราชาปีศาจ Malakor ที่ปลอมตัวมา!',
              'The King of Aetherion Capital is actually Demon King Malakor in disguise!'
            )}
            <br />•{' '}
            {bi(
              'ทุกครั้งที่เล่น ระบบจะสุ่มเงื่อนไขลับ 4 ผนึกใหม่ไม่ซ้ำกัน (ซ่อนอยู่ตอนเริ่มเกม — ออกสำรวจเมือง, สนทนา NPC, จุดปริศนา ❓ และทำเควสเพื่อเปิดเบาะแส!)',
              'Every match randomizes 4 hidden Royal Seals — explore cities, talk to NPCs, visit ❓ shrines, and complete quests to uncover clues!'
            )}
            <br />•{' '}
            {bi(
              'เมื่อพิชิตครบทั้ง 4 ผนึกแล้วกด 👑 เข้าเฝ้าพระราชา ที่ Aetherion Capital เพื่อเปิดโปงร่างจริงและท้าดวล ราชาปีศาจ (HP คงอยู่ร่วมกันทั้งเกาะ) — จะร่วมมือกันรุมตีหรือแกล้งขัดขวางแย่งปิดฉากก็ได้ ใครสังหารได้คนแรกชนะทันที!',
              'Once all 4 seals are fulfilled, request a Royal Audience at Aetherion Capital to unmask and battle Demon King Malakor (shared Boss HP across the island). Cooperate or backstab rivals — whoever deals the killing blow wins!'
            )}
          </p>
        </div>
      </div>

      {/* 2. 4-Step Turn Loop */}
      <h2 className="portal-section-title">{t('guideTurnTitle')}</h2>
      <div className="guide-grid-4">
        <div className="guide-card">
          <div className="guide-step-num">STEP 1</div>
          <h3>{bi('⚓ ขึ้นฝั่ง Dawn Pier & ทอยเต๋า', '⚓ Dawn Pier Start & Roll Dice')}</h3>
          <p>
            {bi(
              'ทุกคนเริ่มต้นที่ท่าเรือ Dawn Pier พร้อมบทนำจากกะลาสี Marco สลับเทิร์นเล่นทีละคน (2–8 ฮีโร่ไม่ซ้ำกัน) เริ่มเกมด้วยเด็ค 12 ใบ (ขยายได้สูงสุด 20 ใบ) ก่อนทอยใช้ ✨ Field Magic หรือ 🎴 Dice Card ได้ 1 ใบ แล้วกด ROLL DICE',
              'Everyone starts at Dawn Pier with Sailor Marco’s briefing! Take alternating turns (2–8 unique heroes), expand your 12-card starter deck up to 20 cards, and play 1 ✨ Field Magic or 🎴 Dice Card before tapping ROLL DICE.'
            )}
          </p>
        </div>
        <div className="guide-card">
          <div className="guide-step-num">STEP 2</div>
          <h3>{bi('👣 เดินทีละก้าว, หยุดกลางทาง & Auto', '👣 Step-by-Step, Stop & Auto-Walk')}</h3>
          <p>
            {bi(
              'คลิกเดินทีละก้าวตามถนนสีเหลือง หรือเปิด 🧭 Auto เพื่อไฮไลต์จุดที่เดินถึงทั้งหมดแล้วคลิกเดินอัตโนมัติ กด 🛑 หยุดเดินตรงนี้ ได้ทุกช่องโดยไม่ต้องเดินครบก้าว และเดินผ่านประตูชายแดนเพื่อข้ามโซนทันที',
              'Move tile-by-tile along golden roads, or toggle 🧭 Auto to preview all reachable tiles and auto-walk. You may 🛑 Stop Here on any tile mid-walk, and border gates auto-cross between zones.'
            )}
          </p>
        </div>
        <div className="guide-card">
          <div className="guide-step-num">STEP 3</div>
          <h3>{bi('⚔️ เมือง, NPC นอกเมือง & เหตุการณ์บนถนน', '⚔️ Cities, Roaming NPCs & Roads')}</h3>
          <p>
            {bi(
              'เข้าเมืองช้อปปิ้ง, สนทนา NPC (อ้างอิง 🌟 Fame) หรือรับเควสเมือง (1/1) | บนถนนสุ่มเจอ มอนสเตอร์ 50%, NPC เมืองออกเดินนอกเมือง 7% (เควส/บัฟ/ลดราคา), Event พิเศษ 6% (Arena/พร/แกล้ง), พ่อค้าเร่ 5% และ NPC เควสลับ 1%',
              'Visit cities to shop, chat with NPCs (Fame-tiered clues), or take 1 City Quest | Road tiles roll 50% Monster, 7% Roaming City NPC (quests/gifts/sales), 6% Special Event (Arena/buff/debuff), 5% Peddler, and 1% Secret Quest NPC.'
            )}
          </p>
        </div>
        <div className="guide-card">
          <div className="guide-step-num">STEP 4</div>
          <h3>{bi('🌠 Event พิเศษ & สงครามราชาปีศาจ', '🌠 Special Events & Final Boss')}</h3>
          <p>
            {bi(
              'เล่นต่อเนื่องไม่จำกัดจำนวนเทิร์นจนกว่าจะมีผู้โค่น 👹 ราชาปีศาจ Malakor! เมื่อถึงรอบ Server Event พิเศษ (World Boss, Arena, Auction, Eclipse) จะเด้ง Alert แจ้งเตือนเพื่อชิงการ์ดระดับ LEGEND และรางวัลใหญ่',
              'Play with no turn limit until someone defeats 👹 Demon King Malakor! Special Server Events (World Boss, Arena, Auction, Eclipse) trigger alerts to compete for LEGEND cards and big rewards.'
            )}
          </p>
        </div>
      </div>

      {/* 3. Combat Triangle */}
      <h2 className="portal-section-title">{t('guideBattleTitle')}</h2>
      <div className="guide-grid-3">
        <div className="guide-card arch-phy">
          <h3>{bi('⚔️ สายกายภาพ (PHY — สีแดง)', '⚔️ Physical (PHY — Crimson)')}</h3>
          <p className="guide-tag">{bi('ชนะทาง: สายเวท (MAG)', 'Counters: Magic (MAG)')}</p>
          <ul>
            <li>{bi('โจมตีทำลายเกราะเวท Barrier แตกทันที และติดโบนัสดาเมจ', 'Shatters Magic Barrier instantly on hit with bonus damage')}</li>
            <li>{bi('มีสกิล Silence เพิ่มค่า AP การ์ดเวทศัตรู และเกราะ Shield หนา', 'Applies Silence (+AP on enemy spells) & builds thick Shield')}</li>
            <li>{bi('จุดอ่อน: แพ้เวทมนตร์ที่ยิงทะลุ Shield โดยตรง', 'Weakness: Magic attacks pierce right through Shield')}</li>
          </ul>
        </div>
        <div className="guide-card arch-mag">
          <h3>{bi('✨ สายเวทมนตร์ 6 ธาตุ (MAG — สีฟ้าไซอัน)', '✨ 6-Element Magic (MAG — Cyan)')}</h3>
          <p className="guide-tag">{bi('ชนะทาง: สายกายภาพ (PHY)', 'Counters: Physical (PHY)')}</p>
          <ul>
            <li>{bi('ครบทั้ง 6 ธาตุ ดิน / น้ำ / ลม / ไฟ / สายฟ้า / น้ำแข็ง พร้อมการ์ดโจมตี ป้องกัน หลบ และโต้กลับ', 'All 6 elements (Earth, Water, Wind, Fire, Lightning, Ice) with attack, guard, evade & counter cards')}</li>
            <li>{bi('ดาเมจเวททะลุ Shield กายภาพ 50%–100% + แปะ Burn และ Chill', 'Pierces 50%–100% of Physical Shield & inflicts Burn / Chill')}</li>
            <li>{bi('จุดอ่อน: เกราะ Barrier แตกทันทีเมื่อโดนดาเมจกายภาพ', 'Weakness: Barrier shatters immediately against Physical strikes')}</li>
          </ul>
        </div>
        <div className="guide-card arch-cmb">
          <h3>{bi('⚙️ สายคอมโบ (CMB — สีเขียวมรกต)', '⚙️ Combo (CMB — Emerald)')}</h3>
          <p className="guide-tag">{bi('จุดเด่น: รัว Chain & ทะลุเกราะ', 'Strength: Fast Chain & True Burst')}</p>
          <ul>
            <li>{bi('ใช้การ์ดค่าร่ายต่ำ 1 AP รัวคอมโบเร่ง Chain', 'Low 1 AP cards chain rapidly to scale damage')}</li>
            <li>{bi('แปะ Mark แล้วจุดระเบิดทะลุเกราะทุกชนิด + วาง Poison ลด HP ถาวร', 'Stacks Mark to detonate through all armor + Poison DoT')}</li>
            <li>{bi('จุดอ่อน: แพ้การ์ดกับดัก Counter / Combo Jammer ที่ตัดจบเทิร์น', 'Weakness: Vulnerable to Counter traps & Combo Jammer')}</li>
          </ul>
        </div>
      </div>

      {/* 3.2 Shield vs Barrier Defense Mechanics */}
      <h2 className="portal-section-title">{bi('🛡️ ระบบเกราะป้องกัน 2 ชนิด (Shield vs Barrier)', '🛡️ Dual Defense System (Shield vs Barrier)')}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14, marginBottom: 24 }}>
        <div className="guide-card" style={{ borderColor: 'rgba(148,163,184,0.55)' }}>
          <h3 style={{ color: '#e2e8f0' }}>{bi('🛡️ SHIELD (เกราะกายภาพ)', '🛡️ SHIELD (Physical Armor)')}</h3>
          <p className="guide-tag" style={{ color: '#cbd5e1' }}>{bi('กันดาเมจกายภาพ (PHY) 100%', 'Blocks 100% of Physical (PHY) Damage')}</p>
          <ul>
            <li>{bi('ดูดซับดาเมจสายกายภาพ (PHY) ทั้งหมดก่อนเข้าสู่ HP ของคุณ', 'Absorbs all incoming Physical (PHY) damage before your HP is touched')}</li>
            <li>{bi('แพ้ทางสายเวท: ดาเมจเวทมนตร์ (MAG) จะยิงทะลุ Shield 50%–100% ขึ้นอยู่กับการ์ด', 'Weak to Magic: MAG attacks pierce 50%–100% straight through Shield')}</li>
            <li>{bi('ไม่สามารถกันดาเมจทะลุเกราะจากการระเบิด Mark หรือพิษ Poison ได้', 'Cannot block true damage from Mark detonations or Poison DoT')}</li>
          </ul>
        </div>
        <div className="guide-card" style={{ borderColor: 'rgba(56,189,248,0.6)' }}>
          <h3 style={{ color: '#67e8f9' }}>{bi('🔮 BARRIER (ม่านกันเวท)', '🔮 BARRIER (Magic Barrier)')}</h3>
          <p className="guide-tag" style={{ color: '#7dd3fc' }}>{bi('กันดาเมจเวทมนตร์ (MAG) 100%', 'Blocks 100% of Magic (MAG) Damage')}</p>
          <ul>
            <li>{bi('ดูดซับดาเมจสายเวทมนตร์ทั้ง 6 ธาตุ (MAG) ได้ 100% เต็ม', 'Absorbs 100% of all 6-element Magic (MAG) damage')}</li>
            <li>{bi('เมื่อโดนตีด้วยกายภาพ (PHY): ม่าน Barrier จะช่วยซับดาเมจให้ 30% ก่อน แล้วแตกสลายทันที (ที่เหลือ 70% เข้า Shield/HP)', 'Against Physical (PHY): Barrier cushions 30% of the hit before shattering immediately (remaining 70% hits Shield/HP)')}</li>
            <li>{bi('สามารถสะสมทั้ง Shield และ Barrier พร้อมกัน (สูงสุดอย่างละ 50) หรือใช้ [Tactical Shift] สลับค่าสองเกราะเพื่อแก้ทางศัตรู!', 'Stack both Shield and Barrier together (capped at 50 each), or play [Tactical Shift] to swap Shield ↔ Barrier mid-battle!')}</li>
          </ul>
        </div>
        <div className="guide-card" style={{ borderColor: 'rgba(16,185,129,0.6)' }}>
          <h3 style={{ color: '#6ee7b7' }}>{bi('🔗 ค่า CHAIN (คอมโบต่อเนื่องในเทิร์น)', '🔗 CHAIN (Turn Combo Counter)')}</h3>
          <p className="guide-tag" style={{ color: '#a7f3d0' }}>{bi('นับจำนวนการ์ดที่ใช้ไปแล้วในเทิร์นนี้', 'Counts cards played during your current turn')}</p>
          <ul>
            <li>{bi('ทุกครั้งที่คุณใช้การ์ด 1 ใบในเทิร์น ค่า Chain จะเพิ่มขึ้น +1 (เช่น [Feint Step] เพิ่มให้ +2)', 'Every card you play adds +1 Chain (some skills like [Feint Step] grant +2 Chain).')}</li>
            <li>{bi('ยิ่ง Chain สูง การ์ดสาย Combo อย่าง [Throwing Knife], [Mark Harvest], [Combo Finisher] และ [Phantom Combo] จะปลดล็อกโบนัสหรือทำดาเมจแรงขึ้นมาก!', 'Higher Chain unlocks bonus effects and huge scaling on Combo cards like [Throwing Knife], [Mark Harvest], [Combo Finisher] & [Phantom Combo].')}</li>
            <li>{bi('ค่า Chain จะรีเซ็ตกลับเป็น 0 เมื่อจบเทิร์นต่อสู้ของคุณ', 'Chain resets to 0 when your battle turn ends.')}</li>
          </ul>
        </div>
      </div>

      {/* 3.5 New Systems Highlights */}
      <h2 className="portal-section-title">{t('guideNewTitle')}</h2>
      <div className="guide-grid-3">
        <div className="guide-card" style={{ borderColor: 'rgba(245,158,11,0.55)' }}>
          <h3>{bi('⏳ สู้มอนสเตอร์ 3 เทิร์น & แทรกแซงศึก', '⏳ 3-Turn Monster Cap & Intervention')}</h3>
          <p>
            {bi(
              'สู้มอนสเตอร์รอบละ 3 เทิร์น หากยังไม่จบจะพักศึกฝุ่นตลบชั่วคราวแล้วสู้ต่อในเทิร์นหน้า (และผู้เล่นอื่นที่เดินผ่านสามารถแทรกแซงเลือกชิงตีมอนสเตอร์ก่อน หรือดักดวลผู้เล่นก่อนได้!) พร้อมระบบโต้กลับ 0 AP และความถนัดฮีโร่ (▲ +20% / ▼ -20%)',
              'Monster battles pause after 3 turns in a brawl dust cloud and resume on your next turn — passing rivals can intervene to steal the wounded monster or ambush the player! Includes 0-AP reactions & Hero Affinity (▲ +20% / ▼ -20%).'
            )}
          </p>
        </div>
        <div className="guide-card" style={{ borderColor: 'rgba(0,240,255,0.55)' }}>
          <h3>{bi('🌟 ค่าชื่อเสียง (Fame) & NPC นอกเมือง', '🌟 Fame System & Roaming NPCs')}</h3>
          <p>
            {bi(
              'ค่า 🌟 Fame หาได้จากการทำเควส, Event และช่วย NPC เป็นหลัก (ฆ่ามอนสเตอร์ได้เพียง 1–10 Fame) · NPC ทั้ง 7 เมืองออกเดินนอกเมืองได้เพื่อแจกเควสสนาม, บัฟ, ลดราคาการ์ด และคายเบาะแสผนึกลับตามระดับ Fame!',
              'Earn 🌟 Fame primarily from Quests, Events, and NPC encounters (monster kills award only 1–10 Fame). All 7 non-King city NPCs roam outside cities offering field quests, buffs, flash-sale cards, and Fame-tiered seal clues!'
            )}
          </p>
        </div>
        <div className="guide-card" style={{ borderColor: 'rgba(16,185,129,0.55)' }}>
          <h3>{bi('⛪ โบสถ์ศักดิ์สิทธิ์, จุดเซฟ & พ่ายแพ้ (1–4 เทิร์น)', '⛪ Sanctuary Churches, Checkpoints & Recovery')}</h3>
          <p>
            {bi(
              'ทุกเมืองมี ⛪ โบสถ์ศักดิ์สิทธิ์ เป็นจุดบันทึกจุดเกิดใหม่และที่ฟื้นฟู HP (แทนโรงแรม) พร้อมบาทหลวง Father Lucian ที่มอบพรและเควสพิเศษ! หากพ่ายแพ้การต่อสู้ใดๆ จะถูกส่งไปพักฟื้นที่โบสถ์ล่าสุดและติดพักฟื้นสุ่ม 1–4 เทิร์นก่อนกลับมาลุยต่อ!',
              'Every city features a ⛪ Sanctuary Church — save your respawn checkpoint, restore HP (replacing Inns), and receive blessings & quests from Father Lucian! Losing any battle sends you to your last saved Church with a random 1–4 turn recovery cooldown!'
            )}
          </p>
        </div>
      </div>

      {/* 4. 5 Status Effects with Real Pixel-Art RPG Icons */}
      <h2 className="portal-section-title">{t('guideStatusTitle')}</h2>
      <div className="guide-status-grid">
        <div className="guide-status-item">
          <img src={STATUS_ICONS.mark} alt="Mark" className="pixel-art" width={28} height={28} />
          <div><strong>{bi('Mark (ล็อกเป้า)', 'Mark')}</strong><p>{bi('สะสมสแต็กไว้จุดระเบิดด้วย Trigger Snap / Mark Harvest ทำดาเมจทะลุเกราะ', 'Stack on targets and detonate with Trigger Snap / Mark Harvest for armor-piercing burst.')}</p></div>
        </div>
        <div className="guide-status-item">
          <img src={STATUS_ICONS.burn} alt="Burn" className="pixel-art" width={28} height={28} />
          <div><strong>{bi('Burn (เผาไหม้)', 'Burn')}</strong><p>{bi('สร้างดาเมจ 6 หน่วยต่อสแต็กทุกจบเทิร์น (Inferno Wave เร่งระเบิดทันทีได้)', 'Deals 6 damage per stack each turn end (Inferno Wave detonates stacks instantly).')}</p></div>
        </div>
        <div className="guide-status-item">
          <img src={STATUS_ICONS.poison} alt="Poison" className="pixel-art" width={28} height={28} />
          <div><strong>{bi('Poison (พิษร้าย)', 'Poison')}</strong><p>{bi('ลด HP โดยตรงทุกเทิร์นไม่สนเกราะ และสามารถคูณสองด้วย Toxic Catalyst', 'Drains HP directly every turn ignoring armor; can be doubled by Toxic Catalyst.')}</p></div>
        </div>
        <div className="guide-status-item">
          <img src={STATUS_ICONS.chill} alt="Chill" className="pixel-art" width={28} height={28} />
          <div><strong>{bi('Chill (แช่แข็ง)', 'Chill')}</strong><p>{bi('การ์ดใบแรกที่ศัตรูเล่นในเทิร์นถัดไปจะเสียค่า AP เพิ่มขึ้น +1', 'Increases the AP cost of the enemy’s first card next turn by +1.')}</p></div>
        </div>
        <div className="guide-status-item">
          <img src={STATUS_ICONS.silence} alt="Silence" className="pixel-art" width={28} height={28} />
          <div><strong>{bi('Silence (ใบ้เวท)', 'Silence')}</strong><p>{bi('การ์ดสาย Magic ใบถัดไปของศัตรูจะเสียค่า AP เพิ่มขึ้น +1', 'Increases the AP cost of the enemy’s next Magic card by +1.')}</p></div>
        </div>
      </div>

      {/* 5. All 8 JNZ Heroes Showcase (Click any Hero to view 12-card Starter Preset Dialog!) */}
      <h2 id="guide-heroes" className="portal-section-title" style={{ scrollMarginTop: 76 }}>
        {t('guideHeroesTitle')}
      </h2>
      <div className="guide-grid-4">
        {HERO_CHARACTERS.map((h) => (
          <div
            key={h.id}
            className="guide-card guide-hero-clickable"
            style={{
              borderColor: `${h.color}77`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 10,
              cursor: 'pointer',
              background: `radial-gradient(circle at 50% 24%, ${h.color}24 0%, rgba(15,23,42,0.92) 62%)`,
              boxShadow: `0 6px 24px rgba(0,0,0,0.45), inset 0 0 22px ${h.color}14`,
            }}
            onClick={() => {
              sfx.playClick();
              setPresetHero(h);
            }}
          >
            <div
              style={{
                width: '100%',
                height: 152,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
              }}
            >
              <img
                src={h.sprite}
                alt={h.name}
                style={{
                  width: 142,
                  height: 142,
                  objectFit: 'contain',
                  filter: `drop-shadow(0 0 14px ${h.color}bb) drop-shadow(0 8px 14px rgba(0,0,0,0.88))`,
                }}
              />
            </div>
            <div>
              <h3 style={{ color: h.color, fontSize: 17, marginBottom: 2 }}>{h.name}</h3>
              <div style={{ fontSize: 12.5, color: 'var(--gold-light)', fontWeight: 600 }}>{h.thaiTitle}</div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 5, marginTop: 4, flexWrap: 'wrap' }}>
                <span className="pill" style={{ fontSize: 10.5, padding: '1px 7px', borderColor: '#4ade80', color: '#86efac' }}>
                  ▲ {ARCHETYPES[h.favoredArch].icon} {h.favoredArch} +20%
                </span>
                <span className="pill" style={{ fontSize: 10.5, padding: '1px 7px', borderColor: '#f87171', color: '#fca5a5' }}>
                  ▼ {ARCHETYPES[h.weakArch].icon} {h.weakArch} -20%
                </span>
              </div>
              <div
                style={{
                  display: 'inline-block',
                  marginTop: 4,
                  fontSize: 11,
                  color: '#e2e8f0',
                  background: `${h.color}22`,
                  border: `1px solid ${h.color}66`,
                  borderRadius: 999,
                  padding: '2px 10px',
                }}
              >
                {h.roleLabel}
              </div>
            </div>
            <div
              style={{
                width: '100%',
                marginTop: 'auto',
                textAlign: 'left',
                fontSize: 12,
                lineHeight: 1.5,
                color: '#e2e8f0',
                background: 'rgba(9,15,29,0.78)',
                padding: '8px 10px',
                borderRadius: 9,
                border: `1px solid ${h.color}44`,
              }}
            >
              <strong style={{ color: h.color }}>✦ {h.passiveName}:</strong> {h.passiveDesc}
            </div>
            <div style={{ fontSize: 11.5, color: '#00f0ff', fontWeight: 700, marginTop: 2 }}>
              {t('guideClickPreset', { count: h.starterDeck.length })}
            </div>
          </div>
        ))}
      </div>

      {/* HERO STARTER PRESET DIALOG */}
      {presetHero && (
        <div className="modal-backdrop" onClick={() => setPresetHero(null)}>
          <div
            className="modal-box"
            style={{ maxWidth: 920, borderColor: presetHero.color }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <img
                  src={presetHero.sprite}
                  alt={presetHero.name}
                  style={{
                    width: 84,
                    height: 84,
                    objectFit: 'contain',
                    filter: `drop-shadow(0 0 14px ${presetHero.color}cc) drop-shadow(0 4px 10px rgba(0,0,0,0.9))`,
                  }}
                />
                <div>
                  <div className="modal-title" style={{ color: presetHero.color }}>
                    {presetHero.name}, {presetHero.title} ({presetHero.thaiTitle})
                  </div>
                  <div style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 2 }}>
                    {presetHero.roleLabel} · <strong>Starter Preset {presetHero.starterDeck.length} ใบ (Common 10 + Rare 2)</strong>
                  </div>
                </div>
              </div>
              <button className="btn btn-sm btn-ghost" onClick={() => setPresetHero(null)}>ปิด</button>
            </div>

            <div
              className="panel"
              style={{
                borderColor: `${presetHero.color}66`,
                marginBottom: 14,
                fontSize: 13,
                background: `linear-gradient(90deg, ${presetHero.color}18, rgba(15,23,42,0.9))`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: 1, minWidth: 240 }}>
                <strong style={{ color: presetHero.color }}>✦ Passive — {presetHero.passiveName}:</strong> {presetHero.passiveDesc}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {(['idle', 'walk', 'attack', 'hit', 'defeated'] as const).map((pose) => (
                  <div key={pose} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                    <img
                      src={getHeroPoseSprite(presetHero.id, pose)}
                      alt={`${presetHero.name} ${pose}`}
                      style={{ width: 58, height: 58, objectFit: 'contain', filter: `drop-shadow(0 0 8px ${presetHero.color}99)` }}
                    />
                    <span style={{ fontSize: 10, color: '#cbd5e1', textTransform: 'uppercase', fontWeight: 700 }}>{pose}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(156px, 1fr))', gap: 10 }}>
              {presetHero.starterDeck.map((cid, idx) => {
                const c = getCard(cid);
                if (!c) return null;
                return (
                  <CardVisual
                    key={`${presetHero.id}-${cid}-${idx}`}
                    card={c}
                    compact
                    footerLeft={<span style={{ fontSize: 10.5, color: 'var(--text-dim)' }}>#{c.id}</span>}
                    footerRight={<span style={{ fontSize: 10.5, color: RARITIES[c.rarity].color }}>{RARITIES[c.rarity].label}</span>}
                  />
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
              <button className="btn btn-ghost" onClick={() => setPresetHero(null)}>ปิดหน้าต่าง</button>
              <button
                className="btn btn-roll"
                onClick={() => {
                  sfx.playClick();
                  setPresetHero(null);
                  onGoPlay();
                }}
              >
                ⚔️ ไปเลือกเล่น {presetHero.name} เลย!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Modern 4-Pillar Deck Building Meta (Aligned with Latest Update!) */}
      <h2 className="portal-section-title">
        {bi('🛡️ แนวทางการจัดเด็ค 4 สายหลัก (อัปเดตล่าสุด)', '🛡️ 4 Core Deck-Building Archetypes (Latest Meta)')}
      </h2>
      <div className="guide-grid-4">
        {[
          {
            id: 'phy',
            heroId: 'varek',
            color: '#ef4444',
            title: bi('สายกายภาพ & โต้กลับ', 'Physical Bruiser & Parry'),
            sub: bi('PHY · Shield · Counter (Varek / Nyx)', 'PHY · Shield · Counter (Varek / Nyx)'),
            desc: bi(
              'เน้นโจมตีกายภาพรุนแรง ทำลาย Barrier ทันที ขัดจังหวะด้วย Silence และสวนกลับในหน้าต่าง ⚡ Reaction ด้วยการ์ด Parry / Riposte / Shield Wall (เด็คเริ่ม 10 Common + 2 Rare)',
              'Heavy physical bursts that shatter Barrier, disrupt casters with Silence, and punish attacks during ⚡ Reaction windows with Parry, Riposte & Shield Wall.'
            ),
            tags: ['⚔️ PHY', '🛡️ Shield', '⚡ Counter'],
          },
          {
            id: 'mag',
            heroId: 'lyra',
            color: '#38bdf8',
            title: bi('สายเวทมนตร์ 6 ธาตุ', '6-Element Arcanist'),
            sub: bi('MAG · 6 ธาตุ · Barrier (Lyra / Sylphie)', 'MAG · 6 Elements · Barrier (Lyra / Sylphie)'),
            desc: bi(
              'ผสานเวท ดิน·น้ำ·ลม·ไฟ·สายฟ้า·น้ำแข็ง เจาะเกราะกายภาพ 50–100% แปะ Burn/Chill และป้องกันด้วยเวทตอบโต้ Ice Wall / Gale Dodge / Mirror Barrier',
              'Combine Earth, Water, Wind, Fire, Lightning & Ice spells to pierce 50–100% Shield, stack Burn/Chill, and react with Ice Wall, Gale Dodge & Mirror Barrier.'
            ),
            tags: ['✨ MAG', '🔥❄️⚡ 6 ธาตุ', '🔮 Barrier'],
          },
          {
            id: 'cmb',
            heroId: 'nyx',
            color: '#10b981',
            title: bi('สายคอมโบ & ลอบสังหาร', 'Chain & Mark Assassin'),
            sub: bi('CMB · 0-1 AP · Dodge (Nyx / Zed / Orin)', 'CMB · 0-1 AP · Dodge (Nyx / Zed / Orin)'),
            desc: bi(
              'รัวการ์ดค่า AP ต่ำ 0–1 ปั๊มโบนัส Chain ต่อเนื่อง แปะ Mark จุดระเบิดดาเมจทะลุเกราะ พร้อมสกิลหลบหลีก Shadow Step & พิษกัดกร่อน',
              'Spam 0–1 AP cards to scale Chain bonuses, detonate armor-piercing Marks, weave Poison, and evade lethal hits with Shadow Step.'
            ),
            tags: ['⚡ CMB', '🎯 Mark', '💨 Dodge'],
          },
          {
            id: 'ctrl',
            heroId: 'kael',
            color: '#f59e0b',
            title: bi('สายคุมกระดาน & เศรษฐกิจ', 'Board Control & Economy'),
            sub: bi('Dice · Flight · Relics (Kael / Aurelia)', 'Dice · Flight · Relics (Kael / Aurelia)'),
            desc: bi(
              'คุมจังหวะหยุดเดินระหว่างทาง + การ์ดลูกเต๋า + เวทบินข้ามเมือง กวาดของจากพ่อค้าเร่ (5%) และเก็บการ์ด Value/Key ปลด 4 ผนึกพิชิตราชาปีศาจ Malakor!',
              'Master mid-walk stops, Dice Cards, and Flight Spells to sweep Wandering Peddlers (5%) and gather Value/Key relics to break the 3 Royal Seals & slay Malakor!'
            ),
            tags: ['🎲 Dice', '🪽 Flight', '🔑 Relics'],
          },
        ].map((archetype) => {
          const recHero = HERO_CHARACTERS.find((h) => h.id === archetype.heroId) ?? HERO_CHARACTERS[0];
          return (
            <div
              key={archetype.id}
              className="guide-card clickable-row"
              style={{
                borderColor: `${archetype.color}77`,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                cursor: 'pointer',
              }}
              onClick={() => {
                sfx.playClick();
                setPresetHero(recHero);
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 2 }}>
                <img
                  src={getHeroPoseSprite(recHero.id, 'attack')}
                  alt={recHero.name}
                  style={{
                    width: 62,
                    height: 62,
                    objectFit: 'contain',
                    flexShrink: 0,
                    filter: `drop-shadow(0 0 8px ${archetype.color})`,
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ color: archetype.color, marginBottom: 2, fontSize: 15.5 }}>{archetype.title}</h3>
                  <div style={{ fontSize: 11.5, color: 'var(--gold-light)' }}>{archetype.sub}</div>
                </div>
              </div>
              <p style={{ flex: 1 }}>{archetype.desc}</p>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 4 }}>
                {archetype.tags.map((tg) => (
                  <span
                    key={tg}
                    className="pill"
                    style={{ fontSize: 10.5, padding: '2px 7px', borderColor: `${archetype.color}66`, color: '#e2e8f0' }}
                  >
                    {tg}
                  </span>
                ))}
              </div>
              <div style={{ fontSize: 11, color: '#00f0ff', marginTop: 4, fontWeight: 600 }}>
                {bi(`🃏 คลิกดูเด็ค Preset ตัวอย่าง (${recHero.name}) →`, `🃏 View Sample Preset (${recHero.name}) →`)}
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 28, flexWrap: 'wrap' }}>
        <button className="jnz-hero-btn primary" onClick={() => { sfx.playClick(); onGoPlay(); }}>
          {t('guideGoPlay')}
        </button>
        <button className="jnz-hero-btn gold" onClick={() => { sfx.playClick(); onGoCodex(); }}>
          {t('guideGoCodex')}
        </button>
      </div>
    </div>
  );
};

// ==================== CARD CODEX (FULL CARD ENCYCLOPEDIA) ====================
const NEW_CARD_IDS = new Set(['C34', 'C35', 'R34', 'R35', 'E07', 'E08', 'S16', 'L08']);

export const PortalCodex: React.FC = () => {
  const { t, bi } = useI18n();
  const [search, setSearch] = useState('');
  const [rarityFilter, setRarityFilter] = useState<'ALL' | Rarity>('ALL');
  const [archFilter, setArchFilter] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'new' | 'attack' | 'defense' | 'counter' | 'passive' | 'value'>('ALL');
  const [selectedCard, setSelectedCard] = useState<CardDef | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CARDS.filter((c) => {
      if (rarityFilter !== 'ALL' && c.rarity !== rarityFilter) return false;
      if (archFilter !== 'ALL' && c.arch !== archFilter) return false;
      if (roleFilter === 'new' && !NEW_CARD_IDS.has(c.id)) return false;
      if (roleFilter === 'attack' && c.type !== 'attack') return false;
      if (roleFilter === 'defense' && c.type !== 'defense') return false;
      if (roleFilter === 'counter' && c.type !== 'counter') return false;
      if (roleFilter === 'passive' && !c.passiveBoard) return false;
      if (roleFilter === 'value' && c.kind !== 'value') return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.desc.toLowerCase().includes(q) && !c.id.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [search, rarityFilter, archFilter, roleFilter]);

  const countsByRarity = useMemo(() => {
    const map: Record<Rarity, number> = { common: 0, rare: 0, epic: 0, unique: 0, legend: 0 };
    CARDS.forEach((c) => map[c.rarity]++);
    return map;
  }, []);

  return (
    <div className="portal-page">
      <div className="portal-header">
        <h1>{t('codexTitle')}</h1>
        <p>{t('codexSubtitle')}</p>
      </div>

      {/* Filter Bar */}
      <div className="codex-controls">
        <input
          type="text"
          className="codex-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('codexSearch')}
        />

        <div className="codex-filter-row">
          <span className="codex-filter-label">Tier:</span>
          {(['ALL', 'common', 'rare', 'epic', 'unique', 'legend'] as const).map((r) => (
            <button
              key={r}
              className={`codex-pill ${rarityFilter === r ? 'active' : ''} ${r !== 'ALL' ? `tier-${r}` : ''}`}
              onClick={() => { sfx.playClick(); setRarityFilter(r); }}
            >
              {r === 'ALL' ? bi('ทั้งหมด', 'All') : `${RARITIES[r].label} (${countsByRarity[r]})`}
            </button>
          ))}
        </div>

        <div className="codex-filter-row">
          <span className="codex-filter-label">{bi('สาย:', 'Type:')}</span>
          {['ALL', 'PHY', 'MAG', 'CMB', 'UNI', 'HYB', 'SPL', 'DCE'].map((a) => (
            <button
              key={a}
              className={`codex-pill ${archFilter === a ? 'active' : ''}`}
              onClick={() => { sfx.playClick(); setArchFilter(a); }}
            >
              {a === 'ALL' ? bi('ทุกสาย', 'All Types') : `${ARCHETYPES[a as keyof typeof ARCHETYPES].icon} ${ARCHETYPES[a as keyof typeof ARCHETYPES].label}`}
            </button>
          ))}
        </div>

        <div className="codex-filter-row">
          <span className="codex-filter-label">{bi('หมวด:', 'Role:')}</span>
          {([
            { id: 'ALL', label: bi('ทั้งหมด', 'All') },
            { id: 'new', label: bi(`✨ การ์ดใหม่ (${NEW_CARD_IDS.size})`, `✨ New Cards (${NEW_CARD_IDS.size})`) },
            { id: 'attack', label: bi('⚔️ โจมตี', '⚔️ Attack') },
            { id: 'defense', label: bi('🛡️ ป้องกัน', '🛡️ Defense') },
            { id: 'counter', label: bi('🔄 โต้กลับ/หลบ', '🔄 Counter/Evade') },
            { id: 'passive', label: bi('✦ Passive', '✦ Passive') },
            { id: 'value', label: bi('🗝️ กุญแจ/Value', '🗝️ Key/Value') },
          ] as const).map((rf) => (
            <button
              key={rf.id}
              className={`codex-pill ${roleFilter === rf.id ? 'active' : ''}`}
              style={rf.id === 'new' ? { borderColor: '#f59e0b', color: '#fef08a' } : undefined}
              onClick={() => { sfx.playClick(); setRoleFilter(rf.id); }}
            >
              {rf.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ fontSize: 13, color: 'var(--text-dim)', marginBottom: 12 }}>
        {bi('แสดงผล', 'Showing')} <strong style={{ color: '#00F0FF' }}>{filtered.length}</strong> {bi('ใบ', 'cards')}
      </div>

      {/* Card Grid */}
      <div className="codex-grid">
        {filtered.map((card) => (
          <CardVisual
            key={card.id}
            card={card}
            playable
            badgeRight={NEW_CARD_IDS.has(card.id) ? '✨ NEW' : undefined}
            footerLeft={<span style={{ fontSize: 10.5, color: 'var(--text-dim)' }}>#{card.id}</span>}
            footerRight={
              card.price > 0 ? (
                <span style={{ color: 'var(--gold-light)', fontSize: 11 }}>{card.price} G</span>
              ) : (
                <span style={{ color: RARITIES[card.rarity].color, fontSize: 10.5 }}>
                  {card.secretNpcSource ? '✨ Secret NPC' : card.rarity === 'unique' ? '📜 Quest' : '🌠 Event'}
                </span>
              )
            }
            onMouseEnter={() => sfx.playCardHover()}
            onClick={() => { sfx.playClick(); setSelectedCard(card); }}
          />
        ))}
      </div>

      {/* Card Detail Modal */}
      {selectedCard && (
        <div className="modal-backdrop" onClick={() => setSelectedCard(null)}>
          <div className="modal-panel codex-detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="codex-detail-layout">
              <div style={{ width: 210, flexShrink: 0 }}>
                <CardVisual card={selectedCard} />
              </div>
              <div className="codex-detail-info">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className={`tier-pill tier-${selectedCard.rarity}`}>{RARITIES[selectedCard.rarity].label.toUpperCase()}</span>
                  <span style={{ fontSize: 12, color: ARCHETYPES[selectedCard.arch].color, fontWeight: 700 }}>
                    {ARCHETYPES[selectedCard.arch].icon} {ARCHETYPES[selectedCard.arch].label}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>ID: {selectedCard.id}</span>
                  {NEW_CARD_IDS.has(selectedCard.id) && (
                    <span className="pill" style={{ fontSize: 10.5, padding: '1px 7px', borderColor: '#f59e0b', color: '#fef08a' }}>
                      ✨ การ์ดใหม่!
                    </span>
                  )}
                </div>
                <h2 style={{ margin: '8px 0 6px', color: 'var(--gold-light)' }}>{selectedCard.name}</h2>
                <p style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 14 }}>{selectedCard.desc}</p>

                <div className="codex-meta-list">
                  <div><strong>ค่าชื่อเสียง (🌟 Fame):</strong> +{RARITIES[selectedCard.rarity].score} Fame</div>
                  <div><strong>จำกัดจำนวนบนเกาะ:</strong> {selectedCard.limit === 99 ? 'ไม่จำกัด (∞)' : `${selectedCard.limit} ใบ`}</div>
                  {selectedCard.passiveBoard && (
                    <div>
                      <strong>คุณสมบัติพิเศษ:</strong>{' '}
                      <span style={{ color: '#6ee7b7' }}>
                        ♾️ Passive (ต้องใส่ใน Battle Deck จึงจะแสดงผลและทำงาน · ไม่ขึ้นมือตอนสู้ · ห้ามขโมย)
                      </span>
                    </div>
                  )}
                  <div>
                    <strong>แหล่งได้รับ:</strong>{' '}
                    {selectedCard.kind === 'value'
                      ? `🛒 พ่อค้าเร่พเนจรบนถนน (5%) — ไม่ขึ้นมือตอนสู้ · ขายคืนเมืองได้ ${selectedCard.sellPrice ?? selectedCard.price} G หรือเก็บเป็นกุญแจลับกับ NPC!`
                      : selectedCard.secretNpcSource
                      ? `✨ รางวัลเควสลับจาก NPC (${selectedCard.secretNpcSource})`
                      : selectedCard.citySource
                      ? `📜 รางวัลเควสประจำเมือง (${selectedCard.citySource}) — เปิดเผยเมื่อส่งเควส`
                      : selectedCard.eventSource === 'arena_tournament'
                      ? `🏟️ รางวัลชนะ Colosseum Champion ใน NPC Event: Grand Arena Summon!`
                      : selectedCard.eventSource
                      ? `🌠 รางวัล Server Event (${selectedCard.eventSource})`
                      : NEW_CARD_IDS.has(selectedCard.id)
                      ? `🏪 ร้านค้าในเมือง (${selectedCard.price} G), ดรอปจากมอนสเตอร์ และ NPC Special Events (ช่างตีเหล็ก / ตัวตลก / นักเล่นแร่แปรธาตุ)`
                      : `🏪 ร้านค้าในเมือง (${selectedCard.price} G) & ดรอปจากมอนสเตอร์`}
                  </div>
                </div>

                <button className="btn btn-ghost" style={{ marginTop: 16 }} onClick={() => setSelectedCard(null)}>
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== WORLD & 8 ZONES SHOWCASE ====================
export const PortalWorld: React.FC<{ onGoPlay: () => void }> = ({ onGoPlay }) => {
  const { t, bi } = useI18n();
  return (
    <div className="portal-page">
      <div className="portal-header">
        <h1>{t('worldTitle')}</h1>
        <p>{t('worldSubtitle', { nodes: NODES.length })}</p>
      </div>

      {/* Continent Hero Preview */}
      <div className="world-continent-card">
        <img src="/assets/maps/jnz_continent_map.jpg" alt="JNZ Continent Map" className="world-continent-img" />
        <div className="world-continent-caption">
          <h3>{bi('🌍 ทวีป Journey Nexus Zenith', '🌍 Continent of Journey Nexus Zenith')}</h3>
          <p>
            {bi(
              'เชื่อมโยงทั้ง 8 เขตเข้าด้วยกันด้วยประตูชายแดน 14 เส้นทางและเสาวาร์ปโบราณ — เดินทางข้ามโซนได้อิสระเพื่อล่าการ์ดเฉพาะทางในแต่ละเมือง',
              'All 8 zones are interconnected by 14 border gates and ancient warp portals — roam freely to hunt specialty cards and clues in every city.'
            )}
          </p>
        </div>
      </div>

      {/* 8 Zones Grid */}
      <h2 className="portal-section-title">{bi(`🧭 เจาะลึกทั้ง 8 เขต (${NODES.length} ช่องถนนจริง)`, `🧭 Explore All 8 Zones (${NODES.length} Calibrated Road Tiles)`)}</h2>
      <div className="zone-showcase-grid">
        {ZONES.map((z) => {
          const npc = CITY_NPCS[z.cityId];
          const zoneNodesCount = NODES.filter((n) => n.zoneId === z.id).length;
          return (
            <div key={z.id} className="zone-showcase-card" style={{ borderColor: `${z.color}66` }}>
              <div className="zone-thumb-wrap">
                <img src={ZONE_IMG[z.id]} alt={z.name} className="zone-thumb-img" loading="lazy" />
                <span className="zone-thumb-badge" style={{ background: `${z.color}dd`, color: '#090f1d' }}>
                  {z.icon} {z.name}
                </span>
              </div>
              <div className="zone-showcase-body">
                <h4 style={{ color: z.color }}>{bi(z.thaiName, z.name)}</h4>
                <p>{z.desc}</p>
                {npc && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, padding: '5px 8px', borderRadius: 8, background: 'rgba(9,15,29,0.75)', border: `1px solid ${npc.accent}44` }}>
                    {npc.portrait && (
                      <img src={npc.portrait} alt={npc.name} style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', border: `1.5px solid ${npc.accent}` }} />
                    )}
                    <div style={{ fontSize: 11.5, color: '#e2e8f0' }}>
                      <strong style={{ color: npc.accent }}>{npc.name}</strong>
                    </div>
                  </div>
                )}
                <div className="zone-links-row">
                  <span>📍 {zoneNodesCount} {bi('ช่องถนน', 'tiles')}</span>
                  <span>🔗 {bi(`เชื่อม ${z.connectedZones.length} เขต`, `${z.connectedZones.length} exits`)}</span>
                  <span>👾 {bi(`มอนสเตอร์ ${z.monsterIds.length} ชนิด`, `${z.monsterIds.length} monsters`)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Server Events */}
      <h2 className="portal-section-title">{bi('🌠 Server Events ประจำเกาะ (ชิงการ์ด LEGEND)', '🌠 Island Server Events (LEGEND Card Rewards)')}</h2>
      <div className="guide-grid-4">
        {SERVER_EVENTS.map((ev) => (
          <div key={ev.id} className="guide-card" style={{ borderColor: 'rgba(245,158,11,0.55)' }}>
            <div className="guide-step-num" style={{ color: '#F59E0B' }}>LEGEND EVENT</div>
            <h3>{ev.icon} {ev.name}</h3>
            <p>{ev.desc}</p>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', marginTop: 28 }}>
        <button className="jnz-hero-btn primary" onClick={() => { sfx.playClick(); onGoPlay(); }}>
          {t('worldGoPlay')}
        </button>
      </div>
    </div>
  );
};
