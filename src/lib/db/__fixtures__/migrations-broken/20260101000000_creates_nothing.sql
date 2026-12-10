-- A chain that calls helpers it never creates.
create table if not exists public.widgets (
  id uuid primary key default gen_random_uuid()
);

alter table public.widgets enable row level security;

create policy "widgets_read" on public.widgets for select
  to authenticated using (public.missing_helper());

alter function public.never_created() set search_path = public, pg_temp;
