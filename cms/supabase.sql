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

-- Nessuna policy: dal browser non si legge e non si scrive nulla. Passa tutto dal server, con la chiave segreta.
alter table cms_docs enable row level security;
alter table cms_versions enable row level security;
alter table cms_users enable row level security;
alter table cms_links enable row level security;
alter table cms_plans enable row level security;
alter table cms_presence enable row level security;
alter table cms_log enable row level security;
alter table cms_attempts enable row level security;
-- seconda barriera: i ruoli del browser non hanno nemmeno il permesso di provarci
revoke all on cms_docs, cms_versions, cms_users, cms_links, cms_plans, cms_presence, cms_log, cms_attempts from anon, authenticated;
grant select, insert, update, delete on cms_docs, cms_versions, cms_users, cms_links, cms_plans, cms_presence, cms_log, cms_attempts to service_role;

-- Il bucket è pubblico in lettura, ma accetta solo questi formati e fino a 100 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('cms', 'cms', true, 104857600,
  array['image/webp','image/jpeg','image/png','image/avif','image/gif','image/svg+xml','video/webm','video/mp4','font/woff2','font/woff','font/ttf','font/otf','application/pdf','application/json','application/zip'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
