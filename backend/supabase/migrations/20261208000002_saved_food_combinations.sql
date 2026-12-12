-- Expand-only: old diary clients continue to read and write food_logs unchanged.
alter table public.food_logs add column entry_name text check (entry_name is null or length(entry_name) between 1 and 120);

create function public.valid_saved_food_items(items jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(items) <> 'array' then false else
    jsonb_array_length(items) between 1 and 50 and not exists (
      select 1 from jsonb_array_elements(items) as item
      where jsonb_typeof(item) <> 'object' or jsonb_typeof(item->'food_id') is distinct from 'string'
        or length(item->>'food_id') not between 1 and 120
        or jsonb_typeof(item->'grams') is distinct from 'number'
        or (item->>'grams')::numeric not between 1 and 2000
    ) end;
$$;

revoke all on function public.valid_saved_food_items(jsonb) from public, anon;
grant execute on function public.valid_saved_food_items(jsonb) to authenticated;

create table public.saved_food_combinations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  items jsonb not null check (public.valid_saved_food_items(items)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index saved_food_combinations_user_idx on public.saved_food_combinations (user_id, created_at);
grant select, insert, update, delete on public.saved_food_combinations to authenticated;
alter table public.saved_food_combinations enable row level security;
create policy "saved_food_combinations: leer propios" on public.saved_food_combinations for select to authenticated using ((select auth.uid()) = user_id);
create policy "saved_food_combinations: crear propios" on public.saved_food_combinations for insert to authenticated with check ((select auth.uid()) = user_id and (select public.has_health_consent()));
create policy "saved_food_combinations: editar propios" on public.saved_food_combinations for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and (select public.has_health_consent()));
create policy "saved_food_combinations: borrar propios" on public.saved_food_combinations for delete to authenticated using ((select auth.uid()) = user_id);
create trigger saved_food_combinations_updated_at before update on public.saved_food_combinations for each row execute function public.set_updated_at();
