import { NextRequest, NextResponse } from 'next/server';
import { apiError, assertSameOrigin } from '@/lib/api';
import { rotateClubDailyPin } from '@/lib/clube/service';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    assertSameOrigin(req);
    const { tenantId } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(tenantId)) {
      return NextResponse.json({ error: 'Estabelecimento inválido.' }, { status: 400 });
    }
    const data = await rotateClubDailyPin(tenantId);
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'private, no-store' }
    });
  } catch (error) {
    return apiError(error);
  }
}
