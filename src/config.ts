// Read from env so the same build works in Docker later (no hardcoded hosts).
export const API_URL: string | undefined = import.meta.env.VITE_API_URL
