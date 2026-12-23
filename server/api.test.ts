// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { HttpItemRepository } from '../src/data/HttpItemRepository'
import { itemRepositoryContract } from '../src/data/itemRepositoryContract'
import { createApp } from './app'
import { openDb } from './db'

const newApp = () => createApp(openDb(':memory:'))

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

  it('refuses unscoped bulk delete', async () => {
    const app = newApp()
    expect((await app.request('/api/items', { method: 'DELETE' })).status).toBe(400)
  })
})
