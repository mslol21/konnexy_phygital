'use client';

import React from 'react';
import { INVITE_THEMES } from '@/lib/convites/themes';
import type { InviteThemeId } from '@/types/convites';

interface InviteStoreSceneProps {
  theme: InviteThemeId;
  storeName: string;
  stage: 1 | 2 | 3;
}

const STARS = [
  { x: 10, y: 8, s: 2, d: '0s' },
  { x: 24, y: 15, s: 1.5, d: '0.6s' },
  { x: 38, y: 6, s: 2.5, d: '1.1s' },
  { x: 56, y: 12, s: 1.5, d: '0.3s' },
  { x: 72, y: 7, s: 2, d: '1.5s' },
  { x: 88, y: 14, s: 2.5, d: '0.8s' },
  { x: 16, y: 26, s: 1.5, d: '1.2s' },
  { x: 82, y: 24, s: 1.8, d: '0.4s' },
  { x: 46, y: 22, s: 1.5, d: '1.7s' }
];

const CONFETTI = [
  { left: '12%', top: '20%', color: '#FBBF24', delay: '0s' },
  { left: '25%', top: '14%', color: '#EC4899', delay: '0.15s' },
  { left: '38%', top: '24%', color: '#00C8FF', delay: '0.25s' },
  { left: '52%', top: '12%', color: '#10B981', delay: '0.1s' },
  { left: '66%', top: '22%', color: '#F97316', delay: '0.3s' },
  { left: '78%', top: '16%', color: '#A855F7', delay: '0.2s' },
  { left: '88%', top: '26%', color: '#FDE047', delay: '0.35s' },
  { left: '18%', top: '34%', color: '#00C2A8', delay: '0.4s' },
  { left: '74%', top: '36%', color: '#F472B6', delay: '0.18s' }
];

export function InviteStoreScene({ theme, storeName, stage }: InviteStoreSceneProps) {
  const def = INVITE_THEMES[theme];
  const lightsOn = stage >= 2;
  const cameraZoom = stage === 2 ? 'scale-[1.07] -translate-y-2' : stage === 3 ? 'scale-[1.03]' : 'scale-100';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        background: `linear-gradient(180deg, ${def.skyTop} 0%, ${def.skyBottom} 68%, #05070D 100%)`
      }}
    >
      {/* Partículas de céu / neve */}
      <div className="absolute inset-0">
        {STARS.map((star, idx) => (
          <span
            key={idx}
            className={`absolute rounded-full ${
              theme === 'natal' ? 'bg-white/80 animate-pulse' : 'bg-white/75 animate-pulse'
            }`}
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${theme === 'natal' ? star.s + 1.5 : star.s}px`,
              height: `${theme === 'natal' ? star.s + 1.5 : star.s}px`,
              animationDelay: star.d
            }}
          />
        ))}
      </div>

      {/* Aura atmosférica ao acender as luzes no Toque 2 */}
      <div
        className={`absolute left-1/2 top-[34%] -translate-x-1/2 h-64 w-72 rounded-full blur-3xl transition-all duration-1000 ${
          lightsOn ? 'opacity-45 scale-110' : 'opacity-10 scale-90'
        }`}
        style={{ backgroundColor: def.glowColor }}
      />

      {/* Confetes e fogos no Toque 3 */}
      {stage === 3 && (
        <div className="absolute inset-0 z-10">
          {CONFETTI.map((c, idx) => (
            <span
              key={idx}
              className="absolute h-2.5 w-1.5 rounded-sm animate-bounce"
              style={{
                left: c.left,
                top: c.top,
                backgroundColor: c.color,
                animationDelay: c.delay,
                boxShadow: `0 0 10px ${c.color}`
              }}
            />
          ))}
        </div>
      )}

      {/* Camada de câmera com fachada ilustrada da loja */}
      <div
        className={`absolute inset-x-0 bottom-[16%] flex justify-center transition-transform duration-1000 ease-out motion-reduce:transition-none ${cameraZoom}`}
      >
        <div className="relative w-[88%] max-w-[360px]">
          {/* Bandeirolas de Aniversário */}
          {theme === 'aniversario' && (
            <div className="flex justify-between px-4 mb-1">
              {['#EC4899', '#FBBF24', '#00C8FF', '#10B981', '#F472B6', '#FBBF24', '#EC4899'].map(
                (color, idx) => (
                  <span
                    key={idx}
                    className="h-3 w-3 rotate-45 rounded-xs transition-opacity duration-700"
                    style={{
                      backgroundColor: color,
                      opacity: lightsOn ? 1 : 0.45,
                      boxShadow: lightsOn ? `0 0 10px ${color}` : 'none'
                    }}
                  />
                )
              )}
            </div>
          )}

          {/* Fachada Principal da Loja */}
          <div className="relative rounded-t-3xl border border-white/10 bg-[#0F172A]/95 p-4 pb-0 shadow-[0_24px_60px_rgba(0,0,0,0.8)]">
            {/* Letreiro da Loja */}
            <div
              className="mx-auto mb-3 rounded-xl border px-3 py-2 text-center transition-all duration-700"
              style={{
                borderColor: lightsOn ? def.accentColor : 'rgba(255,255,255,0.12)',
                backgroundColor: lightsOn ? 'rgba(255,255,255,0.08)' : 'rgba(2,6,23,0.8)',
                boxShadow: lightsOn ? `0 0 24px -4px ${def.glowColor}` : 'none'
              }}
            >
              <span
                className="block truncate text-xs font-black uppercase tracking-wider transition-colors duration-700"
                style={{ color: lightsOn ? def.accentColor : '#94A3B8' }}
              >
                {storeName}
              </span>
            </div>

            {/* Toldo */}
            <div
              className="h-3 w-full rounded-md mb-3 transition-colors duration-700"
              style={{
                background: lightsOn
                  ? `repeating-linear-gradient(90deg, ${def.accentColor} 0 16px, #0F172A 16px 32px)`
                  : 'repeating-linear-gradient(90deg, #1E293B 0 16px, #0F172A 16px 32px)'
              }}
            />

            {/* Vitrines e Porta */}
            <div className="grid grid-cols-3 gap-2.5 pb-4">
              {/* Vitrine Esquerda */}
              <div
                className="h-24 rounded-xl border border-white/10 transition-all duration-700 flex items-end justify-center p-2"
                style={{
                  background: lightsOn
                    ? `linear-gradient(180deg, ${def.windowLitColor} 0%, ${def.glowColor}55 100%)`
                    : 'linear-gradient(180deg, #1E293B 0%, #090D16 100%)',
                  boxShadow: lightsOn ? `0 0 24px -6px ${def.glowColor}` : 'none'
                }}
              >
                {theme === 'natal' && (
                  <div className="flex flex-col items-center">
                    <span className="h-2 w-2 rounded-full bg-amber-300 shadow-[0_0_8px_#FDE047]" />
                    <div className="w-0 h-0 border-l-[14px] border-l-transparent border-r-[14px] border-r-transparent border-b-[28px] border-b-emerald-600" />
                  </div>
                )}
              </div>

              {/* Porta Central */}
              <div
                className="h-24 rounded-t-xl border border-white/15 transition-all duration-700 flex flex-col items-center justify-center"
                style={{
                  background: lightsOn
                    ? `linear-gradient(180deg, ${def.windowLitColor}CC 0%, #0F172A 100%)`
                    : 'linear-gradient(180deg, #111827 0%, #030712 100%)'
                }}
              >
                <span
                  className="rounded-full px-2 py-0.5 text-[8px] font-black uppercase tracking-wider"
                  style={{
                    backgroundColor: lightsOn ? def.accentColor : '#334155',
                    color: lightsOn ? '#090D16' : '#CBD5E1'
                  }}
                >
                  {lightsOn ? 'Aberto' : 'Noite'}
                </span>
              </div>

              {/* Vitrine Direita */}
              <div
                className="h-24 rounded-xl border border-white/10 transition-all duration-700 flex items-end justify-center p-2"
                style={{
                  background: lightsOn
                    ? `linear-gradient(180deg, ${def.windowLitColor} 0%, ${def.glowColor}55 100%)`
                    : 'linear-gradient(180deg, #1E293B 0%, #090D16 100%)',
                  boxShadow: lightsOn ? `0 0 24px -6px ${def.glowColor}` : 'none'
                }}
              >
                {theme === 'clube' && (
                  <span className="h-6 w-6 rounded-full border-2 border-[#00C8FF] bg-[#07111F]/60" />
                )}
              </div>
            </div>
          </div>

          {/* Calçada com reflexo */}
          <div
            className="h-4 w-full rounded-b-xl transition-all duration-700"
            style={{
              background: lightsOn
                ? `linear-gradient(180deg, ${def.glowColor}40 0%, rgba(15,23,42,0.95) 100%)`
                : '#090D16'
            }}
          />
        </div>
      </div>
    </div>
  );
}
