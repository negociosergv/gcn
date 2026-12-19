import { syncAuthorized, syncTokenConfigured, json } from "@/lib/auth";
import { looksLikeSeed, saveSnapshot } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!syncTokenConfigured()) {
    return json({ error: "El token de sincronización aún no está configurado." }, 503);
  }
  if (!syncAuthorized(request)) {
    return json({ error: "No autorizado." }, 401);
  }
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > 1_500_000) return json({ error: "El snapshot es demasiado grande." }, 413);

  const body = await request.json().catch(() => null);
  const payload = body && typeof body === "object" && "payload" in body ? (body as { payload: unknown }).payload : body;
  if (!looksLikeSeed(payload)) {
    return json({ error: "El snapshot debe incluir meta, pazos de Lima y Arequipa, y Marketing 3.0." }, 400);
  }
  const origen = typeof (body as { origen?: unknown })?.origen === "string" ? String((body as { origen: string }).origen).slice(0, 80) : "sincronizacion";
  await saveSnapshot(payload, origen || "sincronizacion");
  return json({ ok: true });
}
