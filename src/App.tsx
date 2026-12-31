import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState, type FormEvent } from 'react'
import './App.css'
import type { ItemRepository } from './data/ItemRepository'
import { createRepository } from './data'
import type { Item } from './types'
import { useItems } from './useItems'

const defaultRepo = createRepository()

export default function App({ repo = defaultRepo }: { repo?: ItemRepository }) {
  const { items, error, add, toggle, rename, remove, clearChecked, reorder } = useItems(repo)
  const [draft, setDraft] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const nameOf = (id: UniqueIdentifier) => items.find((i) => i.id === id)?.name ?? 'item'
  const positionOf = (id: UniqueIdentifier) => items.findIndex((i) => i.id === id) + 1
  // dnd-kit's default announcements read out raw ids (UUIDs); use item names.
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Picked up ${nameOf(active.id)}, position ${positionOf(active.id)} of ${items.length}.`,
    // Fires with over === active right after pickup; stay quiet so the pickup message is heard.
    onDragOver: ({ active, over }) =>
      !over
        ? `${nameOf(active.id)} is not over the list.`
        : over.id === active.id
          ? undefined
          : `${nameOf(active.id)} moved to position ${positionOf(over.id)} of ${items.length}.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `Dropped ${nameOf(active.id)} at position ${positionOf(over.id)} of ${items.length}.`
        : `Dropped ${nameOf(active.id)}; order unchanged.`,
    onDragCancel: ({ active }) => `Reordering cancelled. ${nameOf(active.id)} returned to its place.`,
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const ids = items.map((i) => i.id)
    void reorder(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
  }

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
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={{ announcements }}
        >
          <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
            <ul>
              {items.map((item) => (
                <Row
                  key={item.id}
                  item={item}
                  editing={editingId === item.id}
                  dragDisabled={editingId !== null}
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
          </SortableContext>
        </DndContext>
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
  dragDisabled: boolean
  onToggle: () => void
  onEdit: () => void
  onSave: (name: string) => void
  onRemove: () => void
}) {
  const { item, editing, dragDisabled } = props
  const [name, setName] = useState(item.name)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id, disabled: dragDisabled })

  const className = [item.checked && 'checked', isDragging && 'dragging'].filter(Boolean).join(' ')

  return (
    <li
      ref={setNodeRef}
      className={className}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        className="handle"
        {...attributes}
        {...listeners}
        aria-label={`Reorder ${item.name}`}
        disabled={dragDisabled}
      >
        ⠿
      </button>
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
