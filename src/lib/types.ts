export type Sede = "todas" | "lima" | "arequipa";
export type Periodo = "mes" | "trimestre" | "anio" | "hoy" | "ult7" | "personalizado";
export type Director = "Eduardo García" | "Diego Arévalo" | "Gonzalo Cavero";
export type Accion = "aprobar" | "pedir_ajuste" | "descartar";

export type DecisionSeed = {
  id: string;
  propiedad: string;
  sede: "lima" | "arequipa";
  categoria: string;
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

export type Snapshot = {
  version?: string;
  seedRevision?: string;
  generado?: string;
  meta?: {
    corte?: string;
    avisoPazos?: string;
    periodos?: Record<string, string>;
    generado?: string;
    fuentePazos?: string;
    mondayLeido?: string;
  };
  pazos?: {
    lima?: unknown;
    arequipa?: unknown;
  };
  monday?: Record<string, unknown>;
  meta_ads?: Record<string, unknown>;
  pipeline_propiedades?: unknown[];
  decisiones_v3?: DecisionSeed[];
  optimizaciones?: Array<DecisionSeed & { tipo: string }>;
  [key: string]: unknown;
};
