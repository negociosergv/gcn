import { json } from "@/lib/auth";
import {
  clearLoginFailures,
  createSessionCookie,
  loginBlocked,
  passwordConfigured,
  passwordMatches,
  recordLoginFailure,
} from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!passwordConfigured()) {
    return json({ error: "El acceso al tablero aún no está configurado." }, 503);
  }
  if (loginBlocked(request)) {
    return json({ error: "Demasiados intentos. Espera unos minutos." }, 429);
  }

  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > 4_000) return json({ error: "La solicitud es demasiado grande." }, 413);

  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password : "";
  if (!passwordMatches(password)) {
    recordLoginFailure(request);
    return json({ error: "La contraseña no es correcta." }, 401);
  }

  clearLoginFailures(request);
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      "content-type": "application/json",
      "cache-control": "private, no-store",
      "set-cookie": await createSessionCookie(),
    },
  });
}
