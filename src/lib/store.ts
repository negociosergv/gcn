import seedJson from "../data/v7/snapshot.json";
import v3 from "../data/v7/v3.json";
import { sql } from "./db";
import type { DecisionSeed, Snapshot } from "./types";

const seed = seedJson as unknown as Snapshot;

function asObject<T>(value: unknown): T {
  if (typeof value === "string") return JSON.parse(value) as T;
  return value as T;
}

function decisionSeeds(payload: Snapshot): DecisionSeed[] {
  if (Array.isArray(payload.decisiones_v3) && payload.decisiones_v3.length) return payload.decisiones_v3;
  return (payload.optimizaciones ?? []).map((item) => ({
    id: item.id,
    propiedad: item.propiedad,
    sede: item.sede,
    categoria: item.tipo,
    prioridad: item.prioridad,
    campana: item.campana,
    pazos: item.pazos,
    requiereEditorHumano: item.requiereEditorHumano,
    analisis: item.analisis,
    metricas: item.metricas,
    metodo: item.metodo,
    proyeccion: item.proyeccion,
    opciones: item.opciones,
  }));
}

export async function ensureSeed() {
  const latest = await sql<{ payload: unknown }>("select payload from snapshots order by id desc limit 1");
  const current = latest[0] ? asObject<Snapshot>(latest[0].payload) : null;
  const pipeline = Array.isArray(current?.pipeline_propiedades) ? current.pipeline_propiedades : [];
  const missingChecks = pipeline.length > 0 && !pipeline.some((row) => row && typeof row === "object" && "etapas" in row);
  if (!current || current.version !== "v7" || missingChecks) {
    await sql("insert into snapshots (origen, payload) values ($1, $2::jsonb)", ["seed-v7-2026-12-19", JSON.stringify(seed)]);
  }

  for (const item of decisionSeeds(seed)) {
    await sql("insert into optimizaciones (id, payload) values ($1, $2::jsonb) on conflict (id) do nothing", [
      item.id,
      JSON.stringify(item),
    ]);
  }
  for (const item of v5DecisionSeeds()) {
    await sql("insert into optimizaciones (id, payload) values ($1, $2::jsonb) on conflict (id) do nothing", [
      item.id,
      JSON.stringify(item),
    ]);
  }
}

function v5DecisionSeeds(): DecisionSeed[] {
  const cases = (v3 as { cases?: Array<Record<string, unknown>> }).cases ?? [];
  return cases.map((item) => {
    const opciones = Array.isArray(item.opciones) ? item.opciones as Array<{ l?: string; t?: string }> : [];
    const text = (letter: string) => opciones.find((opt) => opt.l === letter)?.t || letter;
    const sede = item.sedeKey === "aqp" ? "arequipa" : "lima";
    return {
      id: String(item.id),
      propiedad: String(item.titulo || item.id),
      sede,
      categoria: String(item.tipo || item.categoria || "Decisión"),
      prioridad: String(item.tagClass || "Alta"),
      campana: String(item.origen || ""),
      pazos: null,
      requiereEditorHumano: String(item.categoria) === "creativa",
      analisis: String(item.diagnostico || item.resumen || ""),
      metricas: Array.isArray(item.metricas) ? item.metricas.map((metric) => JSON.stringify(metric)) : [],
      metodo: String(item.metodo || ""),
      proyeccion: String(item.proyeccion || ""),
      opciones: { A: text("A"), B: text("B"), C: text("C") },
    };
  });
}

export type StoredSnapshot = {
  id: number;
  seed: Snapshot;
  recibidoEn: string;
  origen: string;
};

const BUNDLE_KEYS = ["_v7_bundle", "bundle", "v7_bundle"] as const;

export function stripSnapshotInternals(payload: Snapshot): Snapshot {
  const clean = { ...payload };
  for (const key of BUNDLE_KEYS) delete clean[key];
  return clean;
}

export function readStoredBundle(payload: Snapshot): Record<string, unknown> | null {
  for (const key of BUNDLE_KEYS) {
    const value = payload[key];
    if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  }
  return null;
}

export async function currentSeed(): Promise<StoredSnapshot> {
  await ensureSeed();
  const rows = await sql<{ id: number; payload: unknown; recibido_en: string; origen: string }>(
    "select id, payload, recibido_en, origen from snapshots order by id desc limit 1",
  );
  const row = rows[0];
  return {
    id: row.id,
    seed: stripSnapshotInternals(asObject<Snapshot>(row.payload)),
    recibidoEn: row.recibido_en,
    origen: row.origen,
  };
}

export async function currentStoredSnapshot(): Promise<StoredSnapshot & { raw: Snapshot }> {
  await ensureSeed();
  const rows = await sql<{ id: number; payload: unknown; recibido_en: string; origen: string }>(
    "select id, payload, recibido_en, origen from snapshots order by id desc limit 1",
  );
  const row = rows[0];
  const raw = asObject<Snapshot>(row.payload);
  return {
    id: row.id,
    raw,
    seed: stripSnapshotInternals(raw),
    recibidoEn: row.recibido_en,
    origen: row.origen,
  };
}

export async function saveSnapshot(payload: Snapshot, origen: string, bundle?: Record<string, unknown> | null) {
  let nextBundle = bundle ?? null;
  if (!nextBundle) {
    const latest = await sql<{ payload: unknown }>("select payload from snapshots order by id desc limit 1");
    nextBundle = latest[0] ? readStoredBundle(asObject<Snapshot>(latest[0].payload)) : null;
  }
  const stored = nextBundle ? { ...stripSnapshotInternals(payload), _v7_bundle: nextBundle } : stripSnapshotInternals(payload);
  const rows = await sql<{ id: number; recibido_en: string }>(
    "insert into snapshots (origen, payload) values ($1, $2::jsonb) returning id, recibido_en",
    [origen, JSON.stringify(stored)],
  );
  for (const item of decisionSeeds(payload)) {
    await sql(
      `insert into optimizaciones (id, payload, estado)
       values ($1, $2::jsonb, 'abierta')
       on conflict (id) do update set payload = excluded.payload`,
      [item.id, JSON.stringify(item)],
    );
  }
  return rows[0];
}

export async function listOptimizaciones() {
  await ensureSeed();
  const rows = await sql<{ id: string; payload: unknown; estado: string; creada_en: string }>(
    "select id, payload, estado, creada_en from optimizaciones order by creada_en asc, id asc",
  );
  const decisions = await sql<{
    id: number;
    optimizacion_id: string;
    director: string;
    accion: string;
    opcion: string | null;
    comentario: string | null;
    custom_decision: string | null;
    status: string | null;
    creado_en: string;
  }>(
    "select id, optimizacion_id, director, accion, opcion, comentario, custom_decision, status, creado_en from decisiones order by creado_en desc, id desc",
  );

  return rows.map((row) => {
    const payload = asObject<DecisionSeed>(row.payload);
    const historial = decisions
      .filter((item) => item.optimizacion_id === row.id)
      .map((item) => ({
        id: item.id,
        director: item.director,
        accion: item.accion,
        opcion: item.opcion,
        selectedOption: item.opcion,
        comentario: item.comentario,
        customDecision: item.custom_decision,
        status: item.status,
        creadoEn: item.creado_en,
      }));
    return {
      ...payload,
      estado: row.estado,
      creadaEn: row.creada_en,
      ultimaDecision: historial[0] ?? null,
      historial,
    };
  });
}

export async function createOptimizacion(payload: DecisionSeed) {
  await ensureSeed();
  await sql(
    `insert into optimizaciones (id, payload, estado)
     values ($1, $2::jsonb, 'abierta')
     on conflict (id) do update set payload = excluded.payload`,
    [payload.id, JSON.stringify(payload)],
  );
}

export async function reopenOptimizacion(id: string) {
  const rows = await sql<{ id: string }>(
    "update optimizaciones set estado = 'abierta' where id = $1 returning id",
    [id],
  );
  return rows[0] ?? null;
}

export async function recordDecision(input: {
  optimizacionId: string;
  director: string;
  accion: string;
  opcion: string | null;
  comentario: string | null;
  customDecision: string | null;
  status: string;
}) {
  const exists = await sql<{ id: string }>("select id from optimizaciones where id = $1", [input.optimizacionId]);
  if (!exists[0]) return null;
  const estado = input.status === "approved" || input.accion === "aprobar" ? "aprobada" : input.accion === "pedir_ajuste" ? "ajuste" : "descartada";
  const inserted = await sql<{ id: number; creado_en: string }>(
    `insert into decisiones (optimizacion_id, director, accion, opcion, comentario, custom_decision, status)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning id, creado_en`,
    [input.optimizacionId, input.director, input.accion, input.opcion, input.comentario, input.customDecision, input.status],
  );
  await sql("update optimizaciones set estado = $2 where id = $1", [input.optimizacionId, estado]);
  return inserted[0];
}

export async function listDecisiones() {
  await ensureSeed();
  return sql<{
    id: number;
    optimizacion_id: string;
    director: string;
    accion: string;
    opcion: string | null;
    comentario: string | null;
    custom_decision: string | null;
    status: string | null;
    creado_en: string;
    estado: string;
    payload: unknown;
  }>(
    `select d.id, d.optimizacion_id, d.director, d.accion, d.opcion, d.comentario, d.custom_decision, d.status, d.creado_en, o.estado, o.payload
     from decisiones d
     join optimizaciones o on o.id = d.optimizacion_id
     order by d.creado_en desc, d.id desc`,
  );
}

export async function listTrabas() {
  await ensureSeed();
  const rows = await sql<{
    id: string;
    payload: unknown;
    resuelta: boolean;
    resuelta_por: string | null;
    resuelta_comentario: string | null;
    resuelta_en: string | null;
  }>("select id, payload, resuelta, resuelta_por, resuelta_comentario, resuelta_en from trabas order by id");
  return rows.map((row) => ({
    ...(asObject<Record<string, unknown>>(row.payload)),
    resuelta: row.resuelta,
    resueltaPor: row.resuelta_por,
    resueltaComentario: row.resuelta_comentario,
    resueltaEn: row.resuelta_en,
  }));
}

export async function resolveTraba(id: string, director: string, comentario: string | null) {
  const rows = await sql<{ id: string }>(
    `update trabas
     set resuelta = true, resuelta_por = $2, resuelta_comentario = $3, resuelta_en = now()
     where id = $1
     returning id`,
    [id, director, comentario],
  );
  return rows.length > 0;
}

export function looksLikeSeed(value: unknown): value is Snapshot {
  if (!value || typeof value !== "object") return false;
  const seedValue = value as Snapshot;
  if (seedValue.version === "v7" || seedValue.version === "v4") {
    return Boolean(seedValue.meta_ads && seedValue.pipeline_propiedades && seedValue.decisiones_v3 && seedValue.pazos);
  }
  return Boolean(seedValue.pazos?.lima && seedValue.pazos?.arequipa && seedValue.monday && seedValue.meta);
}
