import { API_URL, STORAGE } from '../config'
import { HttpItemRepository } from './HttpItemRepository'
import type { ItemRepository } from './ItemRepository'
import { LocalStorageItemRepository } from './LocalStorageItemRepository'

export function createRepository(): ItemRepository {
  return STORAGE === 'api' ? new HttpItemRepository(API_URL) : new LocalStorageItemRepository()
}
