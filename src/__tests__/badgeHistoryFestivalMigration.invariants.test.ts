import sql from '../../supabase/migrations/20261214000100_badge_history_festival.sql?raw';
import { describe, it, expect } from 'vitest';

// Strip line comments so assertions match executable SQL only.
const code = sql
  .split('\n')
  .map((l: string) => l.replace(/--.*$/, ''))
  .join('\n');

function fnBody(name: string): string {
  const start = code.indexOf(`function public.${name}(`);
  expect(start, `${name} defined`).toBeGreaterThan(-1);
  const end = code.indexOf('$$;', code.indexOf('$$', start) + 2);
  return code.slice(start, end);
}

describe('badge history festival migration', () => {
  it('adds nullable festival_slug and festival_name columns', () => {
    expect(code).toMatch(/add column if not exists festival_slug text\s*[,;]/);
    expect(code).toMatch(/add column if not exists festival_name text\s*[,;]/);
  });

  it('backfills from festival_year, then sets not null afterwards', () => {
    const upd = code.search(/update public\.user_badge_history/);
    expect(upd).toBeGreaterThan(-1);
    expect(code).toContain("festival_slug = 'wacken-' || festival_year");
    expect(code).toContain("festival_name = 'Wacken ' || festival_year");
    const nnSlug = code.search(/alter column festival_slug set not null/);
    const nnName = code.search(/alter column festival_name set not null/);
    expect(nnSlug).toBeGreaterThan(upd);
    expect(nnName).toBeGreaterThan(upd);
  });

  it('drops the old unique (exact name) and adds the new one', () => {
    expect(code).toMatch(/drop constraint (if exists )?user_badge_history_unique(?![A-Za-z0-9_])/);
    expect(code).toMatch(
      /add constraint user_badge_history_unique_festival\s+unique\s*\(user_id, festival_slug, slug\)/,
    );
    const drop = code.search(/drop constraint (if exists )?user_badge_history_unique(?![A-Za-z0-9_])/);
    const add = code.search(/add constraint user_badge_history_unique_festival/);
    expect(add).toBeGreaterThan(drop);
  });

  it('is non-destructive', () => {
    expect(code).not.toMatch(/drop table/i);
    expect(code).not.toMatch(/truncate/i);
    expect(code).not.toMatch(/delete from/i);
  });

  it('close_festival is replaced with a slug-aware guard', () => {
    expect(code).toContain('create or replace function public.close_festival(p_festival_id uuid)');
    const body = fnBody('close_festival');
    expect(body).toMatch(/security definer/);
    expect(body).toMatch(/set search_path/);
    for (const e of ['not_godlike', 'festival_not_found', 'festival_not_ended', 'badges_not_consolidated']) {
      expect(body).toContain(e);
    }
    expect(body).toContain('h.festival_slug = f.slug');
    expect(body).not.toContain('h.festival_year');
  });

  it('re-states close_festival grants', () => {
    expect(code).toMatch(/revoke all on function public\.close_festival\(uuid\) from public/);
    expect(code).toMatch(/grant execute on function public\.close_festival\(uuid\) to authenticated/);
  });
});
