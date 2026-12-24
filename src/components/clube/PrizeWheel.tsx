'use client';

import React, { useEffect, useState } from 'react';
import { Sparkles, RotateCw } from 'lucide-react';
import type { PublicClubWheelSlot } from '@/types/clube';

interface PrizeWheelProps {
  slots: PublicClubWheelSlot[];
  canSpin: boolean;
  spinning: boolean;
  winningSlotId: string | null;
  onSpin: () => void;
  onSpinEnd?: () => void;
}

const SLICE_PALETTE = [
  { bg: '#0E294B', text: '#F8FAFC' },
  { bg: '#00C2A8', text: '#07111F' },
  { bg: '#13355F', text: '#F8FAFC' },
  { bg: '#00C8FF', text: '#07111F' },
  { bg: '#0A213D', text: '#E2E8F0' },
  { bg: '#194375', text: '#F8FAFC' }
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function buildSlicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export function PrizeWheel({
  slots,
  canSpin,
  spinning,
  winningSlotId,
  onSpin,
  onSpinEnd
}: PrizeWheelProps) {
  const [rotation, setRotation] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  }, []);

  useEffect(() => {
    if (!winningSlotId || slots.length === 0) return;
    const index = slots.findIndex((s) => s.id === winningSlotId);
    if (index === -1) return;

    const sliceAngle = 360 / slots.length;
    const sliceCenter = index * sliceAngle + sliceAngle / 2;
    const targetMod = (360 - sliceCenter) % 360;

    setRotation((prev) => {
      const currentMod = ((prev % 360) + 360) % 360;
      const delta = (targetMod - currentMod + 360) % 360;
      const extraTurns = reducedMotion ? 0 : 360 * 5;
      return prev + extraTurns + delta;
    });

    const timer = window.setTimeout(
      () => {
        onSpinEnd?.();
      },
      reducedMotion ? 150 : 4200
    );
    return () => window.clearTimeout(timer);
  }, [winningSlotId, slots, reducedMotion, onSpinEnd]);

  const count = Math.max(1, slots.length);
  const sliceAngle = 360 / count;

  return (
    <section
      aria-label="Roleta de Prêmios"
      className="relative overflow-hidden rounded-3xl border border-[#00C8FF]/25 bg-[#0B1F3A]/90 p-5 shadow-[0_20px_50px_-15px_rgba(0,194,168,0.2)] backdrop-blur-xl"
    >
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00C8FF]/35 bg-[#00C8FF]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#00C8FF]">
          <Sparkles className="h-3 w-3" />
          Roleta da Sorte
        </span>
        <h2 className="mt-2 text-lg font-extrabold tracking-tight text-white">
          {canSpin
            ? 'Você ganhou 1 giro nesta visita!'
            : 'Giro da visita utilizado'}
        </h2>
        <p className="mt-0.5 text-xs text-slate-300">
          {canSpin
            ? 'Toque no botão abaixo e concorra a prêmios na hora.'
            : 'Volte em sua próxima visita (após 12h) para carimbar e girar novamente.'}
        </p>
      </div>

      {/* Container da Roleta */}
      <div className="relative mx-auto mt-5 flex h-[280px] w-[280px] sm:h-[304px] sm:w-[304px] items-center justify-center">
        {/* Glow de fundo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 rounded-full bg-gradient-to-tr from-[#00C2A8]/25 to-[#00C8FF]/25 blur-2xl"
        />

        {/* Ponteiro fixo no topo */}
        <div
          aria-hidden="true"
          className="absolute -top-2 left-1/2 z-20 -translate-x-1/2 drop-shadow-[0_4px_10px_rgba(0,200,255,0.6)]"
        >
          <svg width="28" height="30" viewBox="0 0 28 30" fill="none">
            <path
              d="M14 29L2 4C1.2 2.4 2.4 0.5 4.2 0.5H23.8C25.6 0.5 26.8 2.4 26 4L14 29Z"
              fill="#00C8FF"
              stroke="#07111F"
              strokeWidth="2"
            />
          </svg>
        </div>

        {/* Disco giratório SVG */}
        <div
          className="relative h-full w-full rounded-full border-4 border-[#00C8FF]/60 bg-[#07111F] shadow-[0_0_35px_-6px_rgba(0,200,255,0.45)]"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: reducedMotion
              ? 'transform 150ms linear'
              : 'transform 4200ms cubic-bezier(0.15, 0.88, 0.22, 1)'
          }}
        >
          <svg viewBox="0 0 300 300" className="h-full w-full rounded-full">
            {slots.map((slot, idx) => {
              const startAngle = idx * sliceAngle;
              const endAngle = startAngle + sliceAngle;
              const midAngle = startAngle + sliceAngle / 2;
              const palette = SLICE_PALETTE[idx % SLICE_PALETTE.length]!;
              const textPos = polarToCartesian(150, 150, 96, midAngle);
              const shortLabel =
                slot.label.length > 16 ? `${slot.label.slice(0, 15)}…` : slot.label;

              return (
                <g key={slot.id}>
                  <path
                    d={buildSlicePath(150, 150, 148, startAngle, endAngle)}
                    fill={palette.bg}
                    stroke="#07111F"
                    strokeWidth="2"
                  />
                  <text
                    x={textPos.x}
                    y={textPos.y}
                    fill={palette.text}
                    fontSize="11"
                    fontWeight="800"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${midAngle - 90}, ${textPos.x}, ${textPos.y})`}
                  >
                    {shortLabel}
                  </text>
                </g>
              );
            })}
            <circle cx="150" cy="150" r="24" fill="#07111F" stroke="#00C8FF" strokeWidth="3" />
          </svg>
        </div>

        {/* Botão central visual */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#00C2A8] to-[#00C8FF] text-[#07111F] shadow-lg">
            <RotateCw className={`h-5 w-5 ${spinning ? 'animate-spin' : ''}`} />
          </div>
        </div>
      </div>

      <button
        type="button"
        disabled={!canSpin || spinning || slots.length < 2}
        onClick={onSpin}
        className={`mt-5 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-black uppercase tracking-wider transition ${
          canSpin && !spinning
            ? 'bg-gradient-to-r from-[#00C2A8] to-[#00C8FF] text-[#07111F] shadow-[0_10px_30px_-8px_rgba(0,200,255,0.65)] hover:brightness-110 active:scale-[0.99]'
            : 'cursor-not-allowed border border-white/10 bg-[#07111F]/80 text-slate-500'
        }`}
      >
        <RotateCw className={`h-4 w-4 ${spinning ? 'animate-spin' : ''}`} />
        {spinning
          ? 'Sorteando prêmio...'
          : canSpin
            ? 'Girar Roleta Agora'
            : 'Você já girou nesta visita'}
      </button>
    </section>
  );
}
