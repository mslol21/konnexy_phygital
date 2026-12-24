'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Gift,
  Users,
  RotateCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Search,
  Download,
  Copy,
  ExternalLink,
  Plus,
  Trash2,
  Save,
  Sparkles,
  MessageCircle,
  SlidersHorizontal,
  KeyRound,
  RefreshCw
} from 'lucide-react';
import { toast } from 'sonner';
import { buildMembersCsv, formatWhatsappDisplay } from '@/lib/clube/wheel';
import type {
  ClubDashboardDTO,
  ClubPinMode,
  ClubWheelSlot,
  WheelSlotKind
} from '@/types/clube';

interface ClubeDashboardPanelProps {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
}

type ClubeSubTab = 'premios' | 'clientes' | 'config';

function formatDateTimePtBr(iso: string | null): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ClubeDashboardPanel({
  tenantId,
  tenantSlug,
  tenantName
}: ClubeDashboardPanelProps) {
  const [subTab, setSubTab] = useState<ClubeSubTab>('premios');
  const [periodDays, setPeriodDays] = useState<number>(30);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [redeeming, setRedeeming] = useState<boolean>(false);
  const [data, setData] = useState<ClubDashboardDTO | null>(null);
  const [codeQuery, setCodeQuery] = useState<string>('');
  const [memberSearch, setMemberSearch] = useState<string>('');

  // Estados editáveis de configuração
  const [isActive, setIsActive] = useState<boolean>(false);
  const [stampGoal, setStampGoal] = useState<number>(10);
  const [stampPrize, setStampPrize] = useState<string>('');
  const [welcomeText, setWelcomeText] = useState<string>('');
  const [pinMode, setPinMode] = useState<ClubPinMode>('daily');
  const [fixedPin, setFixedPin] = useState<string>('');
  const [newPanelPassword, setNewPanelPassword] = useState<string>('');
  const [rotatingPin, setRotatingPin] = useState<boolean>(false);
  const [slots, setSlots] = useState<ClubWheelSlot[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/manage/clube/${tenantId}?days=${periodDays}`, {
        cache: 'no-store'
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Não foi possível carregar o Clube Konnexy.');
        return;
      }
      const dto = json as ClubDashboardDTO;
      setData(dto);
      setIsActive(dto.settings.is_active);
      setStampGoal(dto.settings.stamp_goal);
      setStampPrize(dto.settings.stamp_prize);
      setWelcomeText(dto.settings.welcome_text);
      setPinMode(dto.settings.pin_mode || 'daily');
      setFixedPin(dto.settings.fixed_pin || '');
      setSlots(dto.slots);
    } catch {
      toast.error('Erro de conexão ao carregar dados do Clube.');
    } finally {
      setLoading(false);
    }
  }, [tenantId, periodDays]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCopyClubLink = async () => {
    const url = `${window.location.origin}/clube/${tenantSlug}?src=nfc`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link do Clube copiado!', { description: url });
    } catch {
      toast.error('Não foi possível copiar o link.');
    }
  };

  const handleCopyPanelLink = async () => {
    const url = `${window.location.origin}/clube/${tenantSlug}/painel`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link do Painel do Clube copiado!', { description: url });
    } catch {
      toast.error('Não foi possível copiar o link.');
    }
  };

  const handleRedeemCode = async (targetCode: string) => {
    const normalized = targetCode.trim().toUpperCase();
    if (!/^KX-[A-Z0-9]{6}$/.test(normalized)) {
      toast.error('Informe um código válido no formato KX-XXXXXX.');
      return;
    }

    setRedeeming(true);
    try {
      const res = await fetch(`/api/manage/clube/${tenantId}/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: normalized })
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Não foi possível dar baixa no prêmio.');
        return;
      }
      if (json.ok) {
        toast.success(`Prêmio ${normalized} entregue com sucesso!`, {
          description: `${json.prize.label} · Cliente: ${json.prize.member_name || ''}`
        });
        setCodeQuery('');
      } else if (json.reason === 'expired') {
        toast.error(`Código ${normalized} está expirado.`);
      } else if (json.reason === 'redeemed') {
        toast.info(`Código ${normalized} já foi utilizado anteriormente.`);
      }
      await loadData();
    } catch {
      toast.error('Erro ao validar código.');
    } finally {
      setRedeeming(false);
    }
  };

  const handleExportCsv = () => {
    if (!data || data.members.length === 0) {
      toast.info('Nenhum cliente cadastrado para exportar.');
      return;
    }
    const csv = buildMembersCsv(data.members, data.settings.stamp_goal);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clube-konnexy-${tenantSlug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Lista de clientes exportada em CSV!');
  };

  const handleAddSlot = () => {
    if (slots.length >= 12) {
      toast.info('Máximo de 12 fatias na roleta.');
      return;
    }
    setSlots((prev) => [
      ...prev,
      {
        id: '',
        tenant_id: tenantId,
        sort_order: prev.length,
        label: 'Novo Prêmio',
        kind: 'gift',
        value: 0,
        weight: 10,
        is_active: true
      }
    ]);
  };

  const handleUpdateSlot = (
    idx: number,
    patch: Partial<Pick<ClubWheelSlot, 'label' | 'kind' | 'value' | 'weight' | 'is_active'>>
  ) => {
    setSlots((prev) =>
      prev.map((slot, i) => (i === idx ? { ...slot, ...patch } : slot))
    );
  };

  const handleRemoveSlot = (idx: number) => {
    if (slots.length <= 2) {
      toast.info('Mantenha pelo menos 2 opções na roleta.');
      return;
    }
    setSlots((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveConfig = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    try {
      const payload = {
        is_active: isActive,
        stamp_goal: Number(stampGoal),
        stamp_prize: stampPrize,
        welcome_text: welcomeText,
        require_whatsapp_code: false,
        pin_mode: pinMode,
        fixed_pin: pinMode === 'fixed' ? fixedPin.replace(/\D/g, '').slice(0, 4) : null,
        new_panel_password: newPanelPassword.trim(),
        slots: slots.map((s) => ({
          ...(s.id ? { id: s.id } : {}),
          label: s.label,
          kind: s.kind,
          value: Number(s.value || 0),
          weight: Number(s.weight || 0),
          is_active: s.is_active
        }))
      };
      const res = await fetch(`/api/manage/clube/${tenantId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Confira os campos antes de salvar.');
        return;
      }
      const dto = json as ClubDashboardDTO;
      setData(dto);
      setSlots(dto.slots);
      setNewPanelPassword('');
      toast.success('Configurações do Clube Konnexy salvas!');
    } catch {
      toast.error('Erro de conexão ao salvar configurações.');
    } finally {
      setSaving(false);
    }
  };

  const handleRotateDailyPin = async () => {
    setRotatingPin(true);
    try {
      const res = await fetch(`/api/manage/clube/${tenantId}/rotate-pin`, {
        method: 'POST'
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Não foi possível gerar novo código agora.');
        return;
      }
      const dto = json as ClubDashboardDTO;
      setData(dto);
      toast.success(`Novo código do caixa gerado: ${dto.cashier_pin.current_pin}`);
    } catch {
      toast.error('Erro de conexão ao trocar código.');
    } finally {
      setRotatingPin(false);
    }
  };

  const handleCopyPin = async (pin: string) => {
    try {
      await navigator.clipboard.writeText(pin);
      toast.success(`Código ${pin} copiado!`);
    } catch {
      toast.error('Não foi possível copiar o código.');
    }
  };

  if (loading && !data) {
    return (
      <div className="rounded-3xl border border-[#00C8FF]/20 bg-[#07111F] p-8 text-center text-sm text-slate-300">
        Carregando Clube Konnexy de {tenantName}...
      </div>
    );
  }

  const totalActiveWeight = slots
    .filter((s) => s.is_active)
    .reduce((acc, s) => acc + Number(s.weight || 0), 0);

  const filteredMembers = (data?.members || []).filter((m) => {
    if (!memberSearch.trim()) return true;
    const q = memberSearch.toLowerCase();
    return (
      m.name.toLowerCase().includes(q) ||
      m.whatsapp.includes(q.replace(/\D/g, ''))
    );
  });

  const pendingPrizes = (data?.prizes || []).filter((p) => p.status === 'pending');
  const historyPrizes = (data?.prizes || []).filter((p) => p.status !== 'pending');

  return (
    <div
      className="space-y-6 rounded-3xl border border-[#00C8FF]/25 bg-[#07111F] p-4 sm:p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,200,255,0.2)]"
      style={{
        backgroundImage:
          'radial-gradient(circle at 95% 0%, rgba(0, 200, 255, 0.14), transparent 45%), radial-gradient(rgba(0, 200, 255, 0.08) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 24px 24px'
      }}
    >
      {/* CABEÇALHO DO CLUBE */}
      <div className="flex flex-col gap-4 border-b border-white/10 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00C2A8]/35 bg-[#00C2A8]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#00C2A8]">
            <Sparkles className="h-3.5 w-3.5" />
            Clube Konnexy · Fidelidade & Roleta
          </span>
          <h2 className="mt-2 text-xl sm:text-2xl font-black tracking-tight text-white">
            Painel do Clube — {tenantName}
          </h2>
          <p className="text-xs text-slate-300">
            URL pública da plaquinha:{' '}
            <code className="font-mono text-[#00C8FF]">/clube/{tenantSlug}</code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-[#0B1F3A] px-3.5 py-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#00C8FF]"
            />
            <span>{isActive ? 'Clube Ativo' : 'Clube Desativado'}</span>
          </label>

          <button
            type="button"
            onClick={() => handleSaveConfig()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#00C2A8] to-[#00C8FF] px-3.5 py-2 text-xs font-black text-[#07111F] hover:brightness-110 transition"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Salvando...' : 'Salvar Status'}
          </button>

          <button
            type="button"
            onClick={handleCopyClubLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#00C8FF]/35 bg-[#0B1F3A] px-3.5 py-2 text-xs font-bold text-[#00C8FF] hover:bg-[#0F294D] transition"
          >
            <Copy className="h-3.5 w-3.5" />
            Link Cliente
          </button>

          <button
            type="button"
            onClick={handleCopyPanelLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#00C2A8]/35 bg-[#0B1F3A] px-3.5 py-2 text-xs font-bold text-[#00C2A8] hover:bg-[#0F294D] transition"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Link Painel
          </button>

          <a
            href={`/clube/${tenantSlug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0B1F3A] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0F294D] transition"
          >
            Abrir Tela Cliente
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* CÓDIGO DO BALCÃO / PIN ANTI-FRAUDE */}
      {data?.cashier_pin && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#00C8FF]/35 bg-[#0B1F3A]/95 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#00C8FF]/15 text-[#00C8FF] border border-[#00C8FF]/30">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-extrabold text-white">
                  Código do Balcão / Caixa
                </h3>
                <span className="rounded-full border border-[#00C2A8]/35 bg-[#00C2A8]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#00C2A8]">
                  {data.cashier_pin.mode === 'daily'
                    ? `Automático de Hoje (${data.cashier_pin.date_brt})`
                    : data.cashier_pin.mode === 'fixed'
                      ? 'PIN Fixo do Caixa'
                      : 'Desativado (Aberto)'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-300">
                {data.cashier_pin.mode === 'off'
                  ? 'Qualquer pessoa com o link pode carimbar a cada 12h. Recomendamos ativar o PIN do dia em Configurações.'
                  : 'Informe estes 4 dígitos apenas no balcão para o cliente carimbar e girar a roleta.'}
              </p>
            </div>
          </div>

          {data.cashier_pin.mode !== 'off' && data.cashier_pin.current_pin ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="rounded-2xl border border-[#00C8FF]/50 bg-[#07111F] px-4 py-2 font-mono text-2xl font-black tracking-[0.28em] text-[#00C8FF]">
                {data.cashier_pin.current_pin}
              </div>
              <button
                type="button"
                onClick={() => void handleCopyPin(data.cashier_pin.current_pin!)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#07111F] px-3 py-2 text-xs font-bold text-white hover:bg-white/10 transition"
              >
                <Copy className="h-3.5 w-3.5" />
                Copiar
              </button>
              {data.cashier_pin.mode === 'daily' && (
                <button
                  type="button"
                  disabled={rotatingPin}
                  onClick={() => void handleRotateDailyPin()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#00C8FF]/40 bg-[#07111F] px-3 py-2 text-xs font-bold text-[#00C8FF] hover:bg-[#0F294D] transition disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${rotatingPin ? 'animate-spin' : ''}`} />
                  Trocar Agora
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSubTab('config')}
              className="rounded-xl border border-[#00C8FF]/40 bg-[#07111F] px-3.5 py-2 text-xs font-bold text-[#00C8FF]"
            >
              Ativar PIN Anti-Fraude
            </button>
          )}
        </div>
      )}

      {/* KPIs + FILTRO DE PERÍODO */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Resumo de Desempenho
        </p>
        <div className="inline-flex rounded-xl border border-white/10 bg-[#0B1F3A] p-1 text-xs">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setPeriodDays(d)}
              className={`rounded-lg px-2.5 py-1 font-bold transition ${
                periodDays === d
                  ? 'bg-[#00C8FF] text-[#07111F]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-[#0B1F3A]/90 p-4">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Clientes Cadastrados</span>
            <Users className="h-4 w-4 text-[#00C8FF]" />
          </div>
          <p className="mt-2 text-2xl font-black text-white">
            {data?.metrics.total_members ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0B1F3A]/90 p-4">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Visitas ({periodDays}d)</span>
            <CheckCircle2 className="h-4 w-4 text-[#00C2A8]" />
          </div>
          <p className="mt-2 text-2xl font-black text-white">
            {data?.metrics.visits_period ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0B1F3A]/90 p-4">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Giros ({periodDays}d)</span>
            <RotateCw className="h-4 w-4 text-[#00C8FF]" />
          </div>
          <p className="mt-2 text-2xl font-black text-white">
            {data?.metrics.spins_period ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0B1F3A]/90 p-4">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Prêmios Pend. / Entregues</span>
            <Gift className="h-4 w-4 text-[#00C2A8]" />
          </div>
          <p className="mt-2 text-2xl font-black text-white">
            <span className="text-[#00C8FF]">{data?.metrics.prizes_pending ?? 0}</span>
            <span className="mx-1.5 text-slate-500 text-lg">/</span>
            <span className="text-emerald-400">{data?.metrics.prizes_redeemed ?? 0}</span>
          </p>
        </div>
      </div>

      {/* NAVEGAÇÃO INTERNA DO CLUBE */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[
          { id: 'premios', label: `Prêmios & Baixa (${pendingPrizes.length})`, icon: Gift },
          { id: 'clientes', label: `Clientes (${data?.members.length ?? 0})`, icon: Users },
          { id: 'config', label: 'Configurações & Roleta', icon: SlidersHorizontal }
        ].map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id as ClubeSubTab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-gradient-to-r from-[#00C2A8] to-[#00C8FF] text-[#07111F]'
                  : 'border border-white/10 bg-[#0B1F3A] text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* SUB-ABA: PRÊMIOS & BAIXA */}
      {subTab === 'premios' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#00C8FF]/30 bg-[#0B1F3A] p-4">
            <h3 className="text-sm font-extrabold text-white">
              Dar baixa por código do balcão
            </h3>
            <p className="mt-0.5 text-xs text-slate-300">
              Digite o código <code className="text-[#00C8FF]">KX-XXXXXX</code> mostrado pelo cliente para validar e marcar como entregue.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleRedeemCode(codeQuery);
              }}
              className="mt-3 flex flex-col sm:flex-row gap-2.5"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Ex: KX-A1B2C3"
                  value={codeQuery}
                  onChange={(e) => setCodeQuery(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border border-[#00C8FF]/30 bg-[#07111F] pl-10 pr-4 py-2.5 font-mono text-sm font-bold uppercase text-white placeholder-slate-500 focus:border-[#00C8FF] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={redeeming}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00C2A8] to-[#00C8FF] px-5 py-2.5 text-xs font-black uppercase text-[#07111F] hover:brightness-110 transition disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {redeeming ? 'Validando...' : 'Dar Baixa'}
              </button>
            </form>
          </div>

          {/* Pendentes */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#00C8FF]">
              Prêmios Pendentes ({pendingPrizes.length})
            </h4>
            {pendingPrizes.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/10 bg-[#0B1F3A]/50 p-5 text-center text-xs text-slate-400">
                Nenhum prêmio pendente aguardando retirada no momento.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {pendingPrizes.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#00C8FF]/30 bg-[#0B1F3A]/90 p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-black text-[#00C8FF]">
                        {p.code}
                      </p>
                      <p className="text-sm font-bold text-white truncate">{p.label}</p>
                      <p className="text-[11px] text-slate-300 truncate">
                        {p.member_name} • Expira {formatDateTimePtBr(p.expires_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={redeeming}
                      onClick={() => handleRedeemCode(p.code)}
                      className="shrink-0 rounded-xl bg-[#00C2A8] px-3 py-2 text-xs font-black text-[#07111F] hover:brightness-110 transition"
                    >
                      Dar Baixa
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Histórico */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Histórico (Entregues e Expirados)
            </h4>
            {historyPrizes.length === 0 ? (
              <p className="text-xs text-slate-500">Ainda sem histórico de prêmios finalizados.</p>
            ) : (
              <div className="space-y-2">
                {historyPrizes.slice(0, 30).map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B1F3A]/50 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-bold text-slate-300">{p.code}</span>
                      <span className="font-semibold text-white">{p.label}</span>
                      <span className="text-slate-400">· {p.member_name}</span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        p.status === 'redeemed'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {p.status === 'redeemed' ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Entregue em{' '}
                          {formatDateTimePtBr(p.redeemed_at)}
                        </>
                      ) : (
                        <>
                          <AlertCircle className="h-3 w-3" /> Expirado
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-ABA: CLIENTES */}
      {subTab === 'clientes' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar por nome ou WhatsApp..."
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#0B1F3A] pl-9 pr-3 py-2 text-xs text-white placeholder-slate-400 focus:border-[#00C8FF] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00C8FF]/40 bg-[#0B1F3A] px-4 py-2 text-xs font-bold text-[#00C8FF] hover:bg-[#0F294D] transition"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
          </div>

          {filteredMembers.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 bg-[#0B1F3A]/50 p-6 text-center text-xs text-slate-400">
              Nenhum cliente encontrado.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0B1F3A]/70">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Cliente</th>
                    <th className="px-4 py-3">WhatsApp</th>
                    <th className="px-4 py-3">Carimbos</th>
                    <th className="px-4 py-3">Visitas</th>
                    <th className="px-4 py-3">Última Visita</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredMembers.map((m) => (
                    <tr key={m.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-3 font-bold text-white">{m.name}</td>
                      <td className="px-4 py-3">
                        <a
                          href={`https://wa.me/${m.whatsapp}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold text-[#00C2A8] hover:underline"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          {formatWhatsappDisplay(m.whatsapp)}
                        </a>
                      </td>
                      <td className="px-4 py-3 font-bold text-[#00C8FF]">
                        {m.stamps} / {data?.settings.stamp_goal ?? 10}
                      </td>
                      <td className="px-4 py-3 text-slate-200">{m.total_visits}</td>
                      <td className="px-4 py-3 text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDateTimePtBr(m.last_visit_at)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-ABA: CONFIGURAÇÕES & ROLETA */}
      {subTab === 'config' && (
        <form onSubmit={handleSaveConfig} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 rounded-2xl border border-white/10 bg-[#0B1F3A]/80 p-4">
            <div>
              <label className="block text-xs font-bold text-slate-200 mb-1">
                Meta de Carimbos (2 a 30)
              </label>
              <input
                type="number"
                min={2}
                max={30}
                value={stampGoal}
                onChange={(e) => setStampGoal(Number(e.target.value))}
                className="w-full rounded-xl border border-white/15 bg-[#07111F] px-3.5 py-2.5 text-sm font-bold text-white focus:border-[#00C8FF] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-200 mb-1">
                Prêmio ao Completar o Cartão
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={140}
                value={stampPrize}
                onChange={(e) => setStampPrize(e.target.value)}
                placeholder="Ex: 1 Limpeza de Pele Grátis"
                className="w-full rounded-xl border border-white/15 bg-[#07111F] px-3.5 py-2.5 text-sm text-white focus:border-[#00C8FF] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-200 mb-1">
                Mensagem de Boas-Vindas na Plaquinha
              </label>
              <input
                type="text"
                maxLength={240}
                value={welcomeText}
                onChange={(e) => setWelcomeText(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#07111F] px-3.5 py-2.5 text-sm text-white focus:border-[#00C8FF] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-200 mb-1">
                Validação no Balcão (Anti-Fraude)
              </label>
              <select
                value={pinMode}
                onChange={(e) => setPinMode(e.target.value as ClubPinMode)}
                className="w-full rounded-xl border border-white/15 bg-[#07111F] px-3.5 py-2.5 text-sm font-bold text-white focus:border-[#00C8FF] focus:outline-none"
              >
                <option value="daily">PIN Automático do Dia (muda à 00h)</option>
                <option value="fixed">PIN Fixo do Caixa (4 dígitos)</option>
                <option value="off">Sem PIN (aberto pelo link a cada 12h)</option>
              </select>
            </div>

            {pinMode === 'fixed' && (
              <div>
                <label className="block text-xs font-bold text-slate-200 mb-1">
                  Definir PIN Fixo (4 dígitos)
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={fixedPin}
                  onChange={(e) =>
                    setFixedPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder="Ex: 4821"
                  className="w-full rounded-xl border border-[#00C8FF]/40 bg-[#07111F] px-3.5 py-2.5 font-mono text-sm font-black tracking-[0.25em] text-[#00C8FF] focus:border-[#00C8FF] focus:outline-none"
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-200 mb-1">
                Senha do Painel Isolado (`/clube/{tenantSlug}/painel`){' '}
                <span className="ml-1 text-[11px] font-semibold text-[#00C2A8]">
                  {data?.has_panel_password ? '· Configurada' : '· Ainda não definida'}
                </span>
              </label>
              <input
                type="password"
                minLength={6}
                maxLength={100}
                value={newPanelPassword}
                onChange={(e) => setNewPanelPassword(e.target.value)}
                placeholder={
                  data?.has_panel_password
                    ? 'Deixe em branco para manter a senha atual (mín. 6 caracteres para alterar)'
                    : 'Defina uma senha de acesso (mínimo 6 caracteres)'
                }
                className="w-full rounded-xl border border-white/15 bg-[#07111F] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#00C8FF] focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0B1F3A]/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  Fatias da Roleta de Prêmios
                </h3>
                <p className="text-xs text-slate-400">
                  O sorteio acontece no servidor respeitando os pesos abaixo.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddSlot}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#00C8FF]/40 bg-[#07111F] px-3 py-1.5 text-xs font-bold text-[#00C8FF] hover:bg-[#0F294D] transition"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar Fatia
              </button>
            </div>

            <div className="space-y-2.5">
              {slots.map((slot, idx) => {
                const chancePct =
                  slot.is_active && totalActiveWeight > 0
                    ? Math.round((Number(slot.weight || 0) / totalActiveWeight) * 1000) / 10
                    : 0;

                return (
                  <div
                    key={slot.id || `new-${idx}`}
                    className="grid gap-2.5 rounded-2xl border border-white/10 bg-[#07111F]/90 p-3 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="sm:col-span-4">
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                        Texto na Roleta
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={slot.label}
                        onChange={(e) => handleUpdateSlot(idx, { label: e.target.value })}
                        className="w-full rounded-xl border border-white/15 bg-[#0B1F3A] px-3 py-2 text-xs font-bold text-white"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                        Tipo
                      </label>
                      <select
                        value={slot.kind}
                        onChange={(e) =>
                          handleUpdateSlot(idx, { kind: e.target.value as WheelSlotKind })
                        }
                        className="w-full rounded-xl border border-white/15 bg-[#0B1F3A] px-2.5 py-2 text-xs text-white"
                      >
                        <option value="discount_percent">Desconto (%)</option>
                        <option value="gift">Brinde</option>
                        <option value="try_again">Tente de novo</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                        Valor {slot.kind === 'discount_percent' ? '(%)' : ''}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        disabled={slot.kind !== 'discount_percent'}
                        value={slot.value}
                        onChange={(e) =>
                          handleUpdateSlot(idx, { value: Number(e.target.value) })
                        }
                        className="w-full rounded-xl border border-white/15 bg-[#0B1F3A] px-2.5 py-2 text-xs text-white disabled:opacity-40"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                        Peso ({chancePct}%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        value={slot.weight}
                        onChange={(e) =>
                          handleUpdateSlot(idx, { weight: Number(e.target.value) })
                        }
                        className="w-full rounded-xl border border-white/15 bg-[#0B1F3A] px-2.5 py-2 text-xs font-bold text-[#00C8FF]"
                      />
                    </div>

                    <div className="sm:col-span-1 flex items-center justify-between sm:justify-end gap-2 pt-3 sm:pt-4">
                      <input
                        type="checkbox"
                        aria-label={`Ativar fatia ${slot.label}`}
                        checked={slot.is_active}
                        onChange={(e) =>
                          handleUpdateSlot(idx, { is_active: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#00C2A8]"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(idx)}
                        aria-label={`Remover fatia ${slot.label}`}
                        className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15 transition"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#00C2A8] to-[#00C8FF] px-6 py-3 text-xs font-black uppercase tracking-wider text-[#07111F] shadow-lg hover:brightness-110 transition disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Salvando Alterações...' : 'Salvar Configurações do Clube'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
