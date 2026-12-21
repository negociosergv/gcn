type SerieRow = {
  fecha?: unknown;
  PEN?: { gasto?: unknown };
  USD?: { gasto?: unknown };
};

export function validateSnapshot(snapshot: unknown): string[] {
  const errors: string[] = [];
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) return ["El snapshot no es un objeto."];
  const snap = snapshot as Record<string, unknown>;
  if (snap.version !== "v7") errors.push("La versión del snapshot debe ser v7.");
  if (snap.generado != null && typeof snap.generado !== "string") errors.push("generado debe ser texto.");

  for (const key of ["meta_ads", "pazos", "monday", "metricas_financieras"] as const) {
    if (!snap[key] || typeof snap[key] !== "object" || Array.isArray(snap[key])) errors.push(`Falta el bloque ${key}.`);
  }
  if (!Array.isArray(snap.pipeline_propiedades) || snap.pipeline_propiedades.length < 1) {
    errors.push("pipeline_propiedades debe ser una lista con al menos una propiedad.");
  } else {
    const missing = snap.pipeline_propiedades.some((row) => {
      if (!row || typeof row !== "object") return true;
      return ["total_leads", "visitas", "reservado", "cerrado"].some((key) => !(key in (row as Record<string, unknown>)));
    });
    if (missing) errors.push("Cada propiedad del pipeline necesita total_leads, visitas, reservado y cerrado.");
  }
  if (!Array.isArray(snap.decisiones_v3)) errors.push("decisiones_v3 debe ser una lista.");
  if (!Array.isArray(snap.equipo_humano)) errors.push("equipo_humano debe ser una lista.");

  const fin = snap.metricas_financieras as { periodos?: Record<string, Record<string, unknown>> } | undefined;
  const periodos = fin?.periodos;
  if (!periodos || typeof periodos !== "object") {
    errors.push("metricas_financieras.periodos es obligatorio.");
  } else {
    for (const [name, periodo] of Object.entries(periodos)) {
      if (!periodo || typeof periodo !== "object") {
        errors.push(`El periodo ${name} no es un objeto.`);
        continue;
      }
      for (const field of ["ventas_count", "alquileres_count"] as const) {
        const value = periodo[field];
        if (value != null && (typeof value !== "number" || !Number.isFinite(value) || value < 0)) {
          errors.push(`${name}.${field} debe ser un número mayor o igual a 0.`);
        }
      }
      for (const field of ["desde", "hasta"] as const) {
        const value = periodo[field];
        if (value != null && (typeof value !== "string" || !isIsoDate(value))) {
          errors.push(`${name}.${field} debe ser una fecha YYYY-MM-DD.`);
        }
      }
    }
  }

  const meta = snap.meta_ads as { serie_diaria_completa?: unknown; cuentas?: unknown } | undefined;
  const serie = Array.isArray(meta?.serie_diaria_completa) ? (meta.serie_diaria_completa as SerieRow[]) : null;
  if (!serie || serie.length < 1) {
    errors.push("La serie diaria de Meta Ads debe tener al menos un día.");
  } else {
    const today = limaToday();
    let previous = "";
    for (const row of serie) {
      if (!row || typeof row !== "object" || typeof row.fecha !== "string" || !isIsoDate(row.fecha)) {
        errors.push("Cada día de la serie de Meta Ads necesita una fecha YYYY-MM-DD.");
        break;
      }
      if (row.fecha > today) errors.push("La serie diaria de Meta Ads no puede pasar de la fecha actual en Lima.");
      if (previous && row.fecha <= previous) errors.push("La serie diaria de Meta Ads debe estar ordenada y sin fechas repetidas.");
      previous = row.fecha;
      for (const moneda of ["PEN", "USD"] as const) {
        const gasto = row[moneda]?.gasto;
        if (typeof gasto !== "number" || !Number.isFinite(gasto)) {
          errors.push(`Cada día de la serie necesita el gasto ${moneda}.`);
          break;
        }
      }
    }
    if (Array.isArray(meta?.cuentas)) {
      for (const cuenta of meta.cuentas as Array<{ moneda?: string; periodos?: Record<string, { inversion?: unknown }> }>) {
        if (!cuenta || (cuenta.moneda !== "PEN" && cuenta.moneda !== "USD")) {
          errors.push("Cada cuenta de Meta Ads debe indicar moneda PEN o USD.");
          continue;
        }
        const moneda = cuenta.moneda;
        checkPeriodSum(errors, serie, moneda, cuenta.periodos?.nov, previousMonth(serie[serie.length - 1]?.fecha), "noviembre");
        checkPeriodSum(errors, serie, moneda, cuenta.periodos?.mes, monthOf(serie[serie.length - 1]?.fecha), "el mes del corte");
      }
    }
  }

  return errors;
}

function checkPeriodSum(
  errors: string[],
  serie: SerieRow[],
  moneda: "PEN" | "USD",
  periodo: { inversion?: unknown } | undefined,
  month: string,
  label: string,
) {
  if (!periodo || typeof periodo.inversion !== "number" || !month) return;
  const sum = round2(serie.filter((row) => typeof row.fecha === "string" && row.fecha.startsWith(month)).reduce((total, row) => total + Number(row[moneda]?.gasto || 0), 0));
  if (Math.abs(sum - periodo.inversion) >= 0.02) errors.push(`La suma diaria de Meta ${moneda} no coincide con ${label}.`);
}

function limaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function monthOf(fecha: unknown) {
  return typeof fecha === "string" && isIsoDate(fecha) ? fecha.slice(0, 7) : "";
}

function previousMonth(fecha: unknown) {
  if (typeof fecha !== "string" || !isIsoDate(fecha)) return "";
  const date = new Date(`${fecha.slice(0, 7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - 1);
  return date.toISOString().slice(0, 7);
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}
