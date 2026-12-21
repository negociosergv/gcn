import data from "@/data/v7/data.json";
import cases from "@/data/v7/cases.json";
import fin from "@/data/v7/fin.json";
import v2 from "@/data/v7/v2.json";
import v3 from "@/data/v7/v3.json";
import v4 from "@/data/v7/v4.json";
import v6 from "@/data/v7/v6.json";
import { formatLima } from "./lima";
import { currentStoredSnapshot, readStoredBundle, type StoredSnapshot } from "./store";
import type { Snapshot } from "./types";

const BLOCKS = ["data", "cases", "fin", "v2", "v3", "v4", "v6"] as const;
type BlockName = (typeof BLOCKS)[number];

const BASE: Record<BlockName, unknown> = { data, cases, fin, v2, v3, v4, v6 };

export function normalizeBundle(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const bundle: Record<string, unknown> = {};
  for (const key of BLOCKS) {
    if (!(key in source) || source[key] == null) continue;
    const block = source[key];
    if (typeof block !== "object") return null;
    bundle[key] = block;
  }
  return bundle;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function snapshotCorte(snapshot: Snapshot, blocks: Record<BlockName, unknown>) {
  const dates: string[] = [];
  if (typeof snapshot.generado === "string" && /^\d{4}-\d{2}-\d{2}/.test(snapshot.generado)) dates.push(snapshot.generado.slice(0, 10));
  const fin = asRecord(snapshot.metricas_financieras);
  const periodos = asRecord(fin?.periodos);
  const mes = asRecord(periodos?.mes);
  if (typeof mes?.hasta === "string") dates.push(mes.hasta);
  const meta = asRecord(snapshot.meta_ads);
  const serie = Array.isArray(meta?.serie_diaria_completa) ? meta.serie_diaria_completa : [];
  const last = asRecord(serie[serie.length - 1]);
  if (typeof last?.fecha === "string") dates.push(last.fecha);
  const data = asRecord(blocks.data);
  if (typeof data?.corte === "string") dates.push(data.corte);
  return dates.filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value)).sort().at(-1) ?? null;
}

function overlaySnapshot(blocks: Record<BlockName, unknown>, snapshot: Snapshot) {
  if (snapshot.version !== "v7") return;

  const nextV4 = asRecord(blocks.v4) ?? {};
  if (Array.isArray(snapshot.pipeline_propiedades)) nextV4.pipeline = snapshot.pipeline_propiedades;
  blocks.v4 = nextV4;

  const nextV3 = asRecord(blocks.v3) ?? {};
  if (Array.isArray(snapshot.equipo_humano)) nextV3.humanTeam = snapshot.equipo_humano;
  if (Array.isArray(snapshot.decisiones_v3)) nextV3.cases = snapshot.decisiones_v3;
  blocks.v3 = nextV3;

  const nextFin = asRecord(blocks.fin) ?? {};
  if (snapshot.metricas_financieras) nextFin.fin = snapshot.metricas_financieras;
  if (snapshot.salud_datos_multifuente) nextFin.salud = snapshot.salud_datos_multifuente;
  const meta = asRecord(snapshot.meta_ads);
  if (Array.isArray(meta?.serie_diaria_completa)) {
    nextFin.meta_daily = meta.serie_diaria_completa;
    const nextV2 = asRecord(blocks.v2) ?? {};
    nextV2.serie = meta.serie_diaria_completa.map((row) => {
      const item = asRecord(row) ?? {};
      const pen = asRecord(item.PEN);
      const usd = asRecord(item.USD);
      return {
        d: item.fecha ?? item.d,
        PEN: pen?.gasto ?? item.PEN,
        USD: usd?.gasto ?? item.USD,
        lp: pen?.leads ?? item.lp,
        lu: usd?.leads ?? item.lu,
      };
    });
    if (Array.isArray(meta.cuentas)) nextV2.cuentas = meta.cuentas;
    if (typeof snapshot.generado === "string") nextV2.generado = snapshot.generado;
    blocks.v2 = nextV2;
  }
  if (typeof snapshot.generado === "string") nextFin.corte = snapshot.generado;
  blocks.fin = nextFin;

  const nextData = asRecord(blocks.data) ?? {};
  if (Array.isArray(meta?.serie_diaria_completa)) {
    const currentMeta = Array.isArray(nextData.meta_daily) ? nextData.meta_daily : [];
    if (meta.serie_diaria_completa.length >= currentMeta.length) nextData.meta_daily = meta.serie_diaria_completa;
  }
  if (typeof snapshot.generado === "string") {
    const day = snapshot.generado.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) nextData.corte = day;
  }
  blocks.data = nextData;
}

export async function loadV7Live() {
  const stored = await currentStoredSnapshot();
  const bundle = readStoredBundle(stored.raw);
  const blocks = {} as Record<BlockName, unknown>;
  for (const key of BLOCKS) {
    blocks[key] = bundle && key in bundle ? clone(bundle[key]) : clone(BASE[key]);
  }
  overlaySnapshot(blocks, stored.seed);
  const corte = snapshotCorte(stored.seed, blocks);
  const nextData = asRecord(blocks.data) ?? {};
  if (corte) nextData.corte = corte;
  blocks.data = nextData;
  return {
    ...blocks,
    data_compact: blocks.data,
    syncedAt: stored.recibidoEn,
    syncedAtLabel: formatLima(stored.recibidoEn),
    generado: typeof stored.seed.generado === "string" ? stored.seed.generado : null,
    origen: stored.origen,
    snapshotId: stored.id,
  };
}

export function syncMeta(stored: StoredSnapshot) {
  return {
    syncedAt: stored.recibidoEn,
    syncedAtLabel: formatLima(stored.recibidoEn),
    origen: stored.origen,
  };
}
