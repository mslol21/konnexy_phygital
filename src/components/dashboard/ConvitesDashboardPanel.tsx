'use client';

import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Sparkles,
  Eye,
  Share2,
  Copy,
  Download,
  PauseCircle,
  PlayCircle,
  ImagePlus,
  Trash2,
  ExternalLink,
  Check
} from 'lucide-react';
import { toast } from 'sonner';
import { cropAndResizeCoverImageToBlob } from '@/lib/images';
import { uploadTenantImage } from '@/lib/managed-client';
import {
  INVITE_THEMES,
  INVITE_THEME_LIST,
  isDefaultInviteTitleOrMessage
} from '@/lib/convites/themes';
import { InviteExperienceClient } from '@/components/convites/InviteExperienceClient';
import type {
  InviteThemeId,
  PublicInviteDTO,
  TenantInviteManageDTO
} from '@/types/convites';

interface ConvitesDashboardPanelProps {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  logoUrl: string | null;
}

export function ConvitesDashboardPanel({
  tenantId,
  tenantSlug,
  tenantName,
  logoUrl
}: ConvitesDashboardPanelProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [data, setData] = useState<TenantInviteManageDTO | null>(null);

  const [theme, setTheme] = useState<InviteThemeId>('inauguracao');
  const [senderName, setSenderName] = useState(tenantName);
  const [title, setTitle] = useState(INVITE_THEMES.inauguracao.defaultTitle);
  const [message, setMessage] = useState(INVITE_THEMES.inauguracao.defaultMessage);
  const [eventDate, setEventDate] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [isPublished, setIsPublished] = useState(false);

  const [qrSvg, setQrSvg] = useState('');
  const [qrPngDataUrl, setQrPngDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const loadInvite = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/manage/convites/${tenantId}`, {
        cache: 'no-store'
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Não foi possível carregar o Convite.');
        return;
      }
      const dto = json as TenantInviteManageDTO;
      setData(dto);
      setTheme(dto.theme);
      setSenderName(dto.sender_name || tenantName);
      setTitle(dto.title);
      setMessage(dto.message);
      setEventDate(dto.event_date || '');
      setPhotoUrl(dto.photo_url || null);
      setIsPublished(dto.is_published);
    } catch {
      toast.error('Erro de conexão ao carregar Convites.');
    } finally {
      setLoading(false);
    }
  }, [tenantId, tenantName]);

  useEffect(() => {
    void loadInvite();
  }, [loadInvite]);

  const publicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/convite/${tenantSlug}`
      : `/convite/${tenantSlug}`;

  useEffect(() => {
    if (typeof window === 'undefined' || !isPublished) return;
    const url = `${window.location.origin}/convite/${tenantSlug}`;
    QRCode.toString(url, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 2,
      color: { dark: '#09090B', light: '#FFFFFF' }
    })
      .then(setQrSvg)
      .catch(() => {});

    QRCode.toDataURL(url, {
      width: 800,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#09090B', light: '#FFFFFF' }
    })
      .then(setQrPngDataUrl)
      .catch(() => {});
  }, [isPublished, tenantSlug]);

  const handleSelectTheme = (nextTheme: InviteThemeId) => {
    const check = isDefaultInviteTitleOrMessage(theme, title, message);
    const nextDef = INVITE_THEMES[nextTheme];
    setTheme(nextTheme);
    if (check.isDefaultTitle) {
      setTitle(nextDef.defaultTitle);
    }
    if (check.isDefaultMessage) {
      setMessage(nextDef.defaultMessage);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      if (
        !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
        file.size > 4_000_000
      ) {
        throw new Error('Use JPG, PNG ou WebP de até 4 MB.');
      }
      const blob = await cropAndResizeCoverImageToBlob(file, 960, 540);
      const uploadedUrl = await uploadTenantImage(tenantId, blob);
      setPhotoUrl(uploadedUrl);
      toast.success('Foto recortada e otimizada para o convite.');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Não foi possível enviar a foto.'
      );
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const persistInvite = async (publishState: boolean) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/manage/convites/${tenantId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          theme,
          sender_name: senderName,
          title,
          message,
          event_date: eventDate.trim() || null,
          photo_url: photoUrl,
          is_published: publishState
        })
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Confira os campos antes de salvar.');
        return;
      }
      const dto = json as TenantInviteManageDTO;
      setData(dto);
      setIsPublished(dto.is_published);
      toast.success(
        publishState
          ? 'Convite salvo e publicado no ar!'
          : 'Convite pausado. O link público foi desativado.'
      );
    } catch {
      toast.error('Erro de conexão ao salvar convite.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyPublicUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      toast.success('Link do convite copiado!', { description: publicUrl });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Não foi possível copiar o link.');
    }
  };

  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(
    `Oi! Preparamos um convite especial da ${tenantName} para você. Toque para abrir a surpresa: ${publicUrl}`
  )}`;

  const previewInvite: PublicInviteDTO = {
    slug: tenantSlug,
    store_name: tenantName,
    logo_url: logoUrl,
    theme,
    sender_name: senderName.trim() || tenantName,
    title: title.trim() || INVITE_THEMES[theme].defaultTitle,
    message: message.trim() || INVITE_THEMES[theme].defaultMessage,
    event_date: eventDate.trim() || null,
    photo_url: photoUrl
  };

  if (loading && !data) {
    return (
      <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-8 text-center text-sm text-zinc-400">
        Carregando módulo Convites Konnexy...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* CONTADORES DE ABERTURAS E COMPARTILHAMENTOS */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Aberturas do Convite
            </span>
            <Eye className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <p className="text-3xl font-black text-zinc-900 dark:text-white">
              {data?.metrics.opens_30d ?? 0}
            </p>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              nos últimos 30 dias · <strong className="text-zinc-700 dark:text-zinc-200">{data?.metrics.opens_total ?? 0}</strong> no total
            </span>
          </div>
        </div>

        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Compartilhamentos (&ldquo;Envie com seu nome&rdquo;)
            </span>
            <Share2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <p className="text-3xl font-black text-zinc-900 dark:text-white">
              {data?.metrics.shares_30d ?? 0}
            </p>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              nos últimos 30 dias · <strong className="text-zinc-700 dark:text-zinc-200">{data?.metrics.shares_total ?? 0}</strong> no total
            </span>
          </div>
        </div>
      </section>

      {/* EDITOR + MOLDURA DE CELULAR AO VIVO */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* COLUNA ESQUERDA: EDITOR */}
        <div className="lg:col-span-7 space-y-5 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200/80 dark:border-zinc-800 pb-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-500">
                <Sparkles className="h-3.5 w-3.5" />
                Convites Konnexy
              </span>
              <h2 className="mt-0.5 text-lg font-extrabold text-zinc-900 dark:text-white">
                Editor do Convite Interativo
              </h2>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                isPublished
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-500'
                  : 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400'
              }`}
            >
              {isPublished ? 'Publicado no ar' : 'Pausado'}
            </span>
          </div>

          {/* 4 TEMAS */}
          <div>
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-200 mb-2">
              1. Escolha o Tema
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {INVITE_THEME_LIST.map((item) => {
                const selected = theme === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTheme(item.id)}
                    className={`rounded-2xl border p-3 text-left transition ${
                      selected
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 hover:border-zinc-400 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-zinc-900 dark:text-white">
                        {item.label}
                      </span>
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: item.accentColor }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2">
                      {item.shortDescription}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* CAMPOS DE TEXTO */}
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-200 mb-1">
                Nome que assina o convite
              </label>
              <input
                type="text"
                maxLength={80}
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder={tenantName}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-200 mb-1">
                Data do evento (opcional)
              </label>
              <input
                type="text"
                maxLength={80}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                placeholder="Ex: Sábado, 28/12 às 10h"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-200 mb-1">
                Título do convite
              </label>
              <input
                type="text"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm font-bold text-zinc-900 dark:text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-200 mb-1">
                Mensagem da loja
              </label>
              <textarea
                rows={3}
                maxLength={360}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          {/* FOTO OPCIONAL DA LOJA */}
          <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-950/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  Foto opcional da loja
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Recortada e comprimida automaticamente para carregar rápido no celular.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition">
                  <ImagePlus className="h-3.5 w-3.5 text-amber-500" />
                  {uploadingPhoto ? 'Enviando...' : photoUrl ? 'Trocar foto' : 'Enviar foto'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    disabled={uploadingPhoto}
                    className="hidden"
                  />
                </label>

                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl(null)}
                    aria-label="Remover foto do convite"
                    className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-rose-500 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* BOTÕES PUBLICAR / PAUSAR */}
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              disabled={saving || uploadingPhoto}
              onClick={() => void persistInvite(true)}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 text-xs sm:text-sm font-black text-zinc-950 shadow-lg hover:bg-amber-400 transition disabled:opacity-60"
            >
              <PlayCircle className="h-4 w-4" />
              {saving ? 'Salvando...' : 'Salvar e Publicar Convite'}
            </button>

            {isPublished && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void persistInvite(false)}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-bold text-rose-500 hover:bg-rose-500/20 transition"
              >
                <PauseCircle className="h-4 w-4" />
                Pausar Convite
              </button>
            )}
          </div>

          {/* LINK PRONTO, WHATSAPP & QR CODE (QUANDO PUBLICADO) */}
          {isPublished && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-4">
              <div>
                <p className="text-xs font-bold text-emerald-500 uppercase tracking-wider">
                  Link pronto do seu convite
                </p>
                <p className="mt-1 font-mono text-xs text-zinc-700 dark:text-zinc-200 break-all">
                  {publicUrl}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyPublicUrl}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs font-bold text-zinc-800 dark:text-white"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  Copiar Link
                </button>

                <a
                  href={whatsappShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-black text-[#052E16]"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Enviar no WhatsApp
                </a>

                <a
                  href={`/convite/${tenantSlug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 px-3.5 py-2 text-xs font-bold text-zinc-700 dark:text-zinc-200"
                >
                  Abrir
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              {qrSvg && (
                <div className="flex flex-col sm:flex-row items-center gap-4 border-t border-emerald-500/20 pt-3">
                  <div
                    className="h-24 w-24 shrink-0 rounded-xl bg-white p-1.5 shadow"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                  <div className="space-y-2 text-center sm:text-left">
                    <p className="text-xs font-bold text-zinc-800 dark:text-zinc-100">
                      QR Code do Convite para impressão
                    </p>
                    {qrPngDataUrl && (
                      <a
                        href={qrPngDataUrl}
                        download={`qr-convite-${tenantSlug}.png`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-500 hover:bg-emerald-500/25 transition"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Baixar QR Code (PNG)
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* COLUNA DIREITA: MOLDURA DE CELULAR AO VIVO */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Pré-visualização ao vivo (toque para testar)
          </p>
          <div className="relative h-[620px] w-[320px] rounded-[36px] border-[6px] border-zinc-800 bg-zinc-950 p-1.5 shadow-2xl">
            <InviteExperienceClient
              key={`${theme}-${senderName}`}
              invite={previewInvite}
              previewMode
            />
          </div>
        </div>
      </div>
    </div>
  );
}
