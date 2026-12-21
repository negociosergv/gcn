import type { Accion, DecisionSeed, Director } from "./types";

export const DIRECTORES: Director[] = ["Eduardo García", "Diego Arévalo", "Gonzalo Cavero"];
export const ACCIONES: Accion[] = ["aprobar", "pedir_ajuste", "descartar"];

export function isDirector(value: unknown): value is Director {
  return typeof value === "string" && DIRECTORES.includes(value as Director);
}

export function isAccion(value: unknown): value is Accion {
  return typeof value === "string" && ACCIONES.includes(value as Accion);
}

export function cleanText(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

export function parseOptimizacion(body: unknown): DecisionSeed | null {
  if (!body || typeof body !== "object") return null;
  const item = body as Record<string, unknown>;
  const id = cleanText(item.id, 80);
  const propiedad = cleanText(item.propiedad, 180);
  const sede = item.sede === "lima" || item.sede === "arequipa" ? item.sede : null;
  const tipo = cleanText(item.categoria ?? item.tipo, 80);
  const prioridad = cleanText(item.prioridad, 40);
  const analisis = cleanText(item.analisis, 2000);
  const metodo = cleanText(item.metodo, 2000);
  const proyeccion = cleanText(item.proyeccion, 2000);
  const opciones = item.opciones as Record<string, unknown> | undefined;
  if (!id || !propiedad || !sede || !tipo || !analisis || !metodo || !proyeccion || !opciones) return null;
  const A = cleanText(opciones.A, 500);
  const B = cleanText(opciones.B, 500);
  const C = cleanText(opciones.C, 500);
  if (!A || !B || !C) return null;
  const metricas = Array.isArray(item.metricas)
    ? item.metricas.map((entry) => cleanText(entry, 240)).filter(Boolean).slice(0, 12)
    : [];
  return {
    id,
    propiedad,
    sede,
    categoria: tipo,
    prioridad: prioridad || "Media",
    campana: cleanText(item.campana, 180),
    pazos: cleanText(item.pazos, 40) || null,
    requiereEditorHumano: Boolean(item.requiereEditorHumano),
    analisis,
    metricas,
    metodo,
    proyeccion,
    opciones: { A, B, C },
  };
}
