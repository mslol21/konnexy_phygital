import { getDemoTenant, isDemoSlug } from '@/lib/demo-tenants';
import type { PublicClubStoreDTO, PublicClubWheelSlot } from '@/types/clube';

const DEMO_WHEEL_SLOTS: PublicClubWheelSlot[] = [
  { id: 'demo-slot-1', sort_order: 0, label: '5% de Desconto', kind: 'discount_percent', value: 5 },
  { id: 'demo-slot-2', sort_order: 1, label: '10% de Desconto', kind: 'discount_percent', value: 10 },
  { id: 'demo-slot-3', sort_order: 2, label: '15% de Desconto', kind: 'discount_percent', value: 15 },
  { id: 'demo-slot-4', sort_order: 3, label: 'Brinde Surpresa', kind: 'gift', value: 0 },
  { id: 'demo-slot-5', sort_order: 4, label: 'Tente de Novo', kind: 'try_again', value: 0 }
];

export function isClubDemoSlug(slug: string): boolean {
  return slug === 'estetica-lumina' || isDemoSlug(slug);
}

export function getDemoClubStore(slug: string): PublicClubStoreDTO | null {
  if (slug === 'estetica-lumina') {
    return {
      demo: true,
      tenant: {
        id: '00000000-0000-0000-0000-000000000099',
        slug: 'estetica-lumina',
        name: 'Studio Lumina Estética Avançada',
        nicho: 'Estética & Beleza',
        logo_url: '/logos/konnexy-logo.svg',
        primary_color: '#00C8FF',
        whatsapp_feedback: null
      },
      settings: {
        is_active: true,
        stamp_goal: 10,
        stamp_prize: '1 Limpeza de Pele Profunda Grátis',
        welcome_text: 'Aproxime seu celular a cada visita, acumule 10 carimbos e gire a roleta!',
        require_whatsapp_code: false,
        require_pin: true
      },
      slots: DEMO_WHEEL_SLOTS
    };
  }

  const demoTenant = getDemoTenant(slug);
  if (!demoTenant) return null;

  return {
    demo: true,
    tenant: {
      id: demoTenant.tenant.id,
      slug: demoTenant.tenant.slug,
      name: demoTenant.tenant.name,
      nicho: demoTenant.tenant.nicho,
      logo_url: demoTenant.tenant.logo_url,
      primary_color: demoTenant.tenant.primary_color,
      whatsapp_feedback: null
    },
    settings: {
      is_active: true,
      stamp_goal: 10,
      stamp_prize: '1 Serviço ou Brinde Especial Grátis',
      welcome_text: 'Acumule carimbos a cada visita e gire a roleta de prêmios!',
      require_whatsapp_code: false,
      require_pin: true
    },
    slots: DEMO_WHEEL_SLOTS
  };
}
