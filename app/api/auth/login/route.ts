import { isProtectedLegacyAdmin, regionalCutoverApplies } from "@/lib/regional-cutover";
import { createSession, sessionCookie, verifyPasswordLogin } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { email?: string; password?: string };
    if (regionalCutoverApplies(request) && (typeof body.email !== "string" || !isProtectedLegacyAdmin(body.email))) {
      return Response.json({ error: "Войдите через новую форму Room Design." }, { status: 403 });
    }
    const { user, verifiedHash } = await verifyPasswordLogin(request, body.email || "", body.password || "");
    if (regionalCutoverApplies(request) && user.role !== "admin") {
      return Response.json({ error: "Вход недоступен." }, { status: 403 });
    }
    const token = await createSession(user, verifiedHash);
    return Response.json({ user }, { headers: { "Set-Cookie": sessionCookie(token) } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Не удалось войти." }, { status: 401 });
  }
}
