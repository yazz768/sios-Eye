package main

import (
	"fmt"
	"os/exec"
	"strings"
)

// ShowNotification shows a Windows balloon tip via PowerShell (auto-dismiss 15s).
// Runs as a detached background process — does not block the agent loop.
func ShowNotification(text string) {
	safe := strings.NewReplacer(`"`, `\"`, "`", "'", "$", "").Replace(text)
	ps := fmt.Sprintf(`
Add-Type -AssemblyName System.Windows.Forms
$n = New-Object System.Windows.Forms.NotifyIcon
$n.Icon = [System.Drawing.SystemIcons]::Information
$n.Visible = $true
$n.ShowBalloonTip(15000, "Pesan dari Guru", "%s", "Info")
Start-Sleep -Seconds 16
$n.Visible = $false
$n.Dispose()`, safe)

	exec.Command("powershell",
		"-ExecutionPolicy", "Bypass",
		"-WindowStyle", "Hidden",
		"-NonInteractive",
		"-Command", ps,
	).Start()
}
