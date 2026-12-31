import type { Item } from '../types'
import type { ItemRepository } from './ItemRepository'

type Fetch = (input: string, init?: RequestInit) => Promise<Response>

export class HttpItemRepository implements ItemRepository {
  private readonly baseUrl: string
  private readonly fetchImpl: Fetch

  /** `baseUrl` '' means same-origin (Vite proxies /api in dev). */
  constructor(baseUrl = '', fetchImpl: Fetch = (i, init) => fetch(i, init)) {
    this.baseUrl = baseUrl
    this.fetchImpl = fetchImpl
  }

  private async request(path: string, init?: RequestInit): Promise<Response> {
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
    if (!res.ok) {
      const detail = await res.json().then((b) => (b as { error?: string }).error, () => undefined)
      throw new Error(detail ?? `Request failed: ${res.status}`)
    }
    return res
  }

  async list(): Promise<Item[]> {
    return (await (await this.request('/api/items')).json()) as Item[]
  }

  async add(name: string): Promise<Item> {
    const res = await this.request('/api/items', { method: 'POST', body: JSON.stringify({ name }) })
    return (await res.json()) as Item
  }

  async update(id: string, changes: Partial<Pick<Item, 'name' | 'checked'>>): Promise<Item> {
    const res = await this.request(`/api/items/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(changes),
    })
    return (await res.json()) as Item
  }

  async remove(id: string): Promise<void> {
    await this.request(`/api/items/${encodeURIComponent(id)}`, { method: 'DELETE' })
  }

  async clearChecked(): Promise<void> {
    await this.request('/api/items?checked=true', { method: 'DELETE' })
  }

  async reorder(ids: string[]): Promise<Item[]> {
    const res = await this.request('/api/items/order', { method: 'PUT', body: JSON.stringify({ ids }) })
    return (await res.json()) as Item[]
  }
}
