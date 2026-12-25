import { NextRequest, NextResponse } from 'next/server';
import { apiError, assertSameOrigin, readJson } from '@/lib/api';
import { trackInviteEventSchema } from '@/lib/schemas/convites';
import { recordPublicInviteEvent } from '@/lib/convites/service';
import {
  buildRateLimitExceededResponse,
  checkRateLimit,
  extractClientIp
} from '@/lib/security/rate-limiter';

const INVITE_EVENT_LIMIT = {
  namespace: 'convite-event',
  maxRequests: 40,
  windowMs: 60 * 1000,
  errorMessage: 'Muitas requisições.'
};

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    assertSameOrigin(req);
    const { slug } = await params;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
      return new NextResponse(null, { status: 404 });
    }

    const ip = extractClientIp(req);
    const rate = await checkRateLimit(`${slug}:${ip}`, INVITE_EVENT_LIMIT);
    if (!rate.allowed) {
      return buildRateLimitExceededResponse(rate, INVITE_EVENT_LIMIT);
    }

    const input = trackInviteEventSchema.parse(await readJson(req));
    const ua = req.headers.get('user-agent') || '';
    const seed = input.client_token || `${ip}:${ua.slice(0, 64)}`;

    const ok = await recordPublicInviteEvent(slug, input.event_type, seed);
    if (!ok) return new NextResponse(null, { status: 404 });

    return new NextResponse(null, {
      status: 204,
      headers: { 'Cache-Control': 'private, no-store' }
    });
  } catch (error) {
    return apiError(error);
  }
}
