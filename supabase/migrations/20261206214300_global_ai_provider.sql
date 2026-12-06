create table public.site_ai_settings (
  id smallint primary key check (id = 1),
  primary_provider text not null check (primary_provider in ('gemini', 'openai')),
  updated_at timestamptz not null default now()
);

insert into public.site_ai_settings (id, primary_provider)
values (1, 'gemini');

alter table public.site_ai_settings enable row level security;

revoke all on public.site_ai_settings from public, anon, authenticated;
grant select, update on public.site_ai_settings to service_role;
