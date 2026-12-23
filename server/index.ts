import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { serve } from '@hono/node-server'
import { createApp } from './app'
import { openDb } from './db'

const dbPath = process.env.DB_PATH ?? 'server/data/shopping-list.db'
const port = Number(process.env.PORT ?? 3000)

mkdirSync(dirname(dbPath), { recursive: true })
const app = createApp(openDb(dbPath))

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`API listening on http://localhost:${info.port} (db: ${dbPath})`)
})
