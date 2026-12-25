'use client';

import React from 'react';
import { INVITE_THEMES } from '@/lib/convites/themes';
import type { InviteThemeId } from '@/types/convites';

interface RealisticGoldenStarProps {
  theme: InviteThemeId;
  flying: boolean;
  onTouch: (buttonEl: HTMLButtonElement) => void;
}

/**
 * Estrela dourada esculpida com 10 facetas em 3D, raios anamórficos
 * e resposta tátil imediata ao clicar no Toque 1.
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
      onClick={(e) => onTouch(e.currentTarget)}
      disabled={flying}
      aria-label="Toque na estrela para acender a loja"
      className={`group relative flex flex-col items-center gap-3.5 focus:outline-none transition-all duration-300 ${
        flying
          ? 'scale-125 opacity-0 pointer-events-none'
          : 'scale-100 opacity-100 animate-[konnexyFloat_3.4s_ease-in-out_infinite]'
      }`}
    >
      <style>{`
        @keyframes konnexyFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-9px); }
        }
        @keyframes konnexyRaySpin {
          0% { transform: rotate(0deg) scale(0.95); opacity: 0.58; }
          50% { transform: rotate(180deg) scale(1.1); opacity: 0.9; }
          100% { transform: rotate(360deg) scale(0.95); opacity: 0.58; }
        }
        @keyframes konnexyGiftEntrance {
          0% { opacity: 0; transform: translateY(-28px) scale(0.78); }
          70% { opacity: 1; transform: translateY(3px) scale(1.05, 0.95); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes konnexyGiftWobble {
          0%, 72%, 100% { transform: translateY(0) rotate(0deg) scale(1); }
          78% { transform: translateY(-5px) rotate(-3.5deg) scale(1.03, 0.98); }
          84% { transform: translateY(-7px) rotate(3.5deg) scale(0.98, 1.03); }
          90% { transform: translateY(-2px) rotate(-1.5deg) scale(1.01); }
        }
        @keyframes konnexyGiftRapidShake {
          0%, 100% { transform: translateY(0) rotate(0deg) scale(1); }
          20% { transform: translateY(-3px) rotate(-7deg) scale(1.06, 0.94); }
          40% { transform: translateY(-5px) rotate(7deg) scale(0.95, 1.06); }
          60% { transform: translateY(-3px) rotate(-6deg) scale(1.05, 0.95); }
          80% { transform: translateY(2px) rotate(5deg) scale(1.1, 0.88); }
        }
      `}</style>

      {/* Halo volumétrico externo */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-8 rounded-full blur-2xl opacity-75 transition-opacity group-hover:opacity-100"
        style={{
          background: `radial-gradient(circle, rgba(254,240,138,0.9) 0%, ${def.glowColor}66 48%, transparent 74%)`
        }}
      />

      {/* Raios anamórficos rotativos */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 flex items-center justify-center animate-[konnexyRaySpin_14s_linear_infinite]"
      >
        <span className="h-[2px] w-32 rounded-full bg-gradient-to-r from-transparent via-amber-200/85 to-transparent blur-[0.5px]" />
        <span className="absolute h-32 w-[2px] rounded-full bg-gradient-to-b from-transparent via-amber-200/85 to-transparent blur-[0.5px]" />
      </span>

      {/* Estrela 3D multi-facetada */}
      <div className="relative h-24 w-24 transition-transform duration-200 group-hover:scale-110 group-active:scale-90">
        <svg
          viewBox="0 0 120 120"
          className="h-full w-full drop-shadow-[0_0_26px_rgba(251,191,36,0.8)]"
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
          <circle cx="60" cy="60" r="6" fill="#FFFBEB" opacity="0.75" />
        </svg>
      </div>

      {/* Pílula de instrução */}
      <span className="relative inline-flex items-center gap-2 rounded-full border border-amber-200/40 bg-black/70 px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-lg backdrop-blur-md">
        <span className="h-2 w-2 rounded-full bg-amber-300 animate-ping" />
        Toque na estrela
      </span>
    </button>
  );
}

interface RealisticLuxuryGiftProps {
  theme: InviteThemeId;
  phase: 'idle' | 'shaking' | 'burst';
  onTouch: (buttonEl: HTMLButtonElement) => void;
}

/**
 * Caixa de presente 3D em perspectiva com 3 estágios físicos:
 * idle (balanço suave) -> shaking (tensão rápida + brilho na fresta) -> burst (tampa voa e jorra luz dourada).
 */
export function RealisticLuxuryGift({
  theme,
  phase,
  onTouch
}: RealisticLuxuryGiftProps) {
  const def = INVITE_THEMES[theme];
  const isLocked = phase !== 'idle';

  return (
    <button
      type="button"
      onClick={(e) => onTouch(e.currentTarget)}
      disabled={isLocked}
      aria-label="Toque no presente para abrir o convite"
      className="group relative flex flex-col items-center gap-2.5 focus:outline-none animate-[konnexyGiftEntrance_520ms_cubic-bezier(0.22,1,0.36,1)]"
    >
      {/* Sombra de contato realista na calçada + luz refletida */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 h-6 w-32 rounded-full blur-md transition-all duration-300"
        style={{
          background: `radial-gradient(ellipse at center, rgba(0,0,0,0.88) 0%, ${def.glowColor}66 65%, transparent 100%)`
        }}
      />

      {/* Brilho dourado intenso na fresta enquanto a caixa vibra */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-20 h-16 w-28 rounded-full blur-xl transition-opacity duration-200 ${
          phase === 'shaking' ? 'opacity-95' : 'opacity-0'
        }`}
        style={{
          background: `radial-gradient(circle, #FFFBEB 0%, ${def.accentColor} 55%, transparent 80%)`
        }}
      />

      {/* Pilar de luz dourada saindo de dentro da caixa ao abrir */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-16 h-52 w-36 rounded-full blur-2xl transition-all duration-500 ${
          phase === 'burst' ? 'opacity-100 scale-125 -translate-y-10' : 'opacity-0 scale-75'
        }`}
        style={{
          background: `radial-gradient(circle, #FFFBEB 0%, ${def.accentColor} 45%, transparent 76%)`
        }}
      />

      <div
        className={`relative h-32 w-32 transition-transform duration-200 ${
          phase === 'shaking'
            ? 'animate-[konnexyGiftRapidShake_300ms_ease-in-out_infinite]'
            : phase === 'burst'
              ? 'scale-105'
              : 'animate-[konnexyGiftWobble_3.6s_ease-in-out_infinite] group-hover:scale-105 group-active:scale-90'
        }`}
      >
        <svg
          viewBox="0 0 140 140"
          className="h-full w-full overflow-visible drop-shadow-[0_18px_24px_rgba(0,0,0,0.8)]"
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

          {/* Interior iluminado da caixa (visível quando a tampa salta) */}
          <polygon
            points="26,62 70,50 114,58 76,72"
            fill={phase === 'burst' ? '#FEF08A' : '#1E1B18'}
            opacity={phase === 'burst' ? 0.95 : 0.4}
          />

          {/* Corpo 3D da Caixa */}
          <g>
            <polygon points="24,62 76,72 76,122 24,110" fill="url(#giftBodyFront)" />
            <polygon points="76,72 116,58 116,106 76,122" fill="url(#giftBodySide)" />
            <polygon points="44,66 56,68.3 56,117.5 44,114.8" fill="url(#giftGoldRibbon)" />
            <polygon points="92,66.4 102,62.9 102,111.5 92,115.5" fill="url(#giftGoldRibbon)" opacity="0.9" />
            <polyline
              points="24,62 76,72 116,58"
              fill="none"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1.2"
            />
          </g>

          {/* Tampa 3D + Laço Acetinado (voa alto e gira no estágio burst) */}
          <g
            className="transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{
              transform:
                phase === 'burst'
                  ? 'translateY(-92px) rotate(22deg) scale(1.06)'
                  : 'translateY(0px) rotate(0deg) scale(1)',
              transformOrigin: '70px 58px',
              opacity: phase === 'burst' ? 0 : 1
            }}
          >
            <polygon points="18,48 70,36 122,46 76,59" fill="url(#giftBodyFront)" />
            <polygon points="18,48 76,59 76,71 18,60" fill="url(#giftBodyFront)" />
            <polygon points="76,59 122,46 122,58 76,71" fill="url(#giftBodySide)" />
            <polygon points="41,42.5 55,39.5 103,50.5 91,54.2" fill="url(#giftGoldRibbon)" />
            <polygon points="42,52.5 55,55 55,67 42,64.5" fill="url(#giftGoldRibbon)" />
            <polygon points="90,54.5 102,51.2 102,63.2 90,66.8" fill="url(#giftGoldRibbon)" />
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
      <span
        className={`relative inline-flex items-center gap-2 rounded-full border border-white/30 bg-black/75 px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-lg backdrop-blur-md transition-opacity duration-200 ${
          phase === 'burst' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <span
          className="h-2 w-2 rounded-full animate-ping"
          style={{ backgroundColor: def.accentColor }}
        />
        {phase === 'shaking' ? 'Abrindo...' : 'Toque no presente'}
      </span>
    </button>
  );
}
