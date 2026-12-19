import { requireViewer, json } from "@/lib/auth";
import { formatLima } from "@/lib/lima";
import { currentSeed, listOptimizaciones } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const access = await requireViewer(request);
  if (access instanceof Response) return access;

  const current = await currentSeed();
  const decisiones = await listOptimizaciones();
  return json({
    ...current.seed,
    origen: current.origen,
    actualizado: formatLima(current.recibidoEn),
    decisiones,
  });
}
