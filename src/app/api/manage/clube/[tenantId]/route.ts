import { NextRequest, NextResponse } from 'next/server';
import { apiError, assertSameOrigin, readJson } from '@/lib/api';
import { saveClubSettingsSchema } from '@/lib/schemas/clube';
import { getClubDashboardData, saveClubConfiguration } from '@/lib/clube/service';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    const { tenantId } = await params;
    if (!/^[0-9a-f-]{36}$/i.test(tenantId)) {
      return NextResponse.json({ error: 'Estabelecimento inválido.' }, { status: 400 });
    }
    const daysParam = Number(req.nextUrl.searchParams.get('days') || '30');
    const data = await getClubDashboardData(tenantId, daysParam);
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
    const payload = saveClubSettingsSchema.parse(await readJson(req));
    const data = await saveClubConfiguration(tenantId, payload);
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'private, no-store' }
    });
  } catch (error) {
    return apiError(error);
  }
}
