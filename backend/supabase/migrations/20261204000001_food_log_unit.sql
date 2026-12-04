-- Unidad de la cantidad registrada: g para sólidos, ml para líquidos (productos escaneados).
-- Los registros anteriores quedan en g.
alter table public.food_logs add column unit text not null default 'g' check (unit in ('g', 'ml'));
