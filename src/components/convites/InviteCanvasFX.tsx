'use client';

import React, { useEffect, useRef } from 'react';
import { INVITE_THEMES } from '@/lib/convites/themes';
import type { InviteThemeId } from '@/types/convites';

export interface InviteCanvasFXProps {
  theme: InviteThemeId;
  stage: 1 | 2 | 3;
  lightsLit: boolean;
  starFlight: { count: number; nx: number; ny: number };
  giftBurst: { count: number; nx: number; ny: number };
}

interface SkyStar {
  nx: number;
  ny: number;
  r: number;
  phase: number;
  speed: number;
}

interface BokehOrb {
  nx: number;
  ny: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  warm: boolean;
  phase: number;
}

interface SnowFlake {
  nx: number;
  ny: number;
  vy: number;
  r: number;
  phase: number;
  alpha: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  drag: number;
  twinkle?: boolean;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  tilt: number;
  tiltSpeed: number;
  spin: number;
  spinSpeed: number;
  life: number;
  maxLife: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  ringStroke?: boolean;
}

interface FireworkRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  altColor: string;
  trail: { x: number; y: number }[];
}

interface TrailPoint {
  x: number;
  y: number;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) {
    return `rgba(251, 191, 36, ${alpha})`;
  }
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function cubicBezier(
  t: number,
  p0: number,
  p1: number,
  p2: number,
  p3: number
): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

const CONFETTI_PALETTE: Record<InviteThemeId, string[]> = {
  inauguracao: ['#FEF08A', '#FBBF24', '#F59E0B', '#FFFFFF', '#FB923C'],
  aniversario: ['#F472B6', '#FBBF24', '#38BDF8', '#34D399', '#FFFFFF', '#A855F7'],
  natal: ['#EF4444', '#FBBF24', '#10B981', '#FFFFFF', '#FDE68A'],
  clube: ['#00C8FF', '#00C2A8', '#FFFFFF', '#FDE68A', '#38BDF8']
};

/**
 * Motor de VFX em HTML5 Canvas a 60fps em primeiro plano (z-30):
 * - Roda sempre ao clicar nos ícones, independente de prefers-reduced-motion do SO
 * - Toque 1: explosão imediata no clique + cometa dourado em curva de Bézier + onda de impacto
 * - Toque 2: faíscas de tensão + fonte de 130 confetes 3D + 5 foguetes luminosos com explosão dupla
 */
export function InviteCanvasFX({
  theme,
  stage,
  lightsLit,
  starFlight,
  giftBurst
}: InviteCanvasFXProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stateRef = useRef({
    theme,
    stage,
    lightsLit
  });

  useEffect(() => {
    stateRef.current = { theme, stage, lightsLit };
  }, [theme, stage, lightsLit]);

  const flightRef = useRef<{
    active: boolean;
    startTime: number;
    impacted: boolean;
    startNx: number;
    startNy: number;
    trail: TrailPoint[];
  }>({
    active: false,
    startTime: 0,
    impacted: false,
    startNx: 0.5,
    startNy: 0.45,
    trail: []
  });

  const particlesRef = useRef<{
    sparks: Spark[];
    confetti: ConfettiPiece[];
    shockwaves: Shockwave[];
    rockets: FireworkRocket[];
    timers: number[];
  }>({
    sparks: [],
    confetti: [],
    shockwaves: [],
    rockets: [],
    timers: []
  });

  // Toque 1: explosão imediata + lançamento do cometa a partir das coordenadas exatas do botão
  useEffect(() => {
    if (starFlight.count <= 0) return;
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    const w = rect?.width || 390;
    const h = rect?.height || 780;
    const ox = w * starFlight.nx;
    const oy = h * starFlight.ny;
    const accent = INVITE_THEMES[stateRef.current.theme].accentColor;

    particlesRef.current.shockwaves.push({
      x: ox,
      y: oy,
      radius: 10,
      maxRadius: Math.min(w, h) * 0.34,
      alpha: 0.95,
      color: '#FDE047',
      ringStroke: true
    });

    for (let i = 0; i < 28; i += 1) {
      const theta = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.25;
      const speed = 2.0 + Math.random() * 5.2;
      particlesRef.current.sparks.push({
        x: ox,
        y: oy,
        vx: Math.cos(theta) * speed,
        vy: Math.sin(theta) * speed,
        size: 1.8 + Math.random() * 2.6,
        life: 0,
        maxLife: 28 + Math.random() * 18,
        color: i % 2 === 0 ? '#FFFFFF' : accent,
        gravity: 0.04,
        drag: 0.95
      });
    }

    flightRef.current = {
      active: true,
      startTime: performance.now(),
      impacted: false,
      startNx: starFlight.nx,
      startNy: starFlight.ny,
      trail: []
    };
  }, [starFlight]);

  // Toque 2: faíscas imediatas (0ms) -> explosão de 130 confetes 3D + 5 foguetes (300ms)
  useEffect(() => {
    if (giftBurst.count <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 390;
    const h = rect.height || 780;
    const activeTheme = stateRef.current.theme;
    const palette = CONFETTI_PALETTE[activeTheme];
    const accent = INVITE_THEMES[activeTheme].accentColor;
    const gx = w * giftBurst.nx;
    const gy = h * giftBurst.ny;

    // 0ms: pulso luminoso e faíscas ao redor da caixa enquanto ela treme
    particlesRef.current.shockwaves.push({
      x: gx,
      y: gy,
      radius: 14,
      maxRadius: Math.min(w, h) * 0.36,
      alpha: 0.85,
      color: accent,
      ringStroke: true
    });
    for (let i = 0; i < 28; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const speed = 1.4 + Math.random() * 3.8;
      particlesRef.current.sparks.push({
        x: gx + (Math.random() - 0.5) * 34,
        y: gy + (Math.random() - 0.5) * 20,
        vx: Math.cos(theta) * speed,
        vy: Math.sin(theta) * speed - 0.8,
        size: 1.5 + Math.random() * 2.2,
        life: 0,
        maxLife: 24 + Math.random() * 14,
        color: i % 2 === 0 ? '#FEF08A' : accent,
        gravity: 0.03,
        drag: 0.94
      });
    }

    // 300ms: tampa salta -> erupção de 130 confetes 3D + brilho dourado + 5 foguetes aéreos
    const tExplosion = window.setTimeout(() => {
      const c = canvasRef.current;
      const r = c?.getBoundingClientRect();
      const bw = r?.width || w;
      const bh = r?.height || h;
      const ox = bw * giftBurst.nx;
      const oy = bh * Math.max(0.2, giftBurst.ny - 0.04);

      particlesRef.current.shockwaves.push({
        x: ox,
        y: oy,
        radius: 16,
        maxRadius: Math.min(bw, bh) * 0.65,
        alpha: 0.95,
        color: accent,
        ringStroke: true
      });

      for (let i = 0; i < 130; i += 1) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.65;
        const speed = 5.4 + Math.random() * 10.2;
        particlesRef.current.confetti.push({
          x: ox + (Math.random() - 0.5) * 30,
          y: oy + (Math.random() - 0.5) * 14,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.8,
          w: 8 + Math.random() * 5,
          h: 5 + Math.random() * 3.5,
          color: palette[i % palette.length]!,
          tilt: Math.random() * Math.PI * 2,
          tiltSpeed: (Math.random() - 0.5) * 0.16,
          spin: Math.random() * Math.PI * 2,
          spinSpeed: 0.12 + Math.random() * 0.2,
          life: 0,
          maxLife: 145 + Math.random() * 75
        });
      }

      for (let i = 0; i < 45; i += 1) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
        const speed = 4.0 + Math.random() * 8.5;
        particlesRef.current.sparks.push({
          x: ox + (Math.random() - 0.5) * 20,
          y: oy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 1.8 + Math.random() * 2.4,
          life: 0,
          maxLife: 42 + Math.random() * 26,
          color: i % 3 === 0 ? '#FFFFFF' : '#FDE047',
          gravity: 0.09,
          drag: 0.96,
          twinkle: true
        });
      }

      // 5 foguetes luminosos subindo até o céu noturno
      const rocketSpecs = [
        { nx: 0.22, targetNy: 0.21, delay: 20 },
        { nx: 0.78, targetNy: 0.18, delay: 220 },
        { nx: 0.5, targetNy: 0.14, delay: 460 },
        { nx: 0.34, targetNy: 0.26, delay: 720 },
        { nx: 0.66, targetNy: 0.24, delay: 980 }
      ];

      rocketSpecs.forEach((spec, idx) => {
        const tRocket = window.setTimeout(() => {
          const rc = canvasRef.current;
          const rr = rc?.getBoundingClientRect();
          const rw = rr?.width || bw;
          const rh = rr?.height || bh;
          const startX = rw * (0.5 + (spec.nx - 0.5) * 0.3);
          const startY = rh * 0.64;
          const targetX = rw * spec.nx;
          const targetY = rh * spec.targetNy;
          const framesToApex = 22;

          particlesRef.current.rockets.push({
            x: startX,
            y: startY,
            vx: (targetX - startX) / framesToApex,
            vy: (targetY - startY) / framesToApex,
            targetY,
            color: palette[idx % palette.length]!,
            altColor: palette[(idx + 2) % palette.length]!,
            trail: []
          });
        }, spec.delay);
        particlesRef.current.timers.push(tRocket);
      });
    }, 300);

    particlesRef.current.timers.push(tExplosion);
  }, [giftBurst]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || 390;
      height = rect.height || 780;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    observer?.observe(canvas);
    window.addEventListener('resize', resize);

    const skyStars: SkyStar[] = Array.from({ length: 36 }, () => ({
      nx: Math.random(),
      ny: Math.random() * 0.34,
      r: 0.7 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.02 + Math.random() * 0.035
    }));

    const bokehOrbs: BokehOrb[] = Array.from({ length: 24 }, (_, idx) => ({
      nx: Math.random(),
      ny: 0.14 + Math.random() * 0.8,
      vx: (Math.random() - 0.5) * 0.00025,
      vy: -0.0002 - Math.random() * 0.0003,
      radius: 10 + Math.random() * 26,
      alpha: 0.08 + Math.random() * 0.16,
      warm: idx % 3 !== 0,
      phase: Math.random() * Math.PI * 2
    }));

    const snowFlakes: SnowFlake[] = Array.from({ length: 58 }, () => ({
      nx: Math.random(),
      ny: Math.random(),
      vy: 0.0008 + Math.random() * 0.0015,
      r: 1.1 + Math.random() * 2.4,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.4 + Math.random() * 0.5
    }));

    let rafId = 0;
    let tick = 0;

    const render = (now: number) => {
      rafId = window.requestAnimationFrame(render);
      if (typeof document !== 'undefined' && document.hidden) return;

      tick += 1;
      const { theme: activeTheme, stage: activeStage, lightsLit: isLit } = stateRef.current;
      const def = INVITE_THEMES[activeTheme];
      ctx.clearRect(0, 0, width, height);

      // 1. Estrelas cintilantes no céu noturno
      for (const s of skyStars) {
        const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(tick * s.speed + s.phase));
        ctx.fillStyle = `rgba(255, 255, 255, ${twinkle * 0.8})`;
        ctx.beginPath();
        ctx.arc(s.nx * width, s.ny * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Bokeh atmosférico (brilha mais forte quando a loja acende)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const bokehBoost = isLit ? 1.4 : 0.75;
      for (const orb of bokehOrbs) {
        orb.nx += orb.vx;
        orb.ny += orb.vy;
        if (orb.ny < -0.05) orb.ny = 1.05;
        if (orb.nx < -0.05) orb.nx = 1.05;
        if (orb.nx > 1.05) orb.nx = -0.05;

        const ox = orb.nx * width;
        const oy = orb.ny * height;
        const pulse = 0.75 + 0.25 * Math.sin(tick * 0.02 + orb.phase);
        const alpha = Math.min(0.32, orb.alpha * bokehBoost * pulse);
        const baseColor = orb.warm ? def.accentColor : def.secondaryAccent;
        const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, orb.radius);
        grad.addColorStop(0, hexToRgba(baseColor, 0.36));
        grad.addColorStop(0.45, hexToRgba(baseColor, 0.14));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ox, oy, orb.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 3. Neve contínua no tema Natal
      if (activeTheme === 'natal') {
        for (const flake of snowFlakes) {
          flake.ny += flake.vy;
          flake.nx += Math.sin(tick * 0.02 + flake.phase) * 0.00045;
          if (flake.ny > 1.02) {
            flake.ny = -0.02;
            flake.nx = Math.random();
          }
          ctx.fillStyle = `rgba(255, 255, 255, ${flake.alpha})`;
          ctx.beginPath();
          ctx.arc(flake.nx * width, flake.ny * height, flake.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Micro faíscas orbitando a estrela antes do Toque 1
      if (activeStage === 1 && !flightRef.current.active && tick % 6 === 0) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 26 + Math.random() * 28;
        particlesRef.current.sparks.push({
          x: width * 0.5 + Math.cos(angle) * dist,
          y: height * 0.45 + Math.sin(angle) * dist,
          vx: (Math.random() - 0.5) * 0.45,
          vy: -0.4 - Math.random() * 0.55,
          size: 1.3 + Math.random() * 1.5,
          life: 0,
          maxLife: 34 + Math.random() * 20,
          color: '#FEF08A',
          gravity: -0.005,
          drag: 0.99
        });
      }

      // 5. Voo do cometa dourado no Toque 1
      if (flightRef.current.active) {
        const elapsed = now - flightRef.current.startTime;
        const duration = 820;
        const t = Math.min(1, elapsed / duration);
        const ease = 1 - Math.pow(1 - t, 2.2);

        const p0x = width * flightRef.current.startNx;
        const p0y = height * flightRef.current.startNy;
        const cx = cubicBezier(ease, p0x, width * 0.84, width * 0.22, width * 0.5);
        const cy = cubicBezier(ease, p0y, height * 0.21, height * 0.31, height * 0.5);

        flightRef.current.trail.push({ x: cx, y: cy });
        if (flightRef.current.trail.length > 30) {
          flightRef.current.trail.shift();
        }

        for (let k = 0; k < 4; k += 1) {
          particlesRef.current.sparks.push({
            x: cx + (Math.random() - 0.5) * 10,
            y: cy + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 2.6,
            vy: (Math.random() - 0.5) * 2.6 + 0.35,
            size: 1.7 + Math.random() * 2.7,
            life: 0,
            maxLife: 30 + Math.random() * 22,
            color: k === 0 ? '#FFFFFF' : k === 1 ? '#FEF08A' : def.accentColor,
            gravity: 0.045,
            drag: 0.96
          });
        }

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const trail = flightRef.current.trail;
        for (let i = 1; i < trail.length; i += 1) {
          const pPrev = trail[i - 1]!;
          const pCurr = trail[i]!;
          const ratio = i / trail.length;
          ctx.strokeStyle = `rgba(253, 224, 71, ${ratio * 0.78})`;
          ctx.lineWidth = ratio * 12;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pPrev.x, pPrev.y);
          ctx.lineTo(pCurr.x, pCurr.y);
          ctx.stroke();
        }

        // Cabeça do cometa com brilho estelar cruzado
        const headGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 42);
        headGlow.addColorStop(0, 'rgba(255, 255, 255, 1)');
        headGlow.addColorStop(0.24, 'rgba(254, 240, 138, 0.95)');
        headGlow.addColorStop(0.6, hexToRgba(def.accentColor, 0.45));
        headGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = headGlow;
        ctx.beginPath();
        ctx.arc(cx, cy, 42, 0, Math.PI * 2);
        ctx.fill();

        // Raios anamórficos de estrela na ponta do cometa
        ctx.strokeStyle = 'rgba(255, 251, 235, 0.92)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx - 26, cy);
        ctx.lineTo(cx + 26, cy);
        ctx.moveTo(cx, cy - 26);
        ctx.lineTo(cx, cy + 26);
        ctx.stroke();
        ctx.restore();

        if (t >= 1 && !flightRef.current.impacted) {
          flightRef.current.impacted = true;
          flightRef.current.active = false;
          particlesRef.current.shockwaves.push({
            x: cx,
            y: cy,
            radius: 12,
            maxRadius: Math.min(width, height) * 0.82,
            alpha: 0.95,
            color: def.accentColor,
            ringStroke: true
          });
          for (let i = 0; i < 52; i += 1) {
            const theta = (Math.PI * 2 * i) / 52 + (Math.random() - 0.5) * 0.2;
            const speed = 2.5 + Math.random() * 6.4;
            particlesRef.current.sparks.push({
              x: cx,
              y: cy,
              vx: Math.cos(theta) * speed,
              vy: Math.sin(theta) * speed,
              size: 1.9 + Math.random() * 2.5,
              life: 0,
              maxLife: 38 + Math.random() * 24,
              color: i % 2 === 0 ? '#FFFFFF' : def.accentColor,
              gravity: 0.05,
              drag: 0.95
            });
          }
        }
      }

      // 6. Foguetes de artifício subindo e detonando no céu
      for (let i = particlesRef.current.rockets.length - 1; i >= 0; i -= 1) {
        const rk = particlesRef.current.rockets[i]!;
        rk.trail.push({ x: rk.x, y: rk.y });
        if (rk.trail.length > 10) rk.trail.shift();
        rk.x += rk.vx;
        rk.y += rk.vy;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let j = 1; j < rk.trail.length; j += 1) {
          const p0 = rk.trail[j - 1]!;
          const p1 = rk.trail[j]!;
          const ratio = j / rk.trail.length;
          ctx.strokeStyle = `rgba(254, 240, 138, ${ratio * 0.85})`;
          ctx.lineWidth = ratio * 3.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (rk.y <= rk.targetY) {
          particlesRef.current.rockets.splice(i, 1);
          particlesRef.current.shockwaves.push({
            x: rk.x,
            y: rk.y,
            radius: 6,
            maxRadius: 92,
            alpha: 0.85,
            color: rk.color,
            ringStroke: true
          });

          // Anel externo + anel interno brilhante
          for (let k = 0; k < 54; k += 1) {
            const isInner = k >= 36;
            const countInRing = isInner ? 18 : 36;
            const ringIdx = isInner ? k - 36 : k;
            const theta = (Math.PI * 2 * ringIdx) / countInRing + (Math.random() - 0.5) * 0.14;
            const speed = isInner ? 1.2 + Math.random() * 1.8 : 2.6 + Math.random() * 3.6;
            particlesRef.current.sparks.push({
              x: rk.x,
              y: rk.y,
              vx: Math.cos(theta) * speed,
              vy: Math.sin(theta) * speed,
              size: isInner ? 2.0 : 1.7 + Math.random() * 2.0,
              life: 0,
              maxLife: 48 + Math.random() * 28,
              color: isInner ? '#FFFFFF' : k % 2 === 0 ? rk.color : rk.altColor,
              gravity: 0.055,
              drag: 0.96,
              twinkle: true
            });
          }
        }
      }

      // 7. Ondas de choque luminosas
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = particlesRef.current.shockwaves.length - 1; i >= 0; i -= 1) {
        const sw = particlesRef.current.shockwaves[i]!;
        sw.radius += (sw.maxRadius - sw.radius) * 0.14 + 3;
        sw.alpha *= 0.9;

        const ringGrad = ctx.createRadialGradient(
          sw.x,
          sw.y,
          Math.max(0, sw.radius * 0.4),
          sw.x,
          sw.y,
          sw.radius
        );
        ringGrad.addColorStop(0, 'rgba(255,255,255,0)');
        ringGrad.addColorStop(0.75, hexToRgba(sw.color, 0.48));
        ringGrad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.globalAlpha = sw.alpha;
        ctx.fillStyle = ringGrad;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.fill();

        if (sw.ringStroke) {
          ctx.strokeStyle = hexToRgba(sw.color, sw.alpha * 0.75);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, sw.radius * 0.88, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (sw.alpha < 0.03 || sw.radius >= sw.maxRadius) {
          particlesRef.current.shockwaves.splice(i, 1);
        }
      }
      ctx.restore();

      // 8. Faíscas físicas
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = particlesRef.current.sparks.length - 1; i >= 0; i -= 1) {
        const sp = particlesRef.current.sparks[i]!;
        sp.life += 1;
        sp.vx *= sp.drag;
        sp.vy = sp.vy * sp.drag + sp.gravity;
        sp.x += sp.vx;
        sp.y += sp.vy;

        const progress = sp.life / sp.maxLife;
        if (progress >= 1) {
          particlesRef.current.sparks.splice(i, 1);
          continue;
        }
        const strobe = sp.twinkle && progress > 0.45 ? 0.55 + 0.45 * Math.sin(tick * 0.6 + i) : 1;
        ctx.globalAlpha = Math.max(0, (1 - progress) * strobe);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * (1 - progress * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 9. Confetes metálicos com rotação 3D
      for (let i = particlesRef.current.confetti.length - 1; i >= 0; i -= 1) {
        const cf = particlesRef.current.confetti[i]!;
        cf.life += 1;
        cf.vx *= 0.985;
        cf.vy = cf.vy * 0.985 + 0.14;
        cf.x += cf.vx + Math.sin(cf.life * 0.12 + cf.tilt) * 0.5;
        cf.y += cf.vy;
        cf.tilt += cf.tiltSpeed;
        cf.spin += cf.spinSpeed;

        const progress = cf.life / cf.maxLife;
        if (progress >= 1 || cf.y > height + 30) {
          particlesRef.current.confetti.splice(i, 1);
          continue;
        }

        const scaleX = Math.cos(cf.spin);
        const alpha = progress > 0.78 ? Math.max(0, (1 - progress) / 0.22) : 1;

        ctx.save();
        ctx.translate(cf.x, cf.y);
        ctx.rotate(cf.tilt);
        ctx.scale(scaleX, 1);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = cf.color;
        ctx.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h);
        if (Math.abs(scaleX) > 0.72) {
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h * 0.35);
        }
        ctx.restore();
      }
    };

    rafId = window.requestAnimationFrame(render);
    const activeTimers = particlesRef.current.timers;

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      activeTimers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 h-full w-full"
    />
  );
}
