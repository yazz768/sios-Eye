import { useEffect, useRef } from 'react'
import { useClientStore } from '../stores/clientStore'
import { getWsUrl } from '../api/serverApi'
import type { ClientInfo } from '../api/serverApi'

interface WsEvent {
  type: string
  client?: ClientInfo
  client_id?: string
  clients?: ClientInfo[]
  status?: ClientInfo['status']
  locked?: boolean
}

export function useServerWebSocket() {
  const serverAddress = useClientStore((s) => s.serverAddress)
  const addOrUpdateClient = useClientStore((s) => s.addOrUpdateClient)
  const removeClient = useClientStore((s) => s.removeClient)
  const updateClientStatus = useClientStore((s) => s.updateClientStatus)
  const setClients = useClientStore((s) => s.setClients)
  const setWsConnected = useClientStore((s) => s.setWsConnected)

  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let backoff = 1000
    let stopped = false

    function connect() {
      if (stopped) return
      const wsUrl = getWsUrl(serverAddress)
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        setWsConnected(true)
        backoff = 1000
      }

      ws.onmessage = (e) => {
        try {
          const msg: WsEvent = JSON.parse(e.data)
          switch (msg.type) {
            case 'CLIENT_LIST':
              if (msg.clients) setClients(msg.clients)
              break
            case 'CLIENT_CONNECTED':
              if (msg.client) addOrUpdateClient(msg.client)
              break
            case 'CLIENT_DISCONNECTED':
              if (msg.client_id) removeClient(msg.client_id)
              break
            case 'CLIENT_STATUS':
              if (msg.client_id && msg.status) updateClientStatus(msg.client_id, msg.status)
              break
          }
        } catch {}
      }

      ws.onclose = () => {
        setWsConnected(false)
        if (!stopped) {
          reconnectTimer.current = setTimeout(() => {
            backoff = Math.min(backoff * 2, 30000)
            connect()
          }, backoff)
        }
      }

      ws.onerror = () => ws.close()
    }

    connect()

    return () => {
      stopped = true
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      wsRef.current?.close()
      setWsConnected(false)
    }
  }, [serverAddress])
}
