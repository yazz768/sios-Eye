//go:build !overlay

package main

import "log"

// RunAsOverlay is a stub in agent builds.
// The real implementation lives in overlay.go, compiled only with -tags overlay.
func RunAsOverlay(duration int) {
	log.Printf("[OVERLAY] Binary ini tidak punya overlay support. Gunakan sioseye-overlay binary.")
}
