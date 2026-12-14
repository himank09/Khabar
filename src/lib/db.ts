import postgres from "postgres";

declare global {
  var __khabarSql: ReturnType<typeof postgres> | undefined;
  var __khabarSchemaReady: Promise<void> | undefined;
}

function makeClient() {
  const url = process.env.KHABAR_DATABASE_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const isLocal = /localhost|127\.0\.0\.1/.test(url) || /sslmode=disable/.test(url);
  return postgres(url, {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 15,
    prepare: false, // works with Neon/Supabase poolers
    ssl: isLocal ? false : "require",
    onnotice: () => {},
  });
}

export const sql = globalThis.__khabarSql ?? (globalThis.__khabarSql = makeClient());

const SCHEMA = `
create table if not exists items (
  id bigserial primary key,
  url text not null unique,
  title text not null,
  snippet text not null default '',
  source_name text not null,
  source_domain text not null default '',
  source_kind text not null,
  author text,
  image text,
  published_at timestamptz not null,
  fetched_at timestamptz not null default now(),
  engagement integer not null default 0,
  title_key text not null default '',
  embedding real[],
  cluster_id bigint
);
create index if not exists items_cluster_idx on items(cluster_id);
create index if not exists items_published_idx on items(published_at desc);
create index if not exists items_title_key_idx on items(title_key);

create table if not exists clusters (
  id bigserial primary key,
  headline text not null,
  original_headline text not null default '',
  summary jsonb,
  category text not null default 'General',
  importance real not null default 4,
  location text,
  tags text[] not null default '{}',
  first_seen timestamptz not null default now(),
  last_updated timestamptz not null default now(),
  item_count integer not null default 0,
  source_count integer not null default 0,
  x_count integer not null default 0,
  social_count integer not null default 0,
  credibility real not null default 0,
  image text,
  centroid real[],
  token_sig text not null default '',
  summarized_count integer not null default 0,
  summarized_at timestamptz,
  summary_model text
);
create index if not exists clusters_last_updated_idx on clusters(last_updated desc);
alter table clusters add column if not exists punchy_headline text;
alter table clusters add column if not exists emphasis text;
alter table clusters add column if not exists trust jsonb;
alter table clusters add column if not exists trust_llm jsonb;
alter table clusters add column if not exists factcheck jsonb;
alter table clusters add column if not exists factcheck_at timestamptz;

create table if not exists ingest_runs (
  id bigserial primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  trigger text not null default 'cron',
  ok boolean,
  stats jsonb not null default '{}'::jsonb,
  errors jsonb not null default '[]'::jsonb
);

create table if not exists events (
  id bigserial primary key,
  ts timestamptz not null default now(),
  visitor_id text not null,
  session_id text not null,
  type text not null,
  path text,
  cluster_id bigint,
  target text,
  value real,
  meta jsonb,
  country text,
  city text,
  device text,
  referrer text
);
create index if not exists events_ts_idx on events(ts desc);
create index if not exists events_type_ts_idx on events(type, ts desc);

create table if not exists translations (
  cluster_id bigint not null,
  lang text not null,
  summarized_count integer not null default 0,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (cluster_id, lang)
);

create table if not exists kv_cache (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
`;

export function ensureSchema() {
  if (!globalThis.__khabarSchemaReady) {
    globalThis.__khabarSchemaReady = sql.unsafe(SCHEMA).then(() => undefined).catch((e) => {
      globalThis.__khabarSchemaReady = undefined;
      throw e;
    });
  }
  return globalThis.__khabarSchemaReady;
}
