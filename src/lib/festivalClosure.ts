import type { Festival } from '../types/festival';

/** A missing/null closed_at (including old cached catalogs) means open. */
export function isClosed(f: Pick<Festival, 'closed_at'>): boolean {
  return f.closed_at != null;
}

export function openFestivals(catalog: Festival[]): Festival[] {
  return catalog.filter((f) => !isClosed(f));
}

export function closedFestivals(catalog: Festival[]): Festival[] {
  return catalog.filter(isClosed);
}
