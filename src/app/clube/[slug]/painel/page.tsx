import { notFound } from 'next/navigation';
import { getClubPanelPageContext } from '@/lib/clube/service';
import { ClubePanelLoginClient } from '@/components/clube/ClubePanelLoginClient';
import { ClubeStandaloneShell } from '@/components/clube/ClubeStandaloneShell';

export const dynamic = 'force-dynamic';

export default async function ClubePainelPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
    notFound();
  }

  const context = await getClubPanelPageContext(slug);
  if (!context) {
    notFound();
  }

  if (!context.authorized) {
    return (
      <ClubePanelLoginClient
        tenant={context.tenant}
        hasPanelPassword={context.has_panel_password}
      />
    );
  }

  return <ClubeStandaloneShell tenant={context.tenant} />;
}
