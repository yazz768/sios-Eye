#!/bin/bash
# sios eye Client — Linux Installer
# Jalankan dengan: sudo bash install_linux.sh

set -e

INSTALL_DIR="/usr/local/bin"
CONFIG_DIR="/etc/sioseye"
SERVICE_FILE="/etc/systemd/system/sioseye-client.service"

echo "=== sios eye Client Installer (Linux) ==="
echo ""

if [ "$EUID" -ne 0 ]; then
    echo "ERROR: Jalankan sebagai root: sudo bash install_linux.sh"
    exit 1
fi

# Copy binaries
chmod +x sioseye-client sioseye-overlay
cp sioseye-client "$INSTALL_DIR/sioseye-client"
cp sioseye-overlay "$INSTALL_DIR/sioseye-overlay"
echo "Binary diinstall ke $INSTALL_DIR/"

# Copy config
mkdir -p "$CONFIG_DIR"
if [ ! -f "$CONFIG_DIR/config.yaml" ]; then
    cp config.yaml "$CONFIG_DIR/config.yaml"
    echo "Config disalin ke $CONFIG_DIR/config.yaml"
    echo "PENTING: Edit $CONFIG_DIR/config.yaml dan isi server_address yang benar."
else
    echo "Config sudah ada di $CONFIG_DIR/config.yaml, tidak ditimpa."
fi

# Install systemd service
cat > "$SERVICE_FILE" << 'UNIT'
[Unit]
Description=sios eye Client Agent
After=network.target graphical-session.target

[Service]
Type=simple
ExecStart=/usr/local/bin/sioseye-client --config /etc/sioseye/config.yaml
Restart=on-failure
RestartSec=5
Environment=DISPLAY=:0
Environment=XAUTHORITY=/home/%u/.Xauthority

[Install]
WantedBy=graphical-session.target
UNIT

systemctl daemon-reload
systemctl enable sioseye-client
systemctl start sioseye-client || true

echo ""
echo "=== Instalasi selesai ==="
echo ""
echo "Perintah berguna:"
echo "  sudo systemctl status sioseye-client    → cek status"
echo "  sudo systemctl restart sioseye-client   → restart"
echo "  sudo journalctl -u sioseye-client -f    → lihat log"
echo "  sudo systemctl disable sioseye-client   → uninstall service"
