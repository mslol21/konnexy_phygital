import { NextRequest, NextResponse } from 'next/server';
import { apiError, assertSameOrigin, readJson } from '@/lib/api';
import { adminToggleInviteSchema } from '@/lib/schemas/convites';
import {
  getSuperAdminInvitesOverview,
  toggleTenantInviteModule
} from '@/lib/convites/service';

export async function GET() {
  try {
    const stores = await getSuperAdminInvitesOverview();
    return NextResponse.json(
      { stores },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const { tenant_id, module_enabled } = adminToggleInviteSchema.parse(
      await readJson(req)
    );
    const stores = await toggleTenantInviteModule(tenant_id, module_enabled);
    return NextResponse.json(
      { stores },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return apiError(error);
  }
}
