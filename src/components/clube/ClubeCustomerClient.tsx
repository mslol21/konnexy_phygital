'use client';

import React, { useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Copy,
  Check,
  Gift,
  UserCheck,
  LogOut,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ShieldCheck
} from 'lucide-react';
import { toast } from 'sonner';
import { StampCardGrid } from '@/components/clube/StampCardGrid';
import { PrizeWheel } from '@/components/clube/PrizeWheel';
import type {
  ClubMemberStateDTO,
  ClubPrize,
  PublicClubStoreDTO,
  PublicClubWheelSlot
} from '@/types/clube';
import type { AccessSource } from '@/types/phygital';

interface ClubeCustomerClientProps {
  store: PublicClubStoreDTO;
  initialState: ClubMemberStateDTO | null;
  accessSource: AccessSource;
}

function maskWhatsappInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function formatDatePtBr(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ClubeCustomerClient({
  store,
  initialState,
  accessSource
}: ClubeCustomerClientProps) {
  const [state, setState] = useState<ClubMemberStateDTO | null>(initialState);
  const [name, setName] = useState('');
  const [whatsappInput, setWhatsappInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [winningSlotId, setWinningSlotId] = useState<string | null>(null);
  const [pendingSpinResult, setPendingSpinResult] = useState<{
    slot: PublicClubWheelSlot;
    prize: ClubPrize | null;
    nextState: ClubMemberStateDTO | null;
  } | null>(null);
  const [highlightedPrize, setHighlightedPrize] = useState<ClubPrize | null>(
    initialState?.loyalty_prize_awarded || null
  );
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const initials = store.tenant.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  const handleCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);

    try {
      if (store.demo) {
        const cleanDigits = whatsappInput.replace(/\D/g, '');
        if (name.trim().length < 2 || cleanDigits.length < 10) {
          toast.error('Informe seu nome e WhatsApp com DDD.');
          return;
        }
        const now = new Date().toISOString();
        setState({
          member: {
            id: 'demo-member',
            tenant_id: store.tenant.id,
            name: name.trim(),
            whatsapp: `55${cleanDigits}`,
            stamps: 1,
            total_visits: 1,
            cycles_completed: 0,
            created_at: now,
            last_visit_at: now
          },
          available_visit_id: 'demo-visit',
          cooldown_remaining_seconds: 12 * 3600,
          prizes: [],
          stamped: true
        });
        toast.success('Modo demonstração: +1 carimbo e 1 giro liberado!');
        return;
      }

      const res = await fetch(`/api/clube/${store.tenant.slug}/checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          whatsapp: whatsappInput,
          source: accessSource
        })
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Não foi possível entrar no Clube agora.');
        return;
      }

      const next = data as ClubMemberStateDTO;
      setState(next);

      if (next.loyalty_prize_awarded) {
        setHighlightedPrize(next.loyalty_prize_awarded);
        toast.success('Parabéns! Você completou o cartão de fidelidade!');
      } else if (next.stamped) {
        toast.success('+1 carimbo registrado e roleta liberada!');
      } else {
        toast.info('Cartão recuperado! Você já garantiu o carimbo desta visita.');
      }
    } catch {
      toast.error('Erro de conexão. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSpin = async () => {
    if (!state?.available_visit_id || spinning) return;
    setSpinning(true);

    try {
      if (store.demo) {
        const idx = Math.floor(Math.random() * store.slots.length);
        const chosen = store.slots[idx]!;
        const fakePrize: ClubPrize | null =
          chosen.kind === 'try_again'
            ? null
            : {
                id: 'demo-prize',
                tenant_id: store.tenant.id,
                member_id: 'demo-member',
                visit_id: 'demo-visit',
                wheel_slot_id: chosen.id,
                source: 'wheel',
                label: chosen.label,
                code: 'KX-DEMO01',
                status: 'pending',
                expires_at: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
                created_at: new Date().toISOString(),
                redeemed_at: null
              };

        setPendingSpinResult({
          slot: chosen,
          prize: fakePrize,
          nextState: {
            ...state,
            available_visit_id: null,
            prizes: fakePrize ? [fakePrize, ...state.prizes] : state.prizes
          }
        });
        setWinningSlotId(chosen.id);
        return;
      }

      const res = await fetch(`/api/clube/${store.tenant.slug}/spin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visit_id: state.available_visit_id })
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Não foi possível girar a roleta.');
        setSpinning(false);
        return;
      }

      setPendingSpinResult({
        slot: data.slot,
        prize: data.prize,
        nextState: data.state
      });
      setWinningSlotId(data.slot.id);
    } catch {
      toast.error('Erro de conexão ao girar a roleta.');
      setSpinning(false);
    }
  };

  const handleSpinEnd = useCallback(() => {
    setSpinning(false);
    if (!pendingSpinResult) return;

    if (pendingSpinResult.nextState) {
      setState(pendingSpinResult.nextState);
    }
    if (pendingSpinResult.prize) {
      setHighlightedPrize(pendingSpinResult.prize);
      toast.success(`Você ganhou: ${pendingSpinResult.prize.label}!`);
    } else {
      toast.info('Não foi dessa vez! Continue acumulando seus carimbos.');
    }
    setPendingSpinResult(null);
    setWinningSlotId(null);
  }, [pendingSpinResult]);

  const handleSwitchMember = async () => {
    if (!store.demo) {
      await fetch(`/api/clube/${store.tenant.slug}/session`, {
        method: 'DELETE'
      }).catch(() => {});
    }
    setState(null);
    setHighlightedPrize(null);
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast.success('Código copiado!');
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      toast.error('Não foi possível copiar o código.');
    }
  };

  return (
    <div
      className="min-h-screen bg-[#07111F] text-white px-3.5 py-6 sm:py-8"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 0%, rgba(0, 200, 255, 0.16), transparent 48%), radial-gradient(rgba(0, 200, 255, 0.12) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 24px 24px'
      }}
    >
      <main className="mx-auto max-w-[460px] space-y-5">
        {store.demo && (
          <aside className="rounded-2xl border border-[#00C8FF]/40 bg-[#0B1F3A] px-4 py-3 text-xs text-slate-200">
            <strong className="text-[#00C8FF]">Demonstração Clube Konnexy:</strong>{' '}
            simule seu check-in e giro da roleta sem compromisso.
          </aside>
        )}

        {/* TOPO DA LOJA */}
        <header className="relative overflow-hidden rounded-3xl border border-[#00C8FF]/25 bg-[#0B1F3A]/95 p-5 text-center shadow-[0_20px_50px_-15px_rgba(0,200,255,0.22)]">
          <div className="flex items-center justify-between gap-2 mb-3">
            <Link
              href={`/r/${store.tenant.slug}?src=${accessSource}`}
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#07111F]/70 px-3 py-1 text-[11px] font-semibold text-slate-300 hover:text-white transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Cartão da Loja
            </Link>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#00C2A8]/35 bg-[#00C2A8]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#00C2A8]">
              <ShieldCheck className="h-3 w-3" />
              Clube Konnexy
            </span>
          </div>

          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-[#00C8FF]/35 bg-white/95 p-1.5 shadow-[0_12px_30px_-8px_rgba(0,200,255,0.45)]">
            {store.tenant.logo_url ? (
              <img
                src={store.tenant.logo_url}
                alt={`Logo ${store.tenant.name}`}
                className="h-full w-full rounded-xl object-contain"
              />
            ) : (
              <span className="text-xl font-black text-[#07111F]">{initials}</span>
            )}
          </div>

          <p className="mt-3 text-[11px] font-bold uppercase tracking-widest text-[#00C2A8]">
            {store.tenant.nicho}
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-white">
            {store.tenant.name}
          </h1>
          <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
            {store.settings.welcome_text}
          </p>
        </header>

        {/* PRÊMIO EM DESTAQUE (CÓDIGO GRANDE PARA MOSTRAR NO BALCÃO) */}
        {highlightedPrize && (
          <section
            aria-label="Prêmio conquistado"
            className="relative overflow-hidden rounded-3xl border-2 border-[#00C8FF] bg-gradient-to-b from-[#0D2B4E] to-[#07111F] p-5 text-center shadow-[0_0_40px_-8px_rgba(0,200,255,0.65)]"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#00C2A8] to-[#00C8FF] text-[#07111F]">
              <Gift className="h-6 w-6" />
            </div>
            <p className="mt-3 text-xs font-bold uppercase tracking-widest text-[#00C2A8]">
              {highlightedPrize.source === 'stamps'
                ? 'Cartão de Fidelidade Completo!'
                : 'Você ganhou na Roleta!'}
            </p>
            <h2 className="mt-1 text-xl font-black text-white">
              {highlightedPrize.label}
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Mostre este código no balcão para resgatar:
            </p>

            <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-[#00C8FF]/45 bg-[#07111F] px-4 py-3.5">
              <span className="font-mono text-2xl sm:text-3xl font-black tracking-[0.18em] text-[#00C8FF]">
                {highlightedPrize.code}
              </span>
              <button
                type="button"
                onClick={() => copyCode(highlightedPrize.code)}
                aria-label="Copiar código do prêmio"
                className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-200 hover:bg-white/10 transition"
              >
                {copiedCode === highlightedPrize.code ? (
                  <Check className="h-4 w-4 text-[#00C2A8]" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>

            <p className="mt-3 text-[11px] text-slate-300">
              Válido até{' '}
              <strong className="text-white">
                {formatDatePtBr(highlightedPrize.expires_at)}
              </strong>{' '}
              (7 dias)
            </p>
          </section>
        )}

        {/* ENTRADA RÁPIDA OU CARTÃO DO CLIENTE */}
        {!state ? (
          <section className="rounded-3xl border border-[#00C8FF]/25 bg-[#0B1F3A]/90 p-5 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.6)]">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#00C8FF]" />
              <h2 className="text-base font-extrabold text-white">
                Entre no Clube com seu WhatsApp
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              Sem senha. Se você já tem cadastro nesta loja, recuperamos seus carimbos na hora.
            </p>

            <form onSubmit={handleCheckin} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="club-name"
                  className="block text-xs font-bold text-slate-200 mb-1"
                >
                  Seu Nome
                </label>
                <input
                  id="club-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="Ex: Maria Oliveira"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-2xl border border-[#00C8FF]/25 bg-[#07111F] px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-[#00C8FF] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="club-whatsapp"
                  className="block text-xs font-bold text-slate-200 mb-1"
                >
                  WhatsApp (com DDD)
                </label>
                <input
                  id="club-whatsapp"
                  type="tel"
                  inputMode="numeric"
                  required
                  placeholder="(11) 99999-9999"
                  value={whatsappInput}
                  onChange={(e) => setWhatsappInput(maskWhatsappInput(e.target.value))}
                  className="w-full rounded-2xl border border-[#00C8FF]/25 bg-[#07111F] px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-[#00C8FF] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#00C2A8] to-[#00C8FF] px-5 py-3.5 text-sm font-black uppercase tracking-wider text-[#07111F] shadow-[0_10px_30px_-8px_rgba(0,200,255,0.55)] hover:brightness-110 transition disabled:opacity-60"
              >
                <UserCheck className="h-4 w-4" />
                {submitting ? 'Carimbando visita...' : 'Carimbar Visita & Liberar Roleta'}
              </button>
            </form>
          </section>
        ) : (
          <>
            {/* Barra do cliente conectado */}
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#0B1F3A]/75 px-4 py-2.5 text-xs">
              <div className="min-w-0">
                <span className="text-slate-400">Olá, </span>
                <strong className="text-white truncate">{state.member.name}</strong>
                <span className="ml-2 text-[#00C2A8] font-semibold">
                  • {state.member.total_visits} visita(s)
                </span>
              </div>
              <button
                type="button"
                onClick={handleSwitchMember}
                className="inline-flex items-center gap-1 text-slate-400 hover:text-white transition shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                Trocar
              </button>
            </div>

            <StampCardGrid
              stamps={state.member.stamps}
              stampGoal={store.settings.stamp_goal}
              stampPrize={store.settings.stamp_prize}
              cooldownRemainingSeconds={state.cooldown_remaining_seconds}
            />

            <PrizeWheel
              slots={store.slots}
              canSpin={Boolean(state.available_visit_id)}
              spinning={spinning}
              winningSlotId={winningSlotId}
              onSpin={handleSpin}
              onSpinEnd={handleSpinEnd}
            />

            {/* Lista de prêmios do cliente */}
            {state.prizes.length > 0 && (
              <section
                aria-label="Seus Prêmios"
                className="rounded-3xl border border-white/10 bg-[#0B1F3A]/85 p-5 space-y-3"
              >
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-200">
                  Seus Prêmios
                </h2>
                <div className="space-y-2.5">
                  {state.prizes.map((prize) => {
                    const isPending = prize.status === 'pending';
                    const isRedeemed = prize.status === 'redeemed';
                    return (
                      <div
                        key={prize.id}
                        className={`rounded-2xl border p-3.5 transition ${
                          isPending
                            ? 'border-[#00C8FF]/40 bg-[#07111F]/90'
                            : 'border-white/10 bg-[#07111F]/50 opacity-75'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-white">{prize.label}</p>
                            <p className="mt-0.5 font-mono text-xs font-bold text-[#00C8FF]">
                              {prize.code}
                            </p>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              isPending
                                ? 'bg-[#00C2A8]/15 text-[#00C2A8] border border-[#00C2A8]/35'
                                : isRedeemed
                                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                  : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            {isPending ? (
                              <>
                                <Clock className="h-3 w-3" /> Disponível
                              </>
                            ) : isRedeemed ? (
                              <>
                                <CheckCircle2 className="h-3 w-3" /> Resgatado
                              </>
                            ) : (
                              <>
                                <AlertCircle className="h-3 w-3" /> Expirado
                              </>
                            )}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                          <span>
                            {isPending
                              ? `Válido até ${formatDatePtBr(prize.expires_at)}`
                              : isRedeemed && prize.redeemed_at
                                ? `Entregue em ${formatDatePtBr(prize.redeemed_at)}`
                                : `Expirou em ${formatDatePtBr(prize.expires_at)}`}
                          </span>
                          {isPending && (
                            <button
                              type="button"
                              onClick={() => copyCode(prize.code)}
                              className="inline-flex items-center gap-1 font-semibold text-[#00C8FF] hover:underline"
                            >
                              <Copy className="h-3 w-3" /> Copiar código
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}

        <footer className="py-3 text-center text-[11px] text-slate-400">
          Clube Konnexy · Fidelidade & Roleta Digital
        </footer>
      </main>
    </div>
  );
}
