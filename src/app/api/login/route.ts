import { json } from "@/lib/auth";
import { readJsonLimited } from "@/lib/http";
import {
  clearLoginFailures,
  createSessionCookie,
  loginBlocked,
  loginGateCookie,
  loginGateId,
  passwordConfigured,
  passwordMatches,
  recordLoginFailure,
} from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!passwordConfigured()) {
    return json({ error: "El acceso al tablero aún no está configurado." }, 503);
  }

  const gate = loginGateId(request);
  if (await loginBlocked(gate.id)) {
    return json({ error: "Demasiados intentos. Espera unos minutos." }, 429);
  }

  const parsed = await readJsonLimited(request, 4_000);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);

  const body = parsed.value && typeof parsed.value === "object" ? (parsed.value as { password?: unknown }) : null;
  const password = typeof body?.password === "string" ? body.password : "";
  if (!passwordMatches(password)) {
    await recordLoginFailure(gate.id);
    const response = json({ error: "La contraseña no es correcta." }, 401);
    if (gate.created) response.headers.append("set-cookie", loginGateCookie(gate.id));
    return response;
  }

  await clearLoginFailures(gate.id);
  const headers = new Headers({
    "content-type": "application/json",
    "cache-control": "private, no-store",
  });
  headers.append("set-cookie", await createSessionCookie());
  headers.append("set-cookie", loginGateCookie(gate.id));
  return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
}
