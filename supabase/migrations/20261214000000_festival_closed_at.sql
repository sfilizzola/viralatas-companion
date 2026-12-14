-- Close a past festival: festivals.closed_at + godlike-only close/reopen RPCs.
-- Clients cannot write closed_at directly (column grant unchanged: features, cache_version only).

alter table public.festivals add column if not exists closed_at timestamptz;

-- ---------------------------------------------------------------------------
-- close_festival: godlike only, festival must have ended, badges consolidated.
-- Idempotent: closing an already-closed festival keeps the original closed_at.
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

  -- TEMPORARY until Phase 52: badge consolidation (user_badge_history) is only
  -- defined for Wacken, keyed by festival_year. Generalise when Phase 52 lands.
  v_year := extract(year from f.ends_at at time zone f.timezone)::int;
  if f.slug <> 'wacken-' || v_year
     or not exists (select 1 from public.user_badge_history h where h.festival_year = v_year) then
    raise exception 'badges_not_consolidated' using errcode = 'P0001';
  end if;

  update public.festivals
     set closed_at = coalesce(closed_at, now())
   where id = p_festival_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- reopen_festival: godlike only.
-- ---------------------------------------------------------------------------
create or replace function public.reopen_festival(p_festival_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'godlike') then
    raise exception 'not_godlike' using errcode = '42501';
  end if;

  update public.festivals
     set closed_at = null
   where id = p_festival_id;
end;
$$;

revoke all on function public.close_festival(uuid) from public;
grant execute on function public.close_festival(uuid) to authenticated;
revoke all on function public.reopen_festival(uuid) from public;
grant execute on function public.reopen_festival(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Join guard: nobody can join a closed festival.
-- ---------------------------------------------------------------------------
drop policy if exists festival_memberships_insert_own on public.festival_memberships;
create policy festival_memberships_insert_own
  on public.festival_memberships for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.festivals f
      where f.id = festival_id and f.closed_at is null
    )
  );
