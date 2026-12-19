alter table decisiones add column if not exists custom_decision text;
alter table decisiones add column if not exists status text;

create table if not exists login_attempts (
  id bigserial primary key,
  gate_id text not null,
  attempted_at timestamptz not null default now()
);

create index if not exists login_attempts_gate_idx on login_attempts (gate_id, attempted_at desc);
