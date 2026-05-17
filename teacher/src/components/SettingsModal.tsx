import { useState } from 'react'
import { useClientStore } from '../stores/clientStore'
import { setBaseUrl } from '../api/serverApi'

interface Props { onClose: () => void }

export function SettingsModal({ onClose }: Props) {
  const serverAddress      = useClientStore((s) => s.serverAddress)
  const schoolName         = useClientStore((s) => s.schoolName)
  const screenshotInterval = useClientStore((s) => s.screenshotInterval)
  const setServerAddress   = useClientStore((s) => s.setServerAddress)
  const setSchoolName      = useClientStore((s) => s.setSchoolName)
  const setScreenshotInterval = useClientStore((s) => s.setScreenshotInterval)

  const [addr, setAddr]         = useState(serverAddress)
  const [name, setName]         = useState(schoolName)
  const [interval, setInterval] = useState(screenshotInterval)

  function handleSave() {
    setServerAddress(addr)
    setSchoolName(name)
    setScreenshotInterval(interval)
    setBaseUrl(`http://${addr}`)
    onClose()
  }

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#1E293B', border: '1px solid #334155', borderRadius: 14, width: '100%', maxWidth: 440, boxShadow: '0 24px 64px rgba(0,0,0,0.7)' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid #334155', background: '#162032', borderRadius: '14px 14px 0 0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 30, height: 30, borderRadius: 8, background: 'linear-gradient(135deg, #3B82F6, #6366F1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="15" height="15" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" stroke="white" strokeWidth="2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" stroke="white" strokeWidth="2"/></svg>
            </div>
            <p style={{ fontWeight: 600, fontSize: 14, color: '#F1F5F9' }}>Pengaturan</p>
          </div>
          <button onClick={onClose} style={{ width: 28, height: 28, borderRadius: 7, background: 'rgba(71,85,105,0.2)', border: '1px solid #334155', color: '#64748B', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>✕</button>
        </div>

        {/* Fields */}
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Field label="Nama Sekolah">
            <Input value={name} onChange={setName} placeholder="Nama Sekolah" />
          </Field>

          <Field label="Alamat Server" hint="REST API port (default 8080). WebSocket menggunakan port 7000.">
            <Input value={addr} onChange={setAddr} placeholder="192.168.1.1:8080" mono />
          </Field>

          <Field label="Interval Screenshot" hint="Dalam detik (1–10)">
            <input
              type="number" min={1} max={10}
              value={interval}
              onChange={(e) => setInterval(Number(e.target.value))}
              style={{ ...inputStyle }}
              onFocus={(e) => { e.currentTarget.style.borderColor = '#3B82F6' }}
              onBlur={(e) => { e.currentTarget.style.borderColor = '#334155' }}
            />
          </Field>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 8, padding: '14px 20px', borderTop: '1px solid #334155' }}>
          <button onClick={onClose} style={{ flex: 1, padding: '8px', borderRadius: 8, background: 'rgba(71,85,105,0.15)', border: '1px solid #334155', color: '#94A3B8', fontSize: 13, cursor: 'pointer' }}>
            Batal
          </button>
          <button onClick={handleSave} style={{ flex: 1, padding: '8px', borderRadius: 8, background: 'rgba(59,130,246,0.2)', border: '1px solid rgba(59,130,246,0.4)', color: '#3B82F6', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            Simpan
          </button>
        </div>
      </div>
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '8px 12px',
  background: '#0F172A', border: '1px solid #334155',
  borderRadius: 8, color: '#F1F5F9', fontSize: 13,
  outline: 'none', transition: 'border-color 0.15s',
  fontFamily: 'inherit',
}

function Input({ value, onChange, placeholder, mono }: { value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      style={{ ...inputStyle, fontFamily: mono ? 'monospace' : 'inherit' }}
      onFocus={(e) => { e.currentTarget.style.borderColor = '#3B82F6' }}
      onBlur={(e) => { e.currentTarget.style.borderColor = '#334155' }}
    />
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <p style={{ fontSize: 12, fontWeight: 500, color: '#94A3B8', marginBottom: 7 }}>{label}</p>
      {children}
      {hint && <p style={{ fontSize: 11, color: '#475569', marginTop: 5 }}>{hint}</p>}
    </div>
  )
}
