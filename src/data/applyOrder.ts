/**
 * Lenient reorder shared by every ItemRepository implementation: `ids` lists the
 * desired order; unknown ids are ignored, and items not mentioned keep their
 * relative order after the listed ones. Throws on malformed input.
 */
export function applyOrder<T extends { id: string }>(items: T[], ids: string[]): T[] {
  const error = validateIds(ids)
  if (error) throw new Error(error)

  const byId = new Map(items.map((i) => [i.id, i]))
  const listed = ids.flatMap((id) => byId.get(id) ?? [])
  const mentioned = new Set(ids)
  return [...listed, ...items.filter((i) => !mentioned.has(i.id))]
}

/** Returns an error message for malformed `ids`, or null if they're usable. */
export function validateIds(ids: unknown): string | null {
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string')) {
    return 'ids must be an array of strings'
  }
  if (new Set(ids).size !== ids.length) return 'ids must not contain duplicates'
  return null
}
