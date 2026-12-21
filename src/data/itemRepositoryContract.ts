import { beforeEach, describe, expect, it } from 'vitest'
import type { ItemRepository } from './ItemRepository'

/** Run against any ItemRepository implementation (localStorage now, SQL-backed API later). */
export function itemRepositoryContract(
  name: string,
  create: () => ItemRepository | Promise<ItemRepository>,
) {
  describe(`${name} satisfies ItemRepository`, () => {
    let repo: ItemRepository
    beforeEach(async () => {
      repo = await create()
    })

    it('starts empty', async () => {
      expect(await repo.list()).toEqual([])
    })

    it('adds items with a unique id, unchecked', async () => {
      const a = await repo.add('milk')
      const b = await repo.add('eggs')
      expect(a.id).not.toBe(b.id)
      expect(a).toMatchObject({ name: 'milk', checked: false })
      expect((await repo.list()).map((i) => i.name)).toEqual(['milk', 'eggs'])
    })

    it('updates name and checked', async () => {
      const a = await repo.add('milk')
      const updated = await repo.update(a.id, { name: 'oat milk', checked: true })
      expect(updated).toMatchObject({ id: a.id, name: 'oat milk', checked: true })
      expect(await repo.list()).toEqual([updated])
    })

    it('rejects updating a missing item', async () => {
      await expect(repo.update('nope', { checked: true })).rejects.toThrow()
    })

    it('removes an item', async () => {
      const a = await repo.add('milk')
      await repo.add('eggs')
      await repo.remove(a.id)
      expect((await repo.list()).map((i) => i.name)).toEqual(['eggs'])
    })

    it('clears only checked items', async () => {
      const a = await repo.add('milk')
      await repo.add('eggs')
      await repo.update(a.id, { checked: true })
      await repo.clearChecked()
      expect((await repo.list()).map((i) => i.name)).toEqual(['eggs'])
    })
  })
}
