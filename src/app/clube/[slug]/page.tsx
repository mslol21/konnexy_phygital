import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getPublicClubStore, getMemberCardState } from '@/lib/clube/service';
import { getClubMemberIdFromSession } from '@/lib/clube/member-session';
import { ClubeCustomerClient } from '@/components/clube/ClubeCustomerClient';

export const dynamic = 'force-dynamic';

export default async function ClubePage({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ src?: string }>;
}) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
    notFound();
  }

  const store = await getPublicClubStore(slug);
  if (!store) {
    notFound();
  }

  if (!store.settings.is_active) {
    return (
      <main className="min-h-screen bg-[#07111F] text-white p-6 flex items-center justify-center">
        <div className="max-w-sm rounded-3xl border border-[#00C8FF]/25 bg-[#0B1F3A] p-6 text-center space-y-3">
          <h1 className="text-lg font-extrabold">{store.tenant.name}</h1>
          <p className="text-xs text-slate-300">
            O Clube Konnexy ainda não foi ativado por este estabelecimento.
          </p>
          <Link
            href={`/r/${store.tenant.slug}`}
            className="inline-flex items-center justify-center rounded-2xl bg-[#00C8FF] px-4 py-2.5 text-xs font-black text-[#07111F]"
          >
            Voltar ao Cartão da Loja
          </Link>
        </div>
      </main>
    );
  }

  let initialState = null;
  if (!store.demo) {
    const memberId = await getClubMemberIdFromSession(store.tenant.id);
    if (memberId) {
      initialState = await getMemberCardState(store.tenant.id, memberId);
    }
  }

  const { src } = await searchParams;
  const accessSource = src === 'nfc' ? 'nfc' : src === 'qr' ? 'qr' : 'direct';

  return (
    <ClubeCustomerClient
      store={store}
      initialState={initialState}
      accessSource={accessSource}
    />
  );
}
