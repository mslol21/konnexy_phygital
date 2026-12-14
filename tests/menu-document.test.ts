import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { moduleSchema } from '@/lib/schemas/tenant';
import { POST } from '@/app/api/manage/tenants/[id]/pdf/route';
import { GET } from '@/app/api/tenant-assets/[assetId]/route';

vi.mock('@neondatabase/auth/next/server', () => ({createNeonAuth: vi.fn()}));
const mocks = vi.hoisted(() => ({ query: vi.fn(), requireOwnedTenant: vi.fn() }));
vi.mock('@/lib/db', () => ({query: mocks.query}));
vi.mock('@/lib/tenants', () => ({requireOwnedTenant: mocks.requireOwnedTenant}));
const id = 'aa6f3015-52cc-4890-9512-95324d723433';
const module = {module_type:'cardapio_link', is_active:true, order_index:1};

it('preserves the external destination and accepts uppercase HTTPS', () => {
  const url = 'HTTPS://www.konnexy.com.br/massami';
  expect(moduleSchema.parse({...module,config_data:{url}}).config_data).toMatchObject({url:'https://www.konnexy.com.br/massami'});
  expect(moduleSchema.safeParse({...module,config_data:{mode:'external',url:'/api/tenant-assets/'+id}}).success).toBe(false);
});

it('uploads a PDF, serves it after publication and hides it after deactivation', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE tenants(id uuid primary key,is_active boolean,status text);
      CREATE TABLE tenant_assets(id uuid primary key default gen_random_uuid(),tenant_id uuid,mime text CONSTRAINT tenant_assets_mime_check CHECK(mime IN ('image/jpeg','image/png','image/webp')),bytes bytea);
      CREATE TABLE tenant_modules(tenant_id uuid,is_active boolean,module_type text,config_data jsonb);
      INSERT INTO tenants VALUES ('${id}',true,'active')`);
    await db.exec(readFileSync('neon/migrations/20261214_menu_pdf.sql','utf8'));
    mocks.query.mockImplementation(async (sql,args)=>(await db.query(sql,args)).rows);
    const upload = (content:string) => {
      const form = new FormData();
      form.set('file',new File([content],'cardapio.pdf',{type:'application/pdf'}));
      return POST(new NextRequest('https://tag.example/upload',{method:'POST',headers:{origin:'https://tag.example'},body:form}),{params:Promise.resolve({id})});
    };
    expect((await upload('not a pdf')).status).toBe(400);
    const content='%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n';
    const response=await upload(content);
    expect(response.status).toBe(200);
    expect(mocks.requireOwnedTenant).toHaveBeenCalledWith(id);
    const {url}=await response.json();
    const config=moduleSchema.parse({...module,config_data:{url,mode:'pdf'}}).config_data;
    const read=()=>GET(new NextRequest('https://tag.example'+url),{params:Promise.resolve({assetId:url.split('/').pop()})});
    expect((await read()).status).toBe(404);
    await db.query("INSERT INTO tenant_modules VALUES ($1,true,'cardapio_link',$2)",[id,JSON.stringify(config)]);
    const published=await read();
    expect(published.headers.get('content-type')).toBe('application/pdf');
    expect(await published.text()).toBe(content);
    await db.exec('UPDATE tenant_modules SET is_active=false');
    expect((await read()).status).toBe(404);
  } finally { await db.close(); }
});
