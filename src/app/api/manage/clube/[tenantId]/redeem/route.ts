import { NextRequest, NextResponse } from 'next/server';
import { apiError, assertSameOrigin, readJson } from '@/lib/api';
import { redeemPrizeSchema } from '@/lib/schemas/clube';
import { redeemClubPrize } from '@/lib/clube/service';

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
    const { code } = redeemPrizeSchema.parse(await readJson(req));
    const result = await redeemClubPrize(tenantId, code);
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'private, no-store' }
    });
  } catch (error) {
    return apiError(error);
  }
}
