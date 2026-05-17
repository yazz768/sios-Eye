import type { ClientInfo, ScreenshotData } from '../api/serverApi'

interface Props {
  client: ClientInfo
  screenshot?: ScreenshotData
  selected: boolean
  onSelect: () => void
  onLock: () => void
  onUnlock: () => void
  onMessage: () => void
  onViewScreen: () => void
}

const STATUS = {
  online:  { dot: '#10B981', label: 'Online',   bg: 'rgba(16,185,129,0.12)',  border: 'rgba(16,185,129,0.25)' },
  locked:  { dot: '#EF4444', label: 'Terkunci', bg: 'rgba(239,68,68,0.12)',   border: 'rgba(239,68,68,0.25)' },
  offline: { dot: '#475569', label: 'Offline',  bg: 'rgba(71,85,105,0.12)',   border: 'rgba(71,85,105,0.2)' },
}

export function ClientTile({ client, screenshot, selected, onSelect, onLock, onUnlock, onMessage, onViewScreen }: Props) {
  const s = STATUS[client.status]

  return (
    <div
      onClick={onSelect}
      style={{
        background: '#1E293B',
        border: `1.5px solid ${selected ? '#3B82F6' : '#334155'}`,
        borderRadius: 12,
        overflow: 'hidden',
        cursor: 'pointer',
        transition: 'transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease',
        boxShadow: selected
          ? '0 0 0 3px rgba(59,130,246,0.3), 0 4px 24px rgba(0,0,0,0.4)'
          : '0 2px 8px rgba(0,0,0,0.3)',
        position: 'relative',
      }}
      onMouseEnter={(e) => {
        const el = e.currentTarget
        el.style.transform = 'scale(1.025)'
        el.style.boxShadow = selected
          ? '0 0 0 3px rgba(59,130,246,0.4), 0 8px 32px rgba(0,0,0,0.5)'
          : '0 0 0 1.5px #475569, 0 8px 32px rgba(0,0,0,0.5)'
        const overlay = el.querySelector<HTMLElement>('.tile-actions')
        if (overlay) overlay.style.opacity = '1'
      }}
      onMouseLeave={(e) => {
        const el = e.currentTarget
        el.style.transform = 'scale(1)'
        el.style.boxShadow = selected
          ? '0 0 0 3px rgba(59,130,246,0.3), 0 4px 24px rgba(0,0,0,0.4)'
          : '0 2px 8px rgba(0,0,0,0.3)'
        const overlay = el.querySelector<HTMLElement>('.tile-actions')
        if (overlay) overlay.style.opacity = '0'
      }}
    >
      {/* Thumbnail */}
      <div style={{ position: 'relative', aspectRatio: '16/9', background: '#0F172A' }}>
        {screenshot && client.status !== 'offline' ? (
          <img
            src={`data:image/jpeg;base64,${screenshot.image_base64}`}
            alt={client.hostname}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : (
          <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <svg width="28" height="28" fill="none" viewBox="0 0 24 24">
              <rect x="2" y="4" width="20" height="14" rx="2" stroke="#334155" strokeWidth="1.5"/>
              <path d="M8 20h8M12 18v2" stroke="#334155" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            <span style={{ fontSize: 11, color: '#475569' }}>
              {client.status === 'offline' ? 'Offline' : 'Menunggu...'}
            </span>
          </div>
        )}

        {/* Lock overlay */}
        {client.status === 'locked' && (
          <div style={{
            position: 'absolute', inset: 0,
            background: 'rgba(15,23,42,0.72)',
            backdropFilter: 'blur(2px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <div style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
              <svg width="13" height="13" fill="none" viewBox="0 0 24 24">
                <rect x="5" y="11" width="14" height="10" rx="2" stroke="#EF4444" strokeWidth="2"/>
                <path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="#EF4444" strokeWidth="2" strokeLinecap="round"/>
              </svg>
              <span style={{ fontSize: 12, color: '#EF4444', fontWeight: 600 }}>Terkunci</span>
            </div>
          </div>
        )}

        {/* Status dot */}
        <div style={{
          position: 'absolute', top: 8, right: 8,
          width: 9, height: 9, borderRadius: '50%',
          background: s.dot,
          boxShadow: `0 0 0 3px ${s.border}`,
        }} />

        {/* Selected check */}
        {selected && (
          <div style={{
            position: 'absolute', top: 8, left: 8,
            width: 20, height: 20, borderRadius: 6,
            background: '#3B82F6',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
              <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        )}

        {/* Hover action overlay */}
        <div
          className="tile-actions"
          style={{
            position: 'absolute', inset: 0,
            background: 'rgba(15,23,42,0.55)',
            backdropFilter: 'blur(1px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: 8,
            opacity: 0,
            transition: 'opacity 0.15s ease',
          }}
        >
          <TileBtn title="Lihat Layar" onClick={(e) => { e.stopPropagation(); onViewScreen() }}>
            <svg width="15" height="15" fill="none" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2"/>
              <path d="M20 20l-3-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </TileBtn>

          {client.status === 'locked' ? (
            <TileBtn title="Buka Kunci" accent="#10B981" onClick={(e) => { e.stopPropagation(); onUnlock() }}>
              <svg width="15" height="15" fill="none" viewBox="0 0 24 24">
                <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="2"/>
                <path d="M8 11V7a4 4 0 0 1 8 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </TileBtn>
          ) : (
            <TileBtn title="Kunci Layar" accent="#EF4444" onClick={(e) => { e.stopPropagation(); onLock() }}>
              <svg width="15" height="15" fill="none" viewBox="0 0 24 24">
                <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="2"/>
                <path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </TileBtn>
          )}

          <TileBtn title="Kirim Pesan" accent="#3B82F6" onClick={(e) => { e.stopPropagation(); onMessage() }}>
            <svg width="15" height="15" fill="none" viewBox="0 0 24 24">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
            </svg>
          </TileBtn>
        </div>
      </div>

      {/* Info row */}
      <div style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <p style={{ fontWeight: 600, fontSize: 13, color: client.status === 'offline' ? '#475569' : '#F1F5F9', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {client.hostname}
          </p>
          <p style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>{client.ip}</p>
        </div>
        <div style={{
          flexShrink: 0,
          display: 'flex', alignItems: 'center', gap: 5,
          background: s.bg,
          border: `1px solid ${s.border}`,
          borderRadius: 20, padding: '3px 8px',
        }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.dot, display: 'inline-block' }} />
          <span style={{ fontSize: 11, color: s.dot, fontWeight: 500 }}>{s.label}</span>
        </div>
      </div>
    </div>
  )
}

function TileBtn({ children, title, accent = '#94A3B8', onClick }: {
  children: React.ReactNode
  title: string
  accent?: string
  onClick: (e: React.MouseEvent) => void
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      style={{
        width: 36, height: 36, borderRadius: 9,
        background: 'rgba(15,23,42,0.85)',
        border: `1px solid ${accent}55`,
        color: accent, cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'background 0.12s, transform 0.12s',
      }}
      onMouseEnter={(e) => { const el = e.currentTarget; el.style.background = `${accent}22`; el.style.transform = 'scale(1.12)' }}
      onMouseLeave={(e) => { const el = e.currentTarget; el.style.background = 'rgba(15,23,42,0.85)'; el.style.transform = 'scale(1)' }}
    >
      {children}
    </button>
  )
}
