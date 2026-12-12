const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ?? ''
const TOKEN_KEY = 'pano.auth.token'

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // ignore
  }
}

export function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) }
  const t = getAuthToken()
  if (t) headers.Authorization = `Bearer ${t}`
  return headers
}

export type AuthUser = { id: string; email: string }

export async function apiLogin(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch(apiUrl('/api/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error || 'Giriş başarısız.')
  return data as { token: string; user: AuthUser }
}

export async function apiRegister(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch(apiUrl('/api/auth/register'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error || 'Kayıt başarısız.')
  return data as { token: string; user: AuthUser }
}

export async function apiMe(): Promise<AuthUser | null> {
  const t = getAuthToken()
  if (!t) return null
  const res = await fetch(apiUrl('/api/auth/me'), { headers: authHeaders() })
  if (!res.ok) {
    setAuthToken(null)
    return null
  }
  const data = await res.json().catch(() => null) as { user?: AuthUser } | null
  return data?.user ?? null
}

export type UserDataPayload = {
  targets: unknown | null
  meals: unknown | null
  water: unknown | null
  waterGoal: number | null
  updatedAt?: string | null
}

export async function apiGetMeData(): Promise<UserDataPayload> {
  const res = await fetch(apiUrl('/api/me/data'), { headers: authHeaders() })
  if (!res.ok) throw new Error('Veri alınamadı.')
  return res.json()
}

export async function apiPutMeData(payload: { targets?: unknown; meals?: unknown; water?: unknown; waterGoal?: number }): Promise<void> {
  const res = await fetch(apiUrl('/api/me/data'), {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error('Veri kaydedilemedi.')
}
