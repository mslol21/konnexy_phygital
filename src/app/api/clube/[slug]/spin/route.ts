import { NextRequest, NextResponse } from 'next/server';
import { AccessError } from '@/lib/auth/session';
import { apiError, assertSameOrigin, readJson } from '@/lib/api';
import { spinSchema } from '@/lib/schemas/clube';
import { getPublicClubStore, spinClubWheel } from '@/lib/clube/service';
import { getClubMemberIdFromSession } from '@/lib/clube/member-session';
import {
  buildRateLimitExceededResponse,
  checkRateLimit,
  extractClientIp
} from '@/lib/security/rate-limiter';

const CLUBE_SPIN_RATE_LIMIT = {
  namespace: 'clube-spin',
  maxRequests: 10,
  windowMs: 10 * 60 * 1000,
  errorMessage: 'Muitas tentativas de giro. Aguarde alguns minutos.'
};

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    assertSameOrigin(req);
    const { slug } = await params;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
      return NextResponse.json({ error: 'Estabelecimento inválido.' }, { status: 400 });
    }

    const store = await getPublicClubStore(slug);
    if (!store || !store.settings.is_active) {
      throw new AccessError(404, 'Clube Konnexy indisponível.');
    }

    const memberId = await getClubMemberIdFromSession(store.tenant.id);
    if (!memberId) {
      throw new AccessError(401, 'Informe seu nome e WhatsApp para girar a roleta.');
    }

    const ip = extractClientIp(req);
    const limit = await checkRateLimit(`${store.tenant.id}:${memberId}:${ip}`, CLUBE_SPIN_RATE_LIMIT);
    if (!limit.allowed) {
      return buildRateLimitExceededResponse(limit, CLUBE_SPIN_RATE_LIMIT);
    }

    const { visit_id } = spinSchema.parse(await readJson(req));
    const result = await spinClubWheel(slug, memberId, visit_id);

    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'private, no-store' }
    });
  } catch (error) {
    return apiError(error);
  }
}
