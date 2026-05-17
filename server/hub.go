package main

import (
	"encoding/base64"
	"encoding/json"
	"log"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
)

const (
	clientOfflineTimeout = 10 * time.Second
	pingInterval         = 5 * time.Second
	writeWait            = 10 * time.Second
	pongWait             = 60 * time.Second
)

type ClientStatus string

const (
	StatusOnline  ClientStatus = "online"
	StatusLocked  ClientStatus = "locked"
	StatusOffline ClientStatus = "offline"
)

type Client struct {
	ID       string       `json:"id"`
	Hostname string       `json:"hostname"`
	IP       string       `json:"ip"`
	Status   ClientStatus `json:"status"`
	LastSeen time.Time    `json:"last_seen"`

	conn *websocket.Conn
	send chan []byte
	hub  *Hub
}

type Hub struct {
	mu          sync.RWMutex
	clients     map[string]*Client
	teachers    map[*websocket.Conn]bool
	teachersMu  sync.RWMutex
	screenshots *ScreenshotStore

	register   chan *Client
	unregister chan *Client
}

func NewHub(screenshots *ScreenshotStore) *Hub {
	return &Hub{
		clients:     make(map[string]*Client),
		teachers:    make(map[*websocket.Conn]bool),
		screenshots: screenshots,
		register:    make(chan *Client, 64),
		unregister:  make(chan *Client, 64),
	}
}

func (h *Hub) Run() {
	offlineTicker := time.NewTicker(5 * time.Second)
	defer offlineTicker.Stop()

	for {
		select {
		case c := <-h.register:
			h.mu.Lock()
			h.clients[c.ID] = c
			h.mu.Unlock()
			log.Printf("[HUB] Client connected: %s (%s / %s)", c.ID, c.Hostname, c.IP)
			h.broadcastToTeachers(map[string]any{
				"type":   "CLIENT_CONNECTED",
				"client": clientInfo(c),
			})

		case c := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[c.ID]; ok {
				delete(h.clients, c.ID)
				close(c.send)
				h.screenshots.Delete(c.ID)
			}
			h.mu.Unlock()
			log.Printf("[HUB] Client disconnected: %s", c.ID)
			h.broadcastToTeachers(map[string]any{
				"type":      "CLIENT_DISCONNECTED",
				"client_id": c.ID,
			})

		case <-offlineTicker.C:
			cutoff := time.Now().Add(-clientOfflineTimeout)
			h.mu.Lock()
			for _, c := range h.clients {
				if c.Status != StatusOffline && c.LastSeen.Before(cutoff) {
					c.Status = StatusOffline
					h.broadcastToTeachersLocked(map[string]any{
						"type":      "CLIENT_STATUS",
						"client_id": c.ID,
						"status":    StatusOffline,
					})
				}
			}
			h.mu.Unlock()
		}
	}
}

func (h *Hub) HandleClientConn(conn *websocket.Conn, remoteAddr string) {
	c := &Client{
		ID:       uuid.New().String(),
		Status:   StatusOnline,
		LastSeen: time.Now(),
		conn:     conn,
		send:     make(chan []byte, 256),
		hub:      h,
	}

	go c.writePump()

	// Wait for HELLO handshake before registering
	conn.SetReadDeadline(time.Now().Add(15 * time.Second))
	_, msg, err := conn.ReadMessage()
	if err != nil {
		log.Printf("[HUB] Client handshake failed from %s: %v", remoteAddr, err)
		conn.Close()
		return
	}

	var hello struct {
		Type     string `json:"type"`
		Hostname string `json:"hostname"`
		IP       string `json:"ip"`
	}
	if err := json.Unmarshal(msg, &hello); err != nil || hello.Type != "HELLO" {
		log.Printf("[HUB] Invalid HELLO from %s", remoteAddr)
		conn.Close()
		return
	}
	c.Hostname = hello.Hostname
	c.IP = hello.IP
	conn.SetReadDeadline(time.Time{})

	h.register <- c

	defer func() {
		h.unregister <- c
		conn.Close()
	}()

	conn.SetReadLimit(5 * 1024 * 1024) // 5 MB max per message
	conn.SetPongHandler(func(string) error {
		c.LastSeen = time.Now()
		conn.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})

	for {
		conn.SetReadDeadline(time.Now().Add(pongWait))
		mt, data, err := conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("[HUB] Client %s read error: %v", c.ID, err)
			}
			break
		}
		c.LastSeen = time.Now()

		if mt == websocket.BinaryMessage {
			// Raw JPEG binary screenshot
			encoded := base64.StdEncoding.EncodeToString(data)
			h.screenshots.Store(c.ID, encoded, time.Now().Unix())
			continue
		}

		var envelope struct {
			Type      string          `json:"type"`
			Data      string          `json:"data"`
			Timestamp int64           `json:"timestamp"`
			Locked    bool            `json:"locked"`
			Raw       json.RawMessage `json:"-"`
		}
		if err := json.Unmarshal(data, &envelope); err != nil {
			continue
		}

		switch envelope.Type {
		case "SCREENSHOT":
			if envelope.Data != "" {
				h.screenshots.Store(c.ID, envelope.Data, envelope.Timestamp)
			}
		case "SCREENSHOT_HIRES":
			if envelope.Data != "" {
				h.screenshots.StoreHiRes(c.ID, envelope.Data, envelope.Timestamp)
			}
		case "STATUS":
			prev := c.Status
			h.mu.Lock()
			if envelope.Locked {
				c.Status = StatusLocked
			} else {
				c.Status = StatusOnline
			}
			h.mu.Unlock()
			if prev != c.Status {
				h.broadcastToTeachers(map[string]any{
					"type":      "CLIENT_STATUS",
					"client_id": c.ID,
					"status":    c.Status,
					"locked":    envelope.Locked,
				})
			}
		}
	}
}

func (h *Hub) HandleTeacherConn(conn *websocket.Conn) {
	h.teachersMu.Lock()
	h.teachers[conn] = true
	h.teachersMu.Unlock()

	log.Printf("[HUB] Teacher connected from %s", conn.RemoteAddr())

	// Send current client list immediately upon connection
	h.mu.RLock()
	clients := make([]map[string]any, 0, len(h.clients))
	for _, c := range h.clients {
		clients = append(clients, clientInfo(c))
	}
	h.mu.RUnlock()

	data, _ := json.Marshal(map[string]any{"type": "CLIENT_LIST", "clients": clients})
	conn.WriteMessage(websocket.TextMessage, data)

	defer func() {
		h.teachersMu.Lock()
		delete(h.teachers, conn)
		h.teachersMu.Unlock()
		conn.Close()
		log.Printf("[HUB] Teacher disconnected")
	}()

	// Keep connection alive; teacher app drives actions via REST
	conn.SetReadLimit(512)
	for {
		_, _, err := conn.ReadMessage()
		if err != nil {
			break
		}
	}
}

func (h *Hub) SendToClient(clientID string, msg any) bool {
	h.mu.RLock()
	c, ok := h.clients[clientID]
	h.mu.RUnlock()
	if !ok || c.Status == StatusOffline {
		return false
	}
	data, _ := json.Marshal(msg)
	select {
	case c.send <- data:
		return true
	default:
		return false
	}
}

func (h *Hub) GetClients() []map[string]any {
	h.mu.RLock()
	defer h.mu.RUnlock()
	result := make([]map[string]any, 0, len(h.clients))
	for _, c := range h.clients {
		result = append(result, clientInfo(c))
	}
	return result
}

func (h *Hub) GetClientIDs() []string {
	h.mu.RLock()
	defer h.mu.RUnlock()
	ids := make([]string, 0, len(h.clients))
	for id := range h.clients {
		ids = append(ids, id)
	}
	return ids
}

func (h *Hub) SetClientStatus(clientID string, status ClientStatus) {
	h.mu.Lock()
	if c, ok := h.clients[clientID]; ok {
		c.Status = status
	}
	h.mu.Unlock()
}

func (h *Hub) broadcastToTeachers(msg any) {
	data, _ := json.Marshal(msg)
	h.teachersMu.RLock()
	defer h.teachersMu.RUnlock()
	for conn := range h.teachers {
		conn.SetWriteDeadline(time.Now().Add(writeWait))
		conn.WriteMessage(websocket.TextMessage, data)
	}
}

// Called with h.mu held
func (h *Hub) broadcastToTeachersLocked(msg any) {
	data, _ := json.Marshal(msg)
	h.teachersMu.RLock()
	defer h.teachersMu.RUnlock()
	for conn := range h.teachers {
		conn.SetWriteDeadline(time.Now().Add(writeWait))
		conn.WriteMessage(websocket.TextMessage, data)
	}
}

func (c *Client) writePump() {
	ticker := time.NewTicker(pingInterval)
	defer func() {
		ticker.Stop()
		c.conn.Close()
	}()
	for {
		select {
		case msg, ok := <-c.send:
			c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			if err := c.conn.WriteMessage(websocket.TextMessage, msg); err != nil {
				return
			}
		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

func clientInfo(c *Client) map[string]any {
	return map[string]any{
		"id":        c.ID,
		"hostname":  c.Hostname,
		"ip":        c.IP,
		"status":    c.Status,
		"last_seen": c.LastSeen.Unix(),
	}
}
