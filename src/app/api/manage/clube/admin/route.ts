import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError, assertSameOrigin, readJson } from '@/lib/api';
import { adminSetPanelPasswordSchema } from '@/lib/schemas/clube';
import {
  adminSetClubPanelPassword,
  getSuperAdminClubOverview,
  toggleTenantClubActive
} from '@/lib/clube/service';

const toggleSchema = z.object({
  tenant_id: z.string().uuid(),
  is_active: z.boolean()
});

export async function GET() {
  try {
    const overview = await getSuperAdminClubOverview();
    return NextResponse.json(
      { stores: overview },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const { tenant_id, is_active } = toggleSchema.parse(await readJson(req));
    await toggleTenantClubActive(tenant_id, is_active);
    const overview = await getSuperAdminClubOverview();
    return NextResponse.json(
      { stores: overview },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const { tenant_id, password, activate_club } = adminSetPanelPasswordSchema.parse(
      await readJson(req)
    );
    await adminSetClubPanelPassword(tenant_id, password, activate_club);
    const overview = await getSuperAdminClubOverview();
    return NextResponse.json(
      { ok: true, stores: overview },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return apiError(error);
  }
}
