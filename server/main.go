package main

import (
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin:     func(r *http.Request) bool { return true },
}

func main() {
	cfg := LoadConfig("server-config.yaml")

	screenshots := NewScreenshotStore(cfg.ScreenshotMemoryTTL)
	hub := NewHub(screenshots)
	go hub.Run()

	// WebSocket server on port_ws
	wsAddr := fmt.Sprintf("%s:%d", cfg.Host, cfg.PortWS)
	wsMux := http.NewServeMux()
	wsMux.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		connType := r.URL.Query().Get("type")
		conn, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			log.Printf("WebSocket upgrade error: %v", err)
			return
		}
		switch connType {
		case "teacher":
			go hub.HandleTeacherConn(conn)
		default:
			go hub.HandleClientConn(conn, r.RemoteAddr)
		}
	})

	go func() {
		log.Printf("WebSocket server listening on ws://%s/ws", wsAddr)
		srv := &http.Server{
			Addr:         wsAddr,
			Handler:      wsMux,
			ReadTimeout:  time.Minute,
			WriteTimeout: time.Minute,
		}
		if err := srv.ListenAndServe(); err != nil {
			log.Fatalf("WebSocket server error: %v", err)
		}
	}()

	// REST API server on port_api
	router := setupRouter(hub, screenshots)
	apiAddr := fmt.Sprintf("%s:%d", cfg.Host, cfg.PortAPI)
	log.Printf("REST API server listening on http://%s/api", apiAddr)
	if err := router.Run(apiAddr); err != nil {
		log.Fatalf("REST API server error: %v", err)
	}
}
