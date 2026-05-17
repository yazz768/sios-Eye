package main

import (
	"log"
	"os"

	"gopkg.in/yaml.v3"
)

type ServerConfig struct {
	Host                string `yaml:"host"`
	PortWS              int    `yaml:"port_ws"`
	PortAPI             int    `yaml:"port_api"`
	MaxClients          int    `yaml:"max_clients"`
	ScreenshotMemoryTTL int    `yaml:"screenshot_memory_ttl"`
	LogLevel            string `yaml:"log_level"`
}

func DefaultConfig() ServerConfig {
	return ServerConfig{
		Host:                "0.0.0.0",
		PortWS:              7000,
		PortAPI:             7001,
		MaxClients:          500,
		ScreenshotMemoryTTL: 10,
		LogLevel:            "info",
	}
}

func LoadConfig(path string) ServerConfig {
	cfg := DefaultConfig()
	data, err := os.ReadFile(path)
	if err != nil {
		log.Printf("Config file not found (%s), using defaults", path)
		return cfg
	}
	if err := yaml.Unmarshal(data, &cfg); err != nil {
		log.Printf("Failed to parse config: %v, using defaults", err)
		return cfg
	}
	return cfg
}
