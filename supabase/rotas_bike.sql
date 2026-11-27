-- BikeTrack Urbano: execute uma vez no SQL Editor do Supabase
create table if not exists public.rotas_bike (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 nome_trajeto text not null,
 lat_inicio double precision not null,
 lng_inicio double precision not null,
 lat_fim double precision not null,
 lng_fim double precision not null,
 created_at timestamptz not null default now()
);
alter table public.rotas_bike enable row level security;
revoke all on table public.rotas_bike from anon, authenticated;
grant select, insert, update, delete on table public.rotas_bike to authenticated;
drop policy if exists "routes_select_own" on public.rotas_bike;
create policy "routes_select_own" on public.rotas_bike for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "routes_insert_own" on public.rotas_bike;
create policy "routes_insert_own" on public.rotas_bike for insert to authenticated with check ((select auth.uid())=user_id);
drop policy if exists "routes_update_own" on public.rotas_bike;
create policy "routes_update_own" on public.rotas_bike for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
drop policy if exists "routes_delete_own" on public.rotas_bike;
create policy "routes_delete_own" on public.rotas_bike for delete to authenticated using ((select auth.uid())=user_id);
