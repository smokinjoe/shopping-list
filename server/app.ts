import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { applyOrder, validateIds } from '../src/data/applyOrder'
import type { Item } from '../src/types'
import type { Db } from './db'

interface Row {
  id: string
  name: string
  checked: number
  created_at: string
}

const toItem = (r: Row): Item => ({
  id: r.id,
  name: r.name,
  checked: r.checked === 1,
  createdAt: r.created_at,
})

const MAX_NAME = 200

function parseName(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const name = v.trim()
  return name && name.length <= MAX_NAME ? name : null
}

export function createApp(db: Db) {
  const app = new Hono()
  const byId = db.prepare('SELECT * FROM items WHERE id = ?')
  const allRows = db.prepare('SELECT * FROM items ORDER BY position, rowid')
  const setPosition = db.prepare('UPDATE items SET position = ? WHERE id = ?')
  const listItems = () => (allRows.all() as Row[]).map(toItem)

  app.get('/api/items', (c) => c.json(listItems()))

  app.put('/api/items/order', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { ids?: unknown } | null
    const error = validateIds(body?.ids)
    if (error) return c.json({ error }, 400)
    const ids = body!.ids as string[]
    const reordered = db.transaction(() => {
      const items = applyOrder(listItems(), ids)
      items.forEach((item, i) => setPosition.run(i, item.id))
      return items
    })
    return c.json(reordered())
  })

  app.post('/api/items', async (c) => {
    const body = (await c.req.json().catch(() => null)) as { name?: unknown } | null
    const name = parseName(body?.name)
    if (!name) return c.json({ error: 'name must be a non-empty string (max 200 chars)' }, 400)
    const item: Item = {
      id: randomUUID(),
      name,
      checked: false,
      createdAt: new Date().toISOString(),
    }
    db.prepare(
      `INSERT INTO items (id, name, checked, created_at, position)
       VALUES (?, ?, 0, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM items))`,
    ).run(
      item.id,
      item.name,
      item.createdAt,
    )
    return c.json(item, 201)
  })

  app.patch('/api/items/:id', async (c) => {
    const id = c.req.param('id')
    const existing = byId.get(id) as Row | undefined
    if (!existing) return c.json({ error: 'not found' }, 404)

    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null
    if (!body || typeof body !== 'object') return c.json({ error: 'invalid JSON body' }, 400)
    let name = existing.name
    let checked = existing.checked
    if ('name' in body) {
      const parsed = parseName(body.name)
      if (!parsed) return c.json({ error: 'invalid name' }, 400)
      name = parsed
    }
    if ('checked' in body) {
      if (typeof body.checked !== 'boolean') return c.json({ error: 'checked must be boolean' }, 400)
      checked = body.checked ? 1 : 0
    }
    db.prepare('UPDATE items SET name = ?, checked = ? WHERE id = ?').run(name, checked, id)
    return c.json(toItem(byId.get(id) as Row))
  })

  app.delete('/api/items/:id', (c) => {
    db.prepare('DELETE FROM items WHERE id = ?').run(c.req.param('id'))
    return c.body(null, 204)
  })

  app.delete('/api/items', (c) => {
    if (c.req.query('checked') !== 'true') {
      return c.json({ error: 'only ?checked=true is supported' }, 400)
    }
    db.prepare('DELETE FROM items WHERE checked = 1').run()
    return c.body(null, 204)
  })

  return app
}
