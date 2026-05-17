import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ClientInfo, ScreenshotData } from '../api/serverApi'

interface ClientStore {
  // Server config
  serverAddress: string
  schoolName: string
  screenshotInterval: number

  // Runtime state
  clients: ClientInfo[]
  screenshots: Record<string, ScreenshotData>
  selectedClientIds: Set<string>
  wsConnected: boolean

  // Settings actions
  setServerAddress: (addr: string) => void
  setSchoolName: (name: string) => void
  setScreenshotInterval: (secs: number) => void

  // Runtime actions
  setClients: (clients: ClientInfo[]) => void
  updateClientStatus: (id: string, status: ClientInfo['status']) => void
  addOrUpdateClient: (client: ClientInfo) => void
  removeClient: (id: string) => void
  setScreenshots: (shots: ScreenshotData[]) => void
  setWsConnected: (connected: boolean) => void

  // Selection
  toggleSelect: (id: string) => void
  selectAll: () => void
  clearSelection: () => void
  getSelectedIds: () => string[]
}

export const useClientStore = create<ClientStore>()(
  persist(
    (set, get) => ({
      serverAddress: 'localhost:8080',
      schoolName: 'sios eye',
      screenshotInterval: 3,

      clients: [],
      screenshots: {},
      selectedClientIds: new Set(),
      wsConnected: false,

      setServerAddress: (addr) => set({ serverAddress: addr }),
      setSchoolName: (name) => set({ schoolName: name }),
      setScreenshotInterval: (secs) => set({ screenshotInterval: secs }),

      setClients: (clients) => set({ clients }),

      updateClientStatus: (id, status) =>
        set((s) => ({
          clients: s.clients.map((c) => (c.id === id ? { ...c, status } : c)),
        })),

      addOrUpdateClient: (client) =>
        set((s) => {
          const exists = s.clients.find((c) => c.id === client.id)
          if (exists) {
            return { clients: s.clients.map((c) => (c.id === client.id ? { ...c, ...client } : c)) }
          }
          return { clients: [...s.clients, client] }
        }),

      removeClient: (id) =>
        set((s) => ({
          clients: s.clients.filter((c) => c.id !== id),
          screenshots: Object.fromEntries(Object.entries(s.screenshots).filter(([k]) => k !== id)),
        })),

      setScreenshots: (shots) =>
        set({
          screenshots: Object.fromEntries(shots.map((s) => [s.client_id, s])),
        }),

      setWsConnected: (connected) => set({ wsConnected: connected }),

      toggleSelect: (id) =>
        set((s) => {
          const next = new Set(s.selectedClientIds)
          next.has(id) ? next.delete(id) : next.add(id)
          return { selectedClientIds: next }
        }),

      selectAll: () =>
        set((s) => ({ selectedClientIds: new Set(s.clients.map((c) => c.id)) })),

      clearSelection: () => set({ selectedClientIds: new Set() }),

      getSelectedIds: () => {
        const { selectedClientIds } = get()
        return Array.from(selectedClientIds)
      },
    }),
    {
      name: 'sioseye-settings',
      partialize: (s) => ({
        serverAddress: s.serverAddress,
        schoolName: s.schoolName,
        screenshotInterval: s.screenshotInterval,
      }),
    }
  )
)
