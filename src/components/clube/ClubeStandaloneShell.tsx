'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ExternalLink, LogOut, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { ClubeDashboardPanel } from '@/components/dashboard/ClubeDashboardPanel';

interface ClubeStandaloneShellProps {
  tenant: {
    id: string;
    slug: string;
    name: string;
    nicho: string;
    logo_url: string | null;
  };
}

export function ClubeStandaloneShell({ tenant }: ClubeStandaloneShellProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch(`/api/clube/${tenant.slug}/painel/logout`, { method: 'POST' });
      toast.success('Sessão encerrada.');
      router.refresh();
    } catch {
      toast.error('Erro ao sair.');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050C16] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#07111F]/90 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={tenant.logo_url || '/logos/konnexy-logo.svg'}
              alt={tenant.name}
              className="h-8 w-8 rounded-xl bg-white/95 object-contain p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#00C2A8] shrink-0" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#00C2A8]">
                  Clube Konnexy · Gestão da Loja
                </span>
              </div>
              <p className="text-sm font-extrabold text-white truncate">{tenant.name}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/clube/${tenant.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#00C8FF]/30 bg-[#0B1F3A] px-3 py-2 text-xs font-bold text-[#00C8FF] hover:bg-[#0F294D] transition"
            >
              <span className="hidden sm:inline">Tela do Cliente</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0B1F3A] px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/10 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-3 sm:p-6">
        <ClubeDashboardPanel
          tenantId={tenant.id}
          tenantSlug={tenant.slug}
          tenantName={tenant.name}
        />
      </main>
    </div>
  );
}
