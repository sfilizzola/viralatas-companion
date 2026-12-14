import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

const sql = readFileSync(
  resolve(__dirname, '../../supabase/migrations/20261214000000_festival_closed_at.sql'),
  'utf8',
);
// Strip line comments so assertions match executable SQL only.
const code = sql
  .split('\n')
  .map((l) => l.replace(/--.*$/, ''))
  .join('\n');

function fnBody(name: string): string {
  const start = code.indexOf(`function public.${name}(`);
  expect(start, `${name} defined`).toBeGreaterThan(-1);
  const end = code.indexOf('$$;', code.indexOf('$$', start) + 2);
  return code.slice(start, end);
}

describe('festival closed_at migration', () => {
  it('adds nullable closed_at column', () => {
    expect(code).toMatch(/add column if not exists closed_at timestamptz\s*;/);
  });

  it.each(['close_festival', 'reopen_festival'])('%s is godlike-only security definer', (name) => {
    expect(code).toContain(`function public.${name}(p_festival_id uuid)`);
    const body = fnBody(name);
    expect(body).toMatch(/security definer/);
    expect(body).toMatch(/set search_path/);
    expect(body).toContain("role = 'godlike'");
    expect(body).toContain('not_godlike');
  });

  it.each(['close_festival', 'reopen_festival'])('%s execute granted only to authenticated', (name) => {
    expect(code).toMatch(new RegExp(`revoke all on function public\\.${name}\\(uuid\\) from public`));
    expect(code).toMatch(new RegExp(`grant execute on function public\\.${name}\\(uuid\\) to authenticated`));
  });

  it('close_festival requires ended + consolidated badges, then sets closed_at', () => {
    const body = fnBody('close_festival');
    expect(body).toContain('ends_at');
    expect(body).toContain('festival_not_ended');
    expect(body).toContain("'wacken-'");
    expect(body).toContain('user_badge_history');
    expect(body).toContain('badges_not_consolidated');
    expect(body).toMatch(/set closed_at = coalesce\(closed_at, now\(\)\)/);
    expect(body).not.toContain('active_festival_id');
  });

  it('reopen_festival clears closed_at', () => {
    expect(fnBody('reopen_festival')).toMatch(/set closed_at = null/);
  });

  it('membership insert policy blocks closed festivals', () => {
    expect(code).toMatch(/drop policy if exists festival_memberships_insert_own/);
    const m = code.match(/create policy festival_memberships_insert_own[\s\S]*?;\s*$/m);
    expect(m).not.toBeNull();
    expect(m![0]).toContain('user_id = auth.uid()');
    expect(m![0]).toContain('closed_at is null');
  });

  it('does not let clients write closed_at directly', () => {
    expect(code).not.toMatch(/grant\s+update\s*\([^)]*closed_at[^)]*\)\s*on\s+public\.festivals\s+to\s+authenticated/i);
  });
});
