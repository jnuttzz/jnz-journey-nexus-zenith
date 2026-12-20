// Upgraded Tactile RPG & Boardgame Audio Engine (Spin Wheel + Layered Fantasy SFX, Zero 8-bit Beeps)

const SAMPLE_URLS = {
  wheelTick: '/assets/audio/wheel_tick.ogg',
  wheelTickAlt: '/assets/audio/wheel_tick2.ogg',
  wheelStop: '/assets/audio/wheel_stop.ogg',
  click: '/assets/audio/click.ogg',
  cardHover: '/assets/audio/card_hover.ogg',
  cardPlace: '/assets/audio/card_place.ogg',
  step: '/assets/audio/step.ogg',
  coin: '/assets/audio/coin.ogg',
  slashLight: '/assets/audio/slash_light.ogg',
  slashHeavy: '/assets/audio/slash_heavy.ogg',
  impactMetal: '/assets/audio/impact_metal.ogg',
  magicLight: '/assets/audio/magic_light.ogg',
  magicHeavy: '/assets/audio/magic_heavy.ogg',
  shield: '/assets/audio/shield.ogg',
  shieldAura: '/assets/audio/shield_aura.ogg',
  combo: '/assets/audio/combo.ogg',
  alert: '/assets/audio/alert.ogg',
  fanfare: '/assets/audio/fanfare.ogg',
  fireLight: '/assets/audio/fire_light.ogg',
  fireHeavy: '/assets/audio/fire_heavy.ogg',
  iceLight: '/assets/audio/ice_light.ogg',
  iceHeavy: '/assets/audio/ice_heavy.ogg',
  lightning: '/assets/audio/lightning.ogg',
  poison: '/assets/audio/poison.ogg',
  healGem: '/assets/audio/heal_gem.ogg',
  trapLock: '/assets/audio/trap_lock.ogg',
  trapChain: '/assets/audio/trap_chain.ogg',
  daggerSlice: '/assets/audio/dagger_slice.ogg',
  dragonRoar: '/assets/audio/dragon_roar.ogg',
  bellTime: '/assets/audio/bell_time.ogg',
  bookCast: '/assets/audio/book_cast.ogg',
} as const;

type SampleKey = keyof typeof SAMPLE_URLS;

type BgmMode = 'none' | 'explore' | 'battle' | 'boss';

interface ZoneBgmTheme {
  stepDur: number;
  bassSeq: number[];
  arp: number[];
  bassEvery: number;
  bassWave: OscillatorType;
  bassCutoff: number;
  melodyWave: OscillatorType;
  melodyCutoff: number;
  melodyDecay: number;
  melodyPattern: number[]; // step % 8 triggers
  padWave: OscillatorType;
  padThirdRatio: number; // 1.25 major, 1.189 minor
  accent?: 'anvil' | 'bell' | 'perc' | 'chime' | 'kalimba';
}

const ZONE_BGM_THEMES: Record<string, ZoneBgmTheme> = {
  // 1. Port Dawn — Bright Maritime Adventure (G Major / Mixolydian)
  z_dawn: {
    stepDur: 0.265,
    bassSeq: [98.0, 110.0, 130.81, 146.83], // G2, A2, C3, D3
    arp: [392.0, 440.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0],
    bassEvery: 4,
    bassWave: 'triangle',
    bassCutoff: 320,
    melodyWave: 'triangle',
    melodyCutoff: 1500,
    melodyDecay: 0.26,
    melodyPattern: [0, 2, 3, 4, 6, 7],
    padWave: 'sine',
    padThirdRatio: 1.25,
    accent: 'chime',
  },
  // 2. Ironforge Citadel — Heavy Dwarven Forge March (D Dorian)
  z_iron: {
    stepDur: 0.295,
    bassSeq: [73.42, 73.42, 87.31, 82.41], // D2, D2, F2, E2
    arp: [293.66, 329.63, 349.23, 440.0, 392.0, 349.23, 329.63, 293.66],
    bassEvery: 2,
    bassWave: 'sawtooth',
    bassCutoff: 240,
    melodyWave: 'sawtooth',
    melodyCutoff: 880,
    melodyDecay: 0.24,
    melodyPattern: [0, 2, 4, 5, 6],
    padWave: 'triangle',
    padThirdRatio: 1.189,
    accent: 'anvil',
  },
  // 3. Obsidian Peak — Volcanic Ancient Threat (E Phrygian Dominant)
  z_obsidian: {
    stepDur: 0.255,
    bassSeq: [82.41, 87.31, 82.41, 73.42], // E2, F2, E2, D2
    arp: [329.63, 349.23, 415.3, 440.0, 493.88, 440.0, 349.23, 329.63],
    bassEvery: 2,
    bassWave: 'sawtooth',
    bassCutoff: 310,
    melodyWave: 'sawtooth',
    melodyCutoff: 1100,
    melodyDecay: 0.22,
    melodyPattern: [0, 1, 3, 4, 6, 7],
    padWave: 'sawtooth',
    padThirdRatio: 1.189,
    accent: 'perc',
  },
  // 4. Aetherion Capital — Majestic Royal Court Fanfare (C Major / Lydian)
  z_aetherion: {
    stepDur: 0.315,
    bassSeq: [130.81, 98.0, 110.0, 87.31], // C3, G2, A2, F2
    arp: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 493.88],
    bassEvery: 4,
    bassWave: 'triangle',
    bassCutoff: 340,
    melodyWave: 'triangle',
    melodyCutoff: 1700,
    melodyDecay: 0.36,
    melodyPattern: [0, 2, 4, 6],
    padWave: 'sine',
    padThirdRatio: 1.25,
    accent: 'chime',
  },
  // 5. Frostspire Citadel — Crystalline Winter Music Box (F# Minor)
  z_frost: {
    stepDur: 0.345,
    bassSeq: [92.5, 82.41, 73.42, 82.41], // F#2, E2, D2, E2
    arp: [739.99, 880.0, 1108.73, 987.77, 880.0, 739.99, 659.25, 554.37],
    bassEvery: 8,
    bassWave: 'sine',
    bassCutoff: 260,
    melodyWave: 'sine',
    melodyCutoff: 2600,
    melodyDecay: 0.48,
    melodyPattern: [0, 2, 4, 5, 7],
    padWave: 'sine',
    padThirdRatio: 1.189,
    accent: 'bell',
  },
  // 6. Lunaris Sanctum — Mystical Enchanted Moonwood (A Minor / Dorian)
  z_lunaris: {
    stepDur: 0.32,
    bassSeq: [110.0, 98.0, 87.31, 98.0], // A2, G2, F2, G2
    arp: [440.0, 523.25, 659.25, 587.33, 659.25, 783.99, 587.33, 523.25],
    bassEvery: 4,
    bassWave: 'sine',
    bassCutoff: 280,
    melodyWave: 'sine',
    melodyCutoff: 1900,
    melodyDecay: 0.42,
    melodyPattern: [0, 3, 4, 6],
    padWave: 'sine',
    padThirdRatio: 1.189,
    accent: 'bell',
  },
  // 7. Mirage Bazaar — Exotic Desert Caravan (D Hijaz / Harmonic Minor)
  z_mirage: {
    stepDur: 0.25,
    bassSeq: [73.42, 77.78, 73.42, 65.41], // D2, Eb2, D2, C2
    arp: [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 392.0, 369.99],
    bassEvery: 4,
    bassWave: 'triangle',
    bassCutoff: 300,
    melodyWave: 'triangle',
    melodyCutoff: 1650,
    melodyDecay: 0.19,
    melodyPattern: [0, 1, 2, 4, 5, 6],
    padWave: 'sine',
    padThirdRatio: 1.25,
    accent: 'perc',
  },
  // 8. Coral Haven — Sunny Tropical Island Lagoon (F Major Pentatonic)
  z_coral: {
    stepDur: 0.275,
    bassSeq: [87.31, 130.81, 110.0, 98.0], // F2, C3, A2, G2
    arp: [349.23, 392.0, 440.0, 523.25, 587.33, 523.25, 440.0, 392.0],
    bassEvery: 4,
    bassWave: 'sine',
    bassCutoff: 320,
    melodyWave: 'sine',
    melodyCutoff: 1800,
    melodyDecay: 0.21,
    melodyPattern: [0, 2, 3, 5, 6],
    padWave: 'sine',
    padThirdRatio: 1.25,
    accent: 'kalimba',
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterComp: DynamicsCompressorNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private buffers = new Map<SampleKey, AudioBuffer>();
  private loading = new Set<SampleKey>();
  private preloaded = false;
  public muted = false;
  public bgmMuted = false;
  private bgmMode: BgmMode = 'none';
  private bgmZoneId = 'z_dawn';
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmNextTime = 0;
  private visListenerBound = false;
  private lastHitTime = 0;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        // OpenGame game-audio.md: route sfxBus + musicBus through one master compressor (true peak <= -3 dBFS)
        this.masterComp = this.ctx.createDynamicsCompressor();
        this.masterComp.threshold.value = -10;
        this.masterComp.knee.value = 12;
        this.masterComp.ratio.value = 6;
        this.masterComp.attack.value = 0.004;
        this.masterComp.release.value = 0.14;
        this.masterComp.connect(this.ctx.destination);

        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = 0.9;
        this.sfxBus.connect(this.masterComp);

        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = this.bgmMuted ? 0 : 0.13;
        this.musicBus.connect(this.masterComp);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.preloaded) {
      this.preloaded = true;
      (Object.keys(SAMPLE_URLS) as SampleKey[]).forEach((k) => {
        void this.loadSample(k);
      });
    }
    if (typeof document !== 'undefined' && !this.visListenerBound) {
      this.visListenerBound = true;
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          this.ctx.suspend().catch(() => {});
        } else if (!this.muted) {
          this.ctx.resume().catch(() => {});
          this.bgmNextTime = this.ctx.currentTime + 0.08;
        }
      });
    }
    if (this.ctx && this.bgmMode !== 'none' && !this.bgmMuted && this.bgmTimer === null) {
      this.startBgmScheduler();
    }
    return this.ctx;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.ctx) {
      if (mute) {
        this.ctx.suspend().catch(() => {});
      } else {
        this.ctx.resume().catch(() => {});
        this.bgmNextTime = this.ctx.currentTime + 0.08;
      }
    }
  }

  public setBgmMuted(mute: boolean): void {
    this.bgmMuted = mute;
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(mute ? 0 : 0.13, this.ctx.currentTime, 0.08);
    }
    if (!mute && this.bgmMode !== 'none') {
      this.ensureCtx();
      this.startBgmScheduler();
    }
  }

  public setBgmZone(zoneId: string): void {
    const nextZone = ZONE_BGM_THEMES[zoneId] ? zoneId : 'z_dawn';
    if (this.bgmZoneId === nextZone) return;
    this.bgmZoneId = nextZone;
    this.bgmStep = 0;
    // Gentle micro-crossfade dip so zone music transitions feel smooth
    if (this.musicBus && this.ctx && !this.bgmMuted && !this.muted && this.bgmMode === 'explore') {
      const now = this.ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setTargetAtTime(0.035, now, 0.05);
      this.musicBus.gain.setTargetAtTime(0.13, now + 0.16, 0.18);
    }
  }

  public setBgmMode(mode: BgmMode): void {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    this.bgmStep = 0;
    if (mode === 'none') {
      this.stopBgmScheduler();
      return;
    }
    if (this.ctx && !this.muted && !this.bgmMuted) {
      this.bgmNextTime = this.ctx.currentTime + 0.06;
      this.startBgmScheduler();
    }
  }

  // OpenGame game-audio.md: duck BGM -4 to -6 dB briefly on critical hits & fanfare
  public duckBgm(durationSec = 0.45): void {
    if (!this.musicBus || !this.ctx || this.bgmMuted || this.muted) return;
    const now = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setTargetAtTime(0.055, now, 0.025);
    this.musicBus.gain.setTargetAtTime(0.13, now + durationSec, 0.16);
  }

  private stopBgmScheduler(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private startBgmScheduler(): void {
    if (this.bgmTimer !== null || !this.ctx) return;
    this.bgmNextTime = Math.max(this.bgmNextTime, this.ctx.currentTime + 0.05);
    // Look-ahead scheduler anchored to ctx.currentTime (zero drift!)
    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || this.muted || this.bgmMuted || this.bgmMode === 'none' || this.ctx.state !== 'running') return;
      const ahead = 0.18;
      while (this.bgmNextTime < this.ctx.currentTime + ahead) {
        this.scheduleBgmBeat(this.bgmStep, this.bgmNextTime);
        const zoneTheme = ZONE_BGM_THEMES[this.bgmZoneId] ?? ZONE_BGM_THEMES.z_dawn;
        const stepDur = this.bgmMode === 'boss' ? 0.21 : this.bgmMode === 'battle' ? 0.24 : zoneTheme.stepDur;
        this.bgmNextTime += stepDur;
        this.bgmStep = (this.bgmStep + 1) % 32;
      }
    }, 60);
  }

  private scheduleBgmBeat(step: number, when: number): void {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;

    if (this.bgmMode === 'explore') {
      const th = ZONE_BGM_THEMES[this.bgmZoneId] ?? ZONE_BGM_THEMES.z_dawn;
      const barIdx = Math.floor(step / 8) % th.bassSeq.length;
      const stepInBar = step % 8;

      // 1. Zone Bassline
      if (step % th.bassEvery === 0) {
        const bassFreq = th.bassSeq[barIdx];
        const osc = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = th.bassWave;
        osc.frequency.setValueAtTime(bassFreq, when);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(th.bassCutoff, when);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(0.32, when + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, when + (th.bassEvery >= 4 ? 0.85 : 0.42));
        osc.connect(flt);
        flt.connect(g);
        g.connect(this.musicBus);
        osc.start(when);
        osc.stop(when + 0.9);
      }

      // 2. Zone Signature Melody / Pluck
      if (th.melodyPattern.includes(stepInBar)) {
        const note = th.arp[(step + barIdx) % th.arp.length];
        const osc = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = th.melodyWave;
        osc.frequency.setValueAtTime(note, when);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(th.melodyCutoff, when);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(th.accent === 'kalimba' ? 0.2 : 0.16, when + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, when + th.melodyDecay);
        osc.connect(flt);
        flt.connect(g);
        g.connect(this.musicBus);
        osc.start(when);
        osc.stop(when + th.melodyDecay + 0.04);
      }

      // 3. Zone Atmospheric Chord Pad Swell (root + third + fifth)
      if (stepInBar === 0) {
        const root = th.bassSeq[barIdx] * 2;
        const third = root * th.padThirdRatio;
        const fifth = root * 1.498;
        [root, third, fifth].forEach((freq) => {
          const osc = ctx.createOscillator();
          const flt = ctx.createBiquadFilter();
          const g = ctx.createGain();
          osc.type = th.padWave;
          osc.frequency.setValueAtTime(freq, when);
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(900, when);
          g.gain.setValueAtTime(0.0001, when);
          g.gain.linearRampToValueAtTime(0.068, when + 0.35);
          g.gain.exponentialRampToValueAtTime(0.0001, when + 1.95);
          osc.connect(flt);
          flt.connect(g);
          g.connect(this.musicBus!);
          osc.start(when);
          osc.stop(when + 2.0);
        });
      }

      // 4. Zone Flavor Accent (Anvil / Ice Bell / Desert Perc / Royal Chime / Island Kalimba)
      if (th.accent === 'anvil' && (stepInBar === 2 || stepInBar === 6)) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1180, when);
        osc.frequency.exponentialRampToValueAtTime(840, when + 0.18);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(0.08, when + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);
        osc.connect(g);
        g.connect(this.musicBus);
        osc.start(when);
        osc.stop(when + 0.24);
      } else if (th.accent === 'bell' && stepInBar === 4) {
        const bellFreq = th.arp[(barIdx * 2) % th.arp.length] * 2;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bellFreq, when);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(0.075, when + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.65);
        osc.connect(g);
        g.connect(this.musicBus);
        osc.start(when);
        osc.stop(when + 0.68);
      } else if (th.accent === 'perc' && (stepInBar === 0 || stepInBar === 3 || stepInBar === 6)) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(stepInBar === 0 ? 150 : 240, when);
        osc.frequency.exponentialRampToValueAtTime(65, when + 0.08);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(0.11, when + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
        osc.connect(g);
        g.connect(this.musicBus);
        osc.start(when);
        osc.stop(when + 0.1);
      } else if (th.accent === 'chime' && stepInBar === 0 && step % 16 === 0) {
        const chimeFreq = th.arp[0] * 2;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(chimeFreq, when);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(0.065, when + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.55);
        osc.connect(g);
        g.connect(this.musicBus);
        osc.start(when);
        osc.stop(when + 0.58);
      } else if (th.accent === 'kalimba' && (stepInBar === 1 || stepInBar === 5)) {
        const kFreq = th.arp[(stepInBar + barIdx) % th.arp.length] * 1.5;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(kFreq, when);
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(0.085, when + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.14);
        osc.connect(g);
        g.connect(this.musicBus);
        osc.start(when);
        osc.stop(when + 0.16);
      }
      return;
    }

    // Battle & Boss Musical Scales (D Minor battle / D Phrygian boss)
    const battleArp = [293.66, 349.23, 440.0, 466.16, 587.33, 466.16, 440.0, 349.23];
    const bossArp = [293.66, 311.13, 440.0, 466.16, 587.33, 466.16, 311.13, 293.66];

    const arp = this.bgmMode === 'boss' ? bossArp : battleArp;
    const bassSeq =
      this.bgmMode === 'boss'
        ? [73.42, 73.42, 77.78, 87.31]
        : [73.42, 87.31, 98.0, 82.41];

    // 1. Warm filtered bass on every 2nd step
    if (step % 2 === 0) {
      const bassFreq = bassSeq[Math.floor(step / 8) % bassSeq.length];
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bassFreq, when);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(this.bgmMode === 'boss' ? 380 : 280, when);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(0.28, when + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.38);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.musicBus);
      osc.start(when);
      osc.stop(when + 0.42);
    }

    // 2. Intense synth pluck melody
    const note = arp[(step + Math.floor(step / 8)) % arp.length];
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(note, when);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(this.bgmMode === 'boss' ? 1800 : 1200, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(0.14, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.28);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.musicBus);
    osc.start(when);
    osc.stop(when + 0.3);

    // 3. Soft chord pad swell every 8 steps
    if (step % 8 === 0) {
      const root = bassSeq[Math.floor(step / 8) % bassSeq.length] * 2;
      const fifth = root * 1.498;
      [root, fifth].forEach((freq) => {
        const osc2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq, when);
        g2.gain.setValueAtTime(0.0001, when);
        g2.gain.linearRampToValueAtTime(0.09, when + 0.35);
        g2.gain.exponentialRampToValueAtTime(0.0001, when + 1.85);
        osc2.connect(g2);
        g2.connect(this.musicBus!);
        osc2.start(when);
        osc2.stop(when + 1.9);
      });
    }
  }

  private async loadSample(key: SampleKey): Promise<AudioBuffer | null> {
    if (this.buffers.has(key)) return this.buffers.get(key)!;
    if (this.loading.has(key)) return null;
    const ctx = this.ctx;
    if (!ctx) return null;
    this.loading.add(key);
    try {
      const res = await fetch(SAMPLE_URLS[key]);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const buf = await ctx.decodeAudioData(arr);
      this.buffers.set(key, buf);
      return buf;
    } catch {
      return null;
    } finally {
      this.loading.delete(key);
    }
  }

  private playAt(key: SampleKey, volume = 0.45, playbackRate = 1.0, delaySec = 0): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const trigger = (buf: AudioBuffer) => {
      if (this.muted || !this.ctx) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = playbackRate;
      const gain = this.ctx.createGain();
      gain.gain.value = volume;
      src.connect(gain);
      gain.connect(this.sfxBus ?? this.ctx.destination);
      src.start(this.ctx.currentTime + Math.max(0, delaySec));
    };

    const cached = this.buffers.get(key);
    if (cached) {
      trigger(cached);
    } else {
      void this.loadSample(key).then((buf) => {
        if (buf) trigger(buf);
      });
    }
  }

  private chime(freq: number, dur: number, vol: number, delaySec = 0): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    osc.connect(gain);
    gain.connect(this.sfxBus ?? ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  // Crisp woody/ivory die clack for realistic 3D dice rattle & bounce
  private diceClack(pitchHz: number, vol: number, delaySec: number): void {
    const ctx = this.ensureCtx();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime + delaySec;

    // 1. Short resonant wood/ivory body tap
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitchHz, now);
    osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.48, now + 0.038);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
    osc.connect(g);
    g.connect(this.sfxBus ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.048);

    // 2. Crisp transient snap (filtered noise)
    this.noiseBurst(0.024, 'bandpass', pitchHz * 2.1, 3.2, vol * 0.65, delaySec);
  }

  playClick(): void {
    this.playAt('click', 0.34, 1.05);
  }

  playCardHover(): void {
    this.playAt('cardHover', 0.24, 1.08);
  }

  playCardPlace(): void {
    this.playAt('cardPlace', 0.42, 1.0);
  }

  // Realistic 3D Dice Shake -> Board Bounces -> Slam & Sparkle Chime (synced to 620ms DiceRollOverlay!)
  playDiceRoll(): void {
    this.ensureCtx();
    // Phase 1 (0.00 - 0.28s): Rapid dice tumble & clatter in mid-air
    const rattleTimes = [0.0, 0.055, 0.105, 0.16, 0.215, 0.275];
    rattleTimes.forEach((t, i) => {
      const pitch = 1150 + (i % 3) * 180 + Math.random() * 90;
      this.diceClack(pitch, 0.22 + i * 0.015, t);
    });
    // Phase 2 (0.35 - 0.54s): Decelerating bounces on the game board
    this.diceClack(920, 0.3, 0.35);
    this.diceClack(780, 0.34, 0.45);
    this.diceClack(660, 0.32, 0.54);
    // Phase 3 (0.62s): Exact landing slam + celebratory chime!
    this.diceClack(520, 0.42, 0.61);
    this.playAt('wheelStop', 0.38, 1.08, 0.61);
    this.chime(1046.5, 0.22, 0.08, 0.62);
    this.chime(1318.5, 0.28, 0.09, 0.68);
  }

  playStep(): void {
    this.playAt('step', 0.36, 1.15);
  }

  playCoin(): void {
    if (this.muted) return;
    // Crisp RPG shop purchase: subtle card snap + sparkling metallic gold chime (B5 -> E6 -> G#6)
    this.playAt('cardPlace', 0.28, 1.15);
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const out = this.sfxBus ?? ctx.destination;
    const now = ctx.currentTime;
    const notes = [
      { freq: 987.77, t: 0.0, dur: 0.14, gain: 0.16 },
      { freq: 1318.51, t: 0.065, dur: 0.18, gain: 0.18 },
      { freq: 1661.22, t: 0.135, dur: 0.26, gain: 0.14 },
    ];
    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      overtone.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.t);
      overtone.frequency.setValueAtTime(n.freq * 2, now + n.t);
      g.gain.setValueAtTime(0.0001, now + n.t);
      g.gain.exponentialRampToValueAtTime(n.gain, now + n.t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.dur);
      osc.connect(g);
      overtone.connect(g);
      g.connect(out);
      osc.start(now + n.t);
      overtone.start(now + n.t);
      osc.stop(now + n.t + n.dur + 0.02);
      overtone.stop(now + n.t + n.dur + 0.02);
    });
  }

  playSlash(heavy = false): void {
    const now = performance.now();
    if (now - this.lastHitTime < 45) return;
    this.lastHitTime = now;
    if (heavy) {
      this.playAt('slashHeavy', 0.52, 0.96);
      this.playAt('impactMetal', 0.48, 0.92, 0.05);
    } else {
      this.playAt('slashLight', 0.44, 1.06);
    }
  }

  playMagic(heavy = false): void {
    if (heavy) {
      this.playAt('magicHeavy', 0.54, 0.96);
      this.chime(880, 0.32, 0.07, 0.04);
    } else {
      this.playAt('magicLight', 0.46, 1.04);
    }
  }

  private noiseBurst(dur: number, filterType: BiquadFilterType, freq: number, q: number, vol: number, delaySec = 0): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const count = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, count, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < count; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (count * 0.42));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  playCombo(chain = 1): void {
    const pitch = Math.min(1.45, 1.0 + chain * 0.1);
    this.playAt('daggerSlice', 0.46, pitch);
    this.playAt('daggerSlice', 0.36, pitch + 0.16, 0.08);
    this.noiseBurst(0.11, 'highpass', 2400 * pitch, 1.2, 0.08, 0.02);
  }

  playShield(): void {
    // Crisp arcane barrier shimmer + solid metallic guard (no cooking pot!)
    this.playAt('impactMetal', 0.28, 1.35);
    this.playAt('shieldAura', 0.44, 1.05, 0.02);
    this.chime(587.33, 0.26, 0.06, 0.03);
  }

  playFire(heavy = false): void {
    this.playAt(heavy ? 'fireHeavy' : 'fireLight', heavy ? 0.58 : 0.48, heavy ? 0.92 : 1.04);
    this.noiseBurst(heavy ? 0.35 : 0.22, 'lowpass', 720, 1.1, heavy ? 0.18 : 0.11, 0.02);
  }

  playIce(heavy = false): void {
    // Howling frost wind + sharp crystalline ice-freeze chimes
    this.noiseBurst(heavy ? 0.42 : 0.28, 'bandpass', 3600, 3.2, 0.14, 0);
    this.playAt('iceLight', 0.38, 1.25, 0.04);
    this.chime(2093, 0.28, 0.07, 0.02);
    this.chime(2637, 0.32, 0.06, 0.09);
    if (heavy) {
      this.playAt('iceHeavy', 0.42, 1.08, 0.11);
      this.chime(3136, 0.4, 0.06, 0.16);
    }
  }

  playLightning(heavy = false): void {
    // Authentic crackling thunderbolt (sharp high-freq snap + deep rolling thunder!)
    this.noiseBurst(0.09, 'highpass', 3800, 1.0, 0.22, 0);
    this.noiseBurst(0.14, 'bandpass', 1800, 2.2, 0.2, 0.05);
    this.noiseBurst(heavy ? 0.55 : 0.38, 'lowpass', 240, 1.5, heavy ? 0.28 : 0.2, 0.07);
    if (heavy) {
      this.noiseBurst(0.11, 'highpass', 4200, 1.1, 0.2, 0.14);
    }
  }

  playPoison(heavy = false): void {
    // Corrosive bubbling acid hiss
    this.noiseBurst(0.28, 'bandpass', 1500, 3.5, 0.16, 0);
    this.noiseBurst(0.24, 'bandpass', 2200, 4.0, 0.13, 0.09);
    this.playAt('poison', heavy ? 0.38 : 0.28, 1.15, 0.04);
  }

  playHeal(heavy = false): void {
    this.playAt('healGem', 0.46, 1.02);
    this.chime(659.25, 0.25, 0.06, 0.03);
    this.chime(880, 0.3, 0.07, 0.1);
    if (heavy) this.chime(1318.5, 0.42, 0.08, 0.18);
  }

  playTrap(): void {
    this.playAt('trapLock', 0.44, 1.05);
    this.playAt('trapChain', 0.38, 1.0, 0.07);
  }

  playDagger(multi = false): void {
    this.playAt('daggerSlice', 0.45, 1.08);
    if (multi) this.playAt('daggerSlice', 0.42, 1.22, 0.11);
  }

  playDoubleSlash(): void {
    this.playAt('slashLight', 0.44, 1.06);
    this.playAt('slashHeavy', 0.5, 1.02, 0.14);
  }

  playDragon(): void {
    this.playAt('dragonRoar', 0.54, 0.96);
    this.playAt('fireHeavy', 0.52, 0.92, 0.12);
  }

  playChronos(): void {
    this.playAt('bellTime', 0.52, 0.98);
    this.playAt('magicLight', 0.42, 1.15, 0.08);
    this.chime(1568, 0.45, 0.07, 0.15);
  }

  playBookCast(): void {
    this.playAt('bookCast', 0.45, 1.05);
    this.playAt('magicLight', 0.4, 1.08, 0.06);
  }

  playAlert(): void {
    this.playAt('alert', 0.46, 0.95);
  }

  playFanfare(): void {
    this.duckBgm(1.1);
    this.playAt('fanfare', 0.52, 1.0);
  }
}

export const sfx = new SoundEngine();
