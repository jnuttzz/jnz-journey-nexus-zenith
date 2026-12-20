import React, { useEffect, useRef } from 'react';
import { VFX_ANIM_SEQUENCES, VFX_SPRITES } from '../data/assets';

export interface VfxBurst {
  id: number;
  kind: 'phy' | 'fire' | 'ice' | 'lightning' | 'mag' | 'poison' | 'cmb' | 'heal' | 'def' | 'cnt' | 'legend';
  target: 'enemy' | 'player' | 'center';
  heavy?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape: 'circle' | 'spark' | 'diamond' | 'bubble' | 'plus';
}

interface SpriteBurst {
  x: number;
  y: number;
  imgKey: keyof typeof VFX_SPRITES;
  tint: string;
  angle: number;
  rotSpeed: number;
  startSize: number;
  endSize: number;
  life: number;
  maxLife: number;
}

interface AnimSequenceBurst {
  x: number;
  y: number;
  seqKey: keyof typeof VFX_ANIM_SEQUENCES;
  tint: string | null; // null = keep original fiery colors
  size: number;
  angle: number;
  ticksPerFrame: number;
  tick: number;
  glow: string;
}

interface LightningBolt {
  points: { x: number; y: number }[];
  color: string;
  width: number;
  life: number;
  maxLife: number;
}

interface RingEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

interface Props {
  burst: VfxBurst | null;
}

function drawTintedSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  tint: string,
  drawW: number,
  drawH: number
) {
  const w = Math.max(2, Math.round(drawW));
  const h = Math.max(2, Math.round(drawH));
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return;
  octx.drawImage(img, 0, 0, w, h);
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = tint;
  octx.fillRect(0, 0, w, h);
  ctx.drawImage(off, -w / 2, -h / 2, w, h);
}

function buildJaggedBolt(x1: number, y1: number, x2: number, y2: number, segments = 9, jitter = 34): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [{ x: x1, y: y1 }];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const bx = x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter;
    const by = y1 + (y2 - y1) * t + (Math.random() - 0.5) * (jitter * 0.45);
    pts.push({ x: bx, y: by });
  }
  pts.push({ x: x2, y: y2 });
  return pts;
}

export const BattleVfxCanvas: React.FC<Props> = ({ burst }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const ringsRef = useRef<RingEffect[]>([]);
  const spritesRef = useRef<SpriteBurst[]>([]);
  const animsRef = useRef<AnimSequenceBurst[]>([]);
  const boltsRef = useRef<LightningBolt[]>([]);
  const imagesRef = useRef<Partial<Record<keyof typeof VFX_SPRITES, HTMLImageElement>>>({});
  const seqImagesRef = useRef<Record<keyof typeof VFX_ANIM_SEQUENCES, HTMLImageElement[]>>({
    phy: [],
    mag: [],
    cmb: [],
    def: [],
    cnt: [],
    legend: [],
  });

  useEffect(() => {
    (Object.keys(VFX_SPRITES) as (keyof typeof VFX_SPRITES)[]).forEach((key) => {
      const img = new Image();
      img.src = VFX_SPRITES[key];
      imagesRef.current[key] = img;
    });
    (Object.keys(VFX_ANIM_SEQUENCES) as (keyof typeof VFX_ANIM_SEQUENCES)[]).forEach((key) => {
      seqImagesRef.current[key] = VFX_ANIM_SEQUENCES[key].map((url) => {
        const img = new Image();
        img.src = url;
        return img;
      });
    });
  }, []);

  useEffect(() => {
    if (!burst || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const w = canvas.width;
    const h = canvas.height;
    const cx = w * 0.5;
    const cy = burst.target === 'enemy' ? h * 0.24 : burst.target === 'player' ? h * 0.72 : h * 0.48;

    const palette: Record<VfxBurst['kind'], string[]> = {
      phy: ['#EF4444', '#FF2A2A', '#FCA5A5', '#DC2626'],
      fire: ['#F97316', '#EF4444', '#FACC15', '#FED7AA'],
      ice: ['#E0F2FE', '#7DD3FC', '#38BDF8', '#FFFFFF'],
      lightning: ['#FEF08A', '#00F0FF', '#FFFFFF', '#38BDF8'],
      mag: ['#00F0FF', '#38BDF8', '#6366F1', '#E0F2FE'],
      poison: ['#22C55E', '#A3E635', '#16A34A', '#BEF264'],
      cmb: ['#10B981', '#34D399', '#6EE7B7', '#A7F3D0'],
      heal: ['#34D399', '#FEF08A', '#6EE7B7', '#FFFFFF'],
      def: ['#E2E8F0', '#94A3B8', '#FCD34D', '#38BDF8'],
      cnt: ['#C084FC', '#A855F7', '#E879F9', '#F5D0FE'],
      legend: ['#F59E0B', '#EF4444', '#FEF08A', '#FFFFFF'],
    };

    const colors = palette[burst.kind];
    const count = burst.kind === 'legend' ? 34 : burst.heavy ? 24 : 16;

    // 1. Spawn Tinted Frame-by-Frame Sequences & Elemental Effects!
    if (burst.kind === 'phy') {
      animsRef.current.push({
        x: cx, y: cy, seqKey: 'phy', tint: '#FF3333',
        size: burst.heavy ? 245 : 195, angle: -0.3, ticksPerFrame: 3, tick: 0, glow: '#EF4444',
      });
      spritesRef.current.push({
        x: cx, y: cy, imgKey: 'phySlash', tint: '#FF2A2A',
        angle: -0.45, rotSpeed: 0.04, startSize: 80, endSize: burst.heavy ? 235 : 185, life: 0, maxLife: 22,
      });
      if (burst.heavy) {
        animsRef.current.push({
          x: cx, y: cy, seqKey: 'phy', tint: '#FCA5A5',
          size: 230, angle: 0.65, ticksPerFrame: 3, tick: -5, glow: '#EF4444',
        });
      }
    } else if (burst.kind === 'fire') {
      animsRef.current.push({
        x: cx, y: cy, seqKey: 'legend', tint: null, // native fiery orange-red explosion!
        size: burst.heavy ? 265 : 210, angle: 0, ticksPerFrame: 2, tick: 0, glow: '#F97316',
      });
      spritesRef.current.push({
        x: cx, y: cy, imgKey: 'fire', tint: '#F97316',
        angle: 0, rotSpeed: 0.05, startSize: 70, endSize: burst.heavy ? 240 : 185, life: 0, maxLife: 26,
      });
    } else if (burst.kind === 'ice') {
      animsRef.current.push({
        x: cx, y: cy, seqKey: 'def', tint: '#BAE6FD',
        size: burst.heavy ? 245 : 195, angle: 0, ticksPerFrame: 2, tick: 0, glow: '#38BDF8',
      });
      spritesRef.current.push({
        x: cx, y: cy, imgKey: 'magBurst', tint: '#E0F2FE',
        angle: 0.25, rotSpeed: 0.03, startSize: 65, endSize: burst.heavy ? 230 : 180, life: 0, maxLife: 26,
      });
      spritesRef.current.push({
        x: cx, y: cy, imgKey: 'cmbFlare', tint: '#38BDF8',
        angle: 0.78, rotSpeed: -0.02, startSize: 55, endSize: 195, life: 0, maxLife: 28,
      });
    } else if (burst.kind === 'lightning') {
      // Real branching electric lightning bolts striking down onto the target!
      const boltCount = burst.heavy ? 4 : 3;
      for (let b = 0; b < boltCount; b++) {
        const sx = cx + (Math.random() - 0.5) * 140;
        const sy = Math.max(6, cy - 170);
        boltsRef.current.push({
          points: buildJaggedBolt(sx, sy, cx + (Math.random() - 0.5) * 32, cy + (Math.random() - 0.5) * 20, 9, 36),
          color: b % 2 === 0 ? '#FEF08A' : '#00F0FF',
          width: b === 0 ? 5.5 : 3.2,
          life: 0,
          maxLife: 18 + b * 3,
        });
      }
      animsRef.current.push({
        x: cx, y: cy, seqKey: 'cmb', tint: '#FEF08A',
        size: burst.heavy ? 240 : 190, angle: 0, ticksPerFrame: 2, tick: 0, glow: '#00F0FF',
      });
    } else if (burst.kind === 'mag') {
      animsRef.current.push({
        x: cx, y: cy, seqKey: 'mag', tint: '#00F0FF',
        size: burst.heavy ? 240 : 190, angle: 0, ticksPerFrame: 2, tick: 0, glow: '#00F0FF',
      });
      spritesRef.current.push({
        x: cx, y: cy, imgKey: 'magRune', tint: '#00F0FF',
        angle: 0, rotSpeed: 0.07, startSize: 60, endSize: burst.heavy ? 235 : 185, life: 0, maxLife: 28,
      });
    } else if (burst.kind === 'poison') {
      animsRef.current.push({
        x: cx, y: cy, seqKey: 'mag', tint: '#22C55E',
        size: burst.heavy ? 225 : 180, angle: 0, ticksPerFrame: 3, tick: 0, glow: '#A3E635',
      });
      spritesRef.current.push({
        x: cx, y: cy, imgKey: 'magBurst', tint: '#A3E635',
        angle: 0, rotSpeed: -0.04, startSize: 60, endSize: 185, life: 0, maxLife: 28,
      });
    } else if (burst.kind === 'cmb') {
      animsRef.current.push({
        x: cx, y: cy, seqKey: 'phy', tint: '#10B981',
        size: burst.heavy ? 235 : 190, angle: -0.25, ticksPerFrame: 2, tick: 0, glow: '#10B981',
      });
      spritesRef.current.push({
        x: cx, y: cy, imgKey: 'cmbScratch', tint: '#34D399',
        angle: 0.35, rotSpeed: 0.04, startSize: 70, endSize: 205, life: 0, maxLife: 22,
      });
    } else if (burst.kind === 'heal') {
      spritesRef.current.push({
        x: cx, y: cy, imgKey: 'light', tint: '#34D399',
        angle: 0, rotSpeed: 0.03, startSize: 70, endSize: 215, life: 0, maxLife: 30,
      });
      spritesRef.current.push({
        x: cx, y: cy, imgKey: 'defRing', tint: '#FEF08A',
        angle: 0, rotSpeed: -0.04, startSize: 55, endSize: 180, life: 0, maxLife: 28,
      });
    } else if (burst.kind === 'def') {
      animsRef.current.push({
        x: cx, y: cy, seqKey: 'def', tint: '#E2E8F0',
        size: 205, angle: 0, ticksPerFrame: 2, tick: 0, glow: '#FCD34D',
      });
      spritesRef.current.push({
        x: cx, y: cy, imgKey: 'defRing', tint: '#FCD34D',
        angle: 0, rotSpeed: 0.03, startSize: 70, endSize: 195, life: 0, maxLife: 26,
      });
    } else if (burst.kind === 'cnt') {
      animsRef.current.push({
        x: cx, y: cy, seqKey: 'cnt', tint: '#C084FC',
        size: 210, angle: 0, ticksPerFrame: 2, tick: 0, glow: '#A855F7',
      });
      spritesRef.current.push({
        x: cx, y: cy, imgKey: 'cntRing', tint: '#C084FC',
        angle: 0, rotSpeed: -0.06, startSize: 65, endSize: 190, life: 0, maxLife: 26,
      });
    } else if (burst.kind === 'legend') {
      animsRef.current.push({
        x: cx, y: cy, seqKey: 'legend', tint: null,
        size: 310, angle: 0, ticksPerFrame: 2, tick: 0, glow: '#F59E0B',
      });
      spritesRef.current.push({
        x: cx, y: cy, imgKey: 'magRune', tint: '#FEF08A',
        angle: 0, rotSpeed: 0.06, startSize: 90, endSize: 285, life: 0, maxLife: 32,
      });
    }

    // 2. Spawn Elemental Particles
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const isRising = burst.kind === 'heal' || burst.kind === 'poison' || burst.kind === 'fire';
      const spd = (burst.heavy || burst.kind === 'legend' ? 3.8 : 2.3) + Math.random() * 4.0;
      particlesRef.current.push({
        x: cx + (Math.random() - 0.5) * (isRising ? 95 : 28),
        y: cy + (Math.random() - 0.5) * (isRising ? 45 : 18),
        vx: isRising ? (Math.random() - 0.5) * 1.8 : Math.cos(ang) * spd,
        vy: isRising ? -(1.4 + Math.random() * 3.0) : Math.sin(ang) * spd,
        size: 3.5 + Math.random() * (burst.kind === 'legend' ? 6 : 4),
        color: colors[i % colors.length],
        life: 0,
        maxLife: 26 + Math.random() * 18,
        shape:
          burst.kind === 'heal'
            ? 'plus'
            : burst.kind === 'poison'
            ? 'bubble'
            : burst.kind === 'ice' || burst.kind === 'cmb'
            ? 'diamond'
            : burst.kind === 'phy' || burst.kind === 'lightning'
            ? 'spark'
            : 'circle',
      });
    }

    // 3. Shockwave Ring
    ringsRef.current.push({
      x: cx,
      y: cy,
      radius: 14,
      maxRadius: burst.kind === 'legend' ? 205 : burst.heavy ? 140 : 100,
      color: colors[0],
      life: 0,
      maxLife: burst.kind === 'legend' ? 32 : 24,
      lineWidth: burst.kind === 'legend' ? 6 : 3.5,
    });
  }, [burst]);

  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          // 1. Frame-by-Frame Sequences (tinted to match exact element!)
          animsRef.current = animsRef.current.filter((a) => {
            a.tick += 1;
            if (a.tick < 0) return true;
            const frames = seqImagesRef.current[a.seqKey];
            if (!frames || frames.length === 0) return false;
            const frameIdx = Math.floor(a.tick / a.ticksPerFrame);
            if (frameIdx >= frames.length) return false;
            const img = frames[frameIdx];
            if (img && img.complete && img.naturalWidth > 0) {
              const aspect = img.naturalWidth / img.naturalHeight;
              const drawW = aspect >= 1 ? a.size : a.size * aspect;
              const drawH = aspect >= 1 ? a.size / aspect : a.size;
              ctx.save();
              ctx.translate(a.x, a.y);
              ctx.rotate(a.angle);
              ctx.globalCompositeOperation = 'lighter';
              ctx.shadowColor = a.glow;
              ctx.shadowBlur = 22;
              if (a.tint) {
                drawTintedSprite(ctx, img, a.tint, drawW, drawH);
              } else {
                ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
              }
              ctx.restore();
            }
            return true;
          });

          // 2. Jagged Lightning Bolts
          boltsRef.current = boltsRef.current.filter((b) => {
            b.life += 1;
            const t = b.life / b.maxLife;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.max(0, 1 - t);
            ctx.strokeStyle = b.color;
            ctx.lineWidth = b.width * (1 - t * 0.4);
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.shadowColor = b.color;
            ctx.shadowBlur = 20;
            ctx.beginPath();
            b.points.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.stroke();
            // White hot core
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = Math.max(1.2, b.width * 0.35);
            ctx.stroke();
            ctx.restore();
            return b.life < b.maxLife;
          });

          // 3. Tinted Kenney Sprites
          spritesRef.current = spritesRef.current.filter((s) => {
            s.life += 1;
            const t = s.life / s.maxLife;
            const ease = 1 - Math.pow(1 - t, 3);
            const curSize = Math.round(s.startSize + (s.endSize - s.startSize) * ease);
            s.angle += s.rotSpeed;
            const img = imagesRef.current[s.imgKey];
            if (img && img.complete && img.naturalWidth > 0) {
              ctx.save();
              ctx.translate(s.x, s.y);
              ctx.rotate(s.angle);
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = Math.max(0, 1 - t * t);
              ctx.shadowColor = s.tint;
              ctx.shadowBlur = 22;
              drawTintedSprite(ctx, img, s.tint, curSize, curSize);
              ctx.restore();
            }
            return s.life < s.maxLife;
          });

          // 4. Shockwave Rings
          ringsRef.current = ringsRef.current.filter((r) => {
            r.life += 1;
            const t = r.life / r.maxLife;
            const ease = 1 - Math.pow(1 - t, 3);
            const curR = r.radius + (r.maxRadius - r.radius) * ease;
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - t);
            ctx.strokeStyle = r.color;
            ctx.lineWidth = r.lineWidth * (1 - t * 0.6);
            ctx.shadowColor = r.color;
            ctx.shadowBlur = 16;
            ctx.beginPath();
            ctx.arc(r.x, r.y, curR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            return r.life < r.maxLife;
          });

          // 5. Elemental Particles
          particlesRef.current = particlesRef.current.filter((p) => {
            p.life += 1;
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.94;
            p.vy *= 0.96;
            const t = p.life / p.maxLife;
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - t);
            ctx.fillStyle = p.color;
            ctx.strokeStyle = p.color;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 10;
            if (p.shape === 'diamond') {
              ctx.translate(p.x, p.y);
              ctx.rotate(Math.PI / 4);
              ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
            } else if (p.shape === 'spark') {
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(p.x - p.vx * 2.8, p.y - p.vy * 2.8);
              ctx.stroke();
            } else if (p.shape === 'bubble') {
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
              ctx.stroke();
            } else if (p.shape === 'plus') {
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.moveTo(p.x - p.size, p.y);
              ctx.lineTo(p.x + p.size, p.y);
              ctx.moveTo(p.x, p.y - p.size);
              ctx.lineTo(p.x, p.y + p.size);
              ctx.stroke();
            } else {
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size * (1 - t * 0.4), 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
            return p.life < p.maxLife;
          });
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return <canvas ref={canvasRef} width={880} height={420} className="battle-vfx-canvas" />;
};
