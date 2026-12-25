'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Send,
  Share2,
  Copy,
  RotateCcw,
  Sparkles,
  Check
} from 'lucide-react';
import { toast } from 'sonner';
import { INVITE_THEMES } from '@/lib/convites/themes';
import { InviteStoreScene } from '@/components/convites/InviteStoreScene';
import { InviteCanvasFX } from '@/components/convites/InviteCanvasFX';
import {
  RealisticGoldenStar,
  RealisticLuxuryGift
} from '@/components/convites/InviteInteractiveProps';
import type { PublicInviteDTO } from '@/types/convites';

interface InviteExperienceClientProps {
  invite: PublicInviteDTO;
  initialSender?: string | null;
  previewMode?: boolean;
}

export function InviteExperienceClient({
  invite,
  initialSender,
  previewMode = false
}: InviteExperienceClientProps) {
  const [stage, setStage] = useState<1 | 2 | 3>(1);
  const [lightsLit, setLightsLit] = useState(false);
  const [starFlying, setStarFlying] = useState(false);
  const [giftPhase, setGiftPhase] = useState<'idle' | 'shaking' | 'burst'>('idle');

  const [starFlight, setStarFlight] = useState({ count: 0, nx: 0.5, ny: 0.45 });
  const [giftBurst, setGiftBurst] = useState({ count: 0, nx: 0.5, ny: 0.72 });

  const [customSender, setCustomSender] = useState('');
  const [generatedSender, setGeneratedSender] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const openTracked = useRef(false);
  const timersRef = useRef<number[]>([]);
  const theme = INVITE_THEMES[invite.theme];
  const displaySender =
    generatedSender || initialSender || invite.sender_name || invite.store_name;

  const clearChoreographyTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearChoreographyTimers();
  }, []);

  // Registra abertura do convite uma vez (sem inflar contagem ao recarregar)
  useEffect(() => {
    if (previewMode || openTracked.current) return;
    openTracked.current = true;

    let token = '';
    try {
      const storageKey = `konnexy_invite_open_${invite.slug}`;
      token = window.sessionStorage.getItem(storageKey) || '';
      if (!token) {
        token = crypto.randomUUID();
        window.sessionStorage.setItem(storageKey, token);
      }
    } catch {
      token = 'fallback';
    }

    fetch(`/api/convite/${invite.slug}/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event_type: 'invite_open', client_token: token }),
      keepalive: true
    }).catch(() => {});
  }, [invite.slug, previewMode]);

  const getNormalizedCenter = (el: HTMLElement | null, fallbackX: number, fallbackY: number) => {
    const container = stageRef.current;
    if (!container || !el) return { nx: fallbackX, ny: fallbackY };
    const cRect = container.getBoundingClientRect();
    const bRect = el.getBoundingClientRect();
    if (!cRect.width || !cRect.height) return { nx: fallbackX, ny: fallbackY };
    return {
      nx: Math.min(0.9, Math.max(0.1, (bRect.left + bRect.width / 2 - cRect.left) / cRect.width)),
      ny: Math.min(0.9, Math.max(0.1, (bRect.top + bRect.height * 0.42 - cRect.top) / cRect.height))
    };
  };

  const handleTouchStar = (buttonEl: HTMLButtonElement) => {
    if (stage !== 1 || starFlying) return;

    const { nx, ny } = getNormalizedCenter(buttonEl, 0.5, 0.45);
    clearChoreographyTimers();
    setStarFlying(true);
    setStarFlight((prev) => ({ count: prev.count + 1, nx, ny }));

    // Impacto do cometa acende a fachada e derrama luz na calçada
    const tIgnite = window.setTimeout(() => {
      setLightsLit(true);
    }, 800);

    // Revela o presente 3D na calçada iluminada
    const tStage2 = window.setTimeout(() => {
      setStage(2);
      setStarFlying(false);
    }, 1250);

    timersRef.current.push(tIgnite, tStage2);
  };

  const handleTouchGift = (buttonEl: HTMLButtonElement) => {
    if (stage !== 2 || giftPhase !== 'idle') return;

    const { nx, ny } = getNormalizedCenter(buttonEl, 0.5, 0.72);
    clearChoreographyTimers();
    setGiftPhase('shaking');
    setGiftBurst((prev) => ({ count: prev.count + 1, nx, ny }));

    // 300ms: tampa salta e explode 130 confetes 3D + fogos aéreos
    const tBurst = window.setTimeout(() => {
      setGiftPhase('burst');
    }, 300);

    // 980ms: revela o cartão translúcido sobre os fogos
    const tStage3 = window.setTimeout(() => {
      setStage(3);
      setGiftPhase('idle');
    }, 980);

    timersRef.current.push(tBurst, tStage3);
  };

  const handleReplay = () => {
    clearChoreographyTimers();
    setStage(1);
    setLightsLit(false);
    setStarFlying(false);
    setGiftPhase('idle');
  };

  const buildPersonalizedUrl = (sender: string): string => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/convite/${invite.slug}?de=${encodeURIComponent(sender)}`;
  };

  const handleGeneratePersonalLink = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customSender.trim().slice(0, 48);
    if (clean.length < 2) {
      toast.error('Digite seu nome (mínimo 2 letras).');
      return;
    }

    setGeneratedSender(clean);
    if (!previewMode) {
      fetch(`/api/convite/${invite.slug}/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_type: 'invite_share',
          client_token: clean
        })
      }).catch(() => {});
    }
    toast.success(`Convite gerado com o nome "${clean}"!`);
  };

  const shareUrl = generatedSender ? buildPersonalizedUrl(generatedSender) : '';
  const whatsappText = generatedSender
    ? `Oi! ${generatedSender} enviou um convite especial da ${invite.store_name} para você. Toque para abrir: ${shareUrl}`
    : '';
  const whatsappHref = whatsappText
    ? `https://wa.me/?text=${encodeURIComponent(whatsappText)}`
    : '#';

  const handleCopyShareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      toast.success('Link personalizado copiado!');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error('Não foi possível copiar o link.');
    }
  };

  const stageContent = (
    <div
      ref={stageRef}
      className={
        previewMode
          ? 'relative h-full w-full overflow-hidden rounded-[28px] bg-[#050811] text-white select-none'
          : 'relative h-[100dvh] w-full overflow-hidden bg-[#050811] text-white select-none sm:h-[min(94dvh,860px)] sm:w-[min(92vw,430px)] sm:rounded-[34px] sm:border sm:border-white/15 sm:shadow-[0_32px_110px_rgba(0,0,0,0.88)]'
      }
    >
      <style>{`
        @keyframes konnexyCardReveal {
          0% { opacity: 0; transform: translateY(56px) scale(0.84); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes konnexyDrawerReveal {
          0% { opacity: 0; transform: translateY(28px); }
          100% { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      <InviteStoreScene
        theme={invite.theme}
        storeName={invite.store_name}
        stage={stage}
        lightsLit={lightsLit}
        starFlying={starFlying}
      />

      {/* TOPO: REMETENTE EM DESTAQUE + SELO DO TEMA */}
      <header className="relative z-20 flex items-center justify-between gap-2 px-4 pt-4">
        <div className="min-w-0 rounded-full border border-white/15 bg-black/50 px-3.5 py-1.5 backdrop-blur-md">
          <p className="truncate text-[11px] font-semibold text-slate-200">
            De: <strong className="text-white">{displaySender}</strong>
          </p>
        </div>

        <span
          className="inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest backdrop-blur-md"
          style={{
            borderColor: `${theme.accentColor}55`,
            backgroundColor: 'rgba(0,0,0,0.5)',
            color: theme.accentColor
          }}
        >
          <Sparkles className="h-3 w-3" />
          {theme.badge}
        </span>
      </header>

      {/* TOQUE 1: ESTRELA 3D ESCULPIDA NO CÉU NOTURNO */}
      {stage === 1 && (
        <div className="relative z-20 flex h-[calc(100%-4.5rem)] flex-col items-center justify-between px-5 py-4 text-center">
          <div className="mt-1 space-y-1">
            <h1 className="text-xl font-black tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
              {invite.store_name}
            </h1>
            <p className="text-[11px] font-medium text-slate-200/90 drop-shadow">
              {starFlying ? 'Acendendo a loja para você...' : 'Um convite especial espera por você'}
            </p>
          </div>

          <div className="flex items-center justify-center pb-8">
            <RealisticGoldenStar
              theme={invite.theme}
              flying={starFlying}
              onTouch={handleTouchStar}
            />
          </div>

          <div className="h-8" />
        </div>
      )}

      {/* TOQUE 2: PRESENTE 3D NA CALÇADA ILUMINADA */}
      {stage === 2 && (
        <div className="relative z-20 flex h-[calc(100%-4.5rem)] flex-col items-center justify-between px-5 pb-8 pt-4 text-center">
          <div className="mt-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/55 px-3.5 py-1 text-[11px] font-bold text-slate-100 backdrop-blur-md">
              As luzes se acenderam para você
            </span>
          </div>

          <div className="mt-auto pb-4">
            <RealisticLuxuryGift
              theme={invite.theme}
              phase={giftPhase}
              onTouch={handleTouchGift}
            />
          </div>
        </div>
      )}

      {/* TOQUE 3: CARTÃO TRANSLÚCIDO REVELADO + PAINEL "ENVIE COM SEU NOME" */}
      {stage === 3 && (
        <div className="relative z-20 flex h-[calc(100%-4.25rem)] flex-col justify-between px-4 pb-3 pt-2">
          {/* Cartão central emergindo do presente */}
          <div className="mx-auto w-full max-w-[390px] rounded-3xl border border-white/25 bg-black/60 p-4 text-center shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-2xl animate-[konnexyCardReveal_520ms_cubic-bezier(0.22,1,0.36,1)]">
            {invite.photo_url ? (
              <div className="mb-2.5 h-24 w-full overflow-hidden rounded-2xl border border-white/15">
                <img
                  src={invite.photo_url}
                  alt={invite.store_name}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : invite.logo_url ? (
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-white/95 p-1 shadow">
                <img
                  src={invite.logo_url}
                  alt={invite.store_name}
                  className="h-full w-full object-contain"
                />
              </div>
            ) : null}

            <h2
              className="text-base sm:text-lg font-black leading-tight"
              style={{ color: theme.accentColor }}
            >
              {invite.title}
            </h2>

            <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-slate-100 line-clamp-4">
              {invite.message}
            </p>

            {invite.event_date && (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold text-white">
                <Calendar className="h-3 w-3" style={{ color: theme.accentColor }} />
                <span>{invite.event_date}</span>
              </div>
            )}

            <div className="mt-2.5 flex items-center justify-between border-t border-white/15 pt-2 text-[11px]">
              <span className="font-bold text-white truncate">
                {invite.store_name}
              </span>
              <button
                type="button"
                onClick={handleReplay}
                className="inline-flex items-center gap-1 font-semibold text-slate-300 hover:text-white shrink-0"
              >
                <RotateCcw className="h-3 w-3" />
                Rever convite
              </button>
            </div>
          </div>

          {/* Painel inferior: Envie com seu nome */}
          <div className="mx-auto w-full max-w-[390px] rounded-2xl border border-white/20 bg-[#0B132B]/90 p-3 shadow-2xl backdrop-blur-xl animate-[konnexyDrawerReveal_580ms_cubic-bezier(0.22,1,0.36,1)]">
            {!generatedSender ? (
              <form onSubmit={handleGeneratePersonalLink} className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-200">
                  Envie com seu nome
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={48}
                    placeholder="Digite seu nome..."
                    value={customSender}
                    onChange={(e) => setCustomSender(e.target.value)}
                    className="flex-1 rounded-xl border border-white/20 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-400 focus:border-white/50 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-black text-[#090D16] transition hover:brightness-110"
                    style={{ backgroundColor: theme.accentColor }}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Gerar
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-200 truncate">
                    Pronto como <strong className="text-white">{generatedSender}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setGeneratedSender(null)}
                    className="text-slate-400 hover:text-white underline shrink-0"
                  >
                    Trocar nome
                  </button>
                </div>
                <div className="flex gap-2">
                  <a
                    href={previewMode ? undefined : whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2.5 text-xs font-black text-[#052E16] shadow-md hover:brightness-105 transition"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Enviar no WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    aria-label="Copiar link personalizado"
                    className="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition"
                  >
                    {copiedLink ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <p className="mt-1.5 text-center text-[9px] tracking-wider text-slate-400">
              Konnexy
            </p>
          </div>
        </div>
      )}

      {/* Camada de VFX 60fps em primeiro plano (pointer-events-none) */}
      <InviteCanvasFX
        theme={invite.theme}
        stage={stage}
        lightsLit={lightsLit}
        starFlight={starFlight}
        giftBurst={giftBurst}
      />
    </div>
  );

  if (previewMode) {
    return stageContent;
  }

  return (
    <div className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#040711] text-white">
      {/* Fundo ambiental desfocado para telas widescreen (desktop/tablet) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden overflow-hidden sm:block"
      >
        <img
          src={theme.sceneImage}
          alt=""
          className="h-full w-full scale-110 object-cover blur-3xl brightness-50 saturate-125 opacity-55"
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_25%,rgba(4,7,17,0.88)_90%)]" />
      </div>

      {stageContent}
    </div>
  );
}
