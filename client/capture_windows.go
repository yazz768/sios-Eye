package main

import (
	"fmt"
	"image"

	"github.com/kbinani/screenshot"
)

// captureScreen uses Win32 GDI via kbinani/screenshot.
// No portal, no Wayland, no D-Bus — pure BitBlt from the desktop DC.
func captureScreen() (image.Image, error) {
	if n := screenshot.NumActiveDisplays(); n == 0 {
		return nil, fmt.Errorf("no active display found")
	}
	bounds := screenshot.GetDisplayBounds(0)
	return screenshot.CaptureRect(bounds)
}
