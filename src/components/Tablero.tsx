"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Company, Director, Periodo, Sede } from "@/lib/types";

type Tab = "resumen" | "pazos" | "produccion" | "trabas" | "optimizaciones" | "historial";

type Decision = {
  id: number;
  director: string;
  accion: string;
  opcion: string | null;
  comentario: string | null;
  creadoEn: string;
};

type Optimizacion = {
  id: string;
  propiedad: string;
  sede: string;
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
  estado: string;
  ultimaDecision: Decision | null;
  historial: Decision[];
};

type Traba = {
  id: string;
  titulo: string;
  sede: string;
  responsable: Director;
  estado: string;
  pazos: string | null;
  detalle: string;
  decision: string;
  resuelta: boolean;
  resueltaPor: string | null;
  resueltaComentario: string | null;
  resueltaEn: string | null;
};

type TableroData = {
  sede: Sede;
  periodo: Periodo;
  meta: {
    corte: string;
    avisoPazos: string;
    periodos: Record<string, string>;
    generado: string;
  };
  actualizado: string;
  comercial: Company;
  monday: {
    notaSede: string;
    pipeline: {
      items: number;
      grabaciones: {
        agendadas: number;
        enGrabacion: number;
        esperaAgendamiento: number;
        consultaDiego: number;
        captada: number;
        detalle: Array<{ item: string; pazos: string; etapa: string; fecha_grabacion: string | null }>;
      };
    };
    videos: { items: number; estados: Record<string, number> };
    diseno: { items: number; estados: Record<string, number> };
    campanas: { items: number; estados: Record<string, number>; nota: string };
    cruce: {
      estadoDistinto: Array<{ pazos: string; monday: string; pazos_estado: string }>;
      nota: string;
    };
  };
  trabas: Traba[];
  optimizaciones: Optimizacion[];
};

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "resumen", label: "Resumen" },
  { id: "pazos", label: "Pazos" },
  { id: "produccion", label: "Producción" },
  { id: "trabas", label: "Trabas" },
  { id: "optimizaciones", label: "Optimizaciones" },
  { id: "historial", label: "Historial" },
];

const DIRECTORES: Director[] = ["Eduardo García", "Diego Arévalo", "Gonzalo Cavero"];

function n(value: number) {
  const negative = value < 0;
  const [whole, fraction] = Math.abs(value).toFixed(Number.isInteger(value) ? 0 : 1).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const text = fraction ? `${grouped},${fraction}` : grouped;
  return negative ? `-${text}` : text;
}

function pct(value: number) {
  const rounded = Math.round(value * 10) / 10;
  const [whole, fraction = "0"] = rounded.toFixed(1).split(".");
  return `${whole},${fraction} %`;
}

function money(value: number, currency: string) {
  const formatted = n(Math.round(value));
  return currency === "PEN" ? `S/ ${formatted}` : `US$ ${formatted}`;
}

function parseMoneyKey(key: string) {
  const normalized = key.includes("|") ? key.replace("|", " ") : key;
  const [operacion, moneda] = normalized.split(" ");
  return { operacion: operacion || "Operación", moneda: moneda || "" };
}

function labelOperacion(value: string) {
  if (value === "SALE") return "Venta";
  if (value === "RENTAL") return "Alquiler";
  return value;
}

function labelAccion(value: string) {
  if (value === "aprobar") return "Aprobó";
  if (value === "pedir_ajuste") return "Pidió ajuste";
  if (value === "descartar") return "Descartó";
  return value;
}

function labelEstado(value: string) {
  if (value === "aprobada") return "Aprobada";
  if (value === "ajuste") return "Ajuste pedido";
  if (value === "descartada") return "Descartada";
  return "Abierta";
}

function lima(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function Bars({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map(([, value]) => value));
  return (
    <div className="bars">
      {entries.map(([label, value]) => (
        <div className="bar-row" key={label}>
          <span title={label}>{label}</span>
          <div className="track">
            <b style={{ width: `${(value / max) * 100}%` }} />
          </div>
          <strong>{n(value)}</strong>
        </div>
      ))}
    </div>
  );
}

function MoneyList({ montos, empty }: { montos: Record<string, { n: number; suma: number }>; empty: string }) {
  const entries = Object.entries(montos);
  if (!entries.length) return <p className="muted small">{empty}</p>;
  return (
    <div className="money">
      {entries.map(([key, value]) => {
        const parsed = parseMoneyKey(key);
        return (
          <div className="money-line" key={key}>
            <span>
              {labelOperacion(parsed.operacion)} · {parsed.moneda} · {n(value.n)} con precio
            </span>
            <strong>{money(value.suma, parsed.moneda)}</strong>
          </div>
        );
      })}
    </div>
  );
}

export function Tablero() {
  const [tab, setTab] = useState<Tab>("resumen");
  const [sede, setSede] = useState<Sede>("todas");
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [data, setData] = useState<TableroData | null>(null);
  const [error, setError] = useState("");
  const [responsable, setResponsable] = useState("todos");

  const load = useCallback(async () => {
    const response = await fetch(`/api/tablero?sede=${sede}&periodo=${periodo}`, { cache: "no-store" });
    if (response.status === 401) {
      window.location.reload();
      return;
    }
    if (!response.ok) {
      setError("No se pudo cargar el tablero.");
      return;
    }
    const json = (await response.json()) as TableroData;
    setData(json);
    setError("");
  }, [sede, periodo]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 4000);
    return () => window.clearInterval(timer);
  }, [load]);

  const comercial = data?.comercial;
  const capt = comercial?.captaciones.periodos[periodo];
  const cal = comercial?.calificados[periodo];
  const ventasLeads = comercial?.leads.SALE[periodo];
  const captLeads = comercial?.leads.ACQUISITION[periodo];

  const historial = useMemo(() => {
    return (data?.optimizaciones ?? [])
      .flatMap((item) => item.historial.map((decision) => ({ ...decision, propiedad: item.propiedad })))
      .sort((a, b) => String(b.creadoEn).localeCompare(String(a.creadoEn)));
  }, [data]);

  const trabasVisibles = (data?.trabas ?? []).filter((item) => {
    if (item.resuelta) return false;
    if (responsable !== "todos" && item.responsable !== responsable) return false;
    return true;
  });

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img src="/logo-gcn-blanco.png" alt="GCN Grupo Inmobiliario" />
          <p>Gerencia · Marketing</p>
        </div>
        <nav className="nav">
          {TABS.map((item) => (
            <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">Hora de Lima · UTC-5</div>
      </aside>

      <main className="main">
        <div className="mobile-brand">
          <img src="/logo-gcn-blanco.png" alt="GCN Grupo Inmobiliario" />
          <span>Gerencia</span>
        </div>
        <div className="mobile-nav">
          {TABS.map((item) => (
            <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}>
              {item.label}
            </button>
          ))}
        </div>

        <div className="topbar">
          <div>
            <p className="kicker">Global CEO Net</p>
            <h1>Tablero General de Gerencia</h1>
            <p className="corte">Corte {data?.meta.corte ?? "18-dic-2026 23:36 hora de Lima"}</p>
          </div>
          <div className="top-brand">
            <img src="/logo-gcn-dorado.png" alt="GCN Grupo Inmobiliario" />
            <div className="live">
              <i />
              Actualización en vivo
            </div>
          </div>
        </div>

        <div className="filters">
          <div className="seg" role="group" aria-label="Sede">
            {([
              ["todas", "Todas"],
              ["lima", "Lima"],
              ["arequipa", "Arequipa"],
            ] as const).map(([id, label]) => (
              <button key={id} className={sede === id ? "active" : ""} onClick={() => setSede(id)}>
                {label}
              </button>
            ))}
          </div>
          <div className="seg" role="group" aria-label="Periodo">
            {([
              ["mes", "Mes 1–18 dic"],
              ["ult7", "Últimos 7 días"],
              ["hoy", "Hoy 18-dic"],
            ] as const).map(([id, label]) => (
              <button key={id} className={periodo === id ? "active" : ""} onClick={() => setPeriodo(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {error ? <div className="error">{error}</div> : null}
        {!data || !comercial || !capt || !cal || !ventasLeads || !captLeads ? (
          <div className="error">Cargando cifras del corte…</div>
        ) : (
          <>
            {tab === "resumen" || tab === "pazos" ? (
              <section className="section">
                <div className="notice">{data.meta.avisoPazos}</div>
                <h2>{tab === "resumen" ? "Resumen ejecutivo" : "Pazos · Comercial y leads"}</h2>
                <p className="lead">
                  {sede === "todas" ? "Lima y Arequipa" : sede === "lima" ? "Lima · GCN" : "Arequipa · GCN Arequipa"} ·{" "}
                  {data.meta.periodos[periodo === "mes" ? "mes" : periodo === "ult7" ? "ultimos_7_dias" : "hoy"]}
                </p>

                <div className="kpis">
                  <article className="kpi key">
                    <span>Captaciones · primera entrada a Captado</span>
                    <strong>{n(capt.primeraEntradaCaptado)}</strong>
                    <em>Etapa ganada en el periodo: {n(capt.primeraEntradaEtapaGanada)}</em>
                  </article>
                  <article className="kpi">
                    <span>Propiedades creadas en el periodo</span>
                    <strong>{n(capt.propiedadesCreadas)}</strong>
                    <em>Distinto de las captaciones del embudo</em>
                  </article>
                  <article className="kpi key">
                    <span>Leads de Ventas</span>
                    <strong>{n(ventasLeads.total)}</strong>
                    <em>Sin agente: {n(ventasLeads.sinAgente)}</em>
                  </article>
                  <article className="kpi">
                    <span>Leads de Captación</span>
                    <strong>{n(captLeads.total)}</strong>
                    <em>Sin agente: {n(captLeads.sinAgente)}</em>
                  </article>
                </div>

                <div className="grid-2">
                  <article className="card">
                    <h3>Captación · Calificado</h3>
                    <div className="stat">
                      <span className="muted small">Llegaron a Calificado</span>
                      <strong>
                        {n(cal.captacionLlegaronCalificado)} · {pct(cal.captacionTasa)}
                      </strong>
                    </div>
                    <p className="muted small" style={{ marginTop: 10 }}>
                      Sobre {n(cal.captacionCreados)} leads creados en el periodo. Entradas a Calificado en el periodo,
                      cualquier fecha de creación: {n(cal.captacionEntradasCalificado)}.
                    </p>
                  </article>
                  <article className="card">
                    <h3>Ventas · no hay etapa Calificado</h3>
                    <div className="pair">
                      <div className="stat">
                        <span className="muted small">Contestó</span>
                        <strong>{n(cal.ventasContestaron)}</strong>
                      </div>
                      <div className="stat">
                        <span className="muted small">Visita / Solicitud de visita</span>
                        <strong>{n(cal.ventasVisitaOSolicitud)}</strong>
                      </div>
                    </div>
                    <p className="muted small" style={{ marginTop: 10 }}>
                      Referencia No califica / Lead Falso: {n(cal.ventasNoCalificaOFalso)} de {n(cal.ventasCreados)} leads
                      creados.
                    </p>
                  </article>
                </div>

                {tab === "pazos" ? (
                  <>
                    <div className="grid-2">
                      <article className="card">
                        <h3>Ventas · leads por fuente</h3>
                        <Bars data={ventasLeads.porFuente} />
                      </article>
                      <article className="card">
                        <h3>Captación · leads por fuente</h3>
                        <Bars data={captLeads.porFuente} />
                      </article>
                    </div>

                    <h2>Reservas, minutas, arras y ventas</h2>
                    <p className="lead">
                      La foto de propiedades activas es al corte. Los montos de reserva, arras y minuta son precio de
                      lista del encargo. Las monedas no se mezclan.
                    </p>
                    <div className="grid-2">
                      {(["Reserva", "Minuta", "Arras"] as const).map((estado) => {
                        const block = comercial.cierre.activas[estado];
                        return (
                          <article className="card" key={estado}>
                            <h3>
                              {estado} · {n(block?.propiedades ?? 0)} propiedades activas
                            </h3>
                            <p className="muted small">Sin precio cargado: {n(block?.sinPrecio ?? 0)}</p>
                            <MoneyList montos={block?.montos ?? {}} empty="Sin monto de lista en este estado." />
                          </article>
                        );
                      })}
                      <article className="card">
                        <h3>Ventas registradas en diciembre</h3>
                        <div className="stat">
                          <span className="muted small">Eventos de venta</span>
                          <strong>{n(comercial.cierre.ventas.registradasDiciembre)}</strong>
                        </div>
                        <p className="muted small" style={{ marginTop: 10 }}>
                          Última venta registrada: {comercial.cierre.ventas.ultima ?? "Sin registro"}. Propiedades en
                          Escritura / Vendido hoy: {n(comercial.cierre.ventas.propiedadesEscrituraHoy)}.
                        </p>
                        <MoneyList
                          montos={comercial.cierre.ventas.montosDiciembre}
                          empty="No hay monto de cierre de ventas en diciembre para esta sede."
                        />
                      </article>
                    </div>

                    <div className="grid-2">
                      <article className="card">
                        <h3>Primera entrada a Reserva en el periodo</h3>
                        <div className="stat">
                          <strong>{n(comercial.cierre.leadsPorEtapa.Reserva?.periodos[periodo].primeraEntrada ?? 0)}</strong>
                        </div>
                        <p className="muted small">
                          Leads hoy en etapa Reserva: {n(comercial.cierre.leadsPorEtapa.Reserva?.actualmente ?? 0)}. Sin
                          precio o sin propiedad en el detalle:{" "}
                          {n(comercial.cierre.leadsPorEtapa.Reserva?.periodos[periodo].sinPrecioOSinPropiedad ?? 0)}.
                        </p>
                        <MoneyList
                          montos={comercial.cierre.leadsPorEtapa.Reserva?.periodos[periodo].montosPrecioLista ?? {}}
                          empty="Sin precio de lista en el detalle del periodo."
                        />
                      </article>
                      <article className="card">
                        <h3>Primera entrada a Minuta en el periodo</h3>
                        <div className="stat">
                          <strong>{n(comercial.cierre.leadsPorEtapa.Minuta?.periodos[periodo].primeraEntrada ?? 0)}</strong>
                        </div>
                        <p className="muted small">
                          Leads hoy en etapa Minuta: {n(comercial.cierre.leadsPorEtapa.Minuta?.actualmente ?? 0)}. Sin
                          precio o sin propiedad en el detalle:{" "}
                          {n(comercial.cierre.leadsPorEtapa.Minuta?.periodos[periodo].sinPrecioOSinPropiedad ?? 0)}.
                        </p>
                        <MoneyList
                          montos={comercial.cierre.leadsPorEtapa.Minuta?.periodos[periodo].montosPrecioLista ?? {}}
                          empty="Sin precio de lista en el detalle del periodo."
                        />
                      </article>
                    </div>

                    <details className="audit">
                      <summary>Calidad de datos · Auditoría Pazos frente a Marketing 3.0</summary>
                      <div className="audit-grid">
                        <div className="stat">
                          <span className="muted small">Disponible sin precio en encargo activo</span>
                          <strong>{n(comercial.calidad.disponibleSinEncargo)}</strong>
                        </div>
                        <div className="stat">
                          <span className="muted small">Disponible sin cambios hace más de 30 días</span>
                          <strong>{n(comercial.calidad.disponibleSinCambio30)}</strong>
                        </div>
                        <div className="stat">
                          <span className="muted small">Vendidas sin monto de cierre</span>
                          <strong>{n(comercial.calidad.vendidasSinCierre)}</strong>
                        </div>
                        <div className="stat">
                          <span className="muted small">Disponible sin agente</span>
                          <strong>{n(comercial.calidad.disponibleSinAgente)}</strong>
                        </div>
                      </div>
                      <p className="muted small">
                        Disponible sin encargo activo se toma del hallazgo de la auditoría: propiedades Disponible sin
                        precio en el encargo. El cruce de estados es del tablero Marketing 3.0.
                      </p>
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Pazos</th>
                            <th>Estado en Pazos</th>
                            <th>Estado en Marketing 3.0</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.monday.cruce.estadoDistinto.map((row) => (
                            <tr key={row.pazos}>
                              <td>{row.pazos}</td>
                              <td>{row.pazos_estado}</td>
                              <td>{row.monday}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </details>
                  </>
                ) : (
                  <div className="grid-2">
                    <article className="card">
                      <h3>Cierre al corte</h3>
                      <p className="muted small">
                        Reservas activas: {n(comercial.cierre.activas.Reserva?.propiedades ?? 0)} · Minutas:{" "}
                        {n(comercial.cierre.activas.Minuta?.propiedades ?? 0)} · Arras:{" "}
                        {n(comercial.cierre.activas.Arras?.propiedades ?? 0)} · Ventas de diciembre:{" "}
                        {n(comercial.cierre.ventas.registradasDiciembre)}
                      </p>
                    </article>
                    <article className="card">
                      <h3>Producción al corte</h3>
                      <p className="muted small">
                        Grabaciones agendadas: {n(data.monday.pipeline.grabaciones.agendadas)} · En grabación:{" "}
                        {n(data.monday.pipeline.grabaciones.enGrabacion)} · Campañas activas:{" "}
                        {n(data.monday.campanas.estados.Activa ?? 0)}
                      </p>
                    </article>
                  </div>
                )}
              </section>
            ) : null}

            {tab === "produccion" ? (
              <section className="section">
                <h2>Producción y pauta</h2>
                <p className="lead">{data.monday.notaSede}</p>
                <div className="kpis">
                  <article className="kpi key">
                    <span>Grabación agendada</span>
                    <strong>{n(data.monday.pipeline.grabaciones.agendadas)}</strong>
                  </article>
                  <article className="kpi">
                    <span>En grabación</span>
                    <strong>{n(data.monday.pipeline.grabaciones.enGrabacion)}</strong>
                  </article>
                  <article className="kpi">
                    <span>En espera de agendamiento</span>
                    <strong>{n(data.monday.pipeline.grabaciones.esperaAgendamiento)}</strong>
                  </article>
                  <article className="kpi">
                    <span>Consulta Diego Arévalo</span>
                    <strong>{n(data.monday.pipeline.grabaciones.consultaDiego)}</strong>
                  </article>
                </div>
                <article className="card">
                  <h3>Agenda de grabación</h3>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Propiedad</th>
                        <th>Pazos</th>
                        <th>Etapa</th>
                        <th>Fecha</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.monday.pipeline.grabaciones.detalle.map((row) => (
                        <tr key={`${row.pazos}-${row.item}`}>
                          <td>{row.item}</td>
                          <td>{row.pazos}</td>
                          <td>{row.etapa}</td>
                          <td>{row.fecha_grabacion ?? "Sin fecha"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </article>
                <div className="grid-2">
                  <article className="card">
                    <h3>Audiovisual · Videos · {n(data.monday.videos.items)}</h3>
                    <Bars data={data.monday.videos.estados} />
                  </article>
                  <article className="card">
                    <h3>Diseño · Piezas · {n(data.monday.diseno.items)}</h3>
                    <Bars data={data.monday.diseno.estados} />
                  </article>
                </div>
                <article className="card">
                  <h3>Campañas · Estado · {n(data.monday.campanas.items)}</h3>
                  <Bars
                    data={{
                      Activas: data.monday.campanas.estados.Activa ?? 0,
                      "En standby": data.monday.campanas.estados["En standby"] ?? 0,
                      "Borrador en pausa": data.monday.campanas.estados["Borrador en pausa"] ?? 0,
                      "Sin montar": data.monday.campanas.estados["Sin montar"] ?? 0,
                      Finalizadas: data.monday.campanas.estados.Finalizada ?? 0,
                      Detenidas: data.monday.campanas.estados.Detenido ?? 0,
                    }}
                  />
                  <p className="muted small" style={{ marginTop: 12 }}>
                    {data.monday.campanas.nota}
                  </p>
                </article>
              </section>
            ) : null}

            {tab === "trabas" ? (
              <section className="section">
                <h2>Trabas de Dirección</h2>
                <p className="lead">
                  Solo decisiones abiertas de Eduardo García, Diego Arévalo o Gonzalo Cavero. Los casos ya cerrados no se
                  muestran. El tablero de tareas de Eduardo no se actualiza desde el 15-dic y no se usó como lista.
                </p>
                <div className="filters">
                  <div className="seg">
                    <button className={responsable === "todos" ? "active" : ""} onClick={() => setResponsable("todos")}>
                      Todos
                    </button>
                    {DIRECTORES.map((name) => (
                      <button
                        key={name}
                        className={responsable === name ? "active" : ""}
                        onClick={() => setResponsable(name)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="stack">
                  {trabasVisibles.length === 0 ? <div className="card">No hay trabas abiertas con este filtro.</div> : null}
                  {trabasVisibles.map((item) => (
                    <TrabaCard key={item.id} item={item} onDone={load} />
                  ))}
                </div>
              </section>
            ) : null}

            {tab === "optimizaciones" ? (
              <section className="section">
                <h2>Tablero de Optimizaciones</h2>
                <p className="lead">
                  Analítica deja aquí cada propuesta. Cualquiera de los tres directores puede aprobar, pedir ajuste o
                  descartar. La decisión queda guardada y visible para el resto.
                </p>
                <div className="stack">
                  {data.optimizaciones.map((item) => (
                    <OptimizacionCard key={item.id} item={item} onDone={load} />
                  ))}
                </div>
              </section>
            ) : null}

            {tab === "historial" ? (
              <section className="section">
                <h2>Historial de decisiones</h2>
                <div className="stack">
                  {historial.length === 0 ? <div className="card">Todavía no hay decisiones registradas.</div> : null}
                  {historial.map((item) => (
                    <article className="item" key={item.id}>
                      <header>
                        <div>
                          <h3>{item.propiedad}</h3>
                          <p className="meta-line">
                            {item.director} · {labelAccion(item.accion)}
                            {item.opcion ? ` · opción ${item.opcion}` : ""} · {lima(item.creadoEn)} hora de Lima
                          </p>
                        </div>
                      </header>
                      {item.comentario ? <p style={{ marginTop: 10 }}>{item.comentario}</p> : null}
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}

function TrabaCard({ item, onDone }: { item: Traba; onDone: () => Promise<void> }) {
  const [director, setDirector] = useState<Director>(item.responsable);
  const [comentario, setComentario] = useState("");
  const [busy, setBusy] = useState(false);

  async function resolver() {
    setBusy(true);
    await fetch("/api/trabas", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: item.id, director, comentario }),
    });
    setBusy(false);
    await onDone();
  }

  return (
    <article className="item">
      <header>
        <div>
          <h3>{item.titulo}</h3>
          <p className="meta-line">
            {item.responsable} · {item.sede === "lima" ? "Lima" : "Arequipa"}
            {item.pazos ? ` · Pazos ${item.pazos}` : ""}
          </p>
        </div>
        <span className="tag">{item.estado}</span>
      </header>
      <p style={{ marginTop: 12 }}>{item.detalle}</p>
      <p className="muted small" style={{ marginTop: 8 }}>
        Decisión pendiente: {item.decision}
      </p>
      <div className="decide">
        <select value={director} onChange={(event) => setDirector(event.target.value as Director)}>
          {DIRECTORES.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <textarea
          placeholder="Comentario opcional"
          value={comentario}
          onChange={(event) => setComentario(event.target.value)}
        />
      </div>
      <div className="actions">
        <button className="primary" disabled={busy} onClick={() => void resolver()}>
          Marcar como resuelta
        </button>
      </div>
    </article>
  );
}

function OptimizacionCard({ item, onDone }: { item: Optimizacion; onDone: () => Promise<void> }) {
  const lastDirector = item.ultimaDecision?.director;
  const lastOption = item.ultimaDecision?.opcion;
  const [director, setDirector] = useState<Director>(
    lastDirector === "Diego Arévalo" || lastDirector === "Gonzalo Cavero" || lastDirector === "Eduardo García"
      ? lastDirector
      : "Eduardo García",
  );
  const [opcion, setOpcion] = useState<"A" | "B" | "C">(
    lastOption === "B" || lastOption === "C" ? lastOption : "A",
  );
  const [comentario, setComentario] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function decidir(accion: "aprobar" | "pedir_ajuste" | "descartar") {
    setBusy(true);
    const response = await fetch("/api/optimizations/decisions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        optimizacionId: item.id,
        director,
        accion,
        opcion,
        comentario,
      }),
    });
    setBusy(false);
    if (!response.ok) {
      setMessage("No se pudo guardar la decisión.");
      return;
    }
    setMessage("Decisión guardada.");
    setComentario("");
    await onDone();
  }

  return (
    <article className="item">
      <header>
        <div>
          <h3>{item.propiedad}</h3>
          <p className="meta-line">
            {item.sede === "lima" ? "Lima" : "Arequipa"} · {item.tipo} · Prioridad {item.prioridad}
            {item.pazos ? ` · Pazos ${item.pazos}` : ""}
          </p>
        </div>
        <span className="tag gold">{labelEstado(item.estado)}</span>
      </header>
      {item.requiereEditorHumano ? (
        <p className="human">
          Tras la aprobación, la renovación se delega a un editor audiovisual humano. No se asigna al bot Audiovisual.
        </p>
      ) : null}
      <div className="block">
        <h4>Análisis</h4>
        <p>{item.analisis}</p>
      </div>
      <div className="block">
        <h4>Métricas actuales</h4>
        <ul>
          {item.metricas.map((metric) => (
            <li key={metric}>{metric}</li>
          ))}
        </ul>
      </div>
      <div className="block">
        <h4>Método propuesto</h4>
        <p>{item.metodo}</p>
      </div>
      <div className="block">
        <h4>Proyección de impacto</h4>
        <p>{item.proyeccion}</p>
      </div>
      <div className="block">
        <h4>Opciones</h4>
        <div className="options">
          {(["A", "B", "C"] as const).map((key) => (
            <label className="option" key={key}>
              <input type="radio" name={`opcion-${item.id}`} checked={opcion === key} onChange={() => setOpcion(key)} />
              <span>
                <strong>{key}.</strong> {item.opciones[key]}
              </span>
            </label>
          ))}
        </div>
      </div>
      {item.ultimaDecision ? (
        <p className="decision-now">
          Última decisión: {item.ultimaDecision.director} {labelAccion(item.ultimaDecision.accion).toLowerCase()}
          {item.ultimaDecision.opcion ? ` la opción ${item.ultimaDecision.opcion}` : ""} · {lima(item.ultimaDecision.creadoEn)}{" "}
          hora de Lima
          {item.ultimaDecision.comentario ? ` · ${item.ultimaDecision.comentario}` : ""}
        </p>
      ) : null}
      <div className="decide">
        <select value={director} onChange={(event) => setDirector(event.target.value as Director)}>
          {DIRECTORES.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <textarea
          placeholder="Comentario opcional"
          value={comentario}
          onChange={(event) => setComentario(event.target.value)}
        />
      </div>
      <div className="actions">
        <button className="primary" disabled={busy} onClick={() => void decidir("aprobar")}>
          Aprobar
        </button>
        <button className="secondary" disabled={busy} onClick={() => void decidir("pedir_ajuste")}>
          Pedir ajuste
        </button>
        <button className="danger" disabled={busy} onClick={() => void decidir("descartar")}>
          Descartar
        </button>
      </div>
      {message ? <p className="muted small">{message}</p> : null}
    </article>
  );
}
