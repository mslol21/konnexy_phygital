'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Star,
  Gift,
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
import { useInviteNarration } from '@/components/convites/useInviteNarration';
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
  const [starFlying, setStarFlying] = useState(false);
  const [customSender, setCustomSender] = useState('');
  const [generatedSender, setGeneratedSender] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const openTracked = useRef(false);
  const narration = useInviteNarration();
  const theme = INVITE_THEMES[invite.theme];
  const displaySender = generatedSender || initialSender || invite.sender_name || invite.store_name;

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

  const handleTouchStar = () => {
    if (stage !== 1 || starFlying) return;
    setStarFlying(true);

    const speech = theme.buildTouch2Speech(invite.store_name, displaySender);
    narration.speak(speech);

    window.setTimeout(() => {
      setStage(2);
      setStarFlying(false);
    }, 520);
  };

  const handleTouchGift = () => {
    if (stage !== 2) return;
    setStage(3);
    const speech = theme.buildTouch3Speech(
      invite.store_name,
      invite.title,
      invite.message,
      invite.event_date
    );
    narration.speak(speech);
  };

  const handleReplay = () => {
    narration.stop();
    setStage(1);
    setStarFlying(false);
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

  const containerClass = previewMode
    ? 'relative h-full w-full overflow-hidden rounded-[28px] bg-[#060B18] text-white select-none'
    : 'relative h-[100dvh] w-full overflow-hidden bg-[#060B18] text-white select-none';

  return (
    <div className={containerClass}>
      <InviteStoreScene
        theme={invite.theme}
        storeName={invite.store_name}
        stage={stage}
      />

      {/* TOPO: REMETENTE EM DESTAQUE + BOTÃO DE SOM */}
      <header className="relative z-20 flex items-center justify-between gap-2 px-4 pt-4">
        <div className="min-w-0 rounded-full border border-white/15 bg-black/45 px-3.5 py-1.5 backdrop-blur-md">
          <p className="truncate text-[11px] font-semibold text-slate-200">
            De: <strong className="text-white">{displaySender}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={narration.toggleMute}
          aria-label={narration.muted ? 'Ligar som da narração' : 'Desligar som da narração'}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur-md transition hover:bg-black/70 active:scale-95"
        >
          {narration.muted ? <VolumeX className="h-4 w-4 text-slate-300" /> : <Volume2 className="h-4 w-4 text-amber-300" />}
        </button>
      </header>

      {/* TOQUE 1: ESTRELA PULSANTE */}
      {stage === 1 && (
        <div className="relative z-20 flex h-[calc(100%-6rem)] flex-col items-center justify-between px-5 py-6 text-center">
          <div className="mt-2 space-y-1.5">
            <span
              className="inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-widest backdrop-blur-md"
              style={{
                borderColor: `${theme.accentColor}66`,
                backgroundColor: 'rgba(0,0,0,0.45)',
                color: theme.accentColor
              }}
            >
              <Sparkles className="h-3 w-3" />
              {theme.badge}
            </span>
            <h1 className="text-xl font-black tracking-tight text-white drop-shadow">
              {invite.store_name}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleTouchStar}
            className={`group relative flex flex-col items-center gap-3 focus:outline-none transition-all duration-500 ${
              starFlying ? '-translate-y-24 scale-50 opacity-0' : 'scale-100 opacity-100'
            }`}
          >
            <span
              aria-hidden="true"
              className="absolute -inset-6 rounded-full blur-2xl opacity-60 animate-pulse"
              style={{ backgroundColor: theme.accentColor }}
            />
            <span
              className="relative flex h-20 w-20 items-center justify-center rounded-full border-2 shadow-2xl transition-transform group-hover:scale-110 group-active:scale-95"
              style={{
                borderColor: theme.accentColor,
                background: `radial-gradient(circle, ${theme.accentColor} 0%, ${theme.secondaryAccent} 100%)`,
                boxShadow: `0 0 36px ${theme.glowColor}`
              }}
            >
              <Star className="h-10 w-10 fill-white text-white" />
            </span>
            <span className="relative rounded-full border border-white/25 bg-black/60 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white backdrop-blur-md">
              Toque na estrela
            </span>
          </button>

          <div className="h-10" />
        </div>
      )}

      {/* TOQUE 2: PRESENTE PULSANTE SOBRE A FACHADA ACESA */}
      {stage === 2 && (
        <div className="relative z-20 flex h-[calc(100%-6rem)] flex-col items-center justify-between px-5 py-6 text-center">
          <div />

          <button
            type="button"
            onClick={handleTouchGift}
            className="group relative flex flex-col items-center gap-3 focus:outline-none"
          >
            <span
              aria-hidden="true"
              className="absolute -inset-6 rounded-full blur-2xl opacity-65 animate-pulse"
              style={{ backgroundColor: theme.glowColor }}
            />
            <span
              className="relative flex h-24 w-24 items-center justify-center rounded-3xl border-2 shadow-2xl animate-bounce transition-transform group-hover:scale-105 group-active:scale-95"
              style={{
                borderColor: theme.accentColor,
                background: `linear-gradient(135deg, ${theme.accentColor} 0%, ${theme.secondaryAccent} 100%)`,
                boxShadow: `0 0 40px ${theme.glowColor}`
              }}
            >
              <Gift className="h-12 w-12 text-[#090D16]" />
            </span>
            <span className="relative rounded-full border border-white/30 bg-black/70 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white backdrop-blur-md">
              Toque no presente
            </span>
          </button>

          <div className="h-14" />
        </div>
      )}

      {/* TOQUE 3: CARTÃO TRANSLÚCIDO REVELADO + PAINEL "ENVIE COM SEU NOME" */}
      {stage === 3 && (
        <div className="relative z-20 flex h-[calc(100%-4.25rem)] flex-col justify-between px-4 pb-3 pt-2">
          {/* Cartão central */}
          <div className="mx-auto w-full max-w-[390px] rounded-3xl border border-white/25 bg-black/65 p-4 text-center shadow-2xl backdrop-blur-xl">
            {invite.photo_url ? (
              <div className="mb-2.5 h-24 w-full overflow-hidden rounded-2xl border border-white/15">
                <img
                  src={invite.photo_url}
                  alt={invite.store_name}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : invite.logo_url ? (
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-white/95 p-1">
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
          <div className="mx-auto w-full max-w-[390px] rounded-2xl border border-white/20 bg-[#0B132B]/90 p-3 shadow-2xl backdrop-blur-xl">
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
                    {copiedLink ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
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

      {/* LEGENDA PALAVRA A PALAVRA ESTILO REEL (VISÍVEL COM SOM LIGADO OU DESLIGADO) */}
      {narration.words.length > 0 && stage === 2 && (
        <div className="pointer-events-none absolute inset-x-4 bottom-5 z-30 flex justify-center">
          <div className="max-w-[360px] rounded-2xl border border-white/15 bg-black/75 px-3.5 py-2 text-center backdrop-blur-md">
            <p className="text-xs font-bold leading-snug">
              {narration.words.map((word, idx) => {
                const isCurrent = idx === narration.activeWordIndex;
                const isPast = idx < narration.activeWordIndex;
                return (
                  <span
                    key={`${word}-${idx}`}
                    className="inline-block mr-1 transition-colors duration-150"
                    style={{
                      color: isCurrent
                        ? theme.accentColor
                        : isPast
                          ? '#FFFFFF'
                          : 'rgba(255,255,255,0.45)',
                      transform: isCurrent ? 'scale(1.06)' : 'scale(1)'
                    }}
                  >
                    {word}
                  </span>
                );
              })}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
