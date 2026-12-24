'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';

interface ClubePanelLoginClientProps {
  tenant: {
    id: string;
    slug: string;
    name: string;
    nicho: string;
    logo_url: string | null;
  };
  hasPanelPassword: boolean;
}

export function ClubePanelLoginClient({
  tenant,
  hasPanelPassword
}: ClubePanelLoginClientProps) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const initials = tenant.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !password.trim()) return;
    setSubmitting(true);

    try {
      const res = await fetch(`/api/clube/${tenant.slug}/painel/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Não foi possível entrar.');
        return;
      }
      toast.success('Painel do Clube liberado!');
      router.refresh();
    } catch {
      toast.error('Erro de conexão. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#07111F] text-white flex flex-col justify-center items-center px-4 py-8"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 0%, rgba(0, 200, 255, 0.16), transparent 50%), radial-gradient(rgba(0, 200, 255, 0.1) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 24px 24px'
      }}
    >
      <div className="w-full max-w-[420px] space-y-4">
        <div className="flex items-center justify-between">
          <Link
            href={`/clube/${tenant.slug}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0B1F3A] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Tela do Cliente
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#00C2A8]/35 bg-[#00C2A8]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#00C2A8]">
            <ShieldCheck className="h-3 w-3" />
            Painel do Clube
          </span>
        </div>

        <div className="rounded-3xl border border-[#00C8FF]/30 bg-[#0B1F3A]/95 p-6 sm:p-7 shadow-[0_24px_60px_-15px_rgba(0,200,255,0.25)]">
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#00C8FF]/35 bg-white/95 p-1.5 shadow-lg">
              {tenant.logo_url ? (
                <img
                  src={tenant.logo_url}
                  alt={`Logo ${tenant.name}`}
                  className="h-full w-full rounded-xl object-contain"
                />
              ) : (
                <span className="text-lg font-black text-[#07111F]">{initials}</span>
              )}
            </div>
            <p className="mt-3 text-[11px] font-bold uppercase tracking-widest text-[#00C2A8]">
              {tenant.nicho}
            </p>
            <h1 className="mt-1 text-xl font-black text-white">{tenant.name}</h1>
            <p className="mt-1 text-xs text-slate-300">
              Acesso exclusivo ao painel do Clube Konnexy (PIN do dia, baixa de prêmios, clientes e roleta).
            </p>
          </div>

          {!hasPanelPassword ? (
            <div className="mt-5 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-center text-xs text-amber-200 space-y-2">
              <KeyRound className="mx-auto h-5 w-5 text-amber-300" />
              <p className="font-bold text-white">
                Senha do painel ainda não configurada
              </p>
              <p>
                Solicite ao administrador Konnexy a definição da senha deste painel ou entre com sua conta principal em{' '}
                <Link href="/login" className="underline text-[#00C8FF]">
                  /login
                </Link>
                .
              </p>
            </div>
          ) : (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="club-panel-password"
                  className="block text-xs font-bold text-slate-200 mb-1.5"
                >
                  Senha de Acesso da Loja
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="club-panel-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Digite a senha do painel"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-2xl border border-[#00C8FF]/30 bg-[#07111F] pl-10 pr-11 py-3 text-sm text-white placeholder-slate-500 focus:border-[#00C8FF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-3 top-3 text-slate-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#00C2A8] to-[#00C8FF] px-5 py-3.5 text-xs font-black uppercase tracking-wider text-[#07111F] shadow-lg hover:brightness-110 transition disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {submitting ? 'Verificando...' : 'Entrar no Painel do Clube'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
