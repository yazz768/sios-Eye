package main

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

func setupRouter(hub *Hub, screenshots *ScreenshotStore) *gin.Engine {
	gin.SetMode(gin.ReleaseMode)
	r := gin.Default()

	r.Use(func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Content-Type")
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	})

	api := r.Group("/api")

	api.GET("/clients", func(c *gin.Context) {
		c.JSON(http.StatusOK, hub.GetClients())
	})

	api.GET("/screenshots", func(c *gin.Context) {
		c.JSON(http.StatusOK, screenshots.GetAll())
	})

	api.GET("/screenshots/:id", func(c *gin.Context) {
		id := c.Param("id")
		ss, ok := screenshots.GetOne(id)
		if !ok {
			c.JSON(http.StatusNotFound, gin.H{"error": "not found"})
			return
		}
		c.JSON(http.StatusOK, ss)
	})

	// Request an on-demand 720p screenshot from a specific client
	api.POST("/screenshots/:id/request-hires", func(c *gin.Context) {
		id := c.Param("id")
		ok := hub.SendToClient(id, map[string]any{
			"type":   "CAPTURE_REQUEST",
			"width":  1280,
			"height": 720,
		})
		if !ok {
			c.JSON(http.StatusNotFound, gin.H{"error": "client offline"})
			return
		}
		c.JSON(http.StatusAccepted, gin.H{"status": "requested"})
	})

	// Get the latest hires screenshot for a client
	api.GET("/screenshots/:id/hires", func(c *gin.Context) {
		id := c.Param("id")
		ss, ok := screenshots.GetHiRes(id)
		if !ok {
			c.JSON(http.StatusNotFound, gin.H{"error": "not available yet"})
			return
		}
		c.JSON(http.StatusOK, ss)
	})

	api.POST("/message", func(c *gin.Context) {
		var req struct {
			Targets []string `json:"targets" binding:"required"`
			Text    string   `json:"text" binding:"required"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		targets := resolveTargets(hub, req.Targets)
		results := make([]map[string]any, 0, len(targets))
		for _, id := range targets {
			ok := hub.SendToClient(id, map[string]any{
				"type": "MESSAGE",
				"text": req.Text,
				"from": "Guru",
			})
			status := "sent"
			if !ok {
				status = "offline"
			}
			results = append(results, map[string]any{"id": id, "status": status})
		}
		c.JSON(http.StatusOK, gin.H{"results": results})
	})

	api.POST("/lock", func(c *gin.Context) {
		var req struct {
			Targets  []string `json:"targets" binding:"required"`
			Duration int      `json:"duration"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		if req.Duration <= 0 {
			req.Duration = 60
		}

		targets := resolveTargets(hub, req.Targets)
		results := make([]map[string]any, 0, len(targets))
		for _, id := range targets {
			ok := hub.SendToClient(id, map[string]any{
				"type":     "LOCK",
				"duration": req.Duration,
			})
			status := "sent"
			if !ok {
				status = "offline"
			} else {
				hub.SetClientStatus(id, StatusLocked)
			}
			results = append(results, map[string]any{"id": id, "status": status})
		}

		hub.broadcastToTeachers(map[string]any{"type": "BULK_STATUS_UPDATE", "results": results})
		c.JSON(http.StatusOK, gin.H{"results": results})
	})

	api.POST("/unlock", func(c *gin.Context) {
		var req struct {
			Targets []string `json:"targets" binding:"required"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}

		targets := resolveTargets(hub, req.Targets)
		results := make([]map[string]any, 0, len(targets))
		for _, id := range targets {
			ok := hub.SendToClient(id, map[string]any{"type": "UNLOCK"})
			status := "sent"
			if !ok {
				status = "offline"
			} else {
				hub.SetClientStatus(id, StatusOnline)
			}
			results = append(results, map[string]any{"id": id, "status": status})
		}

		hub.broadcastToTeachers(map[string]any{"type": "BULK_STATUS_UPDATE", "results": results})
		c.JSON(http.StatusOK, gin.H{"results": results})
	})

	return r
}

func resolveTargets(hub *Hub, targets []string) []string {
	if len(targets) == 1 && targets[0] == "*" {
		return hub.GetClientIDs()
	}
	return targets
}
