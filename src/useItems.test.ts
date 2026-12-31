import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LocalStorageItemRepository } from './data/LocalStorageItemRepository'
import type { Item } from './types'
import { useItems } from './useItems'

interface Deferred<T> {
  promise: Promise<T>
  resolve: (v: T) => void
  reject: (e: unknown) => void
}
function deferred<T>(): Deferred<T> {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/** Real localStorage repo, but each reorder() call waits until the test settles it. */
class ControlledRepo extends LocalStorageItemRepository {
  pending: { ids: string[]; gate: Deferred<void> }[] = []
  override async reorder(ids: string[]): Promise<Item[]> {
    const gate = deferred<void>()
    this.pending.push({ ids, gate })
    await gate.promise
    return super.reorder(ids)
  }
}

async function setup(names: string[]) {
  const repo = new ControlledRepo()
  for (const n of names) await repo.add(n)
  const hook = renderHook(() => useItems(repo))
  await waitFor(() => expect(hook.result.current.items).toHaveLength(names.length))
  const names_ = () => hook.result.current.items.map((i) => i.name)
  const idsOf = (...ns: string[]) =>
    ns.map((n) => hook.result.current.items.find((i) => i.name === n)!.id)
  return { repo, hook, names: names_, idsOf }
}

describe('useItems reorder', () => {
  it('shows the new order immediately, before the save completes', async () => {
    const { repo, hook, names, idsOf } = await setup(['milk', 'eggs', 'bread'])
    act(() => void hook.result.current.reorder(idsOf('bread', 'milk', 'eggs')))
    expect(names()).toEqual(['bread', 'milk', 'eggs'])

    await act(async () => repo.pending[0].gate.resolve())
    expect(names()).toEqual(['bread', 'milk', 'eggs'])
    expect((await repo.list()).map((i) => i.name)).toEqual(['bread', 'milk', 'eggs'])
  })

  it('re-fetches from the server and shows an error when the save fails', async () => {
    const { repo, hook, names, idsOf } = await setup(['milk', 'eggs'])
    act(() => void hook.result.current.reorder(idsOf('eggs', 'milk')))
    expect(names()).toEqual(['eggs', 'milk'])

    await act(async () => repo.pending[0].gate.reject(new Error('offline')))
    await waitFor(() => expect(names()).toEqual(['milk', 'eggs']))
    expect(hook.result.current.error).toBe('offline')
  })

  it('ignores a stale response that arrives after a newer reorder', async () => {
    const { repo, hook, names, idsOf } = await setup(['milk', 'eggs', 'bread'])
    act(() => void hook.result.current.reorder(idsOf('eggs', 'milk', 'bread')))
    act(() => void hook.result.current.reorder(idsOf('bread', 'eggs', 'milk')))
    expect(names()).toEqual(['bread', 'eggs', 'milk'])

    // Second save lands first, then the first (stale) one.
    await act(async () => repo.pending[1].gate.resolve())
    await act(async () => repo.pending[0].gate.resolve())
    expect(names()).toEqual(['bread', 'eggs', 'milk'])
  })

  it('ignores a stale failure when a newer reorder is pending', async () => {
    const { repo, hook, names, idsOf } = await setup(['milk', 'eggs'])
    act(() => void hook.result.current.reorder(idsOf('eggs', 'milk')))
    act(() => void hook.result.current.reorder(idsOf('milk', 'eggs')))
    await act(async () => repo.pending[0].gate.reject(new Error('boom')))
    expect(hook.result.current.error).toBeNull()
    expect(names()).toEqual(['milk', 'eggs'])
    await act(async () => repo.pending[1].gate.resolve())
    expect(names()).toEqual(['milk', 'eggs'])
  })

  it("doesn't let another action's refresh overwrite a pending reorder", async () => {
    const { repo, hook, names, idsOf } = await setup(['milk', 'eggs'])
    act(() => void hook.result.current.reorder(idsOf('eggs', 'milk')))
    const milk = hook.result.current.items.find((i) => i.name === 'milk')!
    await act(async () => hook.result.current.toggle(milk))
    // The toggle's refresh read the old server order; it must not win.
    expect(names()).toEqual(['eggs', 'milk'])

    await act(async () => repo.pending[0].gate.resolve())
    await waitFor(() => expect(hook.result.current.items.find((i) => i.name === 'milk')!.checked).toBe(true))
    expect(names()).toEqual(['eggs', 'milk'])
  })
})
