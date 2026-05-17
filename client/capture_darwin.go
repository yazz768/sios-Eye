package main

import (
	"fmt"
	"image"
	"strings"

	"github.com/kbinani/screenshot"
)

// captureScreen uses CoreGraphics via kbinani/screenshot.
//
// macOS 10.15+ requires Screen Recording permission before the first capture.
// To grant it: System Settings → Privacy & Security → Screen Recording → enable SiosEye.
// After granting, no restart needed — subsequent captures work automatically.
func captureScreen() (image.Image, error) {
	if n := screenshot.NumActiveDisplays(); n == 0 {
		return nil, fmt.Errorf("no active display found")
	}
	img, err := screenshot.CaptureRect(screenshot.GetDisplayBounds(0))
	if err != nil {
		// Surface a clear message when Screen Recording permission is denied.
		if strings.Contains(err.Error(), "authorization") ||
			strings.Contains(err.Error(), "kCGErrorFailure") ||
			strings.Contains(err.Error(), "1000") {
			return nil, fmt.Errorf("screen capture denied — buka System Settings → Privacy & Security → Screen Recording dan aktifkan SiosEye, lalu coba lagi")
		}
		return nil, err
	}
	return img, nil
}
