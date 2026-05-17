package main

import (
	"fmt"
	"os/exec"
	"strings"
)

// ShowNotification uses osascript to show a native macOS notification.
// Auto-dismissed by Notification Center per system settings.
func ShowNotification(text string) {
	safe := strings.ReplaceAll(text, `"`, `\"`)
	exec.Command("osascript", "-e",
		fmt.Sprintf(`display notification "%s" with title "Pesan dari Guru"`, safe),
	).Run()
}
