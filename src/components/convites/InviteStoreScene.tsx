'use client';

import React from 'react';
import { INVITE_THEMES } from '@/lib/convites/themes';
import { InviteCanvasFX } from '@/components/convites/InviteCanvasFX';
import type { InviteThemeId } from '@/types/convites';

interface InviteStoreSceneProps {
  theme: InviteThemeId;
  storeName: string;
  stage: 1 | 2 | 3;
  lightsLit: boolean;
  starFlying: boolean;
  starFlightTrigger: number;
  giftBurstTrigger: number;
}

/**
 * Cenário fotográfico 9:16 com câmera cinematográfica, iluminação dinâmica
 * da fachada/calçada, letreiro arquitetônico e motor de partículas 60fps.
 */
export function InviteStoreScene({
  theme,
  storeName,
  stage,
  lightsLit,
  starFlying,
  starFlightTrigger,
  giftBurstTrigger
}: InviteStoreSceneProps) {
  const def = INVITE_THEMES[theme];

  const cameraTransform =
    lightsLit && stage <= 2
      ? 'scale-[1.14] -translate-y-[2.6%]'
      : stage === 3
        ? 'scale-[1.08] -translate-y-[1.4%]'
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
        className={`absolute inset-0 transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${cameraTransform}`}
      >
        {/* Fotografia realista 9:16 da fachada noturna */}
        <img
          src={def.sceneImage}
          alt=""
          fetchPriority="high"
          decoding="async"
          className={`h-full w-full object-cover object-center transition-[filter] duration-[1100ms] ease-out motion-reduce:transition-none ${
            lightsLit
              ? 'brightness-[1.06] saturate-[1.14] contrast-[1.04]'
              : 'brightness-[0.43] saturate-[0.78] contrast-[1.08]'
          }`}
        />

        {/* Derramamento volumétrico de luz nas vitrines */}
        <div
          className={`absolute inset-x-4 top-[36%] h-[34%] rounded-full blur-3xl mix-blend-screen transition-opacity duration-[1100ms] ${
            lightsLit ? 'opacity-65' : 'opacity-0'
          }`}
          style={{
            background: `radial-gradient(ellipse at center, ${def.windowLitColor}99 0%, ${def.glowColor}55 48%, transparent 76%)`
          }}
        />

        {/* Reflexo quente na calçada de pedra */}
        <div
          className={`absolute inset-x-8 bottom-[5%] h-[22%] rounded-full blur-2xl mix-blend-screen transition-opacity duration-[1100ms] ${
            lightsLit ? 'opacity-60' : 'opacity-0'
          }`}
          style={{
            background: `radial-gradient(ellipse at center, ${def.accentColor}77 0%, ${def.glowColor}33 55%, transparent 80%)`
          }}
        />

        {/* Letreiro arquitetônico da loja acima da vitrine */}
        <div className="absolute inset-x-6 top-[27%] flex justify-center">
          <div
            className="max-w-[82%] rounded-xl border px-4 py-1.5 backdrop-blur-md transition-all duration-[1000ms]"
            style={{
              borderColor: lightsLit ? `${def.accentColor}B3` : 'rgba(255,255,255,0.12)',
              backgroundColor: lightsLit ? 'rgba(6, 10, 20, 0.72)' : 'rgba(4, 7, 15, 0.78)',
              boxShadow: lightsLit
                ? `0 0 28px -4px ${def.glowColor}, inset 0 0 14px ${def.accentColor}33`
                : '0 8px 24px rgba(0,0,0,0.6)'
            }}
          >
            <span
              className="block truncate text-center text-[11px] font-black uppercase tracking-[0.18em] transition-all duration-[1000ms]"
              style={{
                color: lightsLit ? '#FFFBEB' : '#94A3B8',
                textShadow: lightsLit ? `0 0 12px ${def.accentColor}` : 'none'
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

      {/* Motor Canvas 60fps: estrelas, bokeh, neve, cometa, confetes 3D e fogos */}
      <InviteCanvasFX
        theme={theme}
        stage={stage}
        lightsLit={lightsLit}
        starFlightTrigger={starFlightTrigger}
        giftBurstTrigger={giftBurstTrigger}
      />
    </div>
  );
}
