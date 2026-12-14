import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireOwnedTenant, listManagedTenants } from '@/lib/tenants';
import { query } from '@/lib/db';
import { AccessError } from '@/lib/auth/session';
import { assertSameOrigin, readJson, apiError } from '@/lib/api';
import { saveTenantSchema } from '@/lib/schemas/tenant';
import { menuAssetPath } from '@/lib/menu-document';
import { PLAN_LIMITS } from '@/lib/auth/rbac';

export async function PUT(req:NextRequest,context:{params:Promise<{id:string}>}) {
  try {
    assertSameOrigin(req);
    const id = z.string().uuid().parse((await context.params).id);
    const {user,role,tenant:current} = await requireOwnedTenant(id);
    const input = saveTenantSchema.parse(await readJson(req));
    const plan = role === 'super_admin' ? input.tenant.plan_tier || current.plan_tier || 'starter' : current.plan_tier || 'starter';
    const limits = PLAN_LIMITS[plan];
    const forbidden = input.modules.find(mod => mod.is_active && !limits.allowedModules.includes(mod.module_type));
    if (forbidden) throw new AccessError(403, 'O módulo ' + forbidden.module_type + ' não está disponível no plano contratado.');
    const modules = input.modules;
    if (modules.filter(m=>m.is_active).length > limits.maxActiveModules)
      throw new AccessError(400,'Quantidade de módulos excede o plano.');
    const menu = modules.find(mod => mod.module_type === 'cardapio_link');
    const assetId = menuAssetPath.exec(String(menu?.config_data && 'url' in menu.config_data ? menu.config_data.url : ''))?.[1];
    if (assetId) {
      const assets = await query("SELECT id FROM public.tenant_assets WHERE id=$1 AND tenant_id=$2 AND mime='application/pdf'", [assetId,id]);
      if (!assets.length) throw new AccessError(400, 'Selecione um PDF desta loja.');
    }
    const tenant = {
      ...input.tenant, status:role==='super_admin' ? input.tenant.status || current.status : current.status,
      plan_tier:plan,mrr_cents:role==='super_admin' && plan!==current.plan_tier ? limits.monthlyPriceCents : current.mrr_cents
    };
    await query('SELECT public.save_managed_tenant($1::uuid,$2::uuid,$3::jsonb,$4::jsonb) AS id',
      [user.id,id,JSON.stringify(tenant),JSON.stringify(modules)]);
    await query('UPDATE public.tenants SET background_theme=$1 WHERE id=$2::uuid', [input.tenant.background_theme || 'dark',id]);
    return NextResponse.json({records:await listManagedTenants()});
  } catch(error) {
    if (String(error).includes('23505') || String(error).includes('duplicate key'))
      return apiError(new AccessError(409,'Este endereço já está em uso.'));
    return apiError(error);
  }
}
