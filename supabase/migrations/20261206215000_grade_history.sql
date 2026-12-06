create table public.grade_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  calculator_type text not null check (calculator_type in ('quarterly', 'college')),
  subject text not null check (char_length(btrim(subject)) between 1 and 120),
  marks jsonb not null check (jsonb_typeof(marks) in ('array', 'object')),
  result jsonb not null check (jsonb_typeof(result) = 'object'),
  created_at timestamptz not null default now()
);

create index grade_history_user_created_idx
  on public.grade_history (user_id, created_at desc);

alter table public.grade_history enable row level security;

grant select, insert on public.grade_history to authenticated;

create policy "Users can view their own grade history"
  on public.grade_history for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own grade history"
  on public.grade_history for insert to authenticated
  with check ((select auth.uid()) = user_id);
