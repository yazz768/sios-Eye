<div align="center">

# 👁 sios eye

**Open source classroom monitoring software untuk lab komputer sekolah**

Pantau layar siswa secara real-time, kirim pesan, dan kunci layar —  
semuanya di jaringan LAN lokal, tanpa internet.

[![Release](https://img.shields.io/github/v/release/USERNAME/sioseye?style=flat-square)](https://github.com/USERNAME/sioseye/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey?style=flat-square)](#instalasi)

</div>

---

## Fitur

| Fitur | Deskripsi |
|---|---|
| 📸 **Live Monitoring** | Thumbnail layar semua siswa diperbarui setiap 3 detik |
| 🔍 **Lihat Layar** | Klik tile siswa untuk melihat layar 720p secara real-time |
| 🔒 **Kunci Layar** | Kunci layar satu atau semua siswa dengan overlay FOKUS + countdown |
| 💬 **Kirim Pesan** | Notifikasi teks ke satu, beberapa, atau semua siswa |
| 🖥 **Dashboard** | Aplikasi desktop guru dengan grid responsif, filter, dan pencarian |
| 🌐 **LAN Only** | Berjalan sepenuhnya di jaringan lokal, tanpa internet |
| ⚡ **Ringan** | Server hanya ~50MB RAM untuk 100 siswa |

---

## Arsitektur

```
LAN SEKOLAH
│
├── PC Guru
│   ├── sioseye-server   → Hub komunikasi (WebSocket port 7000, REST port 8080)
│   └── sios eye.app     → Dashboard Teacher App (desktop)
│
├── PC Siswa 1 → sioseye-client + sioseye-overlay
├── PC Siswa 2 → sioseye-client + sioseye-overlay
└── PC Siswa N → ... (hingga 500 perangkat)
```

**Komponen:**
- **Server** (Go) — WebSocket hub + REST API, berjalan di PC guru
- **Client Agent** (Go) — Background agent di PC siswa, kirim screenshot & terima perintah
- **Teacher App** (Tauri + React) — Dashboard desktop untuk guru

---

## Tech Stack

| Komponen | Teknologi |
|---|---|
| Server | Go, gorilla/websocket, gin |
| Client Agent | Go, XShmGetImage / CoreGraphics / Win32 GDI |
| Teacher App | Tauri v2, React 19, TypeScript, TailwindCSS, Zustand |
| Notifikasi Siswa | notify-send (Linux) · osascript (macOS) · PowerShell (Windows) |
| Overlay Kunci | fyne.io (cross-platform) |

---

## Download

Unduh dari halaman **[Releases](https://github.com/USERNAME/sioseye/releases)** sesuai platform:

| File | Platform | Untuk |
|---|---|---|
| `sios-eye_x.x.x_amd64.AppImage` | Linux | Teacher App |
| `sios-eye_x.x.x_x64-setup.exe` | Windows | Teacher App |
| `sios-eye_x.x.x_x64.dmg` | macOS | Teacher App |
| `sioseye-server-linux-amd64.tar.gz` | Linux | Server |
| `sioseye-server-windows-amd64.zip` | Windows | Server |
| `sioseye-client-linux-amd64.tar.gz` | Linux | Agent siswa |
| `sioseye-client-windows-amd64.zip` | Windows | Agent siswa |
| `sioseye-client-macos-*.tar.gz` | macOS Intel/ARM | Agent siswa |

---

## Instalasi

### 1. Server (PC Guru)

**Linux / macOS:**
```bash
tar xzf sioseye-server-linux-amd64.tar.gz
# Edit server-config.yaml jika perlu
./sioseye-server
```

**Windows:**
```batch
# Ekstrak zip, lalu:
sioseye-server-windows-amd64.exe
```

Output yang benar:
```
REST API server listening on http://0.0.0.0:8080/api
WebSocket server listening on ws://0.0.0.0:7000/ws
```

> **Tip:** Catat IP LAN PC guru (contoh: `192.168.1.10`). IP ini diisi di `config.yaml` semua PC siswa.

---

### 2. Teacher App (PC Guru)

- **Linux:** Jalankan `.AppImage` langsung
- **Windows:** Jalankan `.exe` installer, ikuti wizard
- **macOS:** Buka `.dmg`, drag ke Applications

Pertama kali buka, masuk ke **⚙ Settings** dan isi **Server Address** dengan IP + port server (contoh: `192.168.1.10:8080`).

---

### 3. Client Agent (PC Siswa)

**Linux:**
```bash
tar xzf sioseye-client-linux-amd64.tar.gz
# Edit config.yaml: isi server_address dengan IP guru
nano config.yaml

sudo bash install_linux.sh   # install sebagai systemd service
```

**Windows:**
```batch
# Ekstrak zip
# Edit config.yaml: isi server_address dengan IP guru
notepad config.yaml

# Jalankan sebagai Administrator:
install_windows.bat
```

**macOS:**
```bash
tar xzf sioseye-client-macos-intel.tar.gz   # atau arm64
# Edit config.yaml
nano config.yaml

sudo bash install_macos.sh
# Lalu: System Settings → Privacy & Security → Screen Recording → aktifkan sioseye-client
```

**`config.yaml` yang perlu diisi:**
```yaml
server_address: "192.168.1.10:7000"   # ← IP PC guru, port 7000
screenshot_interval: 3                # detik antar screenshot
```

---

## Penggunaan

Setelah semua komponen berjalan:

1. **Buka Teacher App** di PC guru
2. PC siswa yang menjalankan `sioseye-client` akan **otomatis muncul** di dashboard sebagai tile
3. Kontrol yang tersedia:
   - **Klik tile** → lihat layar ukuran penuh (720p)
   - **🔒 ikon gembok** → kunci layar siswa tersebut
   - **💬 ikon chat** → kirim pesan ke siswa tersebut
   - **🔒 Kunci Semua** → kunci seluruh kelas
   - **💬 Pesan ke Semua** → broadcast pesan ke semua siswa
   - **Filter** → tampilkan hanya Online / Terkunci / Offline

---

## Build dari Source

**Prasyarat:**
- Go 1.23+
- Node.js 20+
- Rust (untuk Teacher App)

```bash
git clone https://github.com/USERNAME/sioseye.git
cd sioseye

# Server
cd server && go build -o sioseye-server .

# Client Agent
cd ../client
go build -o sioseye-client .
go build -tags overlay -o sioseye-overlay .

# Teacher App
cd ../teacher
npm install --legacy-peer-deps
npm run tauri dev       # development
npm run tauri build     # production installer
```

**Build client semua platform (dari Linux):**
```bash
cd client
make linux              # → dist/linux/
make windows-agent-only # → dist/windows/ (agent saja, tanpa CGO)
```

---

## Konfigurasi Server

File: `server/server-config.yaml`

```yaml
host: "0.0.0.0"          # interface yang didengarkan
port_ws: 7000             # port WebSocket (client agent)
port_api: 8080            # port REST API (teacher app)
max_clients: 500          # maksimum siswa
screenshot_memory_ttl: 10 # detik sebelum screenshot lama dihapus dari memori
log_level: "info"
```

---

## Catatan Platform

| | Linux | Windows | macOS |
|---|---|---|---|
| Server | ✅ | ✅ | ✅ |
| Teacher App | ✅ | ✅ | ✅ |
| Client Agent | ✅ | ✅ | ✅ * |
| Overlay Kunci | ✅ | ✅ | ✅ |
| Notifikasi | notify-send | PowerShell | osascript |

\* **macOS:** Wajib grant izin **Screen Recording** di System Settings saat pertama kali berjalan.

**Keterbatasan MVP:**
- Overlay lock bisa di-bypass via Task Manager (Windows) atau `kill` (Linux/macOS)
- Tidak ada enkripsi (LAN dianggap trusted network)
- Tidak ada autentikasi client

---

## Lisensi

MIT License — bebas digunakan, dimodifikasi, dan didistribusikan.

---

<div align="center">
Dibuat untuk lab komputer sekolah Indonesia 🇮🇩
</div>
