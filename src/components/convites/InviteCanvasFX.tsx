'use client';

import React, { useEffect, useRef } from 'react';
import { INVITE_THEMES } from '@/lib/convites/themes';
import type { InviteThemeId } from '@/types/convites';

interface InviteCanvasFXProps {
  theme: InviteThemeId;
  stage: 1 | 2 | 3;
  lightsLit: boolean;
  starFlightTrigger: number;
  giftBurstTrigger: number;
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
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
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
  inauguracao: ['#FDE68A', '#FBBF24', '#F59E0B', '#FFFFFF', '#FB923C'],
  aniversario: ['#F472B6', '#FBBF24', '#38BDF8', '#34D399', '#FFFFFF', '#A855F7'],
  natal: ['#EF4444', '#FBBF24', '#10B981', '#FFFFFF', '#FDE68A'],
  clube: ['#00C8FF', '#00C2A8', '#FFFFFF', '#FDE68A', '#38BDF8']
};

/**
 * Motor de VFX em HTML5 Canvas a 60fps:
 * - Estrelas cintilantes + bokeh atmosférico (e neve realista no tema Natal)
 * - Cometa dourado em curva de Bézier com 90+ faíscas e onda de choque no Toque 1
 * - Fonte de confetes 3D + 4 fogos aéreos escalonados no Toque 2
 */
export function InviteCanvasFX({
  theme,
  stage,
  lightsLit,
  starFlightTrigger,
  giftBurstTrigger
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
    trail: TrailPoint[];
  }>({
    active: false,
    startTime: 0,
    impacted: false,
    trail: []
  });

  const particlesRef = useRef<{
    sparks: Spark[];
    confetti: ConfettiPiece[];
    shockwaves: Shockwave[];
    fireworkTimers: number[];
  }>({
    sparks: [],
    confetti: [],
    shockwaves: [],
    fireworkTimers: []
  });

  // Dispara cometa no Toque 1
  useEffect(() => {
    if (starFlightTrigger <= 0) return;
    flightRef.current = {
      active: true,
      startTime: performance.now(),
      impacted: false,
      trail: []
    };
  }, [starFlightTrigger]);

  // Dispara confetes 3D e fogos aéreos no Toque 2
  useEffect(() => {
    if (giftBurstTrigger <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 390;
    const h = rect.height || 780;
    const palette = CONFETTI_PALETTE[stateRef.current.theme];

    // 1. Fonte de 96 confetes 3D saindo do presente na calçada (50%, 68%)
    const originX = w * 0.5;
    const originY = h * 0.67;
    for (let i = 0; i < 96; i += 1) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
      const speed = 4.5 + Math.random() * 8.8;
      particlesRef.current.confetti.push({
        x: originX + (Math.random() - 0.5) * 28,
        y: originY + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        w: 6 + Math.random() * 5,
        h: 4 + Math.random() * 3.5,
        color: palette[i % palette.length]!,
        tilt: Math.random() * Math.PI * 2,
        tiltSpeed: (Math.random() - 0.5) * 0.14,
        spin: Math.random() * Math.PI * 2,
        spinSpeed: 0.1 + Math.random() * 0.18,
        life: 0,
        maxLife: 130 + Math.random() * 70
      });
    }

    // 2. Onda de luz dourada no presente
    particlesRef.current.shockwaves.push({
      x: originX,
      y: originY,
      radius: 12,
      maxRadius: Math.min(w, h) * 0.48,
      alpha: 0.85,
      color: INVITE_THEMES[stateRef.current.theme].accentColor
    });

    // 3. 4 fogos aéreos escalonados no céu
    const bursts = [
      { nx: 0.25, ny: 0.22, delay: 80 },
      { nx: 0.74, ny: 0.19, delay: 320 },
      { nx: 0.49, ny: 0.14, delay: 620 },
      { nx: 0.35, ny: 0.27, delay: 940 }
    ];

    bursts.forEach((b, burstIdx) => {
      const timerId = window.setTimeout(() => {
        const c = canvasRef.current;
        if (!c) return;
        const r = c.getBoundingClientRect();
        const bw = r.width || 390;
        const bh = r.height || 780;
        const cx = bw * b.nx;
        const cy = bh * b.ny;
        const burstColor = palette[burstIdx % palette.length]!;
        const altColor = palette[(burstIdx + 2) % palette.length]!;

        particlesRef.current.shockwaves.push({
          x: cx,
          y: cy,
          radius: 4,
          maxRadius: 72,
          alpha: 0.7,
          color: burstColor
        });

        for (let i = 0; i < 44; i += 1) {
          const theta = (Math.PI * 2 * i) / 44 + (Math.random() - 0.5) * 0.14;
          const speed = 1.6 + Math.random() * 4.4;
          particlesRef.current.sparks.push({
            x: cx,
            y: cy,
            vx: Math.cos(theta) * speed,
            vy: Math.sin(theta) * speed,
            size: 1.6 + Math.random() * 2.1,
            life: 0,
            maxLife: 46 + Math.random() * 26,
            color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? burstColor : altColor,
            gravity: 0.055,
            drag: 0.96
          });
        }
      }, b.delay);
      particlesRef.current.fireworkTimers.push(timerId);
    });
  }, [giftBurstTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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

    // Estrelas fixas do céu (35% superior)
    const skyStars: SkyStar[] = Array.from({ length: 34 }, () => ({
      nx: Math.random(),
      ny: Math.random() * 0.34,
      r: 0.6 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.018 + Math.random() * 0.03
    }));

    // Orbes de bokeh atmosférico
    const bokehOrbs: BokehOrb[] = Array.from({ length: 24 }, (_, idx) => ({
      nx: Math.random(),
      ny: 0.15 + Math.random() * 0.78,
      vx: (Math.random() - 0.5) * 0.00025,
      vy: -0.00018 - Math.random() * 0.00028,
      radius: 10 + Math.random() * 26,
      alpha: 0.07 + Math.random() * 0.16,
      warm: idx % 3 !== 0,
      phase: Math.random() * Math.PI * 2
    }));

    // Neve suave para o tema Natal
    const snowFlakes: SnowFlake[] = Array.from({ length: 55 }, () => ({
      nx: Math.random(),
      ny: Math.random(),
      vy: 0.0007 + Math.random() * 0.0014,
      r: 1.1 + Math.random() * 2.4,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.5
    }));

    if (reducedMotion) {
      ctx.clearRect(0, 0, width, height);
      for (const s of skyStars) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(s.nx * width, s.ny * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      return () => {
        observer?.disconnect();
        window.removeEventListener('resize', resize);
      };
    }

    let rafId = 0;
    let tick = 0;

    const render = (now: number) => {
      tick += 1;
      const { theme: activeTheme, stage: activeStage, lightsLit: isLit } = stateRef.current;
      const def = INVITE_THEMES[activeTheme];
      ctx.clearRect(0, 0, width, height);

      // 1. Estrelas cintilantes no céu noturno
      for (const s of skyStars) {
        const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(tick * s.speed + s.phase));
        ctx.fillStyle = `rgba(255, 255, 255, ${twinkle * 0.75})`;
        ctx.beginPath();
        ctx.arc(s.nx * width, s.ny * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Bokeh atmosférico (mais intenso quando as luzes acendem)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const bokehBoost = isLit ? 1.45 : 0.75;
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
        const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, orb.radius);
        const baseColor = orb.warm ? def.accentColor : def.secondaryAccent;
        grad.addColorStop(0, `${baseColor}55`);
        grad.addColorStop(0.45, `${baseColor}22`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ox, oy, orb.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 3. Neve realista no tema Natal
      if (activeTheme === 'natal') {
        for (const flake of snowFlakes) {
          flake.ny += flake.vy;
          flake.nx += Math.sin(tick * 0.02 + flake.phase) * 0.00045;
          if (flake.ny > 1.02) {
            flake.ny = -0.02;
            flake.nx = Math.random();
          }
          const fx = flake.nx * width;
          const fy = flake.ny * height;
          ctx.fillStyle = `rgba(255, 255, 255, ${flake.alpha})`;
          ctx.beginPath();
          ctx.arc(fx, fy, flake.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Micro faíscas orbitando a estrela antes do Toque 1
      if (activeStage === 1 && !flightRef.current.active && tick % 7 === 0) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 28 + Math.random() * 26;
        particlesRef.current.sparks.push({
          x: width * 0.5 + Math.cos(angle) * dist,
          y: height * 0.45 + Math.sin(angle) * dist,
          vx: (Math.random() - 0.5) * 0.4,
          vy: -0.35 - Math.random() * 0.55,
          size: 1.2 + Math.random() * 1.4,
          life: 0,
          maxLife: 34 + Math.random() * 20,
          color: '#FEF08A',
          gravity: -0.004,
          drag: 0.99
        });
      }

      // 5. Voo do cometa dourado em curva de Bézier no Toque 1
      if (flightRef.current.active) {
        const elapsed = now - flightRef.current.startTime;
        const duration = 760;
        const t = Math.min(1, elapsed / duration);
        const ease = 1 - Math.pow(1 - t, 2.2);

        const cx = cubicBezier(ease, width * 0.5, width * 0.82, width * 0.24, width * 0.5);
        const cy = cubicBezier(ease, height * 0.45, height * 0.24, height * 0.34, height * 0.54);

        flightRef.current.trail.push({ x: cx, y: cy, age: 0 });
        if (flightRef.current.trail.length > 26) {
          flightRef.current.trail.shift();
        }

        // Emite faíscas físicas do rastro do cometa
        for (let k = 0; k < 3; k += 1) {
          particlesRef.current.sparks.push({
            x: cx + (Math.random() - 0.5) * 8,
            y: cy + (Math.random() - 0.5) * 8,
            vx: (Math.random() - 0.5) * 2.2,
            vy: (Math.random() - 0.5) * 2.2 + 0.3,
            size: 1.5 + Math.random() * 2.4,
            life: 0,
            maxLife: 28 + Math.random() * 22,
            color: k === 0 ? '#FFFFFF' : k === 1 ? '#FDE047' : def.accentColor,
            gravity: 0.045,
            drag: 0.96
          });
        }

        // Desenha rastro luminoso + núcleo anamórfico do cometa
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const trail = flightRef.current.trail;
        for (let i = 1; i < trail.length; i += 1) {
          const pPrev = trail[i - 1]!;
          const pCurr = trail[i]!;
          const ratio = i / trail.length;
          ctx.strokeStyle = `rgba(253, 224, 71, ${ratio * 0.65})`;
          ctx.lineWidth = ratio * 8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pPrev.x, pPrev.y);
          ctx.lineTo(pCurr.x, pCurr.y);
          ctx.stroke();
        }

        const headGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 34);
        headGlow.addColorStop(0, 'rgba(255, 255, 255, 1)');
        headGlow.addColorStop(0.25, 'rgba(254, 240, 138, 0.9)');
        headGlow.addColorStop(0.6, `${def.accentColor}55`);
        headGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = headGlow;
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Impacto na fachada (ignição das luzes)
        if (t >= 1 && !flightRef.current.impacted) {
          flightRef.current.impacted = true;
          flightRef.current.active = false;
          particlesRef.current.shockwaves.push({
            x: cx,
            y: cy,
            radius: 10,
            maxRadius: Math.min(width, height) * 0.62,
            alpha: 0.9,
            color: def.accentColor
          });
          for (let i = 0; i < 36; i += 1) {
            const theta = (Math.PI * 2 * i) / 36 + (Math.random() - 0.5) * 0.2;
            const speed = 2.2 + Math.random() * 5.2;
            particlesRef.current.sparks.push({
              x: cx,
              y: cy,
              vx: Math.cos(theta) * speed,
              vy: Math.sin(theta) * speed,
              size: 1.8 + Math.random() * 2.2,
              life: 0,
              maxLife: 34 + Math.random() * 22,
              color: i % 2 === 0 ? '#FEF08A' : def.accentColor,
              gravity: 0.05,
              drag: 0.95
            });
          }
        }
      }

      // 6. Ondas de choque luminosas
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = particlesRef.current.shockwaves.length - 1; i >= 0; i -= 1) {
        const sw = particlesRef.current.shockwaves[i]!;
        sw.radius += (sw.maxRadius - sw.radius) * 0.12 + 2.5;
        sw.alpha *= 0.91;

        const ringGrad = ctx.createRadialGradient(
          sw.x,
          sw.y,
          Math.max(0, sw.radius * 0.45),
          sw.x,
          sw.y,
          sw.radius
        );
        ringGrad.addColorStop(0, 'rgba(255,255,255,0)');
        ringGrad.addColorStop(0.75, `${sw.color}66`);
        ringGrad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.globalAlpha = sw.alpha;
        ctx.fillStyle = ringGrad;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.fill();

        if (sw.alpha < 0.03 || sw.radius >= sw.maxRadius) {
          particlesRef.current.shockwaves.splice(i, 1);
        }
      }
      ctx.restore();

      // 7. Faíscas físicas (cometa + fogos de artifício)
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
        const alpha = Math.max(0, 1 - progress);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * (1 - progress * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 8. Confetes metálicos com rotação 3D
      for (let i = particlesRef.current.confetti.length - 1; i >= 0; i -= 1) {
        const cf = particlesRef.current.confetti[i]!;
        cf.life += 1;
        cf.vx *= 0.985;
        cf.vy = cf.vy * 0.985 + 0.14;
        cf.x += cf.vx + Math.sin(cf.life * 0.12 + cf.tilt) * 0.45;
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
        if (Math.abs(scaleX) > 0.75) {
          ctx.fillStyle = 'rgba(255,255,255,0.4)';
          ctx.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h * 0.35);
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    const fireworkTimers = particlesRef.current.fireworkTimers;

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      fireworkTimers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
    />
  );
}
