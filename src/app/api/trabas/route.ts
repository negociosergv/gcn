import { requireViewer, json } from "@/lib/auth";
import { listTrabas, resolveTraba } from "@/lib/store";
import { cleanText, isDirector } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  return json({ trabas: await listTrabas() });
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = cleanText(body?.id, 80);
  const director = body?.director;
  const comentario = cleanText(body?.comentario, 500) || null;
  if (!id || !isDirector(director)) {
    return json({ error: "Indica la traba y el director que la marca como resuelta." }, 400);
  }
  const ok = await resolveTraba(id, director, comentario);
  if (!ok) return json({ error: "No se encontró esa traba." }, 404);
  return json({ ok: true, trabas: await listTrabas() });
}
