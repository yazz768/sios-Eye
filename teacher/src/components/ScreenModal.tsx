import { useEffect, useRef, useState } from 'react'
import type { ClientInfo, ScreenshotData } from '../api/serverApi'
import { requestHiRes, fetchHiResScreenshot } from '../api/serverApi'

interface Props {
  client: ClientInfo
  screenshot?: ScreenshotData  // low-res thumbnail fallback
  onClose: () => void
  onLock: () => void
  onUnlock: () => void
  onMessage: () => void
}

const HIRES_INTERVAL = 1000 // ms between each hires request while modal is open

export function ScreenModal({ client, screenshot, onClose, onLock, onUnlock, onMessage }: Props) {
  const [hiresShot, setHiresShot] = useState<ScreenshotData | null>(null)
  const [loading, setLoading] = useState(true)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const statusColor = client.status === 'online' ? '#10B981' : client.status === 'locked' ? '#EF4444' : '#475569'
  const statusLabel = client.status === 'online' ? 'Online' : client.status === 'locked' ? 'Terkunci' : 'Offline'

  useEffect(() => {
    let cancelled = false

    async function triggerAndFetch() {
      try {
        await requestHiRes(client.id)
      } catch {}

      // Poll until we get a fresh hires screenshot
      let attempts = 0
      while (!cancelled && attempts < 8) {
        await new Promise((r) => setTimeout(r, 400))
        try {
          const ss = await fetchHiResScreenshot(client.id)
          if (!cancelled) {
            setHiresShot(ss)
            setLoading(false)
          }
          return
        } catch {}
        attempts++
      }
      if (!cancelled) setLoading(false)
    }

    // Initial fetch
    triggerAndFetch()

    // Keep refreshing while modal is open
    intervalRef.current = setInterval(async () => {
      if (cancelled) return
      try {
        await requestHiRes(client.id)
        await new Promise((r) => setTimeout(r, 600))
        const ss = await fetchHiResScreenshot(client.id)
        if (!cancelled) setHiresShot(ss)
      } catch {}
    }, HIRES_INTERVAL)

    return () => {
      cancelled = true
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [client.id])

  const displayShot = hiresShot ?? screenshot

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#1E293B', border: '1px solid #334155', borderRadius: 14, width: '100%', maxWidth: '95vw', height: '95vh', overflow: 'hidden', boxShadow: '0 32px 80px rgba(0,0,0,0.8)', display: 'flex', flexDirection: 'column' }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid #334155', background: '#162032', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div>
              <p style={{ fontWeight: 600, fontSize: 14, color: '#F1F5F9' }}>{client.hostname}</p>
              <p style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>{client.ip}</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, background: `${statusColor}15`, border: `1px solid ${statusColor}30`, borderRadius: 20, padding: '3px 10px', marginLeft: 4 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: statusColor, display: 'inline-block' }} />
              <span style={{ fontSize: 11, color: statusColor, fontWeight: 500 }}>{statusLabel}</span>
            </div>
            {/* Resolution badge */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.25)', borderRadius: 20, padding: '3px 10px' }}>
              <span style={{ fontSize: 11, color: '#818CF8', fontWeight: 500 }}>
                {hiresShot ? '720p' : loading ? 'Memuat 720p...' : 'Thumbnail'}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {client.status === 'locked' ? (
              <ModalBtn accent="#10B981" onClick={onUnlock}>
                <svg width="13" height="13" fill="none" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="2"/><path d="M8 11V7a4 4 0 0 1 8 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                Buka Kunci
              </ModalBtn>
            ) : (
              <ModalBtn accent="#EF4444" onClick={onLock}>
                <svg width="13" height="13" fill="none" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                Kunci Layar
              </ModalBtn>
            )}
            <ModalBtn accent="#3B82F6" onClick={onMessage}>
              <svg width="13" height="13" fill="none" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/></svg>
              Kirim Pesan
            </ModalBtn>
            <button onClick={onClose} style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(71,85,105,0.2)', border: '1px solid #334155', color: '#64748B', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>✕</button>
          </div>
        </div>

        {/* Screenshot area */}
        <div style={{ background: '#0A1020', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative' }}>
          {displayShot ? (
            <img
              src={`data:image/jpeg;base64,${displayShot.image_base64}`}
              alt={client.hostname}
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
            />
          ) : (
            <div style={{ textAlign: 'center', color: '#334155' }}>
              <svg width="48" height="48" fill="none" viewBox="0 0 24 24" style={{ marginBottom: 12 }}>
                <rect x="2" y="4" width="20" height="14" rx="2" stroke="#334155" strokeWidth="1.2"/>
                <path d="M8 20h8M12 18v2" stroke="#334155" strokeWidth="1.2" strokeLinecap="round"/>
              </svg>
              <p style={{ fontSize: 13, color: '#475569' }}>
                {loading ? 'Memuat screenshot 720p...' : 'Tidak ada screenshot tersedia'}
              </p>
            </div>
          )}

          {/* Loading indicator saat menunggu hires */}
          {loading && displayShot && (
            <div style={{
              position: 'absolute', bottom: 12, right: 14,
              background: 'rgba(15,23,42,0.8)',
              border: '1px solid rgba(99,102,241,0.3)',
              borderRadius: 8, padding: '5px 10px',
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#6366F1', animation: 'pulse 1s infinite' }} />
              <span style={{ fontSize: 11, color: '#818CF8' }}>Memuat 720p...</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '7px 18px', borderTop: '1px solid #1E293B', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 11, color: '#334155' }}>
            {displayShot ? `Diambil: ${new Date(displayShot.timestamp * 1000).toLocaleString()} · Refresh otomatis setiap ${HIRES_INTERVAL / 1000}s` : ''}
          </span>
          <span style={{ fontSize: 11, color: '#1E293B' }}>Klik di luar untuk menutup</span>
        </div>
      </div>
    </div>
  )
}

function ModalBtn({ children, accent, onClick }: { children: React.ReactNode; accent: string; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{
      display: 'flex', alignItems: 'center', gap: 6,
      padding: '6px 12px', borderRadius: 8,
      background: `${accent}18`, border: `1px solid ${accent}35`,
      color: accent, fontSize: 12, fontWeight: 500, cursor: 'pointer',
      transition: 'background 0.12s',
    }}
      onMouseEnter={(e) => { e.currentTarget.style.background = `${accent}2e` }}
      onMouseLeave={(e) => { e.currentTarget.style.background = `${accent}18` }}
    >
      {children}
    </button>
  )
}
