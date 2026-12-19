export type Sede = "todas" | "lima" | "arequipa";
export type Periodo = "mes" | "ult7" | "hoy";
export type Director = "Eduardo García" | "Diego Arévalo" | "Gonzalo Cavero";
export type Accion = "aprobar" | "pedir_ajuste" | "descartar";

export type MoneyBucket = { n: number; suma: number };

export type Seed = {
  meta: {
    generado: string;
    fuentePazos: string;
    mondayLeido: string;
    corte: string;
    periodos: Record<string, string>;
    avisoPazos: string;
  };
  pazos: {
    lima: Company;
    arequipa: Company;
  };
  monday: Monday;
  trabas: TrabaSeed[];
  optimizaciones: OptimizacionSeed[];
};

export type Company = {
  captaciones: {
    propiedadTotal: number;
    porEstado: Record<string, number>;
    encargosActivos: Record<string, number>;
    periodos: Record<
      Periodo,
      {
        primeraEntradaCaptado: number;
        primeraEntradaEtapaGanada: number;
        propiedadesCreadas: number;
        propiedadesCreadasPorEstado: Record<string, number>;
      }
    >;
  };
  leads: Record<
    "SALE" | "ACQUISITION",
    Record<Periodo, { total: number; porFuente: Record<string, number>; sinAgente: number }>
  >;
  calificados: Record<
    Periodo,
    {
      captacionCreados: number;
      captacionLlegaronCalificado: number;
      captacionTasa: number;
      captacionEntradasCalificado: number;
      captacionEtapaActual: Record<string, number>;
      ventasCreados: number;
      ventasContestaron: number;
      ventasVisitaOSolicitud: number;
      ventasNoCalificaOFalso: number;
      ventasEtapaActual: Record<string, number>;
    }
  >;
  cierre: {
    definicion: string;
    activas: Record<
      string,
      {
        propiedades: number;
        sinPrecio: number;
        montos: Record<string, MoneyBucket>;
        detalle: Array<Record<string, unknown>>;
      }
    >;
    movimientosDiciembre: Array<Record<string, unknown>>;
    leadsPorEtapa: Record<
      string,
      {
        actualmente: number;
        periodos: Record<
          Periodo,
          { primeraEntrada: number; montosPrecioLista: Record<string, MoneyBucket>; sinPrecioOSinPropiedad: number }
        >;
      }
    >;
    ventas: {
      registradasDiciembre: number;
      historico: number;
      ultima: string | null;
      montosDiciembre: Record<string, MoneyBucket>;
      propiedadesEscrituraHoy: number;
      nota: string;
    };
  };
  calidad: {
    leadsMes: number;
    leadsMesSinFuente: number;
    contactoRepetido: number;
    disponible: number;
    disponibleSinAgente: number;
    disponibleCuentaNoAgente: Record<string, number>;
    disponibleSinEncargo: number;
    disponibleSinCambio30: number;
    vendidasSinCierre: number;
    leadPrecioFinal: number;
    ultimoFormularioWeb: string | null;
  };
};

export type Monday = {
  workspace: string;
  notaSede: string;
  pipeline: {
    items: number;
    etapas: Record<string, number>;
    grabaciones: {
      agendadas: number;
      enGrabacion: number;
      esperaAgendamiento: number;
      consultaDiego: number;
      captada: number;
      detalle: Array<{ item: string; pazos: string; etapa: string; fecha_grabacion: string | null }>;
    };
  };
  videos: { items: number; estados: Record<string, number>; grupos: Record<string, number> };
  diseno: { items: number; estados: Record<string, number>; grupos: Record<string, number> };
  campanas: {
    items: number;
    estados: Record<string, number>;
    grupos: Record<string, number>;
    nota: string;
  };
  cruce: {
    filasConIdPazos: number;
    estadoDistinto: Array<{ pazos: string; monday: string; pazos_estado: string }>;
    nota: string;
  };
};

export type TrabaSeed = {
  id: string;
  titulo: string;
  sede: "lima" | "arequipa";
  responsable: Director;
  estado: string;
  pazos: string | null;
  detalle: string;
  decision: string;
};

export type OptimizacionSeed = {
  id: string;
  propiedad: string;
  sede: "lima" | "arequipa";
  tipo: string;
  prioridad: string;
  campana: string;
  pazos: string | null;
  requiereEditorHumano: boolean;
  analisis: string;
  metricas: string[];
  metodo: string;
  proyeccion: string;
  opciones: { A: string; B: string; C: string };
};
