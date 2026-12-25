import { NextRequest, NextResponse } from 'next/server';
import { apiError, assertSameOrigin, readJson } from '@/lib/api';
import { saveInviteSchema } from '@/lib/schemas/convites';
import {
  getTenantInviteManageData,
  saveTenantInvite
} from '@/lib/convites/service';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(tenantId)) {
      return NextResponse.json({ error: 'Estabelecimento inválido.' }, { status: 400 });
    }
    const data = await getTenantInviteManageData(tenantId);
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'private, no-store' }
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    assertSameOrigin(req);
    const { tenantId } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(tenantId)) {
      return NextResponse.json({ error: 'Estabelecimento inválido.' }, { status: 400 });
    }
    const input = saveInviteSchema.parse(await readJson(req));
    const data = await saveTenantInvite(tenantId, input);
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'private, no-store' }
    });
  } catch (error) {
    return apiError(error);
  }
}
