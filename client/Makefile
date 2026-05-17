OUT := dist

.PHONY: all linux windows macos clean

all: linux windows macos

# ─── Linux ────────────────────────────────────────────────────────────────────
# Agent: pure Go (no CGO) → can be cross-compiled from any OS.
# Overlay: needs CGO (fyne/GL) → must be built on Linux.
linux:
	mkdir -p $(OUT)/linux
	GOOS=linux GOARCH=amd64 CGO_ENABLED=0 \
		go build -o $(OUT)/linux/sioseye-client .
	GOOS=linux GOARCH=amd64 \
		go build -tags overlay -o $(OUT)/linux/sioseye-overlay .
	@echo "Linux binaries → $(OUT)/linux/"

# ─── Windows ──────────────────────────────────────────────────────────────────
# Agent: pure Go (kbinani/screenshot uses pure-Go Win32 syscalls) → cross-compilable.
# Overlay: needs CGO (fyne/GL) → needs mingw-w64 or build natively on Windows.
#   Install mingw on Arch: pacman -S mingw-w64-gcc
windows:
	mkdir -p $(OUT)/windows
	GOOS=windows GOARCH=amd64 CGO_ENABLED=0 \
		go build -o $(OUT)/windows/sioseye-client.exe .
	CGO_ENABLED=1 CC=x86_64-w64-mingw32-gcc \
	GOOS=windows GOARCH=amd64 \
		go build -tags overlay -o $(OUT)/windows/sioseye-overlay.exe .
	@echo "Windows binaries → $(OUT)/windows/"

# Agent only (no mingw installed):
windows-agent-only:
	mkdir -p $(OUT)/windows
	GOOS=windows GOARCH=amd64 CGO_ENABLED=0 \
		go build -o $(OUT)/windows/sioseye-client.exe .
	@echo "Windows agent → $(OUT)/windows/sioseye-client.exe"
	@echo "NOTE: sioseye-overlay.exe must be built on Windows (needs CGO/fyne)"

# ─── macOS ────────────────────────────────────────────────────────────────────
# Both binaries need CGO (fyne + CoreGraphics) → MUST be built on macOS.
macos:
	mkdir -p $(OUT)/macos
	GOOS=darwin GOARCH=amd64 \
		go build -o $(OUT)/macos/sioseye-client-amd64 .
	GOOS=darwin GOARCH=arm64 \
		go build -o $(OUT)/macos/sioseye-client-arm64 .
	GOOS=darwin GOARCH=amd64 \
		go build -tags overlay -o $(OUT)/macos/sioseye-overlay-amd64 .
	GOOS=darwin GOARCH=arm64 \
		go build -tags overlay -o $(OUT)/macos/sioseye-overlay-arm64 .
	@echo "macOS binaries → $(OUT)/macos/"

# ─── Shortcuts ────────────────────────────────────────────────────────────────
dev:
	go build -o sioseye-client . && go build -tags overlay -o sioseye-overlay .

clean:
	rm -rf $(OUT) sioseye-client sioseye-overlay sioseye-client.exe sioseye-overlay.exe
