import { requireViewer, syncAuthorized, syncTokenConfigured, json } from "@/lib/auth";
import { readJsonLimited } from "@/lib/http";
import { formatLima } from "@/lib/lima";
import { listDecisiones, listOptimizaciones, recordDecision, reopenOptimizacion } from "@/lib/store";
import { cleanText, isDirector } from "@/lib/validate";

export const dynamic = "force-dynamic";

const ALLOWED = new Set([
  "optimizacionId",
  "id",
  "director",
  "accion",
  "status",
  "opcion",
  "selectedOption",
  "comentario",
  "customDecision",
  "custom_decision",
]);

export async function GET(request: Request) {
  if (await syncAuthorized(request)) {
    const rows = await listDecisiones();
    return json({
      decisiones: rows.map((row) => ({
        id: row.id,
        optimizacionId: row.optimizacion_id,
        director: row.director,
        accion: row.accion,
        opcion: row.opcion,
        selectedOption: row.opcion,
        comentario: row.comentario,
        customDecision: row.custom_decision,
        status: row.status,
        creadoEn: row.creado_en,
        creadoEnLima: formatLima(row.creado_en),
        estado: row.estado,
        propuesta: row.payload,
      })),
    });
  }

  if (!syncTokenConfigured() && request.headers.get("authorization")) {
    return json({ error: "El token de sincronización aún no está configurado." }, 503);
  }

  const access = await requireViewer(request);
  if (access instanceof Response) {
    if (request.headers.get("authorization") || request.headers.get("x-gcn-sync-token")) {
      return json({ error: "No autorizado." }, 401);
    }
    return access;
  }

  const optimizaciones = await listOptimizaciones();
  return json({
    decisiones: optimizaciones.flatMap((item) =>
      item.historial.map((decision) => ({
        ...decision,
        optimizacionId: item.id,
        propiedad: item.propiedad,
        creadoEnLima: formatLima(decision.creadoEn),
      })),
    ),
  });
}

export async function POST(request: Request) {
  const access = await requireViewer(request);
  if (access instanceof Response) return access;

  const parsed = await readJsonLimited(request, 8_000);
  if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
  if (!parsed.value || typeof parsed.value !== "object" || Array.isArray(parsed.value)) {
    return json({ error: "La decisión no tiene el formato esperado." }, 400);
  }
  const body = parsed.value as Record<string, unknown>;
  if (Object.keys(body).some((key) => !ALLOWED.has(key))) {
    return json({ error: "La decisión incluye campos no permitidos." }, 400);
  }

  const optimizacionId = cleanText(body.optimizacionId ?? body.id, 80);
  const director = body.director;
  const customDecision = cleanText(body.customDecision ?? body.custom_decision, 800) || null;
  const comentario = cleanText(body.comentario, 800) || null;
  const selected = cleanText(body.selectedOption ?? body.opcion, 1).toUpperCase();
  const statusRaw = cleanText(body.status, 20);
  const accionRaw = cleanText(body.accion, 20);

  let status: "approved" | "dismissed" | "reopen" | null = null;
  if (statusRaw === "approved" || accionRaw === "aprobar") status = "approved";
  if (statusRaw === "dismissed" || accionRaw === "descartar") status = "dismissed";
  if (statusRaw === "reopen" || accionRaw === "reabrir") status = "reopen";
  if (statusRaw && statusRaw !== "approved" && statusRaw !== "dismissed" && statusRaw !== "reopen") {
    return json({ error: "El estado debe ser approved, dismissed o reopen." }, 400);
  }
  if (accionRaw && accionRaw !== "aprobar" && accionRaw !== "descartar" && accionRaw !== "pedir_ajuste") {
    return json({ error: "La acción no es válida." }, 400);
  }

  if (!optimizacionId || !isDirector(director) || !status) {
    return json({ error: "Indica la propuesta, el director y si se aprueba o se descarta." }, 400);
  }
  if (status === "reopen") {
    const reopened = await reopenOptimizacion(optimizacionId);
    if (!reopened) return json({ error: "No se encontró esa propuesta." }, 404);
    return json({ ok: true, decisiones: await listOptimizaciones() });
  }
  if (status === "approved" && selected === "D" && !customDecision) {
    return json({ error: "Escribe la decisión personalizada de la opción D." }, 400);
  }
  if (status === "approved" && !customDecision && selected !== "A" && selected !== "B" && selected !== "C" && selected !== "D") {
    return json({ error: "Elige A, B, C o D, o escribe una decisión personalizada." }, 400);
  }
  if (selected && selected !== "A" && selected !== "B" && selected !== "C" && selected !== "D") {
    return json({ error: "La opción debe ser A, B, C o D." }, 400);
  }

  const saved = await recordDecision({
    optimizacionId,
    director,
    accion: status === "approved" ? "aprobar" : "descartar",
    opcion: selected === "D" ? "D" : customDecision ? null : selected || null,
    comentario,
    customDecision: selected === "D" || customDecision ? customDecision : null,
    status,
  });
  if (!saved) return json({ error: "No se encontró esa propuesta." }, 404);

  return json({
    ok: true,
    decision: {
      id: saved.id,
      creadoEn: saved.creado_en,
      creadoEnLima: formatLima(saved.creado_en),
      customDecision,
      selectedOption: customDecision ? null : selected || null,
      status,
    },
    decisiones: await listOptimizaciones(),
  });
}
