import React, { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { Conversation, GeminiModelId, ThinkingLevel } from '../types';
import {
  DEFAULT_SYSTEM_INSTRUCTION,
  KEYBOARD_SHORTCUTS,
  MAX_SYSTEM_INSTRUCTION_LENGTH,
  MAX_TITLE_LENGTH,
  MODEL_OPTIONS,
  THINKING_LEVEL_OPTIONS,
} from '../lib/constants';

function ModalShell({
  title,
  subtitle,
  maxWidth = 'max-w-lg',
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  maxWidth?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} max-h-[86vh] flex flex-col rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#2A2A2C] text-[#1F2024] dark:text-[#F2F2F4] shadow-xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-4 px-5 py-3.5 border-b border-black/[0.08] dark:border-white/[0.09]">
          <div className="min-w-0">
            <h2 className="text-[15.5px] font-semibold tracking-tight truncate">{title}</h2>
            {subtitle && (
              <p className="text-[12.5px] text-[#5E6068] dark:text-[#A8ABB2] truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5E6068] dark:text-[#A8ABB2] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] hover:text-[#1F2024] dark:hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

function CommandSnippet({ label, code }: { label?: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F5F7] dark:bg-[#17181B] overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-black/[0.06] dark:border-white/[0.08] bg-[#ECEEF1] dark:bg-[#202124]">
        <span className="font-mono text-[11.5px] text-[#5E6068] dark:text-[#A8ABB2]">
          {label || 'bash'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11.5px] font-medium text-[#1F2024] dark:text-[#F2F2F4] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] whitespace-nowrap shrink-0"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-[#1C6B48] dark:text-[#8FF0A4]" />
              <span>Disalin</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Salin</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto font-mono text-[12.5px] leading-[1.6] text-[#1F2024] dark:text-[#E6EDF3]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function SettingsDialog({
  model,
  thinkingLevel,
  systemInstruction,
  onSave,
  onClose,
}: {
  model: GeminiModelId;
  thinkingLevel: ThinkingLevel;
  systemInstruction: string;
  onSave: (opts: {
    model: GeminiModelId;
    thinkingLevel: ThinkingLevel;
    systemInstruction: string;
    applyAsDefault: boolean;
  }) => void;
  onClose: () => void;
}) {
  const [selectedModel, setSelectedModel] = useState<GeminiModelId>(model);
  const [selectedThinking, setSelectedThinking] = useState<ThinkingLevel>(thinkingLevel);
  const [instruction, setInstruction] = useState(systemInstruction);
  const [applyAsDefault, setApplyAsDefault] = useState(true);

  const presets = [
    {
      label: 'Standar Indonesia',
      text: DEFAULT_SYSTEM_INSTRUCTION,
    },
    {
      label: 'Linux SysAdmin',
      text: 'Anda adalah teknisi Linux senior. Fokus pada perintah terminal yang aman, diagnosis sistem systemd/journalctl, efisiensi sumber daya, dan penjelasan singkat dengan blok kode siap salin.',
    },
    {
      label: 'Ringkas & Padat',
      text: 'Berikan jawaban sesingkat mungkin dalam poin-poin Markdown yang jelas tanpa basa-basi pembuka atau penutup.',
    },
  ];

  return (
    <ModalShell
      title="Pengaturan Model & Sistem"
      subtitle="Atur perilaku Gemini untuk percakapan aktif"
      maxWidth="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Model selection */}
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold">Model Gemini</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {MODEL_OPTIONS.map((opt) => {
              const active = selectedModel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedModel(opt.id)}
                  className={`text-left p-3 rounded-lg border transition-colors ${
                    active
                      ? 'border-[#3584E4] dark:border-[#62A0EA] bg-[#3584E4]/[0.08] dark:bg-[#62A0EA]/[0.14]'
                      : 'border-black/[0.09] dark:border-white/[0.1] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="text-[13.5px] font-semibold">{opt.label}</div>
                  <div className="text-[11.5px] font-mono text-[#5E6068] dark:text-[#9CA0A9] mt-0.5">
                    {opt.id}
                  </div>
                  <p className="text-[12px] text-[#5E6068] dark:text-[#A8ABB2] mt-1.5 leading-snug">
                    {opt.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Thinking level */}
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold">Tingkat Penalaran</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-lg bg-black/[0.05] dark:bg-white/[0.06]">
            {THINKING_LEVEL_OPTIONS.map((opt) => {
              const active = selectedThinking === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedThinking(opt.id)}
                  className={`py-1.5 px-2.5 rounded-md text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-[#3A3B40] text-[#1F2024] dark:text-white shadow-xs'
                      : 'text-[#5E6068] dark:text-[#A8ABB2] hover:text-[#1F2024] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="text-[12px] text-[#5E6068] dark:text-[#A8ABB2]">
            {THINKING_LEVEL_OPTIONS.find((t) => t.id === selectedThinking)?.description}
          </p>
        </section>

        {/* System instruction */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold">Instruksi Sistem</h3>
            <span className="text-[11.5px] text-[#5E6068] dark:text-[#9CA0A9] tabular-nums">
              {instruction.length}/{MAX_SYSTEM_INSTRUCTION_LENGTH}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setInstruction(preset.text)}
                className="px-2.5 py-1 rounded-md text-[12px] border border-black/[0.09] dark:border-white/[0.1] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <textarea
            value={instruction}
            onChange={(e) => setInstruction(e.target.value.slice(0, MAX_SYSTEM_INSTRUCTION_LENGTH))}
            rows={4}
            placeholder="Contoh: Selalu jawab dengan format daftar ringkas dan contoh kode Python..."
            className="w-full rounded-lg border border-black/[0.1] dark:border-white/[0.12] bg-[#FAFAFA] dark:bg-[#1E1E1E] px-3 py-2 text-[13.5px] leading-relaxed focus:outline-none focus:border-[#3584E4] dark:focus:border-[#62A0EA]"
          />
        </section>

        <label className="flex items-center gap-2.5 text-[13px] text-[#3F4248] dark:text-[#D0D3DA] select-none cursor-pointer">
          <input
            type="checkbox"
            checked={applyAsDefault}
            onChange={(e) => setApplyAsDefault(e.target.checked)}
            className="accent-[#3584E4] dark:accent-[#62A0EA] w-4 h-4 rounded"
          />
          <span>Jadikan pengaturan bawaan untuk percakapan baru</span>
        </label>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/[0.07] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-[13px] font-medium border border-black/[0.1] dark:border-white/[0.12] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() =>
              onSave({
                model: selectedModel,
                thinkingLevel: selectedThinking,
                systemInstruction: instruction.trim(),
                applyAsDefault,
              })
            }
            className="px-4 py-2 rounded-lg text-[13px] font-medium bg-[#3584E4] hover:bg-[#1C71D8] dark:bg-[#62A0EA] dark:hover:bg-[#78B0F0] text-white dark:text-[#111318] transition-colors"
          >
            Simpan Pengaturan
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <ModalShell
      title="Pintasan Keyboard"
      subtitle="Navigasi cepat tanpa meninggalkan papan ketik"
      maxWidth="max-w-lg"
      onClose={onClose}
    >
      <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
        {KEYBOARD_SHORTCUTS.map((item) => (
          <div
            key={`${item.scope}-${item.action}`}
            className="py-2.5 flex items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <p className="text-[13.5px] font-medium text-[#1F2024] dark:text-[#F2F2F4]">
                {item.action}
              </p>
              <p className="text-[11.5px] text-[#5E6068] dark:text-[#9CA0A9]">{item.scope}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {item.keys.map((k) => (
                <kbd
                  key={k}
                  className="font-mono text-[11.5px] font-medium px-2 py-0.5 rounded-md border border-black/[0.12] dark:border-white/[0.15] bg-[#F2F2F4] dark:bg-[#1E1E20] text-[#1F2024] dark:text-[#F2F2F4] tabular-nums"
                >
                  {k}
                </kbd>
              ))}
            </div>
          </div>
        ))}
      </div>
    </ModalShell>
  );
}

export function LinuxGuideDialog({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'appimage' | 'deb' | 'build' | 'desktop' | 'trouble'>('appimage');

  const tabs: Array<{ id: typeof tab; label: string }> = [
    { id: 'appimage', label: 'AppImage' },
    { id: 'deb', label: 'Debian / Ubuntu (.deb)' },
    { id: 'build', label: 'Build dari Source' },
    { id: 'desktop', label: 'Menu & Autostart' },
    { id: 'trouble', label: 'Troubleshooting' },
  ];

  return (
    <ModalShell
      title="Panduan Instalasi Linux"
      subtitle="Langkah lengkap menjalankan dan mempaketkan Gemini Desk dengan Electron"
      maxWidth="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-black/[0.05] dark:bg-white/[0.06]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-white dark:bg-[#3A3B40] text-[#1F2024] dark:text-white shadow-xs'
                  : 'text-[#5E6068] dark:text-[#A8ABB2] hover:text-[#1F2024] dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'appimage' && (
          <div className="space-y-3.5 text-[13.5px] leading-relaxed text-[#2C2E33] dark:text-[#DCDEE4]">
            <p>
              Format <strong>.AppImage</strong> berjalan di hampir semua distro Linux (Ubuntu, Fedora,
              Arch, Linux Mint, Pop!_OS, openSUSE) tanpa perlu hak akses root.
            </p>
            <ol className="list-decimal pl-5 space-y-2">
              <li>Pastikan dependensi FUSE tersedia jika menggunakan Ubuntu 22.04/24.04.</li>
              <li>Beri izin eksekusi pada berkas hasil build di folder <code className="font-mono text-[12.5px]">release/</code>.</li>
              <li>Jalankan langsung aplikasi dari terminal atau file manager.</li>
            </ol>
            <CommandSnippet
              label="Ubuntu 22.04 / 24.04 (libfuse2)"
              code={`sudo apt update && sudo apt install -y libfuse2t64 || sudo apt install -y libfuse2`}
            />
            <CommandSnippet
              label="Beri izin & jalankan AppImage"
              code={`chmod +x Gemini-Desk-*.AppImage\n./Gemini-Desk-*.AppImage`}
            />
            <p className="text-[12.5px] text-[#5E6068] dark:text-[#9CA0A9]">
              Tip: Untuk mengintegrasikan AppImage ke menu aplikasi secara otomatis, Anda dapat
              menggunakan aplikasi gratis seperti <strong>Gear Lever</strong> (Flatpak) atau membuat
              berkas <code className="font-mono">.desktop</code> di tab Menu &amp; Autostart.
            </p>
          </div>
        )}

        {tab === 'deb' && (
          <div className="space-y-3.5 text-[13.5px] leading-relaxed text-[#2C2E33] dark:text-[#DCDEE4]">
            <p>
              Untuk distro berbasis Debian/Ubuntu (Linux Mint, Pop!_OS, Zorin, Elementary), paket{' '}
              <strong>.deb</strong> otomatis menambahkan ikon dan pintasan ke menu aplikasi sistem.
            </p>
            <CommandSnippet
              label="Instal paket .deb"
              code={`sudo apt install ./gemini-desk_*_amd64.deb`}
            />
            <CommandSnippet
              label="Jalankan atau hapus paket"
              code={`# Jalankan dari terminal\ngemini-desk\n\n# Hapus instalasi jika diperlukan\nsudo apt remove gemini-desk`}
            />
          </div>
        )}

        {tab === 'build' && (
          <div className="space-y-3.5 text-[13.5px] leading-relaxed text-[#2C2E33] dark:text-[#DCDEE4]">
            <p>
              Konfigurasi Electron siap pakai sudah tersedia di direktori{' '}
              <code className="font-mono text-[12.5px]">electron/</code> beserta berkas panduan
              offline <code className="font-mono text-[12.5px]">PANDUAN_INSTALASI_LINUX.md</code>.
            </p>
            <CommandSnippet
              label="1. Siapkan Node.js 20+ & dependensi"
              code={`npm install\nnpm install -D electron electron-builder`}
            />
            <CommandSnippet
              label="2. Siapkan environment lokal (.env)"
              code={`cp .env.example .env\n# Isi GEMINI_API_KEY di berkas .env lokal Anda`}
            />
            <CommandSnippet
              label="3. Jalankan mode pengembangan Electron"
              code={`# Terminal 1: jalankan server web + API Gemini\nnpm run dev\n\n# Terminal 2: buka jendela desktop Electron\nnpm run electron:dev`}
            />
            <CommandSnippet
              label="4. Build paket Linux (.AppImage & .deb)"
              code={`npm run electron:build:linux`}
            />
            <p className="text-[12.5px] text-[#5E6068] dark:text-[#9CA0A9]">
              Hasil paket desktop akan tersimpan di folder <code className="font-mono">release/</code>.
              Untuk distribusi lokal, skrip <code className="font-mono">electron/main.cjs</code>{' '}
              otomatis memeriksa server backend lokal pada port 3000.
            </p>
          </div>
        )}

        {tab === 'desktop' && (
          <div className="space-y-3.5 text-[13.5px] leading-relaxed text-[#2C2E33] dark:text-[#DCDEE4]">
            <p>
              Agar <strong>AppImage</strong> muncul di daftar aplikasi GNOME/KDE, simpan berkas{' '}
              <code className="font-mono text-[12.5px]">.desktop</code> berikut:
            </p>
            <CommandSnippet
              label="~/.local/share/applications/gemini-desk.desktop"
              code={`mkdir -p ~/.local/share/applications\ncat <<'EOF' > ~/.local/share/applications/gemini-desk.desktop\n[Desktop Entry]\nName=Gemini Desk\nComment=Aplikasi Gemini AI desktop Linux bergaya Libadwaita\nExec=/path/ke/Gemini-Desk.AppImage %U\nIcon=utilities-terminal\nTerminal=false\nType=Application\nCategories=Utility;Development;\nStartupWMClass=Gemini Desk\nEOF\nupdate-desktop-database ~/.local/share/applications`}
            />
            <CommandSnippet
              label="Opsional: Autostart saat login desktop"
              code={`mkdir -p ~/.config/autostart\ncp ~/.local/share/applications/gemini-desk.desktop ~/.config/autostart/`}
            />
          </div>
        )}

        {tab === 'trouble' && (
          <div className="space-y-3.5 text-[13.5px] leading-relaxed text-[#2C2E33] dark:text-[#DCDEE4]">
            <div className="space-y-1">
              <h4 className="font-semibold text-[#1F2024] dark:text-[#F2F2F4]">
                1. Error sandbox di Ubuntu 24.04 / Debian 12
              </h4>
              <p className="text-[12.5px] text-[#5E6068] dark:text-[#A8ABB2]">
                Jika muncul pesan <em>SUID sandbox helper binary</em>, jalankan sementara dengan flag{' '}
                <code className="font-mono">--no-sandbox</code>:
              </p>
              <CommandSnippet code={`./Gemini-Desk-*.AppImage --no-sandbox`} />
            </div>

            <div className="space-y-1">
              <h4 className="font-semibold text-[#1F2024] dark:text-[#F2F2F4]">
                2. Tampilan buram atau scaling di Wayland
              </h4>
              <p className="text-[12.5px] text-[#5E6068] dark:text-[#A8ABB2]">
                Aktifkan backend Ozone Wayland asli agar font tajam pada layar HiDPI:
              </p>
              <CommandSnippet
                code={`./Gemini-Desk-*.AppImage --enable-features=UseOzonePlatform --ozone-platform=wayland`}
              />
            </div>

            <div className="space-y-1">
              <h4 className="font-semibold text-[#1F2024] dark:text-[#F2F2F4]">
                3. Error AppImage &quot;dlopen(): error loading libfuse.so.2&quot;
              </h4>
              <p className="text-[12.5px] text-[#5E6068] dark:text-[#A8ABB2]">
                Anda bisa mengekstrak AppImage tanpa FUSE:
              </p>
              <CommandSnippet
                code={`./Gemini-Desk-*.AppImage --appimage-extract-and-run`}
              />
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

export function RenameDialog({
  conversation,
  onSave,
  onClose,
}: {
  conversation: Conversation;
  onSave: (title: string) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(conversation.title);

  useEffect(() => {
    setTitle(conversation.title);
  }, [conversation]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = title.trim().slice(0, MAX_TITLE_LENGTH);
    if (cleaned) onSave(cleaned);
  };

  return (
    <ModalShell title="Ubah Nama Percakapan" maxWidth="max-w-md" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="rename-conv-input"
            className="text-[13px] font-medium text-[#3F4248] dark:text-[#D0D3DA]"
          >
            Judul baru
          </label>
          <input
            id="rename-conv-input"
            type="text"
            autoFocus
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-black/[0.12] dark:border-white/[0.14] bg-[#FAFAFA] dark:bg-[#1E1E1E] px-3 py-2 text-[14px] focus:outline-none focus:border-[#3584E4] dark:focus:border-[#62A0EA]"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-[13px] font-medium border border-black/[0.1] dark:border-white/[0.12] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={!title.trim()}
            className="px-4 py-2 rounded-lg text-[13px] font-medium bg-[#3584E4] hover:bg-[#1C71D8] dark:bg-[#62A0EA] dark:hover:bg-[#78B0F0] text-white dark:text-[#111318] disabled:opacity-50"
          >
            Simpan
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function DeleteConfirmDialog({
  conversation,
  onConfirm,
  onClose,
}: {
  conversation: Conversation;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <ModalShell title="Hapus Percakapan?" maxWidth="max-w-md" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-[13.5px] leading-relaxed text-[#3F4248] dark:text-[#D0D3DA]">
          Percakapan <strong className="text-[#1F2024] dark:text-white">&ldquo;{conversation.title}&rdquo;</strong>{' '}
          akan dihapus permanen dari penyimpanan lokal (dan dari cloud jika sinkronisasi aktif).
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-[13px] font-medium border border-black/[0.1] dark:border-white/[0.12] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg text-[13px] font-medium bg-[#C01C28] hover:bg-[#A51D2D] text-white transition-colors"
          >
            Hapus Permanen
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
