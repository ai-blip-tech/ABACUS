import { isProtectedLegacyAdmin, regionalAuthApplies, regionalBrowserSession } from "@/lib/regional-cutover";
import { changePassword, currentUser } from "@/lib/auth";

export async function PATCH(request: Request) {
  if (regionalBrowserSession(request)) {
    return Response.json({ error: "Сохраните данные через региональный сервис Room Design." }, { status: 403 });
  }
  const user = await currentUser(request);
  if (!user) return Response.json({ error: "Войдите в аккаунт." }, { status: 401 });
  if (regionalAuthApplies(request) && (user.role !== "admin" || !isProtectedLegacyAdmin(user.email))) {
    return Response.json({ error: "Откройте профиль через новый аккаунт Room Design." }, { status: 403 });
  }
  try {
    const body = await request.json() as { currentPassword?: string; newPassword?: string };
    await changePassword(user, body.currentPassword || "", body.newPassword || "");
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Не удалось изменить пароль." }, { status: 400 });
  }
}
