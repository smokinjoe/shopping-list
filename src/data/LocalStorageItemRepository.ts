import type { Item } from '../types'
import { applyOrder } from './applyOrder'
import type { ItemRepository } from './ItemRepository'

export class LocalStorageItemRepository implements ItemRepository {
  private readonly key: string

  constructor(key = 'shopping-list:items') {
    this.key = key
  }

  private read(): Item[] {
    try {
      const raw = localStorage.getItem(this.key)
      return raw ? (JSON.parse(raw) as Item[]) : []
    } catch {
      return []
    }
  }

  private write(items: Item[]): void {
    localStorage.setItem(this.key, JSON.stringify(items))
  }

  async list(): Promise<Item[]> {
    return this.read()
  }

  async add(name: string): Promise<Item> {
    const item: Item = {
      id: crypto.randomUUID(),
      name,
      checked: false,
      createdAt: new Date().toISOString(),
    }
    this.write([...this.read(), item])
    return item
  }

  async update(
    id: string,
    changes: Partial<Pick<Item, 'name' | 'checked'>>,
  ): Promise<Item> {
    const items = this.read()
    const existing = items.find((i) => i.id === id)
    if (!existing) throw new Error(`Item not found: ${id}`)
    const updated = { ...existing, ...changes }
    this.write(items.map((i) => (i.id === id ? updated : i)))
    return updated
  }

  async remove(id: string): Promise<void> {
    this.write(this.read().filter((i) => i.id !== id))
  }

  async clearChecked(): Promise<void> {
    this.write(this.read().filter((i) => !i.checked))
  }

  async reorder(ids: string[]): Promise<Item[]> {
    const items = applyOrder(this.read(), ids)
    this.write(items)
    return items
  }
}
