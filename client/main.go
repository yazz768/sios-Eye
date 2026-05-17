package main

import (
	"encoding/base64"
	"encoding/json"
	"flag"
	"log"
	"math"
	"net"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/gorilla/websocket"
)

var (
	configPath  = flag.String("config", "config.yaml", "Path to config.yaml")
	mode        = flag.String("mode", "agent", "Run mode: agent|overlay|message")
	overlayDur  = flag.Int("duration", 60, "Lock duration in seconds (overlay mode)")
	messageText = flag.String("text", "", "Message text (message mode)")
)

// overlayProc tracks the running lock overlay subprocess.
var (
	overlayProc *os.Process
	overlayMu   sync.Mutex
)

func main() {
	flag.Parse()

	switch *mode {
	case "overlay":
		RunAsOverlay(*overlayDur)
		return
	case "message":
		ShowNotification(*messageText)
		return
	}

	// --- Agent mode: headless, no GUI framework ---
	cfg := LoadClientConfig(*configPath)
	hostname, _ := os.Hostname()
	localIP := getLocalIP()

	var backoff float64 = 1
	for {
		err := connectAndRun(cfg, hostname, localIP)
		if err != nil {
			log.Printf("[AGENT] Disconnected: %v. Reconnecting in %.0fs...", err, backoff)
		}
		time.Sleep(time.Duration(backoff) * time.Second)
		backoff = math.Min(backoff*2, 30)
	}
}

type wsMsg struct {
	Type     string `json:"type"`
	Text     string `json:"text,omitempty"`
	Duration int    `json:"duration,omitempty"`
}

func connectAndRun(cfg ClientConfig, hostname, localIP string) error {
	u := url.URL{Scheme: "ws", Host: cfg.ServerAddress, Path: "/ws", RawQuery: "type=client"}
	log.Printf("[AGENT] Connecting to %s", u.String())

	conn, _, err := websocket.DefaultDialer.Dial(u.String(), nil)
	if err != nil {
		return err
	}
	defer conn.Close()

	hello, _ := json.Marshal(map[string]any{
		"type":     "HELLO",
		"hostname": hostname,
		"ip":       localIP,
	})
	if err := conn.WriteMessage(websocket.TextMessage, hello); err != nil {
		return err
	}
	log.Printf("[AGENT] Connected as %s (%s)", hostname, localIP)

	stop := make(chan struct{})
	go screenshotLoop(conn, cfg.ScreenshotInterval, stop)
	defer close(stop)

	for {
		_, raw, err := conn.ReadMessage()
		if err != nil {
			return err
		}

		var msg wsMsg
		if err := json.Unmarshal(raw, &msg); err != nil {
			continue
		}

		switch msg.Type {
		case "LOCK":
			dur := msg.Duration
			if dur <= 0 {
				dur = 60
			}
			go spawnOverlay(dur)

		case "UNLOCK":
			go killOverlay()

		case "MESSAGE":
			go ShowNotification(msg.Text)

		case "CAPTURE_REQUEST":
			go func() {
				data, err := CaptureHiRes()
				if err != nil || data == nil {
					log.Printf("[AGENT] HiRes capture error: %v", err)
					return
				}
				encoded := base64.StdEncoding.EncodeToString(data)
				reply, _ := json.Marshal(map[string]any{
					"type":      "SCREENSHOT_HIRES",
					"data":      encoded,
					"timestamp": time.Now().Unix(),
				})
				conn.SetWriteDeadline(time.Now().Add(15 * time.Second))
				conn.WriteMessage(websocket.TextMessage, reply)
			}()

		case "PING":
			conn.WriteMessage(websocket.TextMessage, []byte(`{"type":"PONG"}`))
		}
	}
}

// spawnOverlay starts sioseye-overlay as a separate subprocess.
// sioseye-overlay is built with -tags overlay and contains fyne — completely
// isolated from the agent binary so fyne init() never runs in agent mode.
func spawnOverlay(duration int) {
	overlayMu.Lock()
	defer overlayMu.Unlock()

	if overlayProc != nil {
		overlayProc.Signal(syscall.SIGTERM)
		time.Sleep(100 * time.Millisecond)
		overlayProc.Kill()
		overlayProc = nil
	}

	bin := findOverlayBinary()
	log.Printf("[AGENT] Spawning overlay: %s --mode overlay --duration %d", bin, duration)
	cmd := exec.Command(bin, "--mode", "overlay", "--duration", strconv.Itoa(duration))
	cmd.Env = envWithoutWayland()
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if err := cmd.Start(); err != nil {
		log.Printf("[AGENT] Failed to start overlay (%s): %v", bin, err)
		return
	}
	overlayProc = cmd.Process
	go func() {
		cmd.Wait()
		overlayMu.Lock()
		if overlayProc == cmd.Process {
			overlayProc = nil
		}
		overlayMu.Unlock()
	}()
	log.Printf("[AGENT] Overlay started (pid %d, duration %ds)", overlayProc.Pid, duration)
}

// envWithoutWayland returns os.Environ() with WAYLAND_DISPLAY stripped,
// so the overlay subprocess (fyne) uses X11 instead of Wayland.
func envWithoutWayland() []string {
	orig := os.Environ()
	out := make([]string, 0, len(orig))
	for _, e := range orig {
		if !strings.HasPrefix(e, "WAYLAND_DISPLAY=") {
			out = append(out, e)
		}
	}
	return out
}

// findOverlayBinary looks for sioseye-overlay in:
// 1. Same directory as the running binary (production)
// 2. Current working directory (go run . during development)
// 3. PATH as last resort
func findOverlayBinary() string {
	names := []string{"sioseye-overlay", "sioseye-overlay.exe"}

	dirs := []string{}
	if exe, err := os.Executable(); err == nil {
		dirs = append(dirs, filepath.Dir(exe))
	}
	if cwd, err := os.Getwd(); err == nil {
		dirs = append(dirs, cwd)
	}

	for _, dir := range dirs {
		for _, name := range names {
			candidate := filepath.Join(dir, name)
			if _, err := os.Stat(candidate); err == nil {
				return candidate
			}
		}
	}
	return "sioseye-overlay"
}

// killOverlay terminates the lock overlay subprocess on UNLOCK.
func killOverlay() {
	overlayMu.Lock()
	defer overlayMu.Unlock()
	if overlayProc == nil {
		return
	}
	overlayProc.Signal(syscall.SIGTERM)
	time.Sleep(150 * time.Millisecond)
	overlayProc.Kill()
	overlayProc = nil
	log.Printf("[AGENT] Overlay killed (UNLOCK)")
}

func screenshotLoop(conn *websocket.Conn, intervalSecs int, stop <-chan struct{}) {
	ticker := time.NewTicker(time.Duration(intervalSecs) * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-stop:
			return
		case <-ticker.C:
			data, err := CaptureAndCompress()
			if err != nil {
				log.Printf("[AGENT] Capture error: %v", err)
				continue
			}
			if data == nil {
				continue
			}
			conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := conn.WriteMessage(websocket.BinaryMessage, data); err != nil {
				log.Printf("[AGENT] Screenshot send error: %v", err)
				return
			}
		}
	}
}

func getLocalIP() string {
	addrs, err := net.InterfaceAddrs()
	if err != nil {
		return "unknown"
	}
	for _, addr := range addrs {
		if ipnet, ok := addr.(*net.IPNet); ok && !ipnet.IP.IsLoopback() {
			if ipnet.IP.To4() != nil {
				return ipnet.IP.String()
			}
		}
	}
	return "unknown"
}
