import { requireViewer, json } from "@/lib/auth";
import { companyFor, isPeriodo, isSede } from "@/lib/metrics";
import { currentSeed, listOptimizaciones, listTrabas } from "@/lib/store";
import { formatLima } from "@/lib/lima";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const url = new URL(request.url);
  const sedeParam = url.searchParams.get("sede");
  const periodoParam = url.searchParams.get("periodo");
  const sede = isSede(sedeParam) ? sedeParam : "todas";
  const periodo = isPeriodo(periodoParam) ? periodoParam : "mes";

  const current = await currentSeed();
  const company = companyFor(current.seed, sede);
  const trabas = await listTrabas();
  const optimizaciones = await listOptimizaciones();

  return json({
    sede,
    periodo,
    meta: current.seed.meta,
    origen: current.origen,
    actualizado: formatLima(current.recibidoEn),
    comercial: company,
    monday: current.seed.monday,
    trabas: trabas.filter((item) => sede === "todas" || item.sede === sede),
    optimizaciones: optimizaciones.filter((item) => sede === "todas" || item.sede === sede),
  });
}
