-- Da eseguire una volta nel SQL editor di Supabase. Una sola tabella per tutti i tuoi siti: li distingue la colonna "site".
create table if not exists cms_docs (
  site text not null,
  kind text not null check (kind in ('draft', 'published')),
  rev integer not null,
  doc jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (site, kind)
);
create table if not exists cms_versions (
  id bigint generated always as identity primary key,
  site text not null,
  rev integer not null,
  doc jsonb not null,
  at timestamptz not null default now()
);
create index if not exists cms_versions_site on cms_versions (site, at desc);

create table if not exists cms_users (
  site text not null, id text not null, email text not null, data jsonb not null,
  primary key (site, id), unique (site, email)
);
create table if not exists cms_links (site text not null, id text not null, data jsonb not null, primary key (site, id));
create table if not exists cms_plans (site text not null, id text not null, data jsonb not null, doc jsonb not null, primary key (site, id));
create table if not exists cms_presence (site text not null, id text not null, at bigint not null, data jsonb not null, primary key (site, id));
create table if not exists cms_log (
  id bigint generated always as identity primary key,
  site text not null, at timestamptz not null default now(), who text not null, what text not null
);
create index if not exists cms_log_site on cms_log (site, at desc);
create table if not exists cms_attempts (site text not null, key text not null, at timestamptz not null default now());
create index if not exists cms_attempts_key on cms_attempts (site, key, at);

-- Statistiche. Contatori per giorno, senza nulla che riconosca una persona; le visite di chi ha dato il consenso stanno a parte e scadono.
create table if not exists cms_stats (site text not null, day date not null, p text not null, k text not null, e text not null, d text not null, n bigint not null, s bigint not null, primary key (site, day, p, k, e, d));
create table if not exists cms_visits (id bigint generated always as identity primary key, site text not null, at bigint not null, visitor text not null, data jsonb not null);
create index if not exists cms_visits_at on cms_visits (site, at);
create index if not exists cms_visits_who on cms_visits (site, visitor);
-- più visite insieme non si sovrascrivono: ognuna somma la sua parte
create or replace function cms_stats_add(p_site text, p_day date, p_rows jsonb) returns void language sql security invoker set search_path = '' as $$
  insert into public.cms_stats (site, day, p, k, e, d, n, s)
  select p_site, p_day, r.p, r.k, r.e, r.d, r.n, r.s from jsonb_to_recordset(p_rows) as r(p text, k text, e text, d text, n bigint, s bigint) order by r.p, r.k, r.e, r.d
  on conflict (site, day, p, k, e, d) do update set n = public.cms_stats.n + excluded.n, s = public.cms_stats.s + excluded.s
$$;
create or replace function cms_stats_read(p_site text, p_from date, p_to date) returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(x) from (select p, k, e, d, sum(n)::bigint as n, sum(s)::bigint as s from public.cms_stats where site = p_site and day between p_from and p_to group by p, k, e, d order by 5 desc limit 20000) x), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(y) from (select day, k, d, sum(n)::bigint as n, sum(s)::bigint as s from public.cms_stats where site = p_site and day between p_from and p_to and k in ('view', 'arr', 'fo') group by day, k, d) y), '[]'::jsonb))
$$;
revoke all on function cms_stats_add(text, date, jsonb), cms_stats_read(text, date, date) from public, anon, authenticated;
grant execute on function cms_stats_add(text, date, jsonb), cms_stats_read(text, date, date) to service_role;

-- Nessuna policy: dal browser non si legge e non si scrive nulla. Passa tutto dal server, con la chiave segreta.
alter table cms_docs enable row level security;
alter table cms_versions enable row level security;
alter table cms_users enable row level security;
alter table cms_links enable row level security;
alter table cms_plans enable row level security;
alter table cms_presence enable row level security;
alter table cms_log enable row level security;
alter table cms_attempts enable row level security;
alter table cms_stats enable row level security;
alter table cms_visits enable row level security;
-- seconda barriera: i ruoli del browser non hanno nemmeno il permesso di provarci
revoke all on cms_docs, cms_versions, cms_users, cms_links, cms_plans, cms_presence, cms_log, cms_attempts, cms_stats, cms_visits from anon, authenticated;
grant select, insert, update, delete on cms_docs, cms_versions, cms_users, cms_links, cms_plans, cms_presence, cms_log, cms_attempts, cms_stats, cms_visits to service_role;

-- Il bucket è pubblico in lettura, ma accetta solo questi formati e fino a 100 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('cms', 'cms', true, 104857600,
  array['image/webp','image/jpeg','image/png','image/avif','image/gif','image/svg+xml','video/webm','video/mp4','font/woff2','font/woff','font/ttf','font/otf','application/pdf','application/json','application/zip'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
