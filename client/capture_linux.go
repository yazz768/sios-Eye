package main

import (
	"bytes"
	"context"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"os"
	"os/exec"
	"time"

	genshm "github.com/gen2brain/shm"
	"github.com/jezek/xgb"
	xgbshm "github.com/jezek/xgb/shm"
	"github.com/jezek/xgb/xproto"
)

const (
	ipcPrivate = 0
	ipcCreat   = 0o1000
)

func captureScreen() (image.Image, error) {
	if os.Getenv("XDG_SESSION_TYPE") == "wayland" {
		return captureSpectacle()
	}
	return captureXShm()
}

func captureSpectacle() (image.Image, error) {
	f, err := os.CreateTemp("", "sioseye-*.png")
	if err != nil {
		return nil, err
	}
	path := f.Name()
	f.Close()
	defer os.Remove(path)

	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()

	if err := exec.CommandContext(ctx, "spectacle", "-b", "-f", "-n", "-o", path).Run(); err != nil {
		return nil, fmt.Errorf("spectacle: %w", err)
	}

	// Retry read up to 3x — spectacle may still be flushing the file.
	var data []byte
	for i := range 3 {
		data, err = os.ReadFile(path)
		if err == nil && len(data) > 0 {
			break
		}
		if i < 2 {
			time.Sleep(150 * time.Millisecond)
		}
	}
	if err != nil {
		return nil, err
	}
	if len(data) == 0 {
		return nil, fmt.Errorf("spectacle wrote empty file")
	}
	return png.Decode(bytes.NewReader(data))
}

func captureXShm() (image.Image, error) {
	conn, err := xgb.NewConn()
	if err != nil {
		return nil, fmt.Errorf("X11 connect: %w", err)
	}
	defer conn.Close()

	if err := xgbshm.Init(conn); err != nil {
		return nil, fmt.Errorf("MIT-SHM unavailable: %w", err)
	}

	setup := xproto.Setup(conn)
	screen := setup.Roots[0]
	w, h := int(screen.WidthInPixels), int(screen.HeightInPixels)
	size := w * h * 4

	shmID, err := genshm.Get(ipcPrivate, size, ipcCreat|0600)
	if err != nil {
		return nil, fmt.Errorf("shmget: %w", err)
	}
	shmData, err := genshm.At(shmID, 0, 0)
	if err != nil {
		genshm.Rm(shmID)
		return nil, fmt.Errorf("shmat: %w", err)
	}
	defer func() { genshm.Dt(shmData); genshm.Rm(shmID) }()

	seg, err := xgbshm.NewSegId(conn)
	if err != nil {
		return nil, fmt.Errorf("NewSegId: %w", err)
	}
	if err := xgbshm.AttachChecked(conn, seg, uint32(shmID), false).Check(); err != nil {
		return nil, fmt.Errorf("ShmAttach: %w", err)
	}
	defer xgbshm.Detach(conn, seg)

	if _, err = xgbshm.GetImage(conn,
		xproto.Drawable(screen.Root),
		0, 0, uint16(w), uint16(h),
		0xffffffff, byte(xproto.ImageFormatZPixmap),
		seg, 0,
	).Reply(); err != nil {
		return nil, fmt.Errorf("ShmGetImage: %w", err)
	}

	img := image.NewNRGBA(image.Rect(0, 0, w, h))
	for i := 0; i+3 < len(shmData) && (i/4) < w*h; i += 4 {
		px := i / 4
		img.SetNRGBA(px%w, px/w, color.NRGBA{R: shmData[i+2], G: shmData[i+1], B: shmData[i], A: 255})
	}
	return img, nil
}
