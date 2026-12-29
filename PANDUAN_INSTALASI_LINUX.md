# Panduan Instalasi Gemini Desk di Linux

Panduan lengkap untuk menjalankan, memasang, dan mempaketkan **Gemini Desk** sebagai aplikasi desktop Linux (`.AppImage` dan `.deb`).

---

## Prasyarat Sistem

- Distribusi Linux 64-bit: Ubuntu 22.04/24.04, Debian 12, Fedora, Linux Mint, Pop!_OS, Arch Linux, atau openSUSE.
- **Node.js 20+** dan **npm** (jika ingin menjalankan dari source atau melakukan build Electron).
- Dependensi sistem untuk AppImage (khusus Ubuntu 22.04/24.04):

```bash
sudo apt update && sudo apt install -y libfuse2t64 || sudo apt install -y libfuse2
```

---

## 1. Instalasi Paket `.AppImage` (Semua Distro)

Format `.AppImage` tidak memerlukan hak akses root dan dapat dijalankan langsung dari folder mana pun.

```bash
chmod +x Gemini-Desk-*.AppImage
./Gemini-Desk-*.AppImage
```

> **Catatan**: Jika ingin ikon dan pintasan otomatis di menu aplikasi, Anda dapat menggunakan **Gear Lever** (tersedia via Flatpak) atau ikuti bagian *Integrasi Menu `.desktop`* di bawah.

---

## 2. Instalasi Paket `.deb` (Debian / Ubuntu / Mint / Pop!_OS)

Paket `.deb` otomatis mendaftarkan Gemini Desk ke menu aplikasi desktop.

```bash
sudo apt install ./gemini-desk_*_amd64.deb
```

Menjalankan dari terminal:

```bash
gemini-desk
```

Menghapus instalasi:

```bash
sudo apt remove gemini-desk
```

---

## 3. Menjalankan dari Kode Sumber & Build Electron

### Langkah A — Pasang Dependensi

```bash
npm install
npm install -D electron electron-builder
```

### Langkah B — Konfigurasi Environment Server Lokal

Salin `.env.example` menjadi `.env` lalu masukkan `GEMINI_API_KEY` lokal Anda:

```bash
cp .env.example .env
```

### Langkah C — Mode Pengembangan (Server + Jendela Desktop)

Jalankan di dua terminal terpisah:

```bash
# Terminal 1: Jalankan server Express + Vite + API Gemini (port 3000)
npm run dev

# Terminal 2: Jalankan jendela desktop Electron
npm run electron:dev
```

### Langkah D — Build Paket `.AppImage` & `.deb`

```bash
npm run electron:build:linux
```

Hasil paket akan tersimpan di dalam folder **`release/`**:
- `release/Gemini-Desk-0.0.0-x64.AppImage`
- `release/gemini-desk_0.0.0_amd64.deb`

> **Tips**: Anda dapat mengarahkan jendela Electron ke server backend Gemini Desk lokal atau yang sudah di-host dengan menyetel variabel environment `GEMINI_DESK_URL`, contohnya:
> ```bash
> GEMINI_DESK_URL="http://localhost:3000" ./Gemini-Desk-*.AppImage
> ```

---

## 4. Integrasi Menu Aplikasi (`.desktop`) & Autostart

Simpan berkas pintasan berikut agar AppImage tampil rapi di GNOME/KDE launcher:

```bash
mkdir -p ~/.local/share/applications
cat <<'EOF' > ~/.local/share/applications/gemini-desk.desktop
[Desktop Entry]
Name=Gemini Desk
Comment=Aplikasi Gemini AI desktop Linux bergaya Libadwaita
Exec=/path/ke/Gemini-Desk-0.0.0-x64.AppImage %U
Icon=utilities-terminal
Terminal=false
Type=Application
Categories=Utility;Development;
StartupWMClass=Gemini Desk
EOF
update-desktop-database ~/.local/share/applications
```

Untuk mengaktifkan autostart saat login desktop:

```bash
mkdir -p ~/.config/autostart
cp ~/.local/share/applications/gemini-desk.desktop ~/.config/autostart/
```

---

## 5. Shortcut Keyboard

| Shortcut | Fungsi |
| :--- | :--- |
| `Ctrl+N` | Buat percakapan baru |
| `Ctrl+K` | Fokus pencarian riwayat chat |
| `Ctrl+B` | Buka/tutup sidebar |
| `Ctrl+E` | Ekspor percakapan aktif ke Markdown (`.md`) |
| `Ctrl+Shift+D` | Ganti tema Terang / Gelap |
| `Ctrl+,` | Buka Pengaturan Model & Instruksi Sistem |
| `Ctrl+/` | Buka daftar Pintasan Keyboard |
| `Enter` / `Shift+Enter` | Kirim pesan / baris baru |
| `Ctrl+V` | Tempel gambar tangkapan layar ke komposer |
| `Esc` | Tutup dialog atau hentikan streaming |

---

## 6. Troubleshooting Umum di Linux

1. **Error `SUID sandbox helper binary` (Ubuntu 24.04 / Debian 12)**
   ```bash
   ./Gemini-Desk-*.AppImage --no-sandbox
   ```
2. **Tampilan buram pada Wayland / HiDPI**
   ```bash
   ./Gemini-Desk-*.AppImage --enable-features=UseOzonePlatform --ozone-platform=wayland
   ```
3. **Error `dlopen(): error loading libfuse.so.2`**
   ```bash
   ./Gemini-Desk-*.AppImage --appimage-extract-and-run
   ```
4. **Login Google & Sinkronisasi Cloud**
   Pastikan domain atau origin lokal yang Anda gunakan sudah terdaftar pada daftar *Authorized domains* di Firebase Console jika menjalankan salinan mandiri di luar preview AI Studio.
