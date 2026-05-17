import { useState, useMemo, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useClientStore } from '../stores/clientStore'
import { useServerWebSocket } from '../hooks/useServerWebSocket'
import { ClientTile } from '../components/ClientTile'
import { ScreenModal } from '../components/ScreenModal'
import { MessageModal } from '../components/MessageModal'
import { SettingsModal } from '../components/SettingsModal'
import {
  fetchClients,
  fetchScreenshots,
  lockClients,
  unlockClients,
  sendMessage,
  setBaseUrl,
} from '../api/serverApi'

type FilterType = 'all' | 'online' | 'locked' | 'offline'
type Modal =
  | { type: 'screen'; clientId: string }
  | { type: 'message'; clientIds: string[] }
  | { type: 'settings' }
  | null

const FILTER_LABELS: Record<FilterType, string> = {
  all: 'Semua',
  online: 'Online',
  locked: 'Terkunci',
  offline: 'Offline',
}

export function Dashboard() {
  const serverAddress      = useClientStore((s) => s.serverAddress)
  const schoolName         = useClientStore((s) => s.schoolName)
  const screenshotInterval = useClientStore((s) => s.screenshotInterval)
  const clients            = useClientStore((s) => s.clients)
  const screenshots        = useClientStore((s) => s.screenshots)
  const selectedClientIds  = useClientStore((s) => s.selectedClientIds)
  const wsConnected        = useClientStore((s) => s.wsConnected)
  const setClients         = useClientStore((s) => s.setClients)
  const setScreenshots     = useClientStore((s) => s.setScreenshots)
  const toggleSelect       = useClientStore((s) => s.toggleSelect)
  const clearSelection     = useClientStore((s) => s.clearSelection)

  const [filter, setFilter] = useState<FilterType>('all')
  const [search, setSearch] = useState('')
  const [modal, setModal]   = useState<Modal>(null)

  useEffect(() => { setBaseUrl(`http://${serverAddress}`) }, [serverAddress])
  useServerWebSocket()

  const { data: clientsData } = useQuery({ queryKey: ['clients', serverAddress], queryFn: fetchClients, refetchInterval: 3000 })
  useEffect(() => { if (clientsData) setClients(clientsData) }, [clientsData])

  const { data: screenshotsData } = useQuery({ queryKey: ['screenshots', serverAddress], queryFn: fetchScreenshots, refetchInterval: screenshotInterval * 1000 })
  useEffect(() => { if (screenshotsData) setScreenshots(screenshotsData) }, [screenshotsData])

  const counts = useMemo(() => ({
    online:  clients.filter((c) => c.status === 'online').length,
    locked:  clients.filter((c) => c.status === 'locked').length,
    offline: clients.filter((c) => c.status === 'offline').length,
  }), [clients])

  const filteredClients = useMemo(() => clients.filter((c) => {
    if (filter !== 'all' && c.status !== filter) return false
    const q = search.toLowerCase()
    if (q && !c.hostname.toLowerCase().includes(q) && !c.ip.includes(q)) return false
    return true
  }), [clients, filter, search])

  const screenClient = modal?.type === 'screen'
    ? clients.find((c) => c.id === (modal as { clientId: string }).clientId)
    : null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#0F172A', overflow: 'hidden' }}>

      {/* HEADER */}
      <header style={{
        background: 'linear-gradient(180deg, #1E293B 0%, #162032 100%)',
        borderBottom: '1px solid #334155',
        padding: '0 20px',
        height: 60,
        display: 'flex', alignItems: 'center', gap: 16,
        flexShrink: 0,
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginRight: 4 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: 'linear-gradient(135deg, #3B82F6, #6366F1)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            <svg width="17" height="17" fill="none" viewBox="0 0 24 24">
              <path d="M2 12C2 6.48 6.48 2 12 2s10 4.48 10 10-4.48 10-10 10S2 17.52 2 12z" stroke="white" strokeWidth="1.5"/>
              <circle cx="12" cy="12" r="3" fill="white"/>
              <path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </div>
          <div>
            <p style={{ fontSize: 14, fontWeight: 700, color: '#F1F5F9', lineHeight: 1, letterSpacing: '-0.3px' }}>SIOS Eye</p>
            <p style={{ fontSize: 11, color: '#64748B', lineHeight: 1, marginTop: 3 }}>{schoolName}</p>
          </div>
        </div>

        <div style={{ width: 1, height: 28, background: '#334155' }} />

        {/* Stat pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <StatPill count={counts.online}  label="Online"   color="#10B981" bg="rgba(16,185,129,0.1)"  border="rgba(16,185,129,0.25)" />
          <StatPill count={counts.locked}  label="Terkunci" color="#EF4444" bg="rgba(239,68,68,0.1)"   border="rgba(239,68,68,0.25)" />
          <StatPill count={counts.offline} label="Offline"  color="#64748B" bg="rgba(100,116,139,0.1)" border="rgba(100,116,139,0.2)" />
        </div>

        <div style={{ flex: 1 }} />

        {/* Action buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <HeaderBtn label="Kunci Semua"    accent="#EF4444" onClick={() => lockClients(['*'], 60)} icon={<LockIcon />} />
          <HeaderBtn label="Buka Kunci Semua" accent="#10B981" onClick={() => unlockClients(['*'])} icon={<UnlockIcon />} />
          <HeaderBtn label="Pesan ke Semua" accent="#3B82F6" onClick={() => setModal({ type: 'message', clientIds: [] })} icon={<ChatIcon />} />
          <IconBtn title="Settings" onClick={() => setModal({ type: 'settings' })}><GearIcon /></IconBtn>
        </div>
      </header>

      {/* TOOLBAR */}
      <div style={{
        background: '#0F172A',
        borderBottom: '1px solid #1E293B',
        padding: '10px 20px',
        display: 'flex', alignItems: 'center', gap: 12,
        flexShrink: 0,
      }}>
        {/* Segmented control */}
        <div style={{ display: 'flex', background: '#1E293B', border: '1px solid #334155', borderRadius: 9, padding: 3, gap: 2 }}>
          {(['all', 'online', 'locked', 'offline'] as FilterType[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                padding: '5px 14px', borderRadius: 7,
                fontSize: 12, fontWeight: 500,
                border: 'none', cursor: 'pointer',
                transition: 'background 0.12s, color 0.12s',
                background: filter === f ? '#334155' : 'transparent',
                color: filter === f ? '#F1F5F9' : '#64748B',
                boxShadow: filter === f ? '0 1px 3px rgba(0,0,0,0.4)' : 'none',
              }}
            >
              {FILTER_LABELS[f]}
              {f !== 'all' && (
                <span style={{
                  marginLeft: 5, fontSize: 11,
                  color: filter === f
                    ? (f === 'online' ? '#10B981' : f === 'locked' ? '#EF4444' : '#64748B')
                    : '#475569',
                  fontVariantNumeric: 'tabular-nums',
                }}>
                  {f === 'online' ? counts.online : f === 'locked' ? counts.locked : counts.offline}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Search */}
        <div style={{ position: 'relative' }}>
          <svg style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            width="13" height="13" fill="none" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="7" stroke="#475569" strokeWidth="2"/>
            <path d="M20 20l-3-3" stroke="#475569" strokeWidth="2" strokeLinecap="round"/>
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari hostname / IP..."
            style={{
              paddingLeft: 30, paddingRight: 12, paddingTop: 6, paddingBottom: 6,
              background: '#1E293B', border: '1px solid #334155',
              borderRadius: 8, outline: 'none',
              color: '#F1F5F9', fontSize: 12, width: 200,
              transition: 'border-color 0.15s',
            }}
            onFocus={(e) => { e.currentTarget.style.borderColor = '#3B82F6' }}
            onBlur={(e) => { e.currentTarget.style.borderColor = '#334155' }}
          />
        </div>

        {/* Multi-select actions */}
        {selectedClientIds.size > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto' }}>
            <span style={{ fontSize: 12, color: '#64748B' }}>{selectedClientIds.size} dipilih</span>
            <SmallBtn accent="#EF4444" onClick={() => lockClients(Array.from(selectedClientIds), 60)}>Kunci Dipilih</SmallBtn>
            <SmallBtn accent="#3B82F6" onClick={() => setModal({ type: 'message', clientIds: Array.from(selectedClientIds) })}>Pesan ke Dipilih</SmallBtn>
            <SmallBtn onClick={clearSelection}>Batal</SmallBtn>
          </div>
        )}
      </div>

      {/* GRID */}
      <main style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
        {filteredClients.length === 0 ? (
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            <svg width="52" height="52" fill="none" viewBox="0 0 24 24">
              <rect x="2" y="4" width="20" height="14" rx="2" stroke="#1E293B" strokeWidth="1.5"/>
              <path d="M8 20h8M12 18v2" stroke="#1E293B" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            <p style={{ fontSize: 14, color: '#475569', fontWeight: 500 }}>
              Tidak ada komputer {filter !== 'all' ? `dengan status "${FILTER_LABELS[filter]}"` : 'terhubung'}
            </p>
            <p style={{ fontSize: 12, color: '#334155' }}>Pastikan client agent berjalan di komputer siswa</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 14 }}>
            {filteredClients.map((client) => (
              <ClientTile
                key={client.id}
                client={client}
                screenshot={screenshots[client.id]}
                selected={selectedClientIds.has(client.id)}
                onSelect={() => toggleSelect(client.id)}
                onLock={() => lockClients([client.id], 60)}
                onUnlock={() => unlockClients([client.id])}
                onMessage={() => setModal({ type: 'message', clientIds: [client.id] })}
                onViewScreen={() => setModal({ type: 'screen', clientId: client.id })}
              />
            ))}
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer style={{
        height: 34,
        background: '#0D1727',
        borderTop: '1px solid #1E293B',
        padding: '0 20px',
        display: 'flex', alignItems: 'center', gap: 8,
        flexShrink: 0,
      }}>
        <div style={{
          width: 7, height: 7, borderRadius: '50%',
          background: wsConnected ? '#10B981' : '#EF4444',
          boxShadow: wsConnected ? '0 0 6px rgba(16,185,129,0.5)' : '0 0 6px rgba(239,68,68,0.5)',
        }} />
        <span style={{ fontSize: 11, color: '#475569' }}>
          {wsConnected ? `Terhubung ke ${serverAddress}` : 'Tidak terhubung — mencoba ulang...'}
        </span>
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 11, color: '#1E293B' }}>SIOS Eye v1.0</span>
      </footer>

      {/* MODALS */}
      {modal?.type === 'screen' && screenClient && (
        <ScreenModal
          client={screenClient}
          screenshot={screenshots[screenClient.id]}
          onClose={() => setModal(null)}
          onLock={() => lockClients([screenClient.id], 60)}
          onUnlock={() => unlockClients([screenClient.id])}
          onMessage={() => setModal({ type: 'message', clientIds: [screenClient.id] })}
        />
      )}
      {modal?.type === 'message' && (
        <MessageModal
          clients={clients}
          preselectedIds={(modal as { clientIds: string[] }).clientIds}
          onSend={async (targets, text) => { const res = await sendMessage(targets, text); return res.results }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'settings' && <SettingsModal onClose={() => setModal(null)} />}
    </div>
  )
}

/* ── Reusable sub-components ── */

function StatPill({ count, label, color, bg, border }: { count: number; label: string; color: string; bg: string; border: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5, background: bg, border: `1px solid ${border}`, borderRadius: 20, padding: '4px 10px' }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: color, display: 'inline-block' }} />
      <span style={{ fontSize: 12, fontWeight: 700, color, fontVariantNumeric: 'tabular-nums' }}>{count}</span>
      <span style={{ fontSize: 11, color: '#64748B' }}>{label}</span>
    </div>
  )
}

function HeaderBtn({ label, accent, onClick, icon }: { label: string; accent: string; onClick: () => void; icon: React.ReactNode }) {
  return (
    <button onClick={onClick} title={label} style={{
      display: 'flex', alignItems: 'center', gap: 6,
      padding: '6px 12px', borderRadius: 8,
      background: `${accent}18`, border: `1px solid ${accent}35`,
      color: accent, fontSize: 12, fontWeight: 500,
      cursor: 'pointer', transition: 'background 0.12s, border-color 0.12s', whiteSpace: 'nowrap',
    }}
      onMouseEnter={(e) => { e.currentTarget.style.background = `${accent}2e`; e.currentTarget.style.borderColor = `${accent}66` }}
      onMouseLeave={(e) => { e.currentTarget.style.background = `${accent}18`; e.currentTarget.style.borderColor = `${accent}35` }}
    >
      {icon}{label}
    </button>
  )
}

function IconBtn({ children, title, onClick }: { children: React.ReactNode; title: string; onClick: () => void }) {
  return (
    <button onClick={onClick} title={title} style={{
      width: 34, height: 34, borderRadius: 8,
      background: 'rgba(51,65,85,0.4)', border: '1px solid #334155',
      color: '#64748B', cursor: 'pointer',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      transition: 'background 0.12s, color 0.12s',
    }}
      onMouseEnter={(e) => { e.currentTarget.style.background = '#334155'; e.currentTarget.style.color = '#F1F5F9' }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(51,65,85,0.4)'; e.currentTarget.style.color = '#64748B' }}
    >
      {children}
    </button>
  )
}

function SmallBtn({ children, accent = '#475569', onClick }: { children: React.ReactNode; accent?: string; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{
      padding: '4px 10px', borderRadius: 6,
      background: `${accent}18`, border: `1px solid ${accent}33`,
      color: accent, fontSize: 12, cursor: 'pointer', transition: 'background 0.12s',
    }}
      onMouseEnter={(e) => { e.currentTarget.style.background = `${accent}2e` }}
      onMouseLeave={(e) => { e.currentTarget.style.background = `${accent}18` }}
    >
      {children}
    </button>
  )
}

/* ── Icons ── */
const LockIcon = () => <svg width="13" height="13" fill="none" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
const UnlockIcon = () => <svg width="13" height="13" fill="none" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="2"/><path d="M8 11V7a4 4 0 0 1 8 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
const ChatIcon = () => <svg width="13" height="13" fill="none" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/></svg>
const GearIcon = () => <svg width="14" height="14" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" stroke="currentColor" strokeWidth="2"/></svg>
