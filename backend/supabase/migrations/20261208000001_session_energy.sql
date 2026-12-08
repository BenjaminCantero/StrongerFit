-- Snapshot inmutable de gasto: la aplicación aporta MET y tiempo estimado del catálogo
-- versionado; PostgreSQL fija el peso histórico vigente y calcula la distribución.
alter table public.workout_sessions
  add column energy_kcal integer not null default 0 check (energy_kcal >= 0),
  add column energy_weight_kg numeric(5,2),
  add column energy_rule_version text;

create table public.session_exercise_energy (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null,
  exercise_id text not null check (length(exercise_id) between 1 and 120),
  met numeric(4,2) not null check (met > 1 and met <= 25),
  estimated_seconds integer not null check (estimated_seconds >= 0),
  kcal integer not null check (kcal >= 0),
  weight_kg numeric(5,2),
  rule_version text not null check (length(rule_version) between 1 and 64),
  created_at timestamptz not null default now(),
  unique (session_id, exercise_id),
  foreign key (session_id, user_id) references public.workout_sessions (id, user_id) on delete cascade
);
create index session_exercise_energy_session_idx on public.session_exercise_energy (session_id);
grant select on public.session_exercise_energy to authenticated;
alter table public.session_exercise_energy enable row level security;
create policy "session_exercise_energy: leer propios" on public.session_exercise_energy for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.submit_session(payload jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  _session_id uuid;
  weight numeric(5,2);
  total_factor numeric;
  duration_seconds numeric;
  total_kcal integer := 0;
  energy jsonb;
begin
  insert into public.workout_sessions (client_id, plan_id, day_id, title, started_at, finished_at)
  values ((payload ->> 'client_id')::uuid, (payload ->> 'plan_id')::uuid, (payload ->> 'day_id')::uuid,
    payload ->> 'title', (payload ->> 'started_at')::timestamptz, (payload ->> 'finished_at')::timestamptz)
  on conflict (user_id, client_id) do nothing returning id into _session_id;
  if _session_id is null then
    select s.id into _session_id from public.workout_sessions s
      where s.user_id = (select auth.uid()) and s.client_id = (payload ->> 'client_id')::uuid;
    return _session_id;
  end if;
  insert into public.performed_sets (id, session_id, exercise_id, exercise_position, set_number, weight_kg, reps, duration_seconds, completed, kind, reserve, estimated)
  select coalesce(s.id, gen_random_uuid()), _session_id, s.exercise_id, s.exercise_position, s.set_number, s.weight_kg, s.reps,
    s.duration_seconds, coalesce(s.completed, true), coalesce(s.kind, 'work'), s.reserve, coalesce(s.estimated, false)
  from jsonb_to_recordset(coalesce(payload -> 'sets', '[]')) as s (id uuid, exercise_id text, exercise_position smallint, set_number smallint, weight_kg numeric, reps smallint, duration_seconds integer, completed boolean, kind text, reserve smallint, estimated boolean);

  select weight_kg into weight from public.body_measurements
    where user_id = (select auth.uid()) and measured_on <= coalesce((payload ->> 'finished_on')::date, ((payload ->> 'finished_at')::timestamptz at time zone 'UTC')::date) and weight_kg is not null
    order by measured_on desc, created_at desc limit 1;
  energy := coalesce(payload -> 'energy', '[]'::jsonb);
  duration_seconds := extract(epoch from ((payload ->> 'finished_at')::timestamptz - (payload ->> 'started_at')::timestamptz));
  select sum(e.estimated_seconds * (e.met - 1)) into total_factor from (
    select e.exercise_id, max(e.met) as met, sum(e.estimated_seconds) as estimated_seconds
    from jsonb_to_recordset(energy) as e(exercise_id text, met numeric, estimated_seconds integer)
    group by e.exercise_id
  ) e;
  if weight is not null and coalesce(total_factor, 0) > 0 and duration_seconds > 0 then
    insert into public.session_exercise_energy (session_id, exercise_id, met, estimated_seconds, kcal, weight_kg, rule_version)
    select _session_id, e.exercise_id, e.met, e.estimated_seconds,
      round(((e.met - 1) * 3.5 * weight / 200 * (duration_seconds / 60) * (e.estimated_seconds * (e.met - 1)) / total_factor) / 5) * 5,
      weight, coalesce(payload ->> 'energy_rule_version', 'energy-met-v1')
    from (
      select e.exercise_id, max(e.met) as met, sum(e.estimated_seconds) as estimated_seconds
      from jsonb_to_recordset(energy) as e(exercise_id text, met numeric, estimated_seconds integer)
      group by e.exercise_id
    ) e;
    select coalesce(sum(see.kcal), 0) into total_kcal from public.session_exercise_energy see where see.session_id = _session_id;
  end if;
  update public.workout_sessions set energy_kcal = total_kcal, energy_weight_kg = weight,
    energy_rule_version = case when weight is null then null else coalesce(payload ->> 'energy_rule_version', 'energy-met-v1') end
    where id = _session_id;
  return _session_id;
end $$;
