import { NextRequest, NextResponse } from 'next/server';
import { apiError, assertSameOrigin, readJson } from '@/lib/api';
import { checkinSchema } from '@/lib/schemas/clube';
import { checkinClubMember } from '@/lib/clube/service';
import { setClubMemberSession } from '@/lib/clube/member-session';
import {
  buildRateLimitExceededResponse,
  checkRateLimit,
  extractClientIp
} from '@/lib/security/rate-limiter';

const CLUBE_CHECKIN_IP_LIMIT = {
  namespace: 'clube-checkin-ip',
  maxRequests: 15,
  windowMs: 10 * 60 * 1000,
  errorMessage: 'Muitas tentativas em sequência. Aguarde alguns minutos.'
};

const CLUBE_CHECKIN_WA_LIMIT = {
  namespace: 'clube-checkin-wa',
  maxRequests: 6,
  windowMs: 10 * 60 * 1000,
  errorMessage: 'Muitas consultas para este WhatsApp. Aguarde alguns minutos.'
};

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    assertSameOrigin(req);
    const { slug } = await params;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
      return NextResponse.json(
        { error: 'Estabelecimento inválido.' },
        { status: 400 }
      );
    }

    const ip = extractClientIp(req);
    const ipLimit = await checkRateLimit(`${slug}:${ip}`, CLUBE_CHECKIN_IP_LIMIT);
    if (!ipLimit.allowed) {
      return buildRateLimitExceededResponse(ipLimit, CLUBE_CHECKIN_IP_LIMIT);
    }

    const input = checkinSchema.parse(await readJson(req));

    const waLimit = await checkRateLimit(
      `${slug}:${input.whatsapp}`,
      CLUBE_CHECKIN_WA_LIMIT
    );
    if (!waLimit.allowed) {
      return buildRateLimitExceededResponse(waLimit, CLUBE_CHECKIN_WA_LIMIT);
    }

    const { tenantId, state } = await checkinClubMember(slug, input);
    await setClubMemberSession(tenantId, state.member.id);

    return NextResponse.json(state, {
      headers: { 'Cache-Control': 'private, no-store' }
    });
  } catch (error) {
    return apiError(error);
  }
}
