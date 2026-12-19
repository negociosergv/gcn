import seedJson from "../data/seed.json";
import { sql } from "./db";
import type { OptimizacionSeed, Seed, TrabaSeed } from "./types";

const seed = seedJson as Seed;

function asObject<T>(value: unknown): T {
  if (typeof value === "string") return JSON.parse(value) as T;
  return value as T;
}

export async function ensureSeed() {
  const snapshots = await sql<{ n: string }>("select count(*)::text as n from snapshots");
  if (Number(snapshots[0]?.n ?? 0) === 0) {
    await sql("insert into snapshots (origen, payload) values ($1, $2::jsonb)", ["auditoria-2026-12-18", JSON.stringify(seed)]);
  }

  const trabas = await sql<{ n: string }>("select count(*)::text as n from trabas");
  if (Number(trabas[0]?.n ?? 0) === 0) {
    for (const traba of seed.trabas) {
      await sql("insert into trabas (id, payload) values ($1, $2::jsonb) on conflict (id) do nothing", [
        traba.id,
        JSON.stringify(traba),
      ]);
    }
  }

  const opts = await sql<{ n: string }>("select count(*)::text as n from optimizaciones");
  if (Number(opts[0]?.n ?? 0) === 0) {
    for (const item of seed.optimizaciones) {
      await sql("insert into optimizaciones (id, payload) values ($1, $2::jsonb) on conflict (id) do nothing", [
        item.id,
        JSON.stringify(item),
      ]);
    }
  }
}

export async function currentSeed(): Promise<{ seed: Seed; recibidoEn: string; origen: string }> {
  await ensureSeed();
  const rows = await sql<{ payload: unknown; recibido_en: string; origen: string }>(
    "select payload, recibido_en, origen from snapshots order by id desc limit 1",
  );
  const row = rows[0];
  return {
    seed: asObject<Seed>(row.payload),
    recibidoEn: row.recibido_en,
    origen: row.origen,
  };
}

export async function saveSnapshot(payload: Seed, origen: string) {
  await sql("insert into snapshots (origen, payload) values ($1, $2::jsonb)", [origen, JSON.stringify(payload)]);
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
    ...(asObject<TrabaSeed>(row.payload)),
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
    creado_en: string;
  }>("select id, optimizacion_id, director, accion, opcion, comentario, creado_en from decisiones order by creado_en desc, id desc");

  return rows.map((row) => {
    const payload = asObject<OptimizacionSeed>(row.payload);
    const historial = decisions
      .filter((item) => item.optimizacion_id === row.id)
      .map((item) => ({
        id: item.id,
        director: item.director,
        accion: item.accion,
        opcion: item.opcion,
        comentario: item.comentario,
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

export async function createOptimizacion(payload: OptimizacionSeed) {
  await ensureSeed();
  await sql(
    `insert into optimizaciones (id, payload, estado)
     values ($1, $2::jsonb, 'abierta')
     on conflict (id) do update set payload = excluded.payload`,
    [payload.id, JSON.stringify(payload)],
  );
}

export async function recordDecision(input: {
  optimizacionId: string;
  director: string;
  accion: string;
  opcion: string | null;
  comentario: string | null;
}) {
  const exists = await sql<{ id: string }>("select id from optimizaciones where id = $1", [input.optimizacionId]);
  if (!exists[0]) return null;
  const estado =
    input.accion === "aprobar" ? "aprobada" : input.accion === "pedir_ajuste" ? "ajuste" : "descartada";
  const inserted = await sql<{ id: number; creado_en: string }>(
    `insert into decisiones (optimizacion_id, director, accion, opcion, comentario)
     values ($1, $2, $3, $4, $5)
     returning id, creado_en`,
    [input.optimizacionId, input.director, input.accion, input.opcion, input.comentario],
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
    creado_en: string;
    estado: string;
    payload: unknown;
  }>(
    `select d.id, d.optimizacion_id, d.director, d.accion, d.opcion, d.comentario, d.creado_en, o.estado, o.payload
     from decisiones d
     join optimizaciones o on o.id = d.optimizacion_id
     order by d.creado_en desc, d.id desc`,
  );
}

export function looksLikeSeed(value: unknown): value is Seed {
  if (!value || typeof value !== "object") return false;
  const seedValue = value as Seed;
  return Boolean(seedValue.pazos?.lima && seedValue.pazos?.arequipa && seedValue.monday && seedValue.meta);
}
