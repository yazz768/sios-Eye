import { useState } from 'react'
import type { ClientInfo, ActionResult } from '../api/serverApi'

interface Props {
  clients: ClientInfo[]
  preselectedIds: string[]
  onSend: (targets: string[], text: string) => Promise<ActionResult[]>
  onClose: () => void
}

export function MessageModal({ clients, preselectedIds, onSend, onClose }: Props) {
  const [text, setText] = useState('')
  const [targetAll, setTargetAll] = useState(preselectedIds.length === 0)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(preselectedIds))
  const [results, setResults] = useState<ActionResult[] | null>(null)
  const [sending, setSending] = useState(false)
  const MAX = 280

  function toggleClient(id: string) {
    setSelectedIds((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
    setTargetAll(false)
  }

  async function handleSend() {
    if (!text.trim()) return
    setSending(true)
    try {
      const res = await onSend(targetAll ? ['*'] : Array.from(selectedIds), text.trim())
      setResults(res)
    } finally { setSending(false) }
  }

  if (results) {
    return (
      <ModalShell onClose={onClose}>
        <ModalHeader title="Hasil Pengiriman" onClose={onClose} />
        <div style={{ padding: '16px 20px', overflowY: 'auto', maxHeight: 300 }}>
          {results.map((r) => {
            const c = clients.find((c) => c.id === r.id)
            const ok = r.status === 'sent'
            return (
              <div key={r.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #1E293B' }}>
                <span style={{ fontSize: 13, color: '#CBD5E1' }}>{c?.hostname ?? r.id}</span>
                <span style={{ fontSize: 12, fontWeight: 500, color: ok ? '#10B981' : '#EF4444' }}>
                  {ok ? '✓ Terkirim' : '✗ Offline'}
                </span>
              </div>
            )
          })}
        </div>
        <div style={{ padding: '14px 20px', borderTop: '1px solid #334155' }}>
          <button onClick={onClose} style={fullBtnStyle('#3B82F6')}>Tutup</button>
        </div>
      </ModalShell>
    )
  }

  return (
    <ModalShell onClose={onClose}>
      <ModalHeader title="Kirim Pesan ke Siswa" onClose={onClose} />

      <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Target */}
        <div>
          <p style={labelStyle}>Target</p>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginBottom: 8 }}>
            <input type="checkbox" checked={targetAll} onChange={(e) => { setTargetAll(e.target.checked); if (e.target.checked) setSelectedIds(new Set()) }} style={{ accentColor: '#3B82F6' }} />
            <span style={{ fontSize: 13, color: '#CBD5E1' }}>Semua siswa</span>
          </label>
          {!targetAll && (
            <div style={{ maxHeight: 140, overflowY: 'auto', border: '1px solid #334155', borderRadius: 8, padding: '6px 8px', background: '#0F172A', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {clients.filter((c) => c.status !== 'offline').map((c) => (
                <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', padding: '4px 4px', borderRadius: 6 }}>
                  <input type="checkbox" checked={selectedIds.has(c.id)} onChange={() => toggleClient(c.id)} style={{ accentColor: '#3B82F6' }} />
                  <span style={{ fontSize: 12, color: '#CBD5E1' }}>{c.hostname}</span>
                  <span style={{ fontSize: 11, color: '#475569' }}>({c.ip})</span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Message */}
        <div>
          <p style={labelStyle}>Isi Pesan</p>
          <textarea
            rows={4}
            maxLength={MAX}
            placeholder="Tulis pesan untuk siswa..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            style={{
              width: '100%', resize: 'none', padding: '10px 12px',
              background: '#0F172A', border: '1px solid #334155',
              borderRadius: 8, color: '#F1F5F9', fontSize: 13,
              outline: 'none', transition: 'border-color 0.15s',
              fontFamily: 'inherit',
            }}
            onFocus={(e) => { e.currentTarget.style.borderColor = '#3B82F6' }}
            onBlur={(e) => { e.currentTarget.style.borderColor = '#334155' }}
          />
          <p style={{ textAlign: 'right', fontSize: 11, marginTop: 4, color: text.length >= MAX ? '#EF4444' : '#475569' }}>
            {text.length}/{MAX}
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, padding: '14px 20px', borderTop: '1px solid #334155' }}>
        <button onClick={onClose} style={outlineBtnStyle}>Batal</button>
        <button
          onClick={handleSend}
          disabled={sending || !text.trim() || (!targetAll && selectedIds.size === 0)}
          style={{ ...fullBtnStyle('#3B82F6'), flex: 1, opacity: (sending || !text.trim() || (!targetAll && selectedIds.size === 0)) ? 0.5 : 1 }}
        >
          {sending ? 'Mengirim...' : 'Kirim Pesan'}
        </button>
      </div>
    </ModalShell>
  )
}

function ModalShell({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#1E293B', border: '1px solid #334155', borderRadius: 14, width: '100%', maxWidth: 480, boxShadow: '0 24px 64px rgba(0,0,0,0.7)' }}>
        {children}
      </div>
    </div>
  )
}

function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid #334155', background: '#162032', borderRadius: '14px 14px 0 0' }}>
      <p style={{ fontWeight: 600, fontSize: 14, color: '#F1F5F9' }}>{title}</p>
      <button onClick={onClose} style={{ width: 28, height: 28, borderRadius: 7, background: 'rgba(71,85,105,0.2)', border: '1px solid #334155', color: '#64748B', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>✕</button>
    </div>
  )
}

const labelStyle: React.CSSProperties = { fontSize: 12, fontWeight: 500, color: '#94A3B8', marginBottom: 8 }
const outlineBtnStyle: React.CSSProperties = { flex: 1, padding: '8px', borderRadius: 8, background: 'rgba(71,85,105,0.15)', border: '1px solid #334155', color: '#94A3B8', fontSize: 13, cursor: 'pointer' }
const fullBtnStyle = (accent: string): React.CSSProperties => ({
  padding: '8px', borderRadius: 8,
  background: `${accent}28`, border: `1px solid ${accent}55`,
  color: accent, fontSize: 13, fontWeight: 500, cursor: 'pointer',
})
