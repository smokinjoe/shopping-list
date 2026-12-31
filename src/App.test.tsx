import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'
import { LocalStorageItemRepository } from './data/LocalStorageItemRepository'

describe('App', () => {
  it('adds, checks, edits, deletes and clears items', async () => {
    const user = userEvent.setup()
    render(<App repo={new LocalStorageItemRepository()} />)
    expect(await screen.findByText('Nothing on the list.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('New item'), 'milk{Enter}')
    await user.type(screen.getByLabelText('New item'), 'eggs{Enter}')
    expect(await screen.findByText('milk')).toBeInTheDocument()
    expect(screen.getByText('eggs')).toBeInTheDocument()

    await user.click(screen.getByLabelText('Check milk'))
    expect(await screen.findByLabelText('Check milk')).toBeChecked()

    await user.click(screen.getByLabelText('Edit eggs'))
    const input = screen.getByLabelText('Rename eggs')
    await user.clear(input)
    await user.type(input, 'free-range eggs{Enter}')
    expect(await screen.findByText('free-range eggs')).toBeInTheDocument()

    await user.click(screen.getByText('Clear checked'))
    expect(screen.queryByText('milk')).not.toBeInTheDocument()

    await user.click(await screen.findByLabelText('Delete free-range eggs'))
    expect(await screen.findByText('Nothing on the list.')).toBeInTheDocument()
  })

  it('disables reorder handles while an item is being renamed', async () => {
    const user = userEvent.setup()
    render(<App repo={new LocalStorageItemRepository()} />)
    await user.type(screen.getByLabelText('New item'), 'milk{Enter}')
    await user.type(screen.getByLabelText('New item'), 'eggs{Enter}')
    expect(await screen.findByLabelText('Reorder eggs')).toBeEnabled()

    await user.click(screen.getByLabelText('Edit milk'))
    expect(screen.getByLabelText('Reorder milk')).toBeDisabled()
    expect(screen.getByLabelText('Reorder eggs')).toBeDisabled()

    await user.keyboard('{Escape}')
    expect(await screen.findByLabelText('Reorder eggs')).toBeEnabled()
  })

  it('persists across remounts', async () => {
    const user = userEvent.setup()
    const first = render(<App repo={new LocalStorageItemRepository()} />)
    await user.type(screen.getByLabelText('New item'), 'bread{Enter}')
    await screen.findByText('bread')
    first.unmount()
    render(<App repo={new LocalStorageItemRepository()} />)
    expect(await screen.findByText('bread')).toBeInTheDocument()
  })
})
