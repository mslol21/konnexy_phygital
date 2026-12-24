-- ============================================================================
-- KONNEXY TAG - SEED OPCIONAL: CLUBE KONNEXY (LOJA DE ESTÉTICA DE EXEMPLO)
-- Execute manualmente após aplicar todas as migrations em supabase/migrations/
-- ============================================================================

BEGIN;

INSERT INTO public.tenants (
    slug,
    name,
    nicho,
    bio,
    primary_color,
    background_theme,
    whatsapp_feedback,
    status,
    plan_tier,
    mrr_cents,
    is_active,
    is_demo
)
VALUES (
    'estetica-lumina',
    'Studio Lumina Estética Avançada',
    'Estética & Beleza',
    'Tratamentos faciais, spa e bem-estar com clube de fidelidade e roleta de prêmios.',
    '#00C8FF',
    'dark',
    '5511998765432',
    'active',
    'pro',
    1490,
    true,
    false
)
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    nicho = EXCLUDED.nicho,
    bio = EXCLUDED.bio,
    primary_color = EXCLUDED.primary_color,
    whatsapp_feedback = EXCLUDED.whatsapp_feedback,
    status = 'active',
    is_active = true;

-- Ativa o Clube Konnexy e personaliza meta/prêmio da clínica de estética
UPDATE public.club_settings cs
SET
    is_active = true,
    stamp_goal = 10,
    stamp_prize = '1 Limpeza de Pele Profunda Grátis',
    welcome_text = 'Aproxime seu celular a cada visita, acumule 10 carimbos e gire a roleta!'
FROM public.tenants t
WHERE cs.tenant_id = t.id
  AND t.slug = 'estetica-lumina';

-- Garante os 5 slots padrão da roleta para estetica-lumina
DELETE FROM public.club_wheel_slots s
USING public.tenants t
WHERE s.tenant_id = t.id
  AND t.slug = 'estetica-lumina';

INSERT INTO public.club_wheel_slots (tenant_id, sort_order, label, kind, value, weight, is_active)
SELECT t.id, v.sort_order, v.label, v.kind, v.value, v.weight, true
FROM public.tenants t
CROSS JOIN (
    VALUES
        (0, '5% de Desconto', 'discount_percent', 5, 30),
        (1, '10% de Desconto', 'discount_percent', 10, 20),
        (2, '15% de Desconto', 'discount_percent', 15, 10),
        (3, 'Brinde Surpresa', 'gift', 0, 15),
        (4, 'Tente de Novo', 'try_again', 0, 25)
) AS v(sort_order, label, kind, value, weight)
WHERE t.slug = 'estetica-lumina';

COMMIT;
