import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireOwnedTenant } from '@/lib/tenants';
import { query } from '@/lib/db';
import { AccessError } from '@/lib/auth/session';
import { assertSameOrigin, apiError } from '@/lib/api';

export async function POST(req:NextRequest,context:{params:Promise<{id:string}>}) {
  try {
    assertSameOrigin(req);
    const id = z.string().uuid().parse((await context.params).id);
    await requireOwnedTenant(id);
    if (Number(req.headers.get('content-length')||0)>4_200_000)
      throw new AccessError(413,'Use um arquivo de até 4 MB.');
    const form = await req.formData(), file=form.get('file');
    if (!(file instanceof File) || file.size>4_000_000 || file.size===0)
      throw new AccessError(400,'Use um arquivo de até 4 MB.');
    const bytes=new Uint8Array(await file.arrayBuffer());
    const jpg=bytes[0]===255 && bytes[1]===216 && bytes[2]===255;
    const png=bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10';
    const webp=new TextDecoder().decode(bytes.slice(0,4))==='RIFF' &&
      new TextDecoder().decode(bytes.slice(8,12))==='WEBP';
    const pdf=file.type==='application/pdf' && new TextDecoder().decode(bytes.slice(0,5))==='%PDF-';
    if (!jpg && !png && !webp && !pdf) throw new AccessError(400,'Use JPG, PNG, WebP ou PDF.');
    const mime=pdf?'application/pdf':jpg?'image/jpeg':png?'image/png':'image/webp';
    const idBytes=Buffer.from(bytes).toString('base64');
    const records=await query<{id:string}>(
      'INSERT INTO public.tenant_assets(tenant_id,mime,bytes) VALUES($1::uuid,$2,decode($3, '+ "'base64'"+')) RETURNING id',
      [id,mime,idBytes]
    );
    return NextResponse.json({url:'/api/tenant-assets/'+records[0].id});
  } catch(error) {return apiError(error);}
}
