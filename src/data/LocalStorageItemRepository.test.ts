import { itemRepositoryContract } from './itemRepositoryContract'
import { LocalStorageItemRepository } from './LocalStorageItemRepository'

itemRepositoryContract('LocalStorageItemRepository', () => new LocalStorageItemRepository())
