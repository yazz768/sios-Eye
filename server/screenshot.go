package main

import (
	"sync"
	"time"
)

type Screenshot struct {
	ClientID  string `json:"client_id"`
	ImageB64  string `json:"image_base64"`
	Timestamp int64  `json:"timestamp"`
}

type ScreenshotStore struct {
	mu      sync.RWMutex
	data    map[string]Screenshot
	hires   map[string]Screenshot // 720p on-demand captures
	ttlSecs int
}

func NewScreenshotStore(ttlSecs int) *ScreenshotStore {
	s := &ScreenshotStore{
		data:    make(map[string]Screenshot),
		hires:   make(map[string]Screenshot),
		ttlSecs: ttlSecs,
	}
	go s.cleanupLoop()
	return s
}

func (s *ScreenshotStore) Store(clientID, imageB64 string, timestamp int64) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.data[clientID] = Screenshot{ClientID: clientID, ImageB64: imageB64, Timestamp: timestamp}
}

func (s *ScreenshotStore) GetAll() []Screenshot {
	s.mu.RLock()
	defer s.mu.RUnlock()
	result := make([]Screenshot, 0, len(s.data))
	for _, ss := range s.data {
		result = append(result, ss)
	}
	return result
}

func (s *ScreenshotStore) GetOne(clientID string) (Screenshot, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	ss, ok := s.data[clientID]
	return ss, ok
}

func (s *ScreenshotStore) StoreHiRes(clientID, imageB64 string, timestamp int64) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.hires[clientID] = Screenshot{ClientID: clientID, ImageB64: imageB64, Timestamp: timestamp}
}

func (s *ScreenshotStore) GetHiRes(clientID string) (Screenshot, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	ss, ok := s.hires[clientID]
	return ss, ok
}

func (s *ScreenshotStore) Delete(clientID string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.data, clientID)
	delete(s.hires, clientID)
}

func (s *ScreenshotStore) cleanupLoop() {
	ticker := time.NewTicker(time.Duration(s.ttlSecs) * time.Second)
	defer ticker.Stop()
	for range ticker.C {
		cutoff := time.Now().Unix() - int64(s.ttlSecs)
		s.mu.Lock()
		for id, ss := range s.data {
			if ss.Timestamp < cutoff {
				delete(s.data, id)
			}
		}
		s.mu.Unlock()
	}
}
