import { NextRequest, NextResponse } from 'next/server';
import { apiError, assertSameOrigin } from '@/lib/api';
import { getPublicClubStore } from '@/lib/clube/service';
import { clearClubPanelSession } from '@/lib/clube/panel-auth';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    assertSameOrigin(req);
    const { slug } = await params;
    const store = await getPublicClubStore(slug);
    if (store && !store.demo) {
      await clearClubPanelSession(store.tenant.id);
    }
    return NextResponse.json(
      { ok: true },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return apiError(error);
  }
}
