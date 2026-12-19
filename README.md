# Tablero General de Gerencia · GCN

Tablero ejecutivo para Gerencia de Marketing de Global CEO Net. Muestra el corte auditado de Pazos (Lima y Arequipa) y de Monday Marketing 3.0, con decisiones persistentes del Tablero de Optimizaciones.

## Uso local

```bash
npm install
npm run dev
```

La base local usa PGlite en `.pglite/`. En publicación se usa Postgres.

## Sincronización

Los bots usan el token `GCN_SYNC_TOKEN`:

- `POST /api/sync/snapshot`
- `POST /api/optimizations`
- `GET /api/optimizations/decisions`
