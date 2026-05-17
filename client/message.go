//go:build linux

package main

import "os/exec"

// ShowNotification menampilkan pesan guru menggunakan notify-send (native KDE notification).
// Tidak membutuhkan GUI framework — tidak ada icon portal, tidak ada proses ekstra di taskbar.
func ShowNotification(text string) {
	exec.Command("notify-send",
		"--urgency=normal",
		"--expire-time=15000",
		"--app-name=sios eye",
		"Pesan dari Guru",
		text,
	).Run()
}
