import type { Company, MoneyBucket, Periodo, Sede, Seed } from "./types";

function addMaps(a: Record<string, number>, b: Record<string, number>) {
  const out: Record<string, number> = { ...a };
  for (const [key, value] of Object.entries(b)) out[key] = (out[key] ?? 0) + value;
  return out;
}

function addMoney(a: Record<string, MoneyBucket>, b: Record<string, MoneyBucket>) {
  const out: Record<string, MoneyBucket> = {};
  for (const source of [a, b]) {
    for (const [key, value] of Object.entries(source)) {
      const current = out[key] ?? { n: 0, suma: 0 };
      out[key] = { n: current.n + value.n, suma: current.suma + value.suma };
    }
  }
  return out;
}

function rate(part: number, total: number) {
  if (!total) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function mergeCompany(lima: Company, aqp: Company): Company {
  const periodos = ["mes", "ult7", "hoy"] as Periodo[];
  const captPeriodos = {} as Company["captaciones"]["periodos"];
  const calificados = {} as Company["calificados"];
  const leads = { SALE: {}, ACQUISITION: {} } as Company["leads"];

  for (const period of periodos) {
    captPeriodos[period] = {
      primeraEntradaCaptado:
        lima.captaciones.periodos[period].primeraEntradaCaptado +
        aqp.captaciones.periodos[period].primeraEntradaCaptado,
      primeraEntradaEtapaGanada:
        lima.captaciones.periodos[period].primeraEntradaEtapaGanada +
        aqp.captaciones.periodos[period].primeraEntradaEtapaGanada,
      propiedadesCreadas:
        lima.captaciones.periodos[period].propiedadesCreadas + aqp.captaciones.periodos[period].propiedadesCreadas,
      propiedadesCreadasPorEstado: addMaps(
        lima.captaciones.periodos[period].propiedadesCreadasPorEstado,
        aqp.captaciones.periodos[period].propiedadesCreadasPorEstado,
      ),
    };
    for (const funnel of ["SALE", "ACQUISITION"] as const) {
      leads[funnel][period] = {
        total: lima.leads[funnel][period].total + aqp.leads[funnel][period].total,
        porFuente: addMaps(lima.leads[funnel][period].porFuente, aqp.leads[funnel][period].porFuente),
        sinAgente: lima.leads[funnel][period].sinAgente + aqp.leads[funnel][period].sinAgente,
      };
    }
    const captCreados = lima.calificados[period].captacionCreados + aqp.calificados[period].captacionCreados;
    const captCal = lima.calificados[period].captacionLlegaronCalificado + aqp.calificados[period].captacionLlegaronCalificado;
    calificados[period] = {
      captacionCreados: captCreados,
      captacionLlegaronCalificado: captCal,
      captacionTasa: rate(captCal, captCreados),
      captacionEntradasCalificado:
        lima.calificados[period].captacionEntradasCalificado + aqp.calificados[period].captacionEntradasCalificado,
      captacionEtapaActual: addMaps(
        lima.calificados[period].captacionEtapaActual,
        aqp.calificados[period].captacionEtapaActual,
      ),
      ventasCreados: lima.calificados[period].ventasCreados + aqp.calificados[period].ventasCreados,
      ventasContestaron: lima.calificados[period].ventasContestaron + aqp.calificados[period].ventasContestaron,
      ventasVisitaOSolicitud:
        lima.calificados[period].ventasVisitaOSolicitud + aqp.calificados[period].ventasVisitaOSolicitud,
      ventasNoCalificaOFalso:
        lima.calificados[period].ventasNoCalificaOFalso + aqp.calificados[period].ventasNoCalificaOFalso,
      ventasEtapaActual: addMaps(lima.calificados[period].ventasEtapaActual, aqp.calificados[period].ventasEtapaActual),
    };
  }

  const activas: Company["cierre"]["activas"] = {};
  const estados = new Set([...Object.keys(lima.cierre.activas), ...Object.keys(aqp.cierre.activas)]);
  for (const estado of estados) {
    const left = lima.cierre.activas[estado] ?? { propiedades: 0, sinPrecio: 0, montos: {}, detalle: [] };
    const right = aqp.cierre.activas[estado] ?? { propiedades: 0, sinPrecio: 0, montos: {}, detalle: [] };
    activas[estado] = {
      propiedades: left.propiedades + right.propiedades,
      sinPrecio: left.sinPrecio + right.sinPrecio,
      montos: addMoney(left.montos, right.montos),
      detalle: [...left.detalle, ...right.detalle],
    };
  }

  const leadsPorEtapa: Company["cierre"]["leadsPorEtapa"] = {};
  const etapas = new Set([...Object.keys(lima.cierre.leadsPorEtapa), ...Object.keys(aqp.cierre.leadsPorEtapa)]);
  for (const etapa of etapas) {
    const left = lima.cierre.leadsPorEtapa[etapa];
    const right = aqp.cierre.leadsPorEtapa[etapa];
    const periodMap = {} as Company["cierre"]["leadsPorEtapa"][string]["periodos"];
    for (const period of periodos) {
      periodMap[period] = {
        primeraEntrada: (left?.periodos[period].primeraEntrada ?? 0) + (right?.periodos[period].primeraEntrada ?? 0),
        montosPrecioLista: addMoney(
          left?.periodos[period].montosPrecioLista ?? {},
          right?.periodos[period].montosPrecioLista ?? {},
        ),
        sinPrecioOSinPropiedad:
          (left?.periodos[period].sinPrecioOSinPropiedad ?? 0) + (right?.periodos[period].sinPrecioOSinPropiedad ?? 0),
      };
    }
    leadsPorEtapa[etapa] = {
      actualmente: (left?.actualmente ?? 0) + (right?.actualmente ?? 0),
      periodos: periodMap,
    };
  }

  const ultimaLima = lima.cierre.ventas.ultima;
  const ultimaAqp = aqp.cierre.ventas.ultima;
  const ultima =
    !ultimaLima ? ultimaAqp : !ultimaAqp ? ultimaLima : ultimaLima > ultimaAqp ? ultimaLima : ultimaAqp;

  return {
    captaciones: {
      propiedadTotal: lima.captaciones.propiedadTotal + aqp.captaciones.propiedadTotal,
      porEstado: addMaps(lima.captaciones.porEstado, aqp.captaciones.porEstado),
      encargosActivos: addMaps(lima.captaciones.encargosActivos, aqp.captaciones.encargosActivos),
      periodos: captPeriodos,
    },
    leads,
    calificados,
    cierre: {
      definicion: lima.cierre.definicion,
      activas,
      movimientosDiciembre: [...lima.cierre.movimientosDiciembre, ...aqp.cierre.movimientosDiciembre],
      leadsPorEtapa,
      ventas: {
        registradasDiciembre: lima.cierre.ventas.registradasDiciembre + aqp.cierre.ventas.registradasDiciembre,
        historico: lima.cierre.ventas.historico + aqp.cierre.ventas.historico,
        ultima,
        montosDiciembre: addMoney(lima.cierre.ventas.montosDiciembre, aqp.cierre.ventas.montosDiciembre),
        propiedadesEscrituraHoy:
          lima.cierre.ventas.propiedadesEscrituraHoy + aqp.cierre.ventas.propiedadesEscrituraHoy,
        nota: lima.cierre.ventas.nota,
      },
    },
    calidad: {
      leadsMes: lima.calidad.leadsMes + aqp.calidad.leadsMes,
      leadsMesSinFuente: lima.calidad.leadsMesSinFuente + aqp.calidad.leadsMesSinFuente,
      contactoRepetido: lima.calidad.contactoRepetido + aqp.calidad.contactoRepetido,
      disponible: lima.calidad.disponible + aqp.calidad.disponible,
      disponibleSinAgente: lima.calidad.disponibleSinAgente + aqp.calidad.disponibleSinAgente,
      disponibleCuentaNoAgente: addMaps(lima.calidad.disponibleCuentaNoAgente, aqp.calidad.disponibleCuentaNoAgente),
      disponibleSinEncargo: lima.calidad.disponibleSinEncargo + aqp.calidad.disponibleSinEncargo,
      disponibleSinCambio30: lima.calidad.disponibleSinCambio30 + aqp.calidad.disponibleSinCambio30,
      vendidasSinCierre: lima.calidad.vendidasSinCierre + aqp.calidad.vendidasSinCierre,
      leadPrecioFinal: lima.calidad.leadPrecioFinal + aqp.calidad.leadPrecioFinal,
      ultimoFormularioWeb: lima.calidad.ultimoFormularioWeb,
    },
  };
}

export function companyFor(seed: Seed, sede: Sede): Company {
  if (sede === "lima") return seed.pazos.lima;
  if (sede === "arequipa") return seed.pazos.arequipa;
  return mergeCompany(seed.pazos.lima, seed.pazos.arequipa);
}

export function isSede(value: string | null): value is Sede {
  return value === "todas" || value === "lima" || value === "arequipa";
}

export function isPeriodo(value: string | null): value is Periodo {
  return value === "mes" || value === "ult7" || value === "hoy";
}
