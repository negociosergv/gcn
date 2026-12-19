import compact from "@/data/v7/data.json";

type Compact = {
  leads: Array<Array<number | string>>;
  caps: Array<Array<number | string>>;
  events: Array<Array<number | string>>;
};

const data = compact as Compact;

export function validateSnapshot(snapshot: unknown): string[] {
  const errors: string[] = [];
  if (!snapshot || typeof snapshot !== "object") return ["El snapshot no es un objeto."];
  const snap = snapshot as Record<string, unknown>;
  if (snap.version !== "v7") errors.push("La versión del snapshot debe ser v7.");

  for (const [label, rows] of [
    ["leads", data.leads],
    ["caps", data.caps],
    ["events", data.events],
  ] as const) {
    const lima = rows.filter((row) => row[1] === 0).length;
    const aqp = rows.filter((row) => row[1] === 1).length;
    if (lima + aqp !== rows.length) errors.push(`Suma de sedes inválida en ${label}.`);
  }

  const fin = snap.metricas_financieras as { periodos?: Record<string, Record<string, number>> } | undefined;
  const mes = fin?.periodos?.mes;
  const nov = fin?.periodos?.nov;
  if (!mes || mes.ventas_count !== 0 || mes.alquileres_count !== 1) errors.push("Ventas y alquileres de diciembre no están separados.");
  if (!nov || nov.ventas_count !== 32 || nov.alquileres_count !== 6) errors.push("Ventas y alquileres de noviembre no están separados.");
  if (!mes || mes.visitas_realizadas < 50 || mes.visitas_realizadas > 150 || mes.visitas_solicitadas <= 100) {
    errors.push("Las visitas realizadas no están separadas de las solicitudes.");
  }

  const meta = snap.meta_ads as {
    serie_diaria_completa?: Array<{ fecha: string; PEN: { gasto: number }; USD: { gasto: number } }>;
    cuentas?: Array<{ moneda: string; periodos: Record<string, { inversion: number }> }>;
  } | undefined;
  const serie = meta?.serie_diaria_completa ?? [];
  if (serie.length !== 49 || serie[0]?.fecha !== "2026-11-01" || serie[serie.length - 1]?.fecha !== "2026-12-19") {
    errors.push("La serie diaria de Meta Ads no cubre del 1 de noviembre al 19 de diciembre.");
  }
  for (const moneda of ["PEN", "USD"] as const) {
    const cuenta = meta?.cuentas?.find((item) => item.moneda === moneda);
    const novSum = round2(serie.filter((row) => row.fecha.startsWith("2026-11")).reduce((sum, row) => sum + row[moneda].gasto, 0));
    const decSum = round2(serie.filter((row) => row.fecha.startsWith("2026-12")).reduce((sum, row) => sum + row[moneda].gasto, 0));
    if (!cuenta || Math.abs(novSum - cuenta.periodos.nov.inversion) >= 0.02) errors.push(`La suma diaria de Meta ${moneda} no coincide con noviembre.`);
    if (!cuenta || Math.abs(decSum - cuenta.periodos.mes.inversion) >= 0.02) errors.push(`La suma diaria de Meta ${moneda} no coincide con diciembre.`);
  }

  const pipeline = Array.isArray(snap.pipeline_propiedades) ? snap.pipeline_propiedades as Array<Record<string, unknown>> : [];
  const badVoucher = pipeline.filter((row) => {
    const voucher = (row.etapas as { voucher?: { estado?: string; detalle?: string } } | undefined)?.voucher;
    const detalle = (voucher?.detalle || "").toLowerCase();
    return voucher?.estado === "ok" && (detalle.includes("sin voucher") || detalle.includes("pendiente"));
  });
  if (badVoucher.length) errors.push("Hay checks de voucher marcados como ok sin respaldo.");
  const badPortales = pipeline.filter((row) => {
    const portales = ((row.etapas as { portales?: Record<string, unknown> } | undefined)?.portales) ?? {};
    return ["A", "M", "adondevivir", "marketplace"].some((key) => key in portales);
  });
  if (badPortales.length) errors.push("El pipeline incluye portales distintos de U y P.");
  if (pipeline.length !== 108 || pipeline.some((row) => ["total_leads", "visitas", "reservado", "cerrado"].some((key) => !(key in row)))) {
    errors.push("El pipeline no tiene las 108 propiedades con columnas comerciales.");
  }

  const equipo = Array.isArray(snap.equipo_humano) ? snap.equipo_humano as Array<{ id?: string; tareas?: unknown[] }> : [];
  const eduardo = equipo.find((item) => item.id === "eduardo");
  if (!eduardo || (eduardo.tareas?.length ?? 0) < 20) errors.push("Eduardo García no tiene sus tareas reales en Equipo.");

  const raw = JSON.stringify(snap);
  const forbidden: Array<[RegExp, string]> = [
    [/\bkelly\b/i, "Kelly"],
    [/\brichi\b/i, "Richi"],
    [/\bpato\b/i, "Pato"],
    [/\bpatricia\b/i, "Patricia"],
    [/\brafael\b/i, "Rafael"],
    [/mayra holgu/i, "Mayra Holguín"],
    [/\bgloria\b/i, "Gloria"],
    [/\bslack\b/i, "Slack"],
    [/aldo se va|salida de aldo|reemplaza a aldo/i, "salida de Aldo"],
  ];
  for (const [pattern, name] of forbidden) {
    if (pattern.test(raw)) errors.push(`El snapshot menciona ${name}.`);
  }
  return errors;
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}
