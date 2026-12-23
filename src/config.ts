// Read from env so the same build works in Docker later (no hardcoded hosts).
/** Empty string = same-origin; Vite proxies /api to the server in dev. */
export const API_URL: string = import.meta.env.VITE_API_URL ?? ''
/** 'api' uses the SQL-backed server; anything else keeps data in localStorage. */
export const STORAGE: string = import.meta.env.VITE_STORAGE ?? 'local'
