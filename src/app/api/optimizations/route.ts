import { requireViewer, syncAuthorized, syncTokenConfigured, json } from "@/lib/auth";
import { readJsonLimited } from "@/lib/http";
import { createOptimizacion, listOptimizaciones } from "@/lib/store";
import { parseOptimizacion } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const access = await requireViewer(request);
  if (access instanceof Response) return access;
  return json({ optimizaciones: await listOptimizaciones() });
}

export async function POST(request: Request) {
  if (!syncTokenConfigured()) {
    return json({ error: "El token de sincronización aún no está configurado." }, 503);
  }
  if (!(await syncAuthorized(request))) {
    return json({ error: "No autorizado." }, 401);
  }
  const parsed = await readJsonLimited(request, 200_000);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  const payload = parseOptimizacion(parsed.value);
  if (!payload) {
    return json({ error: "La propuesta no tiene el formato esperado." }, 400);
  }
  await createOptimizacion(payload);
  return json({ ok: true, id: payload.id }, 201);
}
