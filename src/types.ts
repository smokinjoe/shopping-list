export interface Item {
  id: string // UUID, so IDs stay valid when a server takes over
  name: string
  checked: boolean
  createdAt: string // ISO 8601
}
