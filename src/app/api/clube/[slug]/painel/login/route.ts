import { NextRequest, NextResponse } from 'next/server';
import { apiError, assertSameOrigin, readJson } from '@/lib/api';
import { panelLoginSchema } from '@/lib/schemas/clube';
import { authenticateClubPanel } from '@/lib/clube/service';
import { setClubPanelSession } from '@/lib/clube/panel-auth';
import {
  buildRateLimitExceededResponse,
  checkRateLimit,
  extractClientIp
} from '@/lib/security/rate-limiter';

const PANEL_LOGIN_RATE_LIMIT = {
  namespace: 'clube-panel-login',
  maxRequests: 5,
  windowMs: 15 * 60 * 1000,
  errorMessage: 'Muitas tentativas de senha incorreta. Aguarde 15 minutos e tente novamente.'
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

    const ip = extractClientIp(req);
    const rate = await checkRateLimit(`${slug}:${ip}`, PANEL_LOGIN_RATE_LIMIT);
    if (!rate.allowed) {
      return buildRateLimitExceededResponse(rate, PANEL_LOGIN_RATE_LIMIT);
    }

    const { password } = panelLoginSchema.parse(await readJson(req));
    const { tenantId, pwdTag } = await authenticateClubPanel(slug, password);
    await setClubPanelSession(tenantId, pwdTag);

    return NextResponse.json(
      { ok: true },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return apiError(error);
  }
}
