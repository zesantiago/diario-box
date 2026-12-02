-- Diário do Box: rode este script uma vez no SQL Editor do Supabase.
-- Cria uma tabela onde cada pessoa só enxerga e altera os próprios registros.

create table if not exists public.entries (
  id          text primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('session', 'goal')),
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);

create index if not exists entries_user_idx on public.entries (user_id);

alter table public.entries enable row level security;

drop policy if exists "ler os meus"      on public.entries;
drop policy if exists "criar os meus"    on public.entries;
drop policy if exists "editar os meus"   on public.entries;
drop policy if exists "apagar os meus"   on public.entries;

create policy "ler os meus"    on public.entries for select using (auth.uid() = user_id);
create policy "criar os meus"  on public.entries for insert with check (auth.uid() = user_id);
create policy "editar os meus" on public.entries for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "apagar os meus" on public.entries for delete using (auth.uid() = user_id);
