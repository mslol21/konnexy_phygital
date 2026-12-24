import { NextRequest, NextResponse } from 'next/server';
import { AccessError } from '@/lib/auth/session';
import { apiError, assertSameOrigin, readJson } from '@/lib/api';
import { stampWithPinSchema } from '@/lib/schemas/clube';
import { getPublicClubStore, stampClubMemberWithPin } from '@/lib/clube/service';
import { getClubMemberIdFromSession } from '@/lib/clube/member-session';
import {
  buildRateLimitExceededResponse,
  checkRateLimit,
  extractClientIp
} from '@/lib/security/rate-limiter';

const CLUBE_PIN_ATTEMPT_LIMIT = {
  namespace: 'clube-pin-attempt',
  maxRequests: 5,
  windowMs: 30 * 60 * 1000,
  errorMessage: 'Muitas tentativas de código incorreto. Aguarde 30 minutos ou peça ajuda no balcão.'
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
      throw new AccessError(401, 'Informe seu nome e WhatsApp antes de validar o código.');
    }

    const ip = extractClientIp(req);
    const ipLimit = await checkRateLimit(`${slug}:${ip}`, CLUBE_PIN_ATTEMPT_LIMIT);
    if (!ipLimit.allowed) {
      return buildRateLimitExceededResponse(ipLimit, CLUBE_PIN_ATTEMPT_LIMIT);
    }

    const memberLimit = await checkRateLimit(`${store.tenant.id}:${memberId}`, CLUBE_PIN_ATTEMPT_LIMIT);
    if (!memberLimit.allowed) {
      return buildRateLimitExceededResponse(memberLimit, CLUBE_PIN_ATTEMPT_LIMIT);
    }

    const input = stampWithPinSchema.parse(await readJson(req));
    const state = await stampClubMemberWithPin(slug, memberId, input);

    return NextResponse.json(state, {
      headers: { 'Cache-Control': 'private, no-store' }
    });
  } catch (error) {
    return apiError(error);
  }
}
