package main

import (
	"bytes"
	"image"
	"image/jpeg"

	"github.com/nfnt/resize"
)

const (
	thumbWidth   = 320
	thumbHeight  = 180
	jpegQuality  = 60
	hiresWidth   = 1280
	hiresHeight  = 720
	hiresQuality = 85
)

// captureScreen is implemented per-OS in capture_linux.go / capture_windows.go.

func CaptureAndCompress() ([]byte, error) {
	img, err := captureScreen()
	if err != nil {
		return nil, err
	}
	thumb := resize.Resize(thumbWidth, thumbHeight, img, resize.Lanczos3)
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, thumb.(image.Image), &jpeg.Options{Quality: jpegQuality}); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func CaptureHiRes() ([]byte, error) {
	img, err := captureScreen()
	if err != nil {
		return nil, err
	}
	scaled := resize.Resize(hiresWidth, hiresHeight, img, resize.Lanczos3)
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, scaled.(image.Image), &jpeg.Options{Quality: hiresQuality}); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}
