import { useCallback, useEffect, useRef, useState } from 'react'
import { applyOrder } from './data/applyOrder'
import type { ItemRepository } from './data/ItemRepository'
import type { Item } from './types'

export function useItems(repo: ItemRepository) {
  const [items, setItems] = useState<Item[]>([])
  const [error, setError] = useState<string | null>(null)
  // Latest reorder issued, and the latest one the server has answered. While
  // they differ, the on-screen order is ahead of the server: any list fetched
  // in the meantime carries a stale order and must not replace it.
  const reorderSeq = useRef(0)
  const settledSeq = useRef(0)
  const reorderPending = () => reorderSeq.current !== settledSeq.current

  const refresh = useCallback(async () => {
    const fresh = await repo.list()
    if (!reorderPending()) setItems(fresh)
  }, [repo])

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

  const reorder = useCallback(
    async (ids: string[]) => {
      const seq = ++reorderSeq.current
      setError(null)
      setItems((current) => applyOrder(current, ids))
      try {
        const saved = await repo.reorder(ids)
        if (seq !== reorderSeq.current) return // a newer reorder supersedes this one
        settledSeq.current = seq
        setItems(saved)
      } catch (e) {
        if (seq !== reorderSeq.current) return
        settledSeq.current = seq
        setError(e instanceof Error ? e.message : 'Something went wrong')
        try {
          await refresh()
        } catch {
          // Keep the error we already show; the list stays as last rendered.
        }
      }
    },
    [repo, refresh],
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
    reorder,
  }
}
