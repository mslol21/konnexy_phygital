import { NextRequest, NextResponse } from 'next/server';
import { apiError, assertSameOrigin } from '@/lib/api';
import { getMemberCardState, getPublicClubStore } from '@/lib/clube/service';
import {
  clearClubMemberSession,
  getClubMemberIdFromSession
} from '@/lib/clube/member-session';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const store = await getPublicClubStore(slug);
    if (!store || !store.settings.is_active) {
      return NextResponse.json({ state: null }, { status: 404 });
    }
    if (store.demo) {
      return NextResponse.json({ state: null }, { headers: { 'Cache-Control': 'private, no-store' } });
    }

    const memberId = await getClubMemberIdFromSession(store.tenant.id);
    if (!memberId) {
      return NextResponse.json({ state: null }, { headers: { 'Cache-Control': 'private, no-store' } });
    }

    const state = await getMemberCardState(store.tenant.id, memberId);
    return NextResponse.json(
      { state },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    assertSameOrigin(req);
    const { slug } = await params;
    const store = await getPublicClubStore(slug);
    if (store && !store.demo) {
      await clearClubMemberSession(store.tenant.id);
    }
    return NextResponse.json(
      { ok: true },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return apiError(error);
  }
}
