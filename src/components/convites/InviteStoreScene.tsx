'use client';

import React from 'react';
import { INVITE_THEMES } from '@/lib/convites/themes';
import type { InviteThemeId } from '@/types/convites';

interface InviteStoreSceneProps {
  theme: InviteThemeId;
  storeName: string;
  stage: 1 | 2 | 3;
  lightsLit: boolean;
  starFlying: boolean;
}

/**
 * Cenário fotográfico 9:16 com câmera cinematográfica, flash de ignição,
 * derramamento de luz nas vitrines/calçada e letreiro arquitetônico da loja.
 */
export function InviteStoreScene({
  theme,
  storeName,
  stage,
  lightsLit,
  starFlying
}: InviteStoreSceneProps) {
  const def = INVITE_THEMES[theme];

  const cameraTransform =
    lightsLit && stage <= 2
      ? 'scale-[1.16] -translate-y-[3%]'
      : stage === 3
        ? 'scale-[1.09] -translate-y-[1.5%]'
        : starFlying
          ? 'scale-[1.07] -translate-y-[1.2%]'
          : 'scale-[1.02] translate-y-0';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        background: `linear-gradient(180deg, ${def.skyTop} 0%, ${def.skyBottom} 68%, #04070E 100%)`
      }}
    >
      {/* Camada de câmera cinematográfica sobre a fachada real */}
      <div
        className={`absolute inset-0 transition-transform duration-[1300ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${cameraTransform}`}
      >
        <img
          src={def.sceneImage}
          alt=""
          fetchPriority="high"
          decoding="async"
          className={`h-full w-full object-cover object-center transition-[filter] duration-[1000ms] ease-out ${
            lightsLit
              ? 'brightness-[1.10] saturate-[1.18] contrast-[1.05]'
              : 'brightness-[0.38] saturate-[0.75] contrast-[1.1]'
          }`}
        />

        {/* Derramamento volumétrico de luz nas vitrines */}
        <div
          className={`absolute inset-x-4 top-[35%] h-[35%] rounded-full blur-3xl mix-blend-screen transition-opacity duration-[1000ms] ${
            lightsLit ? 'opacity-75' : 'opacity-0'
          }`}
          style={{
            background: `radial-gradient(ellipse at center, ${def.windowLitColor}B3 0%, ${def.glowColor}66 48%, transparent 78%)`
          }}
        />

        {/* Reflexo quente na calçada de pedra */}
        <div
          className={`absolute inset-x-6 bottom-[4%] h-[24%] rounded-full blur-2xl mix-blend-screen transition-opacity duration-[1000ms] ${
            lightsLit ? 'opacity-70' : 'opacity-0'
          }`}
          style={{
            background: `radial-gradient(ellipse at center, ${def.accentColor}88 0%, ${def.glowColor}3D 55%, transparent 82%)`
          }}
        />

        {/* Letreiro arquitetônico da loja acima da vitrine */}
        <div className="absolute inset-x-6 top-[27%] flex justify-center">
          <div
            className="max-w-[82%] rounded-xl border px-4 py-1.5 backdrop-blur-md transition-all duration-[900ms]"
            style={{
              borderColor: lightsLit ? `${def.accentColor}CC` : 'rgba(255,255,255,0.12)',
              backgroundColor: lightsLit ? 'rgba(6, 10, 20, 0.72)' : 'rgba(4, 7, 15, 0.8)',
              boxShadow: lightsLit
                ? `0 0 32px -2px ${def.glowColor}, inset 0 0 16px ${def.accentColor}44`
                : '0 8px 24px rgba(0,0,0,0.65)'
            }}
          >
            <span
              className="block truncate text-center text-[11px] font-black uppercase tracking-[0.18em] transition-all duration-[900ms]"
              style={{
                color: lightsLit ? '#FFFBEB' : '#94A3B8',
                textShadow: lightsLit ? `0 0 14px ${def.accentColor}` : 'none'
              }}
            >
              {storeName}
            </span>
          </div>
        </div>
      </div>

      {/* Vinhetas de legibilidade superior e inferior */}
      <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/75 via-black/25 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

      {/* Suavização extra no Toque 3 para destacar o cartão translúcido */}
      <div
        className={`absolute inset-0 bg-black/35 transition-opacity duration-700 ${
          stage === 3 ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
