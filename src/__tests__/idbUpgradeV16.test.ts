import { beforeEach, describe, expect, it } from 'vitest';
import { deleteViralatasDatabase, installFakeIndexedDB } from './helpers/fakeIdb';

installFakeIndexedDB();

import { openDB } from 'idb';
import { resetDbConnectionForTests } from '../lib/db';
import { DB_NAME, getDB } from '../lib/db/connection';

describe('IndexedDB v15 -> v16 upgrade', () => {
  beforeEach(async () => {
    await resetDbConnectionForTests();
    await deleteViralatasDatabase();
  });

  it('rebuilds user_badge_history with the festival_slug key and keeps other stores', async () => {
    const old = await openDB(DB_NAME, 15, {
      upgrade(db) {
        db.createObjectStore('session');
        db.createObjectStore('bands', { keyPath: 'id' });
        const history = db.createObjectStore('user_badge_history', {
          keyPath: ['user_id', 'festival_year', 'slug'],
        });
        history.createIndex('by_user', 'user_id');
      },
    });
    await old.put('bands', { id: 'band-1', name: 'Kept' });
    await old.put('session', { token: 'kept' }, 'current');
    await old.put('user_badge_history', {
      user_id: 'u1',
      festival_year: 2026,
      slug: 'puppy',
    });
    old.close();

    const db = await getDB();
    expect(db.version).toBe(16);
    const tx = db.transaction('user_badge_history', 'readonly');
    const store = tx.objectStore('user_badge_history');
    expect(store.keyPath).toEqual(['user_id', 'festival_slug', 'slug']);
    expect(Array.from(store.indexNames)).toContain('by_user');
    expect(await store.count()).toBe(0);
    await tx.done;
    expect(await db.get('bands', 'band-1')).toEqual({ id: 'band-1', name: 'Kept' });
    expect(await db.get('session', 'current')).toEqual({ token: 'kept' });
  });

  it('creates the new-key store on a fresh install', async () => {
    const db = await getDB();
    const tx = db.transaction('user_badge_history', 'readonly');
    const store = tx.objectStore('user_badge_history');
    expect(store.keyPath).toEqual(['user_id', 'festival_slug', 'slug']);
    expect(Array.from(store.indexNames)).toContain('by_user');
    await tx.done;
  });
});
