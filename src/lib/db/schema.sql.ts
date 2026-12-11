// Esquema do banco (Postgres / Supabase). Aplicado pelo botão "Preparar banco" no /admin
// ou por `npm run db:migrate` em desenvolvimento. Idempotente: pode rodar mais de uma vez.
export const SCHEMA_VERSION = 3; // v3: proposta de prompt menu_extraction v2

export const SCHEMA_SQL = /* sql */ `

create table if not exists restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_token_hash text not null,
  name text not null,
  slug text unique not null,
  kind text not null,
  neighborhood text not null,
  city text not null default 'Campinas',
  seats int not null check (seats between 4 and 500),
  avg_ticket_cents int not null check (avg_ticket_cents > 0),
  cmv_pct numeric(4,3) not null default 0.330 check (cmv_pct between 0.05 and 0.90),
  idle_slots jsonb not null default '[]',
  tone text not null default 'acolhedor',
  is_demo boolean not null default false,
  is_seed boolean not null default false,
  onboarding_started_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null,
  description text,
  category text not null,
  price_cents int check (price_cents >= 0),
  confidence text not null default 'alta',
  edited_by_owner boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists menu_items_restaurant on menu_items(restaurant_id);

create table if not exists offers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  kind text not null,
  title text not null,
  conditions text not null,
  category text,
  discount_pct int,
  discount_cents int,
  min_ticket_cents int,
  days int[] not null,
  start_hour int not null,
  end_hour int not null,
  margin_pct numeric(5,3) not null,
  est_weekly_revenue_cents int not null,
  ai_rationale text,
  owner_tip text,
  status text not null default 'sugerida',
  created_at timestamptz not null default now()
);
create index if not exists offers_restaurant on offers(restaurant_id);
create unique index if not exists offers_one_active on offers(restaurant_id) where status = 'ativa';

create table if not exists kits (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  offer_id uuid not null references offers(id) on delete cascade,
  copy jsonb not null,
  prompt_version_id uuid,
  used_fallback boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists kits_restaurant on kits(restaurant_id, created_at desc);

create table if not exists staff (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null
);

create table if not exists kit_pieces (
  id uuid primary key default gen_random_uuid(),
  kit_id uuid not null references kits(id) on delete cascade,
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  kind text not null,
  code text unique not null,
  staff_id uuid references staff(id),
  created_at timestamptz not null default now()
);
create index if not exists kit_pieces_restaurant on kit_pieces(restaurant_id);

create table if not exists consumers (
  id uuid primary key default gen_random_uuid(),
  display_name text,
  is_seed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists scans (
  id bigint generated always as identity primary key,
  piece_id uuid not null references kit_pieces(id) on delete cascade,
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  visitor_hash text,
  created_at timestamptz not null default now()
);
create index if not exists scans_restaurant_time on scans(restaurant_id, created_at desc);

create table if not exists activations (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references kit_pieces(id) on delete cascade,
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  offer_id uuid not null references offers(id) on delete cascade,
  consumer_id uuid not null references consumers(id) on delete cascade,
  is_new_to_comer_fora boolean not null,
  redeem_code text not null,
  first_name text,
  consent_contact boolean not null default false,
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  bill_cents int,
  created_at timestamptz not null default now()
);
create index if not exists activations_restaurant_time on activations(restaurant_id, created_at desc);
create index if not exists activations_consumer on activations(consumer_id);
create unique index if not exists activations_active_code on activations(restaurant_id, redeem_code) where redeemed_at is null;

create table if not exists prompt_versions (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  version int not null,
  model text not null,
  temperature numeric(3,2) not null default 0.3,
  system_prompt text not null,
  user_template text not null,
  notes text,
  is_active boolean not null default false,
  last_test_ok_at timestamptz,
  created_at timestamptz not null default now(),
  unique(key, version)
);
create unique index if not exists one_active_prompt on prompt_versions(key) where is_active;

create table if not exists ai_runs (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  prompt_version_id uuid references prompt_versions(id) on delete set null,
  restaurant_id uuid references restaurants(id) on delete set null,
  model text not null,
  input_tokens int,
  output_tokens int,
  latency_ms int,
  cost_usd numeric(10,6),
  schema_valid boolean not null,
  retried boolean not null default false,
  used_fallback boolean not null default false,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists ai_runs_time on ai_runs(created_at desc);

create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists rate_events (
  id bigint generated always as identity primary key,
  bucket text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_events_bucket_time on rate_events(bucket, created_at desc);

create table if not exists insights (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  week_start date not null,
  metrics jsonb not null,
  content jsonb not null,
  used_fallback boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists eval_runs (
  id uuid primary key default gen_random_uuid(),
  prompt_version_id uuid references prompt_versions(id) on delete set null,
  version int,
  model text,
  summary jsonb not null,
  results jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists schema_meta (
  id int primary key default 1,
  version int not null,
  applied_at timestamptz not null default now()
);

-- Segurança: RLS ligado e nenhuma política para anon/authenticated.
-- Só o servidor (conexão direta / service role) lê e escreve.
do $$
declare t text;
begin
  foreach t in array array['restaurants','menu_items','offers','kits','staff','kit_pieces','consumers',
    'scans','activations','prompt_versions','ai_runs','settings','rate_events','insights','schema_meta','eval_runs']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
`;
