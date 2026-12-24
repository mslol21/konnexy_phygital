import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError, assertSameOrigin, readJson } from '@/lib/api';
import {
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
