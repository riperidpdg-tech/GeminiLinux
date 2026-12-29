import type { AppPreferences, GeminiModelId, ThinkingLevel } from '../types';

export const STORAGE_KEYS = {
  conversations: 'gemini-desk:conversations:v1',
  activeId: 'gemini-desk:active-id:v1',
  preferences: 'gemini-desk:prefs:v1',
} as const;

export const MAX_IMAGE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB
export const MAX_TEXT_SIZE_BYTES = 200 * 1024; // 200 KB
export const MAX_ATTACHMENTS_PER_MESSAGE = 6;
export const MAX_TITLE_LENGTH = 160;
export const MAX_SYSTEM_INSTRUCTION_LENGTH = 4000;
export const MAX_MESSAGE_CONTENT_LENGTH = 120000;
export const MAX_PREVIEW_LENGTH = 240;

export const MODEL_OPTIONS: Array<{
  id: GeminiModelId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'gemini-helium',
    label: 'Gemini Helium',
    shortLabel: 'Helium',
    description: 'Seimbang, cepat, dan cerdas untuk penulisan, analisis, serta kode Linux.',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite',
    shortLabel: 'Flash Lite',
    description: 'Paling ringan dengan respons super cepat untuk tanya jawab harian.',
  },
];

export const THINKING_LEVEL_OPTIONS: Array<{
  id: ThinkingLevel;
  label: string;
  description: string;
}> = [
  { id: 'minimal', label: 'Minimal', description: 'Respons tercepat hampir tanpa jeda penalaran.' },
  { id: 'low', label: 'Rendah', description: 'Ringan dan hemat untuk tugas sederhana.' },
  { id: 'medium', label: 'Sedang', description: 'Keseimbangan kecepatan dan ketelitian.' },
  { id: 'high', label: 'Tinggi', description: 'Penalaran lebih mendalam untuk kode & debugging.' },
];

export const DEFAULT_SYSTEM_INSTRUCTION =
  'Anda adalah asisten AI Gemini Desk di Linux. Jawab dengan jelas, ringkas, akurat, dan terstruktur dalam Markdown. Gunakan Bahasa Indonesia kecuali pengguna meminta bahasa lain. Berikan perintah terminal Linux yang aman dan mudah disalin bila relevan.';

export const DEFAULT_PREFERENCES: AppPreferences = {
  theme: 'system',
  defaultModel: 'gemini-helium',
  defaultThinkingLevel: 'medium',
  defaultSystemInstruction: DEFAULT_SYSTEM_INSTRUCTION,
  cloudSyncEnabled: false,
  sidebarOpen: true,
};

export const QUICK_PROMPTS: Array<{
  title: string;
  subtitle: string;
  prompt: string;
}> = [
  {
    title: 'Periksa penggunaan disk Linux',
    subtitle: 'Perintah terminal aman untuk Ubuntu & Fedora',
    prompt:
      'Berikan daftar perintah terminal Linux yang aman untuk mengecek penggunaan disk, mencari direktori terbesar, dan membersihkan cache tanpa menghapus file penting. Tampilkan dalam tabel Markdown.',
  },
  {
    title: 'Buat skrip backup Bash otomatis',
    subtitle: 'Kompresi folder & rotasi log sederhana',
    prompt:
      'Buatkan contoh skrip Bash yang rapi untuk mem-backup folder ~/Dokumen ke arsip .tar.gz bertanggal, menyimpan 7 backup terakhir, serta cara menjadwalkannya dengan systemd timer.',
  },
  {
    title: 'Susun dokumentasi README.md',
    subtitle: 'Format Markdown lengkap siap pakai',
    prompt:
      'Buatkan template README.md profesional berbahasa Indonesia untuk proyek aplikasi desktop Linux (.AppImage/.deb) lengkap dengan fitur, instalasi, shortcut keyboard, dan kontribusi.',
  },
  {
    title: 'Diagnosis layanan systemd gagal',
    subtitle: 'Langkah sistematis membaca journalctl',
    prompt:
      'Jelaskan langkah-langkah sistematis untuk mendiagnosis layanan systemd yang gagal berjalan menggunakan systemctl dan journalctl, beserta contoh kasus umum.',
  },
];

export const KEYBOARD_SHORTCUTS: Array<{
  keys: string[];
  action: string;
  scope: string;
}> = [
  { keys: ['Ctrl', 'N'], action: 'Buat percakapan baru', scope: 'Global' },
  { keys: ['Ctrl', 'K'], action: 'Fokus pencarian riwayat chat', scope: 'Global' },
  { keys: ['Ctrl', 'B'], action: 'Tampilkan atau sembunyikan sidebar', scope: 'Global' },
  { keys: ['Ctrl', 'E'], action: 'Ekspor percakapan aktif ke Markdown (.md)', scope: 'Chat' },
  { keys: ['Ctrl', 'Shift', 'D'], action: 'Ganti mode Terang / Gelap', scope: 'Tampilan' },
  { keys: ['Ctrl', ','], action: 'Buka Pengaturan Model & Sistem', scope: 'Global' },
  { keys: ['Ctrl', '/'], action: 'Tampilkan daftar Shortcut Keyboard', scope: 'Bantuan' },
  { keys: ['Enter'], action: 'Kirim pesan', scope: 'Komposer' },
  { keys: ['Shift', 'Enter'], action: 'Baris baru di komposer', scope: 'Komposer' },
  { keys: ['Ctrl', 'V'], action: 'Tempel gambar tangkapan layar', scope: 'Komposer' },
  { keys: ['Esc'], action: 'Tutup dialog atau hentikan streaming', scope: 'Global' },
];

export const TEXT_FILE_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'json', 'yaml', 'yml', 'toml', 'ini', 'conf', 'cfg',
  'sh', 'bash', 'zsh', 'fish', 'py', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx',
  'css', 'html', 'xml', 'svg', 'sql', 'csv', 'log', 'go', 'rs', 'c', 'h',
  'cpp', 'hpp', 'java', 'kt', 'php', 'rb', 'env', 'desktop', 'service',
]);

export function createSafeId(prefix = 'id'): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().replace(/-/g, '')
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}
