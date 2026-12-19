#!/usr/bin/env python3
"""Build the dashboard seed from the audited Pazos + Monday export. No invented figures."""

import json
from collections import defaultdict
from pathlib import Path

SRC = Path("/home/ubuntu/.cursor/projects/agent/uploads/auditoria-datos-20261218_24d5.json")
OUT = Path("/agent/src/data/seed.json")

PERIODS = ("mes", "ult7", "hoy")
FUNNELS = ("SALE", "ACQUISITION")


def money_from_details(details):
    montos = defaultdict(lambda: {"n": 0, "suma": 0.0})
    sin_precio = 0
    for lead in details or []:
        props = lead.get("propiedades") or []
        if not props:
            sin_precio += 1
            continue
        priced = False
        for prop in props:
            precio = prop.get("precio_lista")
            moneda = prop.get("moneda")
            if precio is None or not moneda:
                continue
            key = f"{prop.get('operacion') or 'SIN_OPERACION'}|{moneda}"
            montos[key]["n"] += 1
            montos[key]["suma"] += float(precio)
            priced = True
        if not priced:
            sin_precio += 1
    return {
        "montos": {k: {"n": v["n"], "suma": v["suma"]} for k, v in montos.items()},
        "sinPrecio": sin_precio,
    }


def clean_property(item):
    out = {
        "propiedad": item.get("propiedad"),
        "direccion": (item.get("direccion") or "").strip() or None,
    }
    for key in ("operacion", "precio_lista", "moneda", "precio_cierre", "moneda_cierre", "estado_propiedad"):
        if key in item and item.get(key) is not None:
            out[key] = item.get(key)
    return out


def company_seed(raw):
    cap = raw["captaciones"]
    captaciones = {
        "propiedadTotal": cap["propiedades_total"],
        "porEstado": cap["propiedades_por_estado_actual"],
        "encargosActivos": cap["encargos_activos_por_operacion"],
        "periodos": {},
    }
    for period in PERIODS:
        block = cap[period]
        captaciones["periodos"][period] = {
            "primeraEntradaCaptado": block["leads_captacion_primera_entrada_Captado"],
            "primeraEntradaEtapaGanada": block["leads_captacion_primera_entrada_etapa_ganada"],
            "propiedadesCreadas": block["propiedades_creadas"],
            "propiedadesCreadasPorEstado": block["propiedades_creadas_por_estado_actual"],
        }

    leads = {}
    for funnel in FUNNELS:
        leads[funnel] = {}
        for period in PERIODS:
            block = raw["leads"][funnel][period]
            leads[funnel][period] = {
                "total": block["total"],
                "porFuente": block["por_fuente"],
                "sinAgente": block.get("sin_agente_asignado", 0),
            }

    calificados = {}
    for period in PERIODS:
        block = raw["calificados"][period]
        calificados[period] = {
            "captacionCreados": block["captacion_leads_creados"],
            "captacionLlegaronCalificado": block["de_ellos_llegaron_a_Calificado"],
            "captacionTasa": block["tasa_%"],
            "captacionEntradasCalificado": block["entradas_a_Calificado_en_periodo_(cualquier_fecha_creacion)"],
            "captacionEtapaActual": block["captacion_etapa_actual_de_creados"],
            "ventasCreados": block["ventas_leads_creados"],
            "ventasContestaron": block["ventas_creados_que_contestaron"],
            "ventasVisitaOSolicitud": block["ventas_creados_que_llegaron_a_visita_o_solicitud"],
            "ventasNoCalificaOFalso": block["ventas_creados_en_No_califica_o_Lead_Falso"],
            "ventasEtapaActual": block["ventas_etapa_actual_de_creados"],
        }

    rv = raw["reservas_y_ventas"]
    activas = {}
    for estado, block in rv["activas_hoy_por_estado_propiedad"].items():
        activas[estado] = {
            "propiedades": block["propiedades"],
            "sinPrecio": block["sin_precio_en_encargo"],
            "montos": block["monto_precio_lista"],
            "detalle": [clean_property(item) for item in block.get("detalle") or []],
        }

    etapas_lead = {}
    for etapa, block in rv["leads_de_ventas_por_etapa"].items():
        etapas_lead[etapa] = {"actualmente": block["leads_actualmente_en_etapa"], "periodos": {}}
        for period in PERIODS:
            periodo = block[period]
            money = money_from_details(periodo.get("detalle") or [])
            etapas_lead[etapa]["periodos"][period] = {
                "primeraEntrada": periodo["leads_primera_entrada"],
                "montosPrecioLista": money["montos"],
                "sinPrecioOSinPropiedad": money["sinPrecio"],
            }

    ventas = rv["ventas"]
    calidad = raw["calidad"]
    return {
        "captaciones": captaciones,
        "leads": leads,
        "calificados": calificados,
        "cierre": {
            "definicion": rv["definicion"],
            "activas": activas,
            "movimientosDiciembre": [
                {
                    "fecha": m["fecha"],
                    "propiedad": m["propiedad"],
                    "direccion": (m.get("direccion") or "").strip(),
                    "de": m["de"],
                    "a": m["a"],
                    "estadoActual": m.get("estado_actual"),
                    "operacion": m.get("operacion"),
                    "precioLista": m.get("precio_lista"),
                    "moneda": m.get("moneda"),
                    "precioCierre": m.get("precio_cierre"),
                    "monedaCierre": m.get("moneda_cierre"),
                }
                for m in rv["movimientos_de_estado_propiedad_en_diciembre"]
            ],
            "leadsPorEtapa": etapas_lead,
            "ventas": {
                "registradasDiciembre": ventas["ventas_registradas_diciembre"],
                "historico": ventas["ventas_registradas_total_historico"],
                "ultima": ventas["ultima_venta_registrada"],
                "montosDiciembre": ventas.get("monto_ventas_diciembre") or {},
                "propiedadesEscrituraHoy": ventas["propiedades_en_Escritura_Vendido_hoy"],
                "nota": ventas["nota"],
            },
        },
        "calidad": {
            "leadsMes": calidad["leads_mes"],
            "leadsMesSinFuente": calidad["leads_mes_sin_fuente"],
            "contactoRepetido": calidad[
                "leads_mes_contacto_repetido_mismo_embudo (personId repetido; puede ser mismo cliente por varias propiedades)"
            ],
            "disponible": calidad["propiedades_Disponible"],
            "disponibleSinAgente": calidad["Disponible_sin_agente_asignado"],
            "disponibleCuentaNoAgente": calidad["Disponible_asignadas_a_cuenta_no_agente"],
            "disponibleSinEncargo": calidad["Disponible_sin_encargo_activo (sin precio en listings)"],
            "disponibleSinCambio30": calidad["Disponible_sin_actualizacion_hace_mas_de_30_dias"],
            "vendidasSinCierre": calidad["propiedades_vendidas_sin_cierre_en_encargo"],
            "leadPrecioFinal": calidad["lead_finalPrice_lleno"],
            "ultimoFormularioWeb": calidad["ultimo_lead_Formulario_Web"],
        },
    }


def main():
    data = json.loads(SRC.read_text())
    monday = data["monday"]
    seed = {
        "meta": {
            "generado": data["generado"],
            "fuentePazos": data["fuente_pazos"],
            "mondayLeido": monday["leido"],
            "corte": "18-dic-2026 23:36 hora de Lima",
            "periodos": data["periodos"],
            "avisoPazos": "Los datos comerciales dependen de la actualización oportuna de los agentes en Pazos.",
        },
        "pazos": {
            "lima": company_seed(data["pazos"]["gcn"]),
            "arequipa": company_seed(data["pazos"]["aqp"]),
        },
        "monday": {
            "workspace": "Marketing 3.0",
            "notaSede": "El corte de Marketing 3.0 no desglosa las cifras de producción por sede. Se muestran los totales auditados del espacio de trabajo.",
            "pipeline": {
                "items": monday["propiedades_pipeline"]["items"],
                "etapas": monday["propiedades_pipeline"]["etapa"],
                "grabaciones": {
                    "agendadas": monday["propiedades_pipeline"]["grabaciones"]["Grabación agendada"],
                    "enGrabacion": monday["propiedades_pipeline"]["grabaciones"]["En grabación"],
                    "esperaAgendamiento": monday["propiedades_pipeline"]["grabaciones"]["En espera de agendamiento"],
                    "consultaDiego": monday["propiedades_pipeline"]["grabaciones"]["Consulta Diego Arévalo"],
                    "captada": monday["propiedades_pipeline"]["grabaciones"]["Captada"],
                    "detalle": monday["propiedades_pipeline"]["grabaciones"]["detalle_agendadas_o_en_grabacion"],
                },
            },
            "videos": {
                "items": monday["audiovisual_videos"]["items"],
                "estados": monday["audiovisual_videos"]["estado"],
                "grupos": monday["audiovisual_videos"]["grupos"],
            },
            "diseno": {
                "items": monday["diseno_piezas"]["items"],
                "estados": monday["diseno_piezas"]["estado"],
                "grupos": monday["diseno_piezas"]["grupos"],
            },
            "campanas": {
                "items": monday["campanas_estado"]["items"],
                "estados": monday["campanas_estado"]["estado_campana"],
                "grupos": monday["campanas_estado"]["grupos"],
                "nota": monday["campanas_estado"]["nota"],
            },
            "cruce": {
                "filasConIdPazos": monday["cruce_monday_vs_pazos"]["pipeline_filas_con_id_pazos"],
                "estadoDistinto": monday["cruce_monday_vs_pazos"]["estado_distinto"],
                "nota": monday["cruce_monday_vs_pazos"]["nota"],
            },
        },
        "trabas": [
            {
                "id": "aviacion-360",
                "titulo": "Aviación 360 · cambio de creativo en espera",
                "sede": "lima",
                "responsable": "Eduardo García",
                "estado": "Esperando decisión",
                "pazos": "3163",
                "detalle": "El estático 4 concentra el gasto con tasa de clics baja. El cambio quedó en espera por orden de Eduardo, tras la respuesta de Diego Arévalo. No se tocó nada en Meta. Cuando Eduardo libere, el movimiento previsto es pausar los estáticos y dejar el gasto en video y carrusel.",
                "decision": "Liberar o mantener en espera el cambio de creativo.",
            },
            {
                "id": "jr-union-1087",
                "titulo": "Jr. de la Unión 1087 dpto 901 · lanzamiento trabado",
                "sede": "lima",
                "responsable": "Eduardo García",
                "estado": "Escalado",
                "pazos": "3053",
                "detalle": "El 14-dic a las 19:25 hora de Lima se cerró la sesión de Meta en el navegador compartido y Ads Manager pide iniciar sesión. Faltan el formulario y los anuncios A y B. La campaña y el conjunto siguen en pausa. El caso está escalado a Eduardo.",
                "decision": "Reingresar a Meta en el navegador compartido para destrancar el lanzamiento.",
            },
            {
                "id": "aqp-whatsapp-atribucion",
                "titulo": "Captación Arequipa · leads de WhatsApp sin atribución",
                "sede": "arequipa",
                "responsable": "Eduardo García",
                "estado": "Esperando a alguien",
                "pazos": None,
                "detalle": "Por decisión de Eduardo, la captación sigue por WhatsApp y sus leads se registran en Pazos. Falta definir a dónde llegan las conversaciones, quién las atiende y quién carga cada lead con su origen de campaña, incluidas las 6 actuales. Nadie cambia el destino.",
                "decision": "Cerrar el mapa de atención y carga en Pazos, sin cambiar el destino de WhatsApp.",
            },
        ],
        "optimizaciones": [
            {
                "id": "opt-playuelas-1348",
                "propiedad": "Dúplex Playuelas 1348 · La Perla",
                "sede": "lima",
                "tipo": "Renovación creativa",
                "prioridad": "Alta",
                "campana": "MG_PS_Misshell_Dúplex Playuelas_La Perla_201126",
                "pazos": "1348",
                "requiereEditorHumano": True,
                "analisis": "La campaña figura con Meta 2 no cumplida. Al corte del 18-dic espera a Control de Pauta para quitar Marketplace, Búsqueda y Notificaciones, y a Producción para más videos tipo TikTok. La API del 18-dic registró ubicaciones sin cambio y 6 anuncios activos.",
                "metricas": [
                    "6 anuncios activos al 18-dic",
                    "Ubicaciones sin cambio al corte",
                    "Meta 2 no cumplida",
                    "El corte no incluye gasto, tasa de clics ni costo por lead de esta campaña",
                ],
                "metodo": "Renovar el creativo con videos tipo TikTok y ajustar ubicaciones, retirando Marketplace, Búsqueda y Notificaciones. Si se aprueba un video nuevo, la pieza la produce un editor audiovisual humano.",
                "proyeccion": "El corte no trae una base numérica para proyectar leads o costo. El efecto esperado es renovar el creativo fatigado y dejar de entregar en las ubicaciones que la revisión pidió quitar.",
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
                "tipo": "Ajuste de atribución",
                "prioridad": "Alta",
                "campana": "Captación Arequipa",
                "pazos": None,
                "requiereEditorHumano": False,
                "analisis": "Los leads de WhatsApp de Captación Arequipa no tienen atribución en Pazos. Eduardo decidió que el canal sigue por WhatsApp y que cada lead se registra en Pazos. Hay 6 leads actuales sin origen de campaña cargado. Nadie cambia el destino. En paralelo, la campaña figura en pausa desde el 18-dic a las 14:15 y no tiene fila en Campañas · Estado.",
                "metricas": [
                    "163 leads de Captación en Arequipa del 1 al 18 de diciembre",
                    "7 de esos leads figuran como WhatsApp Orgánico",
                    "6 leads actuales citados sin origen de campaña en Pazos",
                    "Campaña en pausa desde el 18-dic 14:15",
                ],
                "metodo": "Mantener WhatsApp como destino y corregir la carga en Pazos: cada conversación queda con origen de campaña, empezando por los 6 leads actuales. Identificar quién atiende y quién registra.",
                "proyeccion": "El corte no permite proyectar un volumen nuevo. El efecto esperado es que los leads de esta captación dejen de quedar sin origen y puedan leerse por campaña en Pazos.",
                "opciones": {
                    "A": "Mantener WhatsApp y exigir la carga en Pazos con origen de campaña, empezando por los 6 leads actuales.",
                    "B": "Primero identificar quién atiende las conversaciones y quién carga Pazos; no reactivar la campaña hasta cerrar ese mapa.",
                    "C": "Mantener la campaña en pausa hasta que la atribución de los leads actuales quede corregida.",
                },
            },
        ],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(seed, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
