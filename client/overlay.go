//go:build overlay

package main

import (
	"fmt"
	"image/color"
	"os"
	"os/signal"
	"syscall"
	"time"

	"fyne.io/fyne/v2"
	fyneapp "fyne.io/fyne/v2/app"
	"fyne.io/fyne/v2/canvas"
	"fyne.io/fyne/v2/container"
	"fyne.io/fyne/v2/widget"
)

// RunAsOverlay runs the fullscreen lock overlay as a standalone process.
// Called when this binary is invoked with --mode overlay.
// Exits when countdown reaches 0 or SIGTERM is received (sent by parent on UNLOCK).
func RunAsOverlay(duration int) {
	a := fyneapp.New()

	w := a.NewWindow("sios eye — Terkunci")
	w.SetFullScreen(true)
	w.SetCloseIntercept(func() {}) // siswa tidak bisa menutup window

	bg := canvas.NewRectangle(color.NRGBA{R: 0, G: 0, B: 0, A: 242})

	lockIcon := canvas.NewText("🔒 FOKUS 🔒", color.White)
	lockIcon.TextSize = 48
	lockIcon.Alignment = fyne.TextAlignCenter
	lockIcon.TextStyle = fyne.TextStyle{Bold: true}

	subtitle := canvas.NewText("Kamu sedang dikunci oleh guru.", color.NRGBA{R: 180, G: 180, B: 180, A: 255})
	subtitle.TextSize = 18
	subtitle.Alignment = fyne.TextAlignCenter

	remaining := duration
	countdownLabel := widget.NewLabel(formatCountdown(remaining))
	countdownLabel.Alignment = fyne.TextAlignCenter
	countdownLabel.TextStyle = fyne.TextStyle{Bold: true, Monospace: true}

	hint := canvas.NewText("Layar akan terbuka otomatis saat countdown selesai.", color.NRGBA{R: 150, G: 150, B: 150, A: 255})
	hint.TextSize = 14
	hint.Alignment = fyne.TextAlignCenter

	content := container.NewCenter(
		container.NewVBox(lockIcon, widget.NewSeparator(), subtitle, countdownLabel, hint),
	)
	w.SetContent(container.NewStack(bg, content))

	// SIGTERM = parent agent mengirim UNLOCK
	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, syscall.SIGTERM, syscall.SIGINT)

	ticker := time.NewTicker(time.Second)
	go func() {
		defer ticker.Stop()
		for {
			select {
			case <-sigCh:
				a.Quit()
				return
			case <-ticker.C:
				remaining--
				countdownLabel.SetText(formatCountdown(remaining))
				if remaining <= 0 {
					a.Quit()
					return
				}
			}
		}
	}()

	w.Show()
	a.Run()
}

func formatCountdown(secs int) string {
	if secs < 0 {
		secs = 0
	}
	return fmt.Sprintf("[ %02d : %02d ]", secs/60, secs%60)
}
