import { ImageResponse } from 'next/og';
import { NextRequest, NextResponse } from 'next/server';
import { getPublicInviteBySlug } from '@/lib/convites/service';
import { INVITE_THEMES } from '@/lib/convites/themes';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
    return new NextResponse(null, { status: 404 });
  }

  const invite = await getPublicInviteBySlug(slug);
  if (!invite) {
    return new NextResponse(null, { status: 404 });
  }

  const theme = INVITE_THEMES[invite.theme];

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px',
          background: `linear-gradient(135deg, ${theme.ogBgStart} 0%, ${theme.ogBgEnd} 100%)`,
          color: '#FFFFFF',
          fontFamily: 'sans-serif'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px'
          }}
        >
          <div
            style={{
              padding: '10px 22px',
              borderRadius: '999px',
              border: `2px solid ${theme.accentColor}`,
              backgroundColor: 'rgba(255,255,255,0.08)',
              color: theme.accentColor,
              fontSize: '22px',
              fontWeight: 800,
              letterSpacing: '0.08em',
              textTransform: 'uppercase'
            }}
          >
            {theme.label}
          </div>
          {invite.event_date ? (
            <div
              style={{
                padding: '10px 22px',
                borderRadius: '999px',
                backgroundColor: 'rgba(255,255,255,0.1)',
                color: '#F8FAFC',
                fontSize: '22px',
                fontWeight: 700
              }}
            >
              {invite.event_date}
            </div>
          ) : null}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div
            style={{
              fontSize: '60px',
              fontWeight: 900,
              lineHeight: 1.08,
              color: '#FFFFFF'
            }}
          >
            {invite.store_name}
          </div>
          <div
            style={{
              fontSize: '34px',
              fontWeight: 700,
              color: theme.accentColor,
              lineHeight: 1.25
            }}
          >
            {invite.title}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255,255,255,0.16)',
            paddingTop: '24px',
            fontSize: '24px',
            color: '#CBD5E1'
          }}
        >
          <span>Convite especial enviado por {invite.sender_name}</span>
          <span style={{ color: theme.accentColor, fontWeight: 800 }}>
            Toque para abrir a surpresa
          </span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630
    }
  );
}
