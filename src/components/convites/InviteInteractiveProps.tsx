'use client';

import React from 'react';
import { INVITE_THEMES } from '@/lib/convites/themes';
import type { InviteThemeId } from '@/types/convites';

interface RealisticGoldenStarProps {
  theme: InviteThemeId;
  flying: boolean;
  onTouch: () => void;
}

/**
 * Estrela dourada esculpida com 10 facetas em 3D, raios anamórficos
 * e transição contínua para o cometa em Canvas no Toque 1.
 */
export function RealisticGoldenStar({
  theme,
  flying,
  onTouch
}: RealisticGoldenStarProps) {
  const def = INVITE_THEMES[theme];

  return (
    <button
      type="button"
      onClick={onTouch}
      disabled={flying}
      aria-label="Toque na estrela para acender a loja"
      className={`group relative flex flex-col items-center gap-3.5 focus:outline-none transition-all duration-200 ${
        flying
          ? 'scale-50 opacity-0 pointer-events-none'
          : 'scale-100 opacity-100 animate-[konnexyFloat_3.4s_ease-in-out_infinite] motion-reduce:animate-none'
      }`}
    >
      <style>{`
        @keyframes konnexyFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-8px); }
        }
        @keyframes konnexyRaySpin {
          0% { transform: rotate(0deg) scale(0.95); opacity: 0.55; }
          50% { transform: rotate(180deg) scale(1.08); opacity: 0.85; }
          100% { transform: rotate(360deg) scale(0.95); opacity: 0.55; }
        }
        @keyframes konnexyGiftWobble {
          0%, 72%, 100% { transform: translateY(0) rotate(0deg) scale(1); }
          78% { transform: translateY(-5px) rotate(-3.5deg) scale(1.03, 0.98); }
          84% { transform: translateY(-7px) rotate(3.5deg) scale(0.98, 1.03); }
          90% { transform: translateY(-2px) rotate(-1.5deg) scale(1.01); }
        }
      `}</style>

      {/* Halo volumétrico externo */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-8 rounded-full blur-2xl opacity-70 transition-opacity group-hover:opacity-95"
        style={{
          background: `radial-gradient(circle, rgba(254,240,138,0.85) 0%, ${def.glowColor}55 48%, transparent 72%)`
        }}
      />

      {/* Raios anamórficos rotativos */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 flex items-center justify-center animate-[konnexyRaySpin_14s_linear_infinite] motion-reduce:animate-none"
      >
        <span className="h-[2px] w-32 rounded-full bg-gradient-to-r from-transparent via-amber-200/80 to-transparent blur-[0.5px]" />
        <span className="absolute h-32 w-[2px] rounded-full bg-gradient-to-b from-transparent via-amber-200/80 to-transparent blur-[0.5px]" />
      </span>

      {/* Estrela 3D multi-facetada */}
      <div className="relative h-24 w-24 transition-transform duration-300 group-hover:scale-110 group-active:scale-95">
        <svg
          viewBox="0 0 120 120"
          className="h-full w-full drop-shadow-[0_0_24px_rgba(251,191,36,0.75)]"
        >
          <defs>
            <linearGradient id="starLightFacet" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="45%" stopColor="#FDE047" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
            <linearGradient id="starShadowFacet" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
            <linearGradient id="starMidFacet" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>

          {/* 10 facetas triangulares convergindo ao centro (60, 62) */}
          <polygon points="60,8 74,42 60,62" fill="url(#starShadowFacet)" />
          <polygon points="60,8 46,42 60,62" fill="url(#starLightFacet)" />

          <polygon points="112,44 74,42 60,62" fill="url(#starLightFacet)" />
          <polygon points="112,44 82,70 60,62" fill="url(#starShadowFacet)" />

          <polygon points="92,108 82,70 60,62" fill="url(#starMidFacet)" />
          <polygon points="92,108 60,86 60,62" fill="url(#starShadowFacet)" />

          <polygon points="28,108 60,86 60,62" fill="url(#starMidFacet)" />
          <polygon points="28,108 38,70 60,62" fill="url(#starShadowFacet)" />

          <polygon points="8,44 38,70 60,62" fill="url(#starShadowFacet)" />
          <polygon points="8,44 46,42 60,62" fill="url(#starLightFacet)" />

          {/* Brilho especular central */}
          <circle cx="60" cy="60" r="6" fill="#FFFBEB" opacity="0.7" />
        </svg>
      </div>

      {/* Pílula de instrução */}
      <span className="relative inline-flex items-center gap-2 rounded-full border border-amber-200/35 bg-black/65 px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-lg backdrop-blur-md">
        <span className="h-2 w-2 rounded-full bg-amber-300 animate-ping" />
        Toque na estrela
      </span>
    </button>
  );
}

interface RealisticLuxuryGiftProps {
  theme: InviteThemeId;
  opening: boolean;
  onTouch: () => void;
}

/**
 * Caixa de presente 3D em perspectiva com tampa articulada, laço acetinado
 * e feixe de luz dourada interna que explode ao abrir no Toque 2.
 */
export function RealisticLuxuryGift({
  theme,
  opening,
  onTouch
}: RealisticLuxuryGiftProps) {
  const def = INVITE_THEMES[theme];

  return (
    <button
      type="button"
      onClick={onTouch}
      disabled={opening}
      aria-label="Toque no presente para abrir o convite"
      className="group relative flex flex-col items-center gap-2.5 focus:outline-none"
    >
      {/* Sombra de contato realista na calçada + luz refletida */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 h-6 w-32 rounded-full blur-md transition-all duration-500"
        style={{
          background: `radial-gradient(ellipse at center, rgba(0,0,0,0.85) 0%, ${def.glowColor}55 65%, transparent 100%)`
        }}
      />

      {/* Feixe de luz dourada saindo de dentro da caixa ao abrir */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-16 h-40 w-28 rounded-full blur-2xl transition-all duration-500 ${
          opening ? 'opacity-100 scale-125 -translate-y-6' : 'opacity-0 scale-75'
        }`}
        style={{
          background: `radial-gradient(circle, #FFFBEB 0%, ${def.accentColor} 45%, transparent 75%)`
        }}
      />

      <div
        className={`relative h-32 w-32 transition-transform duration-300 ${
          opening
            ? 'scale-105'
            : 'animate-[konnexyGiftWobble_3.6s_ease-in-out_infinite] group-hover:scale-105 group-active:scale-95 motion-reduce:animate-none'
        }`}
      >
        <svg
          viewBox="0 0 140 140"
          className="h-full w-full overflow-visible drop-shadow-[0_18px_24px_rgba(0,0,0,0.75)]"
        >
          <defs>
            <linearGradient id="giftBodyFront" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={def.accentColor} />
              <stop offset="100%" stopColor={def.secondaryAccent} />
            </linearGradient>
            <linearGradient id="giftBodySide" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={def.secondaryAccent} />
              <stop offset="100%" stopColor="#090D16" />
            </linearGradient>
            <linearGradient id="giftGoldRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#D97706" />
              <stop offset="45%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>

          {/* Corpo 3D da Caixa (face frontal + lateral em perspectiva) */}
          <g>
            {/* Face frontal */}
            <polygon points="24,62 76,72 76,122 24,110" fill="url(#giftBodyFront)" />
            {/* Face lateral direita (mais escura para profundidade) */}
            <polygon points="76,72 116,58 116,106 76,122" fill="url(#giftBodySide)" />
            {/* Fita dourada vertical frontal */}
            <polygon points="44,66 56,68.3 56,117.5 44,114.8" fill="url(#giftGoldRibbon)" />
            {/* Fita dourada vertical lateral */}
            <polygon points="92,66.4 102,62.9 102,111.5 92,115.5" fill="url(#giftGoldRibbon)" opacity="0.9" />
            {/* Borda especular superior do corpo */}
            <polyline
              points="24,62 76,72 116,58"
              fill="none"
              stroke="rgba(255,255,255,0.4)"
              strokeWidth="1.2"
            />
          </g>

          {/* Tampa 3D + Laço Acetinado (salta para cima ao abrir) */}
          <g
            className="transition-all duration-500 ease-out"
            style={{
              transform: opening
                ? 'translateY(-38px) rotate(11deg)'
                : 'translateY(0px) rotate(0deg)',
              transformOrigin: '70px 58px',
              opacity: opening ? 0 : 1
            }}
          >
            {/* Topo da tampa em perspectiva */}
            <polygon points="18,48 70,36 122,46 76,59" fill="#FFFBEB" opacity="0.18" />
            <polygon points="18,48 70,36 122,46 76,59" fill="url(#giftBodyFront)" />
            {/* Borda frontal da tampa */}
            <polygon points="18,48 76,59 76,71 18,60" fill="url(#giftBodyFront)" />
            {/* Borda lateral da tampa */}
            <polygon points="76,59 122,46 122,58 76,71" fill="url(#giftBodySide)" />

            {/* Fita cruzada na tampa */}
            <polygon points="41,42.5 55,39.5 103,50.5 91,54.2" fill="url(#giftGoldRibbon)" />
            <polygon points="42,52.5 55,55 55,67 42,64.5" fill="url(#giftGoldRibbon)" />
            <polygon points="90,54.5 102,51.2 102,63.2 90,66.8" fill="url(#giftGoldRibbon)" />

            {/* Laço acetinado duplo */}
            <path
              d="M68,42 C52,20 34,26 42,40 C47,47 62,45 68,42 Z"
              fill="url(#giftGoldRibbon)"
              stroke="#FFFBEB"
              strokeWidth="0.8"
            />
            <path
              d="M72,42 C88,18 106,25 97,39 C92,46 78,45 72,42 Z"
              fill="url(#giftGoldRibbon)"
              stroke="#FFFBEB"
              strokeWidth="0.8"
            />
            <ellipse cx="70" cy="42" rx="6.5" ry="5" fill="#FEF08A" stroke="#D97706" strokeWidth="1" />
          </g>
        </svg>
      </div>

      {/* Pílula de instrução */}
      <span className="relative inline-flex items-center gap-2 rounded-full border border-white/30 bg-black/70 px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-lg backdrop-blur-md">
        <span
          className="h-2 w-2 rounded-full animate-ping"
          style={{ backgroundColor: def.accentColor }}
        />
        Toque no presente
      </span>
    </button>
  );
}
