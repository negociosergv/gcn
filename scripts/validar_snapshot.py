#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Candados automáticos de validación para snapshot-v7-20261219.json y data_compact_v7.json."""
import json, re, sys
from pathlib import Path

base = str(Path(__file__).resolve().parents[1] / 'src' / 'data' / 'v7')
snap = json.load(open(f'{base}/snapshot.json', encoding='utf-8'))
dc   = json.load(open(f'{base}/data.json', encoding='utf-8'))

errors = []
checks = []

def ok(name, cond, detail=''):
    if cond:
        checks.append(f"PASS: {name} ({detail})")
    else:
        errors.append(f"FAIL: {name} — {detail}")

for label, rows, s_idx in [('leads', dc['leads'], 1), ('caps', dc['caps'], 1), ('events', dc['events'], 1)]:
    lima = sum(1 for r in rows if r[s_idx] == 0)
    aqp  = sum(1 for r in rows if r[s_idx] == 1)
    ok(f"Suma sedes {label}", lima + aqp == len(rows), f"Lima={lima} + AQP={aqp} == {len(rows)}")

fin_dec = snap['metricas_financieras']['periodos']['mes']
fin_nov = snap['metricas_financieras']['periodos']['nov']
ok("Separación Ventas vs Alquileres Dic", fin_dec['ventas_count'] == 0 and fin_dec['alquileres_count'] == 1,
   f"Dic ventas={fin_dec['ventas_count']}, alq={fin_dec['alquileres_count']}")
ok("Separación Ventas vs Alquileres Nov", fin_nov['ventas_count'] == 32 and fin_nov['alquileres_count'] == 6,
   f"Nov ventas={fin_nov['ventas_count']}, alq={fin_nov['alquileres_count']}")

ok("Visitas realizadas Dic separadas de solicitudes",
   50 <= fin_dec['visitas_realizadas'] <= 150 and fin_dec['visitas_solicitadas'] > 100,
   f"realizadas={fin_dec['visitas_realizadas']}, solicitudes={fin_dec['visitas_solicitadas']}")

md = snap['meta_ads']['serie_diaria_completa']
ok("Meta serie diaria 49 días (01-nov a 19-dic)",
   len(md) == 49 and md[0]['fecha'] == '2026-11-01' and md[-1]['fecha'] == '2026-12-19',
   f"len={len(md)}, {md[0]['fecha']}..{md[-1]['fecha']}")
for cur in ('PEN', 'USD'):
    nov_sum = round(sum(r[cur]['gasto'] for r in md if r['fecha'].startswith('2026-11')), 2)
    dec_sum = round(sum(r[cur]['gasto'] for r in md if r['fecha'].startswith('2026-12')), 2)
    acc = next(a for a in snap['meta_ads']['cuentas'] if a['moneda'] == cur)
    ok(f"Meta {cur} suma diaria == periodo Nov", abs(nov_sum - acc['periodos']['nov']['inversion']) < 0.02, f"{nov_sum} == {acc['periodos']['nov']['inversion']}")
    ok(f"Meta {cur} suma diaria == periodo Dic", abs(dec_sum - acc['periodos']['mes']['inversion']) < 0.02, f"{dec_sum} == {acc['periodos']['mes']['inversion']}")

bad_v = [p['id_pazos'] for p in snap['pipeline_propiedades']
         if p['etapas']['voucher']['estado'] == 'ok' and ('sin voucher' in p['etapas']['voucher']['detalle'].lower() or 'pendiente' in p['etapas']['voucher']['detalle'].lower())]
ok("Checks honestos de Voucher en Pipeline", len(bad_v) == 0, f"falsos_ok={len(bad_v)}")

bad_port = [p['id_pazos'] for p in snap['pipeline_propiedades'] if any(k in (p['etapas'].get('portales') or {}) for k in ('A', 'M', 'adondevivir', 'marketplace'))]
ok("Portales solo U y P en Pipeline", len(bad_port) == 0, f"con_A_o_M={len(bad_port)}")
ok("Columnas comerciales en Pipeline (108 props)",
   all(all(k in p for k in ('total_leads', 'visitas', 'reservado', 'cerrado')) for p in snap['pipeline_propiedades']),
   f"props={len(snap['pipeline_propiedades'])}")

edu = next((e for e in snap['equipo_humano'] if e['id'] == 'eduardo'), None)
ok("Eduardo García en Equipo con tareas reales", edu is not None and len(edu.get('tareas', [])) >= 20,
   f"tareas_eduardo={len(edu['tareas']) if edu else 0}")

raw_txt = json.dumps(snap, ensure_ascii=False)
for pat, name in [(r'\bkelly\b', 'Kelly'), (r'\brichi\b', 'Richi'), (r'\bpato\b', 'Pato'), (r'\bpatricia\b', 'Patricia'),
                  (r'\brafael\b', 'Rafael'), (r'mayra holgu', 'Mayra Holguín'), (r'\bgloria\b', 'Gloria'), (r'\bslack\b', 'Slack'),
                  (r'aldo se va|salida de aldo|reemplaza a aldo', 'Confidencialidad Aldo')]:
    m = re.findall(pat, raw_txt, re.I)
    ok(f"Sin menciones a {name}", len(m) == 0, f"matches={len(m)}")

for c in checks: print(c)
if errors:
    print("\n=== VALIDATION FAILED ===")
    for e in errors: print(e)
    sys.exit(1)
print(f"\n=== ALL {len(checks)} CHECKS PASSED (100% PASS) ===")
