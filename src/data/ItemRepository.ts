import type { Item } from '../types'

/**
 * Everything the UI knows about persistence. Async on purpose: swapping in an
 * HTTP or SQL-backed implementation later must not change any component.
 */
export interface ItemRepository {
  list(): Promise<Item[]>
  add(name: string): Promise<Item>
  update(id: string, changes: Partial<Pick<Item, 'name' | 'checked'>>): Promise<Item>
  remove(id: string): Promise<void>
  clearChecked(): Promise<void>
  /**
   * Set the list order; array position is the only ordering contract. Unknown ids
   * are ignored, unmentioned items follow the listed ones. Rejects duplicates.
   */
  reorder(ids: string[]): Promise<Item[]>
}
