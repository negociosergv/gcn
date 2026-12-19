import { requireViewer, syncAuthorized, syncTokenConfigured, json } from "@/lib/auth";
import { createOptimizacion, listOptimizaciones } from "@/lib/store";
import { parseOptimizacion } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  return json({ optimizaciones: await listOptimizaciones() });
}

export async function POST(request: Request) {
  if (!syncTokenConfigured()) {
    return json({ error: "El token de sincronización aún no está configurado." }, 503);
  }
  if (!syncAuthorized(request)) {
    return json({ error: "No autorizado." }, 401);
  }
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > 200_000) return json({ error: "El cuerpo es demasiado grande." }, 413);

  const body = await request.json().catch(() => null);
  const payload = parseOptimizacion(body);
  if (!payload) {
    return json({ error: "La propuesta no tiene el formato esperado." }, 400);
  }
  await createOptimizacion(payload);
  return json({ ok: true, id: payload.id }, 201);
}
