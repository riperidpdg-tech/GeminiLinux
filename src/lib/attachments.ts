import type { Attachment } from '../types';
import {
  createSafeId,
  MAX_IMAGE_SIZE_BYTES,
  MAX_TEXT_SIZE_BYTES,
  TEXT_FILE_EXTENSIONS,
} from './constants';

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Gagal membaca file "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Gagal membaca file teks "${file.name}".`));
    reader.readAsText(file);
  });
}

function isLikelyTextFile(file: File): boolean {
  if (file.type.startsWith('text/')) return true;
  if (
    file.type === 'application/json' ||
    file.type === 'application/xml' ||
    file.type === 'application/javascript' ||
    file.type === 'application/x-sh'
  ) {
    return true;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  return TEXT_FILE_EXTENSIONS.has(ext);
}

export async function parseFileToAttachment(file: File): Promise<Attachment> {
  if (file.type.startsWith('image/')) {
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      throw new Error(`Format gambar "${file.name}" belum didukung. Gunakan PNG, JPEG, WebP, atau GIF.`);
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      throw new Error(`Ukuran gambar "${file.name}" (${formatFileSize(file.size)}) melebihi batas 4 MB.`);
    }
    const dataUrl = await readAsDataUrl(file);
    const commaIdx = dataUrl.indexOf(',');
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    return {
      id: createSafeId('img'),
      name: file.name || 'gambar.png',
      mimeType: file.type,
      size: file.size,
      kind: 'image',
      data: base64,
      previewUrl: dataUrl,
    };
  }

  if (isLikelyTextFile(file)) {
    if (file.size > MAX_TEXT_SIZE_BYTES) {
      throw new Error(`Ukuran file teks "${file.name}" (${formatFileSize(file.size)}) melebihi batas 200 KB.`);
    }
    const content = await readAsText(file);
    return {
      id: createSafeId('txt'),
      name: file.name || 'dokumen.txt',
      mimeType: file.type || 'text/plain',
      size: file.size,
      kind: 'text',
      data: content,
    };
  }

  throw new Error(
    `File "${file.name}" belum didukung. Lampirkan gambar (PNG/JPEG/WebP/GIF) atau file teks/kode.`
  );
}
