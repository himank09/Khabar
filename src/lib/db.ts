import postgres from "postgres";

declare global {
  var __khabarSql: ReturnType<typeof postgres> | undefined;
  var __khabarSchemaReady: Promise<void> | undefined;
}

let warnedInsecureAiven = false;

function resolveConnection(rawUrl: string) {
  const isLocal = /localhost|127\.0\.0\.1/.test(rawUrl) || /sslmode=disable/i.test(rawUrl);
  const isAiven = /aivencloud\.com/i.test(rawUrl);
  const isVercel = Boolean(process.env.VERCEL);

  let url = rawUrl;
  let ssl: false | "require" | { rejectUnauthorized: boolean; ca?: string } | undefined = isLocal ? false : undefined;

  if (!isLocal) {
    const caRaw = process.env.DATABASE_CA_CERT?.trim();
    const noVerify = process.env.DATABASE_SSL_NO_VERIFY === "true";
    const explicitVerify = /sslmode=(verify-full|verify-ca)\b/i.test(rawUrl);

    if (caRaw) {
      ssl = { rejectUnauthorized: true, ca: caRaw.replace(/\\n/g, "\n") };
    } else if (explicitVerify) {
      // Honor explicit verify-full/verify-ca from DATABASE_URL instead of silently downgrading.
      ssl = undefined;
    } else if (noVerify || isAiven) {
      if (isAiven && !warnedInsecureAiven) {
        warnedInsecureAiven = true;
        console.warn("[khabar] DATABASE_CA_CERT is not set for Aiven; TLS is encrypted without CA pinning. Set DATABASE_CA_CERT from the Aiven console for strict verification.");
      }
      ssl = { rejectUnauthorized: false };
    } else {
      ssl = "require";
    }

    // Strip sslmode from the URI only when passing an explicit TLS object so driver URL parsing never overrides it.
    if (typeof ssl === "object") {
      try {
        const parsed = new URL(rawUrl);
        parsed.searchParams.delete("sslmode");
        url = parsed.toString();
      } catch {
        // Keep rawUrl if URL parsing fails
      }
    }
  }

  // Aiven Free caps total connections at 20 (~17 usable) with no pooler, and frozen Vercel Lambdas hold open sockets.
  // Default to 1 socket per serverless/Aiven instance (postgres.js pipelines queries over a single connection).
  const envMax = Math.floor(Number(process.env.DATABASE_POOL_MAX));
  const max = Number.isFinite(envMax) && envMax > 0 ? Math.min(envMax, 20) : isAiven || isVercel ? 1 : 5;
  return { url, ssl, max };
}

function makeClient() {
  const rawUrl = process.env.KHABAR_DATABASE_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!rawUrl) throw new Error("DATABASE_URL is not set");
  const { url, ssl, max } = resolveConnection(rawUrl);
  return postgres(url, {
    max,
    idle_timeout: 10,
    max_lifetime: 300,
    connect_timeout: 15,
    prepare: false, // works with Neon/Supabase poolers and Aiven direct Postgres
    ...(ssl !== undefined ? { ssl } : {}),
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
    globalThis.__khabarSchemaReady = (async () => {
      // Fast read-only probe so cold serverless instances do not execute ALTER TABLE (ACCESS EXCLUSIVE lock)
      // when the schema is already initialized.
      const [probe] = await sql<{ n: number }[]>`
        select count(*)::int as n from information_schema.columns
        where table_schema = current_schema()
          and (
            (table_name = 'clusters' and column_name = 'factcheck_at')
            or (table_name = 'kv_cache' and column_name = 'key')
            or (table_name = 'translations' and column_name = 'cluster_id')
            or (table_name = 'events' and column_name = 'visitor_id')
          )`;
      if (probe?.n === 4) return;
      await sql.unsafe(SCHEMA);
    })().catch((e) => {
      globalThis.__khabarSchemaReady = undefined;
      throw e;
    });
  }
  return globalThis.__khabarSchemaReady;
}
