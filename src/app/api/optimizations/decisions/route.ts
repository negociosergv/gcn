import { requireViewer, syncAuthorized, syncTokenConfigured, json } from "@/lib/auth";
import { formatLima } from "@/lib/lima";
import { listDecisiones, listOptimizaciones, recordDecision } from "@/lib/store";
import { cleanText, isAccion, isDirector } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (syncAuthorized(request)) {
    const rows = await listDecisiones();
    return json({
      decisiones: rows.map((row) => ({
        id: row.id,
        optimizacionId: row.optimizacion_id,
        director: row.director,
        accion: row.accion,
        opcion: row.opcion,
        comentario: row.comentario,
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

  const identity = await requireViewer(request);
  if (identity instanceof Response) {
    if (request.headers.get("authorization") || request.headers.get("x-gcn-sync-token")) {
      return json({ error: "No autorizado." }, 401);
    }
    return identity;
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
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const optimizacionId = cleanText(body?.optimizacionId, 80);
  const director = body?.director;
  const accion = body?.accion;
  const opcion = cleanText(body?.opcion, 1).toUpperCase();
  const comentario = cleanText(body?.comentario, 800) || null;

  if (!optimizacionId || !isDirector(director) || !isAccion(accion)) {
    return json({ error: "Indica la propuesta, el director y la decisión." }, 400);
  }
  if (accion !== "descartar" && opcion !== "A" && opcion !== "B" && opcion !== "C") {
    return json({ error: "Elige la opción A, B o C." }, 400);
  }

  const saved = await recordDecision({
    optimizacionId,
    director,
    accion,
    opcion: accion === "descartar" && !opcion ? null : opcion || null,
    comentario,
  });
  if (!saved) return json({ error: "No se encontró esa propuesta." }, 404);

  return json({
    ok: true,
    decision: {
      id: saved.id,
      creadoEn: saved.creado_en,
      creadoEnLima: formatLima(saved.creado_en),
    },
    optimizaciones: await listOptimizaciones(),
  });
}
