create table if not exists snapshots (
  id bigserial primary key,
  recibido_en timestamptz not null default now(),
  origen text not null,
  payload jsonb not null
);

create table if not exists trabas (
  id text primary key,
  payload jsonb not null,
  resuelta boolean not null default false,
  resuelta_por text,
  resuelta_comentario text,
  resuelta_en timestamptz
);

create table if not exists optimizaciones (
  id text primary key,
  payload jsonb not null,
  creada_en timestamptz not null default now(),
  estado text not null default 'abierta'
);

create table if not exists decisiones (
  id bigserial primary key,
  optimizacion_id text not null references optimizaciones(id),
  director text not null,
  accion text not null,
  opcion text,
  comentario text,
  creado_en timestamptz not null default now()
);

create index if not exists decisiones_optimizacion_idx on decisiones (optimizacion_id, creado_en desc);
