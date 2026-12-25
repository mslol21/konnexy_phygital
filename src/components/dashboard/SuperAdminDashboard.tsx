'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import dynamic from 'next/dynamic';

const PhygitalExporter = dynamic(
  () => import('@/components/dashboard/PhygitalExporter').then((mod) => mod.PhygitalExporter),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900 p-6 text-sm text-zinc-500 dark:text-zinc-400">
        Carregando estúdio de QR Code e NFC…
      </div>
    )
  }
);
import { PLAN_LIMITS, formatCurrencyBRL } from '@/lib/auth/rbac';
import { saveTenant, createTenant, type TenantFullRecord, type TenantMap } from '@/lib/managed-client';
import {
  ShieldCheck,
  Store,
  Plus,
  Search,
  DollarSign,
  Activity,
  Ban,
  QrCode,
  X,
  ArrowUpRight,
  Settings2,
  Gift,
  Copy,
  KeyRound,
  Sparkles
} from 'lucide-react';
import { GoogleBusinessFinder } from '@/components/dashboard/GoogleBusinessFinder';
import { INVITE_THEMES } from '@/lib/convites/themes';
import type { Tenant, TenantStatus, PlanTier } from '@/types/phygital';
import type { ClubAdminSummaryDTO } from '@/types/clube';
import type { SuperAdminInviteOverviewDTO } from '@/types/convites';

const STATUS_BADGES: Record<
  TenantStatus,
  { label: string; classes: string; dot: string }
> = {
  active: {
    label: 'Ativo',
    classes: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    dot: 'bg-emerald-400'
  },
  trial: {
    label: 'Em teste',
    classes: 'bg-sky-500/10 text-sky-400 border-sky-500/25',
    dot: 'bg-sky-400'
  },
  suspended: {
    label: 'Suspenso',
    classes: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
    dot: 'bg-rose-500'
  },
  canceled: {
    label: 'Cancelado',
    classes: 'bg-zinc-500/10 text-zinc-400 border-zinc-700',
    dot: 'bg-zinc-500'
  }
};

export default function SuperAdminDashboard({ initialRecords }: { initialRecords: TenantMap }) {
  const [tenantsMap, setTenantsMap] = useState<Record<string, TenantFullRecord>>(
    initialRecords
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | TenantStatus>('all');
  const [selectedTenantForStudio, setSelectedTenantForStudio] = useState<Tenant | null>(null);
  const [isProvisionModalOpen, setIsProvisionModalOpen] = useState(false);
  const [clubMap, setClubMap] = useState<Record<string, ClubAdminSummaryDTO>>({});
  const [inviteMap, setInviteMap] = useState<Record<string, SuperAdminInviteOverviewDTO>>({});
  const [clubPasswordModalTenant, setClubPasswordModalTenant] = useState<Tenant | null>(null);
  const [clubPanelPasswordInput, setClubPanelPasswordInput] = useState('');
  const [savedClubPanelPassword, setSavedClubPanelPassword] = useState<string | null>(null);
  const [savingClubPassword, setSavingClubPassword] = useState(false);

  const [newTenantForm, setNewTenantForm] = useState({
    name: '',
    slug: '',
    nicho: 'Restaurante & Gastronomia',
    bio: '',
    owner_email: '',
    whatsapp_feedback: '',
    google_place_id: '',
    primary_color: '#6366F1',
    background_theme: 'dark' as const,
    plan_tier: 'pro' as PlanTier
  });

  // Abre o modal de novo comércio automaticamente quando acionado pelo atalho mobile (?new=1)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') {
      setIsProvisionModalOpen(true);
    }
  }, []);

  const refreshClubOverview = () => {
    fetch('/api/manage/clube/admin', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { stores?: ClubAdminSummaryDTO[] } | null) => {
        if (!json?.stores) return;
        setClubMap(Object.fromEntries(json.stores.map((s) => [s.tenant_id, s])));
      })
      .catch(() => {});

    fetch('/api/manage/convites/admin', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { stores?: SuperAdminInviteOverviewDTO[] } | null) => {
        if (!json?.stores) return;
        setInviteMap(Object.fromEntries(json.stores.map((s) => [s.tenant_id, s])));
      })
      .catch(() => {});
  };

  const handleToggleInvite = async (tenantId: string, nextEnabled: boolean) => {
    try {
      const res = await fetch('/api/manage/convites/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenant_id: tenantId, module_enabled: nextEnabled })
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Erro ao alterar módulo Convites.');
        return;
      }
      if (json.stores) {
        setInviteMap(
          Object.fromEntries(
            (json.stores as SuperAdminInviteOverviewDTO[]).map((s) => [s.tenant_id, s])
          )
        );
      }
      toast.success(
        nextEnabled ? 'Módulo Convites ativado na loja.' : 'Módulo Convites desativado.'
      );
    } catch {
      toast.error('Erro de conexão ao atualizar módulo Convites.');
    }
  };

  useEffect(() => {
    refreshClubOverview();
  }, []);

  const handleToggleClub = async (tenantId: string, nextActive: boolean) => {
    try {
      const res = await fetch('/api/manage/clube/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenant_id: tenantId, is_active: nextActive })
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Erro ao alterar Clube Konnexy.');
        return;
      }
      if (json.stores) {
        setClubMap(
          Object.fromEntries(
            (json.stores as ClubAdminSummaryDTO[]).map((s) => [s.tenant_id, s])
          )
        );
      }
      toast.success(nextActive ? 'Clube Konnexy ativado na loja.' : 'Clube Konnexy desativado.');
    } catch {
      toast.error('Erro de conexão ao atualizar Clube Konnexy.');
    }
  };

  const copyClubLink = async (slug: string) => {
    try {
      const url = `${window.location.origin}/clube/${slug}?src=nfc`;
      await navigator.clipboard.writeText(url);
      toast.success('Link do Clube copiado!', { description: url });
    } catch {
      toast.error('Não foi possível copiar o link do Clube.');
    }
  };

  const openClubPasswordModal = (t: Tenant) => {
    setClubPasswordModalTenant(t);
    setClubPanelPasswordInput('');
    setSavedClubPanelPassword(null);
  };

  const generateRandomClubPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    let suffix = '';
    for (let i = 0; i < 6; i += 1) {
      suffix += chars[bytes[i]! % chars.length];
    }
    setClubPanelPasswordInput(`Knx-${suffix}`);
    setSavedClubPanelPassword(null);
  };

  const handleSaveClubPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clubPasswordModalTenant || savingClubPassword) return;
    if (clubPanelPasswordInput.trim().length < 6) {
      toast.error('A senha deve ter no mínimo 6 caracteres.');
      return;
    }
    setSavingClubPassword(true);
    try {
      const res = await fetch('/api/manage/clube/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenant_id: clubPasswordModalTenant.id,
          password: clubPanelPasswordInput.trim(),
          activate_club: true
        })
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Não foi possível salvar a senha.');
        return;
      }
      if (json.stores) {
        setClubMap(
          Object.fromEntries(
            (json.stores as ClubAdminSummaryDTO[]).map((s) => [s.tenant_id, s])
          )
        );
      }
      setSavedClubPanelPassword(clubPanelPasswordInput.trim());
      toast.success('Senha do Painel do Clube salva e Clube ativado!');
    } catch {
      toast.error('Erro de conexão ao salvar senha.');
    } finally {
      setSavingClubPassword(false);
    }
  };

  const copyClubAccessMessage = async () => {
    if (!clubPasswordModalTenant || !savedClubPanelPassword) return;
    const base = window.location.origin;
    const text = [
      `Acesso ao Painel do Clube Konnexy — ${clubPasswordModalTenant.name}`,
      `Painel (Lojista/Caixa): ${base}/clube/${clubPasswordModalTenant.slug}/painel`,
      `Senha: ${savedClubPanelPassword}`,
      `Link da Plaquinha (Clientes): ${base}/clube/${clubPasswordModalTenant.slug}`
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Dados de acesso copiados para enviar ao cliente!');
    } catch {
      toast.error('Não foi possível copiar os dados.');
    }
  };

  const tenants = Object.values(tenantsMap).map((r) => r.tenant);

  const persist = async (record: TenantFullRecord) => {
    setSaving(true);
    try {
      setTenantsMap(await saveTenant(record));
      refreshClubOverview();
      toast.success('Alteração salva.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = (slug: string, status: TenantStatus) => {
    const record = tenantsMap[slug];
    if (!record) return;
    void persist({ ...record, tenant: { ...record.tenant, status } });
  };

  const handlePlanChange = (slug: string, plan: PlanTier) => {
    const record = tenantsMap[slug];
    if (!record) return;
    void persist({ ...record, tenant: { ...record.tenant, plan_tier: plan } });
  };

  const copyPublicLink = async (id: string) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/t/${id}`);
      toast.success('Link da página copiado.');
    } catch {
      toast.error('Não foi possível copiar. Abra a página e copie o endereço.');
    }
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const slug =
        newTenantForm.slug.trim() ||
        newTenantForm.name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
      const { records, id, accountCreated } = await createTenant({ ...newTenantForm, slug });
      setTenantsMap(records);
      refreshClubOverview();
      setIsProvisionModalOpen(false);
      setSelectedTenantForStudio(
        Object.values(records).find((r) => r.tenant.id === id)?.tenant || null
      );
      if (accountCreated) {
        toast.success('Comércio e conta cadastrados.', { description: 'O lojista deve solicitar o primeiro acesso em “Esqueceu a senha?” usando o e-mail cadastrado.', duration: 12000 });
      } else {
        toast.success('Estabelecimento cadastrado no banco.');
      }
      setNewTenantForm({
        name: '',
        slug: '',
        nicho: 'Comércio Local',
        bio: '',
        owner_email: '',
        whatsapp_feedback: '',
        google_place_id: '',
        primary_color: '#6366F1',
        background_theme: 'dark' as const,
        plan_tier: 'starter'
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível cadastrar.');
    } finally {
      setSaving(false);
    }
  };

  const activeTenants = tenants.filter((t) => t.status === 'active' || t.status === 'trial');
  const suspendedTenants = tenants.filter((t) => t.status === 'suspended');
  const totalMrrCents = tenants
    .filter((t) => t.status === 'active')
    .reduce((acc, t) => acc + (t.mrr_cents || 0), 0);
  const totalTapsNetwork = tenants.reduce((acc, t) => acc + (t.taps_30d || 0), 0);

  const filteredTenants = tenants.filter((t) => {
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.slug.toLowerCase().includes(q) ||
      t.nicho.toLowerCase().includes(q) ||
      (t.owner_email || '').toLowerCase().includes(q) ||
      (t.whatsapp_feedback || '').includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <fieldset disabled={saving} className="min-w-0 min-h-screen bg-zinc-950 text-zinc-100 p-3 sm:p-6 lg:p-8 pb-28 md:pb-12">
      <div className="mx-auto max-w-7xl space-y-6 sm:space-y-8">
        {/* TOPBAR DO SUPER ADMIN */}
        <header className="flex flex-col justify-between gap-4 border-b border-zinc-800/80 pb-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5 sm:gap-4">
            <img
              src="/logos/konnexy-logo.svg"
              alt="Konnexy Tag"
              className="h-11 w-11 sm:h-12 sm:w-12 rounded-2xl shadow-lg"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider text-amber-400">
                  <ShieldCheck className="h-3 w-3" /> Administrador Master
                </span>
                <span className="text-xs text-zinc-500 font-mono">
                  Controle Mobile & Desktop
                </span>
              </div>
              <h1 className="mt-1 text-xl sm:text-3xl font-extrabold tracking-tight text-white">
                Konnexy HQ • Gestão de Comércios
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/dashboard"
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 transition"
            >
              <Store className="h-4 w-4 text-indigo-400" />
              Editor de Lojas
            </Link>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => setIsProvisionModalOpen(true)}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs sm:text-sm font-bold text-zinc-950 shadow-lg shadow-amber-500/20 hover:bg-amber-400 transition"
            >
              <Plus className="h-4 w-4" />
              Novo Comércio
            </motion.button>
          </div>
        </header>

        {/* 1. KPIS FINANCEIROS & OPERACIONAIS (2x2 COMPACTO NO CELULAR, 4 COLUNAS NO DESKTOP) */}
        <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <div className="rounded-3xl border border-zinc-800/90 bg-zinc-900/70 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] sm:text-xs font-semibold text-zinc-400">
                Mensalidades (MRR)
              </span>
              <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                <DollarSign className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2.5 text-xl sm:text-3xl font-extrabold tracking-tight text-white">
              {formatCurrencyBRL(totalMrrCents)}
            </p>
            <p className="mt-1 text-[11px] text-emerald-400 font-medium truncate">
              ARR: {formatCurrencyBRL(totalMrrCents * 12)}/ano
            </p>
          </div>

          <div className="rounded-3xl border border-zinc-800/90 bg-zinc-900/70 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] sm:text-xs font-semibold text-zinc-400">
                Ativos & Trial
              </span>
              <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400">
                <Store className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2.5 text-xl sm:text-3xl font-extrabold tracking-tight text-white">
              {activeTenants.length}{' '}
              <span className="text-xs sm:text-sm font-normal text-zinc-500">
                / {tenants.length}
              </span>
            </p>
            <p className="mt-1 text-[11px] text-zinc-400 truncate">
              Placas NFC/QR ativas
            </p>
          </div>

          <div className="rounded-3xl border border-zinc-800/90 bg-zinc-900/70 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] sm:text-xs font-semibold text-zinc-400">
                Suspensas
              </span>
              <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-rose-500/10 text-rose-400">
                <Ban className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2.5 text-xl sm:text-3xl font-extrabold tracking-tight text-rose-400">
              {suspendedTenants.length}
            </p>
            <p className="mt-1 text-[11px] text-zinc-400 truncate">
              Kill-Switch ativo
            </p>
          </div>

          <div className="rounded-3xl border border-zinc-800/90 bg-zinc-900/70 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] sm:text-xs font-semibold text-zinc-400">
                Tráfego (30d)
              </span>
              <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
                <Activity className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2.5 text-xl sm:text-3xl font-extrabold tracking-tight text-white">
              {totalTapsNetwork.toLocaleString('pt-BR')}
            </p>
            <p className="mt-1 text-[11px] text-amber-400 font-medium truncate">
              Leituras NFC + QR
            </p>
          </div>
        </section>

        {/* 2. CONTROLE MULTI-TENANT (CARDS MOBILE + TABELA DESKTOP) */}
        <section className="rounded-3xl border border-zinc-800/90 bg-zinc-900/80 p-4 sm:p-6 shadow-xl">
          <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 pb-5 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
                Base de Comércios Cadastrados (Multi-Tenant Control)
              </h2>
              <p className="text-xs text-zinc-400">
                Toque em <strong className="text-indigo-400">Gerenciar Perfil</strong> para editar módulos, cardápio, Pix, Wi-Fi e logo pelo celular ou computador.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Buscar comércio, slug ou e-mail..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {(['all', 'active', 'trial', 'suspended'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    statusFilter === st
                      ? 'bg-white text-zinc-950'
                      : 'border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                  }`}
                >
                  {st === 'all'
                    ? 'Todos'
                    : st === 'active'
                    ? 'Ativos'
                    : st === 'trial'
                    ? 'Trial'
                    : 'Suspensos'}
                </button>
              ))}
            </div>
          </div>

          {filteredTenants.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/60 p-8 text-center">
              <Store className="mx-auto h-10 w-10 text-amber-400/80" />
              <h3 className="mt-3 text-sm font-bold text-white">
                Nenhum estabelecimento encontrado nesta visualização
              </h3>
              <p className="mt-1 text-xs text-zinc-400 max-w-md mx-auto">
                Cadastre um novo comércio agora mesmo para gerar sua página inteligente, QR Code 300 DPI e link NFC.
              </p>
              <button
                type="button"
                onClick={() => setIsProvisionModalOpen(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-zinc-950 shadow-lg hover:bg-amber-400 transition"
              >
                <Plus className="h-4 w-4" />
                Cadastrar Primeiro Comércio Agora
              </button>
            </div>
          ) : (
            <>
              {/* VISÃO MOBILE EM CARDS DE CONTROLE RÁPIDO (md:hidden) */}
              <div className="mt-4 space-y-3 md:hidden">
                {filteredTenants.map((t) => {
                  const st = t.status || 'active';
                  const plan = t.plan_tier || 'pro';
                  const statusMeta = STATUS_BADGES[st];
                  const planMeta = PLAN_LIMITS[plan];

                  return (
                    <div
                      key={t.id}
                      className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4 space-y-3.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 font-bold text-white overflow-hidden shadow-md"
                            style={{ backgroundColor: t.primary_color }}
                          >
                            {t.logo_url ? (
                              <img
                                src={t.logo_url}
                                alt={t.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span>{t.name.slice(0, 2).toUpperCase()}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-bold text-sm text-white truncate">
                              {t.name}
                            </h3>
                            <p className="text-[11px] font-mono text-amber-400 truncate">
                              /r/{t.slug}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${statusMeta.classes}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
                          {statusMeta.label}
                        </span>
                      </div>

                      {/* Seletores Rápidos de Status e Plano no Celular */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-mono uppercase text-zinc-500 mb-1">
                            Status da Placa
                          </label>
                          <select
                            aria-label={`Alterar status de ${t.name}`}
                            value={st}
                            onChange={(e) =>
                              handleStatusChange(t.slug, e.target.value as TenantStatus)
                            }
                            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-zinc-200 focus:border-amber-500 focus:outline-none"
                          >
                            <option value="active">Ativar</option>
                            <option value="trial">Trial</option>
                            <option value="suspended">Suspender</option>
                            <option value="canceled">Cancelar</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-mono uppercase text-zinc-500 mb-1">
                            Plano Contratado
                          </label>
                          <select
                            aria-label={`Alterar plano de ${t.name}`}
                            value={plan}
                            onChange={(e) =>
                              handlePlanChange(t.slug, e.target.value as PlanTier)
                            }
                            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs font-bold text-amber-400 focus:border-amber-500 focus:outline-none"
                          >
                            <option value="starter">Konnexy Tag (R$ 99,90 único • Sem Mensalidade)</option>
                            <option value="pro">Clube Konnexy (R$ 149,90 + R$ 29,90/mês)</option>
                            <option value="enterprise">Combo Tag + Clube (R$ 199,90 + R$ 29,90/mês · 1º mês grátis)</option>
                          </select>
                        </div>
                      </div>

                      {/* Resumo Financeiro & Tráfego */}
                      <div className="flex items-center justify-between rounded-xl bg-zinc-900/70 px-3 py-2 text-xs">
                        <div>
                          <span className="text-zinc-400">MRR: </span>
                          <strong className="text-white">
                            {formatCurrencyBRL(t.mrr_cents ?? planMeta.monthlyPriceCents)}
                          </strong>
                          <span className="ml-1.5 text-[10px] text-emerald-400">
                            · Ativ. {formatCurrencyBRL(planMeta.upfrontPriceCents)}
                            {planMeta.firstMonthFree ? ' · 1º mês grátis' : ''}
                          </span>
                        </div>
                        <div className="text-amber-400 font-semibold">
                          {t.taps_30d || 0} toques • ★ {t.google_clicks_30d ?? 0}
                        </div>
                      </div>

                      {/* Clube Konnexy (Resumo & Controle Rápido) */}
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#00C8FF]/25 bg-[#07111F] px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <span className="inline-flex items-center gap-1 font-bold text-[#00C8FF]">
                            <Gift className="h-3.5 w-3.5" /> Clube Konnexy
                          </span>
                          <p className="text-[11px] text-slate-300 truncate">
                            {clubMap[t.id]?.total_members ?? 0} clientes · {clubMap[t.id]?.total_visits ?? 0} visitas · {clubMap[t.id]?.prizes_pending ?? 0} pend.
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleToggleClub(t.id, !(clubMap[t.id]?.is_active))}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                              clubMap[t.id]?.is_active
                                ? 'bg-[#00C2A8] text-[#07111F]'
                                : 'border border-white/15 bg-[#0B1F3A] text-slate-300'
                            }`}
                          >
                            {clubMap[t.id]?.is_active ? 'Ativo' : 'Ativar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openClubPasswordModal(t)}
                            className="rounded-lg border border-[#00C8FF]/35 bg-[#0B1F3A] px-2 py-1 text-[11px] font-bold text-[#00C8FF]"
                          >
                            {clubMap[t.id]?.has_panel_password ? 'Senha ✓' : 'Senha'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void copyClubLink(t.slug)}
                            aria-label={`Copiar link do Clube de ${t.name}`}
                            className="rounded-lg border border-white/15 bg-[#0B1F3A] p-1.5 text-[#00C8FF]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Convites Konnexy (Liga/Desliga rápido) */}
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                            <Sparkles className="h-3.5 w-3.5" /> Convites Konnexy
                          </span>
                          <p className="text-[11px] text-zinc-400 truncate">
                            {inviteMap[t.id]?.module_enabled
                              ? `${INVITE_THEMES[inviteMap[t.id]!.theme].label} · ${inviteMap[t.id]!.is_published ? 'Publicado' : 'Pausado'}`
                              : 'Desligado'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleInvite(t.id, !(inviteMap[t.id]?.module_enabled))
                          }
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            inviteMap[t.id]?.module_enabled
                              ? 'bg-amber-500 text-zinc-950'
                              : 'border border-zinc-700 bg-zinc-900 text-zinc-300'
                          }`}
                        >
                          {inviteMap[t.id]?.module_enabled ? 'Ativo' : 'Ativar'}
                        </button>
                      </div>

                      {/* Botões de Ação Mobile */}
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <Link
                          href={`/dashboard?tenant=${t.slug}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-2.5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-500 transition"
                        >
                          <Settings2 className="h-3.5 w-3.5" />
                          Editar
                        </Link>

                        <button
                          type="button"
                          onClick={() => setSelectedTenantForStudio(t)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800/90 px-2.5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-700 transition"
                        >
                          <QrCode className="h-3.5 w-3.5 text-amber-400" />
                          Placa QR
                        </button>

                        <a
                          href={`/t/${t.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2.5 text-xs font-semibold text-zinc-300 hover:text-white transition"
                        >
                          Abrir
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      </div>
                      <button type="button" onClick={() => void copyPublicLink(t.id)} className="w-full rounded-xl border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800">Copiar link da página</button>
                    </div>
                  );
                })}
              </div>

              {/* VISÃO DESKTOP EM TABELA COMPLETA (hidden md:block) */}
              <div className="mt-5 hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-800/80 text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                      <th className="pb-3 pl-2">Estabelecimento / Slug</th>
                      <th className="pb-3">Status da Placa</th>
                      <th className="pb-3">Plano & Limites</th>
                      <th className="pb-3">Mensalidade (MRR)</th>
                      <th className="pb-3">Tráfego 30d</th>
                      <th className="pb-3">Clube Konnexy</th>
                      <th className="pb-3">Convites</th>
                      <th className="pb-3 text-right pr-2">Ações Super Admin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 text-xs">
                    {filteredTenants.map((t) => {
                      const st = t.status || 'active';
                      const plan = t.plan_tier || 'pro';
                      const statusMeta = STATUS_BADGES[st];
                      const planMeta = PLAN_LIMITS[plan];

                      return (
                        <tr key={t.id} className="group hover:bg-zinc-950/50 transition">
                          <td className="py-4 pl-2 pr-4">
                            <div className="flex items-center gap-3">
                              <div
                                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 font-bold text-white overflow-hidden shadow-md"
                                style={{ backgroundColor: t.primary_color }}
                              >
                                {t.logo_url ? (
                                  <img
                                    src={t.logo_url}
                                    alt={t.name}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <span>{t.name.slice(0, 2).toUpperCase()}</span>
                                )}
                              </div>
                              <div>
                                <div className="font-bold text-white flex items-center gap-1.5">
                                  {t.name}
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                                  <code className="font-mono text-amber-400/90">/r/{t.slug}</code>
                                  <span>•</span>
                                  <span>{t.nicho}</span>
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Seletor Direto de Status */}
                          <td className="py-4 pr-4">
                            <div className="inline-flex items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusMeta.classes}`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
                                {statusMeta.label}
                              </span>
                              <select
                                aria-label={`Alterar status de ${t.name}`}
                                value={st}
                                onChange={(e) =>
                                  handleStatusChange(t.slug, e.target.value as TenantStatus)
                                }
                                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] font-semibold text-zinc-300 focus:border-amber-500 focus:outline-none"
                              >
                                <option value="active">Ativar</option>
                                <option value="trial">Trial</option>
                                <option value="suspended">Suspender (Bloquear)</option>
                                <option value="canceled">Cancelar</option>
                              </select>
                            </div>
                          </td>

                          {/* Seletor Direto de Plano */}
                          <td className="py-4 pr-4">
                            <select
                              aria-label={`Alterar plano de ${t.name}`}
                              value={plan}
                              onChange={(e) =>
                                handlePlanChange(t.slug, e.target.value as PlanTier)
                              }
                              className={`rounded-xl border px-3 py-1.5 text-xs font-bold focus:outline-none bg-zinc-950 ${planMeta.badgeColor}`}
                            >
                              <option value="starter">Konnexy Tag (R$ 99,90 único • Sem Mensalidade)</option>
                              <option value="pro">Clube Konnexy (R$ 149,90 + R$ 29,90/mês)</option>
                              <option value="enterprise">Combo Tag + Clube (R$ 199,90 + R$ 29,90/mês · 1º mês grátis)</option>
                            </select>
                          </td>

                          {/* MRR */}
                          <td className="py-4 pr-4">
                            <div className="font-bold text-white">
                              {formatCurrencyBRL(t.mrr_cents ?? planMeta.monthlyPriceCents)}
                              <span className="text-[10px] font-normal text-zinc-500">/mês</span>
                            </div>
                            <div className="text-[11px] text-zinc-400">
                              Ativ. {formatCurrencyBRL(planMeta.upfrontPriceCents)}
                              {planMeta.firstMonthFree ? (
                                <span className="ml-1 text-emerald-400 font-semibold">• 1º mês grátis</span>
                              ) : null}
                            </div>
                            <div className="text-[10px] text-zinc-500">
                              Venc: {t.next_billing_date || 'não informado'}
                            </div>
                          </td>

                          {/* Telemetria */}
                          <td className="py-4 pr-4">
                            <div className="font-semibold text-zinc-200">
                              {t.taps_30d || 0} toques
                            </div>
                            <div className="text-[11px] text-amber-400">
                              ★ {t.google_clicks_30d ?? 0} cliques para o Google
                            </div>
                          </td>

                          {/* Clube Konnexy */}
                          <td className="py-4 pr-4">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleToggleClub(t.id, !(clubMap[t.id]?.is_active))}
                                className={`rounded-lg px-2 py-0.5 text-[11px] font-bold transition ${
                                  clubMap[t.id]?.is_active
                                    ? 'bg-[#00C2A8]/20 text-[#00C2A8] border border-[#00C2A8]/40'
                                    : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                                }`}
                              >
                                {clubMap[t.id]?.is_active ? 'Clube Ativo' : 'Ativar Clube'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openClubPasswordModal(t)}
                                title="Definir senha do painel /clube/[slug]/painel"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#00C8FF]/35 bg-[#0B1F3A] px-2 py-0.5 text-[11px] font-bold text-[#00C8FF] hover:bg-[#0F294D]"
                              >
                                <KeyRound className="h-3 w-3" />
                                {clubMap[t.id]?.has_panel_password ? 'Senha ✓' : 'Senha'}
                              </button>
                              <button
                                type="button"
                                onClick={() => void copyClubLink(t.slug)}
                                title="Copiar link /clube/[slug]"
                                className="rounded-lg border border-zinc-800 bg-zinc-950 p-1 text-[#00C8FF] hover:border-[#00C8FF]/40"
                              >
                                <Copy className="h-3 w-3" />
                              </button>
                            </div>
                            <div className="mt-1 text-[11px] text-zinc-400">
                              {clubMap[t.id]?.total_members ?? 0} cli · {clubMap[t.id]?.total_visits ?? 0} vis · {clubMap[t.id]?.prizes_pending ?? 0} pend.
                            </div>
                          </td>

                          {/* Convites Konnexy */}
                          <td className="py-4 pr-4">
                            <button
                              type="button"
                              onClick={() =>
                                void handleToggleInvite(t.id, !(inviteMap[t.id]?.module_enabled))
                              }
                              className={`rounded-lg px-2 py-0.5 text-[11px] font-bold transition ${
                                inviteMap[t.id]?.module_enabled
                                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                                  : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                              }`}
                            >
                              {inviteMap[t.id]?.module_enabled ? 'Convites Ativo' : 'Ativar Convites'}
                            </button>
                            <div className="mt-1 text-[11px] text-zinc-400">
                              {inviteMap[t.id]?.module_enabled
                                ? `${INVITE_THEMES[inviteMap[t.id]!.theme].label} (${inviteMap[t.id]!.opens_30d} abert.)`
                                : 'Desligado'}
                            </div>
                          </td>

                          {/* Ações Rápidas: GERENCIAR PERFIL + GERAR PLACA + TESTAR LINK */}
                          <td className="py-4 pr-2 text-right">
                            <div className="inline-flex items-center gap-2">
                              <Link
                                href={`/dashboard?tenant=${t.slug}`}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-500 transition"
                              >
                                <Settings2 className="h-3.5 w-3.5" />
                                Gerenciar Perfil
                              </Link>

                              <button
                                type="button"
                                onClick={() => setSelectedTenantForStudio(t)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700 transition"
                              >
                                <QrCode className="h-3.5 w-3.5 text-amber-400" />
                                Gerar Placa
                              </button>

                              <a
                                href={`/t/${t.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:border-zinc-700 hover:text-white transition"
                              >
                                Testar Link
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </a>
                              <button type="button" onClick={() => void copyPublicLink(t.id)} className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white">Copiar link</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* 2B. LISTA DE LOJAS COM CONVITES ATIVOS */}
        {Object.values(inviteMap).some((inv) => inv.module_enabled) && (
          <section className="rounded-3xl border border-amber-500/25 bg-zinc-900/70 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-400" />
                <h2 className="text-sm font-bold text-white">
                  Lojas com Convites Konnexy Ativos
                </h2>
              </div>
              <span className="text-xs text-zinc-400">
                {Object.values(inviteMap).filter((inv) => inv.module_enabled).length} loja(s)
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {Object.values(inviteMap)
                .filter((inv) => inv.module_enabled)
                .map((inv) => (
                  <div
                    key={inv.tenant_id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">{inv.store_name}</p>
                      <p className="text-[11px] text-amber-400 truncate">
                        Tema: {INVITE_THEMES[inv.theme].label} ·{' '}
                        {inv.is_published ? 'Publicado' : 'Pausado'}
                      </p>
                    </div>
                    <a
                      href={`/convite/${inv.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 rounded-lg border border-zinc-700 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:text-white"
                    >
                      Abrir
                    </a>
                  </div>
                ))}
            </div>
          </section>
        )}

        {/* 3. ESTÚDIO DE PLACA ACRÍLICA DO CLIENTE SELECIONADO */}
        {selectedTenantForStudio && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-amber-400">
                Produção Gráfica Selecionada: {selectedTenantForStudio.name} (/r/
                {selectedTenantForStudio.slug})
              </span>
              <button
                type="button"
                onClick={() => setSelectedTenantForStudio(null)}
                className="text-xs text-zinc-400 hover:text-white"
              >
                Fechar Estúdio ✕
              </button>
            </div>
            <PhygitalExporter
              tenantId={selectedTenantForStudio.id}
              slug={selectedTenantForStudio.slug}
              tenantName={selectedTenantForStudio.name}
              nicho={selectedTenantForStudio.nicho}
              primaryColor={selectedTenantForStudio.primary_color}
              logoUrl={selectedTenantForStudio.logo_url}
            />
          </motion.div>
        )}
      </div>

      {/* MODAL DE PROVISIONAMENTO DE NOVO COMÉRCIO */}
      <AnimatePresence>
        {isProvisionModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsProvisionModalOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative z-10 w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl border border-zinc-800 bg-zinc-900 p-4 sm:p-8 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-400">
                    Multi-Tenant Provisioning
                  </span>
                  <h3 className="text-lg font-extrabold text-white">
                    Cadastrar Novo Comércio & Gerar Placa
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsProvisionModalOpen(false)}
                  className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleCreateTenant} className="mt-5 space-y-4">
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-400">
                      Nome do Estabelecimento *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Pizzaria Bella Napoli"
                      value={newTenantForm.name}
                      onChange={(e) =>
                        setNewTenantForm({ ...newTenantForm, name: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-400">
                      Slug da URL (/r/[slug])
                    </label>
                    <input
                      type="text"
                      placeholder="pizzaria-bella-napoli"
                      value={newTenantForm.slug}
                      onChange={(e) =>
                        setNewTenantForm({ ...newTenantForm, slug: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-400">
                      Nicho Semântico (Para IA) *
                    </label>
                    <input
                      type="text"
                      required
                      value={newTenantForm.nicho}
                      onChange={(e) =>
                        setNewTenantForm({ ...newTenantForm, nicho: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-400">
                      Plano Contratado
                    </label>
                    <select
                      value={newTenantForm.plan_tier}
                      onChange={(e) =>
                        setNewTenantForm({
                          ...newTenantForm,
                          plan_tier: e.target.value as PlanTier
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-bold text-amber-400 focus:border-amber-500 focus:outline-none"
                    >
                      <option value="starter">Konnexy Tag — R$ 99,90 único (Sem Mensalidade)</option>
                      <option value="pro">Clube Konnexy — R$ 149,90 ativação + R$ 29,90/mês</option>
                      <option value="enterprise">Combo Tag + Clube — R$ 199,90 + R$ 29,90/mês (1º mês grátis)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-400">
                    Descrição Curta (Bio no Topo da Micro-Página)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Pizzas napolitanas de fermentação natural assadas em forno a lenha."
                    value={newTenantForm.bio}
                    onChange={(e) =>
                      setNewTenantForm({ ...newTenantForm, bio: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-400">
                      E-mail do Lojista (Login)
                    </label>
                    <input
                      type="email"
                      placeholder="dono@bellanapoli.com.br"
                      value={newTenantForm.owner_email}
                      onChange={(e) =>
                        setNewTenantForm({ ...newTenantForm, owner_email: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-zinc-400">Opcional. Se for uma conta nova, o lojista deverá usar “Esqueceu a senha?” para definir o acesso. Nenhum convite é enviado automaticamente.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-400">
                      Cor Primária da Placa
                    </label>
                    <div className="mt-1 flex items-center gap-2">
                      <input
                        type="color"
                        value={newTenantForm.primary_color}
                        onChange={(e) =>
                          setNewTenantForm({
                            ...newTenantForm,
                            primary_color: e.target.value
                          })
                        }
                        className="h-9 w-12 cursor-pointer rounded-lg border border-zinc-800 bg-transparent"
                      />
                      <input
                        type="text"
                        value={newTenantForm.primary_color}
                        onChange={(e) =>
                          setNewTenantForm({
                            ...newTenantForm,
                            primary_color: e.target.value
                          })
                        }
                        className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <GoogleBusinessFinder
                    value={newTenantForm.google_place_id}
                    initialQuery={newTenantForm.name}
                    onChange={placeId => setNewTenantForm(prev => ({ ...prev, google_place_id: placeId }))}
                    compact
                  />

                  <div>
                    <label className="block text-xs font-semibold text-zinc-400">
                      WhatsApp de atendimento
                    </label>
                    <input
                      type="text"
                      placeholder="5511999999999"
                      value={newTenantForm.whatsapp_feedback}
                      onChange={(e) =>
                        setNewTenantForm({
                          ...newTenantForm,
                          whatsapp_feedback: e.target.value
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsProvisionModalOpen(false)}
                    className="rounded-xl border border-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-400 hover:text-white"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-zinc-950 shadow-lg hover:bg-amber-400"
                  >
                    Provisionar Conta & Abrir Estúdio QR
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {/* MODAL: DEFINIR SENHA DO PAINEL DO CLUBE (/clube/[slug]/painel) */}
        {clubPasswordModalTenant && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-md rounded-3xl border border-[#00C8FF]/35 bg-[#07111F] p-6 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#00C2A8]">
                    Acesso do Cliente · Clube Konnexy
                  </span>
                  <h3 className="text-base font-extrabold text-white">
                    {clubPasswordModalTenant.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setClubPasswordModalTenant(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 rounded-2xl border border-white/10 bg-[#0B1F3A] p-3 text-xs">
                <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                  Link do Painel do Lojista
                </span>
                <code className="mt-0.5 block font-mono text-[#00C8FF] break-all">
                  /clube/{clubPasswordModalTenant.slug}/painel
                </code>
              </div>

              <form onSubmit={handleSaveClubPassword} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1">
                    Senha de Acesso (mín. 6 caracteres)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      minLength={6}
                      maxLength={100}
                      value={clubPanelPasswordInput}
                      onChange={(e) => {
                        setClubPanelPasswordInput(e.target.value);
                        setSavedClubPanelPassword(null);
                      }}
                      placeholder="Ex: Knx-48219A"
                      className="flex-1 rounded-xl border border-[#00C8FF]/35 bg-[#0B1F3A] px-3.5 py-2.5 font-mono text-sm font-bold text-white focus:border-[#00C8FF] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={generateRandomClubPassword}
                      className="shrink-0 rounded-xl border border-[#00C2A8]/40 bg-[#0B1F3A] px-3 py-2 text-xs font-bold text-[#00C2A8] hover:bg-[#0F294D]"
                    >
                      Gerar
                    </button>
                  </div>
                </div>

                {savedClubPanelPassword && (
                  <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200 space-y-2">
                    <p className="font-bold text-emerald-300">
                      Senha salva e Clube ativado!
                    </p>
                    <button
                      type="button"
                      onClick={() => void copyClubAccessMessage()}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-black text-zinc-950 hover:bg-emerald-400"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copiar Acesso Completo para WhatsApp
                    </button>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setClubPasswordModalTenant(null)}
                    className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                  >
                    Fechar
                  </button>
                  <button
                    type="submit"
                    disabled={savingClubPassword}
                    className="rounded-xl bg-gradient-to-r from-[#00C2A8] to-[#00C8FF] px-4 py-2 text-xs font-black text-[#07111F] hover:brightness-110 disabled:opacity-60"
                  >
                    {savingClubPassword ? 'Salvando...' : 'Salvar Senha & Liberar Painel'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </fieldset>
  );
}
