-- Public product data only. Clients access the authenticated backend, never these tables.
create table public.barcode_cache (
  code text primary key check (code ~ '^([0-9]{8}|[0-9]{12,14})$'),
  payload jsonb not null check (payload ->> 'status' in ('found', 'not-found', 'incomplete')),
  fetched_at timestamptz not null,
  expires_at timestamptz not null check (expires_at > fetched_at)
);
alter table public.barcode_cache enable row level security;
revoke all on public.barcode_cache from anon, authenticated;
grant select, insert, update, delete on public.barcode_cache to service_role;

-- One atomic budget for every backend replica using this database, including retries.
-- Five seconds between reservations: <=13 requests in any rolling minute, below 15/IP.
create table public.barcode_request_budget (
  id boolean primary key default true check (id),
  next_request_at timestamptz not null default '-infinity'
);
insert into public.barcode_request_budget (id) values (true);
alter table public.barcode_request_budget enable row level security;
revoke all on public.barcode_request_budget from anon, authenticated;
grant select, update on public.barcode_request_budget to service_role;

create function public.reserve_barcode_request() returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  update public.barcode_request_budget
    set next_request_at = clock_timestamp() + interval '5 seconds'
    where id and next_request_at <= clock_timestamp();
  return found;
end $$;
revoke all on function public.reserve_barcode_request() from public, anon, authenticated;
grant execute on function public.reserve_barcode_request() to service_role;
