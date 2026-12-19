"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Theme = "dark" | "light";
type Tab = "gerencia" | "decisiones" | "pipeline" | "proyectos" | "equipo";
type Periodo = "mes" | "trimestre" | "anio" | "personalizado";
type Sede = "todas" | "lima" | "arequipa";
type Serie = "leadsVentas" | "leadsCaptacion" | "captaciones" | "gastoPen" | "gastoUsd";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "gerencia", label: "Dashboard Gerencia" },
  { id: "decisiones", label: "Tablero de Decisiones" },
  { id: "pipeline", label: "Pipeline · Propiedades" },
  { id: "proyectos", label: "Proyectos · Dirección" },
  { id: "equipo", label: "Equipo & Bots" },
];

const DIRECTORES = ["Eduardo García", "Diego Arévalo", "Gonzalo Cavero"] as const;
const SERIES: Array<{ id: Serie; label: string }> = [
  { id: "leadsVentas", label: "Leads Ventas" },
  { id: "leadsCaptacion", label: "Leads Captación" },
  { id: "captaciones", label: "Captaciones" },
  { id: "gastoPen", label: "Gasto Meta PEN" },
  { id: "gastoUsd", label: "Gasto Meta USD" },
];

function n(value: number) {
  const [whole, fraction] = Math.abs(value).toFixed(Number.isInteger(value) ? 0 : 2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const text = fraction && !Number.isInteger(value) ? `${grouped},${fraction}` : grouped;
  return value < 0 ? `-${text}` : text;
}

function money(value: number, currency: string) {
  return currency === "PEN" || currency === "S/" ? `S/ ${n(value)}` : `US$ ${n(value)}`;
}

function limaNow() {
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date());
}

function mark(value: string) {
  if (value === "ok") return "✓";
  if (value === "curso") return "•";
  if (value === "alerta") return "!";
  return "—";
}

function stageOf(row: Record<string, unknown>, key: "voucher" | "aprob_ads") {
  const etapas = row.etapas as Record<string, string> | undefined;
  return etapas?.[key] || "pendiente";
}

function safeHref(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

type Decision = {
  id: string;
  propiedad: string;
  sede: string;
  categoria: string;
  prioridad: string;
  analisis: string;
  metricas: string[];
  metodo: string;
  proyeccion: string;
  opciones: { A: string; B: string; C: string };
  requiereEditorHumano: boolean;
  estado: string;
  historial: Array<{
    id: number;
    director: string;
    accion: string;
    opcion: string | null;
    customDecision: string | null;
    creadoEn: string;
  }>;
};

type Data = {
  meta: { corte: string; avisoPazos: string };
  assets?: { logo_dark_data_uri?: string; logo_light_data_uri?: string };
  kpis: Record<string, Record<string, Record<string, number>>>;
  diario: Array<Record<string, number | string>>;
  embudos: Record<string, { captacion: Record<string, number>; ventas: Record<string, number> }>;
  agentes: string[];
  meta_ads: {
    pen: Record<string, number | string>;
    usd: Record<string, number | string>;
    campanas: Array<Record<string, string | number | null>>;
    roas: { estado: string; nota: string };
  };
  monday: Record<string, number>;
  salud_datos_multifuente: {
    aviso: string;
    disponiblesSinPrecio: string;
    sinMovimiento30: number;
    descalces: number;
    crucesMeta: Array<{ n: number; texto: string }>;
    fuentes: string[];
    futuras: string[];
  };
  pipeline_propiedades: Array<Record<string, unknown>>;
  proyectos_v3: {
    marketing: { url: string; proyectos: Proyecto[] };
    tecnologia: { url: string; fase1: Proyecto[]; track1: Proyecto[]; track2: Proyecto[] };
  };
  equipo_humano: Array<Record<string, string | number>>;
  bots_activos: Array<{ nombre: string; zona: string; cargo: string; estado: string; avatar_data_uri?: string }>;
  decisiones: Decision[];
};

type Proyecto = {
  id: string;
  nombre: string;
  estado: string;
  prioridad: string;
  avance: number;
  fecha: string;
  responsable: string;
  nota: string;
  badge?: string;
  destacado?: boolean;
  subitems: string[];
};

export function Dashboard() {
  const [theme, setTheme] = useState<Theme>("dark");
  const [tab, setTab] = useState<Tab>("gerencia");
  const [drawer, setDrawer] = useState(false);
  const [clock, setClock] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [sede, setSede] = useState<Sede>("todas");
  const [agente, setAgente] = useState("todos");
  const [tipo, setTipo] = useState("Todos");
  const [serie, setSerie] = useState<Serie>("leadsVentas");
  const [desde, setDesde] = useState("2026-12-01");
  const [hasta, setHasta] = useState("2026-12-19");

  const load = useCallback(async () => {
    const response = await fetch("/api/tablero", { cache: "no-store" });
    if (response.status === 401) {
      window.location.reload();
      return;
    }
    if (!response.ok) {
      setError("No se pudo cargar el tablero.");
      return;
    }
    setData((await response.json()) as Data);
    setError("");
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem("gcn-theme");
    if (saved === "light" || saved === "dark") setTheme(saved);
    setClock(limaNow());
    const timer = window.setInterval(() => setClock(limaNow()), 1000);
    void load();
    const refresh = window.setInterval(() => void load(), 8000);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(refresh);
    };
  }, [load]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("gcn-theme", theme);
  }, [theme]);

  const logo = theme === "dark"
    ? data?.assets?.logo_dark_data_uri || "/logo-gcn-blanco.png"
    : data?.assets?.logo_light_data_uri || "/logo-gcn-dorado.png";

  const kpis = data?.kpis?.[sede]?.[periodo === "personalizado" ? "mes" : periodo];
  const pendientes = (data?.decisiones ?? []).filter((item) => item.estado === "abierta" || item.estado === "ajuste").length;

  const seriePuntos = useMemo(() => {
    const rows = data?.diario ?? [];
    return rows.filter((row) => {
      const fecha = String(row.fecha);
      if (periodo === "personalizado") return fecha >= desde && fecha <= hasta;
      if (periodo === "mes") return fecha >= "2026-12-01";
      return true;
    });
  }, [data, periodo, desde, hasta]);

  if (!data) {
    return <div className="boot">{error || "Cargando terminal de gerencia…"}</div>;
  }

  return (
    <div className="terminal">
      <header className="top">
        <div className="brandline">
          <img src={logo} alt="GCN" />
          <h1>Dashboard Directivo</h1>
        </div>
        <div className="top-actions">
          <time>{clock} · Lima UTC-5</time>
          <button className="ghost" onClick={() => setDrawer(true)}>Decisiones ({pendientes})</button>
          <button className="ghost" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
            {theme === "dark" ? "Light" : "Dark"}
          </button>
        </div>
      </header>
      <div className="ticker" aria-label="Métricas clave">
        <span>Captaciones {n(data.kpis.todas.mes.captaciones)}</span>
        <i>·</i>
        <span>Leads ventas {n(data.kpis.todas.mes.leadsVentas)}</span>
        <i>·</i>
        <span>Meta PEN {money(Number(data.meta_ads.pen.mes), "PEN")}</span>
        <i>·</i>
        <span>Meta USD {money(Number(data.meta_ads.usd.mes), "USD")}</span>
        <i>·</i>
        <span>Campañas {n(data.monday.campanasActivas)} activas</span>
      </div>

      <nav className="tabs">
        {TABS.map((item) => (
          <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}>
            <span>{item.label}</span>
            {item.id === "decisiones" ? <em className="tab-badge">{pendientes}</em> : null}
          </button>
        ))}
      </nav>

      {error ? <p className="banner">{error}</p> : null}

      {tab === "gerencia" ? (
        <Gerencia
          data={data}
          kpis={kpis}
          periodo={periodo}
          setPeriodo={setPeriodo}
          sede={sede}
          setSede={setSede}
          agente={agente}
          setAgente={setAgente}
          tipo={tipo}
          setTipo={setTipo}
          serie={serie}
          setSerie={setSerie}
          puntos={seriePuntos}
          desde={desde}
          hasta={hasta}
          setDesde={setDesde}
          setHasta={setHasta}
        />
      ) : null}
      {tab === "decisiones" ? <Decisiones items={data.decisiones} onDone={load} /> : null}
      {tab === "pipeline" ? <Pipeline rows={data.pipeline_propiedades} agentes={data.agentes} /> : null}
      {tab === "proyectos" ? <Proyectos data={data.proyectos_v3} /> : null}
      {tab === "equipo" ? <Equipo data={data} /> : null}

      {drawer ? (
        <aside className="drawer">
          <div className="drawer-head">
            <h2>Decisiones ({pendientes})</h2>
            <button className="ghost" onClick={() => setDrawer(false)}>Cerrar</button>
          </div>
          <Decisiones items={data.decisiones.filter((item) => item.estado !== "aprobada" && item.estado !== "descartada")} onDone={load} compact />
        </aside>
      ) : null}
    </div>
  );
}

function Gerencia(props: {
  data: Data;
  kpis?: Record<string, number>;
  periodo: Periodo;
  setPeriodo: (value: Periodo) => void;
  sede: Sede;
  setSede: (value: Sede) => void;
  agente: string;
  setAgente: (value: string) => void;
  tipo: string;
  setTipo: (value: string) => void;
  serie: Serie;
  setSerie: (value: Serie) => void;
  puntos: Array<Record<string, number | string>>;
  desde: string;
  hasta: string;
  setDesde: (value: string) => void;
  setHasta: (value: string) => void;
}) {
  const { data, kpis } = props;
  const [moneda, setMoneda] = useState("todas");
  const [estado, setEstado] = useState("todas");
  const [q, setQ] = useState("");
  const campanas = data.meta_ads.campanas.filter((row) => {
    if (props.sede !== "todas" && row.sede && row.sede !== props.sede) return false;
    if (props.agente !== "todos" && !String(row.agente || "").toLowerCase().includes(props.agente.toLowerCase())) return false;
    if (props.tipo !== "Todos" && row.tipo !== props.tipo) return false;
    if (moneda !== "todas" && row.moneda !== moneda) return false;
    if (estado !== "todas" && row.estado !== estado) return false;
    if (q && !`${row.nombre} ${row.pazos} ${row.distrito}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });
  const max = Math.max(1, ...props.puntos.map((row) => Number(row[props.serie] || 0)));
  const embudo = props.sede === "arequipa" ? data.embudos.arequipa : props.sede === "lima" ? data.embudos.lima : null;
  const captacion = embudo?.captacion ?? mergeMaps(data.embudos.lima.captacion, data.embudos.arequipa.captacion);
  const ventas = embudo?.ventas ?? mergeMaps(data.embudos.lima.ventas, data.embudos.arequipa.ventas);

  return (
    <main className="stack">
      <div className="filters">
        <Seg value={props.periodo} onChange={props.setPeriodo} options={[["mes", "Mes"], ["trimestre", "Trimestre"], ["anio", "Año"], ["personalizado", "Personalizado"]]} />
        <div className="filter-right">
          <select className="agent-select" value={props.agente} onChange={(event) => props.setAgente(event.target.value)}>
            <option value="todos">Agente</option>
            {data.agentes.map((name) => <option key={name}>{name}</option>)}
          </select>
          <span className="filter-sep" />
          <Seg value={props.tipo} onChange={props.setTipo} options={[["Todos", "Todos"], ["Agente", "Agente"], ["PS", "PS"]]} />
          <span className="filter-sep" />
          <Seg value={props.sede} onChange={props.setSede} options={[["todas", "Todas"], ["lima", "Lima"], ["arequipa", "Arequipa"]]} />
        </div>
      </div>
      {props.periodo === "personalizado" ? (
        <div className="filters">
          <input type="date" value={props.desde} onChange={(event) => props.setDesde(event.target.value)} />
          <input type="date" value={props.hasta} onChange={(event) => props.setHasta(event.target.value)} />
        </div>
      ) : null}

      <section className="kpis">
        <Kpi label="Captaciones" value={n(kpis?.captaciones ?? 0)} />
        <Kpi label="Leads Ventas" value={n(kpis?.leadsVentas ?? 0)} />
        <Kpi label="Leads Captación" value={n(kpis?.leadsCaptacion ?? 0)} />
        <Kpi label="Calificados" value={n(kpis?.calificados ?? 0)} />
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Evolución diaria</h2>
          <Seg value={props.serie} onChange={props.setSerie} options={SERIES.map((item) => [item.id, item.label])} />
        </div>
        <div className="chart">
          <div className="chart-grid" aria-hidden="true"><i /><i /><i /><i /></div>
          {props.puntos.map((row) => (
            <div className="col" key={String(row.fecha)} title={`${row.fecha}: ${row[props.serie]}`}>
              <em>{n(Number(row[props.serie] || 0))}</em>
              <b style={{ height: `${(Number(row[props.serie] || 0) / max) * 100}%` }} />
              <span>{String(row.fecha).slice(8)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="funnels">
        <article className="panel">
          <h2>1. Embudo de Captaciones</h2>
          <Bars data={captacion} />
        </article>
        <article className="panel">
          <h2>2. Embudo de Leads (Ventas)</h2>
          <Bars data={ventas} />
        </article>
      </section>

      <section className="accounts">
        <Account title={String(data.meta_ads.pen.nombre)} currency="PEN" data={data.meta_ads.pen} />
        <Account title={String(data.meta_ads.usd.nombre)} currency="USD" data={data.meta_ads.usd} />
        <article className="panel pending">
          <h2>ROAS <em>[pendiente]</em></h2>
          <p>{data.meta_ads.roas.nota}</p>
        </article>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Campañas</h2>
          <div className="filters">
            <Seg value={moneda} onChange={setMoneda} options={[["todas", "PEN/USD"], ["PEN", "PEN"], ["USD", "USD"]]} />
            <select value={estado} onChange={(event) => setEstado(event.target.value)}>
              <option value="todas">Estado</option>
              {["Activa", "En standby", "Finalizada", "Borrador en pausa", "Sin montar", "Detenido"].map((item) => <option key={item}>{item}</option>)}
            </select>
            <input placeholder="Buscar campaña" value={q} onChange={(event) => setQ(event.target.value)} />
          </div>
        </div>
        <table>
          <thead><tr><th>Campaña</th><th>Cuenta</th><th>Estado</th><th>Gasto mes</th><th>Leads 7d</th></tr></thead>
          <tbody>
            {campanas.slice(0, 40).map((row) => (
              <tr key={String(row.id)}>
                <td>{String(row.nombre)}</td>
                <td>{String(row.moneda || "—")}</td>
                <td>{String(row.estado || "—")}</td>
                <td>{row.gastoMes == null ? "—" : n(Number(row.gastoMes))}</td>
                <td>{n(Number(row.leads7d || 0))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Pulso Operativo</h2>
        <div className="pulse">
        <Pulse title="Campañas" a={`${data.monday.campanasActivas} activas`} b={`${data.monday.campanasStandby} standby`} pct={data.monday.campanasActivas / (data.monday.campanasActivas + data.monday.campanasStandby)} />
        <Pulse title="Grabaciones" a={`${data.monday.grabacionesAgendadas} agendadas`} b={`${data.monday.grabacionesEnCurso} en curso`} pct={0.7} />
        <Pulse title="Audiovisual" a={`${data.monday.audiovisualCola} cola abierta`} b={`${data.monday.audiovisualCambios} cambios`} pct={0.62} />
        <Pulse title="Diseño" a={`${data.monday.disenoCola} cola abierta`} b={`${data.monday.disenoCambios} cambios`} pct={0.58} />
        </div>
      </section>

      <section className="panel">
        <h2>Salud de Datos</h2>
        <p className="muted">{data.salud_datos_multifuente.aviso}</p>
        <div className="health">
          <span>Disponibles sin precio {data.salud_datos_multifuente.disponiblesSinPrecio}</span>
          <span>{data.salud_datos_multifuente.sinMovimiento30} &gt;30d sin movimiento</span>
          <span>{data.salud_datos_multifuente.descalces} descalces Pazos/Monday</span>
        </div>
        <ul>
          {data.salud_datos_multifuente.crucesMeta.map((item) => <li key={item.texto}>{item.n} · {item.texto}</li>)}
        </ul>
        <p className="muted">Fuentes: {data.salud_datos_multifuente.fuentes.join(" × ")}. Portales y TikTok quedan como slots futuros.</p>
      </section>
    </main>
  );
}

function Decisiones({ items, onDone, compact }: { items: Decision[]; onDone: () => Promise<void>; compact?: boolean }) {
  const [estado, setEstado] = useState("Pendientes");
  const [categoria, setCategoria] = useState("Todas");
  const categorias = ["Todas", ...Array.from(new Set(items.map((item) => item.categoria)))];
  const visibles = items.filter((item) => {
    if (categoria !== "Todas" && item.categoria !== categoria) return false;
    if (estado === "Pendientes") return item.estado === "abierta" || item.estado === "ajuste";
    if (estado === "Aprobadas") return item.estado === "aprobada";
    if (estado === "Descartadas") return item.estado === "descartada";
    return true;
  });
  return (
    <main className={compact ? "stack tight" : "stack"}>
      {!compact ? (
        <div className="filters">
          <Seg value={estado} onChange={setEstado} options={[["Pendientes", "Pendientes"], ["Aprobadas", "Aprobadas"], ["Descartadas", "Descartadas"], ["Todas", "Todas"]]} />
          <select value={categoria} onChange={(event) => setCategoria(event.target.value)}>
            {categorias.map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
      ) : null}
      {visibles.map((item) => <DecisionCard key={item.id} item={item} onDone={onDone} />)}
    </main>
  );
}

function DecisionCard({ item, onDone }: { item: Decision; onDone: () => Promise<void> }) {
  const [director, setDirector] = useState<(typeof DIRECTORES)[number]>("Eduardo García");
  const [opcion, setOpcion] = useState<"A" | "B" | "C">("A");
  const [custom, setCustom] = useState("");
  const [message, setMessage] = useState("");
  const video = item.requiereEditorHumano || /video/i.test(`${item.metodo} ${custom} ${item.opciones[opcion]}`);

  async function decidir(status: "approved" | "dismissed") {
    const response = await fetch("/api/optimizations/decisions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        optimizacionId: item.id,
        director,
        status,
        selectedOption: custom.trim() ? undefined : opcion,
        customDecision: custom.trim() || undefined,
      }),
    });
    if (!response.ok) {
      setMessage("No se pudo guardar la decisión.");
      return;
    }
    setMessage("Decisión guardada.");
    setCustom("");
    await onDone();
    window.setTimeout(() => setMessage("Decisión guardada."), 0);
  }

  return (
    <article className="panel decision">
      <header>
        <div>
          <h3>{item.propiedad}</h3>
          <p className="muted">{item.categoria} · {item.prioridad} · {item.sede}</p>
        </div>
        <span className="tag">{item.estado}</span>
      </header>
      <p>{item.analisis}</p>
      <ul>{item.metricas.map((metric) => <li key={metric}>{metric}</li>)}</ul>
      <p><strong>Método.</strong> {item.metodo}</p>
      <p><strong>Proyección.</strong> {item.proyeccion}</p>
      <div className="options">
        {(["A", "B", "C"] as const).map((key) => (
          <label key={key}>
            <input type="radio" checked={opcion === key && !custom} onChange={() => { setOpcion(key); setCustom(""); }} />
            <span><b>{key}.</b> {item.opciones[key]}</span>
          </label>
        ))}
      </div>
      <label className="custom">
        Otra decisión / instrucción personalizada
        <textarea value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="Escribe una opción distinta a las propuestas" />
      </label>
      {video ? <p className="note">Se delega a editor audiovisual humano y se notifica en audiovisuales 🐺🌐</p> : null}
      <div className="decide">
        <select value={director} onChange={(event) => setDirector(event.target.value as (typeof DIRECTORES)[number])}>
          {DIRECTORES.map((name) => <option key={name}>{name}</option>)}
        </select>
        <button className="primary" onClick={() => void decidir("approved")}>Aprobar</button>
        <button className="danger" onClick={() => void decidir("dismissed")}>Descartar</button>
      </div>
      {item.historial[0] ? (
        <p className="muted">Última: {item.historial[0].director} · {item.historial[0].customDecision || `opción ${item.historial[0].opcion || "—"}`} · {new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(item.historial[0].creadoEn))} hora de Lima</p>
      ) : null}
      {message ? <p className="muted">{message}</p> : null}
    </article>
  );
}

function Pipeline({ rows, agentes }: { rows: Array<Record<string, unknown>>; agentes: string[] }) {
  const [kpi, setKpi] = useState("");
  const [q, setQ] = useState("");
  const [agente, setAgente] = useState("todos");
  const [open, setOpen] = useState<string | null>(null);
  const filtered = rows.filter((row) => {
    if (kpi === "urgente" && !row.urgente) return false;
    if (kpi === "video" && !row.faltaVideo) return false;
    if (kpi === "portal" && !row.faltaPortal) return false;
    if (kpi === "pauta" && !row.sinPauta) return false;
    if (kpi === "voucher" && !row.faltaVoucher) return false;
    if (kpi === "aprob" && !row.esperaAprob) return false;
    if (agente !== "todos" && row.agente !== agente) return false;
    if (q && !`${row.propiedad} ${row.pazos} ${row.distrito} ${row.agente}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });
  const count = (key: string) => rows.filter((row) => row[key]).length;
  return (
    <main className="stack">
      <div className="kpis mini">
        <button onClick={() => setKpi(kpi === "urgente" ? "" : "urgente")}>Urgentes / Atraso · {count("urgente")}</button>
        <button onClick={() => setKpi(kpi === "video" ? "" : "video")}>Falta video o creativos · {count("faltaVideo")}</button>
        <button onClick={() => setKpi(kpi === "portal" ? "" : "portal")}>Falta portal · {count("faltaPortal")}</button>
        <button onClick={() => setKpi(kpi === "pauta" ? "" : "pauta")}>Sin pauta / 0 leads · {count("sinPauta")}</button>
        <button onClick={() => setKpi(kpi === "voucher" ? "" : "voucher")}>Falta voucher · {count("faltaVoucher")}</button>
        <button onClick={() => setKpi(kpi === "aprob" ? "" : "aprob")}>Esperando aprob. ads · {count("esperaAprob")}</button>
      </div>
      <div className="filters">
        <input placeholder="Buscar propiedad" value={q} onChange={(event) => setQ(event.target.value)} />
        <select value={agente} onChange={(event) => setAgente(event.target.value)}>
          <option value="todos">Agente</option>
          {agentes.map((name) => <option key={name}>{name}</option>)}
        </select>
      </div>
      <table className="pipe">
        <thead>
          <tr><th>Propiedad</th><th>Pazos</th><th>Grabación</th><th>Video</th><th>Creativos</th><th>Portales</th><th>Meta Ads</th><th>Voucher</th><th>Aprob. Ads</th><th>Estado</th></tr>
        </thead>
        <tbody>
          {filtered.map((row) => {
            const portales = row.portales as Record<string, boolean>;
            return (
              <FragmentRow key={String(row.id)} row={row} portales={portales} open={open === row.id} onToggle={() => setOpen(open === row.id ? null : String(row.id))} />
            );
          })}
        </tbody>
      </table>
    </main>
  );
}

function FragmentRow({ row, portales, open, onToggle }: { row: Record<string, unknown>; portales: Record<string, boolean>; open: boolean; onToggle: () => void }) {
  return (
    <>
      <tr onClick={onToggle}>
        <td>
          <strong>{String(row.propiedad)}</strong>
          <small>{String(row.distrito || "Sin distrito")} · {String(row.agente)}</small>
          {row.urgente ? <em className="tag">URGENTE</em> : row.atrasoDias ? <em className="tag">+{String(row.atrasoDias)}d</em> : null}
        </td>
        <td className={String(row.pazosMark)}>{mark(String(row.pazosMark))}</td>
        <td className={String(row.grabacion)}>{mark(String(row.grabacion))}</td>
        <td className={String(row.video)}>{mark(String(row.video))}</td>
        <td className={String(row.creativos)}>{mark(String(row.creativos))}</td>
        <td className="ports">{(["U", "A", "P", "M"] as const).map((key) => <i key={key} className={portales?.[key] ? "on" : ""}>{key}</i>)}</td>
        <td className={String(row.meta)}>{mark(String(row.meta))}</td>
        <td className={stageOf(row, "voucher")} title={String(row.voucherTip || "")}>{mark(stageOf(row, "voucher"))}</td>
        <td className={stageOf(row, "aprob_ads")} title={String(row.aprobTip || "")}>{mark(stageOf(row, "aprob_ads"))}</td>
        <td className="focus">{String(row.siguiente)}</td>
      </tr>
      {open ? (
        <tr className="detail">
          <td colSpan={10}>
            Pazos {String(row.pazos || "—")} · {row.dias == null ? "sin fecha de etapa" : `${row.dias} días en proceso`} · {String(row.etapa)} · falta: {String(row.siguiente)}
            {Array.isArray(row.links) && row.links.length ? (
              <span> · {(row.links as Array<{ portal: string; url: string }>).slice(0, 4).map((link) => {
                const href = safeHref(link.url);
                return href ? <a key={href} href={href} target="_blank" rel="noreferrer">{link.portal || "Portal"}</a> : null;
              })}</span>
            ) : null}
          </td>
        </tr>
      ) : null}
    </>
  );
}

function Proyectos({ data }: { data: Data["proyectos_v3"] }) {
  const [area, setArea] = useState("Todos");
  const [estado, setEstado] = useState("Todos");
  const [open, setOpen] = useState<Record<string, boolean>>({ "13835900269": true });
  const match = (item: Proyecto) => (estado === "Todos" || item.estado === estado);
  const marketing = data.marketing.proyectos.filter(match);
  const tech = [...data.tecnologia.fase1, ...data.tecnologia.track1, ...data.tecnologia.track2].filter(match);
  function toggleAll(expand: boolean) {
    const next: Record<string, boolean> = {};
    for (const item of [...data.marketing.proyectos, ...tech]) next[item.id] = expand;
    setOpen(next);
  }
  return (
    <main className="stack projects">
      <div className="filters">
        <Seg value={area} onChange={setArea} options={[["Todos", "Todos"], ["Dirección de Marketing", "Dirección de Marketing"], ["Dirección Tecnológica", "Dirección Tecnológica"]]} />
        <select value={estado} onChange={(event) => setEstado(event.target.value)}>
          {["Todos", "En curso", "Planificado", "Completado"].map((item) => <option key={item}>{item}</option>)}
        </select>
        <button className="ghost" onClick={() => toggleAll(true)}>Expandir todas</button>
        <button className="ghost" onClick={() => toggleAll(false)}>Contraer todas</button>
      </div>
      {area !== "Dirección Tecnológica" ? (
        <section className="panel">
          <h2>Dirección de Marketing <small>Siempre activo · Eduardo</small></h2>
          <a href={data.marketing.url} target="_blank" rel="noreferrer">Abrir tablero Monday</a>
          {marketing.map((item) => <ProjectCard key={item.id} item={item} open={Boolean(open[item.id])} onToggle={() => setOpen({ ...open, [item.id]: !open[item.id] })} />)}
        </section>
      ) : null}
      {area !== "Dirección de Marketing" ? (
        <section className="panel">
          <h2>Dirección Tecnológica</h2>
          <a href={data.tecnologia.url} target="_blank" rel="noreferrer">Abrir tablero Monday</a>
          <h3>Fase 1 Cumplida</h3>
          {data.tecnologia.fase1.filter(match).map((item) => <ProjectCard key={item.id} item={item} open={Boolean(open[item.id])} onToggle={() => setOpen({ ...open, [item.id]: !open[item.id] })} />)}
          <h3>Track 1 · MVP Grok Bot (Eduardo · 6 ítems)</h3>
          {data.tecnologia.track1.filter(match).map((item) => <ProjectCard key={item.id} item={item} open={Boolean(open[item.id])} onToggle={() => setOpen({ ...open, [item.id]: !open[item.id] })} />)}
          <h3>Track 2 · Sistema Operativo GCN (Matías · Mes 1–6 · 8 apps)</h3>
          {data.tecnologia.track2.filter(match).map((item) => <ProjectCard key={item.id} item={item} open={Boolean(open[item.id])} onToggle={() => setOpen({ ...open, [item.id]: !open[item.id] })} />)}
        </section>
      ) : null}
    </main>
  );
}

function ProjectCard({ item, open, onToggle }: { item: Proyecto; open: boolean; onToggle: () => void }) {
  return (
    <article className={`project ${item.destacado ? "hot" : ""}`}>
      <button className="project-head" onClick={onToggle}>
        <span>{item.nombre}</span>
        <span>{item.avance}%</span>
      </button>
      <p className="muted">{item.estado} · {item.prioridad} · {item.responsable} · {item.fecha}</p>
      {item.badge ? <em className="tag">{item.badge}</em> : null}
      <p>{item.nota}</p>
      {open ? <ul>{item.subitems.map((sub) => <li key={sub}>{sub}</li>)}</ul> : null}
    </article>
  );
}

function Equipo({ data }: { data: Data }) {
  const [view, setView] = useState<"oficina" | "tabla">("oficina");
  const [bot, setBot] = useState<Data["bots_activos"][number] | null>(null);
  const zonas = ["Dirección & Atención", "Producción Creativa", "Tráfico & Pauta", "Portales, Community & Inteligencia"];
  return (
    <main className="stack">
      <section className="panel">
        <h2>Equipo Humano</h2>
        <div className="people">
          {data.equipo_humano.map((person) => (
            <article key={String(person.nombre)} className="person">
              <div className="avatar">{String(person.nombre).slice(0, 1)}</div>
              <h3>{String(person.nombre)}</h3>
              <p className="muted">{String(person.rol)}</p>
              <p>{String(person.tareasSemana)} tareas · {String(person.aTiempo)} a tiempo · {String(person.atrasadas)} atrasadas</p>
              <div className="meter"><b style={{ width: `${person.capacidad}%` }} /></div>
              <span>{String(person.capacidad)}% · {String(person.estado)}</span>
            </article>
          ))}
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>Oficina Virtual 2D · 20 bots</h2>
          <Seg value={view} onChange={setView} options={[["oficina", "Oficina Virtual 2D"], ["tabla", "Tabla/Directorio"]]} />
        </div>
        {view === "oficina" ? zonas.map((zona) => (
          <div key={zona} className="zone">
            <h3>{zona}</h3>
            <div className="bots">
              {data.bots_activos.filter((item) => item.zona === zona).map((item) => (
                <button key={item.nombre} className="bot" onClick={() => setBot(item)}>
                  {item.avatar_data_uri ? <img src={item.avatar_data_uri} alt="" /> : <i>{item.cargo.slice(0, 1)}</i>}
                  <span>{item.nombre}</span>
                  <em className="pulse-dot" />
                </button>
              ))}
            </div>
          </div>
        )) : (
          <table>
            <thead><tr><th>Bot</th><th>Zona</th><th>Cargo</th><th>Estado</th></tr></thead>
            <tbody>
              {data.bots_activos.map((item) => (
                <tr key={item.nombre} onClick={() => setBot(item)}><td>{item.nombre}</td><td>{item.zona}</td><td>{item.cargo}</td><td>{item.estado}</td></tr>
              ))}
            </tbody>
          </table>
        )}
        {bot ? <p className="note">{bot.nombre} · {bot.cargo} · {bot.zona} · {bot.estado}</p> : null}
      </section>
    </main>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return <article className="kpi"><span>{label}</span><strong>{value}</strong></article>;
}

function Account({ title, currency, data }: { title: string; currency: string; data: Record<string, number | string> }) {
  return (
    <article className="panel">
      <h2>{title}</h2>
      <p>Mes {money(Number(data.mes), currency)} · YTD {money(Number(data.ytd), currency)}</p>
      <p>7d {money(Number(data.d7), currency)} · Hoy {money(Number(data.hoy), currency)}</p>
      <p>{n(Number(data.leads))} leads · CPL {money(Number(data.cpl), currency)}</p>
      <p>{n(Number(data.activas))} activas / {n(Number(data.pausadas))} pausadas</p>
      <p>{n(Number(data.activasSinLeads7d))} activas con gasto y 0 leads en 7d</p>
    </article>
  );
}

function Pulse({ title, a, b, pct }: { title: string; a: string; b: string; pct: number }) {
  return (
    <article className="panel">
      <h3>{title}</h3>
      <p>{a}</p>
      <p className="muted">{b}</p>
      <div className="meter"><b style={{ width: `${Math.round(pct * 100)}%` }} /></div>
    </article>
  );
}

function Bars({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data);
  const max = Math.max(1, ...entries.map(([, value]) => value));
  return (
    <div className="bars">
      {entries.map(([label, value]) => (
        <div key={label}><span>{label}</span><i style={{ width: `${(value / max) * 100}%` }} /><b>{n(value)}</b></div>
      ))}
    </div>
  );
}

function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (value: T) => void; options: Array<[T, string]> }) {
  return (
    <div className="seg">
      {options.map(([id, label]) => (
        <button key={id} className={value === id ? "active" : ""} onClick={() => onChange(id)}>{label}</button>
      ))}
    </div>
  );
}

function mergeMaps(a: Record<string, number>, b: Record<string, number>) {
  const out = { ...a };
  for (const [key, value] of Object.entries(b)) out[key] = (out[key] ?? 0) + value;
  return out;
}
