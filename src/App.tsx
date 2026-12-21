import { useState, type FormEvent } from 'react'
import './App.css'
import type { ItemRepository } from './data/ItemRepository'
import { LocalStorageItemRepository } from './data/LocalStorageItemRepository'
import type { Item } from './types'
import { useItems } from './useItems'

const defaultRepo = new LocalStorageItemRepository()

export default function App({ repo = defaultRepo }: { repo?: ItemRepository }) {
  const { items, error, add, toggle, rename, remove, clearChecked } = useItems(repo)
  const [draft, setDraft] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const name = draft.trim()
    if (!name) return
    setDraft('')
    await add(name)
  }

  const hasChecked = items.some((i) => i.checked)

  return (
    <main className="app">
      <h1>Shopping list</h1>
      <form onSubmit={submit} className="add">
        <input
          aria-label="New item"
          placeholder="Add an item"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit">Add</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {items.length === 0 ? (
        <p className="empty">Nothing on the list.</p>
      ) : (
        <ul>
          {items.map((item) => (
            <Row
              key={item.id}
              item={item}
              editing={editingId === item.id}
              onToggle={() => toggle(item)}
              onEdit={() => setEditingId(item.id)}
              onSave={async (name) => {
                setEditingId(null)
                if (name && name !== item.name) await rename(item.id, name)
              }}
              onRemove={() => remove(item.id)}
            />
          ))}
        </ul>
      )}
      {hasChecked && (
        <button className="clear" onClick={() => clearChecked()}>
          Clear checked
        </button>
      )}
    </main>
  )
}

function Row(props: {
  item: Item
  editing: boolean
  onToggle: () => void
  onEdit: () => void
  onSave: (name: string) => void
  onRemove: () => void
}) {
  const { item, editing } = props
  const [name, setName] = useState(item.name)

  return (
    <li className={item.checked ? 'checked' : ''}>
      <input
        type="checkbox"
        aria-label={`Check ${item.name}`}
        checked={item.checked}
        onChange={props.onToggle}
      />
      {editing ? (
        <input
          autoFocus
          aria-label={`Rename ${item.name}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => props.onSave(name.trim())}
          onKeyDown={(e) => {
            if (e.key === 'Enter') props.onSave(name.trim())
            if (e.key === 'Escape') props.onSave(item.name)
          }}
        />
      ) : (
        <span>{item.name}</span>
      )}
      {!editing && (
        <>
          <button
            aria-label={`Edit ${item.name}`}
            onClick={() => {
              setName(item.name)
              props.onEdit()
            }}
          >
            Edit
          </button>
          <button aria-label={`Delete ${item.name}`} onClick={props.onRemove}>
            Delete
          </button>
        </>
      )}
    </li>
  )
}
