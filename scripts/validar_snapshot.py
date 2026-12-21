#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Validación estructural del snapshot v7. Acepta cualquier corte hasta la fecha de Lima."""
import json, sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

base = Path(__file__).resolve().parents[1] / "src" / "data" / "v7"
snap_path = Path(sys.argv[1]) if len(sys.argv) > 1 else base / "snapshot.json"
snap = json.load(open(snap_path, encoding="utf-8"))

errors = []

def fail(message):
    errors.append(message)

if snap.get("version") != "v7":
    fail("La versión del snapshot debe ser v7.")
for key in ("meta_ads", "pazos", "monday", "metricas_financieras"):
    if not isinstance(snap.get(key), dict):
        fail(f"Falta el bloque {key}.")

pipeline = snap.get("pipeline_propiedades")
if not isinstance(pipeline, list) or not pipeline:
    fail("pipeline_propiedades debe ser una lista con al menos una propiedad.")
elif any(not isinstance(row, dict) or any(k not in row for k in ("total_leads", "visitas", "reservado", "cerrado")) for row in pipeline):
    fail("Cada propiedad del pipeline necesita total_leads, visitas, reservado y cerrado.")

serie = ((snap.get("meta_ads") or {}).get("serie_diaria_completa")) or []
today = datetime.now(ZoneInfo("America/Lima")).date().isoformat()
if not isinstance(serie, list) or len(serie) < 1:
    fail("La serie diaria de Meta Ads debe tener al menos un día.")
else:
    previous = ""
    for row in serie:
        fecha = row.get("fecha") if isinstance(row, dict) else None
        if not isinstance(fecha, str) or len(fecha) != 10:
            fail("Cada día de la serie de Meta Ads necesita una fecha YYYY-MM-DD.")
            break
        if fecha > today:
            fail("La serie diaria de Meta Ads no puede pasar de la fecha actual en Lima.")
        if previous and fecha <= previous:
            fail("La serie diaria de Meta Ads debe estar ordenada y sin fechas repetidas.")
        previous = fecha
        for moneda in ("PEN", "USD"):
            gasto = ((row.get(moneda) or {}).get("gasto"))
            if not isinstance(gasto, (int, float)):
                fail(f"Cada día de la serie necesita el gasto {moneda}.")
                break

if errors:
    print("=== VALIDATION FAILED ===")
    for item in errors:
        print(item)
    sys.exit(1)
print(f"=== STRUCTURAL CHECKS PASSED · serie {len(serie)} días · corte {serie[-1]['fecha']} ===")
