import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublicInviteBySlug } from '@/lib/convites/service';
import { INVITE_THEMES, sanitizeSenderParam } from '@/lib/convites/themes';
import { InviteExperienceClient } from '@/components/convites/InviteExperienceClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ de?: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
    return { title: 'Convite indisponível' };
  }

  const invite = await getPublicInviteBySlug(slug);
  if (!invite) {
    return { title: 'Convite indisponível' };
  }

  const { de } = await searchParams;
  const sender = sanitizeSenderParam(de) || invite.sender_name || invite.store_name;
  const theme = INVITE_THEMES[invite.theme];
  const title = `${invite.store_name} · ${theme.label}`;
  const description = `${sender} enviou um convite especial: ${invite.title}`;
  const ogImage = `/api/public/convite-og/${invite.slug}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title
        }
      ]
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage]
    }
  };
}

export default async function ConvitePage({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ de?: string }>;
}) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
    notFound();
  }

  const invite = await getPublicInviteBySlug(slug);
  if (!invite) {
    notFound();
  }

  const { de } = await searchParams;
  const initialSender = sanitizeSenderParam(de);

  return <InviteExperienceClient invite={invite} initialSender={initialSender} />;
}
