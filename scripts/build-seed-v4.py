#!/usr/bin/env python3
"""Build the v4 dashboard seed from Pazos exports and Monday board reads. No invented figures."""

from __future__ import annotations

import csv
import json
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

LIMA = timezone(timedelta(hours=-5))
CORTE = date(2026, 12, 19)
OUT = Path("/workspace/src/data/seed.json")
PIPELINE_JSON = Path("/home/ubuntu/.cursor/projects/workspace/agent-tools/25603f68-4980-4b6d-b260-69f3538e510e.txt")
CAMPAIGNS_JSON = Path("/home/ubuntu/.cursor/projects/workspace/agent-tools/4b08cf1c-7442-442e-90b7-b5e97b49718c.txt")

PERIODS = {
    "mes": (date(2026, 12, 1), CORTE),
    "trimestre": (date(2026, 10, 1), CORTE),
    "anio": (date(2026, 1, 1), CORTE),
    "hoy": (CORTE, CORTE),
    "ult7": (date(2026, 12, 13), CORTE),
}


def lima_day(value: str | None) -> date | None:
    if not value:
        return None
    text = value.replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(text)
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(LIMA).date()


def spend_day(value: str) -> date:
    return datetime.fromisoformat(value.replace("Z", "+00:00")).date()


def in_period(day: date | None, period: str) -> bool:
    if not day:
        return False
    start, end = PERIODS[period]
    return start <= day <= end


def read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def company_metrics(root: Path, sede: str) -> dict:
    leads = [row for row in read_csv(root / "leads.csv") if not row.get("deletedAt")]
    stages = {row["id"]: row for row in read_csv(root / "stages.csv")}
    entries = read_csv(root / "stage_entries.csv")
    properties = [row for row in read_csv(root / "properties.csv") if not row.get("deletedAt")]
    agents = {row["id"]: row.get("name") or row.get("nombre") or "" for row in read_csv(root / "agents.csv")}

    captado_ids = {sid for sid, stage in stages.items() if stage["name"].strip() == "Captado"}
    calificado_ids = {sid for sid, stage in stages.items() if stage["name"].strip() == "Calificado"}
    won_sale = {sid for sid, stage in stages.items() if stage.get("isWon") == "true" and "Escritura" in stage["name"]}

    first_captado: dict[str, date] = {}
    first_calificado: dict[str, date] = {}
    for entry in entries:
        day = lima_day(entry.get("enteredAt") or entry.get("createdAt") or entry.get("at"))
        lead_id = entry.get("leadId")
        stage_id = entry.get("stageId") or entry.get("funnelStageId")
        if not day or not lead_id:
            continue
        if stage_id in captado_ids:
            prev = first_captado.get(lead_id)
            if prev is None or day < prev:
                first_captado[lead_id] = day
        if stage_id in calificado_ids:
            prev = first_calificado.get(lead_id)
            if prev is None or day < prev:
                first_calificado[lead_id] = day

    lead_by_id = {row["id"]: row for row in leads}
    periodos = {}
    daily = defaultdict(lambda: {"leadsVentas": 0, "leadsCaptacion": 0, "captaciones": 0})
    for period in PERIODS:
        created = [row for row in leads if in_period(lima_day(row.get("createdAt")), period)]
        sale = [row for row in created if row.get("intent") == "SALE"]
        acq = [row for row in created if row.get("intent") == "ACQUISITION"]
        captados = [
            lead_id
            for lead_id, day in first_captado.items()
            if in_period(day, period) and lead_by_id.get(lead_id, {}).get("intent") == "ACQUISITION"
        ]
        calificados = [
            row
            for row in acq
            if row["id"] in first_calificado or (stages.get(row.get("funnelStageId") or "", {}).get("name") == "Calificado")
        ]
        periodos[period] = {
            "leadsVentas": len(sale),
            "leadsCaptacion": len(acq),
            "leadsVentasSinAgente": sum(1 for row in sale if not row.get("assignedToId")),
            "leadsCaptacionSinAgente": sum(1 for row in acq if not row.get("assignedToId")),
            "captaciones": len(captados),
            "calificados": len(calificados),
            "propiedadesCreadas": sum(1 for row in properties if in_period(lima_day(row.get("createdAt")), period)),
        }

    for row in leads:
        day = lima_day(row.get("createdAt"))
        if day and date(2026, 12, 1) <= day <= CORTE:
            key = "leadsVentas" if row.get("intent") == "SALE" else "leadsCaptacion"
            daily[day.isoformat()][key] += 1
    for lead_id, day in first_captado.items():
        if date(2026, 12, 1) <= day <= CORTE and lead_by_id.get(lead_id, {}).get("intent") == "ACQUISITION":
            daily[day.isoformat()]["captaciones"] += 1

    stage_counts = Counter()
    for row in leads:
        if row.get("intent") != "ACQUISITION":
            continue
        if not in_period(lima_day(row.get("createdAt")), "mes"):
            continue
        stage_counts[stages.get(row.get("funnelStageId") or "", {}).get("name") or "Sin etapa"] += 1
    sale_stage = Counter()
    for row in leads:
        if row.get("intent") != "SALE":
            continue
        if not in_period(lima_day(row.get("createdAt")), "mes"):
            continue
        sale_stage[stages.get(row.get("funnelStageId") or "", {}).get("name") or "Sin etapa"] += 1

    agent_names = sorted({name for name in agents.values() if name})
    return {
        "sede": sede,
        "periodos": periodos,
        "diario": [{"fecha": day, **daily[day]} for day in sorted(daily)],
        "embudoCaptacion": dict(stage_counts.most_common(8)),
        "embudoVentas": dict(sale_stage.most_common(8)),
        "agentes": agent_names,
        "propiedades": len(properties),
    }


def portal_index() -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = defaultdict(list)
    for root, sede in ((Path("/tmp/pazos-lima"), "lima"), (Path("/tmp/pazos-aqp"), "arequipa")):
        props = {row["id"]: row for row in read_csv(root / "properties.csv")}
        for link in read_csv(root / "portal_links.csv"):
            if link.get("deletedAt"):
                continue
            prop = props.get(link.get("propertyId") or "")
            if not prop:
                continue
            code = (prop.get("code") or "").strip()
            if not code:
                continue
            out[code].append(
                {
                    "portal": link.get("portal") or link.get("label") or "",
                    "url": link.get("url") or "",
                    "activo": (link.get("active") or "").lower() in {"true", "1", "t"},
                    "sede": sede,
                }
            )
    return out


def stage_mark(value: str | None, done: set[str], doing: set[str], bad: set[str]) -> str:
    text = (value or "").strip()
    if text in done:
        return "ok"
    if text in bad:
        return "alerta"
    if text in doing:
        return "curso"
    return "pendiente"


def build_pipeline(portals: dict[str, list[dict]]) -> list[dict]:
    raw = json.loads(PIPELINE_JSON.read_text())
    rows = []
    today = CORTE
    for item in raw["items"]:
        cols = item.get("column_values") or {}
        pazos = (cols.get("text_mm9wp5yx") or "").strip()
        etapa = cols.get("color_mm9w2sj0") or ""
        video = cols.get("color_mm9wbenq")
        creativos = cols.get("color_mm9wmj1n")
        portales_estado = cols.get("color_mm9w3sqd")
        meta = cols.get("color_mm9wwk3y")
        fecha_etapa = cols.get("date_mm9w10b6")
        dias = None
        if fecha_etapa:
            try:
                dias = (today - date.fromisoformat(fecha_etapa[:10])).days
            except ValueError:
                dias = None
        links = portals.get(pazos, [])
        published = {
            "U": any("urbania" in (link["portal"] or "").lower() or "urbania" in (link["url"] or "").lower() for link in links if link["activo"]),
            "A": any("adondevivir" in (link["portal"] or "").lower() or "adondevivir" in (link["url"] or "").lower() for link in links if link["activo"]),
            "P": any("properati" in (link["portal"] or "").lower() or "properati" in (link["url"] or "").lower() for link in links if link["activo"]),
            "M": any("marketplace" in (link["portal"] or "").lower() or "facebook" in (link["portal"] or "").lower() for link in links if link["activo"]),
        }
        falta_video = video not in {"Listo"} or "Video" in (cols.get("dropdown_mm9wm3q1") or "")
        falta_creativos = creativos not in {"Listo"}
        falta_portal = portales_estado not in {"Publicado"} and not any(published.values())
        gasto = cols.get("numeric_mm9w3td6")
        sin_pauta = etapa not in {"Campañas activas", "En optimización"} or meta not in {"Lanzado"}
        urgente = etapa in {"Grabación agendada", "En grabación", "Consulta Diego Arévalo"} or (dias is not None and dias >= 7 and etapa not in {"Campañas activas", "Vendida", "Fuera de venta", "Campaña finalizada", "Reservada"})
        if falta_video or falta_creativos:
            siguiente = "Falta video" if falta_video else "Falta creativos"
        elif falta_portal:
            siguiente = "Subir portales"
        elif etapa == "Campañas activas":
            siguiente = "Activa"
        elif etapa:
            siguiente = etapa
        else:
            siguiente = "Sin etapa"
        rows.append(
            {
                "id": item["id"],
                "propiedad": item["name"],
                "pazos": pazos or None,
                "agente": cols.get("text_mm9wck9k") or "Sin agente",
                "tipo": cols.get("color_mm9whv4x") or "",
                "sede": (cols.get("color_mm9w1wwv") or "").lower() or "lima",
                "distrito": cols.get("text_mm9xy4xa") or "",
                "etapa": etapa,
                "estadoPazos": cols.get("color_mm9wy9fs") or "",
                "dias": dias,
                "urgente": urgente,
                "atrasoDias": dias if dias and dias > 0 else None,
                "pazosMark": "ok" if cols.get("color_mm9wy9fs") else "pendiente",
                "grabacion": stage_mark(
                    etapa,
                    {"En edición", "En diseño", "En aprobación agente", "Listo para lanzar", "Montando campaña", "Campañas activas", "En optimización", "Campaña finalizada", "Vendida", "Reservada"},
                    {"Grabación agendada", "En grabación", "En espera de agendamiento"},
                    {"Consulta Diego Arévalo"},
                ),
                "video": stage_mark(video, {"Listo"}, {"En curso"}, set()),
                "creativos": stage_mark(creativos, {"Listo"}, {"En curso"}, set()),
                "portales": published,
                "portalesEstado": portales_estado or "",
                "meta": stage_mark(meta, {"Lanzado"}, {"Listo"}, {"Falta"}),
                "siguiente": siguiente[:28],
                "faltaVideo": bool(falta_video or falta_creativos),
                "faltaPortal": bool(falta_portal),
                "sinPauta": bool(sin_pauta),
                "gastoMeta": float(gasto) if gasto not in (None, "") else None,
                "links": [{"portal": link["portal"], "url": link["url"]} for link in links if link["url"]],
                "grupo": (item.get("group") or {}).get("title") or "",
            }
        )
    return rows


def build_campaigns() -> list[dict]:
    raw = json.loads(CAMPAIGNS_JSON.read_text())
    spend_rows = read_csv(Path("/tmp/pazos-lima/ad_spend.csv"))
    leads = read_csv(Path("/tmp/pazos-lima/leads.csv")) + read_csv(Path("/tmp/pazos-aqp/leads.csv"))
    spend_by = defaultdict(lambda: {"mes": 0.0, "d7": 0.0})
    for row in spend_rows:
        day = spend_day(row["date"])
        amount = float(row.get("spend") or 0)
        cid = row.get("campaignId") or ""
        if date(2026, 12, 1) <= day <= date(2026, 12, 18):
            spend_by[cid]["mes"] += amount
        if date(2026, 12, 12) <= day <= date(2026, 12, 18):
            spend_by[cid]["d7"] += amount
    leads_by = Counter()
    leads7 = Counter()
    for row in leads:
        cid = row.get("adCampaignId") or ""
        day = lima_day(row.get("createdAt"))
        if not cid or not day:
            continue
        if date(2026, 12, 1) <= day <= CORTE:
            leads_by[cid] += 1
        if date(2026, 12, 13) <= day <= CORTE:
            leads7[cid] += 1
    out = []
    for item in raw["items"]:
        cols = item.get("column_values") or {}
        cid = (cols.get("text_mm9w69gs") or "").strip()
        moneda = cols.get("color_mm9wvrj4") or ""
        estado = cols.get("color_mm9w9aa5") or ""
        gasto_mes = round(spend_by[cid]["mes"], 2) if cid else None
        out.append(
            {
                "id": item["id"],
                "nombre": item["name"],
                "pazos": cols.get("text_mm9wmkxx") or None,
                "agente": cols.get("text_mm9wawh8") or "",
                "distrito": cols.get("text_mm9w11nz") or "",
                "tipo": cols.get("color_mm9wac0v") or "",
                "estado": estado,
                "moneda": moneda,
                "sede": (cols.get("color_mm9ww9dn") or "").lower(),
                "campaignId": cid or None,
                "gastoMes": gasto_mes,
                "gasto7d": round(spend_by[cid]["d7"], 2) if cid else None,
                "leadsMes": leads_by[cid] if cid else 0,
                "leads7d": leads7[cid] if cid else 0,
                "video": cols.get("color_mm9wqmc5") or "",
                "estaticos": cols.get("color_mm9wf2ms") or "",
            }
        )
    return out


def daily_spend() -> list[dict]:
    rows = read_csv(Path("/tmp/pazos-lima/ad_spend.csv"))
    daily = defaultdict(lambda: {"gastoPen": 0.0, "gastoUsd": 0.0})
    for row in rows:
        day = spend_day(row["date"])
        if date(2026, 12, 1) <= day <= date(2026, 12, 18):
            key = "gastoPen" if row["currency"] == "PEN" else "gastoUsd"
            daily[day.isoformat()][key] += float(row.get("spend") or 0)
    return [
        {"fecha": day, "gastoPen": round(vals["gastoPen"], 2), "gastoUsd": round(vals["gastoUsd"], 2)}
        for day, vals in sorted(daily.items())
    ]


def projects() -> dict:
    marketing = [
        {
            "id": "13835900269",
            "nombre": "Embudo de Captación de Propiedades (Ads → Asignación Pazos por distrito)",
            "estado": "En curso",
            "prioridad": "Crítica",
            "avance": 15,
            "fecha": "2026-12-20",
            "responsable": "Eduardo García",
            "nota": "Formularios de Ads que captan propietarios y asignan automáticamente en Pazos según distrito. Meta: armar este fin de semana.",
            "badge": "FIN DE SEMANA · 20 DIC",
            "destacado": True,
            "subitems": [
                "Estrategia y formularios de Ads de captación de propietarios",
                "Automatizaciones de bienvenida, avisos y seguimiento de captación",
                "Sistema de asignación automática en Pazos según distrito y agente",
            ],
        },
        {
            "id": "13835797830",
            "nombre": "Estrategia de Ads y Performance GCN",
            "estado": "En curso",
            "prioridad": "Alta",
            "avance": 65,
            "fecha": "2027-01-31",
            "responsable": "Eduardo García",
            "nota": "Arquitectura de campañas PEN/USD, optimización de CPL, control de gasto sin leads y escalamiento de cuentas.",
            "subitems": [
                "Optimización de CPL y renovación creativa vía Tablero de Decisiones",
                "Estandarización de formularios Meta Lead Ads conectados a Pazos",
                "Control diario de gasto sin leads y alertas en cuentas PEN/USD",
            ],
        },
        {
            "id": "13835786905",
            "nombre": "Análisis Profundo de Métricas (Producción, Marketing y Ads)",
            "estado": "En curso",
            "prioridad": "Alta",
            "avance": 75,
            "fecha": "2026-12-30",
            "responsable": "Eduardo García",
            "nota": "Integración de KPIs de Pazos, Monday y Meta Ads; auditoría de calidad de datos y atribución real.",
            "subitems": [
                "Auditoría multifuente Pazos + Monday + Meta Ads (PEN/USD)",
                "Alertas de salud de datos y actualización de agentes en Pazos",
                "Embudo real de atribución Captaciones → Leads → Visitas → Cierres",
            ],
        },
        {
            "id": "13835769758",
            "nombre": "Plan Estratégico de Marketing 2027",
            "estado": "En curso",
            "prioridad": "Alta",
            "avance": 40,
            "fecha": "2027-01-15",
            "responsable": "Eduardo García",
            "nota": "Objetivos anuales, presupuesto de marketing, expansión Lima/Arequipa y metas comerciales 2027.",
            "subitems": [
                "Presupuesto de marketing y metas comerciales 2027 Lima y Arequipa",
                "Roadmap de expansión de captaciones y portales 2027",
            ],
        },
        {
            "id": "13835785517",
            "nombre": "Estrategia de Community Management y Contenidos",
            "estado": "En curso",
            "prioridad": "Alta",
            "avance": 55,
            "fecha": "2027-01-31",
            "responsable": "Eduardo García",
            "nota": "Estrategia editorial multicanal (IG/FB/TikTok), parrillas de marca GCN y atención de comunidad GHL.",
            "subitems": [
                "Atención de leads GHL y derivación a Central de Requerimientos",
                "Parrilla editorial multicanal IG/FB/TikTok y marca GCN",
            ],
        },
        {
            "id": "13835786330",
            "nombre": "Liderazgo, Estructura y Capacidad del Equipo",
            "estado": "En curso",
            "prioridad": "Alta",
            "avance": 70,
            "fecha": "2027-01-20",
            "responsable": "Eduardo García",
            "nota": "Balanceo de capacidad semanal del equipo audiovisual, diseño y jefatura de marketing.",
            "subitems": [
                "Descongestión de cola de Diseño (Diego) y soporte operativo",
                "Balanceo semanal de carga audiovisual (Stephano, Aldo, Valeria, Manuel)",
            ],
        },
        {
            "id": "13835798964",
            "nombre": "Reporte Mensual de Optimizaciones y Rentabilidad",
            "estado": "Planificado",
            "prioridad": "Media",
            "avance": 20,
            "fecha": "2027-01-31",
            "responsable": "Eduardo García",
            "nota": "Consolidado mensual ejecutivo para Dirección con impacto de decisiones aprobadas y retorno.",
            "subitems": [
                "Plantilla ejecutiva mensual con impacto de decisiones aprobadas",
                "Cruce de inversión Meta Ads vs cierres reales en Pazos",
            ],
        },
    ]
    tech_fase = [
        {
            "id": "13835743299",
            "nombre": "Fase 1 · Diagnóstico y destrabe operativo (Mes 1)",
            "estado": "Completado",
            "prioridad": "Alta",
            "avance": 100,
            "fecha": "2026-12-18",
            "responsable": "Eduardo García & Matías Vergara",
            "nota": "+15 campañas desbloqueadas, 7 áreas mapeadas, 247 grupos WhatsApp clasificados, 547 pedidos leídos, -65% consumo IA, auditoría Meta Ads.",
            "subitems": [],
        }
    ]
    track1 = [
        ("13835748532", "MVP Grok Bot · Cerebro GCN y Arquitectura de 20 Bots por cargo", 90, "2026-12-23", "Track 1 (MVP Grok Bot): 20 bots renombrados por cargo, Cerebro GCN v3 como fuente única de verdad.", ["Fuente única de verdad Cerebro GCN y matriz de autonomía", "Estandarización de 19 bots por cargo + SofIA con avatares propios"]),
        ("13835743301", "MVP Grok Bot · Dashboard General de Gerencia + Tablero de Decisiones", 75, "2026-12-22", "Track 1 (MVP Grok Bot): Dashboard de 5 pestañas y Tablero de Decisiones con campo libre.", ["Publicación en producción + acuse diario 8:30 a. m. por WhatsApp", "Tablero de Decisiones con campo libre para Dirección", "Dashboard 5 pestañas (Gerencia, Decisiones, Pipeline, Proyectos, Equipo)"]),
        ("13835757299", "MVP Grok Bot · Automatización de Tráfico, Control de Pauta y Saldos", 85, "2026-12-26", "Track 1 (MVP Grok Bot): Control de Pauta + 5 Traffickers + Saldos y Vencimientos + herramienta Meta API local.", ["Regla del 18% en Saldos y Vencimientos + alertas de fin de pauta", "Asignación automática entre Trafficker 1–5 vía Control de Pauta"]),
        ("13835758296", "MVP Grok Bot · Portales, Facebook Marketplace y Community GHL/TikTok", 70, "2026-12-30", "Track 1 (MVP Grok Bot): Publicación/rotación en portales y FB Marketplace + atención leads GHL/TikTok.", ["Automatización de respuestas Community GHL y derivación a Pazos", "Publicación y verificación de links Urbania, Adondevivir, Properati y FBM"]),
        ("13835793346", "MVP Grok Bot · Reportes Premium al Propietario y Semanales Agentes/PS", 80, "2026-12-23", "Track 1 (MVP Grok Bot): PDF v6 unificado para Agentes/PS + Reporte Premium al Propietario con mockup celular y sección Portales.", ["Unificación de reportes semanales Agentes y PS lunes 7:00 a. m.", "PDF Premium al Propietario con mockup celular y sección Portales"]),
        ("13835758426", "MVP Grok Bot · SofIA (WhatsApp, Semáforo Verde/Rojo y Blindaje)", 85, "2026-12-24", "Track 1 (MVP Grok Bot): 43 plantillas aprobadas, Semáforo Verde/Rojo y Filtro de Blindaje Reputacional activos.", ["Semáforo Verde/Rojo y Filtro de Blindaje Reputacional activo", "43 notificaciones rediseñadas con firma SofIA · GCN"]),
    ]
    track2 = [
        ("13835744269", "Plataforma GCN · App Audiovisual con IA", "En curso", 70, "2027-01-31", "Alta", "Track 2 (Sistema Operativo GCN · Mes 1–2): App de producción audiovisual integrada con IA.", ["Gestión de agenda de grabaciones y entregas del equipo audiovisual", "Flujo de cambios puntuales con visto bueno previo de Eduardo"]),
        ("13835743300", "Plataforma GCN · App de Tráfico con IA", "En curso", 45, "2027-02-15", "Alta", "Track 2 (Sistema Operativo GCN · Mes 1–2): Plataforma propia de tráfico y campañas con IA.", ["Integración API Meta Ads y tablero de campañas en plataforma Matías", "Flujo de lanzamiento y sincronización bidireccional con Pazos"]),
        ("13835793345", "Plataforma GCN · App de Diseño Gráfico con IA", "En curso", 10, "2027-03-15", "Media", "Track 2 (Sistema Operativo GCN · Mes 2–6): Generación y gestión de piezas gráficas con IA.", []),
        ("13835802072", "Plataforma GCN · App para Agentes con IA", "En curso", 0, "2027-04-01", "Alta", "Track 2 (Sistema Operativo GCN · Mes 2–6): Portal y asistente operativo para agentes y PS.", []),
        ("13835773197", "Plataforma GCN · App de Community Management con IA", "En curso", 0, "2027-04-15", "Media", "Track 2 (Sistema Operativo GCN · Mes 2–6): Gestión de redes, grilla y respuestas con IA.", []),
        ("13835744268", "Plataforma GCN · App de Legal y ACM con IA", "En curso", 0, "2027-05-01", "Media", "Track 2 (Sistema Operativo GCN · Mes 2–6): Flujos automatizados de validación legal y ACM.", []),
        ("13835748533", "Plataforma GCN · App de Finanzas y Administración con IA", "Planificado", 0, "2027-05-15", "Media", "Track 2 (Sistema Operativo GCN · Mes 2–6): Control financiero, vouchers, facturación y presupuestos.", []),
        ("13835773198", "Plataforma GCN · App de Dirección Estratégica con IA", "En curso", 0, "2027-06-15", "Alta", "Track 2 (Sistema Operativo GCN · Mes 2–6): Tablero directivo definitivo y centro de control GCN.", []),
    ]
    return {
        "marketing": {
            "url": "https://global-ceo-net-team.monday.com/boards/18444879876",
            "proyectos": marketing,
        },
        "tecnologia": {
            "url": "https://global-ceo-net-team.monday.com/boards/18444878678",
            "fase1": tech_fase,
            "track1": [
                {
                    "id": item[0],
                    "nombre": item[1],
                    "estado": "En curso",
                    "prioridad": "Alta",
                    "avance": item[2],
                    "fecha": item[3],
                    "responsable": "Eduardo García",
                    "nota": item[4],
                    "subitems": item[5],
                }
                for item in track1
            ],
            "track2": [
                {
                    "id": item[0],
                    "nombre": item[1],
                    "estado": item[2],
                    "prioridad": item[5],
                    "avance": item[3],
                    "fecha": item[4],
                    "responsable": "Matías Vergara",
                    "nota": item[6],
                    "subitems": item[7],
                }
                for item in track2
            ],
        },
    }


def main() -> None:
    lima = company_metrics(Path("/tmp/pazos-lima"), "lima")
    aqp = company_metrics(Path("/tmp/pazos-aqp"), "arequipa")
    portals = portal_index()
    pipeline = build_pipeline(portals)
    campaigns = build_campaigns()
    spend_daily = daily_spend()

    def sum_period(period: str, key: str) -> int:
        return lima["periodos"][period][key] + aqp["periodos"][period][key]

    diario_map = {row["fecha"]: dict(row) for row in spend_daily}
    for sede in (lima, aqp):
        for row in sede["diario"]:
            slot = diario_map.setdefault(row["fecha"], {"fecha": row["fecha"], "gastoPen": 0, "gastoUsd": 0, "leadsVentas": 0, "leadsCaptacion": 0, "captaciones": 0})
            slot["leadsVentas"] = slot.get("leadsVentas", 0) + row["leadsVentas"]
            slot["leadsCaptacion"] = slot.get("leadsCaptacion", 0) + row["leadsCaptacion"]
            slot["captaciones"] = slot.get("captaciones", 0) + row["captaciones"]
    diario = []
    for day in sorted(diario_map):
        row = diario_map[day]
        diario.append(
            {
                "fecha": day,
                "leadsVentas": row.get("leadsVentas", 0),
                "leadsCaptacion": row.get("leadsCaptacion", 0),
                "captaciones": row.get("captaciones", 0),
                "gastoPen": row.get("gastoPen", 0),
                "gastoUsd": row.get("gastoUsd", 0),
            }
        )

    seed = {
        "version": "v4",
        "generado": "19-dic-2026 hora de Lima",
        "meta": {
            "corte": "19-dic-2026 hora de Lima",
            "avisoPazos": "Los datos comerciales dependen de la actualización oportuna de los agentes en Pazos.",
            "periodos": {
                "mes": "1-dic a 19-dic Lima",
                "trimestre": "1-oct a 19-dic Lima",
                "anio": "1-ene a 19-dic Lima",
                "hoy": "19-dic Lima",
            },
        },
        "kpis": {
            "todas": {period: {
                "leadsVentas": sum_period(period, "leadsVentas"),
                "leadsCaptacion": sum_period(period, "leadsCaptacion"),
                "captaciones": sum_period(period, "captaciones"),
                "calificados": sum_period(period, "calificados"),
                "propiedadesCreadas": sum_period(period, "propiedadesCreadas"),
            } for period in PERIODS},
            "lima": lima["periodos"],
            "arequipa": aqp["periodos"],
        },
        "diario": diario,
        "embudos": {
            "lima": {"captacion": lima["embudoCaptacion"], "ventas": lima["embudoVentas"]},
            "arequipa": {"captacion": aqp["embudoCaptacion"], "ventas": aqp["embudoVentas"]},
        },
        "agentes": sorted(set(lima["agentes"]) | set(aqp["agentes"]) | {row["agente"] for row in pipeline if row["agente"]}),
        "meta_ads": {
            "pen": {
                "nombre": "Global Ceo Net - Soles (PEN)",
                "mes": 6428.40,
                "ytd": 68117.65,
                "d7": 2820.75,
                "hoy": 505.27,
                "leads": 1140,
                "cpl": 5.64,
                "activas": 99,
                "pausadas": 650,
                "activasSinLeads7d": 4,
            },
            "usd": {
                "nombre": "Global Ceo Net - Dolares (USD)",
                "mes": 2597.06,
                "ytd": 51223.17,
                "d7": 1033.19,
                "hoy": 134.00,
                "leads": 1240,
                "cpl": 2.09,
                "activas": 15,
                "pausadas": 216,
                "activasSinLeads7d": 0,
            },
            "campanas": campaigns,
            "roas": {"estado": "pendiente", "nota": "Se activará automáticamente al conectar la fuente de comisiones / ROI"},
        },
        "pazos": {"lima": lima, "arequipa": aqp},
        "monday": {
            "campanasActivas": 53,
            "campanasStandby": 38,
            "grabacionesAgendadas": 7,
            "grabacionesEnCurso": 2,
            "audiovisualCola": 31,
            "audiovisualCambios": 11,
            "disenoCola": 32,
            "disenoCambios": 10,
        },
        "salud_datos_multifuente": {
            "aviso": "Las métricas de Pazos dependen de la actualización oportuna de los agentes.",
            "disponiblesSinPrecio": "927/1,108",
            "sinMovimiento30": 684,
            "descalces": 6,
            "crucesMeta": [
                {"n": 8, "texto": "Activas en Meta, no activas en Monday, con gasto 7d"},
                {"n": 4, "texto": "Activas con gasto y 0 leads en 7d"},
                {"n": 2, "texto": "Activas en Meta sin fila en Monday"},
                {"n": 1, "texto": "Activa en Meta marcada vendida en Pazos"},
                {"n": 2, "texto": "Activas en Monday pausadas en Meta"},
            ],
            "fuentes": ["Pazos", "Monday", "Meta Ads", "Portales", "TikTok"],
            "futuras": ["Portales", "TikTok"],
        },
        "proyectos_v3": projects(),
        "pipeline_propiedades": pipeline,
        "equipo_humano": [
            {"nombre": "Stephano", "rol": "Audiovisual 1", "capacidad": 80, "estado": "Cargado", "tareasSemana": 4, "aTiempo": 4, "atrasadas": 0},
            {"nombre": "Aldo", "rol": "Editor audiovisual", "capacidad": 78, "estado": "Cargado", "tareasSemana": 6, "aTiempo": 6, "atrasadas": 0},
            {"nombre": "Valeria", "rol": "Audiovisual 3", "capacidad": 58, "estado": "Óptimo", "tareasSemana": 7, "aTiempo": 7, "atrasadas": 0},
            {"nombre": "Manuel", "rol": "Audiovisual 4", "capacidad": 10, "estado": "Disponible", "tareasSemana": 0, "aTiempo": 0, "atrasadas": 0},
            {"nombre": "Diego", "rol": "Diseño", "capacidad": 92, "estado": "Saturado", "tareasSemana": 1, "aTiempo": 1, "atrasadas": 0},
            {"nombre": "Maite", "rol": "Jefa de Marketing", "capacidad": 72, "estado": "Óptimo", "tareasSemana": 50, "aTiempo": 50, "atrasadas": 0},
        ],
        "bots_activos": [
            {"nombre": "SofIA", "zona": "Dirección & Atención", "cargo": "Atención y WhatsApp", "estado": "En vivo"},
            {"nombre": "Jefe de Staff", "zona": "Dirección & Atención", "cargo": "Coordinación de Dirección", "estado": "En vivo"},
            {"nombre": "Seguimiento", "zona": "Dirección & Atención", "cargo": "Seguimiento comercial", "estado": "En vivo"},
            {"nombre": "Fichas y Precios", "zona": "Dirección & Atención", "cargo": "Fichas y precios", "estado": "En vivo"},
            {"nombre": "Producción", "zona": "Producción Creativa", "cargo": "Producción", "estado": "En vivo"},
            {"nombre": "Copy", "zona": "Producción Creativa", "cargo": "Copy", "estado": "En vivo"},
            {"nombre": "Diseño", "zona": "Producción Creativa", "cargo": "Diseño", "estado": "En vivo"},
            {"nombre": "Audiovisual", "zona": "Producción Creativa", "cargo": "Audiovisual", "estado": "En vivo"},
            {"nombre": "Saldos y Vencimientos", "zona": "Tráfico & Pauta", "cargo": "Saldos y vencimientos", "estado": "En vivo"},
            {"nombre": "Control de Pauta", "zona": "Tráfico & Pauta", "cargo": "Control de pauta", "estado": "En vivo"},
            {"nombre": "Trafficker 1", "zona": "Tráfico & Pauta", "cargo": "Trafficker", "estado": "En vivo"},
            {"nombre": "Trafficker 2", "zona": "Tráfico & Pauta", "cargo": "Trafficker", "estado": "En vivo"},
            {"nombre": "Trafficker 3", "zona": "Tráfico & Pauta", "cargo": "Trafficker", "estado": "En vivo"},
            {"nombre": "Trafficker 4", "zona": "Tráfico & Pauta", "cargo": "Trafficker", "estado": "En vivo"},
            {"nombre": "Trafficker 5", "zona": "Tráfico & Pauta", "cargo": "Trafficker", "estado": "En vivo"},
            {"nombre": "Navegador", "zona": "Portales, Community & Inteligencia", "cargo": "Navegación", "estado": "En vivo"},
            {"nombre": "Portales y Marketplace", "zona": "Portales, Community & Inteligencia", "cargo": "Portales", "estado": "En vivo"},
            {"nombre": "Community", "zona": "Portales, Community & Inteligencia", "cargo": "Community", "estado": "En vivo"},
            {"nombre": "Reportes", "zona": "Portales, Community & Inteligencia", "cargo": "Reportes", "estado": "En vivo"},
            {"nombre": "Analítica", "zona": "Portales, Community & Inteligencia", "cargo": "Analítica", "estado": "En vivo"},
        ],
        "decisiones_v3": [
            {
                "id": "opt-playuelas-1348",
                "propiedad": "Dúplex Playuelas 1348 · La Perla",
                "sede": "lima",
                "categoria": "Renovación creativa",
                "prioridad": "Alta",
                "campana": "MG_PS_Misshell_Dúplex Playuelas_La Perla_201126",
                "pazos": "1348",
                "requiereEditorHumano": True,
                "analisis": "La campaña figura con Meta 2 no cumplida. Al corte espera quitar Marketplace, Búsqueda y Notificaciones, y sumar videos tipo TikTok.",
                "metricas": ["6 anuncios activos al corte previo", "Ubicaciones sin cambio", "Meta 2 no cumplida"],
                "metodo": "Renovar el creativo con videos tipo TikTok y ajustar ubicaciones.",
                "proyeccion": "Renovar el creativo fatigado y dejar de entregar en las ubicaciones observadas.",
                "opciones": {
                    "A": "Aprobar la renovación creativa con editor audiovisual humano y quitar Marketplace, Búsqueda y Notificaciones.",
                    "B": "Ajustar solo las ubicaciones ahora y dejar la renovación de video para una segunda decisión.",
                    "C": "Mantener la campaña como está y pedir más evidencia antes de mover pauta o creativo.",
                },
            },
            {
                "id": "opt-aqp-whatsapp",
                "propiedad": "Captación Arequipa",
                "sede": "arequipa",
                "categoria": "Ajuste de atribución",
                "prioridad": "Alta",
                "campana": "Captación Arequipa",
                "pazos": None,
                "requiereEditorHumano": False,
                "analisis": "Los leads de WhatsApp de Captación Arequipa no tienen atribución en Pazos. Hay 6 leads actuales sin origen de campaña.",
                "metricas": ["163 leads de Captación en Arequipa del 1 al 18 de diciembre", "7 figuran como WhatsApp Orgánico", "6 leads sin origen de campaña"],
                "metodo": "Mantener WhatsApp y corregir la carga en Pazos con origen de campaña.",
                "proyeccion": "Los leads de esta captación dejan de quedar sin origen.",
                "opciones": {
                    "A": "Mantener WhatsApp y exigir la carga en Pazos con origen de campaña, empezando por los 6 leads actuales.",
                    "B": "Primero identificar quién atiende y quién carga Pazos.",
                    "C": "Mantener la campaña en pausa hasta corregir la atribución.",
                },
            },
            {
                "id": "dec-aviacion-360",
                "propiedad": "Aviación 360",
                "sede": "lima",
                "categoria": "Cambio de creativo",
                "prioridad": "Alta",
                "campana": "Aviación 360",
                "pazos": "3163",
                "requiereEditorHumano": False,
                "analisis": "El estático 4 concentra el gasto con tasa de clics baja. El cambio quedó en espera por orden de Eduardo.",
                "metricas": ["Cambio en espera", "Sin movimiento en Meta hasta liberación"],
                "metodo": "Pausar estáticos y dejar el gasto en video y carrusel cuando Dirección lo libere.",
                "proyeccion": "Mover el gasto hacia piezas con mejor respuesta.",
                "opciones": {
                    "A": "Liberar el cambio: pausar estáticos y dejar video y carrusel.",
                    "B": "Mantener en espera y pedir una nueva lectura de clics.",
                    "C": "Cerrar el caso sin mover la pauta.",
                },
            },
        ],
        "assets": {},
    }
    OUT.write_text(json.dumps(seed, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")
    print("kpis mes", seed["kpis"]["todas"]["mes"])
    print("pipeline", len(pipeline), "campaigns", len(campaigns), "diario", len(diario))
    print("captado sample lima", lima["periodos"]["mes"])


if __name__ == "__main__":
    main()
