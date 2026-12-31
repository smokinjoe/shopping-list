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

    describe('reorder', () => {
      const names = (items: { name: string }[]) => items.map((i) => i.name)

      it('reorders items and persists the new order', async () => {
        const a = await repo.add('milk')
        const b = await repo.add('eggs')
        const c = await repo.add('bread')
        const result = await repo.reorder([c.id, a.id, b.id])
        expect(names(result)).toEqual(['bread', 'milk', 'eggs'])
        expect(names(await repo.list())).toEqual(['bread', 'milk', 'eggs'])
      })

      it('appends new items after a reorder', async () => {
        const a = await repo.add('milk')
        const b = await repo.add('eggs')
        await repo.reorder([b.id, a.id])
        await repo.add('bread')
        expect(names(await repo.list())).toEqual(['eggs', 'milk', 'bread'])
      })

      it('keeps order when an item is checked', async () => {
        const a = await repo.add('milk')
        const b = await repo.add('eggs')
        await repo.reorder([b.id, a.id])
        await repo.update(b.id, { checked: true })
        expect(names(await repo.list())).toEqual(['eggs', 'milk'])
      })

      it('ignores unknown ids', async () => {
        const a = await repo.add('milk')
        const b = await repo.add('eggs')
        const result = await repo.reorder(['ghost', b.id, a.id])
        expect(names(result)).toEqual(['eggs', 'milk'])
      })

      it('puts unmentioned items after listed ones, keeping their relative order', async () => {
        const a = await repo.add('milk')
        await repo.add('eggs')
        await repo.add('bread')
        const d = await repo.add('jam')
        const result = await repo.reorder([d.id, a.id])
        expect(names(result)).toEqual(['jam', 'milk', 'eggs', 'bread'])
      })

      it('rejects duplicate ids', async () => {
        const a = await repo.add('milk')
        await expect(repo.reorder([a.id, a.id])).rejects.toThrow()
      })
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
