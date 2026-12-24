'use client';

import React from 'react';
import { Check, Gift, Clock, Sparkles } from 'lucide-react';

interface StampCardGridProps {
  stamps: number;
  stampGoal: number;
  stampPrize: string;
  cooldownRemainingSeconds: number;
}

function formatCooldown(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}min`;
  }
  return `${Math.max(1, minutes)} min`;
}

export function StampCardGrid({
  stamps,
  stampGoal,
  stampPrize,
  cooldownRemainingSeconds
}: StampCardGridProps) {
  const remaining = Math.max(0, stampGoal - stamps);
  const progressPct = Math.min(100, Math.round((stamps / Math.max(1, stampGoal)) * 100));

  return (
    <section
      aria-label="Cartão de Fidelidade"
      className="relative overflow-hidden rounded-3xl border border-[#00C8FF]/25 bg-[#0B1F3A]/90 p-5 shadow-[0_20px_50px_-15px_rgba(0,200,255,0.2)] backdrop-blur-xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00C2A8]/35 bg-[#00C2A8]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#00C2A8]">
            <Sparkles className="h-3 w-3" />
            Cartão de Carimbos
          </span>
          <h2 className="mt-2 text-lg font-extrabold tracking-tight text-white">
            {remaining === 0
              ? 'Cartão completo!'
              : remaining === 1
                ? 'Falta só 1 carimbo!'
                : `Faltam ${remaining} carimbos`}
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Prêmio ao completar: <strong className="text-[#00C8FF]">{stampPrize}</strong>
          </p>
        </div>

        <div className="shrink-0 rounded-2xl border border-[#00C8FF]/30 bg-[#07111F]/80 px-3 py-1.5 text-right">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Progresso
          </span>
          <span className="text-base font-black text-[#00C8FF]">
            {stamps}/{stampGoal}
          </span>
        </div>
      </div>

      {/* Barra de progresso */}
      <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-[#07111F]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#00C2A8] to-[#00C8FF] transition-all duration-500"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Grade de carimbos */}
      <div
        className={`mt-4 grid gap-2.5 ${
          stampGoal <= 6 ? 'grid-cols-3' : stampGoal <= 8 ? 'grid-cols-4' : 'grid-cols-5'
        }`}
      >
        {Array.from({ length: stampGoal }, (_, idx) => {
          const filled = idx < stamps;
          const isLast = idx === stampGoal - 1;
          return (
            <div
              key={idx}
              className={`relative flex aspect-square items-center justify-center rounded-2xl border transition-all duration-300 ${
                filled
                  ? 'border-[#00C8FF]/60 bg-gradient-to-br from-[#00C2A8] to-[#00C8FF] text-[#07111F] shadow-[0_0_20px_-4px_rgba(0,200,255,0.55)]'
                  : isLast
                    ? 'border-dashed border-[#00C8FF]/45 bg-[#07111F]/80 text-[#00C8FF]'
                    : 'border-white/10 bg-[#07111F]/70 text-slate-500'
              }`}
            >
              {filled ? (
                <Check className="h-5 w-5 stroke-[3]" />
              ) : isLast ? (
                <Gift className="h-4 w-4" />
              ) : (
                <span className="text-xs font-bold">{idx + 1}</span>
              )}
            </div>
          );
        })}
      </div>

      {cooldownRemainingSeconds > 0 && (
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-200">
          <Clock className="h-4 w-4 shrink-0 text-amber-300" />
          <span>
            Carimbo de hoje garantido! Próximo carimbo liberado em{' '}
            <strong className="font-bold text-white">
              {formatCooldown(cooldownRemainingSeconds)}
            </strong>
            .
          </span>
        </div>
      )}
    </section>
  );
}
