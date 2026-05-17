package main

import (
	"log"
	"os"

	"gopkg.in/yaml.v3"
)

type ClientConfig struct {
	ServerAddress      string `yaml:"server_address"`
	ScreenshotInterval int    `yaml:"screenshot_interval"`
}

func DefaultClientConfig() ClientConfig {
	return ClientConfig{
		ServerAddress:      "192.168.1.1:7000",
		ScreenshotInterval: 3,
	}
}

func LoadClientConfig(path string) ClientConfig {
	cfg := DefaultClientConfig()

	if addr := os.Getenv("SIOSEYE_SERVER"); addr != "" {
		cfg.ServerAddress = addr
	}

	data, err := os.ReadFile(path)
	if err != nil {
		log.Printf("Config not found (%s), using defaults", path)
		return cfg
	}
	if err := yaml.Unmarshal(data, &cfg); err != nil {
		log.Printf("Config parse error: %v, using defaults", err)
	}
	return cfg
}
