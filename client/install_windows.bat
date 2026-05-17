@echo off
:: SiosEye Client — Windows Installer
:: Jalankan sebagai Administrator

setlocal

set INSTALL_DIR=C:\Program Files\SiosEye
set SERVICE_NAME=SiosEyeClient

echo === SiosEye Client Installer ===
echo.

:: Cek apakah dijalankan sebagai Administrator
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo ERROR: Script ini harus dijalankan sebagai Administrator.
    echo Klik kanan pada file ini dan pilih "Run as administrator".
    pause
    exit /b 1
)

:: Buat direktori instalasi
if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"

:: Copy binary ke direktori instalasi
echo Mengcopy binary...
copy /Y sioseye-client.exe "%INSTALL_DIR%\sioseye-client.exe" >nul
copy /Y sioseye-overlay.exe "%INSTALL_DIR%\sioseye-overlay.exe" >nul

:: Copy config jika belum ada
if not exist "%INSTALL_DIR%\config.yaml" (
    copy /Y config.yaml "%INSTALL_DIR%\config.yaml" >nul
    echo Config disalin. Edit "%INSTALL_DIR%\config.yaml" dan isi server_address yang benar.
) else (
    echo Config sudah ada, tidak ditimpa.
)

:: Hapus service lama jika ada
sc query %SERVICE_NAME% >nul 2>&1
if %errorLevel% equ 0 (
    echo Menghapus service lama...
    sc stop %SERVICE_NAME% >nul 2>&1
    sc delete %SERVICE_NAME% >nul 2>&1
    timeout /t 2 /nobreak >nul
)

:: Daftarkan sebagai Windows Service
echo Mendaftarkan Windows Service...
sc create %SERVICE_NAME% ^
    binPath= "\"%INSTALL_DIR%\sioseye-client.exe\" --config \"%INSTALL_DIR%\config.yaml\"" ^
    DisplayName= "SiosEye Client Agent" ^
    Description= "SiosEye classroom monitoring agent" ^
    start= auto ^
    obj= LocalSystem

if %errorLevel% neq 0 (
    echo ERROR: Gagal mendaftarkan service.
    pause
    exit /b 1
)

:: Mulai service
echo Memulai service...
sc start %SERVICE_NAME%

echo.
echo === Instalasi selesai ===
echo Service "%SERVICE_NAME%" berjalan dan akan auto-start saat boot.
echo.
echo Untuk melihat status: sc query %SERVICE_NAME%
echo Untuk berhenti:       sc stop %SERVICE_NAME%
echo Untuk uninstall:      sc stop %SERVICE_NAME% ^&^& sc delete %SERVICE_NAME%
echo.
pause
