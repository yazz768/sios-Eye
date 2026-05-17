export interface ClientInfo {
  id: string
  hostname: string
  ip: string
  status: 'online' | 'locked' | 'offline'
  last_seen: number
}

export interface ScreenshotData {
  client_id: string
  image_base64: string
  timestamp: number
}

export interface ActionResult {
  id: string
  status: 'sent' | 'offline'
}

let baseUrl = 'http://localhost:8080'

export function setBaseUrl(addr: string) {
  baseUrl = addr.startsWith('http') ? addr : `http://${addr}`
}

export function getWsUrl(serverAddr: string): string {
  const host = serverAddr.replace(/^https?:\/\//, '').replace(/:\d+$/, '')
  return `ws://${host}:7000/ws?type=teacher`
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) throw new Error(`API error ${res.status}: ${path}`)
  return res.json()
}

export const fetchClients = (): Promise<ClientInfo[]> =>
  apiFetch('/api/clients')

export const fetchScreenshots = (): Promise<ScreenshotData[]> =>
  apiFetch('/api/screenshots')

export const fetchScreenshot = (clientId: string): Promise<ScreenshotData> =>
  apiFetch(`/api/screenshots/${clientId}`)

export const sendMessage = (targets: string[], text: string): Promise<{ results: ActionResult[] }> =>
  apiFetch('/api/message', {
    method: 'POST',
    body: JSON.stringify({ targets, text }),
  })

export const lockClients = (targets: string[], duration = 60): Promise<{ results: ActionResult[] }> =>
  apiFetch('/api/lock', {
    method: 'POST',
    body: JSON.stringify({ targets, duration }),
  })

export const unlockClients = (targets: string[]): Promise<{ results: ActionResult[] }> =>
  apiFetch('/api/unlock', {
    method: 'POST',
    body: JSON.stringify({ targets }),
  })

export const requestHiRes = (clientId: string): Promise<{ status: string }> =>
  apiFetch(`/api/screenshots/${clientId}/request-hires`, { method: 'POST' })

export const fetchHiResScreenshot = (clientId: string): Promise<ScreenshotData> =>
  apiFetch(`/api/screenshots/${clientId}/hires`)
