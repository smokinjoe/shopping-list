import { useCallback, useEffect, useState } from 'react'
import type { ItemRepository } from './data/ItemRepository'
import type { Item } from './types'

export function useItems(repo: ItemRepository) {
  const [items, setItems] = useState<Item[]>([])
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => setItems(await repo.list()), [repo])

  const run = useCallback(
    async (action: () => Promise<unknown>) => {
      try {
        setError(null)
        await action()
        await refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Something went wrong')
      }
    },
    [refresh],
  )

  useEffect(() => {
    repo.list().then(setItems, (e) => setError(String(e)))
  }, [repo])

  return {
    items,
    error,
    add: (name: string) => run(() => repo.add(name)),
    toggle: (item: Item) => run(() => repo.update(item.id, { checked: !item.checked })),
    rename: (id: string, name: string) => run(() => repo.update(id, { name })),
    remove: (id: string) => run(() => repo.remove(id)),
    clearChecked: () => run(() => repo.clearChecked()),
  }
}
