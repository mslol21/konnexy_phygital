import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireOwnedTenant } from '@/lib/tenants';
import { query } from '@/lib/db';
import { AccessError } from '@/lib/auth/session';
import { assertSameOrigin, apiError } from '@/lib/api';
import { isMenuPdf, menuPdfLimit } from '@/lib/menu-document';

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(req);
    const id = z.string().uuid().parse((await context.params).id);
    await requireOwnedTenant(id);
    if (Number(req.headers.get('content-length')) > menuPdfLimit + 100_000)
      throw new AccessError(413, 'O PDF deve ter até 4 MB.');
    const file = (await req.formData()).get('file');
    if (!(file instanceof File)) throw new AccessError(400, 'Selecione um arquivo PDF.');
    if (file.size > menuPdfLimit) throw new AccessError(413, 'O PDF deve ter até 4 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isMenuPdf(bytes)) throw new AccessError(400, 'Selecione um PDF válido.');
    const [asset] = await query<{ id: string }>(
      "INSERT INTO public.tenant_assets (tenant_id, mime, bytes) VALUES ($1, 'application/pdf', decode($2, 'base64')) RETURNING id",
      [id, Buffer.from(bytes).toString('base64')]
    );
    return NextResponse.json({ url: '/api/tenant-assets/' + asset.id });
  } catch (error) {
    return apiError(error);
  }
}
