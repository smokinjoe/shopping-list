// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { HttpItemRepository } from '../src/data/HttpItemRepository'
import { itemRepositoryContract } from '../src/data/itemRepositoryContract'
import { createApp } from './app'
import { openDb } from './db'

const newApp = () => createApp(openDb(':memory:'))

describe('openDb migration', () => {
  it('adds a position column to an old-schema database, preserving insertion order', () => {
    const dir = mkdtempSync(join(tmpdir(), 'shopping-list-'))
    const path = join(dir, 'old.db')
    try {
      const old = new Database(path)
      old.exec(`CREATE TABLE items (
        id TEXT PRIMARY KEY, name TEXT NOT NULL,
        checked INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`)
      const insert = old.prepare('INSERT INTO items (id, name, created_at) VALUES (?, ?, ?)')
      insert.run('b', 'milk', '2026-01-01')
      insert.run('a', 'eggs', '2026-01-02')
      old.close()

      const db = openDb(path)
      const cols = (db.prepare('PRAGMA table_info(items)').all() as { name: string }[]).map((c) => c.name)
      expect(cols).toContain('position')
      const rows = db.prepare('SELECT name FROM items ORDER BY position').all() as { name: string }[]
      expect(rows.map((r) => r.name)).toEqual(['milk', 'eggs'])
      db.close()

      // Idempotent: reopening doesn't fail or reset positions.
      openDb(path).close()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

// Real Hono app + in-memory SQLite, no network.
itemRepositoryContract('HttpItemRepository (Hono + SQLite)', () => {
  const app = newApp()
  return new HttpItemRepository('', (url, init) => Promise.resolve(app.request(url, init)))
})

const json = (body: unknown) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

describe('API validation', () => {
  it('rejects blank, missing and oversized names', async () => {
    const app = newApp()
    for (const body of [{ name: '   ' }, {}, { name: 5 }, { name: 'x'.repeat(201) }]) {
      expect((await app.request('/api/items', json(body))).status).toBe(400)
    }
    const bad = await app.request('/api/items', { method: 'POST', body: 'not json' })
    expect(bad.status).toBe(400)
  })

  it('returns 404 patching an unknown id and 400 for a bad checked value', async () => {
    const app = newApp()
    const patch = (id: string, body: unknown) =>
      app.request(`/api/items/${id}`, { ...json(body), method: 'PATCH' })
    expect((await patch('nope', { checked: true })).status).toBe(404)
    const item = (await (await app.request('/api/items', json({ name: 'milk' }))).json()) as { id: string }
    expect((await patch(item.id, { checked: 'yes' })).status).toBe(400)
  })

  it('rejects malformed reorder bodies with 400', async () => {
    const app = newApp()
    const a = (await (await app.request('/api/items', json({ name: 'milk' }))).json()) as { id: string }
    const put = (body: string) =>
      app.request('/api/items/order', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body,
      })
    for (const body of [{}, { ids: 'x' }, { ids: [1, 2] }, { ids: [a.id, a.id] }]) {
      expect((await put(JSON.stringify(body))).status).toBe(400)
    }
    expect((await put('not json')).status).toBe(400)
  })

  it('refuses unscoped bulk delete', async () => {
    const app = newApp()
    expect((await app.request('/api/items', { method: 'DELETE' })).status).toBe(400)
  })
})
