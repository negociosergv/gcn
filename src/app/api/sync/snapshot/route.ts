import { syncAuthorized, syncTokenConfigured, json } from "@/lib/auth";
import { readJsonLimited } from "@/lib/http";
import { looksLikeSeed, saveSnapshot } from "@/lib/store";
import { validateSnapshot } from "@/lib/validate-snapshot";
import { normalizeBundle } from "@/lib/v7-live";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!syncTokenConfigured()) {
    return json({ error: "La sincronización aún no está configurada." }, 503);
  }
  if (!(await syncAuthorized(request))) {
    return json({ error: "No autorizado." }, 401);
  }

  const parsed = await readJsonLimited(request, 12_000_000);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);

  const body = parsed.value;
  const record = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  const wrapped = Boolean(record && ("payload" in record || "snapshot" in record));
  const payload = record && "snapshot" in record ? record.snapshot : record && "payload" in record ? record.payload : body;
  if (!looksLikeSeed(payload)) {
    return json({ error: "El snapshot no tiene el formato v7 esperado." }, 400);
  }
  if ((payload as { version?: string }).version === "v7") {
    const errors = validateSnapshot(payload);
    if (errors.length) return json({ error: "El snapshot no pasó los candados de validación.", detalles: errors }, 400);
  }

  const bundleSource =
    record && "bundle" in record
      ? record.bundle
      : payload && typeof payload === "object"
        ? ((payload as { bundle?: unknown; v7_bundle?: unknown; _v7_bundle?: unknown }).bundle
          ?? (payload as { v7_bundle?: unknown }).v7_bundle
          ?? (payload as { _v7_bundle?: unknown })._v7_bundle)
        : undefined;
  let bundle: Record<string, unknown> | null = null;
  if (bundleSource !== undefined) {
    bundle = normalizeBundle(bundleSource);
    if (!bundle) return json({ error: "El bundle v7 no tiene el formato esperado." }, 400);
  }
  const compact = record?.data_compact ?? record?.dataCompact;
  if (compact !== undefined) {
    if (!compact || typeof compact !== "object" || Array.isArray(compact) || !Array.isArray((compact as { events?: unknown }).events)) {
      return json({ error: "data_compact no tiene el formato esperado." }, 400);
    }
    bundle = { ...(bundle ?? {}), data: compact };
  }

  const origen =
    body && typeof body === "object" && typeof (body as { origen?: unknown }).origen === "string"
      ? String((body as { origen: string }).origen).slice(0, 80)
      : "sincronizacion";
  const saved = await saveSnapshot(payload, origen || "sincronizacion", bundle);
  return json({
    ok: true,
    id: saved.id,
    syncedAt: saved.recibido_en,
    version: (payload as { version?: string }).version ?? null,
    hasBundle: Boolean(bundle?.data),
  });
}
