#!/bin/bash
# SiosEye Client — macOS Installer
# Jalankan dengan: sudo bash install_macos.sh

set -e

INSTALL_DIR="/usr/local/bin"
PLIST_DIR="/Library/LaunchDaemons"
PLIST_NAME="id.sioseye.client.plist"
CONFIG_DIR="/etc/sioseye"

echo "=== SiosEye Client Installer (macOS) ==="
echo ""

# Cek apakah dijalankan sebagai root
if [ "$EUID" -ne 0 ]; then
    echo "ERROR: Script ini harus dijalankan sebagai root."
    echo "Jalankan: sudo bash install_macos.sh"
    exit 1
fi

# Remove quarantine attribute (Gatekeeper)
echo "Menghapus Gatekeeper quarantine..."
xattr -rd com.apple.quarantine sioseye-client 2>/dev/null || true
xattr -rd com.apple.quarantine sioseye-overlay 2>/dev/null || true

# Beri execute permission
chmod +x sioseye-client sioseye-overlay

# Copy binary
echo "Mengcopy binary ke $INSTALL_DIR..."
cp sioseye-client "$INSTALL_DIR/sioseye-client"
cp sioseye-overlay "$INSTALL_DIR/sioseye-overlay"

# Copy config
mkdir -p "$CONFIG_DIR"
if [ ! -f "$CONFIG_DIR/config.yaml" ]; then
    cp config.yaml "$CONFIG_DIR/config.yaml"
    echo "Config disalin ke $CONFIG_DIR/config.yaml"
    echo "PENTING: Edit $CONFIG_DIR/config.yaml dan isi server_address yang benar."
else
    echo "Config sudah ada di $CONFIG_DIR/config.yaml, tidak ditimpa."
fi

# Buat launchd plist untuk auto-start
echo "Membuat launchd daemon..."
cat > "$PLIST_DIR/$PLIST_NAME" << EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>id.sioseye.client</string>
    <key>ProgramArguments</key>
    <array>
        <string>/usr/local/bin/sioseye-client</string>
        <string>--config</string>
        <string>/etc/sioseye/config.yaml</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>/var/log/sioseye-client.log</string>
    <key>StandardErrorPath</key>
    <string>/var/log/sioseye-client.log</string>
    <key>EnvironmentVariables</key>
    <dict>
        <key>DISPLAY</key>
        <string>:0</string>
    </dict>
</dict>
</plist>
EOF

# Load daemon
launchctl unload "$PLIST_DIR/$PLIST_NAME" 2>/dev/null || true
launchctl load -w "$PLIST_DIR/$PLIST_NAME"

echo ""
echo "=== Instalasi selesai ==="
echo ""
echo "PENTING — Screen Recording Permission:"
echo "  Buka System Settings → Privacy & Security → Screen Recording"
echo "  Aktifkan 'sioseye-client' agar screenshot bisa diambil."
echo ""
echo "Untuk melihat log:   tail -f /var/log/sioseye-client.log"
echo "Untuk restart:       sudo launchctl stop id.sioseye.client"
echo "Untuk uninstall:     sudo launchctl unload $PLIST_DIR/$PLIST_NAME && sudo rm $PLIST_DIR/$PLIST_NAME"
