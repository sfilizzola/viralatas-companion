-- Badge history is keyed by Festival, not year: add festival_slug + festival_name.
-- Additive in spirit: two new columns plus a backfill UPDATE; the only thing
-- dropped is the superseded unique constraint (user_id, festival_year, slug).
-- Existing rows are all Wacken, so they are backfilled as 'wacken-<year>'.
-- Must be applied by the user (never by an agent).

alter table public.user_badge_history add column if not exists festival_slug text;
alter table public.user_badge_history add column if not exists festival_name text;

update public.user_badge_history
   set festival_slug = 'wacken-' || festival_year,
       festival_name = 'Wacken ' || festival_year
 where festival_slug is null or festival_name is null;

alter table public.user_badge_history alter column festival_slug set not null;
alter table public.user_badge_history alter column festival_name set not null;

alter table public.user_badge_history drop constraint if exists user_badge_history_unique;
alter table public.user_badge_history
  add constraint user_badge_history_unique_festival unique (user_id, festival_slug, slug);

-- ---------------------------------------------------------------------------
-- close_festival: same as 20261214000000, but the consolidation guard now
-- matches history rows by the Festival's own slug instead of the year.
-- ---------------------------------------------------------------------------
create or replace function public.close_festival(p_festival_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  f public.festivals%rowtype;
  v_year int;
begin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'godlike') then
    raise exception 'not_godlike' using errcode = '42501';
  end if;

  select * into f from public.festivals where id = p_festival_id;
  if not found then
    raise exception 'festival_not_found' using errcode = 'P0002';
  end if;

  if not (f.ends_at < now()) then
    raise exception 'festival_not_ended' using errcode = 'P0001';
  end if;

  -- TEMPORARY until Phase 52: only Wacken is restricted-in; history is slug-keyed.
  v_year := extract(year from f.ends_at at time zone f.timezone)::int;
  if f.slug <> 'wacken-' || v_year
     or not exists (select 1 from public.user_badge_history h where h.festival_slug = f.slug) then
    raise exception 'badges_not_consolidated' using errcode = 'P0001';
  end if;

  update public.festivals
     set closed_at = coalesce(closed_at, now())
   where id = p_festival_id;
end;
$$;

revoke all on function public.close_festival(uuid) from public;
grant execute on function public.close_festival(uuid) to authenticated;
