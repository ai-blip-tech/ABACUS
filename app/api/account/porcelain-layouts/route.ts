import { requireTenantUser } from "@/lib/auth";
import { database } from "@/lib/server-runtime";
import { isSameOrigin } from "@/lib/measured-plan/request-origin";

async function library(request: Request) {
  const user = await requireTenantUser(request);
  if (user) await database.prepare(`CREATE TABLE IF NOT EXISTS porcelain_layouts (
    tenant_id TEXT NOT NULL, user_id TEXT NOT NULL, id TEXT NOT NULL,
    name TEXT NOT NULL, updated_at TEXT NOT NULL, snapshot TEXT NOT NULL,
    PRIMARY KEY (tenant_id, user_id, id))`).run();
  return user;
}
const reply = (value: unknown, status = 200) => Response.json(value, {status, headers: {"Cache-Control":"private, no-store"}});

export async function GET(request: Request) {
  const user = await library(request);
  if (!user) return reply({error:"Требуется вход."},401);
  const id = new URL(request.url).searchParams.get("id");
  if (id) {
    const row = await database.prepare("SELECT id,name,snapshot FROM porcelain_layouts WHERE tenant_id=? AND user_id=? AND id=?")
      .bind(user.tenantId,user.id,id).first<{id:string;name:string;snapshot:string}>();
    return row ? reply({id:row.id,name:row.name,...JSON.parse(row.snapshot)}) : reply({error:"Планировка не найдена."},404);
  }
  const rows = await database.prepare("SELECT id,name,updated_at AS updated FROM porcelain_layouts WHERE tenant_id=? AND user_id=? ORDER BY updated_at DESC")
    .bind(user.tenantId,user.id).all();
  return reply(rows.results);
}

export async function PUT(request: Request) {
  if (!isSameOrigin(request)) return reply({error:"Недопустимый источник."},403);
  const user = await library(request);
  if (!user) return reply({error:"Требуется вход."},401);
  const body = await request.json().catch(()=>null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 120 || typeof body.id !== "string" || body.id.length > 128 || !body.id ||
      body.plan?.source?.hash !== body.id || !Array.isArray(body.plan?.walls) || !body.layout?.rooms?.length || !Array.isArray(body.layout.rooms))
    return reply({error:"Проверьте название и данные планировки."},400);
  const updated = new Date().toISOString();
  await database.prepare(`INSERT INTO porcelain_layouts(tenant_id,user_id,id,name,updated_at,snapshot)
    VALUES(?,?,?,?,?,?) ON CONFLICT(tenant_id,user_id,id) DO UPDATE SET
    name=excluded.name,updated_at=excluded.updated_at,snapshot=excluded.snapshot`)
    .bind(user.tenantId,user.id,body.id,name,updated,JSON.stringify({plan:body.plan,layout:body.layout})).run();
  return reply({id:body.id,name,updated});
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return reply({error:"Недопустимый источник."},403);
  const user = await library(request);
  if (!user) return reply({error:"Требуется вход."},401);
  const id = new URL(request.url).searchParams.get("id");
  if (!id || id.length > 128) return reply({error:"Не указана планировка."},400);
  await database.prepare("DELETE FROM porcelain_layouts WHERE tenant_id=? AND user_id=? AND id=?")
    .bind(user.tenantId,user.id,id).run();
  return new Response(null,{status:204});
}
